const express = require('express');
const productRoutes = require('./routes/products');
const reportRoutes = require('./routes/reports');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.use(express.json({ limit: '20kb' }));
app.get('/api/health', (req, res) => res.json({ success: true, message: 'Inventory API is running' }));
app.use('/api/products', productRoutes);
app.use('/api/reports', reportRoutes);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
