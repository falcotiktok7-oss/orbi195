let currentCurrency = '';
let currentCategory = '';
let currentQuery = '';
let currentPage = 1;
let isLoading = false;
let hasMore = true;
let cart = [];

const CART_ICON_SVG = `
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
    <path d="M2.5 3.5h2.2c.8 0 1.5.5 1.7 1.3L8.2 14c.2.8.9 1.3 1.7 1.3h7.8c.8 0 1.5-.5 1.7-1.3l1.3-5.8H6.8" />
    <path d="M9.9 15.3c-1.1 0-2 .9-2 2s.9 2 2 2h8.3" />
    <circle cx="10.2" cy="20.2" r="1.4" />
    <circle cx="17.2" cy="20.2" r="1.4" />
  </svg>
`;

window.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => document.getElementById('splash-screen').classList.add('hidden'), 1200);
  loadProducts(true);
  setupScrollBehavior();
  startSearchPlaceholderAnimation();
  renderOrders();
});

function startSearchPlaceholderAnimation() {
  const input = document.getElementById('search-input');
  if (!input) return;

  const bestSellers = [
    'Search wireless earbuds & ANC headphones...',
    'Search luxury chronograph watches...',
    'Search Apple iPhone & Pro laptops...',
    'Search designer handbags & totes...',
    'Search limited edition sneakers...',
    'Search niche perfumes & fragrances...',
    'Search smart LED home decor...'
  ];

  let wordIdx = 0;
  let charIdx = 0;
  let isDeleting = false;

  function typeLoop() {
    if (input.value.trim().length > 0) {
      setTimeout(typeLoop, 500);
      return;
    }

    const currentText = bestSellers[wordIdx];

    if (!isDeleting) {
      charIdx++;
      input.setAttribute('placeholder', currentText.substring(0, charIdx) + '|');
      if (charIdx === currentText.length) {
        isDeleting = true;
        setTimeout(typeLoop, 1400);
        return;
      }
      setTimeout(typeLoop, 55);
    } else {
      charIdx--;
      input.setAttribute('placeholder', currentText.substring(0, charIdx) + (charIdx > 0 ? '|' : ''));
      if (charIdx === 0) {
        isDeleting = false;
        wordIdx = (wordIdx + 1) % bestSellers.length;
        setTimeout(typeLoop, 300);
        return;
      }
      setTimeout(typeLoop, 32);
    }
  }

  typeLoop();
}

function setupScrollBehavior() {
  const bottomNav = document.getElementById('bottom-nav');
  let lastScrollY = window.scrollY;
  let ticking = false;

  window.addEventListener('scroll', () => {
    if (!ticking) {
      window.requestAnimationFrame(() => {
        const currentScrollY = window.scrollY;
        const delta = currentScrollY - lastScrollY;

        if (delta > 6 && currentScrollY > 25) {
          bottomNav.classList.add('nav-hidden');
        } else if (delta < -6) {
          bottomNav.classList.remove('nav-hidden');
        }

        const nearBottom = window.innerHeight + currentScrollY >= document.body.offsetHeight - 500;
        if (nearBottom && !isLoading && hasMore && document.getElementById('tab-home').classList.contains('active')) {
          currentPage += 1;
          loadProducts(false);
        }

        lastScrollY = currentScrollY;
        ticking = false;
      });
      ticking = true;
    }
  }, { passive: true });
}

document.getElementById('currency-toggle').addEventListener('click', () => {
  currentCurrency = currentCurrency === 'USD' ? 'INR' : 'USD';
  loadProducts(true);
});

// Half-Screen Blur Search Overlay & History
const HISTORY_KEY = 'vexa_search_history';

function openSearchOverlay() {
  const overlay = document.getElementById('search-overlay');
  overlay.classList.add('open');
  renderSearchHistory();
  setTimeout(() => document.getElementById('search-input').focus(), 120);
}

function closeSearchOverlay() {
  const overlay = document.getElementById('search-overlay');
  const input = document.getElementById('search-input');
  if (input) input.blur();
  if (overlay) overlay.classList.remove('open');
}

function getSearchHistory() {
  try {
    return JSON.parse(localStorage.getItem(HISTORY_KEY)) || [];
  } catch (e) {
    return [];
  }
}

function saveSearchTerm(term) {
  if (!term) return;
  let list = getSearchHistory().filter(item => item.toLowerCase() !== term.toLowerCase());
  list.unshift(term);
  if (list.length > 5) list = list.slice(0, 5);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
}

function deleteHistoryTerm(e, term) {
  e.stopPropagation();
  const list = getSearchHistory().filter(item => item !== term);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
  renderSearchHistory();
}

function clearAllHistory() {
  localStorage.removeItem(HISTORY_KEY);
  renderSearchHistory();
}

function runHistorySearch(term) {
  const input = document.getElementById('search-input');
  input.value = term;
  currentCategory = '';
  currentQuery = term;
  saveSearchTerm(term);
  closeSearchOverlay();

  navBtns.forEach(b => b.classList.toggle('active', b.dataset.tab === 'home'));
  views.forEach(v => v.classList.toggle('active', v.id === 'tab-home'));
  window.scrollTo({ top: 0, behavior: 'smooth' });
  loadProducts(true);
}

function renderSearchHistory() {
  const body = document.getElementById('search-history-body');
  if (!body) return;

  const history = getSearchHistory();
  const trending = ['Watches', 'iPhone', 'Laptops', 'Sneakers', 'Perfumes', 'Bags', 'Sunglasses'];

  const clockSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#686B78" stroke-width="2"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>`;
  const sparkSvg = `<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg>`;

  let html = '';

  if (history.length > 0) {
    html += `
      <div class="sheet-label">
        <span>Recent Searches</span>
        <button type="button" class="clear-all-btn" onclick="clearAllHistory()">Clear All</button>
      </div>
      <div class="recent-list">
        ${history.map(term => `
          <div class="recent-row" onclick="runHistorySearch('${term.replace(/'/g, "\\'")}')">
            <div class="recent-left">${clockSvg}<span>${term}</span></div>
            <span style="color:#9CA3AF;font-size:16px;padding:0 4px;" onclick="deleteHistoryTerm(event, '${term.replace(/'/g, "\\'")}')">&times;</span>
          </div>
        `).join('')}
      </div>
    `;
  }

  html += `
    <div class="sheet-label"><span>Popular Worldwide</span></div>
    <div class="trending-wrap">
      ${trending.map(t => `<div class="trend-tag" onclick="runHistorySearch('${t}')">${sparkSvg}<span>${t}</span></div>`).join('')}
    </div>
  `;

  body.innerHTML = html;
}

document.getElementById('toggle-search').addEventListener('click', openSearchOverlay);
document.getElementById('close-search').addEventListener('click', closeSearchOverlay);

document.getElementById('search-overlay').addEventListener('click', (e) => {
  if (e.target.id === 'search-overlay') closeSearchOverlay();
});

document.getElementById('search-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('search-input');
  const q = input.value.trim();

  currentCategory = '';
  currentQuery = q;
  if (q) saveSearchTerm(q);

  closeSearchOverlay();

  navBtns.forEach(b => b.classList.toggle('active', b.dataset.tab === 'home'));
  views.forEach(v => v.classList.toggle('active', v.id === 'tab-home'));
  window.scrollTo({ top: 0, behavior: 'smooth' });
  loadProducts(true);
});

const navBtns = document.querySelectorAll('.nav-item');
const views = document.querySelectorAll('.tab-view');

function switchTab(tabName) {
  navBtns.forEach(b => b.classList.toggle('active', b.dataset.tab === tabName));
  views.forEach(v => v.classList.toggle('active', v.id === `tab-${tabName}`));
  document.getElementById('bottom-nav').classList.remove('nav-hidden');

  if (tabName === 'home') {
    const searchInput = document.getElementById('search-input');
    if (searchInput && searchInput.value !== '') {
      searchInput.value = '';
    }
    closeSearchOverlay();
    if (currentQuery !== '' || currentCategory !== '') {
      currentQuery = '';
      currentCategory = '';
      loadProducts(true);
    }
  }

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

navBtns.forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));

function filterCategory(cat) {
  const searchInput = document.getElementById('search-input');
  if (searchInput) searchInput.value = '';
  currentQuery = '';
  currentCategory = cat;

  navBtns.forEach(b => b.classList.toggle('active', b.dataset.tab === 'home'));
  views.forEach(v => v.classList.toggle('active', v.id === 'tab-home'));
  document.getElementById('bottom-nav').classList.remove('nav-hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
  loadProducts(true);
}

function addToCart(item, btnEl) {
  const existingIdx = cart.findIndex(c => c.id === item.id);
  if (existingIdx > -1) {
    cart[existingIdx].qty = (cart[existingIdx].qty || 1) + 1;
  } else {
    cart.push({ ...item, qty: 1 });
  }

  updateCartBadge();
  if (btnEl) {
    btnEl.classList.add('added');
    setTimeout(() => btnEl.classList.remove('added'), 650);
  }
  renderCart();
}

function updateCartBadge() {
  const badge = document.getElementById('header-cart-badge');
  const totalQty = cart.reduce((sum, i) => sum + (i.qty || 1), 0);
  badge.textContent = totalQty;
  if (totalQty > 0) badge.classList.add('show');
  else badge.classList.remove('show');
}

function changeCartQty(idx, delta) {
  if (!cart[idx]) return;
  const nextQty = (cart[idx].qty || 1) + delta;
  if (nextQty <= 0) {
    cart.splice(idx, 1);
  } else {
    cart[idx].qty = nextQty;
  }
  updateCartBadge();
  renderCart();
}

function parsePriceValue(priceStr) {
  if (!priceStr) return 0;
  return parseFloat(String(priceStr).replace(/[^0-9.]/g, '')) || 0;
}

function formatCartTotal(items) {
  if (!items.length) return '₹0';
  const isUsd = String(items[0].price || '').includes('$');
  const sum = items.reduce((acc, item) => acc + parsePriceValue(item.price) * (item.qty || 1), 0);
  return isUsd ? `$${sum.toFixed(2)}` : `₹${Math.round(sum).toLocaleString('en-IN')}`;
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

  const itemsHtml = cart.map((i, idx) => `
    <div class="cat-card" style="display:flex;gap:12px;margin-bottom:12px;padding:12px;align-items:flex-start;">
      <img src="${i.image}" alt="${i.title}" onclick='openProductModal(${JSON.stringify(i).replace(/'/g, "&apos;")})'
           style="width:74px;height:74px;border-radius:14px;object-fit:cover;background:#F4F5F8;flex-shrink:0;cursor:pointer;" />
      <div style="flex:1;min-width:0;">
        <div class="pin-origin">${i.origin}</div>
        <div style="font-size:13px;font-weight:700;color:#0D0E12;line-height:1.35;margin-bottom:4px;">${i.title}</div>
        <div style="font-size:11px;color:#686B78;margin-bottom:8px;">Global Verified Direct Dispatch</div>
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <span class="pin-price">${i.price}</span>
          <div style="display:flex;align-items:center;gap:6px;">
            <button type="button" class="icon-btn" style="width:26px;height:26px;font-weight:800;" onclick="changeCartQty(${idx}, -1)">-</button>
            <span style="font-size:12px;font-weight:800;min-width:16px;text-align:center;">${i.qty || 1}</span>
            <button type="button" class="icon-btn" style="width:26px;height:26px;font-weight:800;" onclick="changeCartQty(${idx}, 1)">+</button>
            <button type="button" class="icon-btn" style="background:#FEE2E2;color:#DC2626;width:auto;height:26px;padding:0 9px;font-size:10px;font-weight:700;margin-left:4px;" onclick="removeCart(${idx})">Remove</button>
          </div>
        </div>
      </div>
    </div>
  `).join('');

  const totalQty = cart.reduce((sum, i) => sum + (i.qty || 1), 0);

  container.innerHTML = itemsHtml + `
    <div class="cat-card" style="margin-top:14px;background:#F8F9FB;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-size:12px;color:#686B78;">
        <span>Global Express Shipping</span>
        <span style="color:#16A34A;font-weight:700;">FREE</span>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;padding-top:8px;border-top:1px solid rgba(17,17,17,0.08);margin-bottom:12px;">
        <span style="font-size:14px;font-weight:700;color:#0D0E12;">Total (${totalQty} ${totalQty === 1 ? 'item' : 'items'})</span>
        <span style="font-size:18px;font-weight:900;color:#2563EB;">${formatCartTotal(cart)}</span>
      </div>
      <button type="button" class="primary-cta-btn" onclick="openCartCheckout()">Proceed to Checkout</button>
    </div>
  `;
}

function removeCart(idx) {
  cart.splice(idx, 1);
  updateCartBadge();
  renderCart();
}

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

async function loadProducts(reset = true) {
  if (isLoading) return;
  isLoading = true;

  const grid = document.getElementById('product-grid');
  const loader = document.getElementById('scroll-loader');

  if (reset) {
    currentPage = 1;
    hasMore = true;
    showSkeletonGrid();
    loader.textContent = '';
  } else {
    loader.textContent = 'Loading more drops...';
  }

  const params = new URLSearchParams();
  params.set('page', currentPage);
  if (currentCategory) params.set('category', currentCategory);
  if (currentQuery) params.set('q', currentQuery);
  if (currentCurrency) params.set('currency', currentCurrency);

  try {
    const res = await fetch(`/api/mart?${params.toString()}`);
    const data = await res.json();

    if (data.currency) {
      currentCurrency = data.currency;
      document.getElementById('currency-toggle').textContent = data.currency === 'INR' ? 'INR ₹' : 'USD $';
    }
    if (data.country) {
      document.getElementById('region-badge').textContent = `${data.country} • LIVE`;
    }

    hasMore = Boolean(data.hasMore);
    const customDrops = reset && !currentCategory && !currentQuery
      ? JSON.parse(localStorage.getItem('vexa_custom_drops') || '[]')
      : [];
    const items = [...customDrops, ...(data.products || [])];

    if (items.length === 0 && hasMore) {
      isLoading = false;
      currentPage += 1;
      return loadProducts(false);
    }

    const html = items.map((item, idx) => `
      <div class="pin-card" style="animation-delay: ${Math.min(idx * 35, 350)}ms">
        <div class="pin-img-box" style="cursor:pointer;" onclick='openProductModal(${JSON.stringify(item).replace(/'/g, "&apos;")})'>
          <img class="pin-img" src="${item.image}" alt="${item.title}" loading="lazy" />
        </div>
        <div class="pin-meta">
          <div class="pin-origin">${item.origin}</div>
          <div class="pin-title">${item.title}</div>
          <div class="pin-bottom-row">
            <span class="pin-price">${item.price}</span>
            <button class="cart-icon-btn" aria-label="Add to Cart" onclick='addToCart(${JSON.stringify(item).replace(/'/g, "&apos;")}, this)'>
              ${CART_ICON_SVG}
            </button>
          </div>
        </div>
      </div>
    `).join('');

    if (reset) {
      grid.innerHTML = html || '<p style="color:#686B78;font-size:13px;padding:10px;">No products found.</p>';
    } else {
      grid.insertAdjacentHTML('beforeend', html);
    }

    loader.textContent = hasMore ? '' : 'All global drops loaded.';
  } catch (err) {
    loader.textContent = '';
  } finally {
    isLoading = false;
  }
}

// 1. PRODUCT QUICK-VIEW MODAL
let activeModalItem = null;

function openProductModal(item) {
  activeModalItem = item;
  const body = document.getElementById('modal-product-body');
  body.innerHTML = `
    <img src="${item.image}" alt="${item.title}" style="width:100%;max-height:290px;object-fit:contain;background:#F4F5F8;border-radius:16px;margin-bottom:14px;" />
    <div class="pin-origin">${item.origin}</div>
    <div style="font-size:17px;font-weight:800;color:#0D0E12;margin-bottom:6px;">${item.title}</div>
    <div style="font-size:20px;font-weight:900;color:#2563EB;margin-bottom:10px;">${item.price}</div>
    <p style="font-size:12.5px;color:#686B78;line-height:1.45;margin-bottom:16px;">
      Verified global direct dispatch with worldwide end-to-end tracking &amp; buyer protection.
    </p>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
      <button type="button" class="secondary-cta-btn" onclick="addToCart(activeModalItem); closeProductModal();">Add to Cart</button>
      <button type="button" class="primary-cta-btn" style="margin-top:0;" onclick="buyNowSingle(activeModalItem)">Buy Now</button>
    </div>
  `;
  document.getElementById('product-modal').classList.add('open');
}

function closeProductModal() {
  document.getElementById('product-modal').classList.remove('open');
}

// 2. EXPRESS CHECKOUT & LIVE ORDER TRACKING
let checkoutItems = [];

function buyNowSingle(item) {
  closeProductModal();
  checkoutItems = [item];
  openCheckoutModal();
}

function openCartCheckout() {
  if (!cart.length) return;
  checkoutItems = [...cart];
  openCheckoutModal();
}

function openCheckoutModal() {
  const totalFormatted = formatCartTotal(checkoutItems);
  document.getElementById('checkout-summary').textContent =
    `Items: ${checkoutItems.length} • Payable Total: ${totalFormatted}`;
  document.getElementById('checkout-modal').classList.add('open');
}

function closeCheckoutModal() {
  document.getElementById('checkout-modal').classList.remove('open');
}

function triggerWorldwideOrderSuccess(orderId) {
  const screen = document.getElementById('order-success-screen');
  if (!screen) return;

  screen.innerHTML = `
    <style>
      #order-success-screen {
        background: radial-gradient(circle at top, #6EE7B7 0%, #34D399 42%, #10B981 100%) !important;
      }
      .single-launch-stage {
        position: relative;
        width: 170px;
        height: 170px;
        display: flex;
        align-items: center;
        justify-content: center;
        margin-bottom: 10px;
      }
      .center-morph-svg {
        width: 170px;
        height: 170px;
        overflow: visible;
      }
      /* Phase 1: White Circle + Green ✓ */
      .phase1-group {
        transform-origin: 85px 85px;
        animation:
          orbPopIn 0.4s cubic-bezier(0.34, 1.56, 0.64, 1) forwards,
          phase1MorphOut 0.4s ease-in 0.8s forwards;
      }
      @keyframes orbPopIn {
        0% { transform: scale(0.4); opacity: 0; }
        100% { transform: scale(1); opacity: 1; }
      }
      @keyframes phase1MorphOut {
        0% { transform: scale(1) rotate(0deg); opacity: 1; }
        100% { transform: scale(0.75) rotate(-18deg); opacity: 0; }
      }
      .tick-stroke {
        stroke-dasharray: 52;
        stroke-dashoffset: 52;
        animation: tickDraw 0.42s cubic-bezier(0.22, 1, 0.36, 1) 0.15s forwards;
      }
      @keyframes tickDraw {
        to { stroke-dashoffset: 0; }
      }

      /* Phase 2: Exact image_2HfnvX Sculpted White Emblem Morph In */
      .phase2-emblem {
        transform-origin: 85px 85px;
        opacity: 0;
        transform: scale(0.75) rotate(12deg);
        animation: emblemMorphIn 0.45s cubic-bezier(0.16, 1, 0.3, 1) 0.88s forwards;
      }
      @keyframes emblemMorphIn {
        0% { opacity: 0; transform: scale(0.75) rotate(12deg); }
        100% { opacity: 1; transform: scale(1) rotate(0deg); }
      }

      /* Rocket Blasts Off Top-Right After Emblem Forms */
      .emblem-rocket {
        transform-origin: 128px 56px;
        animation: rocketLaunch 0.9s cubic-bezier(0.55, 0.05, 0.68, 0.19) 1.45s forwards;
      }
      @keyframes rocketLaunch {
        0% { transform: translate(0, 0) scale(1); opacity: 1; }
        20% { transform: translate(-2px, 2px) scale(0.95); opacity: 1; }
        100% { transform: translate(85px, -68px) scale(1.1); opacity: 0; }
      }
    </style>

    <div class="single-launch-stage">
      <svg class="center-morph-svg" viewBox="0 0 170 170" fill="none">
        <!-- PHASE 1: Clean White Circle + Green ✓ -->
        <g class="phase1-group">
          <circle cx="85" cy="85" r="46" fill="#FFFFFF" />
          <path class="tick-stroke" d="M67 86L79 98L104 72" stroke="#10B981" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" />
        </g>

        <!-- PHASE 2: Exact Sculpted White Emblem From Your Reference Image -->
        <g class="phase2-emblem" fill="#FFFFFF">
          <!-- Upper Sculpted Rounded Dome -->
          <path d="M107 52C82 39 51 54 48 77C46 93 61 99 78 89L114 66C112 60 110 55 107 52Z" />
          <!-- Lower Sculpted Crescent Swoop -->
          <path d="M119 74L72 103C89 101 102 109 98 123C95 130 88 134 81 136C113 135 132 105 119 74Z" />
          <!-- Sharp Diagonal Wedge Trail -->
          <polygon points="36,116 118,61 121,65" />
          <!-- Top-Right Sleek Rocket -->
          <g class="emblem-rocket">
            <path d="M122 54L141 48L131 65L127 59L122 54Z" />
            <polygon points="121,54 114,52 124,57" />
            <polygon points="130,64 130,71 126,60" />
          </g>
        </g>
      </svg>
    </div>

    <div class="success-pill">EXPRESS WORLDWIDE DISPATCH</div>
    <h2 class="success-heading">Order Confirmed!</h2>
    <p class="success-sub">Order ID: ${orderId}</p>
  `;

  screen.classList.add('show');

  setTimeout(() => {
    screen.classList.remove('show');
    switchTab('profile');
  }, 2450);
}

document.getElementById('checkout-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const orderId = 'ORD-' + Math.floor(100000 + Math.random() * 900000);
  const order = {
    id: orderId,
    name: document.getElementById('cust-name').value.trim(),
    address: document.getElementById('cust-address').value.trim(),
    items: checkoutItems,
    date: new Date().toLocaleDateString(),
    status: 'Confirmed • Preparing Global Dispatch'
  };

  const existing = JSON.parse(localStorage.getItem('vexa_orders') || '[]');
  existing.unshift(order);
  localStorage.setItem('vexa_orders', JSON.stringify(existing));

  cart = [];
  updateCartBadge();
  renderCart();
  renderOrders();
  closeCheckoutModal();
  triggerWorldwideOrderSuccess(orderId);
});

function renderOrders() {
  const listEl = document.getElementById('orders-list');
  const emptyEl = document.getElementById('orders-empty');
  if (!listEl) return;

  const orders = JSON.parse(localStorage.getItem('vexa_orders') || '[]');
  if (!orders.length) {
    listEl.innerHTML = '';
    if (emptyEl) emptyEl.style.display = 'block';
    return;
  }
  if (emptyEl) emptyEl.style.display = 'none';
  listEl.innerHTML = orders.map(o => `
    <div class="cat-card" style="margin-bottom:10px;">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
        <span class="pin-origin">${o.id}</span>
        <span style="font-size:10px;font-weight:700;color:#16A34A;">${o.status}</span>
      </div>
      <div style="font-size:13px;font-weight:700;color:#0D0E12;margin-bottom:3px;">
        ${o.items.map(i => i.title).join(', ')}
      </div>
      <div style="font-size:11px;color:#686B78;">Deliver to: ${o.name} (${o.address}) • ${o.date}</div>
    </div>
  `).join('');
}

// 3. ALIBABA / HIGH-MARGIN SUPPLIER STUDIO
function openSupplierModal() {
  document.getElementById('supplier-modal').classList.add('open');
}

function closeSupplierModal() {
  document.getElementById('supplier-modal').classList.remove('open');
}

function calcMarginPreview() {
  const cost = parseFloat(document.getElementById('sup-cost').value) || 0;
  const sell = parseFloat(document.getElementById('sup-sell').value) || 0;
  const preview = document.getElementById('margin-preview');
  if (cost > 0 && sell > 0) {
    const profitUsd = (sell - cost).toFixed(2);
    const profitInr = Math.round((sell - cost) * 84);
    const marginPct = Math.round(((sell - cost) / sell) * 100);
    preview.textContent = `Net Profit: $${profitUsd} (₹${profitInr}) • Margin: ${marginPct}%`;
  }
}

document.getElementById('supplier-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const sellUsd = parseFloat(document.getElementById('sup-sell').value) || 19;
  const newDrop = {
    id: 'custom-' + Date.now(),
    origin: document.getElementById('sup-origin').value.trim().toUpperCase(),
      category: 'exclusive',
    title: document.getElementById('sup-title').value.trim(),
    price: currentCurrency === 'USD' ? `$${sellUsd.toFixed(2)}` : `₹${Math.round(sellUsd * 84).toLocaleString('en-IN')}`,
    image: document.getElementById('sup-image').value.trim()
  };

  const customDrops = JSON.parse(localStorage.getItem('vexa_custom_drops') || '[]');
  customDrops.unshift(newDrop);
  localStorage.setItem('vexa_custom_drops', JSON.stringify(customDrops));

  closeSupplierModal();
  switchTab('home');
  loadProducts(true);
});

// =========================================================================
// PROFILE DETAILS, FULL ORDERS PAGE & #FC8803 LOGOUT
// =========================================================================
const PROFILE_KEY = 'vexa_user_profile';

function loadUserProfile() {
  const saved = JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null');
  const nameEl = document.getElementById('profile-name');
  const contactEl = document.getElementById('profile-contact');
  const addrSubEl = document.getElementById('profile-address-sub');
  const avatarEl = document.getElementById('profile-avatar');

  if (saved && saved.name) {
    if (nameEl) nameEl.textContent = saved.name;
    if (contactEl) contactEl.textContent = `${saved.phone}${saved.email ? ' • ' + saved.email : ''}`;
    if (addrSubEl) addrSubEl.textContent = saved.address || 'Add default shipping address';
    if (avatarEl) {
      avatarEl.textContent = saved.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
    }
    // Auto-fill checkout fields if empty
    const cName = document.getElementById('cust-name');
    const cPhone = document.getElementById('cust-phone');
    const cAddr = document.getElementById('cust-address');
    if (cName && !cName.value) cName.value = saved.name;
    if (cPhone && !cPhone.value) cPhone.value = saved.phone || '';
    if (cAddr && !cAddr.value) cAddr.value = saved.address || '';
  } else {
    if (nameEl) nameEl.textContent = 'Guest Shopper';
    if (contactEl) contactEl.textContent = 'Tap Edit Profile to add phone & email';
    if (addrSubEl) addrSubEl.textContent = 'Add default shipping address';
    if (avatarEl) avatarEl.textContent = 'GS';
  }
}

function openEditProfileModal() {
  const saved = JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}');
  document.getElementById('prof-input-name').value = saved.name || '';
  document.getElementById('prof-input-phone').value = saved.phone || '';
  document.getElementById('prof-input-email').value = saved.email || '';
  document.getElementById('prof-input-address').value = saved.address || '';
  document.getElementById('edit-profile-modal').classList.add('open');
}

function closeEditProfileModal() {
  document.getElementById('edit-profile-modal').classList.remove('open');
}

document.getElementById('edit-profile-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const profileData = {
    name: document.getElementById('prof-input-name').value.trim(),
    phone: document.getElementById('prof-input-phone').value.trim(),
    email: document.getElementById('prof-input-email').value.trim(),
    address: document.getElementById('prof-input-address').value.trim()
  };
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profileData));
  loadUserProfile();
  closeEditProfileModal();
});

function openOrdersPage() {
  renderOrders();
  document.getElementById('orders-full-page').classList.add('open');
}

function closeOrdersPage() {
  document.getElementById('orders-full-page').classList.remove('open');
}

function handleUserLogout() {
  if (!confirm('Are you sure you want to logout?')) return;
  localStorage.removeItem(PROFILE_KEY);
  loadUserProfile();
  switchTab('home');
}

// Update order count badge inside Profile menu whenever orders render
const _origRenderOrders = renderOrders;
renderOrders = function() {
  _origRenderOrders();
  const orders = JSON.parse(localStorage.getItem('vexa_orders') || '[]');
  const badge = document.getElementById('profile-order-count');
  if (badge) badge.textContent = orders.length;
};

window.addEventListener('DOMContentLoaded', () => {
  loadUserProfile();
  renderOrders();
});
