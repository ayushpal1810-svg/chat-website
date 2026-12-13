const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const HttpError = require('../utils/HttpError');
const { requireMembership } = require('../utils/access');
const { messageDto } = require('../utils/serialize');
const { convRoom } = require('../utils/rooms');

const MAX_LENGTH = 2000;

// Single entry point for sending a message, used by both the REST API and Socket.IO.
// Order matters: validate -> authorize -> save -> broadcast.
async function createMessage({ io, conversationId, senderId, content }) {
  const text = typeof content === 'string' ? content.trim() : '';
  if (!text) throw new HttpError(400, 'Message cannot be empty');
  if (text.length > MAX_LENGTH) {
    throw new HttpError(400, `Message is too long (max ${MAX_LENGTH} characters)`);
  }

  const { conversation } = await requireMembership(conversationId, senderId);

  const message = await Message.create({
    conversation: conversation._id,
    sender: senderId,
    content: text,
  });
  await Conversation.updateOne({ _id: conversation._id }, { $set: { lastMessage: message._id } });
  await message.populate('sender', 'username');

  const dto = messageDto(message);
  io.to(convRoom(conversation._id)).emit('message:new', dto);
  return dto;
}

module.exports = { createMessage, MAX_LENGTH };
