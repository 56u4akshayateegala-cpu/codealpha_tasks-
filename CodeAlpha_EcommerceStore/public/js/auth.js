const authSection = document.getElementById('auth-section');
const accountSection = document.getElementById('account-section');
const authMessage = document.getElementById('auth-message');

const loginTabBtn = document.getElementById('show-login-tab');
const registerTabBtn = document.getElementById('show-register-tab');
const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');

const params = new URLSearchParams(window.location.search);
const redirectUrl = params.get('redirect');

// Switch between Login and Register tabs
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

// Handle Login submit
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

  window.location.href = redirectUrl || '/';
});

// Handle Register submit
registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  authMessage.innerHTML = '';

  const name = document.getElementById('reg-name').value;
  const email = document.getElementById('reg-email').value;
  const password = document.getElementById('reg-password').value;

  const res = await fetch('/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email, password })
  });
  const data = await res.json();

  if (!res.ok) {
    authMessage.innerHTML = `<div class="alert alert-error">${escapeHtml(data.error)}</div>`;
    return;
  }

  window.location.href = redirectUrl || '/';
});

// Load logged-in user's order history
async function loadOrders() {
  const ordersList = document.getElementById('orders-list');
  const res = await fetch('/api/orders/my');
  const orders = await res.json();

  if (orders.length === 0) {
    ordersList.innerHTML = '<p style="color: var(--muted);">You have not placed any orders yet.</p>';
    return;
  }

  ordersList.innerHTML = orders
    .map((order) => {
      const itemsHtml = order.items
        .map(
          (item) => `
            <li style="margin-bottom: 4px;">
              ${escapeHtml(item.product_name)} × ${item.quantity}
              — <strong>${formatPrice(item.price * item.quantity)}</strong>
            </li>
          `
        )
        .join('');

      return `
        <div class="order-card">
          <div style="display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 8px; margin-bottom: 10px;">
            <strong>Order #${order.id}</strong>
            <span class="stock-badge" style="margin: 0;">${escapeHtml(order.status)}</span>
          </div>
          <p style="font-size: 0.88rem; color: var(--muted); margin-bottom: 10px;">
            Placed on ${escapeHtml(order.created_at)} • Deliver to: ${escapeHtml(order.full_name)}, ${escapeHtml(order.address)} (${escapeHtml(order.phone)})
          </p>
          <ul style="padding-left: 18px; margin-bottom: 10px;">${itemsHtml}</ul>
          <div style="font-weight: 700;">Total Paid: ${formatPrice(order.total_amount)}</div>
        </div>
      `;
    })
    .join('');
}

async function initAuthPage() {
  const user = await loadNavUser();
  if (user) {
    authSection.style.display = 'none';
    accountSection.style.display = 'block';
    document.getElementById('account-name').textContent = `Welcome, ${user.name}!`;
    document.getElementById('account-email').textContent = user.email;
    loadOrders();
  } else {
    authSection.style.display = 'block';
    accountSection.style.display = 'none';
  }
}

initAuthPage();