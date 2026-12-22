let currentCurrency = ''; // Blank = Auto-detect via Vercel Geo IP
let currentCategory = '';
let currentQuery = '';
let cart = [];

window.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => {
    document.getElementById('splash-screen').classList.add('hidden');
  }, 1200);

  loadProducts();
  setupScrollBehavior();
});

// Scroll Down = Footer + Open Search Box dono smoothly hide honge
function setupScrollBehavior() {
  const bottomNav = document.getElementById('bottom-nav');
  const searchDrawer = document.getElementById('search-drawer');
  const searchInput = document.getElementById('search-input');
  let lastScrollY = window.scrollY;
  let ticking = false;

  window.addEventListener('scroll', () => {
    if (!ticking) {
      window.requestAnimationFrame(() => {
        const currentScrollY = window.scrollY;
        const delta = currentScrollY - lastScrollY;

        if (delta > 6 && currentScrollY > 25) {
          bottomNav.classList.add('nav-hidden');
          if (searchDrawer.classList.contains('open')) {
            searchDrawer.classList.remove('open');
            searchInput.blur();
          }
        } else if (delta < -6) {
          bottomNav.classList.remove('nav-hidden');
        }

        lastScrollY = currentScrollY;
        ticking = false;
      });
      ticking = true;
    }
  }, { passive: true });
}

// Currency Toggle Button (INR ₹ <-> USD $)
document.getElementById('currency-toggle').addEventListener('click', () => {
  currentCurrency = currentCurrency === 'USD' ? 'INR' : 'USD';
  loadProducts();
});

// Search Toggle
document.getElementById('toggle-search').addEventListener('click', () => {
  const drawer = document.getElementById('search-drawer');
  drawer.classList.toggle('open');
  if (drawer.classList.contains('open')) {
    document.getElementById('search-input').focus();
  }
});

let searchTimer;
document.getElementById('search-input').addEventListener('input', (e) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    currentCategory = '';
    currentQuery = e.target.value.trim();
    switchTab('home');
    loadProducts();
  }, 300);
});

// Tab Switching
const navBtns = document.querySelectorAll('.nav-item');
const views = document.querySelectorAll('.tab-view');

function switchTab(tabName) {
  navBtns.forEach(b => b.classList.toggle('active', b.dataset.tab === tabName));
  views.forEach(v => v.classList.toggle('active', v.id === `tab-${tabName}`));
  document.getElementById('bottom-nav').classList.remove('nav-hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

navBtns.forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));

function filterCategory(cat) {
  currentCategory = cat;
  currentQuery = '';
  switchTab('home');
  loadProducts();
}

// Cart Logic
function addToCart(item, btnEl) {
  cart.push(item);
  document.getElementById('cart-count').textContent = cart.length;
  document.getElementById('cart-count').classList.add('show');
  document.getElementById('header-cart-dot').classList.add('show');

  if (btnEl) {
    const oldText = btnEl.textContent;
    btnEl.textContent = 'Added';
    btnEl.style.background = '#2563EB';
    setTimeout(() => {
      btnEl.textContent = oldText;
      btnEl.style.background = '';
    }, 700);
  }
  renderCart();
}

function renderCart() {
  const container = document.getElementById('cart-items');
  const empty = document.getElementById('cart-empty');
  if (!cart.length) {
    container.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';
  container.innerHTML = cart.map((i, idx) => `
    <div class="cat-card" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
      <div>
        <div class="pin-origin">${i.origin}</div>
        <div class="pin-title">${i.title}</div>
        <div class="pin-price">${i.price}</div>
      </div>
      <button class="pin-save-btn" style="position:static;background:#DC2626;" onclick="removeCart(${idx})">Remove</button>
    </div>
  `).join('');
}

function removeCart(idx) {
  cart.splice(idx, 1);
  document.getElementById('cart-count').textContent = cart.length;
  if (!cart.length) {
    document.getElementById('cart-count').classList.remove('show');
    document.getElementById('header-cart-dot').classList.remove('show');
  }
  renderCart();
}

// Fetch & Render Products
// Helper: Render 6 Pinterest-style White Glass Shimmer Cards while loading
function showSkeletonGrid() {
  const grid = document.getElementById('product-grid');
  const heights = [210, 165, 235, 180, 220, 170];
  grid.innerHTML = heights.map(h => `
    <div class="skeleton-card">
      <div class="skeleton-box" style="height: ${h}px; width: 100%;"></div>
      <div class="sk-meta">
        <div class="skeleton-box sk-line short"></div>
        <div class="skeleton-box sk-line title"></div>
        <div class="skeleton-box sk-line price"></div>
      </div>
    </div>
  `).join('');
}

// Fetch & Render Products
async function loadProducts() {
  showSkeletonGrid();

  const params = new URLSearchParams();
  if (currentCategory) params.set('category', currentCategory);
  if (currentQuery) params.set('q', currentQuery);
  if (currentCurrency) params.set('currency', currentCurrency);

  try {
    const res = await fetch(`/api/mart${params.toString() ? '?' + params.toString() : ''}`);
    const data = await res.json();

    if (data.currency) {
      currentCurrency = data.currency;
      document.getElementById('currency-toggle').textContent = data.currency === 'INR' ? 'INR ₹' : 'USD $';
    }
    if (data.country) {
      document.getElementById('region-badge').textContent = `${data.country} • LIVE`;
    }

    const grid = document.getElementById('product-grid');
    if (!data.products || !data.products.length) {
      grid.innerHTML = '<p style="color:#686B78;font-size:13px;padding:10px;">No products found.</p>';
      return;
    }

    grid.innerHTML = data.products.map((item, idx) => `
      <div class="pin-card" style="animation-delay: ${Math.min(idx * 40, 400)}ms">
        <div class="pin-img-box">
          <img class="pin-img" src="${item.image}" alt="${item.title}" loading="lazy" />
          <button class="pin-save-btn" onclick='addToCart(${JSON.stringify(item).replace(/'/g, "&apos;")}, this)'>+ Cart</button>
        </div>
        <div class="pin-meta">
          <div class="pin-origin">${item.origin}</div>
          <div class="pin-title">${item.title}</div>
          <div class="pin-price">${item.price}</div>
        </div>
      </div>
    `).join('');
  } catch (err) {
    setTimeout(loadProducts, 2000);
  }
}

