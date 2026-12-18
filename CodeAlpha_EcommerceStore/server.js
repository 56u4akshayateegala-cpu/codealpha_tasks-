const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const path = require('path');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware: read JSON data sent by the browser & serve files inside "public"
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Session middleware: remembers which user is logged in
app.use(
  session({
    secret: 'codealpha-ecommerce-secret-key',
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, maxAge: 24 * 60 * 60 * 1000 } // 1 day
  })
);

// Helper middleware: blocks access unless the user is logged in
function requireAuth(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ error: 'Please log in to continue.' });
  }
  next();
}

// Helper: safely parse product specs JSON
function formatProduct(row) {
  return {
    ...row,
    specs: JSON.parse(row.specs)
  };
}

// ==================== AUTH ROUTES ====================

// 1. Register a new user
app.post('/api/auth/register', (req, res) => {
  const { name, email, password } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const existingUser = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (existingUser) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const result = db
    .prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
    .run(name.trim(), cleanEmail, passwordHash);

  const user = { id: Number(result.lastInsertRowid), name: name.trim(), email: cleanEmail };
  req.session.user = user;

  res.status(201).json({ message: 'Account created successfully!', user });
});

// 2. Log in an existing user
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);

  if (!userRow || !bcrypt.compareSync(password, userRow.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const user = { id: userRow.id, name: userRow.name, email: userRow.email };
  req.session.user = user;

  res.json({ message: 'Logged in successfully!', user });
});

// 3. Log out
app.post('/api/auth/logout', (req, res) => {
  req.session.destroy(() => {
    res.json({ message: 'Logged out successfully.' });
  });
});

// 4. Check who is currently logged in
app.get('/api/auth/me', (req, res) => {
  res.json({ user: req.session.user || null });
});

// ==================== PRODUCT ROUTES ====================

// 5. Get all products (with optional category & search filters)
app.get('/api/products', (req, res) => {
  const { category, search } = req.query;
  let sql = 'SELECT * FROM products WHERE 1=1';
  const params = [];

  if (category && category !== 'All') {
    sql += ' AND category = ?';
    params.push(category);
  }

  if (search && search.trim()) {
    sql += ' AND (LOWER(name) LIKE ? OR LOWER(description) LIKE ?)';
    const term = `%${search.trim().toLowerCase()}%`;
    params.push(term, term);
  }

  sql += ' ORDER BY id ASC';
  const rows = db.prepare(sql).all(...params);
  res.json(rows.map(formatProduct));
});

// 6. Get single product details by ID
app.get('/api/products/:id', (req, res) => {
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!product) {
    return res.status(404).json({ error: 'Product not found.' });
  }
  res.json(formatProduct(product));
});

// ==================== ORDER ROUTES ====================

// 7. Place a new order (Order Processing)
app.post('/api/orders', requireAuth, (req, res) => {
  const { fullName, address, phone, items } = req.body;

  if (!fullName || !address || !phone) {
    return res.status(400).json({ error: 'Please fill in your full name, address, and phone.' });
  }
  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Your shopping cart is empty.' });
  }

  try {
    db.exec('BEGIN');

    let totalAmount = 0;
    const verifiedItems = [];

    for (const item of items) {
      const qty = Number(item.quantity);
      if (!Number.isInteger(qty) || qty <= 0) {
        throw new Error('Invalid item quantity.');
      }

      const product = db.prepare('SELECT * FROM products WHERE id = ?').get(item.productId);
      if (!product) {
        throw new Error('One of the products in your cart no longer exists.');
      }
      if (product.stock < qty) {
        throw new Error(`Only ${product.stock} left in stock for ${product.name}.`);
      }

      totalAmount += product.price * qty;
      verifiedItems.push({ product, qty });
    }

    // Save the order
    const orderResult = db
      .prepare(
        'INSERT INTO orders (user_id, full_name, address, phone, total_amount) VALUES (?, ?, ?, ?, ?)'
      )
      .run(req.session.user.id, fullName.trim(), address.trim(), phone.trim(), totalAmount);

    const orderId = Number(orderResult.lastInsertRowid);

    // Save each ordered product and reduce stock
    const insertItem = db.prepare(
      'INSERT INTO order_items (order_id, product_id, product_name, price, quantity) VALUES (?, ?, ?, ?, ?)'
    );
    const updateStock = db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?');

    for (const { product, qty } of verifiedItems) {
      insertItem.run(orderId, product.id, product.name, product.price, qty);
      updateStock.run(qty, product.id);
    }

    db.exec('COMMIT');

    res.status(201).json({
      message: 'Order placed successfully!',
      orderId,
      totalAmount
    });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(400).json({ error: err.message || 'Could not process order.' });
  }
});

// 8. Get the logged-in user's order history
app.get('/api/orders/my', requireAuth, (req, res) => {
  const orders = db
    .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC')
    .all(req.session.user.id);

  const getItems = db.prepare('SELECT * FROM order_items WHERE order_id = ?');

  const fullOrders = orders.map((order) => ({
    ...order,
    items: getItems.all(order.id)
  }));

  res.json(fullOrders);
});

app.listen(PORT, () => {
  console.log(`Server is running at http://localhost:${PORT}`);
});