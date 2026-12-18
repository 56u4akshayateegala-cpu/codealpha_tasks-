const CART_KEY = 'codealpha_cart';

// Format numbers nicely in Indian Rupees (e.g., ₹2,999)
function formatPrice(amount) {
  return '₹' + Number(amount).toLocaleString('en-IN');
}

// Safely escape text before putting it inside HTML
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = String(text);
  return div.innerHTML;
}

// Show a small popup notification at the bottom-right
function showToast(message) {
  let toast = document.getElementById('toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'toast';
    toast.className = 'toast';
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, 2200);
}

// ==================== SHOPPING CART HELPERS ====================

function getCart() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY)) || [];
  } catch {
    return [];
  }
}

function saveCart(cart) {
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  updateCartBadge();
}

function addToCart(product, quantity = 1) {
  const cart = getCart();
  const existing = cart.find((item) => item.productId === product.id);

  if (existing) {
    existing.quantity = Math.min(existing.quantity + quantity, product.stock);
  } else {
    cart.push({
      productId: product.id,
      name: product.name,
      price: product.price,
      image: product.image,
      stock: product.stock,
      quantity
    });
  }

  saveCart(cart);
  showToast(`Added "${product.name}" to cart`);
}

function updateCartBadge() {
  const badge = document.getElementById('cart-count');
  if (!badge) return;
  const totalItems = getCart().reduce((sum, item) => sum + item.quantity, 0);
  badge.textContent = totalItems;
}

// ==================== NAVBAR AUTH HELPER ====================

async function loadNavUser() {
  updateCartBadge();
  const authNav = document.getElementById('auth-nav');
  if (!authNav) return null;

  try {
    const res = await fetch('/api/auth/me');
    const data = await res.json();

    if (data.user) {
      authNav.innerHTML = `
        <a href="/login.html" class="nav-link">Hi, ${escapeHtml(data.user.name)} (Orders)</a>
        <button id="logout-btn" class="btn btn-outline btn-sm">Logout</button>
      `;
      document.getElementById('logout-btn').addEventListener('click', async () => {
        await fetch('/api/auth/logout', { method: 'POST' });
        window.location.href = '/';
      });
      return data.user;
    } else {
      authNav.innerHTML = `<a href="/login.html" class="nav-link">Login / Register</a>`;
      return null;
    }
  } catch {
    authNav.innerHTML = `<a href="/login.html" class="nav-link">Login / Register</a>`;
    return null;
  }
}

// ==================== CLEAN PRODUCT SVG GRAPHICS ====================

function getProductArt(key, size = 110) {
  const icons = {
    headphones: `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none">
      <path d="M12 36V32C12 20.954 20.954 12 32 12C43.046 12 52 20.954 52 32V36" stroke="#4F46E5" stroke-width="4" stroke-linecap="round"/>
      <rect x="8" y="34" width="10" height="18" rx="5" fill="#4F46E5"/>
      <rect x="46" y="34" width="10" height="18" rx="5" fill="#4F46E5"/>
      <rect x="11" y="38" width="4" height="10" rx="2" fill="#A5B4FC"/>
      <rect x="49" y="38" width="4" height="10" rx="2" fill="#A5B4FC"/>
    </svg>`,
    keyboard: `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none">
      <rect x="6" y="18" width="52" height="28" rx="5" fill="#312E81"/>
      <rect x="11" y="23" width="6" height="5" rx="1" fill="#818CF8"/>
      <rect x="19" y="23" width="6" height="5" rx="1" fill="#A5B4FC"/>
      <rect x="27" y="23" width="6" height="5" rx="1" fill="#C7D2FE"/>
      <rect x="35" y="23" width="6" height="5" rx="1" fill="#A5B4FC"/>
      <rect x="43" y="23" width="10" height="5" rx="1" fill="#6366F1"/>
      <rect x="11" y="30" width="8" height="5" rx="1" fill="#A5B4FC"/>
      <rect x="21" y="30" width="6" height="5" rx="1" fill="#818CF8"/>
      <rect x="29" y="30" width="6" height="5" rx="1" fill="#C7D2FE"/>
      <rect x="37" y="30" width="16" height="5" rx="1" fill="#6366F1"/>
      <rect x="18" y="37" width="28" height="4" rx="1.5" fill="#E0E7FF"/>
    </svg>`,
    watch: `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none">
      <rect x="23" y="6" width="18" height="12" rx="3" fill="#6366F1"/>
      <rect x="23" y="46" width="18" height="12" rx="3" fill="#6366F1"/>
      <rect x="16" y="16" width="32" height="32" rx="8" fill="#1E1B4B"/>
      <rect x="20" y="20" width="24" height="24" rx="5" fill="#312E81"/>
      <path d="M32 25V32L37 35" stroke="#34D399" stroke-width="3" stroke-linecap="round"/>
    </svg>`,
    mouse: `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none">
      <rect x="19" y="10" width="26" height="44" rx="13" fill="#4F46E5"/>
      <path d="M19 26H45" stroke="#E0E7FF" stroke-width="2.5"/>
      <path d="M32 10V26" stroke="#E0E7FF" stroke-width="2.5"/>
      <rect x="30" y="15" width="4" height="7" rx="2" fill="#A5B4FC"/>
    </svg>`,
    stand: `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none">
      <path d="M12 20L32 14L52 24L32 30L12 20Z" fill="#6366F1"/>
      <path d="M22 26L14 48" stroke="#312E81" stroke-width="4" stroke-linecap="round"/>
      <path d="M42 28L50 48" stroke="#312E81" stroke-width="4" stroke-linecap="round"/>
      <path d="M10 48H54" stroke="#94A3B8" stroke-width="4" stroke-linecap="round"/>
    </svg>`,
    speaker: `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none">
      <rect x="16" y="8" width="32" height="48" rx="8" fill="#312E81"/>
      <circle cx="32" cy="22" r="5" fill="#818CF8"/>
      <circle cx="32" cy="40" r="10" fill="#4F46E5"/>
      <circle cx="32" cy="40" r="4" fill="#C7D2FE"/>
    </svg>`,
    hub: `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none">
      <rect x="10" y="22" width="44" height="20" rx="5" fill="#4F46E5"/>
      <rect x="16" y="28" width="7" height="8" rx="1.5" fill="#E0E7FF"/>
      <rect x="26" y="28" width="7" height="8" rx="1.5" fill="#E0E7FF"/>
      <rect x="36" y="28" width="7" height="8" rx="1.5" fill="#E0E7FF"/>
      <circle cx="48" cy="32" r="2.5" fill="#34D399"/>
      <path d="M10 32H4" stroke="#6366F1" stroke-width="3" stroke-linecap="round"/>
    </svg>`,
    backpack: `<svg width="${size}" height="${size}" viewBox="0 0 64 64" fill="none">
      <path d="M24 16V12C24 9.79 25.79 8 28 8H36C38.21 8 40 9.79 40 12V16" stroke="#312E81" stroke-width="4"/>
      <rect x="14" y="16" width="36" height="40" rx="10" fill="#4F46E5"/>
      <rect x="20" y="33" width="24" height="17" rx="5" fill="#312E81"/>
      <path d="M24 25H40" stroke="#C7D2FE" stroke-width="3" stroke-linecap="round"/>
    </svg>`
  };
  return icons[key] || icons.headphones;
}