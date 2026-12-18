const container = document.getElementById('product-details');
const params = new URLSearchParams(window.location.search);
const productId = params.get('id');

let selectedQty = 1;

async function loadProduct() {
  if (!productId) {
    container.innerHTML = '<div class="card"><p>No product selected.</p></div>';
    return;
  }

  try {
    const res = await fetch(`/api/products/${productId}`);
    if (!res.ok) {
      container.innerHTML = '<div class="card"><p>Product not found.</p></div>';
      return;
    }

    const product = await res.json();
    document.title = `${product.name} — AlphaShop`;

    const outOfStock = product.stock <= 0;
    const specsHtml = product.specs
      .map((spec) => `<li>${escapeHtml(spec)}</li>`)
      .join('');

    container.innerHTML = `
      <div class="details-layout">
        <div class="details-visual">
          ${getProductArt(product.image, 190)}
        </div>
        <div class="details-info">
          <span class="product-category">${escapeHtml(product.category)}</span>
          <h1>${escapeHtml(product.name)}</h1>
          <div class="product-price">${formatPrice(product.price)}</div>
          <span class="stock-badge">
            ${outOfStock ? 'Out of Stock' : `In Stock (${product.stock} available)`}
          </span>
          <p>${escapeHtml(product.description)}</p>

          <h3 style="margin-top: 18px;">Key Features</h3>
          <ul class="specs-list">${specsHtml}</ul>

          <div class="qty-row">
            <div class="qty-control">
              <button id="qty-minus" type="button">−</button>
              <span id="qty-value">1</span>
              <button id="qty-plus" type="button">+</button>
            </div>
            <button id="add-btn" class="btn btn-primary" ${outOfStock ? 'disabled' : ''}>
              ${outOfStock ? 'Sold Out' : 'Add to Cart'}
            </button>
            <a href="/cart.html" class="btn btn-outline">Go to Cart</a>
          </div>
        </div>
      </div>
    `;

    const qtyValueEl = document.getElementById('qty-value');

    document.getElementById('qty-minus').addEventListener('click', () => {
      if (selectedQty > 1) {
        selectedQty--;
        qtyValueEl.textContent = selectedQty;
      }
    });

    document.getElementById('qty-plus').addEventListener('click', () => {
      if (selectedQty < product.stock) {
        selectedQty++;
        qtyValueEl.textContent = selectedQty;
      }
    });

    document.getElementById('add-btn').addEventListener('click', () => {
      addToCart(product, selectedQty);
    });
  } catch {
    container.innerHTML = '<div class="card"><p>Failed to load product details.</p></div>';
  }
}

loadNavUser();
loadProduct();