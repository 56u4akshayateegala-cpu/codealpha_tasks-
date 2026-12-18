const authMessage = document.getElementById('auth-message');
const loginTabBtn = document.getElementById('show-login-tab');
const registerTabBtn = document.getElementById('show-register-tab');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');

loginTabBtn.addEventListener('click', () => {
  loginTabBtn.classList.add('active');
  registerTabBtn.classList.remove('active');
  loginForm.style.display = 'block';
  registerForm.style.display = 'none';
  authMessage.innerHTML = '';
});

registerTabBtn.addEventListener('click', () => {
  registerTabBtn.classList.add('active');
  loginTabBtn.classList.remove('active');
  registerForm.style.display = 'block';
  loginForm.style.display = 'none';
  authMessage.innerHTML = '';
});

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  authMessage.innerHTML = '';

  const email = document.getElementById('login-email').value;
  const password = document.getElementById('login-password').value;

  const res = await fetch('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  });
  const data = await res.json();

  if (!res.ok) {
    authMessage.innerHTML = `<div class="alert alert-error">${escapeHtml(data.error)}</div>`;
    return;
  }

  window.location.href = '/';
});

registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  authMessage.innerHTML = '';

  const name = document.getElementById('reg-name').value;
  const username = document.getElementById('reg-username').value;
  const email = document.getElementById('reg-email').value;
  const password = document.getElementById('reg-password').value;

  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, username, email, password })
  });
  const data = await res.json();

  if (!res.ok) {
    authMessage.innerHTML = `<div class="alert alert-error">${escapeHtml(data.error)}</div>`;
    return;
  }

  window.location.href = '/';
});

loadNavUser();