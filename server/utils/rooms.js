// Socket.IO room names.
// Every socket joins its user's personal room plus one room per conversation it belongs to.
const userRoom = (userId) => `user:${userId}`;
const convRoom = (conversationId) => `conv:${conversationId}`;

module.exports = { userRoom, convRoom };
