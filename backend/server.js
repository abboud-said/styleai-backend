const path = require('path');
const express = require('express');
const cors = require('cors');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../frontend')));

// GET /api/search?q=tee
// Keyword search across product name and brand.
app.get('/api/search', async (req, res) => {
  const q = req.query.q;

  if (!q || typeof q !== 'string' || !q.trim()) {
    return res.status(400).json({ error: 'Query parameter "q" is required.' });
  }

  const likeTerm = `%${q.trim()}%`;

  try {
    const products = await db.all(
      'SELECT id, name, brand, description, image_url FROM products WHERE name LIKE ? OR brand LIKE ?',
      [likeTerm, likeTerm]
    );
    res.json(products);
  } catch (err) {
    console.error('Search failed:', err);
    res.status(500).json({ error: 'Failed to search products.' });
  }
});

// GET /api/products/:id/listings
// All store listings for a given product, cheapest first.
app.get('/api/products/:id/listings', async (req, res) => {
  const productId = Number(req.params.id);

  if (!Number.isInteger(productId) || productId <= 0) {
    return res.status(400).json({ error: 'Product ID must be a positive integer.' });
  }

  try {
    const product = await db.get('SELECT id, name, brand, description, image_url FROM products WHERE id = ?', [
      productId,
    ]);

    if (!product) {
      return res.status(404).json({ error: `No product found with id ${productId}.` });
    }

    const listings = await db.all(
      `SELECT
         listings.id AS listing_id,
         listings.price,
         listings.product_url,
         stores.id AS store_id,
         stores.store_name
       FROM listings
       JOIN stores ON listings.store_id = stores.id
       WHERE listings.product_id = ?
       ORDER BY listings.price ASC`,
      [productId]
    );

    res.json({ product, listings });
  } catch (err) {
    console.error('Fetching listings failed:', err);
    res.status(500).json({ error: 'Failed to fetch product listings.' });
  }
});

module.exports = app;

// Only bind to a port when run directly (`node backend/server.js`).
// On Vercel, api/index.js requires this module and the platform invokes
// the exported app per-request instead.
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`StyleAI backend listening on http://localhost:${PORT}`);
  });
}
