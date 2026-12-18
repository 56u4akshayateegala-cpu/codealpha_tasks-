const path = require('path');
const { DatabaseSync } = require('node:sqlite');

// Create (or open) the SQLite database file named "store.db"
const db = new DatabaseSync(path.join(__dirname, 'store.db'));

// Turn on foreign key rules so orders always link to valid users and products
db.exec('PRAGMA foreign_keys = ON;');

// 1. Create tables for users, products, orders, and ordered items
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    price REAL NOT NULL,
    stock INTEGER NOT NULL DEFAULT 10,
    image TEXT NOT NULL,
    description TEXT NOT NULL,
    specs TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    full_name TEXT NOT NULL,
    address TEXT NOT NULL,
    phone TEXT NOT NULL,
    total_amount REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'Confirmed',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    product_id INTEGER NOT NULL,
    product_name TEXT NOT NULL,
    price REAL NOT NULL,
    quantity INTEGER NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
  );
`);

// 2. Add sample products only if the products table is empty
const countRow = db.prepare('SELECT COUNT(*) AS count FROM products').get();

if (countRow.count === 0) {
  const insertProduct = db.prepare(`
    INSERT INTO products (name, category, price, stock, image, description, specs)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);

  const sampleProducts = [
    [
      'Wireless ANC Headphones',
      'Audio',
      2999,
      15,
      'headphones',
      'Comfortable over-ear wireless headphones with active noise cancellation and rich bass for studying, music, and calls.',
      JSON.stringify(['Bluetooth 5.3', '40 Hours Battery', 'Active Noise Cancellation', 'USB-C Fast Charging'])
    ],
    [
      'Mechanical RGB Keyboard',
      'Accessories',
      3499,
      12,
      'keyboard',
      'Compact mechanical keyboard with tactile switches and customizable backlight, built for coding and gaming.',
      JSON.stringify(['Tactile Mechanical Switches', 'RGB Backlight', 'Detachable USB-C Cable', 'Anti-Ghosting Keys'])
    ],
    [
      'Smart Fitness Watch',
      'Wearables',
      2499,
      20,
      'watch',
      'Track your daily steps, heart rate, sleep quality, and notifications with a bright AMOLED display.',
      JSON.stringify(['AMOLED Touch Display', 'Heart Rate & Sleep Monitor', '7-Day Battery Life', 'Water Resistant'])
    ],
    [
      'Ergonomic Wireless Mouse',
      'Accessories',
      1199,
      25,
      'mouse',
      'Lightweight wireless mouse with quiet clicks and adjustable DPI for smooth everyday laptop use.',
      JSON.stringify(['2.4GHz Wireless + Bluetooth', 'Silent Clicks', 'Adjustable 1600 DPI', 'Rechargeable Battery'])
    ],
    [
      'Aluminum Laptop Stand',
      'Workspace',
      1499,
      18,
      'stand',
      'Foldable anodized aluminum stand that raises your laptop to eye level for better posture and airflow.',
      JSON.stringify(['Fits 11" to 17" Laptops', '6 Height Angles', 'Non-Slip Silicone Pads', 'Foldable & Portable'])
    ],
    [
      'Portable Bluetooth Speaker',
      'Audio',
      1799,
      14,
      'speaker',
      'Compact waterproof speaker delivering clear 360-degree sound anywhere indoors or outdoors.',
      JSON.stringify(['360° Stereo Sound', '12 Hours Playtime', 'IPX6 Water Resistant', 'Built-in Mic'])
    ],
    [
      'USB-C 7-in-1 Hub',
      'Accessories',
      1699,
      22,
      'hub',
      'Expand a single USB-C port into HDMI 4K, USB 3.0 ports, SD card reader, and fast power delivery.',
      JSON.stringify(['4K HDMI Output', '3x USB 3.0 Ports', 'SD & MicroSD Slots', '100W Power Delivery'])
    ],
    [
      'Minimalist Tech Backpack',
      'Workspace',
      2199,
      10,
      'backpack',
      'Water-repellent laptop backpack with padded 16-inch sleeve and smart organizer pockets for college and travel.',
      JSON.stringify(['16-inch Padded Laptop Sleeve', 'Water-Repellent Fabric', 'USB Charging Pass-Through', '22L Capacity'])
    ]
  ];

  for (const product of sampleProducts) {
    insertProduct.run(...product);
  }
  console.log('Sample products added to store.db');
}

module.exports = db;