const authSection = document.getElementById('auth-section');
const lobbySection = document.getElementById('lobby-section');
const navUser = document.getElementById('nav-user');
const authMessage = document.getElementById('auth-message');
const joinMessage = document.getElementById('join-message');

const loginTab = document.getElementById('show-login-tab');
const registerTab = document.getElementById('show-register-tab');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = String(text);
  return div.innerHTML;
}

loginTab.addEventListener('click', () => {
  loginTab.classList.add('active');
  registerTab.classList.remove('active');
  loginForm.style.display = 'block';
  registerForm.style.display = 'none';
  authMessage.innerHTML = '';
});

registerTab.addEventListener('click', () => {
  registerTab.classList.add('active');
  loginTab.classList.remove('active');
  registerForm.style.display = 'block';
  loginForm.style.display = 'none';
  authMessage.innerHTML = '';
});

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  authMessage.innerHTML = '';
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: document.getElementById('login-email').value,
      password: document.getElementById('login-password').value
    })
  });
  const data = await res.json();
  if (!res.ok) {
    authMessage.innerHTML = `<div class="alert alert-error">${escapeHtml(data.error)}</div>`;
    return;
  }
  initLobby();
});

registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  authMessage.innerHTML = '';
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: document.getElementById('reg-name').value,
      email: document.getElementById('reg-email').value,
      password: document.getElementById('reg-password').value
    })
  });
  const data = await res.json();
  if (!res.ok) {
    authMessage.innerHTML = `<div class="alert alert-error">${escapeHtml(data.error)}</div>`;
    return;
  }
  initLobby();
});

document.getElementById('create-room-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = document.getElementById('room-title').value;
  const res = await fetch('/api/rooms', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title })
  });
  const data = await res.json();
  if (res.ok) {
    window.location.href = `/room.html?code=${encodeURIComponent(data.roomCode)}`;
  }
});

document.getElementById('join-room-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  joinMessage.innerHTML = '';
  const code = document.getElementById('join-code').value.trim().toUpperCase();
  const res = await fetch(`/api/rooms/${encodeURIComponent(code)}`);
  const data = await res.json();
  if (!res.ok) {
    joinMessage.innerHTML = `<div class="alert alert-error">${escapeHtml(data.error)}</div>`;
    return;
  }
  window.location.href = `/room.html?code=${encodeURIComponent(data.room_code)}`;
});

async function loadRooms() {
  const roomsList = document.getElementById('rooms-list');
  const res = await fetch('/api/rooms');
  const rooms = await res.json();

  if (rooms.length === 0) {
    roomsList.innerHTML = '<p style="color: var(--muted);">No rooms created yet. Start one on the left!</p>';
    return;
  }

  roomsList.innerHTML = rooms
    .map(
      (r) => `
      <div class="room-item">
        <div>
          <div style="font-weight: 700;">${escapeHtml(r.title)}</div>
          <div style="font-size: 0.84rem; color: var(--muted);">
            Host: ${escapeHtml(r.host_name)} • Code: <strong>${escapeHtml(r.room_code)}</strong>
          </div>
        </div>
        <a href="/room.html?code=${encodeURIComponent(r.room_code)}" class="btn btn-primary btn-sm">
          Join
        </a>
      </div>
    `
    )
    .join('');
}

async function initLobby() {
  const res = await fetch('/api/auth/me');
  const { user } = await res.json();

  if (user) {
    authSection.style.display = 'none';
    lobbySection.style.display = 'grid';
    navUser.innerHTML = `
      <span style="color: var(--muted); font-size: 0.9rem;">Hi, ${escapeHtml(user.name)}</span>
      <button id="logout-btn" class="btn btn-outline btn-sm">Logout</button>
    `;
    document.getElementById('logout-btn').addEventListener('click', async () => {
      await fetch('/api/auth/logout', { method: 'POST' });
      initLobby();
    });
    loadRooms();
  } else {
    authSection.style.display = 'block';
    lobbySection.style.display = 'none';
    navUser.innerHTML = '';
  }
}

initLobby();