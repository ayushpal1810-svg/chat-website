const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const User = require('../models/User');
const HttpError = require('../utils/HttpError');
const asyncHandler = require('../utils/asyncHandler');
const { isValidId, requireMembership } = require('../utils/access');
const { conversationDto } = require('../utils/serialize');
const { userRoom, convRoom } = require('../utils/rooms');
const { POPULATE, joinUsersToRoom, emitToUsers } = require('../services/conversationService');

const MAX_GROUP_SIZE = 50;

function cleanIds(value) {
  return Array.isArray(value) ? [...new Set(value.map(String))] : [];
}

async function assertUsersExist(ids) {
  if (!ids.every(isValidId)) throw new HttpError(400, 'Invalid user id');
  const count = await User.countDocuments({ _id: { $in: ids } });
  if (count !== ids.length) throw new HttpError(404, 'One or more users do not exist');
}

// GET /api/conversations
exports.listConversations = asyncHandler(async (req, res) => {
  const conversations = await Conversation.find({ 'members.user': req.user._id })
    .sort({ updatedAt: -1 })
    .populate(POPULATE);
  res.json({ conversations: conversations.map(conversationDto) });
});

// POST /api/conversations
//   { type: 'direct', userId }
//   { type: 'group', name, memberIds: [] }
exports.createConversation = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const me = String(req.user._id);
  const { type } = req.body;

  if (type === 'direct') {
    const otherId = String(req.body.userId || '');
    if (!isValidId(otherId)) throw new HttpError(400, 'Choose someone to chat with');
    if (otherId === me) throw new HttpError(400, 'You cannot start a chat with yourself');
    await assertUsersExist([otherId]);

    const directKey = [me, otherId].sort().join(':');
    let conversation = await Conversation.findOne({ directKey });
    let created = false;

    if (!conversation) {
      try {
        conversation = await Conversation.create({
          type: 'direct',
          directKey,
          createdBy: me,
          members: [{ user: me }, { user: otherId }],
        });
        created = true;
      } catch (err) {
        if (err.code !== 11000) throw err;
        conversation = await Conversation.findOne({ directKey }); // created concurrently
      }
    }

    await conversation.populate(POPULATE);
    const dto = conversationDto(conversation);

    if (created) {
      joinUsersToRoom(io, [me, otherId], conversation._id);
      emitToUsers(io, [me, otherId], 'conversation:new', dto);
    }
    return res.status(created ? 201 : 200).json({ conversation: dto });
  }

  if (type === 'group') {
    const name = String(req.body.name || '').trim();
    if (!name) throw new HttpError(400, 'Give the group a name');
    if (name.length > 60) throw new HttpError(400, 'Group name must be at most 60 characters');

    const memberIds = cleanIds(req.body.memberIds).filter((id) => id !== me);
    if (memberIds.length < 1) throw new HttpError(400, 'Add at least one other person to the group');
    if (memberIds.length + 1 > MAX_GROUP_SIZE) {
      throw new HttpError(400, `Groups can have at most ${MAX_GROUP_SIZE} members`);
    }
    await assertUsersExist(memberIds);

    const conversation = await Conversation.create({
      type: 'group',
      name,
      createdBy: me,
      members: [{ user: me, role: 'admin' }, ...memberIds.map((user) => ({ user }))],
    });
    await conversation.populate(POPULATE);
    const dto = conversationDto(conversation);

    const allIds = [me, ...memberIds];
    joinUsersToRoom(io, allIds, conversation._id);
    emitToUsers(io, allIds, 'conversation:new', dto);
    return res.status(201).json({ conversation: dto });
  }

  throw new HttpError(400, "type must be 'direct' or 'group'");
});

// POST /api/conversations/:id/members   { userIds: [] }   (group admins only)
exports.addMembers = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const { conversation, member } = await requireMembership(req.params.id, req.user._id);

  if (conversation.type !== 'group') throw new HttpError(400, 'You can only add people to group chats');
  if (member.role !== 'admin') throw new HttpError(403, 'Only group admins can add members');

  const existing = new Set(conversation.members.map((m) => String(m.user)));
  const newIds = cleanIds(req.body.userIds).filter((id) => !existing.has(id));
  if (newIds.length === 0) throw new HttpError(400, 'Choose at least one person who is not already in the group');
  if (existing.size + newIds.length > MAX_GROUP_SIZE) {
    throw new HttpError(400, `Groups can have at most ${MAX_GROUP_SIZE} members`);
  }
  await assertUsersExist(newIds);

  newIds.forEach((user) => conversation.members.push({ user }));
  await conversation.save();
  await conversation.populate(POPULATE);
  const dto = conversationDto(conversation);

  joinUsersToRoom(io, newIds, conversation._id);
  emitToUsers(io, newIds, 'conversation:new', dto);
  io.to(convRoom(conversation._id)).emit('conversation:updated', dto);

  res.json({ conversation: dto });
});

// DELETE /api/conversations/:id/members/:userId
// Admins can remove anyone; any member can remove themselves (leave).
exports.removeMember = asyncHandler(async (req, res) => {
  const io = req.app.get('io');
  const { conversation, member } = await requireMembership(req.params.id, req.user._id);

  if (conversation.type !== 'group') throw new HttpError(400, 'Members can only be removed from group chats');

  const targetId = String(req.params.userId);
  const isSelf = targetId === String(req.user._id);
  if (!isSelf && member.role !== 'admin') throw new HttpError(403, 'Only group admins can remove members');
  if (!conversation.members.some((m) => String(m.user) === targetId)) {
    throw new HttpError(404, 'That person is not in this group');
  }

  const conversationId = String(conversation._id);
  conversation.members = conversation.members.filter((m) => String(m.user) !== targetId);

  // Last person left: delete the group and its messages.
  if (conversation.members.length === 0) {
    await Message.deleteMany({ conversation: conversation._id });
    await conversation.deleteOne();
    io.to(userRoom(targetId)).emit('conversation:removed', { id: conversationId });
    io.in(userRoom(targetId)).socketsLeave(convRoom(conversationId));
    return res.json({ removed: true });
  }

  // Never leave a group without an admin.
  if (!conversation.members.some((m) => m.role === 'admin')) {
    conversation.members[0].role = 'admin';
  }

  await conversation.save();
  await conversation.populate(POPULATE);
  const dto = conversationDto(conversation);

  io.to(userRoom(targetId)).emit('conversation:removed', { id: conversationId });
  io.in(userRoom(targetId)).socketsLeave(convRoom(conversationId));
  io.to(convRoom(conversationId)).emit('conversation:updated', dto);

  res.json(isSelf ? { removed: true } : { conversation: dto });
});
