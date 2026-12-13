const express = require('express');
const Product = require('../models/Product');

const router = express.Router();

// Products at or below their own reorder level.
router.get('/low-stock', async (req, res, next) => {
  try {
    const products = await Product.find({ $expr: { $lte: ['$stock', '$reorderLevel'] } })
      .sort({ stock: 1, name: 1 });
    res.json({ success: true, count: products.length, data: products });
  } catch (err) {
    next(err);
  }
});

// Category totals and estimated inventory value (unit price multiplied by stock).
router.get('/category-summary', async (req, res, next) => {
  try {
    const summary = await Product.aggregate([
      {
        $group: {
          _id: '$category',
          productCount: { $sum: 1 },
          totalUnits: { $sum: '$stock' },
          inventoryValue: { $sum: { $multiply: ['$price', '$stock'] } },
        },
      },
      { $project: { _id: 0, category: '$_id', productCount: 1, totalUnits: 1, inventoryValue: { $round: ['$inventoryValue', 2] } } },
      { $sort: { category: 1 } },
    ]);
    res.json({ success: true, data: summary });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
