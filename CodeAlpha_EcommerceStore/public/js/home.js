let activeCategory = 'All';
let searchTerm = '';
let loadedProducts = [];

const grid = document.getElementById('products-grid');
const pillsContainer = document.getElementById('category-pills');
const searchInput = document.getElementById('search-input');

async function fetchProducts() {
  const params = new URLSearchParams();
  if (activeCategory !== 'All') params.set('category', activeCategory);
  if (searchTerm.trim()) params.set('search', searchTerm.trim());

  const res = await fetch('/api/products?' + params.toString());
  loadedProducts = await res.json();
  renderProducts();
}

function renderProducts() {
  if (loadedProducts.length === 0) {
    grid.innerHTML = '<p>No products matched your search.</p>';
    return;
  }

  grid.innerHTML = loadedProducts
    .map((product) => {
      const outOfStock = product.stock <= 0;
      return `
        <article class="product-card">
          <a href="/product.html?id=${product.id}" class="product-thumb">
            ${getProductArt(product.image)}
          </a>
          <div class="product-body">
            <span class="product-category">${escapeHtml(product.category)}</span>
            <a href="/product.html?id=${product.id}" class="product-title">
              ${escapeHtml(product.name)}
            </a>
            <p class="product-desc">${escapeHtml(product.description)}</p>
            <div class="product-footer">
              <span class="product-price">${formatPrice(product.price)}</span>
              <div>
                <a href="/product.html?id=${product.id}" class="btn btn-outline btn-sm">Details</a>
                <button
                  class="btn btn-primary btn-sm add-cart-btn"
                  data-id="${product.id}"
                  ${outOfStock ? 'disabled' : ''}
                >
                  ${outOfStock ? 'Sold Out' : 'Add'}
                </button>
              </div>
            </div>
          </div>
        </article>
      `;
    })
    .join('');

  // Attach click events to all "Add" buttons
  document.querySelectorAll('.add-cart-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.id);
      const product = loadedProducts.find((p) => p.id === id);
      if (product) addToCart(product, 1);
    });
  });
}

// Category button clicks
pillsContainer.addEventListener('click', (e) => {
  if (!e.target.classList.contains('pill')) return;
  document.querySelectorAll('.pill').forEach((p) => p.classList.remove('active'));
  e.target.classList.add('active');
  activeCategory = e.target.dataset.category;
  fetchProducts();
});

// Live search typing
searchInput.addEventListener('input', (e) => {
  searchTerm = e.target.value;
  fetchProducts();
});

// Run when page opens
loadNavUser();
fetchProducts();