const bcrypt = require('bcryptjs');
const User = require('../models/User');
const HttpError = require('../utils/HttpError');
const asyncHandler = require('../utils/asyncHandler');
const { setAuthCookie, clearAuthCookie } = require('../utils/token');
const { selfDto } = require('../utils/serialize');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_RE = /^[a-zA-Z0-9_]{3,24}$/;
const BCRYPT_ROUNDS = 12;

// Compared against when the email is unknown, so login timing doesn't reveal which emails exist.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', BCRYPT_ROUNDS);

const caseInsensitive = { locale: 'en', strength: 2 };

exports.register = asyncHandler(async (req, res) => {
  const username = String(req.body.username || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = typeof req.body.password === 'string' ? req.body.password : '';

  if (!USERNAME_RE.test(username)) {
    throw new HttpError(400, 'Username must be 3–24 characters: letters, numbers and underscores only');
  }
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Enter a valid email address');
  if (password.length < 8) throw new HttpError(400, 'Password must be at least 8 characters');
  if (password.length > 72) throw new HttpError(400, 'Password must be at most 72 characters');

  if (await User.exists({ email })) throw new HttpError(409, 'An account with that email already exists');
  if (await User.findOne({ username }).collation(caseInsensitive).select('_id')) {
    throw new HttpError(409, 'That username is already taken');
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await User.create({ username, email, passwordHash });

  setAuthCookie(res, user._id);
  res.status(201).json({ user: selfDto(user) });
});

exports.login = asyncHandler(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = typeof req.body.password === 'string' ? req.body.password : '';

  const user = await User.findOne({ email }).select('+passwordHash');
  const matches = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
  if (!user || !matches) throw new HttpError(401, 'Incorrect email or password');

  setAuthCookie(res, user._id);
  res.json({ user: selfDto(user) });
});

exports.logout = (req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
};

exports.me = (req, res) => {
  res.json({ user: selfDto(req.user) });
};
