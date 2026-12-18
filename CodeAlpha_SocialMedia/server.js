const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const path = require('path');
const db = require('./database');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use(
  session({
    secret: 'codealpha-social-secret-key',
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, maxAge: 24 * 60 * 60 * 1000 }
  })
);

function requireAuth(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ error: 'Please log in to continue.' });
  }
  next();
}

const AVATAR_COLORS = ['#4f46e5', '#0ea5e9', '#10b981', '#f59e0b', '#ec4899', '#8b5cf6'];

// ==================== AUTH ROUTES ====================

app.post('/api/auth/register', (req, res) => {
  const { name, username, email, password } = req.body;

  if (!name || !username || !email || !password) {
    return res.status(400).json({ error: 'All fields are required.' });
  }

  const cleanUsername = username.trim().toLowerCase().replace(/^@/, '');
  if (!/^[a-z0-9_]{3,20}$/.test(cleanUsername)) {
    return res.status(400).json({
      error: 'Username must be 3-20 characters using only letters, numbers, or underscores.'
    });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const existing = db
    .prepare('SELECT id FROM users WHERE email = ? OR username = ?')
    .get(cleanEmail, cleanUsername);

  if (existing) {
    return res.status(409).json({ error: 'Email or username is already taken.' });
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];

  const result = db
    .prepare(
      'INSERT INTO users (name, username, email, password_hash, bio, avatar_color) VALUES (?, ?, ?, ?, ?, ?)'
    )
    .run(name.trim(), cleanUsername, cleanEmail, passwordHash, 'Hey there! I am using AlphaSocial.', color);

  const user = {
    id: Number(result.lastInsertRowid),
    name: name.trim(),
    username: cleanUsername,
    email: cleanEmail,
    avatar_color: color
  };
  req.session.user = user;

  res.status(201).json({ message: 'Account created!', user });
});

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

  const user = {
    id: userRow.id,
    name: userRow.name,
    username: userRow.username,
    email: userRow.email,
    avatar_color: userRow.avatar_color
  };
  req.session.user = user;

  res.json({ message: 'Logged in!', user });
});

app.post('/api/auth/logout', (req, res) => {
  req.session.destroy(() => {
    res.json({ message: 'Logged out.' });
  });
});

app.get('/api/auth/me', (req, res) => {
  res.json({ user: req.session.user || null });
});

// ==================== POSTS, LIKES & COMMENTS ====================

app.get('/api/posts', (req, res) => {
  const currentUserId = req.session.user ? req.session.user.id : 0;
  const { feed, userId } = req.query;

  if (feed === 'following' && !req.session.user) {
    return res.json([]);
  }

  let whereClause = 'WHERE 1=1';
  const params = [currentUserId];

  if (feed === 'following' && req.session.user) {
    whereClause +=
      ' AND (p.user_id = ? OR p.user_id IN (SELECT following_id FROM followers WHERE follower_id = ?))';
    params.push(req.session.user.id, req.session.user.id);
  }

  if (userId) {
    whereClause += ' AND p.user_id = ?';
    params.push(Number(userId));
  }

  const posts = db
    .prepare(`
      SELECT
        p.id, p.user_id, p.content, p.created_at,
        u.name AS author_name, u.username AS author_username, u.avatar_color AS author_color,
        (SELECT COUNT(*) FROM likes l WHERE l.post_id = p.id) AS like_count,
        (SELECT COUNT(*) FROM comments c WHERE c.post_id = p.id) AS comment_count,
        EXISTS(SELECT 1 FROM likes l WHERE l.post_id = p.id AND l.user_id = ?) AS liked_by_me
      FROM posts p
      JOIN users u ON u.id = p.user_id
      ${whereClause}
      ORDER BY p.id DESC
    `)
    .all(...params);

  const getComments = db.prepare(`
    SELECT
      c.id, c.post_id, c.user_id, c.content, c.created_at,
      u.name AS author_name, u.username AS author_username, u.avatar_color AS author_color
    FROM comments c
    JOIN users u ON u.id = c.user_id
    WHERE c.post_id = ?
    ORDER BY c.id ASC
  `);

  const result = posts.map((post) => ({
    ...post,
    liked_by_me: Boolean(post.liked_by_me),
    comments: getComments.all(post.id)
  }));

  res.json(result);
});

app.post('/api/posts', requireAuth, (req, res) => {
  const content = (req.body.content || '').trim();
  if (!content) {
    return res.status(400).json({ error: 'Post content cannot be empty.' });
  }
  if (content.length > 500) {
    return res.status(400).json({ error: 'Post cannot exceed 500 characters.' });
  }

  const info = db
    .prepare('INSERT INTO posts (user_id, content) VALUES (?, ?)')
    .run(req.session.user.id, content);

  res.status(201).json({ message: 'Post published!', postId: Number(info.lastInsertRowid) });
});

app.delete('/api/posts/:id', requireAuth, (req, res) => {
  const info = db
    .prepare('DELETE FROM posts WHERE id = ? AND user_id = ?')
    .run(req.params.id, req.session.user.id);

  if (info.changes === 0) {
    return res.status(404).json({ error: 'Post not found or not authorized.' });
  }
  res.json({ message: 'Post deleted.' });
});

app.post('/api/posts/:id/like', requireAuth, (req, res) => {
  const postId = Number(req.params.id);
  const userId = req.session.user.id;

  const post = db.prepare('SELECT id FROM posts WHERE id = ?').get(postId);
  if (!post) {
    return res.status(404).json({ error: 'Post not found.' });
  }

  const existing = db
    .prepare('SELECT 1 FROM likes WHERE user_id = ? AND post_id = ?')
    .get(userId, postId);

  let liked;
  if (existing) {
    db.prepare('DELETE FROM likes WHERE user_id = ? AND post_id = ?').run(userId, postId);
    liked = false;
  } else {
    db.prepare('INSERT INTO likes (user_id, post_id) VALUES (?, ?)').run(userId, postId);
    liked = true;
  }

  const { count } = db.prepare('SELECT COUNT(*) AS count FROM likes WHERE post_id = ?').get(postId);
  res.json({ liked, likeCount: count });
});

app.post('/api/posts/:id/comments', requireAuth, (req, res) => {
  const postId = Number(req.params.id);
  const content = (req.body.content || '').trim();

  if (!content) {
    return res.status(400).json({ error: 'Comment cannot be empty.' });
  }

  const post = db.prepare('SELECT id FROM posts WHERE id = ?').get(postId);
  if (!post) {
    return res.status(404).json({ error: 'Post not found.' });
  }

  const info = db
    .prepare('INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)')
    .run(postId, req.session.user.id, content);

  const comment = db
    .prepare(`
      SELECT
        c.id, c.post_id, c.user_id, c.content, c.created_at,
        u.name AS author_name, u.username AS author_username, u.avatar_color AS author_color
      FROM comments c
      JOIN users u ON u.id = c.user_id
      WHERE c.id = ?
    `)
    .get(Number(info.lastInsertRowid));

  res.status(201).json(comment);
});

// ==================== PROFILES & FOLLOW SYSTEM ====================

app.get('/api/users', (req, res) => {
  const currentUserId = req.session.user ? req.session.user.id : 0;

  const users = db
    .prepare(`
      SELECT
        u.id, u.name, u.username, u.bio, u.avatar_color,
        (SELECT COUNT(*) FROM followers f WHERE f.following_id = u.id) AS followers_count,
        EXISTS(SELECT 1 FROM followers f WHERE f.follower_id = ? AND f.following_id = u.id) AS is_following
      FROM users u
      ORDER BY u.id ASC
    `)
    .all(currentUserId);

  res.json(
    users.map((u) => ({
      ...u,
      is_following: Boolean(u.is_following)
    }))
  );
});

app.get('/api/users/:username', (req, res) => {
  const currentUserId = req.session.user ? req.session.user.id : 0;
  const cleanUsername = req.params.username.trim().toLowerCase();

  const user = db
    .prepare(`
      SELECT
        u.id, u.name, u.username, u.bio, u.avatar_color, u.created_at,
        (SELECT COUNT(*) FROM followers f WHERE f.following_id = u.id) AS followers_count,
        (SELECT COUNT(*) FROM followers f WHERE f.follower_id = u.id) AS following_count,
        (SELECT COUNT(*) FROM posts p WHERE p.user_id = u.id) AS posts_count,
        EXISTS(SELECT 1 FROM followers f WHERE f.follower_id = ? AND f.following_id = u.id) AS is_following
      FROM users u
      WHERE u.username = ?
    `)
    .get(currentUserId, cleanUsername);

  if (!user) {
    return res.status(404).json({ error: 'User not found.' });
  }

  res.json({
    ...user,
    is_following: Boolean(user.is_following)
  });
});

app.put('/api/users/me/bio', requireAuth, (req, res) => {
  const bio = (req.body.bio || '').trim().slice(0, 200);
  db.prepare('UPDATE users SET bio = ? WHERE id = ?').run(bio, req.session.user.id);
  res.json({ message: 'Bio updated!', bio });
});

app.post('/api/users/:id/follow', requireAuth, (req, res) => {
  const targetId = Number(req.params.id);
  const currentUserId = req.session.user.id;

  if (targetId === currentUserId) {
    return res.status(400).json({ error: 'You cannot follow yourself.' });
  }

  const targetUser = db.prepare('SELECT id FROM users WHERE id = ?').get(targetId);
  if (!targetUser) {
    return res.status(404).json({ error: 'User not found.' });
  }

  const existing = db
    .prepare('SELECT 1 FROM followers WHERE follower_id = ? AND following_id = ?')
    .get(currentUserId, targetId);

  let following;
  if (existing) {
    db.prepare('DELETE FROM followers WHERE follower_id = ? AND following_id = ?').run(
      currentUserId,
      targetId
    );
    following = false;
  } else {
    db.prepare('INSERT INTO followers (follower_id, following_id) VALUES (?, ?)').run(
      currentUserId,
      targetId
    );
    following = true;
  }

  const { count } = db
    .prepare('SELECT COUNT(*) AS count FROM followers WHERE following_id = ?')
    .get(targetId);

  res.json({ following, followersCount: count });
});

app.listen(PORT, () => {
  console.log(`AlphaSocial server running at http://localhost:${PORT}`);
});