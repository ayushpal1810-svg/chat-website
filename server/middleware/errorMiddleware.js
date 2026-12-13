const config = require('../config/env');
const HttpError = require('../utils/HttpError');

const notFound = (req, res, next) => {
  next(new HttpError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

// Blocks state-changing requests that come from an origin we don't recognise.
// Extra CSRF protection on top of SameSite cookies and JSON-only bodies.
const originGuard = (req, res, next) => {
  const safe = ['GET', 'HEAD', 'OPTIONS'].includes(req.method);
  const origin = req.headers.origin;
  if (!safe && origin && !config.clientOrigins.includes(origin)) {
    return next(new HttpError(403, 'Origin not allowed'));
  }
  next();
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let status = err.status || 500;
  let message = err.message || 'Something went wrong';

  if (err.name === 'ValidationError') {
    status = 400;
    message = Object.values(err.errors).map((e) => e.message).join('. ');
  } else if (err.code === 11000) {
    status = 409;
    const field = Object.keys(err.keyPattern || {})[0];
    message = field ? `That ${field} is already taken` : 'That value is already taken';
  } else if (err.name === 'CastError') {
    status = 400;
    message = 'Invalid id';
  }

  if (status >= 500) {
    console.error(err);
    if (config.isProd) message = 'Something went wrong on our side';
  }

  res.status(status).json({ message });
};

module.exports = { notFound, originGuard, errorHandler };
