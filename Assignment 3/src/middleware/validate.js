const mongoose = require('mongoose');

function validateObjectId(req, res, next) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: 'Invalid product ID' });
  }
  next();
}

function validateStockChange(req, res, next) {
  const { quantity } = req.body;
  if (!Number.isInteger(quantity) || quantity <= 0) {
    return res.status(400).json({
      success: false,
      message: 'quantity must be a positive whole number',
    });
  }
  next();
}

module.exports = { validateObjectId, validateStockChange };
