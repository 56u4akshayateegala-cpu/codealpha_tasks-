const path = require('path');
const bcrypt = require('bcryptjs');
const { DatabaseSync } = require('node:sqlite');

// Create (or open) the SQLite database file named "social.db"
const db = new DatabaseSync(path.join(__dirname, 'social.db'));

// Enable foreign keys so deleting a post also cleans up its likes and comments
db.exec('PRAGMA foreign_keys = ON;');

// 1. Create tables for users, posts, comments, likes, and followers
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    username TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    bio TEXT NOT NULL DEFAULT '',
    avatar_color TEXT NOT NULL DEFAULT '#4f46e5',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS comments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    post_id INTEGER NOT NULL,
    user_id INTEGER NOT NULL,
    content TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS likes (
    user_id INTEGER NOT NULL,
    post_id INTEGER NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, post_id),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS followers (
    follower_id INTEGER NOT NULL,
    following_id INTEGER NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (follower_id, following_id),
    FOREIGN KEY (follower_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY (following_id) REFERENCES users(id) ON DELETE CASCADE
  );
`);

// 2. Add starter users & posts only if the users table is empty
const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get();

if (userCount.count === 0) {
  const demoPass = bcrypt.hashSync('demo123', 10);

  const insertUser = db.prepare(`
    INSERT INTO users (name, username, email, password_hash, bio, avatar_color)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const u1 = Number(
    insertUser.run(
      'Aarav Sharma',
      'aarav',
      'aarav@example.com',
      demoPass,
      'AIML undergrad exploring full-stack web apps and Python.',
      '#4f46e5'
    ).lastInsertRowid
  );

  const u2 = Number(
    insertUser.run(
      'Priya Nair',
      'priya',
      'priya@example.com',
      demoPass,
      'UI designer & JavaScript enthusiast. Building clean interfaces.',
      '#0ea5e9'
    ).lastInsertRowid
  );

  const u3 = Number(
    insertUser.run(
      'Rohan Verma',
      'rohan',
      'rohan@example.com',
      demoPass,
      'Tech blogger sharing daily coding tips and project ideas.',
      '#10b981'
    ).lastInsertRowid
  );

  const insertPost = db.prepare('INSERT INTO posts (user_id, content) VALUES (?, ?)');
  const p1 = Number(
    insertPost.run(
      u1,
      'Just started building full-stack projects with Node.js, Express, and SQLite! What are you building this week?'
    ).lastInsertRowid
  );
  const p2 = Number(
    insertPost.run(
      u2,
      'Design tip: Keep your UI clean with plenty of white space, one main accent color, and clear buttons.'
    ).lastInsertRowid
  );
  const p3 = Number(
    insertPost.run(
      u3,
      'Consistency beats intensity. Writing even 30 lines of code every day makes a huge difference over 30 days!'
    ).lastInsertRowid
  );

  const insertComment = db.prepare(
    'INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)'
  );
  insertComment.run(p1, u2, 'That stack is super clean! Good luck with your build.');
  insertComment.run(p1, u3, 'SQLite is awesome for fast prototyping.');
  insertComment.run(p2, u1, 'Totally agree—simple layouts always feel more modern!');

  const insertLike = db.prepare('INSERT INTO likes (user_id, post_id) VALUES (?, ?)');
  insertLike.run(u2, p1);
  insertLike.run(u3, p1);
  insertLike.run(u1, p2);
  insertLike.run(u1, p3);

  const insertFollow = db.prepare(
    'INSERT INTO followers (follower_id, following_id) VALUES (?, ?)'
  );
  insertFollow.run(u1, u2);
  insertFollow.run(u2, u1);
  insertFollow.run(u3, u1);

  console.log('Sample social data added to social.db');
}

module.exports = db;