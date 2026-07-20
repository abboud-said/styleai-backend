const db = require('./database');

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name VARCHAR(255) NOT NULL,
  brand VARCHAR(100) NOT NULL,
  description TEXT,
  image_url VARCHAR(500)
);

CREATE TABLE IF NOT EXISTS stores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  store_name VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS listings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL,
  store_id INTEGER NOT NULL,
  price DECIMAL(10, 2) NOT NULL,
  product_url VARCHAR(500) NOT NULL,
  FOREIGN KEY (product_id) REFERENCES products(id),
  FOREIGN KEY (store_id) REFERENCES stores(id)
);
`;

const STORES = ['Store A', 'Store B', 'Store C'];

const PRODUCTS = [
  {
    name: 'Classic White Tee',
    brand: 'Everlane',
    description: 'A staple crewneck t-shirt in soft organic cotton.',
    image_url: 'https://example.com/images/classic-white-tee.jpg',
    prices: [19.99, 22.5, 18.75],
  },
  {
    name: 'Slim Fit Denim Jacket',
    brand: "Levi's",
    description: 'Timeless denim jacket with a modern slim cut.',
    image_url: 'https://example.com/images/slim-fit-denim-jacket.jpg',
    prices: [89.0, 94.5, 79.99],
  },
  {
    name: 'Merino Wool Sweater',
    brand: 'Uniqlo',
    description: 'Lightweight merino wool crewneck sweater.',
    image_url: 'https://example.com/images/merino-wool-sweater.jpg',
    prices: [49.9, 45.0, 52.25],
  },
  {
    name: 'High-Waist Cargo Pants',
    brand: 'Zara',
    description: 'Utility-inspired cargo pants with a high-waist fit.',
    image_url: 'https://example.com/images/high-waist-cargo-pants.jpg',
    prices: [59.99, 64.0, 55.5],
  },
  {
    name: 'Leather Chelsea Boots',
    brand: 'Dr. Martens',
    description: 'Classic leather Chelsea boots with elastic side panels.',
    image_url: 'https://example.com/images/leather-chelsea-boots.jpg',
    prices: [149.0, 139.99, 154.75],
  },
];

function slugify(text) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

async function seed() {
  await db.exec(SCHEMA_SQL);

  // Clear existing data (and reset autoincrement counters) before reseeding.
  await db.run('DELETE FROM listings');
  await db.run('DELETE FROM products');
  await db.run('DELETE FROM stores');
  await db.run("DELETE FROM sqlite_sequence WHERE name IN ('listings', 'products', 'stores')");

  const storeIds = [];
  for (const storeName of STORES) {
    const result = await db.run(
      'INSERT INTO stores (store_name) VALUES (?)',
      [storeName]
    );
    storeIds.push(result.lastID);
  }

  for (const product of PRODUCTS) {
    const productResult = await db.run(
      'INSERT INTO products (name, brand, description, image_url) VALUES (?, ?, ?, ?)',
      [product.name, product.brand, product.description, product.image_url]
    );
    const productId = productResult.lastID;
    const slug = slugify(product.name);

    for (let i = 0; i < storeIds.length; i += 1) {
      await db.run(
        'INSERT INTO listings (product_id, store_id, price, product_url) VALUES (?, ?, ?, ?)',
        [
          productId,
          storeIds[i],
          product.prices[i],
          `https://example.com/${slugify(STORES[i])}/${slug}`,
        ]
      );
    }
  }

  console.log(`Seeded ${STORES.length} stores, ${PRODUCTS.length} products, and ${PRODUCTS.length * STORES.length} listings into tracker.db`);
}

seed()
  .catch((err) => {
    console.error('Seeding failed:', err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.close();
  });
