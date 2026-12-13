function notFound(req, res, next) {
  res.status(404);
  next(new Error(`Route not found: ${req.method} ${req.originalUrl}`));
}

function errorHandler(err, req, res, next) {
  let status = err.status || (res.statusCode >= 400 ? res.statusCode : 500);
  let message = err.message || 'Internal server error';
  let details;

  if (err.name === 'ValidationError') {
    status = 400;
    details = Object.values(err.errors).map((item) => item.message);
    message = 'Product validation failed';
  } else if (err.name === 'CastError') {
    status = 400;
    message = 'Invalid product ID';
  } else if (err.code === 11000) {
    status = 409;
    message = 'A product with this SKU already exists';
  }

  if (status >= 500) console.error(err);
  res.status(status).json({
    success: false,
    message,
    ...(details ? { details } : {}),
  });
}

module.exports = { notFound, errorHandler };
