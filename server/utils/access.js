const Conversation = require('../models/Conversation');
const HttpError = require('./HttpError');

const OBJECT_ID = /^[a-f0-9]{24}$/i;
const isValidId = (id) => typeof id === 'string' && OBJECT_ID.test(id);

// Authorization: the one place that decides whether a user may touch a conversation.
async function requireMembership(conversationId, userId) {
  if (!isValidId(conversationId)) throw new HttpError(404, 'Conversation not found');
  const conversation = await Conversation.findById(conversationId);
  if (!conversation) throw new HttpError(404, 'Conversation not found');
  const member = conversation.members.find((m) => String(m.user) === String(userId));
  if (!member) throw new HttpError(403, 'You are not a member of this conversation');
  return { conversation, member };
}

module.exports = { isValidId, requireMembership };
