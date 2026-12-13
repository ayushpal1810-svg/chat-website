// In-memory presence: userId -> set of socket ids (a user may have several tabs open).
// This works for a single server instance. To scale horizontally, move this to Redis
// and use the Socket.IO Redis adapter.
const online = new Map();

function add(userId, socketId) {
  let sockets = online.get(userId);
  const isFirst = !sockets;
  if (!sockets) {
    sockets = new Set();
    online.set(userId, sockets);
  }
  sockets.add(socketId);
  return isFirst; // true when the user just came online
}

function remove(userId, socketId) {
  const sockets = online.get(userId);
  if (!sockets) return false;
  sockets.delete(socketId);
  if (sockets.size === 0) {
    online.delete(userId);
    return true; // true when the user just went offline
  }
  return false;
}

const onlineIds = () => Array.from(online.keys());

module.exports = { add, remove, onlineIds };
