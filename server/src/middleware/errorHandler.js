// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (!err.status && !err.code) console.error(err.name);
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON' });

  if (err.name === 'ValidationError') {
    const message = Object.values(err.errors)
      .map((e) => e.message)
      .join(', ');
    return res.status(400).json({ message });
  }
  if (err.code === 11000) {
    // Duplicate key: could be the user email unique index or the
    // (user, company, role) unique index on applications.
    const keyValue = err.keyValue || {};
    if (keyValue.company && keyValue.role) {
      const message =
        req.body?.company && req.body?.role
          ? `You already track ${req.body.company} - ${req.body.role}`
          : 'You already track this company and role';
      return res.status(409).json({
        message,
      });
    }
    return res.status(409).json({ message: 'An account with this email already exists' });
  }
  if (err.name === 'CastError') {
    return res.status(404).json({ message: 'Resource not found' });
  }
  return res.status(err.statusCode || 500).json({
    message: err.statusCode ? err.message : 'Server error, please try again',
  });
}

function notFound(req, res) {
  res.status(404).json({ message: `Route not found: ${req.originalUrl}` });
}

module.exports = { errorHandler, notFound };
