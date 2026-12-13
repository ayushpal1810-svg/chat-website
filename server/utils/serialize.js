// Shape documents into the JSON the client receives. Never expose passwordHash or raw _id/__v fields.

const userDto = (user) => ({ id: String(user._id), username: user.username });

const selfDto = (user) => ({
  id: String(user._id),
  username: user.username,
  email: user.email,
  createdAt: user.createdAt,
});

const messageDto = (message) => ({
  id: String(message._id),
  conversation: String(message.conversation),
  sender: userDto(message.sender), // sender must be populated
  content: message.content,
  createdAt: message.createdAt,
});

const conversationDto = (conversation) => ({
  id: String(conversation._id),
  type: conversation.type,
  name: conversation.name || null,
  createdBy: conversation.createdBy ? String(conversation.createdBy) : null,
  members: conversation.members.map((m) => ({ user: userDto(m.user), role: m.role })),
  lastMessage: conversation.lastMessage ? messageDto(conversation.lastMessage) : null,
  updatedAt: conversation.updatedAt,
});

module.exports = { userDto, selfDto, messageDto, conversationDto };
