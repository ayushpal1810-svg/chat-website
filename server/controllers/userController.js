const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { userDto } = require('../utils/serialize');

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// GET /api/users?q=al  -> up to 20 other users whose username contains "al"
exports.listUsers = asyncHandler(async (req, res) => {
  const q = String(req.query.q || '').trim().slice(0, 24);
  const filter = { _id: { $ne: req.user._id } };
  if (q) filter.username = { $regex: escapeRegex(q), $options: 'i' };

  const users = await User.find(filter).sort({ username: 1 }).limit(20).select('username');
  res.json({ users: users.map(userDto) });
});
