const { userRoom, convRoom } = require('../utils/rooms');

// Populate options shared by every code path that sends a conversation to the client.
const POPULATE = [
  { path: 'members.user', select: 'username' },
  { path: 'lastMessage', populate: { path: 'sender', select: 'username' } },
];

// Make every live socket of these users join the conversation's room.
function joinUsersToRoom(io, userIds, conversationId) {
  userIds.forEach((userId) => {
    io.in(userRoom(userId)).socketsJoin(convRoom(conversationId));
  });
}

function emitToUsers(io, userIds, event, payload) {
  userIds.forEach((userId) => io.to(userRoom(userId)).emit(event, payload));
}

module.exports = { POPULATE, joinUsersToRoom, emitToUsers };
