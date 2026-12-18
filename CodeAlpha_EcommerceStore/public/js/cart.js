const cartItemsEl = document.getElementById('cart-items');
const checkoutCard = document.getElementById('checkout-card');
const subtotalEl = document.getElementById('summary-subtotal');
const totalEl = document.getElementById('summary-total');
const messageEl = document.getElementById('cart-message');
const checkoutForm = document.getElementById('checkout-form');
const fullNameInput = document.getElementById('full-name');

let currentUser = null;

function renderCart() {
  const cart = getCart();

  if (cart.length === 0) {
    cartItemsEl.innerHTML = `
      <p style="margin-bottom: 14px; color: var(--muted);">Your shopping cart is empty.</p>
      <a href="/" class="btn btn-primary">Browse Products</a>
    `;
    checkoutCard.style.display = 'none';
    return;
  }

  checkoutCard.style.display = 'block';

  let total = 0;
  cartItemsEl.innerHTML = cart
    .map((item, index) => {
      const lineTotal = item.price * item.quantity;
      total += lineTotal;
      return `
        <div class="cart-item">
          <div style="display: flex; align-items: center; gap: 14px;">
            <div style="background: #f1f5f9; border-radius: 10px; padding: 8px;">
              ${getProductArt(item.image, 52)}
            </div>
            <div>
              <a href="/product.html?id=${item.productId}" style="font-weight: 700;">
                ${escapeHtml(item.name)}
              </a>
              <div style="color: var(--muted); font-size: 0.9rem;">
                ${formatPrice(item.price)} each
              </div>
            </div>
          </div>

          <div style="display: flex; align-items: center; gap: 12px; flex-wrap: wrap;">
            <div class="qty-control">
              <button type="button" class="cart-minus" data-index="${index}">−</button>
              <span>${item.quantity}</span>
              <button type="button" class="cart-plus" data-index="${index}">+</button>
            </div>
            <strong>${formatPrice(lineTotal)}</strong>
            <button type="button" class="btn btn-danger btn-sm cart-remove" data-index="${index}">
              Remove
            </button>
          </div>
        </div>
      `;
    })
    .join('');

  subtotalEl.textContent = formatPrice(total);
  totalEl.textContent = formatPrice(total);

  // Quantity minus
  document.querySelectorAll('.cart-minus').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cart = getCart();
      const idx = Number(btn.dataset.index);
      if (cart[idx].quantity > 1) {
        cart[idx].quantity--;
      } else {
        cart.splice(idx, 1);
      }
      saveCart(cart);
      renderCart();
    });
  });

  // Quantity plus
  document.querySelectorAll('.cart-plus').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cart = getCart();
      const idx = Number(btn.dataset.index);
      if (cart[idx].quantity < cart[idx].stock) {
        cart[idx].quantity++;
        saveCart(cart);
        renderCart();
      } else {
        showToast('Maximum available stock reached');
      }
    });
  });

  // Remove item
  document.querySelectorAll('.cart-remove').forEach((btn) => {
    btn.addEventListener('click', () => {
      const cart = getCart();
      cart.splice(Number(btn.dataset.index), 1);
      saveCart(cart);
      renderCart();
    });
  });
}

// Submit order to backend
checkoutForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  messageEl.innerHTML = '';

  if (!currentUser) {
    messageEl.innerHTML = `
      <div class="alert alert-error">
        Please <a href="/login.html?redirect=/cart.html" style="text-decoration: underline; font-weight: 700;">log in or create an account</a> before placing your order.
      </div>
    `;
    return;
  }

  const cart = getCart();
  if (cart.length === 0) return;

  const payload = {
    fullName: fullNameInput.value,
    phone: document.getElementById('phone').value,
    address: document.getElementById('address').value,
    items: cart.map((item) => ({
      productId: item.productId,
      quantity: item.quantity
    }))
  };

  try {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (!res.ok) {
      messageEl.innerHTML = `<div class="alert alert-error">${escapeHtml(data.error)}</div>`;
      return;
    }

    // Clear cart & show order confirmation
    saveCart([]);
    checkoutForm.reset();
    renderCart();

    messageEl.innerHTML = `
      <div class="alert alert-success">
        <strong>Order #${data.orderId} Confirmed!</strong>
        Total amount: ${formatPrice(data.totalAmount)}.
        <a href="/login.html" style="text-decoration: underline; font-weight: 700; margin-left: 8px;">View Order History</a>
      </div>
    `;
  } catch {
    messageEl.innerHTML = `<div class="alert alert-error">Something went wrong while placing your order.</div>`;
  }
});

async function initCartPage() {
  currentUser = await loadNavUser();
  if (currentUser && !fullNameInput.value) {
    fullNameInput.value = currentUser.name;
  }
  renderCart();
}

initCartPage();