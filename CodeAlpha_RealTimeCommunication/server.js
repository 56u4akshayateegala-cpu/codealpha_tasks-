const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const path = require('path');
const crypto = require('crypto');
const db = require('./database');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  maxHttpBufferSize: 10 * 1024 * 1024 // Allow encrypted file sharing up to 10 MB
});

const PORT = process.env.PORT || 3000;

const sessionMiddleware = session({
  secret: 'codealpha-meet-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, maxAge: 24 * 60 * 60 * 1000 }
});

app.use(express.json());
app.use(sessionMiddleware);
app.use(express.static(path.join(__dirname, 'public')));

// Share Express login session with Socket.io connections
io.engine.use(sessionMiddleware);

io.use((socket, next) => {
  if (!socket.request.session || !socket.request.session.user) {
    return next(new Error('Unauthorized'));
  }
  next();
});

function requireAuth(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ error: 'Please log in to continue.' });
  }
  next();
}

// ==================== AUTH ROUTES ====================

app.post('/api/auth/register', (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const hash = bcrypt.hashSync(password, 10);
  const info = db
    .prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
    .run(name.trim(), cleanEmail, hash);

  const user = { id: Number(info.lastInsertRowid), name: name.trim(), email: cleanEmail };
  req.session.user = user;
  res.status(201).json({ message: 'Account created!', user });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
  if (!row || !bcrypt.compareSync(password, row.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const user = { id: row.id, name: row.name, email: row.email };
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

// ==================== ROOM ROUTES ====================

app.get('/api/rooms', requireAuth, (req, res) => {
  const rooms = db
    .prepare(`
      SELECT r.room_code, r.title, r.created_at, u.name AS host_name
      FROM rooms r
      JOIN users u ON u.id = r.created_by
      ORDER BY r.id DESC
      LIMIT 15
    `)
    .all();
  res.json(rooms);
});

app.post('/api/rooms', requireAuth, (req, res) => {
  const title = (req.body.title || '').trim() || 'Team Meeting';
  const roomCode = crypto.randomBytes(3).toString('hex').toUpperCase(); // e.g. "A4F9C2"

  db.prepare('INSERT INTO rooms (room_code, title, created_by) VALUES (?, ?, ?)').run(
    roomCode,
    title,
    req.session.user.id
  );

  res.status(201).json({ roomCode, title });
});

app.get('/api/rooms/:code', requireAuth, (req, res) => {
  const code = req.params.code.trim().toUpperCase();
  const room = db
    .prepare(`
      SELECT r.room_code, r.title, r.created_at, u.name AS host_name
      FROM rooms r
      JOIN users u ON u.id = r.created_by
      WHERE r.room_code = ?
    `)
    .get(code);

  if (!room) {
    return res.status(404).json({ error: 'Room not found. Check the room code.' });
  }
  res.json(room);
});

// ==================== SOCKET.IO REAL-TIME ENGINE ====================

// In-memory state for active rooms: participants + whiteboard strokes
const activeRooms = new Map();

function getRoomState(roomCode) {
  if (!activeRooms.has(roomCode)) {
    activeRooms.set(roomCode, {
      users: new Map(),
      strokes: []
    });
  }
  return activeRooms.get(roomCode);
}

io.on('connection', (socket) => {
  const user = socket.request.session.user;
  let currentRoom = null;

  socket.on('join-room', ({ roomCode }) => {
    const code = String(roomCode || '').trim().toUpperCase();
    if (!code) return;

    currentRoom = code;
    socket.join(code);

    const state = getRoomState(code);
    const existingUsers = Array.from(state.users.values());

    state.users.set(socket.id, {
      socketId: socket.id,
      userId: user.id,
      name: user.name
    });

    // Send existing participants and whiteboard history to the newcomer
    socket.emit('room-joined', {
      existingUsers,
      strokes: state.strokes
    });

    // Tell everyone else in the room a new participant arrived
    socket.to(code).emit('user-joined', {
      socketId: socket.id,
      userId: user.id,
      name: user.name
    });
  });

  // WebRTC signaling (for multi-user video, audio, and screen sharing)
  socket.on('webrtc-offer', ({ to, offer }) => {
    io.to(to).emit('webrtc-offer', {
      from: socket.id,
      fromName: user.name,
      offer
    });
  });

  socket.on('webrtc-answer', ({ to, answer }) => {
    io.to(to).emit('webrtc-answer', {
      from: socket.id,
      answer
    });
  });

  socket.on('webrtc-ice-candidate', ({ to, candidate }) => {
    io.to(to).emit('webrtc-ice-candidate', {
      from: socket.id,
      candidate
    });
  });

  // Shared Whiteboard
  socket.on('whiteboard-draw', (stroke) => {
    if (!currentRoom) return;
    const state = getRoomState(currentRoom);
    if (state.strokes.length < 5000) {
      state.strokes.push(stroke);
    }
    socket.to(currentRoom).emit('whiteboard-draw', stroke);
  });

  socket.on('whiteboard-clear', () => {
    if (!currentRoom) return;
    const state = getRoomState(currentRoom);
    state.strokes = [];
    io.to(currentRoom).emit('whiteboard-clear');
  });

  // End-to-End Encrypted Chat (server only relays ciphertext + IV)
  socket.on('encrypted-chat', (payload) => {
    if (!currentRoom) return;
    io.to(currentRoom).emit('encrypted-chat', {
      ...payload,
      senderName: user.name
    });
  });

  // End-to-End Encrypted File Sharing
  socket.on('encrypted-file', (payload) => {
    if (!currentRoom) return;
    io.to(currentRoom).emit('encrypted-file', {
      ...payload,
      senderName: user.name
    });
  });

  socket.on('disconnect', () => {
    if (!currentRoom) return;
    const state = activeRooms.get(currentRoom);
    if (!state) return;

    state.users.delete(socket.id);
    socket.to(currentRoom).emit('user-left', {
      socketId: socket.id,
      name: user.name
    });

    if (state.users.size === 0) {
      activeRooms.delete(currentRoom);
    }
  });
});

server.listen(PORT, () => {
  console.log(`AlphaMeet server running at http://localhost:${PORT}`);
});