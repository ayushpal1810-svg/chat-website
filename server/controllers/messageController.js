const Message = require('../models/Message');
const HttpError = require('../utils/HttpError');
const asyncHandler = require('../utils/asyncHandler');
const { isValidId, requireMembership } = require('../utils/access');
const { messageDto } = require('../utils/serialize');
const { createMessage } = require('../services/messageService');

// GET /api/conversations/:id/messages?before=<messageId>&limit=50
// Returns the newest `limit` messages (oldest first). Pass `before` to page further back.
exports.getMessages = asyncHandler(async (req, res) => {
  const { conversation } = await requireMembership(req.params.id, req.user._id);

  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);
  const filter = { conversation: conversation._id };
  if (req.query.before) {
    if (!isValidId(String(req.query.before))) throw new HttpError(400, 'Invalid cursor');
    filter._id = { $lt: req.query.before };
  }

  const rows = await Message.find(filter)
    .sort({ _id: -1 })
    .limit(limit + 1)
    .populate('sender', 'username');

  const hasMore = rows.length > limit;
  const messages = rows.slice(0, limit).reverse().map(messageDto);
  res.json({ messages, hasMore });
});

// POST /api/conversations/:id/messages   { content }
exports.sendMessage = asyncHandler(async (req, res) => {
  const message = await createMessage({
    io: req.app.get('io'),
    conversationId: req.params.id,
    senderId: req.user._id,
    content: req.body.content,
  });
  res.status(201).json({ message });
});
