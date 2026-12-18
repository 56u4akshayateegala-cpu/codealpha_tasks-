const path = require('path');
const { DatabaseSync } = require('node:sqlite');

// Create (or open) the SQLite database file named "meet.db"
const db = new DatabaseSync(path.join(__dirname, 'meet.db'));
db.exec('PRAGMA foreign_keys = ON;');

// Tables for users and meeting rooms
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS rooms (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_code TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    created_by INTEGER NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
  );
`);

console.log('Meet database initialized (meet.db)');
module.exports = db;