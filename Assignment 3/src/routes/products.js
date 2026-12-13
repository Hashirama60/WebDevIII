const express = require('express');
const Product = require('../models/Product');
const { validateObjectId, validateStockChange } = require('../middleware/validate');

const router = express.Router();
const allowedSortFields = new Set(['name', 'price', 'stock', 'category', 'createdAt']);

function parseNumber(value, name) {
  if (value === undefined) return undefined;
  const number = Number(value);
  if (!Number.isFinite(number)) {
    const error = new Error(`${name} must be a valid number`);
    error.status = 400;
    throw error;
  }
  return number;
}

// GET /api/products?category=Hardware&search=bolt&minPrice=1&maxPrice=20
//   &inStock=true&sortBy=price&order=asc&page=1&limit=10
router.get('/', async (req, res, next) => {
  try {
    const page = parseNumber(req.query.page, 'page') ?? 1;
    const limit = parseNumber(req.query.limit, 'limit') ?? 10;
    if (!Number.isInteger(page) || page < 1 || !Number.isInteger(limit) || limit < 1 || limit > 100) {
      return res.status(400).json({ success: false, message: 'page must be >= 1; limit must be 1-100' });
    }

    const filter = {};
    if (req.query.category) filter.category = new RegExp(`^${escapeRegex(req.query.category)}$`, 'i');
    if (req.query.search) {
      const search = new RegExp(escapeRegex(req.query.search), 'i');
      filter.$or = [{ name: search }, { sku: search }, { description: search }];
    }
    const minPrice = parseNumber(req.query.minPrice, 'minPrice');
    const maxPrice = parseNumber(req.query.maxPrice, 'maxPrice');
    if (minPrice !== undefined || maxPrice !== undefined) {
      filter.price = {};
      if (minPrice !== undefined) filter.price.$gte = minPrice;
      if (maxPrice !== undefined) filter.price.$lte = maxPrice;
    }
    if (req.query.inStock !== undefined) {
      if (!['true', 'false'].includes(req.query.inStock)) {
        return res.status(400).json({ success: false, message: 'inStock must be true or false' });
      }
      filter.stock = req.query.inStock === 'true' ? { $gt: 0 } : 0;
    }

    const sortBy = req.query.sortBy || 'createdAt';
    const order = req.query.order || 'desc';
    if (!allowedSortFields.has(sortBy)) {
      return res.status(400).json({ success: false, message: `sortBy must be one of: ${[...allowedSortFields].join(', ')}` });
    }
    if (!['asc', 'desc'].includes(order)) {
      return res.status(400).json({ success: false, message: 'order must be asc or desc' });
    }

    const [products, total] = await Promise.all([
      Product.find(filter)
        .sort({ [sortBy]: order === 'asc' ? 1 : -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Product.countDocuments(filter),
    ]);

    res.json({
      success: true,
      data: products,
      pagination: { page, limit, total, pages: Math.ceil(total / limit) },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const product = await Product.create(req.body);
    res.status(201).json({ success: true, data: product });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', validateObjectId, async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
    res.json({ success: true, data: product });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', validateObjectId, async (req, res, next) => {
  try {
    if ('stock' in req.body) {
      return res.status(400).json({
        success: false,
        message: 'Use the restock or sale endpoint to change stock safely',
      });
    }
    const product = await Product.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
      context: 'query',
    });
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
    res.json({ success: true, data: product });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', validateObjectId, async (req, res, next) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
    res.json({ success: true, message: 'Product deleted', data: product });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/restock', validateObjectId, validateStockChange, async (req, res, next) => {
  try {
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      { $inc: { stock: req.body.quantity } },
      { new: true, runValidators: true }
    );
    if (!product) return res.status(404).json({ success: false, message: 'Product not found' });
    res.json({ success: true, message: 'Stock restocked', data: product });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/sale', validateObjectId, validateStockChange, async (req, res, next) => {
  try {
    const product = await Product.findOneAndUpdate(
      { _id: req.params.id, stock: { $gte: req.body.quantity } },
      { $inc: { stock: -req.body.quantity } },
      { new: true, runValidators: true }
    );
    if (!product) {
      const exists = await Product.exists({ _id: req.params.id });
      return res.status(exists ? 409 : 404).json({
        success: false,
        message: exists ? 'Insufficient stock for this sale' : 'Product not found',
      });
    }
    res.json({ success: true, message: 'Sale recorded', data: product });
  } catch (err) {
    next(err);
  }
});

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = router;
