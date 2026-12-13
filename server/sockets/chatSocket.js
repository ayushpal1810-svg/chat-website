const User = require('../models/User');
const Conversation = require('../models/Conversation');
const { COOKIE_NAME, verifyToken, parseCookies } = require('../utils/token');
const { userRoom, convRoom } = require('../utils/rooms');
const { createMessage } = require('../services/messageService');
const presence = require('../utils/presence');

const MAX_MESSAGES = 10; // per socket...
const WINDOW_MS = 10_000; // ...per 10 seconds

module.exports = function registerChatSocket(io) {
  // Authenticate every connection using the same httpOnly cookie as the REST API.
  io.use(async (socket, next) => {
    try {
      const token = parseCookies(socket.handshake.headers.cookie)[COOKIE_NAME];
      if (!token) return next(new Error('Not authenticated'));
      const payload = verifyToken(token);
      const user = await User.findById(payload.sub).select('username');
      if (!user) return next(new Error('Not authenticated'));
      socket.user = { id: String(user._id), username: user.username };
      next();
    } catch {
      next(new Error('Not authenticated'));
    }
  });

  io.on('connection', async (socket) => {
    const { id: userId, username } = socket.user;
    const sentAt = [];

    // Register everything synchronously first so a quick disconnect is never missed.
    const cameOnline = presence.add(userId, socket.id);
    socket.join(userRoom(userId));

    socket.on('message:send', async (payload, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      try {
        const now = Date.now();
        while (sentAt.length && now - sentAt[0] > WINDOW_MS) sentAt.shift();
        if (sentAt.length >= MAX_MESSAGES) {
          return reply({ ok: false, error: 'You are sending messages too fast. Wait a moment.' });
        }
        sentAt.push(now);

        const message = await createMessage({
          io,
          conversationId: payload?.conversationId,
          senderId: userId,
          content: payload?.content,
        });
        reply({ ok: true, message });
      } catch (err) {
        reply({ ok: false, error: err.status ? err.message : 'Could not send your message' });
      }
    });

    socket.on('typing', (payload) => {
      const conversationId = payload?.conversationId;
      if (typeof conversationId !== 'string') return;
      const room = convRoom(conversationId);
      if (!socket.rooms.has(room)) return; // only members are in the room
      socket.to(room).emit('typing', {
        conversationId,
        userId,
        username,
        isTyping: Boolean(payload.isTyping),
      });
    });

    socket.on('disconnect', () => {
      if (presence.remove(userId, socket.id)) {
        const lastSeen = new Date();
        User.updateOne({ _id: userId }, { $set: { lastSeen } }).catch(() => {});
        io.emit('presence:update', { userId, online: false, lastSeen });
      }
    });

    try {
      const conversations = await Conversation.find({ 'members.user': userId }).select('_id');
      socket.join(conversations.map((c) => convRoom(c._id)));
    } catch (err) {
      console.error('Could not join conversation rooms', err);
    }

    socket.emit('presence:list', presence.onlineIds());
    if (cameOnline) socket.broadcast.emit('presence:update', { userId, online: true });
  });
};
