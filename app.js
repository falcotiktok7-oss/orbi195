let currentCurrency = '';
let currentCategory = '';
let currentQuery = '';
let currentPage = 1;
let isLoading = false;
let hasMore = true;
let cart = [];
let allLoadedProducts = [];
let selectedVariant = 'Standard';
let checkoutItems = [];

const CART_ICON_SVG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4h2l1.2 4"/><path d="M4.5 8h16.5l-1.7 7a2.5 2.5 0 0 1-2.4 1.9H9.5a2 2 0 0 0 0 4h10.5"/><line x1="6.5" y1="11" x2="11.5" y2="11"/><line x1="4.5" y1="14" x2="9.5" y2="14"/><circle cx="9.8" cy="21" r="1.6"/><circle cx="17.8" cy="21" r="1.6"/></svg>';

window.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => {
    const splash = document.getElementById('splash-screen');
    if (splash) {
      splash.classList.add('hidden');
      setTimeout(() => { splash.style.display = 'none'; }, 500);
    }
  }, 1500);
  try { loadProducts(true); } catch (e) {}
  try { setupScrollBehavior(); } catch (e) {}
  try { startSearchPlaceholderAnimation(); } catch (e) {}
  try { loadUserProfile(); } catch (e) {}
  try { renderOrders(); } catch (e) {}
});

function copyPromoCode(code, el) {
  if (navigator.clipboard) navigator.clipboard.writeText(code);
  const tag = el.querySelector('.copy-tag');
  if (tag) {
    tag.textContent = 'COPIED ✓';
    setTimeout(() => { tag.textContent = 'COPY'; }, 1500);
  }
}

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
  let wordIdx = 0, charIdx = 0, isDeleting = false;
  function typeLoop() {
    if (input.value.trim().length > 0) { setTimeout(typeLoop, 500); return; }
    const currentText = bestSellers[wordIdx];
    if (!isDeleting) {
      charIdx++;
      input.setAttribute('placeholder', currentText.substring(0, charIdx) + '|');
      if (charIdx === currentText.length) { isDeleting = true; setTimeout(typeLoop, 1400); return; }
      setTimeout(typeLoop, 55);
    } else {
      charIdx--;
      input.setAttribute('placeholder', currentText.substring(0, charIdx) + (charIdx > 0 ? '|' : ''));
      if (charIdx === 0) { isDeleting = false; wordIdx = (wordIdx + 1) % bestSellers.length; setTimeout(typeLoop, 300); return; }
      setTimeout(typeLoop, 32);
    }
  }
  typeLoop();
}

function setupScrollBehavior() {
  const headerEl = document.querySelector('header');
  const trustStrip = document.querySelector('.choc-trust-outer');
  const bottomNav = document.getElementById('bottom-nav');
  let lastScrollY = window.scrollY;
  let ticking = false;

  window.addEventListener('scroll', () => {
    if (!ticking) {
      window.requestAnimationFrame(() => {
        const currentScrollY = window.scrollY;
        const delta = currentScrollY - lastScrollY;
        const isHomeActive = document.getElementById('tab-home').classList.contains('active');

        if (headerEl && trustStrip && isHomeActive) {
          const headerH = headerEl.offsetHeight || 61;
          const stripTop = trustStrip.getBoundingClientRect().top;

          if (delta > 0 && stripTop <= headerH) {
            headerEl.style.transform = 'translateY(-105%)';
          } else if (delta < 0 && stripTop >= headerH) {
            headerEl.style.transform = 'translateY(0)';
          }
        } else if (headerEl) {
          headerEl.style.transform = 'translateY(0)';
        }

        if (delta > 6 && currentScrollY > 25) bottomNav.classList.add('nav-hidden');
        else if (delta < -6) bottomNav.classList.remove('nav-hidden');

        const nearBottom = window.innerHeight + currentScrollY >= document.body.offsetHeight - 900;
        if (nearBottom && !isLoading && hasMore && isHomeActive) {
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

const currToggleBtn = document.getElementById('currency-toggle');
if (currToggleBtn) {
  currToggleBtn.addEventListener('click', () => {
    currentCurrency = currentCurrency === 'USD' ? 'INR' : 'USD';
    loadProducts(true);
  });
}

const HISTORY_KEY = 'vexa_search_history';
function openSearchOverlay() {
  document.getElementById('search-overlay').classList.add('open');
  renderSearchHistory();
  setTimeout(() => document.getElementById('search-input').focus(), 120);
}
function closeSearchOverlay() {
  const input = document.getElementById('search-input');
  if (input) input.blur();
  document.getElementById('search-overlay').classList.remove('open');
}
function getSearchHistory() { try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; } catch (e) { return []; } }
function saveSearchTerm(term) {
  if (!term) return;
  let list = getSearchHistory().filter(item => item.toLowerCase() !== term.toLowerCase());
  list.unshift(term);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, 5)));
}
function deleteHistoryTerm(e, term) {
  e.stopPropagation();
  localStorage.setItem(HISTORY_KEY, JSON.stringify(getSearchHistory().filter(item => item !== term)));
  renderSearchHistory();
}
function clearAllHistory() { localStorage.removeItem(HISTORY_KEY); renderSearchHistory(); }
function runHistorySearch(term) {
  document.getElementById('search-input').value = term;
  currentCategory = ''; currentQuery = term; saveSearchTerm(term); closeSearchOverlay();
  navBtns.forEach(b => b.classList.toggle('active', b.dataset.tab === 'home'));
  views.forEach(v => v.classList.toggle('active', v.id === 'tab-home'));
  window.scrollTo({ top: 0, behavior: 'smooth' });
  loadProducts(true);
}

let liveDynamicTrends = [];

async function fetchLiveStoreTrends() {
  const realList = JSON.parse(localStorage.getItem('zexaq_custom_products') || '[]');
  const realTitles = realList.map(p => {
    const words = String(p.title || '').trim().split(/\s+/);
    return words.length > 2 ? words.slice(0, 2).join(' ') : (p.title || '');
  }).filter(t => t && t.length >= 4 && t.length <= 18);
  if (realTitles.length >= 8) {
    return Array.from(new Set(realTitles)).sort(() => Math.random() - 0.5).slice(0, 10);
  }

  try {
    const allowedCats = [
      'mens-watches', 'womens-watches', 'smartphones', 'laptops',
      'mobile-accessories', 'mens-shoes', 'womens-shoes', 'womens-bags',
      'sunglasses', 'fragrances', 'mens-shirts', 'womens-dresses',
      'womens-jewellery', 'beauty', 'skin-care'
    ];
    const apiHost = 'https://' + 'dummyjson.' + 'com';
    const res = await fetch(apiHost + '/products?limit=150&skip=0&select=title,category');
    if (!res.ok) return realTitles;
    const data = await res.json();
    const titles = (data.products || [])
      .filter(p => allowedCats.includes((p.category || '').toLowerCase()))
      .map(p => {
        const words = (p.title || '').split(' ');
        return words.length > 2 ? words.slice(0, 2).join(' ') : p.title;
      })
      .filter(t => t && t.length >= 4 && t.length <= 18);
    return Array.from(new Set(realTitles.concat(titles))).sort(() => Math.random() - 0.5).slice(0, 10);
  } catch (e) {
    return realTitles;
  }
}

async function renderSearchHistory() {
  const body = document.getElementById('search-history-body');
  if (!body) return;
  const history = getSearchHistory();
  const badgeText = (document.getElementById('region-badge')?.textContent || 'IN').split('•')[0].trim().toUpperCase();
  const clockSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#5C1D16" stroke-width="2"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>';
  const trendSvg = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#B45309" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 7 13.5 15.5 8.5 10.5 2 17"/><polyline points="16 7 22 7 22 13"/></svg>';

  const renderUI = (tags) => {
    let html = '';
    if (history.length > 0) {
      html += '<div class="sheet-label"><span>Recent Searches</span><button type="button" class="clear-all-btn" onclick="clearAllHistory()">Clear All</button></div><div class="recent-list">';
      html += history.map(term => {
        const safe = term.replace(/'/g, "\\'");
        return '<div class="recent-row" onclick="runHistorySearch(\'' + safe + '\')"><div class="recent-left">' + clockSvg + '<span>' + term + '</span></div><span style="color:#5C1D16;font-size:16px;padding:0 4px;" onclick="deleteHistoryTerm(event, \'' + safe + '\')">&times;</span></div>';
      }).join('');
      html += '</div>';
    }
    if (tags.length > 0) {
      html += '<div class="sheet-label"><span>Trending in ' + badgeText + '</span></div><div class="trending-wrap">';
      html += tags.slice(0, 7).map(t => '<div class="trend-tag" onclick="runHistorySearch(\'' + t.replace(/'/g, "\\'") + '\')">' + trendSvg + '<span>' + t + '</span></div>').join('');
      html += '</div>';
    }
    body.innerHTML = html;
  };

  if (liveDynamicTrends.length > 0) {
    renderUI([...liveDynamicTrends].sort(() => Math.random() - 0.5));
  }

  const fresh = await fetchLiveStoreTrends();
  if (fresh.length > 0) {
    liveDynamicTrends = fresh;
    renderUI([...liveDynamicTrends].sort(() => Math.random() - 0.5));
  }
}

document.getElementById('toggle-search').addEventListener('click', openSearchOverlay);
document.getElementById('close-search').addEventListener('click', closeSearchOverlay);
document.getElementById('search-overlay').addEventListener('click', (e) => { if (e.target.id === 'search-overlay') closeSearchOverlay(); });
document.getElementById('search-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const q = document.getElementById('search-input').value.trim();
  currentCategory = ''; currentQuery = q; if (q) saveSearchTerm(q); closeSearchOverlay();
  navBtns.forEach(b => b.classList.toggle('active', b.dataset.tab === 'home'));
  views.forEach(v => v.classList.toggle('active', v.id === 'tab-home'));
  window.scrollTo({ top: 0, behavior: 'smooth' });
  loadProducts(true);
});

const navBtns = document.querySelectorAll('.nav-item');
const views = document.querySelectorAll('.tab-view');
function switchTab(tabName) {
  navBtns.forEach(b => b.classList.toggle('active', b.dataset.tab === tabName));
  views.forEach(v => v.classList.toggle('active', v.id === 'tab-' + tabName));
  document.getElementById('bottom-nav').classList.remove('nav-hidden');

  const headerEl = document.querySelector('header');
  if (headerEl) {
    headerEl.style.display = (tabName === 'home') ? 'flex' : 'none';
    headerEl.style.transform = 'translateY(0)';
  }

  const hCartBtn = document.getElementById('header-cart-btn');
  if (hCartBtn) hCartBtn.classList.toggle('cart-active', tabName === 'cart');

  if (tabName === 'home') {
    const searchInput = document.getElementById('search-input');
    if (searchInput && searchInput.value !== '') searchInput.value = '';
    closeSearchOverlay();
    currentQuery = '';
    currentCategory = '';
    loadProducts(true);
  } else if (tabName === 'categories') {
    resetExploreCollections();
  }

  window.scrollTo({ top: 0, behavior: 'smooth' });
}

navBtns.forEach(b => b.addEventListener('click', () => switchTab(b.dataset.tab)));

function resetExploreCollections() {
  const tab = document.getElementById('tab-categories');
  if (!tab) return;
  const h2 = tab.querySelector('h2');
  const btn = tab.querySelector('.section-header button');
  const catGrid = tab.querySelector('.cat-grid');
  const prodGrid = document.getElementById('category-product-grid');

  if (h2) h2.textContent = 'Explore Collections';
  if (btn) {
    btn.textContent = 'View All';
    btn.style.display = 'inline-flex';
    btn.style.color = '';
    btn.onclick = () => switchTab('home');
  }
  if (catGrid) catGrid.style.display = 'grid';
  if (prodGrid) {
    prodGrid.style.display = 'none';
    prodGrid.innerHTML = '';
  }
}

async function filterCategory(cat, label) {
  if (!cat) return resetExploreCollections();

  const tab = document.getElementById('tab-categories');
  if (!tab) return;

  const h2 = tab.querySelector('h2');
  const btn = tab.querySelector('.section-header button');
  const catGrid = tab.querySelector('.cat-grid');

  if (h2) h2.textContent = label || cat.replace('-', ' ').toUpperCase();
  if (btn) {
    btn.textContent = '← All Collections';
    btn.style.display = 'inline-flex';
    btn.style.color = '#3E140F';
    btn.onclick = resetExploreCollections;
  }
  if (catGrid) catGrid.style.display = 'none';

  let prodGrid = document.getElementById('category-product-grid');
  if (!prodGrid) {
    prodGrid = document.createElement('div');
    prodGrid.id = 'category-product-grid';
    prodGrid.className = 'pinterest-masonry';
    tab.appendChild(prodGrid);
  }

  prodGrid.style.display = 'block';
  prodGrid.innerHTML = [210, 165, 220, 180].map(h =>
    '<div class="skeleton-card"><div class="skeleton-box" style="height:' + h + 'px;width:100%;"></div><div class="sk-meta"><div class="skeleton-box sk-line short"></div><div class="skeleton-box sk-line title"></div><div class="skeleton-box sk-line price"></div></div></div>'
  ).join('');

  try {
    const activeCurr = currentCurrency || 'INR';
    const apiHost = 'https://' + 'dummyjson.com';
    const res = await fetch(apiHost + '/products/category/' + encodeURIComponent(cat) + '?limit=30');
    const raw = await res.json();

    const mapped = (raw.products || []).map(item => ({
      id: 'live-' + item.id,
      origin: (item.brand ? item.brand.toUpperCase() : 'VEXA DIRECT') + ' • ' + item.category.toUpperCase(),
      category: item.category.toLowerCase(),
      title: item.title,
      description: item.description || '',
      rating: item.rating || 4.8,
      price: activeCurr === 'USD' ? '$' + Number(item.price).toFixed(2) : '₹' + Math.round(item.price * 84).toLocaleString('en-IN'),
      image: item.images && item.images.length > 0 ? item.images[0] : item.thumbnail,
      images: item.images && item.images.length > 0 ? item.images : [item.thumbnail]
    }));

    allLoadedProducts = [...allLoadedProducts, ...mapped];

    prodGrid.innerHTML = mapped.map((item, idx) => {
      const safeJson = JSON.stringify(item).replace(/'/g, "&apos;");
      return '<div class="pin-card" style="animation-delay:' + Math.min(idx * 35, 350) + 'ms">' +
        '<div class="pin-img-box" style="position:relative;cursor:pointer;" onclick=\'openProductPage(' + safeJson + ')\'>' +
          '<img class="pin-img" src="' + item.image + '" alt="' + item.title + '" decoding="async" />' +
        '</div>' +
        '<div class="pin-meta">' +
          '<div class="pin-origin">' + item.origin + '</div>' +
          '<div class="pin-title">' + item.title + '</div>' +
          '<div class="pin-bottom-row">' +
            '<span class="pin-price">' + item.price + '</span>' +
            '<button class="cart-icon-btn" aria-label="Add to Cart" onclick=\'addToCart(' + safeJson + ', this)\'>' + CART_ICON_SVG + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    }).join('');
  } catch (e) {
    prodGrid.innerHTML = '<p style="color:#686B78;font-size:13px;">Could not load category.</p>';
  }
}

function addToCart(item, btnEl) {
  const existingIdx = cart.findIndex(c => c.id === item.id && c.title === item.title);
  if (existingIdx > -1) cart[existingIdx].qty = (cart[existingIdx].qty || 1) + 1;
  else cart.push({ ...item, qty: 1 });
  updateCartBadge();
  if (btnEl) { btnEl.classList.add('added'); setTimeout(() => btnEl.classList.remove('added'), 650); }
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
  if (nextQty <= 0) cart.splice(idx, 1);
  else cart[idx].qty = nextQty;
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
  return isUsd ? '$' + sum.toFixed(2) : '₹' + Math.round(sum).toLocaleString('en-IN');
}

function renderCart() {
  const container = document.getElementById('cart-items');
  const empty = document.getElementById('cart-empty');
  if (!cart.length) { container.innerHTML = ''; empty.style.display = 'block'; return; }
  empty.style.display = 'none';

  const itemsHtml = cart.map((i, idx) => {
    const safeJson = JSON.stringify(i).replace(/'/g, "&apos;");
    return '<div class="cat-card" style="display:flex;gap:12px;margin-bottom:12px;padding:12px;align-items:flex-start;">' +
      '<img src="' + i.image + '" alt="' + i.title + '" onclick=\'openProductPage(' + safeJson + ')\' style="width:74px;height:74px;border-radius:14px;object-fit:cover;background:#F4F5F8;flex-shrink:0;cursor:pointer;" />' +
      '<div style="flex:1;min-width:0;">' +
        '<div class="pin-origin">' + i.origin + '</div>' +
        '<div style="font-size:13px;font-weight:700;color:#0D0E12;line-height:1.35;margin-bottom:4px;">' + i.title + '</div>' +
        '<div style="font-size:11px;color:#686B78;margin-bottom:8px;">Global Verified Direct Dispatch</div>' +
        '<div style="display:flex;align-items:center;justify-content:space-between;">' +
          '<span class="pin-price">' + i.price + '</span>' +
          '<div style="display:flex;align-items:center;gap:6px;">' +
            '<button type="button" class="icon-btn" style="width:26px;height:26px;font-weight:800;" onclick="changeCartQty(' + idx + ', -1)">-</button>' +
            '<span style="font-size:12px;font-weight:800;min-width:16px;text-align:center;">' + (i.qty || 1) + '</span>' +
            '<button type="button" class="icon-btn" style="width:26px;height:26px;font-weight:800;" onclick="changeCartQty(' + idx + ', 1)">+</button>' +
            '<button type="button" class="icon-btn" style="background:#FEE2E2;color:#DC2626;width:auto;height:26px;padding:0 9px;font-size:10px;font-weight:700;margin-left:4px;" onclick="removeCart(' + idx + ')">Remove</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
    '</div>';
  }).join('');

  const totalQty = cart.reduce((sum, i) => sum + (i.qty || 1), 0);
  container.innerHTML = itemsHtml +
    '<div class="cat-card" style="margin-top:14px;background:#F8F9FB;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-size:12px;color:#686B78;">' +
        '<span>Global Express Shipping</span>' +
        '<span style="color:#16A34A;font-weight:700;">FREE</span>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;padding-top:8px;border-top:1px solid rgba(17,17,17,0.08);margin-bottom:12px;">' +
        '<span style="font-size:14px;font-weight:700;color:#0D0E12;">Total (' + totalQty + ' ' + (totalQty === 1 ? 'item' : 'items') + ')</span>' +
        '<span style="font-size:18px;font-weight:900;color:#3E140F;">' + formatCartTotal(cart) + '</span>' +
      '</div>' +
      '<button type="button" class="primary-cta-btn" onclick="openCartCheckout()">Proceed to Checkout</button>' +
    '</div>';
}

function removeCart(idx) {
  cart.splice(idx, 1);
  updateCartBadge();
  renderCart();
}

function showSkeletonGrid() {
  const grid = document.getElementById('product-grid');
  grid.innerHTML = [210, 165, 235, 180, 220, 170].map(h =>
    '<div class="skeleton-card"><div class="skeleton-box" style="height:' + h + 'px;width:100%;"></div><div class="sk-meta"><div class="skeleton-box sk-line short"></div><div class="skeleton-box sk-line title"></div><div class="skeleton-box sk-line price"></div></div></div>'
  ).join('');
}

async function loadProducts(reset = true) {
  if (isLoading) return;
  isLoading = true;
  const grid = document.getElementById('product-grid');
  const loader = document.getElementById('scroll-loader');
  if (reset) { currentPage = 1; hasMore = true; showSkeletonGrid(); loader.textContent = ''; }
  else { loader.textContent = 'Loading more drops...'; }

  const limit = 30;
  const skip = (currentPage - 1) * limit;
  const activeCurr = currentCurrency || 'INR';
  const payCfg = JSON.parse(localStorage.getItem('zexaq_admin_payment') || '{}');
  const realOnlyMode = payCfg.catalogMode !== 'hybrid';

  // 1. Load 100% Real Products from Admin & Verified Sellers (Cloud Synced + Deduplicated)
  const rawReal = JSON.parse(localStorage.getItem('zexaq_custom_products') || '[]');
  const seenProducts = new Set();
  const uniqueReal = rawReal.filter(item => {
    if (!item || !item.title) return false;
    const key = String(item.id || '').trim() + '::' + String(item.title || '').trim().toLowerCase();
    if (seenProducts.has(key)) return false;
    seenProducts.add(key);
    return true;
  });

  let realMapped = uniqueReal.map((item) => {
    const usd = Number(item.usdPrice || 12);
    const cmpUsd = Number(item.usdComparePrice || 0);
    return {
      ...item,
      price: activeCurr === 'USD' ? '$' + usd.toFixed(2) : '₹' + Math.round(usd * 84.5).toLocaleString('en-IN'),
      comparePrice: cmpUsd > usd ? (activeCurr === 'USD' ? '$' + cmpUsd.toFixed(2) : '₹' + Math.round(cmpUsd * 84.5).toLocaleString('en-IN')) : '',
      tag: item.sponsored ? 'SPONSORED' : (item.tag || '')
    };
  });

  if (currentCategory && currentCategory.toLowerCase() !== 'all') {
    const catLower = currentCategory.toLowerCase().trim();
    realMapped = realMapped.filter(p => {
      const pCat = String(p.category || '').toLowerCase().trim();
      return pCat === catLower || pCat.includes(catLower) || catLower.includes(pCat);
    });
  }
  if (currentQuery) {
    const qLow = currentQuery.toLowerCase();
    realMapped = realMapped.filter(p =>
      String(p.title || '').toLowerCase().includes(qLow) ||
      String(p.description || '').toLowerCase().includes(qLow) ||
      String(p.category || '').toLowerCase().includes(qLow)
    );
  }

  // Keep Sponsored #1 Rank products at the very top
  realMapped.sort((a, b) => (b.sponsored ? 1 : 0) - (a.sponsored ? 1 : 0));

  let data = {
    country: 'IN',
    currency: activeCurr,
    hasMore: (skip + limit) < realMapped.length,
    products: realMapped.slice(skip, skip + limit)
  };

  // 2. Only load Demo Catalog if Admin explicitly switched Catalog Mode to 'hybrid'
  if (!realOnlyMode && data.products.length < limit) {
    try {
      const apiHost = 'https://' + 'dummyjson.com';
      let directUrl = apiHost + '/products?limit=' + limit + '&skip=' + skip;
      if (currentQuery) directUrl = apiHost + '/products/search?q=' + encodeURIComponent(currentQuery) + '&limit=' + limit + '&skip=' + skip;
      else if (currentCategory) directUrl = apiHost + '/products/category/' + encodeURIComponent(currentCategory) + '?limit=' + limit + '&skip=' + skip;

      const directRes = await fetch(directUrl);
      const raw = await directRes.json();
      const blocked = ['groceries', 'kitchen-accessories'];
      const origins = ['INDIA • BENGALURU HUB', 'JAPAN • TOKYO', 'GERMANY • BERLIN', 'USA • NEW YORK', 'SWISS • GENEVA'];
      const mapped = (raw.products || [])
        .filter(item => !blocked.includes((item.category || '').toLowerCase()))
        .map((item, idx) => ({
          id: 'live-' + item.id,
          origin: (item.brand ? item.brand.toUpperCase() : origins[(idx + skip) % origins.length]) + ' • ' + item.category.toUpperCase(),
          category: item.category.toLowerCase(),
          title: item.title,
          description: item.description || '',
          rating: item.rating || 4.8,
          price: activeCurr === 'USD' ? '$' + Number(item.price).toFixed(2) : '₹' + Math.round(item.price * 84).toLocaleString('en-IN'),
          image: item.images && item.images.length > 0 ? item.images[0] : item.thumbnail,
          images: item.images && item.images.length > 0 ? item.images : [item.thumbnail]
        }));
      data.products = data.products.concat(mapped);
      data.hasMore = (skip + limit) < (raw.total || 0);
    } catch (e) {}
  }

  const items = data.products || [];
  hasMore = Boolean(data.hasMore);

  if (reset) allLoadedProducts = [...items];
  else allLoadedProducts = [...allLoadedProducts, ...items];

  if (items.length === 0) {
    isLoading = false;
    if (reset) grid.innerHTML = '';
    loader.textContent = realOnlyMode
      ? 'No real products in this category yet • Add products from ZEXAQ Admin!'
      : 'No more items in this filter.';
    return;
  }

    const html = items.map((item, idx) => {
      const safeJson = JSON.stringify(item).replace(/'/g, "&apos;");
      const demoTag = item.tag || (reset && idx === 0 ? '20% OFF' : (reset && idx === 1 ? 'BESTSELLER' : ''));
      const tagHtml = demoTag ? '<span style="position:absolute;top:8px;right:8px;z-index:5;padding:3px 8px;border-radius:999px;background:linear-gradient(135deg,#3E140F 0%,#6E231A 100%);color:#FDE047;font-size:9px;font-weight:800;letter-spacing:0.5px;box-shadow:0 4px 10px rgba(62,20,15,0.22);">' + demoTag + '</span>' : '';
      const compareHtml = item.comparePrice ? '<span class="pin-compare-price">' + item.comparePrice + '</span>' : '';

      return '<div class="pin-card">' +
        '<div class="pin-img-box" style="position:relative;cursor:pointer;" onclick=\'openProductPage(' + safeJson + ')\'>' +
          tagHtml +
          '<img class="pin-img" src="' + item.image + '" alt="' + item.title + '" decoding="async" onerror="this.onerror=null;this.src=\'https://placehold.co\'" />' +
        '</div>' +
        '<div class="pin-meta">' +
          '<div class="pin-origin">' + item.origin + '</div>' +
          '<div class="pin-title">' + item.title + '</div>' +
          '<div class="pin-bottom-row">' +
            '<div><span class="pin-price">' + item.price + '</span>' + compareHtml + '</div>' +
            '<button class="cart-icon-btn" aria-label="Add to Cart" onclick=\'addToCart(' + safeJson + ', this)\'>' + CART_ICON_SVG + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    }).join('');

    if (reset) grid.innerHTML = html || '<p style="color:#686B78;font-size:13px;padding:10px;">No products found.</p>';
    else grid.insertAdjacentHTML('beforeend', html);
    loader.textContent = hasMore ? '' : 'All global drops loaded.';
    isLoading = false;
}

function selectPdpVariant(el, val) {
  selectedVariant = val;
  document.querySelectorAll('.pdp-variant-chip').forEach(c => c.classList.remove('active'));
  el.classList.add('active');
}

function getCategoryVariants(category, title, item) {
  if (item && Array.isArray(item.variants) && item.variants.length) return item.variants;
  if (item && typeof item.variants === 'string' && item.variants.trim()) {
    return item.variants.split(',').map(s => s.trim()).filter(Boolean);
  }
  return [];
}

function getProductReviews(productId) {
  const all = JSON.parse(localStorage.getItem('vexa_product_reviews') || '{}');
  return all[productId] || [
    { name: 'Aarav M.', rating: 5, text: 'Original factory-sealed quality, arrived safely with live global tracking.', photo: '' },
    { name: 'Sophia K.', rating: 5, text: 'Premium finish and super fast dispatch. Totally worth it!', photo: '' }
  ];
}

function submitProductReview(e, productId) {
  e.preventDefault();
  const name = (document.getElementById('rev-user-name').value || '').trim() || 'Verified Buyer';
  const text = (document.getElementById('rev-user-text').value || '').trim();
  const rating = Number(document.getElementById('rev-user-rating').value || 5);
  if (!text) return;

  const all = JSON.parse(localStorage.getItem('vexa_product_reviews') || '{}');
  const list = getProductReviews(productId);
  list.unshift({ name, rating, text, photo: selectedReviewPhotoBase64 || '' });
  all[productId] = list;
  localStorage.setItem('vexa_product_reviews', JSON.stringify(all));

  clearReviewPhoto();
  const currentItem = allLoadedProducts.find(p => String(p.id) === String(productId));
  if (currentItem) openProductPage(currentItem);
}

function openProductPage(item) {
  const variants = getCategoryVariants(item.category, item.title);
  selectedVariant = variants[0];
  const rawImgs = (item.images && item.images.length > 0) ? item.images : [item.image];
  const galleryImgs = rawImgs.slice(0, 5);
  const similar = allLoadedProducts.filter(p => p.id !== item.id && p.category === item.category).slice(0, 4);
  const reviews = getProductReviews(item.id);
  const body = document.getElementById('pdp-scroll-body');
  const sheet = document.getElementById('pdp-sheet');

  if (sheet) sheet.classList.remove('expanded');

  let simHtml = '';
  if (similar.length > 0) {
    simHtml = '<div style="font-size:14px;font-weight:800;color:#0D0E12;margin:18px 0 10px 0;">Similar Products</div><div class="pinterest-masonry">' +
      similar.map(sim => {
        const sJson = JSON.stringify(sim).replace(/'/g, "&apos;");
        return '<div class="pin-card" style="opacity:1;transform:none;cursor:pointer;" onclick=\'openProductPage(' + sJson + ')\'>' +
          '<div class="pin-img-box"><img class="pin-img" src="' + sim.image + '" alt="' + sim.title + '" /></div>' +
          '<div class="pin-meta"><div class="pin-origin">' + sim.origin + '</div><div class="pin-title">' + sim.title + '</div><div class="pin-price">' + sim.price + '</div></div>' +
        '</div>';
      }).join('') + '</div>';
  }

  const isLoop = galleryImgs.length > 1;
  const loopSlides = isLoop ? [galleryImgs[galleryImgs.length - 1], ...galleryImgs, galleryImgs[0]] : galleryImgs;
  const dotsHtml = isLoop
    ? '<div class="pdp-dots-row">' + galleryImgs.map((_, i) => '<button type="button" class="pdp-dot' + (i === 0 ? ' active' : '') + '" data-slide-idx="' + i + '"></button>').join('') + '</div>'
    : '';

  const variantsHtml = variants.map((v, i) =>
    '<button type="button" class="pdp-variant-chip' + (i === 0 ? ' active' : '') + '" onclick="selectPdpVariant(this, \'' + v.replace(/'/g, "\\'") + '\')">' + v + '</button>'
  ).join('');

  const reviewsHtml = reviews.map(r =>
    '<div class="review-card">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<span style="font-size:12px;font-weight:800;color:#0D0E12;">' + r.name + ' <span style="font-size:10px;color:#16A34A;font-weight:700;">✓ Verified</span></span>' +
        '<span class="gold-star">' + '★'.repeat(r.rating || 5) + '</span>' +
      '</div>' +
      '<p style="font-size:12px;color:#4B5563;margin-top:4px;line-height:1.45;">' + r.text + '</p>' +
      (r.photo ? '<img src="' + r.photo + '" class="review-photo-thumb" alt="Buyer Photo" />' : '') +
    '</div>'
  ).join('');

  body.innerHTML =
    '<div class="pdp-gallery-wrap">' +
      '<div id="pdp-gallery-track" class="pdp-gallery">' +
        loopSlides.map((src, i) => '<div class="pdp-slide' + ((isLoop ? i === 1 : i === 0) ? ' active-slide' : '') + '"><img src="' + src + '" alt="' + item.title + '" /></div>').join('') +
      '</div>' +
      dotsHtml +
    '</div>' +
    '<div class="pdp-info-box">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">' +
        '<span class="pin-origin" style="margin:0;">' + item.origin + '</span>' +
        '<span class="pdp-rating-pill">' + (item.rating || '4.8') + ' <span class="gold-star">★</span> Verified</span>' +
      '</div>' +
      '<h1 style="font-size:19px;font-weight:800;color:#0D0E12;line-height:1.3;margin-bottom:8px;">' + item.title + '</h1>' +
      '<div style="font-size:24px;font-weight:900;color:#3E140F;margin-bottom:14px;">' + item.price + '</div>' +
      '<div style="margin-bottom:16px;">' +
        '<div style="font-size:11px;font-weight:800;color:#686B78;letter-spacing:0.8px;text-transform:uppercase;">Select Option</div>' +
        '<div class="pdp-variant-row">' + variantsHtml + '</div>' +
      '</div>' +
      '<div style="padding:12px;background:rgba(92,29,22,0.045);border:1px solid rgba(92,29,22,0.08);border-radius:16px;margin-bottom:14px;">' +
        '<div style="font-size:12px;font-weight:700;color:#3E140F;margin-bottom:4px;">Product Highlights</div>' +
        '<p style="font-size:12.5px;color:#4B5563;line-height:1.5;">' + (item.description || 'Verified global direct dispatch with worldwide end-to-end tracking & buyer protection.') + '</p>' +
      '</div>' +
      '<div class="pdp-reviews-box">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">' +
          '<span style="font-size:13px;font-weight:800;color:#3E140F;">Verified Reviews (' + reviews.length + ')</span>' +
          '<span class="gold-star">★★★★★</span>' +
        '</div>' +
        reviewsHtml +
        '<form class="pd-glass-review-form" onsubmit="submitProductReview(event, \'' + item.id + '\')">' +
          '<div style="font-size:11px;font-weight:800;color:#3E140F;">Write a Review &amp; Upload Photo</div>' +
          '<input type="hidden" id="rev-user-rating" value="5" />' +
          '<div class="glass-star-picker" id="glass-star-picker">' +
            '<button type="button" class="g-star-btn active" data-val="1" onclick="setReviewStars(1)">1 ★</button>' +
            '<button type="button" class="g-star-btn active" data-val="2" onclick="setReviewStars(2)">2 ★</button>' +
            '<button type="button" class="g-star-btn active" data-val="3" onclick="setReviewStars(3)">3 ★</button>' +
            '<button type="button" class="g-star-btn active" data-val="4" onclick="setReviewStars(4)">4 ★</button>' +
            '<button type="button" class="g-star-btn active" data-val="5" onclick="setReviewStars(5)">5 ★</button>' +
          '</div>' +
          '<div style="display:flex;gap:8px;align-items:center;">' +
            '<input id="rev-user-name" class="review-input" type="text" placeholder="Your Name" style="flex:1;" />' +
            '<label class="review-photo-label" id="rev-photo-label">📷 + Photo' +
              '<input id="rev-user-photo" type="file" accept="image/*" style="display:none;" onchange="previewReviewPhoto(this)" />' +
            '</label>' +
          '</div>' +
          '<div id="rev-photo-preview-box" class="rev-photo-preview-box" style="display:none;">' +
            '<img id="rev-photo-thumb" src="" alt="Preview" />' +
            '<span class="rev-photo-status">✓ Photo Selected</span>' +
            '<button type="button" class="rev-photo-clear" onclick="clearReviewPhoto()">✕</button>' +
          '</div>' +
          '<div style="display:flex;gap:8px;align-items:center;">' +
            '<input id="rev-user-text" class="review-input" type="text" placeholder="Share your product experience..." required style="flex:1;" />' +
            '<button type="submit" style="padding:9px 18px;border-radius:999px;border:none;background:#3E140F;color:#FDE047;font-size:11px;font-weight:800;cursor:pointer;">Post</button>' +
          '</div>' +
        '</form>' +
      '</div>' +
      simHtml +
    '</div>';

  const track = document.getElementById('pdp-gallery-track');
  if (track && isLoop) {
    const slides = track.querySelectorAll('.pdp-slide');
    const dots = body.querySelectorAll('.pdp-dot');
    const totalReal = galleryImgs.length;
    let settleTimer = null;
    let isJumping = false;

    const updateVisualState = (domIdx) => {
      const realIdx = (domIdx - 1 + totalReal) % totalReal;
      slides.forEach((s, i) => s.classList.toggle('active-slide', i === domIdx));
      dots.forEach((d, i) => d.classList.toggle('active', i === realIdx));
    };

    const silentJumpTo = (domIdx) => {
      isJumping = true;
      const w = track.clientWidth || 1;
      track.style.scrollSnapType = 'none';
      track.style.scrollBehavior = 'auto';
      track.scrollLeft = w * domIdx;
      updateVisualState(domIdx);
      requestAnimationFrame(() => {
        track.style.scrollSnapType = 'x mandatory';
        track.style.scrollBehavior = 'smooth';
        isJumping = false;
      });
    };

    requestAnimationFrame(() => silentJumpTo(1));

    dots.forEach(btn => {
      btn.addEventListener('click', () => {
        const targetDomIdx = Number(btn.dataset.slideIdx) + 1;
        const w = track.clientWidth || 1;
        track.scrollTo({ left: w * targetDomIdx, behavior: 'smooth' });
        updateVisualState(targetDomIdx);
      });
    });

    const handleLoopBoundary = () => {
      if (isJumping) return;
      const w = track.clientWidth || 1;
      const domIdx = Math.round(track.scrollLeft / w);
      if (domIdx === 0) silentJumpTo(totalReal);
      else if (domIdx === totalReal + 1) silentJumpTo(1);
    };

    track.addEventListener('scroll', () => {
      if (isJumping) return;
      const w = track.clientWidth || 1;
      const domIdx = Math.round(track.scrollLeft / w);
      updateVisualState(domIdx);
      clearTimeout(settleTimer);
      settleTimer = setTimeout(handleLoopBoundary, 85);
    }, { passive: true });

    if ('onscrollend' in window) {
      track.addEventListener('scrollend', handleLoopBoundary, { passive: true });
    }
  }


  body.scrollTop = 0;
  document.getElementById('pdp-add-cart-btn').onclick = () => {
    addToCart({ ...item, title: item.title + ' (' + selectedVariant + ')' });
    closeProductPage();
  };
  document.getElementById('pdp-buy-now-btn').onclick = () => {
    closeProductPage();
    checkoutItems = [{ ...item, title: item.title + ' (' + selectedVariant + ')', qty: 1 }];
    openCheckoutModal();
  };
  document.getElementById('product-detail-page').classList.add('open');
}

function closeProductPage() {
  const page = document.getElementById('product-detail-page');
  const sheet = document.getElementById('pdp-sheet');
  if (page) page.classList.remove('open');
  if (sheet) setTimeout(() => sheet.classList.remove('expanded'), 360);
}

(function initPdpDrawerGestures() {
  let startY = 0;

  document.addEventListener('click', (e) => {
    if (e.target.closest('#pdp-handle-zone')) {
      const sheet = document.getElementById('pdp-sheet');
      if (sheet) sheet.classList.add('expanded');
    }
  });

  document.addEventListener('touchstart', (e) => {
    const sheet = document.getElementById('pdp-sheet');
    if (!sheet || !document.getElementById('product-detail-page').classList.contains('open')) return;
    startY = e.touches[0].clientY;
  }, { passive: true });

  document.addEventListener('touchend', (e) => {
    const sheet = document.getElementById('pdp-sheet');
    if (!sheet || !document.getElementById('product-detail-page').classList.contains('open')) return;
    const diffY = startY - e.changedTouches[0].clientY;
    if (diffY > 35 && !sheet.classList.contains('expanded')) {
      sheet.classList.add('expanded');
    }
  }, { passive: true });
})();


function openCartCheckout() { if (!cart.length) return; checkoutItems = [...cart]; openCheckoutModal(); }
function openCheckoutModal() {
  document.getElementById('checkout-summary').textContent = 'Items: ' + checkoutItems.length + ' • Payable Total: ' + formatCartTotal(checkoutItems);
  document.getElementById('checkout-modal').classList.add('open');
}
function closeCheckoutModal() { document.getElementById('checkout-modal').classList.remove('open'); }

function playOrderSuccessSound() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') ctx.resume();

    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 -> E5 -> G5 -> C6 Luxury Chime
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.09);

      gain.gain.setValueAtTime(0.001, ctx.currentTime + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + idx * 0.09 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + idx * 0.09 + 0.42);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + idx * 0.09);
      osc.stop(ctx.currentTime + idx * 0.09 + 0.45);
    });
  } catch (e) {}
}

function triggerWorldwideOrderSuccess(orderId) {
  playOrderSuccessSound();
  const screen = document.getElementById('order-success-screen');
  if (!screen) return;
  screen.innerHTML =
    '<style>' +
      '#order-success-screen {' +
        'background: radial-gradient(circle at 30% 20%, #34D399 0%, #059669 50%, #064E3B 100%) !important;' +
      '}' +
      '.single-launch-stage { position: relative; width: 170px; height: 170px; display: flex; align-items: center; justify-content: center; margin-bottom: 10px; }' +
      '.center-morph-svg { width: 170px; height: 170px; overflow: visible; }' +
      '.orb-drop-in { transform-origin: 85px 85px; animation: orbDropImpact 0.45s cubic-bezier(0.34, 1.56, 0.64, 1) forwards; }' +
      '@keyframes orbDropImpact {' +
        '0% { transform: scale(0.35, 0.35); opacity: 0; }' +
        '65% { transform: scale(1.08, 0.92); opacity: 1; }' +
        '100% { transform: scale(1, 1); opacity: 1; }' +
      '}' +
      '.tick-stroke { stroke-dasharray: 52; stroke-dashoffset: 52; animation: tickDraw 0.38s cubic-bezier(0.22, 1, 0.36, 1) 0.16s forwards, tickHide 0.25s ease-out 0.78s forwards; }' +
      '@keyframes tickDraw { to { stroke-dashoffset: 0; } }' +
      '@keyframes tickHide { to { opacity: 0; } }' +
      '.liquid-splash-core {' +
        'transform-origin: 85px 85px;' +
        'animation: liquidCircleSquash 0.75s cubic-bezier(0.22, 1, 0.36, 1) 0.8s forwards;' +
      '}' +
      '@keyframes liquidCircleSquash {' +
        '0% { transform: scale(1, 1); opacity: 1; }' +
        '40% { transform: scale(1.22, 0.78) rotate(-18deg); opacity: 0.95; }' +
        '100% { transform: scale(0.15, 0.15); opacity: 0; }' +
      '}' +
      '.liquid-wave-top {' +
        'transform-origin: 85px 85px; opacity: 0;' +
        'animation: liquidSpreadTop 0.75s cubic-bezier(0.16, 1, 0.3, 1) 0.82s forwards;' +
      '}' +
      '@keyframes liquidSpreadTop {' +
        '0% { opacity: 0; transform: translate(12px, 16px) scale(0.55); }' +
        '50% { opacity: 1; transform: translate(-4px, -4px) scale(1.06); }' +
        '100% { opacity: 1; transform: translate(0, 0) scale(1); }' +
      '}' +
      '.liquid-wave-bottom {' +
        'transform-origin: 85px 85px; opacity: 0;' +
        'animation: liquidSpreadBottom 0.75s cubic-bezier(0.16, 1, 0.3, 1) 0.82s forwards;' +
      '}' +
      '@keyframes liquidSpreadBottom {' +
        '0% { opacity: 0; transform: translate(-12px, -16px) scale(0.55); }' +
        '50% { opacity: 1; transform: translate(4px, 5px) scale(1.06); }' +
        '100% { opacity: 1; transform: translate(0, 0) scale(1); }' +
      '}' +
      '.liquid-trail-streak {' +
        'transform-origin: 85px 85px; opacity: 0;' +
        'animation: liquidStreakShoot 0.7s cubic-bezier(0.16, 1, 0.3, 1) 0.86s forwards;' +
      '}' +
      '@keyframes liquidStreakShoot {' +
        '0% { opacity: 0; transform: scale(0.2); }' +
        '100% { opacity: 1; transform: scale(1); }' +
      '}' +
      '.liquid-rocket-tip {' +
        'transform-origin: 128px 56px; opacity: 0;' +
        'animation: rocketSplashForm 0.55s cubic-bezier(0.16, 1, 0.3, 1) 0.95s forwards, rocketFinalTakeoff 0.7s cubic-bezier(0.55, 0.05, 0.68, 0.19) 1.65s forwards;' +
      '}' +
      '@keyframes rocketSplashForm {' +
        '0% { opacity: 0; transform: translate(-28px, 20px) scale(0.3); }' +
        '100% { opacity: 1; transform: translate(0, 0) scale(1); }' +
      '}' +
      '@keyframes rocketFinalTakeoff {' +
        '0% { transform: translate(0, 0) scale(1); opacity: 1; }' +
        '100% { transform: translate(84px, -66px) scale(1.1); opacity: 0; }' +
      '}' +
    '</style>' +
    '<div class="single-launch-stage">' +
      '<svg class="center-morph-svg" viewBox="0 0 170 170" fill="none">' +
        '<defs>' +
          '<!-- Liquid Gooey Metaball Filter so Circle Melts & Spreads Like a Drop -->' +
          '<filter id="liquidSplashGoo">' +
            '<feGaussianBlur in="SourceGraphic" stdDeviation="3.2" result="blur" />' +
            '<feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" result="goo" />' +
            '<feComposite in="SourceGraphic" in2="goo" operator="atop" />' +
          '</filter>' +
        '</defs>' +

        '<g class="orb-drop-in">' +
          '<!-- Gooey Liquid Group: Circle Squashes & Spreads Into Exact Crescent Globe + Rocket -->' +
          '<g filter="url(#liquidSplashGoo)" fill="#FFFFFF">' +
            '<circle class="liquid-splash-core" cx="85" cy="85" r="46" />' +
            '<path class="liquid-wave-top" d="M107 52C82 39 51 54 48 77C46 93 61 99 78 89L114 66C112 60 110 55 107 52Z" />' +
            '<path class="liquid-wave-bottom" d="M119 74L72 103C89 101 102 109 98 123C95 130 88 134 81 136C113 135 132 105 119 74Z" />' +
            '<polygon class="liquid-trail-streak" points="36,116 118,61 121,65" />' +
            '<g class="liquid-rocket-tip">' +
              '<path d="M122 54L141 48L131 65L127 59L122 54Z" />' +
              '<polygon points="121,54 114,52 124,57" />' +
              '<polygon points="130,64 130,71 126,60" />' +
            '</g>' +
          '</g>' +

          '<!-- Green Checkmark Before Liquid Splash -->' +
          '<path class="tick-stroke" d="M67 86L79 98L104 72" stroke="#059669" stroke-width="6.5" stroke-linecap="round" stroke-linejoin="round" />' +
        '</g>' +
      '</svg>' +
    '</div>' +
    '<div class="success-pill">EXPRESS WORLDWIDE DISPATCH</div>' +
    '<h2 class="success-heading">Order Confirmed!</h2>' +
    '<p class="success-sub">Order ID: ' + orderId + '</p>';

  screen.classList.add('show');
  setTimeout(() => { screen.classList.remove('show'); openOrdersPage(); }, 2500);
}

const PROFILE_KEY = 'vexa_user_profile';
function loadUserProfile() {
  const saved = JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null');
  const nameEl = document.getElementById('profile-name');
  const contactEl = document.getElementById('profile-contact');
  const addrSubEl = document.getElementById('profile-address-sub');
  const avatarEl = document.getElementById('profile-avatar');
  if (saved && saved.name) {
    if (nameEl) nameEl.textContent = saved.name;
    if (contactEl) contactEl.textContent = saved.phone + (saved.email ? ' • ' + saved.email : '');
    if (addrSubEl) addrSubEl.textContent = saved.address || 'Add default shipping address';
    if (avatarEl) avatarEl.textContent = saved.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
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
function closeEditProfileModal() { document.getElementById('edit-profile-modal').classList.remove('open'); }

document.getElementById('edit-profile-form').addEventListener('submit', (e) => {
  e.preventDefault();
    localStorage.setItem(PROFILE_KEY, JSON.stringify({
    name: document.getElementById('prof-input-name').value.trim(),
    phone: document.getElementById('prof-input-phone').value.trim(),
    email: document.getElementById('prof-input-email').value.trim(),
    address: document.getElementById('prof-input-address').value.trim()
  }));
  loadUserProfile();
  closeEditProfileModal();
});

function renderOrders() {
  const listEl = document.getElementById('orders-list');
  const emptyEl = document.getElementById('orders-empty');
  const badge = document.getElementById('profile-order-count');
  const allOrders = JSON.parse(localStorage.getItem('vexa_orders') || '[]');
  const prof = JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}');
  const devIds = JSON.parse(localStorage.getItem('zexaq_device_order_ids') || '[]');

  const profPhone = String(prof.phone || '').replace(/\D/g, '').slice(-10);
  const profEmail = String(prof.email || '').trim().toLowerCase();

  const orders = allOrders.filter(o => {
    if (!o) return false;
    const oid = String(o.id || '').trim();
    if (devIds.includes(oid)) return true;
    const ordPhone = String(o.rawMobile || o.phone || '').replace(/\D/g, '').slice(-10);
    if (profPhone.length === 10 && ordPhone === profPhone) return true;
    const ordEmail = String(o.email || '').trim().toLowerCase();
    if (profEmail && ordEmail && ordEmail === profEmail) return true;
    return false;
  });

  if (badge) badge.textContent = orders.length;
  if (!listEl) return;
  if (!orders.length) { listEl.innerHTML = ''; if (emptyEl) emptyEl.style.display = 'block'; return; }
  if (emptyEl) emptyEl.style.display = 'none';
  listEl.innerHTML = orders.map(o =>
    '<div class="cat-card" style="margin-bottom:10px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
        '<span class="pin-origin">' + o.id + '</span>' +
        '<span style="font-size:10px;font-weight:700;color:' + (o.status === 'Cancelled' ? '#DC2626' : '#16A34A') + ';">' + o.status + '</span>' +
      '</div>' +
      '<div style="font-size:13px;font-weight:700;color:#0D0E12;margin-bottom:3px;">' + o.items.map(i => i.title).join(', ') + '</div>' +
      (o.courier || o.trackingId ? '<div style="font-size:11px;font-weight:600;color:#2563EB;margin-bottom:3px;">Courier: ' + (o.courier || 'Express') + (o.trackingId ? ' • AWB: ' + o.trackingId : '') + '</div>' : '') +
      '<div style="font-size:11px;color:#686B78;">Deliver to: ' + o.name + ' (' + o.address + ') • ' + o.date + '</div>' +
    '</div>'
  ).join('');
}


function openOrdersPage() {
  renderOrders();
  const ordersPage = document.getElementById('orders-full-page');
  if (ordersPage) {
    ordersPage.scrollTop = 0;
    ordersPage.classList.add('open');
  }
  document.body.style.overflow = 'hidden';
}

function closeOrdersPage() {
  const ordersPage = document.getElementById('orders-full-page');
  if (ordersPage) ordersPage.classList.remove('open');
  document.body.style.overflow = '';
}


function handleUserLogout() {
  if (!confirm('Are you sure you want to logout?')) return;
  localStorage.removeItem(PROFILE_KEY);
  loadUserProfile();
  switchTab('home');
}

document.addEventListener('click', (e) => {
  const catNav = e.target.closest('.nav-item[data-tab="categories"]');
  if (catNav) {
    resetExploreCollections();
    return;
  }

  const card = e.target.closest('#tab-categories .cat-card');
  if (!card) return;
  e.preventDefault();
  e.stopImmediatePropagation();

  const catsCsv = card.dataset.cats || '';
  const label = card.dataset.label || card.querySelector('.pin-title')?.textContent.trim() || '';
  if (catsCsv) filterMultiCategoryInExplore(catsCsv, label);
}, true);

async function filterMultiCategoryInExplore(catsCsv, label) {
  const tab = document.getElementById('tab-categories');
  if (!tab) return;

  const h2 = tab.querySelector('h2');
  const btn = tab.querySelector('.section-header button');
  const catGrid = tab.querySelector('.cat-grid');

  if (h2) h2.textContent = label;
  if (btn) {
    btn.textContent = '← All Collections';
    btn.style.display = 'inline-flex';
    btn.style.color = '#3E140F';
    btn.onclick = resetExploreCollections;
  }
  if (catGrid) catGrid.style.display = 'none';

  let prodGrid = document.getElementById('category-product-grid');
  if (!prodGrid) {
    prodGrid = document.createElement('div');
    prodGrid.id = 'category-product-grid';
    prodGrid.className = 'pinterest-masonry';
    tab.appendChild(prodGrid);
  }

  prodGrid.style.display = 'block';
  prodGrid.innerHTML = [210, 165, 220, 180].map(h =>
    '<div class="skeleton-card"><div class="skeleton-box" style="height:' + h + 'px;width:100%;"></div><div class="sk-meta"><div class="skeleton-box sk-line short"></div><div class="skeleton-box sk-line title"></div><div class="skeleton-box sk-line price"></div></div></div>'
  ).join('');

  try {
    const cats = catsCsv.split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
    const lblLow = String(label || '').toLowerCase().trim();
    const activeCurr = currentCurrency || 'INR';
    const rawReal = JSON.parse(localStorage.getItem('zexaq_custom_products') || '[]');
    const seen = new Set();
    const realList = rawReal.filter(item => {
      if (!item || !item.title) return false;
      const key = String(item.id || '').trim() + '::' + String(item.title || '').trim().toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      const pCat = String(item.category || '').toLowerCase().trim();
      return cats.some(c => pCat === c || pCat.includes(c) || c.includes(pCat)) ||
             (lblLow && (pCat.includes(lblLow) || lblLow.includes(pCat)));
    });

    const mapped = realList.map(item => {
      const usd = Number(item.usdPrice || 12);
      return {
        ...item,
        price: activeCurr === 'USD' ? '$' + usd.toFixed(2) : '₹' + Math.round(usd * 84.5).toLocaleString('en-IN')
      };
    });

    if (!mapped.length) {
      prodGrid.innerHTML = '<p style="color:#686B78;font-size:13px;grid-column:1/-1;text-align:center;padding:28px 12px;">No real products in <b>' + label + '</b> yet. Upload from Seller Portal or ZEXAQ Admin!</p>';
      return;
    }

    allLoadedProducts = [...allLoadedProducts, ...mapped];
    prodGrid.innerHTML = mapped.map((item, idx) => {
      const safeJson = JSON.stringify(item).replace(/'/g, "&apos;");
      return '<div class="pin-card" style="animation-delay:' + Math.min(idx * 35, 350) + 'ms">' +
        '<div class="pin-img-box" style="position:relative;cursor:pointer;" onclick=\'openProductPage(' + safeJson + ')\'>' +
          '<img class="pin-img" src="' + item.image + '" alt="' + item.title + '" decoding="async" />' +
        '</div>' +
        '<div class="pin-meta">' +
          '<div class="pin-origin">' + (item.origin || 'ZEXAQ DIRECT') + '</div>' +
          '<div class="pin-title">' + item.title + '</div>' +
          '<div class="pin-bottom-row">' +
            '<span class="pin-price">' + item.price + '</span>' +
            '<button class="cart-icon-btn" aria-label="Add to Cart" onclick=\'addToCart(' + safeJson + ', this)\'>' + CART_ICON_SVG + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    }).join('');
  } catch (e) {
    prodGrid.innerHTML = '<p style="color:#686B78;font-size:13px;">Could not load category.</p>';
  }
}

const homeSecHeader = document.querySelector('#tab-home .section-header');
if (homeSecHeader) {
  homeSecHeader.style.cursor = 'pointer';
  homeSecHeader.addEventListener('click', () => {
    currentQuery = '';
    currentCategory = '';
    loadProducts(true);
  });
}

function setReviewStars(val) {
  const input = document.getElementById('rev-user-rating');
  if (input) input.value = String(val);
  document.querySelectorAll('#glass-star-picker .g-star-btn').forEach(btn => {
    btn.classList.toggle('active', Number(btn.dataset.val) <= val);
  });
}

let selectedReviewPhotoBase64 = '';

function previewReviewPhoto(input) {
  const box = document.getElementById('rev-photo-preview-box');
  const thumb = document.getElementById('rev-photo-thumb');
  const txt = document.getElementById('rev-photo-btn-text');
  if (input && input.files && input.files[0]) {
    const reader = new FileReader();
    reader.onload = function(e) {
      const img = new Image();
      img.onload = function() {
        const canvas = document.createElement('canvas');
        const maxW = 360;
        const scale = Math.min(1, maxW / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        selectedReviewPhotoBase64 = canvas.toDataURL('image/jpeg', 0.72);
        if (thumb) thumb.src = selectedReviewPhotoBase64;
        if (box) box.style.display = 'flex';
        if (txt) txt.textContent = '✓ Change Photo';
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(input.files[0]);
  }
}

function clearReviewPhoto() {
  selectedReviewPhotoBase64 = '';
  const box = document.getElementById('rev-photo-preview-box');
  const thumb = document.getElementById('rev-photo-thumb');
  const fileInp = document.getElementById('rev-user-photo');
  const txt = document.getElementById('rev-photo-btn-text');
  if (box) box.style.display = 'none';
  if (thumb) thumb.src = '';
  if (fileInp) fileInp.value = '';
  if (txt) txt.textContent = '📷 + Photo';
}

/* Automatic Background Scroll Freeze for All Half-Sheets, Modals & Overlays */
(function initGlobalOverlayScrollLock() {
  const overlayIds = [
    'product-detail-page',
    'search-overlay',
    'checkout-modal',
    'edit-profile-modal',
    'support-modal',
    'orders-full-page',
    'order-success-screen'
  ];

  function syncOverlayLock() {
    const anyOpen = overlayIds.some(id => {
      const el = document.getElementById(id);
      return el && (el.classList.contains('open') || el.classList.contains('show'));
    });
    document.documentElement.classList.toggle('overlay-locked', anyOpen);
    document.body.classList.toggle('overlay-locked', anyOpen);
  }

  const observer = new MutationObserver(syncOverlayLock);
  overlayIds.forEach(id => {
    const el = document.getElementById(id);
    if (el) observer.observe(el, { attributes: true, attributeFilter: ['class'] });
  });

  // Block touchmove directly on blurred backdrops so background feed never scrolls
  document.addEventListener('touchmove', function(e) {
    if (!document.body.classList.contains('overlay-locked')) return;
    const allowedScroll = e.target.closest('.pdp-scroll-body, .bottom-sheet, .search-sheet-body, .pdp-body');
    if (!allowedScroll) {
      e.preventDefault();
    }
  }, { passive: false });
})();

/* 4-Step Live Courier Order Tracking (Synced with Admin Panel) */
function renderOrders() {
  const listEl = document.getElementById('orders-list');
  const emptyEl = document.getElementById('orders-empty');
  const orders = JSON.parse(localStorage.getItem(ORDERS_KEY) || '[]');
  const countBadge = document.getElementById('profile-order-count');
  if (countBadge) countBadge.textContent = orders.length;

  if (!listEl || !emptyEl) return;
  if (orders.length === 0) {
    listEl.innerHTML = '';
    emptyEl.style.display = 'block';
    return;
  }

  emptyEl.style.display = 'none';
  listEl.innerHTML = orders.map(o => {
    const liveStatus = o.status || 'Confirmed';

    if (liveStatus === 'Delivered' || liveStatus === 'Cancelled') {
      const isDeliv = liveStatus === 'Delivered';
      return '<div class="order-track-card" style="border:1.5px solid ' + (isDeliv ? '#10B981' : '#EF4444') + ';background:' + (isDeliv ? '#ECFDF5' : '#FEF2F2') + ';">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;">' +
          '<div style="font-size:12.5px;font-weight:800;color:#0D0E12;">Order #' + o.id + '</div>' +
          '<span style="padding:4px 10px;border-radius:999px;background:' + (isDeliv ? '#059669' : '#DC2626') + ';color:#FFF;font-size:10px;font-weight:800;">' + (isDeliv ? 'DELIVERED ✓' : 'CANCELLED') + '</span>' +
        '</div>' +
        '<div style="font-size:12px;font-weight:700;color:#0D0E12;margin-top:6px;">' + (o.itemsSummary || 'ZEXAQ Verified Item') + ' • ' + o.total + '</div>' +
        '<div style="font-size:11.5px;color:' + (isDeliv ? '#065F46' : '#991B1B') + ';margin-top:6px;line-height:1.45;font-weight:600;">' +
          (isDeliv
            ? 'Your ZEXAQ order has been delivered! Thank you for shopping with us.'
            : 'Your ZEXAQ order has been cancelled. Contact 24/7 Support if you need any help.') +
        '</div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;padding-top:8px;margin-top:8px;border-top:1px solid rgba(0,0,0,0.08);">' +
          '<span style="font-size:11px;color:#374151;">Recipient: <strong>' + (o.name || 'Customer') + '</strong></span>' +
          '<button type="button" onclick="openSupportModal(\'' + o.id + '\')" style="padding:5px 11px;border-radius:999px;border:none;background:#FFF;color:#0D0E12;font-size:11px;font-weight:800;cursor:pointer;">24/7 Help</button>' +
        '</div>' +
      '</div>';
    }

    const trkId = o.trackingId ? o.trackingId : ('ZEXAQ-TRK-' + String(o.id || '').replace(/\D/g, '').slice(-6).padStart(6, '4'));
    const courierLabel = o.courier ? (' • ' + o.courier) : '';
    const isPacked = ['Packed', 'Shipped', 'Out for Delivery'].includes(liveStatus);
    const isShipped = ['Shipped', 'Out for Delivery'].includes(liveStatus);

    return '<div class="order-track-card">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">' +
        '<div>' +
          '<div style="font-size:12.5px;font-weight:800;color:#3E140F;">Order #' + o.id + '</div>' +
          '<div style="font-size:10.5px;font-weight:700;color:#2563EB;">AWB: ' + trkId + courierLabel + '</div>' +
        '</div>' +
        '<span style="padding:4px 10px;border-radius:999px;background:#FEF3C7;color:#92400E;font-size:10px;font-weight:800;">' + liveStatus.toUpperCase() + '</span>' +
      '</div>' +
      '<div style="font-size:12px;font-weight:700;color:#0D0E12;padding:8px 10px;border-radius:12px;background:#FAF6F2;">' +
        (o.itemsSummary || 'ZEXAQ Verified Item') +
        '<div style="font-size:12px;font-weight:800;color:#059669;margin-top:3px;">Paid: ' + o.total + '</div>' +
      '</div>' +
      '<div class="track-timeline">' +
        '<div class="track-step done">' +
          '<span class="track-dot"></span>' +
          '<div class="track-step-title">Order Confirmed</div>' +
          '<div class="track-step-sub">' + (o.date || 'Verified Today') + ' • Seller Notified</div>' +
        '</div>' +
        '<div class="track-step ' + (isPacked ? 'done' : 'pending') + '">' +
          '<span class="track-dot"></span>' +
          '<div class="track-step-title">Packed &amp; Quality Checked</div>' +
          '<div class="track-step-sub">ZEXAQ Branded Packaging &amp; Invoice Ready</div>' +
        '</div>' +
        '<div class="track-step ' + (isShipped ? 'active' : 'pending') + '">' +
          '<span class="track-dot"></span>' +
          '<div class="track-step-title">' + (o.courier ? ('Shipped via ' + o.courier) : 'Courier Transit') + '</div>' +
          '<div class="track-step-sub">Tracking AWB: ' + trkId + '</div>' +
        '</div>' +
        '<div class="track-step pending">' +
          '<span class="track-dot"></span>' +
          '<div class="track-step-title">Out for Delivery</div>' +
          '<div class="track-step-sub">Destination: ' + (o.address || 'Verified Address') + '</div>' +
        '</div>' +
      '</div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;padding-top:8px;border-top:1px solid rgba(92,29,22,0.08);">' +
        '<span style="font-size:11px;color:#686B78;">Recipient: <strong style="color:#0D0E12;">' + (o.name || 'Customer') + '</strong></span>' +
        '<button type="button" onclick="openSupportModal(\'' + o.id + '\')" style="padding:5px 11px;border-radius:999px;border:none;background:#FAF6F2;color:#3E140F;font-size:11px;font-weight:800;cursor:pointer;">24/7 Help</button>' +
      '</div>' +
    '</div>';
  }).join('');
}

function openSupportModal(prefillOrderId) {
  const modal = document.getElementById('support-modal');
  const inp = document.getElementById('sup-order-id');
  const status = document.getElementById('sup-ticket-status');
  if (inp) inp.value = prefillOrderId ? String(prefillOrderId) : '';
  if (status) status.style.display = 'none';
  if (modal) modal.classList.add('open');
}

function closeSupportModal() {
  const modal = document.getElementById('support-modal');
  if (modal) modal.classList.remove('open');
}

function submitSupportTicket(e) {
  e.preventDefault();
  const msg = (document.getElementById('sup-message').value || '').trim();
  const ord = (document.getElementById('sup-order-id').value || '').trim();
  if (!msg) return;
  const ticketId = 'TKT-' + Math.floor(100000 + Math.random() * 900000);
  const status = document.getElementById('sup-ticket-status');
  if (status) {
    status.innerHTML = '✓ Ticket <strong>' + ticketId + '</strong> created' + (ord ? ' for Order #' + ord : '') + '! Our ZEXAQ Global Desk will reply shortly.';
    status.style.display = 'block';
  }
  document.getElementById('sup-message').value = '';
}

/* === PAYMENT METHOD SELECTOR + CART COUPON ZEXAQ20 === */
let activeCouponCode = localStorage.getItem('zexaq_active_coupon') || '';

function selectPaymentMethod(btn, methodName) {
  document.querySelectorAll('#payment-method-list .pay-opt-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  const hidden = document.getElementById('checkout-payment-method');
  if (hidden) hidden.value = methodName;
}

function getActiveAdminCoupon() {
  try {
    const adminCfg = JSON.parse(localStorage.getItem('zexaq_admin_coupon') || 'null');
    if (adminCfg && adminCfg.code && adminCfg.discount) {
      return { code: String(adminCfg.code).toUpperCase().trim(), discount: Number(adminCfg.discount) };
    }
  } catch (e) {}
  return { code: 'ZEXAQ20', discount: 20 };
}

function applyCartCoupon() {
  const inp = document.getElementById('cart-coupon-input');
  const msg = document.getElementById('cart-coupon-msg');
  if (!inp) return;
  const entered = (inp.value || '').trim().toUpperCase();
  const validCoupon = getActiveAdminCoupon();
  if (entered && entered === validCoupon.code) {
    activeCouponCode = entered;
    localStorage.setItem('zexaq_active_coupon', activeCouponCode);
    renderCart();
  } else if (msg) {
    msg.style.display = 'block';
    msg.style.color = '#DC2626';
    msg.textContent = 'Invalid code. Try ' + validCoupon.code + ' for ' + validCoupon.discount + '% OFF!';
  }
}

function removeCartCoupon() {
  activeCouponCode = '';
  localStorage.removeItem('zexaq_active_coupon');
  renderCart();
}

function getCartFinancials() {
  const validCoupon = getActiveAdminCoupon();
  let subtotalUsd = 0;
  let totalQty = 0;
  cart.forEach(item => {
    const qty = item.qty || 1;
    subtotalUsd += (Number(item.price) || 0) * qty;
    totalQty += qty;
  });
  const isApplied = activeCouponCode === validCoupon.code;
  const discountPct = isApplied ? validCoupon.discount : 0;
  const discountUsd = subtotalUsd * (discountPct / 100);
  const finalUsd = Math.max(0, subtotalUsd - discountUsd);
  return { subtotalUsd, discountUsd, finalUsd, discountPct, isApplied, totalQty, couponCode: activeCouponCode };
}

function syncAdminCouponBanner() {
  const validCoupon = getActiveAdminCoupon();
  const inp = document.getElementById('cart-coupon-input');
  if (inp) inp.placeholder = 'Enter VIP Code (e.g. ' + validCoupon.code + ')';
  document.querySelectorAll('[data-admin-coupon-code], #promo-coupon-code').forEach(el => {
    el.textContent = validCoupon.code;
  });
  document.querySelectorAll('[data-admin-coupon-disc], #promo-coupon-disc').forEach(el => {
    el.textContent = 'FLAT ' + validCoupon.discount + '% OFF';
  });
}
setTimeout(syncAdminCouponBanner, 600);

renderCart = function() {
  const container = document.getElementById('cart-items');
  const emptyEl = document.getElementById('cart-empty');
  updateCartBadges();
  if (!container || !emptyEl) return;
  if (!cart || cart.length === 0) {
    container.innerHTML = '';
    emptyEl.style.display = 'block';
    return;
  }
  emptyEl.style.display = 'none';
  const fin = getCartFinancials();
  const validCoupon = getActiveAdminCoupon();
  const itemsHtml = cart.map((item, idx) => {
    const qty = item.qty || 1;
    const unitFormatted = typeof formatPrice === 'function' ? formatPrice(item.price) : ('$' + Number(item.price).toFixed(2));
    return (
      '<div class="cart-row" style="display:flex;align-items:center;gap:12px;background:#FFFFFF;padding:12px;border-radius:18px;margin-bottom:10px;border:1px solid rgba(92,29,22,0.08);">' +
        '<img src="' + (item.image || '') + '" alt="' + (item.title || '') + '" style="width:62px;height:62px;border-radius:14px;object-fit:cover;background:#FAF6F2;" />' +
        '<div style="flex:1;min-width:0;">' +
          '<div style="font-size:13px;font-weight:800;color:#0D0E12;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + item.title + '</div>' +
          (item.variant ? '<div style="font-size:10.5px;font-weight:700;color:#686B78;">Option: ' + item.variant + '</div>' : '') +
          '<div style="font-size:13.5px;font-weight:900;color:#3E140F;margin-top:3px;">' + unitFormatted + '</div>' +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:8px;background:#FAF6F2;padding:5px 9px;border-radius:999px;">' +
          '<button type="button" onclick="updateCartQty(' + idx + ', -1)" style="border:none;background:none;font-weight:900;font-size:14px;color:#3E140F;cursor:pointer;">−</button>' +
          '<span style="font-size:12px;font-weight:800;min-width:14px;text-align:center;">' + qty + '</span>' +
          '<button type="button" onclick="updateCartQty(' + idx + ', 1)" style="border:none;background:none;font-weight:900;font-size:14px;color:#3E140F;cursor:pointer;">+</button>' +
        '</div>' +
      '</div>'
    );
  }).join('');

  const subFmt = typeof formatPrice === 'function' ? formatPrice(fin.subtotalUsd) : ('$' + fin.subtotalUsd.toFixed(2));
  const discFmt = typeof formatPrice === 'function' ? formatPrice(fin.discountUsd) : ('$' + fin.discountUsd.toFixed(2));
  const finalFmt = typeof formatPrice === 'function' ? formatPrice(fin.finalUsd) : ('$' + fin.finalUsd.toFixed(2));

  const couponBoxHtml = fin.isApplied
    ? '<div class="cart-coupon-card" style="background:#ECFDF5;border-color:rgba(16,185,129,0.35);">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;">' +
          '<div><div style="font-size:12px;font-weight:900;color:#065F46;">✓ Coupon ' + fin.couponCode + ' Applied (' + fin.discountPct + '% OFF)</div>' +
          '<div style="font-size:11px;color:#047857;margin-top:2px;">You saved ' + discFmt + ' on this order!</div></div>' +
          '<button type="button" onclick="removeCartCoupon()" style="padding:5px 10px;border-radius:999px;border:none;background:rgba(6,95,70,0.14);color:#065F46;font-size:11px;font-weight:800;cursor:pointer;">Remove</button>' +
        '</div>' +
      '</div>'
    : '<div class="cart-coupon-card">' +
        '<div style="font-size:11px;font-weight:800;color:#3E140F;margin-bottom:7px;">HAVE A VIP PROMO CODE?</div>' +
        '<div class="coupon-input-row">' +
          '<input type="text" id="cart-coupon-input" placeholder="Enter ' + validCoupon.code + '" />' +
          '<button type="button" class="coupon-apply-btn" onclick="applyCartCoupon()">APPLY</button>' +
        '</div>' +
        '<div id="cart-coupon-msg" style="display:none;font-size:11px;font-weight:700;margin-top:6px;"></div>' +
      '</div>';

  const billHtml =
    '<div class="cart-coupon-card" style="margin-top:10px;">' +
      '<div style="display:flex;justify-content:space-between;font-size:12px;color:#686B78;margin-bottom:6px;"><span>Item Subtotal (' + fin.totalQty + ' items)</span><span style="font-weight:700;color:#0D0E12;">' + subFmt + '</span></div>' +
      (fin.isApplied ? '<div style="display:flex;justify-content:space-between;font-size:12px;color:#059669;margin-bottom:6px;"><span>VIP Discount (' + fin.couponCode + ' -' + fin.discountPct + '%)</span><span style="font-weight:800;">−' + discFmt + '</span></div>' : '') +
      '<div style="display:flex;justify-content:space-between;font-size:12px;color:#686B78;margin-bottom:8px;"><span>Worldwide Express Shipping</span><span style="font-weight:800;color:#059669;">FREE</span></div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;padding-top:9px;border-top:1px solid rgba(92,29,22,0.1);margin-bottom:12px;">' +
        '<span style="font-size:14px;font-weight:900;color:#0D0E12;">Total Payable</span><span style="font-size:18px;font-weight:900;color:#3E140F;">' + finalFmt + '</span>' +
      '</div>' +
      '<button type="button" class="primary-cta-btn" onclick="openCartCheckout()">Proceed to Express Checkout</button>' +
    '</div>';

  container.innerHTML = itemsHtml + couponBoxHtml + billHtml;
};

openCartCheckout = function() {
  if (!cart || cart.length === 0) return;
  const fin = getCartFinancials();
  const finalFmt = typeof formatPrice === 'function' ? formatPrice(fin.finalUsd) : ('$' + fin.finalUsd.toFixed(2));
  const summaryEl = document.getElementById('checkout-summary');
  if (summaryEl) {
    summaryEl.innerHTML =
      '<div style="display:flex;justify-content:space-between;align-items:center;">' +
        '<span>' + fin.totalQty + ' Item(s)' + (fin.isApplied ? ' • ' + fin.couponCode + ' (-' + fin.discountPct + '%)' : '') + '</span>' +
        '<span style="font-size:15px;font-weight:900;color:#059669;">Payable: ' + finalFmt + '</span>' +
      '</div>';
  }
  const modal = document.getElementById('checkout-modal');
  if (modal) modal.classList.add('open');
};

/* === FINAL BRIDGE: ORDERS_KEY + CART HELPERS + GUARANTEED MY ORDERS CLICK === */
const ORDERS_KEY = 'vexa_orders';

function updateCartBadges() {
  if (typeof updateCartBadge === 'function') updateCartBadge();
}

function updateCartQty(idx, delta) {
  if (typeof changeCartQty === 'function') changeCartQty(idx, delta);
}

function formatPrice(val) {
  const num = parsePriceValue(val);
  if (currentCurrency === 'USD') return '$' + num.toFixed(2);
  return '₹' + Math.round(num).toLocaleString('en-IN');
}

function openOrdersPage() {
  renderOrders();
  const ordersPage = document.getElementById('orders-full-page');
  if (ordersPage) {
    ordersPage.style.display = 'flex';
    ordersPage.style.flexDirection = 'column';
    ordersPage.scrollTop = 0;
    ordersPage.classList.add('open');
  }
  document.documentElement.classList.add('overlay-locked');
  document.body.classList.add('overlay-locked');
}

function closeOrdersPage() {
  const ordersPage = document.getElementById('orders-full-page');
  if (ordersPage) {
    ordersPage.classList.remove('open');
    ordersPage.style.display = '';
  }
  document.documentElement.classList.remove('overlay-locked');
  document.body.classList.remove('overlay-locked');
}

/* === PROFILE PHOTO + GOLDEN AVATAR + TOP-FIRST ORDERS + AUTO-LOCATION ALL CURRENCIES === */
let selectedProfilePhotoData = '';

const WORLD_CURRENCIES = [
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', country: 'India', rate: 84.0, tz: 'Asia/Calcutta' },
  { code: 'USD', symbol: '$', name: 'US Dollar', country: 'United States', rate: 1.0, tz: 'America/' },
  { code: 'EUR', symbol: '€', name: 'Euro', country: 'European Union', rate: 0.92, tz: 'Europe/' },
  { code: 'GBP', symbol: '£', name: 'British Pound', country: 'United Kingdom', rate: 0.79, tz: 'Europe/London' },
  { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham', country: 'United Arab Emirates', rate: 3.67, tz: 'Asia/Dubai' },
  { code: 'SAR', symbol: '﷼', name: 'Saudi Riyal', country: 'Saudi Arabia', rate: 3.75, tz: 'Asia/Riyadh' },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', country: 'Japan', rate: 154.0, tz: 'Asia/Tokyo' },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', country: 'Australia', rate: 1.53, tz: 'Australia/' },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', country: 'Canada', rate: 1.38, tz: 'America/Toronto' },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', country: 'Singapore', rate: 1.34, tz: 'Asia/Singapore' },
  { code: 'CHF', symbol: 'CHF', name: 'Swiss Franc', country: 'Switzerland', rate: 0.88, tz: 'Europe/Zurich' },
  { code: 'KRW', symbol: '₩', name: 'South Korean Won', country: 'South Korea', rate: 1380.0, tz: 'Asia/Seoul' },
  { code: 'CNY', symbol: '¥', name: 'Chinese Yuan', country: 'China', rate: 7.24, tz: 'Asia/Shanghai' },
  { code: 'BRL', symbol: 'R$', name: 'Brazilian Real', country: 'Brazil', rate: 5.75, tz: 'America/Sao_Paulo' },
  { code: 'ZAR', symbol: 'R', name: 'South African Rand', country: 'South Africa', rate: 18.2, tz: 'Africa/Johannesburg' }
];

function detectAutoCurrencyByLocation() {
  const savedCode = localStorage.getItem('zexaq_selected_currency');
  if (savedCode && WORLD_CURRENCIES.some(c => c.code === savedCode)) {
    return savedCode;
  }
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const lang = (navigator.language || '').toUpperCase();
    if (tz.includes('Calcutta') || tz.includes('Kolkata') || lang.includes('-IN')) return 'INR';
    if (tz.includes('Dubai')) return 'AED';
    if (tz.includes('Riyadh')) return 'SAR';
    if (tz.includes('London') || lang.includes('-GB')) return 'GBP';
    if (tz.includes('Tokyo') || lang.includes('-JP')) return 'JPY';
    if (tz.includes('Singapore')) return 'SGD';
    if (tz.includes('Australia')) return 'AUD';
    if (tz.includes('Toronto') || lang.includes('-CA')) return 'CAD';
    if (tz.startsWith('Europe/')) return 'EUR';
  } catch (e) {}
  return 'USD';
}

function getActiveCurrencyObj() {
  const code = currentCurrency || detectAutoCurrencyByLocation();
  return WORLD_CURRENCIES.find(c => c.code === code) || WORLD_CURRENCIES[0];
}

formatPrice = function(val) {
  const numUsd = parsePriceValue(val);
  const cObj = getActiveCurrencyObj();
  const converted = numUsd * cObj.rate;
  if (['INR', 'JPY', 'KRW'].includes(cObj.code)) {
    return cObj.symbol + Math.round(converted).toLocaleString('en-IN');
  }
  return cObj.symbol + converted.toFixed(2);
};

function openCurrencyModal() {
  renderCurrencyList('');
  const m = document.getElementById('currency-modal');
  if (m) m.classList.add('open');
}

function closeCurrencyModal() {
  const m = document.getElementById('currency-modal');
  if (m) m.classList.remove('open');
}

function renderCurrencyList(filterText) {
  const box = document.getElementById('currency-list-container');
  if (!box) return;
  const q = (filterText || '').trim().toLowerCase();
  const activeCode = getActiveCurrencyObj().code;
  const filtered = WORLD_CURRENCIES.filter(c =>
    !q || c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q) || c.country.toLowerCase().includes(q)
  );
  box.innerHTML = filtered.map(c => {
    const isSel = c.code === activeCode;
    return (
      '<div class="curr-choice-row' + (isSel ? ' active' : '') + '" onclick="selectStoreCurrency(\'' + c.code + '\')">' +
        '<div>' +
          '<div style="font-size:13px;font-weight:800;color:#3E140F;">' + c.code + ' (' + c.symbol + ') — ' + c.name + '</div>' +
          '<div style="font-size:10.5px;color:#686B78;">' + c.country + '</div>' +
        '</div>' +
        (isSel ? '<span style="padding:3px 9px;border-radius:999px;background:#3E140F;color:#FDE047;font-size:10px;font-weight:800;">ACTIVE</span>' : '') +
      '</div>'
    );
  }).join('');
}

function selectStoreCurrency(code) {
  currentCurrency = code;
  localStorage.setItem('zexaq_selected_currency', code);
  const cObj = getActiveCurrencyObj();
  const pill = document.getElementById('currency-pill-text');
  if (pill) pill.textContent = cObj.code + ' ' + cObj.symbol;
  closeCurrencyModal();
  if (typeof loadProducts === 'function') loadProducts(true);
  if (typeof renderCart === 'function') renderCart();
}

function handleProfilePhotoSelect(input) {
  if (!input || !input.files || !input.files[0]) return;
  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = function() {
      const canvas = document.createElement('canvas');
      canvas.width = 180;
      canvas.height = 180;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, 180, 180);
      selectedProfilePhotoData = canvas.toDataURL('image/jpeg', 0.8);
      const prev = document.getElementById('edit-prof-avatar-preview');
      if (prev) {
        prev.textContent = '';
        prev.style.backgroundImage = 'url(' + selectedProfilePhotoData + ')';
      }
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(input.files[0]);
}

loadUserProfile = function() {
  const saved = JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null');
  const nameEl = document.getElementById('profile-name');
  const contactEl = document.getElementById('profile-contact');
  const addrSubEl = document.getElementById('profile-address-sub');
  const avatarEl = document.getElementById('profile-avatar');
  const editPrev = document.getElementById('edit-prof-avatar-preview');

  const cObj = getActiveCurrencyObj();
  currentCurrency = cObj.code;
  const pill = document.getElementById('currency-pill-text');
  if (pill) pill.textContent = cObj.code + ' ' + cObj.symbol;

  if (saved && saved.name) {
    if (nameEl) nameEl.textContent = saved.name;
    if (contactEl) contactEl.textContent = (saved.phone || '') + (saved.email ? ' • ' + saved.email : '');
    if (addrSubEl) addrSubEl.textContent = saved.address || 'Add default shipping address';
    const initials = saved.name.split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);
    if (avatarEl) {
      if (saved.photo) {
        avatarEl.textContent = '';
        avatarEl.style.backgroundImage = 'url(' + saved.photo + ')';
      } else {
        avatarEl.style.backgroundImage = '';
        avatarEl.textContent = initials;
      }
    }
    if (editPrev) {
      if (saved.photo) {
        editPrev.textContent = '';
        editPrev.style.backgroundImage = 'url(' + saved.photo + ')';
      } else {
        editPrev.style.backgroundImage = '';
        editPrev.textContent = initials;
      }
    }
  } else {
    if (nameEl) nameEl.textContent = 'Guest Shopper';
    if (contactEl) contactEl.textContent = 'Tap edit icon to add photo & details';
    if (addrSubEl) addrSubEl.textContent = 'Add default shipping address';
    if (avatarEl) { avatarEl.style.backgroundImage = ''; avatarEl.textContent = 'GS'; }
    if (editPrev) { editPrev.style.backgroundImage = ''; editPrev.textContent = 'GS'; }
  }
};

openEditProfileModal = function() {
  const saved = JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}');
  selectedProfilePhotoData = saved.photo || '';
  document.getElementById('prof-input-name').value = saved.name || '';
  document.getElementById('prof-input-phone').value = saved.phone || '';
  document.getElementById('prof-input-email').value = saved.email || '';
  document.getElementById('prof-input-address').value = saved.address || '';
  loadUserProfile();
  document.getElementById('edit-profile-modal').classList.add('open');
};

document.getElementById('edit-profile-form').onsubmit = function(e) {
  e.preventDefault();
  localStorage.setItem(PROFILE_KEY, JSON.stringify({
    name: document.getElementById('prof-input-name').value.trim(),
    phone: document.getElementById('prof-input-phone').value.trim(),
    email: document.getElementById('prof-input-email').value.trim(),
    address: document.getElementById('prof-input-address').value.trim(),
    photo: selectedProfilePhotoData || ''
  }));
  loadUserProfile();
  closeEditProfileModal();
};

// Always show PRESENT (Latest) Order at the very TOP when entering My Orders
openOrdersPage = function() {
  renderOrders();
  const ordersPage = document.getElementById('orders-full-page');
  const ordersList = document.getElementById('orders-list');
  if (ordersPage) {
    ordersPage.style.display = 'flex';
    ordersPage.style.flexDirection = 'column';
    ordersPage.classList.add('open');
    ordersPage.scrollTop = 0;
  }
  if (ordersList) ordersList.scrollTop = 0;
  document.documentElement.classList.add('overlay-locked');
  document.body.classList.add('overlay-locked');
};

window.addEventListener('DOMContentLoaded', () => {
  currentCurrency = detectAutoCurrencyByLocation();
  loadUserProfile();
});

/* Center-Square Crop for Profile Photo (Zero Stretching / Pichakna) */
handleProfilePhotoSelect = function(input) {
  if (!input || !input.files || !input.files[0]) return;
  const reader = new FileReader();
  reader.onload = function(e) {
    const img = new Image();
    img.onload = function() {
      const size = Math.min(img.width, img.height);
      const sx = (img.width - size) / 2;
      const sy = (img.height - size) / 2;
      const canvas = document.createElement('canvas');
      canvas.width = 240;
      canvas.height = 240;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, sx, sy, size, size, 0, 0, 240, 240);
      selectedProfilePhotoData = canvas.toDataURL('image/jpeg', 0.85);
      const prev = document.getElementById('edit-prof-avatar-preview');
      if (prev) {
        prev.textContent = '';
        prev.style.backgroundImage = 'url(' + selectedProfilePhotoData + ')';
      }
    };
    img.src = e.target.result;
  };
  reader.readAsDataURL(input.files[0]);
};

/* === AUTO COUNTRY CALLING CODE + LIVE GPS ADDRESS + STRUCTURED CHECKOUT === */
function detectAutoCountryDialCode() {
  const codeSel = document.getElementById('cust-country-code');
  const countryInp = document.getElementById('addr-country');
  if (!codeSel) return;
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const lang = (navigator.language || '').toUpperCase();
    let dial = '+91', cName = 'India';
    if (tz.includes('Calcutta') || tz.includes('Kolkata') || lang.includes('-IN')) { dial = '+91'; cName = 'India'; }
    else if (tz.includes('Dubai')) { dial = '+971'; cName = 'United Arab Emirates'; }
    else if (tz.includes('Riyadh')) { dial = '+966'; cName = 'Saudi Arabia'; }
    else if (tz.includes('London') || lang.includes('-GB')) { dial = '+44'; cName = 'United Kingdom'; }
    else if (tz.includes('Singapore')) { dial = '+65'; cName = 'Singapore'; }
    else if (tz.includes('Australia')) { dial = '+61'; cName = 'Australia'; }
    else if (tz.includes('Tokyo') || lang.includes('-JP')) { dial = '+81'; cName = 'Japan'; }
    else if (tz.includes('Seoul') || lang.includes('-KR')) { dial = '+82'; cName = 'South Korea'; }
    else if (tz.includes('Berlin') || tz.startsWith('Europe/')) { dial = '+49'; cName = 'Germany'; }
    else if (tz.startsWith('America/')) { dial = '+1'; cName = 'United States'; }
    codeSel.value = dial;
    if (countryInp && !countryInp.value) countryInp.value = cName;
  } catch (e) {}
}

async function fillAddressFromCurrentLocation() {
  const btn = document.getElementById('detect-gps-btn');
  if (!navigator.geolocation) {
    alert('Location access is not supported on this browser. Please enter address manually.');
    return;
  }
  const origHtml = btn ? btn.innerHTML : '';
  if (btn) btn.textContent = 'Detecting GPS...';

  navigator.geolocation.getCurrentPosition(async (pos) => {
    try {
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;
      const res = await fetch('https://openstreetmap.org' + lat + '&lon=' + lon);
      const data = await res.json();
      const a = data.address || {};
      const streetParts = [a.house_number, a.road, a.suburb || a.neighbourhood || a.village || a.town].filter(Boolean);
      document.getElementById('addr-street').value = streetParts.join(', ') || (data.display_name || '').split(',').slice(0, 2).join(',');
      document.getElementById('addr-city').value = a.city || a.town || a.county || a.state_district || '';
      document.getElementById('addr-state').value = a.state || '';
      document.getElementById('addr-zip').value = a.postcode || '';
      document.getElementById('addr-country').value = a.country || 'India';
      if (btn) btn.textContent = '✓ Location Filled';
      setTimeout(() => { if (btn) btn.innerHTML = origHtml; }, 2200);
    } catch (e) {
      if (btn) btn.innerHTML = origHtml;
      alert('Could not fetch street details. Please enter address manually.');
    }
  }, () => {
    if (btn) btn.innerHTML = origHtml;
    alert('Please allow location permission or fill address fields manually.');
  }, { enableHighAccuracy: true, timeout: 8000 });
}

// Combine Structured Address Fields & Country Dial Code on Checkout Submit
const origOpenCheckoutModal = openCheckoutModal;
openCheckoutModal = function() {
  detectAutoCountryDialCode();
  const saved = JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}');
  if (saved.phone) {
    const digitsOnly = String(saved.phone).replace(/[^0-9]/g, '');
    const phoneInp = document.getElementById('cust-phone');
    if (phoneInp && !phoneInp.value) phoneInp.value = digitsOnly;
  }
  if (saved.address && document.getElementById('addr-street') && !document.getElementById('addr-street').value) {
    document.getElementById('addr-street').value = saved.address;
  }
  origOpenCheckoutModal();
};

document.getElementById('checkout-form').addEventListener('submit', function() {
  const street = (document.getElementById('addr-street')?.value || '').trim();
  const city = (document.getElementById('addr-city')?.value || '').trim();
  const state = (document.getElementById('addr-state')?.value || '').trim();
  const zip = (document.getElementById('addr-zip')?.value || '').trim();
  const country = (document.getElementById('addr-country')?.value || '').trim();
  const fullAddr = [street, city, state, zip, country].filter(Boolean).join(', ');
  const hiddenAddr = document.getElementById('cust-address');
  if (hiddenAddr) hiddenAddr.value = fullAddr;
}, true);

async function fillAddressFromCurrentLocation() {
  const btn = document.getElementById('detect-gps-btn');
  const origHtml = btn ? btn.innerHTML : '';
  if (btn) btn.textContent = 'Detecting...';

  const applyGeoData = (street, city, state, zip, country) => {
    const sEl = document.getElementById('addr-street');
    const cEl = document.getElementById('addr-city');
    const stEl = document.getElementById('addr-state');
    const zEl = document.getElementById('addr-zip');
    const coEl = document.getElementById('addr-country');
    if (sEl && street) sEl.value = street;
    if (cEl && city) cEl.value = city;
    if (stEl && state) stEl.value = state;
    if (zEl && zip) zEl.value = zip;
    if (coEl && country) coEl.value = country;
    if (btn) btn.textContent = '✓ Location Filled';
    setTimeout(() => { if (btn) btn.innerHTML = origHtml; }, 2200);
  };

  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(async (pos) => {
      try {
        const lat = pos.coords.latitude;
        const lon = pos.coords.longitude;
        const bdcHost = 'https://' + 'api.bigdatacloud.net';
        const res = await fetch(bdcHost + '/data/reverse-geocode-client?latitude=' + lat + '&longitude=' + lon + '&localityLanguage=en');
        const data = await res.json();
        const street = data.locality || data.principalSubdivision || '';
        const city = data.city || data.locality || '';
        const state = data.principalSubdivision || '';
        const zip = data.postcode || '';
        const country = data.countryName || 'India';
        applyGeoData(street, city, state, zip, country);
      } catch (e) {
        if (btn) btn.innerHTML = origHtml;
      }
    }, async () => {
      // Fallback via IP Geo if GPS permission denied
      try {
        const ipHost = 'https://' + 'ipapi.co';
        const res = await fetch(ipHost + '/json/');
        const d = await res.json();
        applyGeoData(d.city || '', d.city || '', d.region || '', d.postal || '', d.country_name || 'India');
      } catch (e) {
        if (btn) btn.innerHTML = origHtml;
      }
    }, { enableHighAccuracy: true, timeout: 7000 });
  } else if (btn) {
    btn.innerHTML = origHtml;
  }
}

/* === COMPLETE A-TO-Z WORLD CURRENCIES (155+ ISO) & TRUE MULTI-CURRENCY CONVERSION === */
const ALL_WORLD_CURRENCIES_AZ = [
  { code: 'AED', symbol: 'د.إ', name: 'UAE Dirham', country: 'United Arab Emirates', rate: 3.67 },
  { code: 'AFN', symbol: '؋', name: 'Afghan Afghani', country: 'Afghanistan', rate: 70.5 },
  { code: 'ALL', symbol: 'L', name: 'Albanian Lek', country: 'Albania', rate: 92.0 },
  { code: 'AMD', symbol: '֏', name: 'Armenian Dram', country: 'Armenia', rate: 388.0 },
  { code: 'ANG', symbol: 'ƒ', name: 'Netherlands Antillean Guilder', country: 'Curacao', rate: 1.79 },
  { code: 'AOA', symbol: 'Kz', name: 'Angolan Kwanza', country: 'Angola', rate: 912.0 },
  { code: 'ARS', symbol: '$', name: 'Argentine Peso', country: 'Argentina', rate: 1020.0 },
  { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', country: 'Australia', rate: 1.54 },
  { code: 'AWG', symbol: 'ƒ', name: 'Aruban Florin', country: 'Aruba', rate: 1.79 },
  { code: 'AZN', symbol: '₼', name: 'Azerbaijani Manat', country: 'Azerbaijan', rate: 1.70 },
  { code: 'BAM', symbol: 'KM', name: 'Bosnia-Herzegovina Mark', country: 'Bosnia', rate: 1.80 },
  { code: 'BBD', symbol: '$', name: 'Barbadian Dollar', country: 'Barbados', rate: 2.00 },
  { code: 'BDT', symbol: '৳', name: 'Bangladeshi Taka', country: 'Bangladesh', rate: 119.5 },
  { code: 'BGN', symbol: 'лв', name: 'Bulgarian Lev', country: 'Bulgaria', rate: 1.80 },
  { code: 'BHD', symbol: '.د.ب', name: 'Bahraini Dinar', country: 'Bahrain', rate: 0.376 },
  { code: 'BIF', symbol: 'FBu', name: 'Burundian Franc', country: 'Burundi', rate: 2920.0 },
  { code: 'BMD', symbol: '$', name: 'Bermudian Dollar', country: 'Bermuda', rate: 1.00 },
  { code: 'BND', symbol: 'B$', name: 'Brunei Dollar', country: 'Brunei', rate: 1.34 },
  { code: 'BOB', symbol: 'Bs.', name: 'Bolivian Boliviano', country: 'Bolivia', rate: 6.91 },
  { code: 'BRL', symbol: 'R$', name: 'Brazilian Real', country: 'Brazil', rate: 5.80 },
  { code: 'BSD', symbol: '$', name: 'Bahamian Dollar', country: 'Bahamas', rate: 1.00 },
  { code: 'BTN', symbol: 'Nu.', name: 'Bhutanese Ngultrum', country: 'Bhutan', rate: 84.5 },
  { code: 'BWP', symbol: 'P', name: 'Botswanan Pula', country: 'Botswana', rate: 13.6 },
  { code: 'BYN', symbol: 'Br', name: 'Belarusian Ruble', country: 'Belarus', rate: 3.27 },
  { code: 'BZD', symbol: 'BZ$', name: 'Belize Dollar', country: 'Belize', rate: 2.00 },
  { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', country: 'Canada', rate: 1.39 },
  { code: 'CDF', symbol: 'FC', name: 'Congolese Franc', country: 'DR Congo', rate: 2850.0 },
  { code: 'CHF', symbol: 'CHF', name: 'Swiss Franc', country: 'Switzerland', rate: 0.88 },
  { code: 'CLP', symbol: '$', name: 'Chilean Peso', country: 'Chile', rate: 975.0 },
  { code: 'CNY', symbol: '¥', name: 'Chinese Yuan', country: 'China', rate: 7.25 },
  { code: 'COP', symbol: '$', name: 'Colombian Peso', country: 'Colombia', rate: 4380.0 },
  { code: 'CRC', symbol: '₡', name: 'Costa Rican Colon', country: 'Costa Rica', rate: 512.0 },
  { code: 'CUP', symbol: '₱', name: 'Cuban Peso', country: 'Cuba', rate: 24.0 },
  { code: 'CVE', symbol: '$', name: 'Cape Verdean Escudo', country: 'Cape Verde', rate: 101.5 },
  { code: 'CZK', symbol: 'Kč', name: 'Czech Koruna', country: 'Czech Republic', rate: 23.4 },
  { code: 'DJF', symbol: 'Fdj', name: 'Djiboutian Franc', country: 'Djibouti', rate: 177.7 },
  { code: 'DKK', symbol: 'kr', name: 'Danish Krone', country: 'Denmark', rate: 6.88 },
  { code: 'DOP', symbol: 'RD$', name: 'Dominican Peso', country: 'Dominican Republic', rate: 60.2 },
  { code: 'DZD', symbol: 'دج', name: 'Algerian Dinar', country: 'Algeria', rate: 133.5 },
  { code: 'EGP', symbol: 'E£', name: 'Egyptian Pound', country: 'Egypt', rate: 49.5 },
  { code: 'ERN', symbol: 'Nfk', name: 'Eritrean Nakfa', country: 'Eritrea', rate: 15.0 },
  { code: 'ETB', symbol: 'Br', name: 'Ethiopian Birr', country: 'Ethiopia', rate: 124.0 },
  { code: 'EUR', symbol: '€', name: 'Euro', country: 'European Union', rate: 0.92 },
  { code: 'FJD', symbol: 'FJ$', name: 'Fijian Dollar', country: 'Fiji', rate: 2.26 },
  { code: 'FKP', symbol: '£', name: 'Falkland Islands Pound', country: 'Falkland Islands', rate: 0.79 },
  { code: 'GBP', symbol: '£', name: 'British Pound Sterling', country: 'United Kingdom', rate: 0.79 },
  { code: 'GEL', symbol: '₾', name: 'Georgian Lari', country: 'Georgia', rate: 2.74 },
  { code: 'GHS', symbol: 'GH₵', name: 'Ghanaian Cedi', country: 'Ghana', rate: 15.6 },
  { code: 'GIP', symbol: '£', name: 'Gibraltar Pound', country: 'Gibraltar', rate: 0.79 },
  { code: 'GMD', symbol: 'D', name: 'Gambian Dalasi', country: 'Gambia', rate: 71.0 },
  { code: 'GNF', symbol: 'FG', name: 'Guinean Franc', country: 'Guinea', rate: 8600.0 },
  { code: 'GTQ', symbol: 'Q', name: 'Guatemalan Quetzal', country: 'Guatemala', rate: 7.72 },
  { code: 'GYD', symbol: 'G$', name: 'Guyanese Dollar', country: 'Guyana', rate: 209.0 },
  { code: 'HKD', symbol: 'HK$', name: 'Hong Kong Dollar', country: 'Hong Kong', rate: 7.78 },
  { code: 'HNL', symbol: 'L', name: 'Honduran Lempira', country: 'Honduras', rate: 25.2 },
  { code: 'HTG', symbol: 'G', name: 'Haitian Gourde', country: 'Haiti', rate: 131.5 },
  { code: 'HUF', symbol: 'Ft', name: 'Hungarian Forint', country: 'Hungary', rate: 376.0 },
  { code: 'IDR', symbol: 'Rp', name: 'Indonesian Rupiah', country: 'Indonesia', rate: 15850.0 },
  { code: 'ILS', symbol: '₪', name: 'Israeli New Shekel', country: 'Israel', rate: 3.72 },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', country: 'India', rate: 84.5 },
  { code: 'IQD', symbol: 'ع.د', name: 'Iraqi Dinar', country: 'Iraq', rate: 1310.0 },
  { code: 'IRR', symbol: '﷼', name: 'Iranian Rial', country: 'Iran', rate: 42000.0 },
  { code: 'ISK', symbol: 'kr', name: 'Icelandic Krona', country: 'Iceland', rate: 138.0 },
  { code: 'JMD', symbol: 'J$', name: 'Jamaican Dollar', country: 'Jamaica', rate: 157.0 },
  { code: 'JOD', symbol: 'JD', name: 'Jordanian Dinar', country: 'Jordan', rate: 0.709 },
  { code: 'JPY', symbol: '¥', name: 'Japanese Yen', country: 'Japan', rate: 154.0 },
  { code: 'KES', symbol: 'KSh', name: 'Kenyan Shilling', country: 'Kenya', rate: 129.0 },
  { code: 'KGS', symbol: 'с', name: 'Kyrgystani Som', country: 'Kyrgyzstan', rate: 86.5 },
  { code: 'KHR', symbol: '៛', name: 'Cambodian Riel', country: 'Cambodia', rate: 4060.0 },
  { code: 'KMF', symbol: 'CF', name: 'Comorian Franc', country: 'Comoros', rate: 453.0 },
  { code: 'KRW', symbol: '₩', name: 'South Korean Won', country: 'South Korea', rate: 1395.0 },
  { code: 'KWD', symbol: 'KD', name: 'Kuwaiti Dinar', country: 'Kuwait', rate: 0.307 },
  { code: 'KYD', symbol: 'CI$', name: 'Cayman Islands Dollar', country: 'Cayman Islands', rate: 0.83 },
  { code: 'KZT', symbol: '₸', name: 'Kazakhstani Tenge', country: 'Kazakhstan', rate: 495.0 },
  { code: 'LAK', symbol: '₭', name: 'Laotian Kip', country: 'Laos', rate: 21900.0 },
  { code: 'LBP', symbol: 'L£', name: 'Lebanese Pound', country: 'Lebanon', rate: 89500.0 },
  { code: 'LKR', symbol: 'Rs', name: 'Sri Lankan Rupee', country: 'Sri Lanka', rate: 292.0 },
  { code: 'LRD', symbol: 'L$', name: 'Liberian Dollar', country: 'Liberia', rate: 192.0 },
  { code: 'LSL', symbol: 'L', name: 'Lesotho Loti', country: 'Lesotho', rate: 18.1 },
  { code: 'LYD', symbol: 'LD', name: 'Libyan Dinar', country: 'Libya', rate: 4.85 },
  { code: 'MAD', symbol: 'MAD', name: 'Moroccan Dirham', country: 'Morocco', rate: 9.95 },
  { code: 'MDL', symbol: 'L', name: 'Moldovan Leu', country: 'Moldova', rate: 18.1 },
  { code: 'MGA', symbol: 'Ar', name: 'Malagasy Ariary', country: 'Madagascar', rate: 4650.0 },
  { code: 'MKD', symbol: 'ден', name: 'Macedonian Denar', country: 'North Macedonia', rate: 56.6 },
  { code: 'MMK', symbol: 'K', name: 'Myanmar Kyat', country: 'Myanmar', rate: 2100.0 },
  { code: 'MNT', symbol: '₮', name: 'Mongolian Tugrik', country: 'Mongolia', rate: 3410.0 },
  { code: 'MOP', symbol: 'MOP$', name: 'Macanese Pataca', country: 'Macau', rate: 8.01 },
  { code: 'MRU', symbol: 'UM', name: 'Mauritanian Ouguiya', country: 'Mauritania', rate: 39.7 },
  { code: 'MUR', symbol: '₨', name: 'Mauritian Rupee', country: 'Mauritius', rate: 46.5 },
  { code: 'MVR', symbol: 'Rf', name: 'Maldivian Rufiyaa', country: 'Maldives', rate: 15.4 },
  { code: 'MWK', symbol: 'MK', name: 'Malawian Kwacha', country: 'Malawi', rate: 1735.0 },
  { code: 'MXN', symbol: 'Mex$', name: 'Mexican Peso', country: 'Mexico', rate: 20.3 },
  { code: 'MYR', symbol: 'RM', name: 'Malaysian Ringgit', country: 'Malaysia', rate: 4.46 },
  { code: 'MZN', symbol: 'MT', name: 'Mozambican Metical', country: 'Mozambique', rate: 63.9 },
  { code: 'NAD', symbol: 'N$', name: 'Namibian Dollar', country: 'Namibia', rate: 18.1 },
  { code: 'NGN', symbol: '₦', name: 'Nigerian Naira', country: 'Nigeria', rate: 1650.0 },
  { code: 'NIO', symbol: 'C$', name: 'Nicaraguan Cordoba', country: 'Nicaragua', rate: 36.8 },
  { code: 'NOK', symbol: 'kr', name: 'Norwegian Krone', country: 'Norway', rate: 11.0 },
  { code: 'NPR', symbol: 'रू', name: 'Nepalese Rupee', country: 'Nepal', rate: 135.2 },
  { code: 'NZD', symbol: 'NZ$', name: 'New Zealand Dollar', country: 'New Zealand', rate: 1.69 },
  { code: 'OMR', symbol: 'ر.ع.', name: 'Omani Rial', country: 'Oman', rate: 0.385 },
  { code: 'PAB', symbol: 'B/.', name: 'Panamanian Balboa', country: 'Panama', rate: 1.00 },
  { code: 'PEN', symbol: 'S/', name: 'Peruvian Sol', country: 'Peru', rate: 3.77 },
  { code: 'PGK', symbol: 'K', name: 'Papua New Guinean Kina', country: 'Papua New Guinea', rate: 4.02 },
  { code: 'PHP', symbol: '₱', name: 'Philippine Peso', country: 'Philippines', rate: 58.6 },
  { code: 'PKR', symbol: 'Rs', name: 'Pakistani Rupee', country: 'Pakistan', rate: 278.0 },
  { code: 'PLN', symbol: 'zł', name: 'Polish Zloty', country: 'Poland', rate: 4.05 },
  { code: 'PYG', symbol: '₲', name: 'Paraguayan Guarani', country: 'Paraguay', rate: 7800.0 },
  { code: 'QAR', symbol: 'QR', name: 'Qatari Riyal', country: 'Qatar', rate: 3.64 },
  { code: 'RON', symbol: 'lei', name: 'Romanian Leu', country: 'Romania', rate: 4.58 },
  { code: 'RSD', symbol: 'din', name: 'Serbian Dinar', country: 'Serbia', rate: 108.0 },
  { code: 'RUB', symbol: '₽', name: 'Russian Ruble', country: 'Russia', rate: 99.5 },
  { code: 'RWF', symbol: 'FRw', name: 'Rwandan Franc', country: 'Rwanda', rate: 1370.0 },
  { code: 'SAR', symbol: '﷼', name: 'Saudi Riyal', country: 'Saudi Arabia', rate: 3.75 },
  { code: 'SBD', symbol: 'SI$', name: 'Solomon Islands Dollar', country: 'Solomon Islands', rate: 8.45 },
  { code: 'SCR', symbol: '₨', name: 'Seychellois Rupee', country: 'Seychelles', rate: 13.8 },
  { code: 'SDG', symbol: 'SDG', name: 'Sudanese Pound', country: 'Sudan', rate: 601.0 },
  { code: 'SEK', symbol: 'kr', name: 'Swedish Krona', country: 'Sweden', rate: 10.8 },
  { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', country: 'Singapore', rate: 1.34 },
  { code: 'SHP', symbol: '£', name: 'Saint Helena Pound', country: 'Saint Helena', rate: 0.79 },
  { code: 'SLE', symbol: 'Le', name: 'Sierra Leonean Leone', country: 'Sierra Leone', rate: 22.6 },
  { code: 'SOS', symbol: 'Sh', name: 'Somali Shilling', country: 'Somalia', rate: 571.0 },
  { code: 'SRD', symbol: '$', name: 'Surinamese Dollar', country: 'Suriname', rate: 35.4 },
  { code: 'STN', symbol: 'Db', name: 'Sao Tome Dobra', country: 'Sao Tome', rate: 22.5 },
  { code: 'SYP', symbol: '£S', name: 'Syrian Pound', country: 'Syria', rate: 13000.0 },
  { code: 'SZL', symbol: 'E', name: 'Swazi Lilangeni', country: 'Eswatini', rate: 18.1 },
  { code: 'THB', symbol: '฿', name: 'Thai Baht', country: 'Thailand', rate: 34.4 },
  { code: 'TJS', symbol: 'SM', name: 'Tajikistani Somoni', country: 'Tajikistan', rate: 10.65 },
  { code: 'TMT', symbol: 'T', name: 'Turkmenistani Manat', country: 'Turkmenistan', rate: 3.50 },
  { code: 'TND', symbol: 'DT', name: 'Tunisian Dinar', country: 'Tunisia', rate: 3.12 },
  { code: 'TOP', symbol: 'T$', name: 'Tongan Paanga', country: 'Tonga', rate: 2.38 },
  { code: 'TRY', symbol: '₺', name: 'Turkish Lira', country: 'Turkey', rate: 34.5 },
  { code: 'TTD', symbol: 'TT$', name: 'Trinidad & Tobago Dollar', country: 'Trinidad & Tobago', rate: 6.78 },
  { code: 'TWD', symbol: 'NT$', name: 'New Taiwan Dollar', country: 'Taiwan', rate: 32.4 },
  { code: 'TZS', symbol: 'TSh', name: 'Tanzanian Shilling', country: 'Tanzania', rate: 2680.0 },
  { code: 'UAH', symbol: '₴', name: 'Ukrainian Hryvnia', country: 'Ukraine', rate: 41.3 },
  { code: 'UGX', symbol: 'USh', name: 'Ugandan Shilling', country: 'Uganda', rate: 3680.0 },
  { code: 'USD', symbol: '$', name: 'US Dollar', country: 'United States', rate: 1.00 },
  { code: 'UYU', symbol: '$U', name: 'Uruguayan Peso', country: 'Uruguay', rate: 42.2 },
  { code: 'UZS', symbol: 'soʻm', name: 'Uzbekistani Som', country: 'Uzbekistan', rate: 12800.0 },
  { code: 'VES', symbol: 'Bs.S', name: 'Venezuelan Bolivar', country: 'Venezuela', rate: 46.5 },
  { code: 'VND', symbol: '₫', name: 'Vietnamese Dong', country: 'Vietnam', rate: 25400.0 },
  { code: 'VUV', symbol: 'VT', name: 'Vanuatu Vatu', country: 'Vanuatu', rate: 120.5 },
  { code: 'WST', symbol: 'WS$', name: 'Samoan Tala', country: 'Samoa', rate: 2.78 },
  { code: 'XAF', symbol: 'FCFA', name: 'Central African CFA Franc', country: 'Central Africa', rate: 604.0 },
  { code: 'XCD', symbol: 'EC$', name: 'East Caribbean Dollar', country: 'East Caribbean', rate: 2.70 },
  { code: 'XOF', symbol: 'CFA', name: 'West African CFA Franc', country: 'West Africa', rate: 604.0 },
  { code: 'XPF', symbol: '₣', name: 'CFP Franc', country: 'French Polynesia', rate: 110.0 },
  { code: 'YER', symbol: '﷼', name: 'Yemeni Rial', country: 'Yemen', rate: 250.0 },
  { code: 'ZAR', symbol: 'R', name: 'South African Rand', country: 'South Africa', rate: 18.1 },
  { code: 'ZMW', symbol: 'ZK', name: 'Zambian Kwacha', country: 'Zambia', rate: 27.2 }
];

getActiveCurrencyObj = function() {
  const savedCode = localStorage.getItem('zexaq_selected_currency');
  const code = currentCurrency || savedCode || detectAutoCurrencyByLocation();
  return ALL_WORLD_CURRENCIES_AZ.find(c => c.code === code) || ALL_WORLD_CURRENCIES_AZ.find(c => c.code === 'INR');
};

formatPrice = function(usdVal) {
  const numUsd = parsePriceValue(usdVal);
  const cObj = getActiveCurrencyObj();
  const converted = numUsd * cObj.rate;
  const zeroDec = ['INR', 'JPY', 'KRW', 'IDR', 'VND', 'CLP', 'COP', 'PYG', 'HUF', 'KZT', 'UZS', 'IRR', 'IQD', 'LBP', 'GNF', 'BIF', 'CDF', 'UGX', 'TZS', 'RWF', 'MGA', 'MMK', 'LAK', 'KHR', 'SOS', 'SYP'];
  if (zeroDec.includes(cObj.code)) {
    return cObj.symbol + Math.round(converted).toLocaleString('en-US');
  }
  return cObj.symbol + converted.toFixed(2);
};

renderCurrencyList = function(filterText) {
  const box = document.getElementById('currency-list-container');
  if (!box) return;
  const q = (filterText || '').trim().toLowerCase();
  const activeCode = getActiveCurrencyObj().code;
  const filtered = ALL_WORLD_CURRENCIES_AZ.filter(c =>
    !q || c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q) || c.country.toLowerCase().includes(q)
  );
  box.innerHTML = filtered.map(c => {
    const isSel = c.code === activeCode;
    return (
      '<div class="curr-choice-row' + (isSel ? ' active' : '') + '" onclick="selectStoreCurrency(\'' + c.code + '\')">' +
        '<div>' +
          '<div style="font-size:13px;font-weight:800;color:#3E140F;">' + c.code + ' (' + c.symbol + ') — ' + c.name + '</div>' +
          '<div style="font-size:10.5px;color:#686B78;">' + c.country + '</div>' +
        '</div>' +
        (isSel ? '<span style="padding:3px 9px;border-radius:999px;background:#3E140F;color:#FDE047;font-size:10px;font-weight:800;">ACTIVE</span>' : '') +
      '</div>'
    );
  }).join('');
};

selectStoreCurrency = function(code) {
  currentCurrency = code;
  localStorage.setItem('zexaq_selected_currency', code);
  const cObj = getActiveCurrencyObj();
  const pill = document.getElementById('currency-pill-text');
  if (pill) pill.textContent = cObj.code + ' ' + cObj.symbol;
  closeCurrencyModal();
  if (typeof loadProducts === 'function') loadProducts(true);
  if (typeof renderCart === 'function') renderCart();
};

// Re-bind loadProducts & filterCategory to use ANY of the 155+ A-Z currencies (Not just INR/USD!)
const baseLoadProducts = loadProducts;
loadProducts = async function(reset = true) {
  const activeObj = getActiveCurrencyObj();
  currentCurrency = activeObj.code;
  const pill = document.getElementById('currency-pill-text');
  if (pill) pill.textContent = activeObj.code + ' ' + activeObj.symbol;

  if (isLoading) return;
  isLoading = true;
  const grid = document.getElementById('product-grid');
  const loader = document.getElementById('scroll-loader');
  if (reset) { currentPage = 1; hasMore = true; showSkeletonGrid(); if (loader) loader.textContent = ''; }
  else if (loader) { loader.textContent = 'Loading more drops...'; }

  const limit = 30;
  const skip = (currentPage - 1) * limit;
  try {
    const apiHost = 'https://' + 'dummyjson.com';
    let directUrl = apiHost + '/products?limit=' + limit + '&skip=' + skip;
    if (currentQuery) directUrl = apiHost + '/products/search?q=' + encodeURIComponent(currentQuery) + '&limit=' + limit + '&skip=' + skip;
    else if (currentCategory) directUrl = apiHost + '/products/category/' + encodeURIComponent(currentCategory) + '?limit=' + limit + '&skip=' + skip;

    const directRes = await fetch(directUrl);
    const raw = await directRes.json();
    const blocked = ['groceries', 'kitchen-accessories'];
    const origins = ['INDIA • BENGALURU HUB', 'JAPAN • TOKYO', 'GERMANY • BERLIN', 'USA • NEW YORK', 'SWISS • GENEVA', 'KOREA • SEOUL'];

    const mapped = (raw.products || [])
      .filter(item => !blocked.includes((item.category || '').toLowerCase()))
      .map((item, idx) => ({
        id: 'live-' + item.id,
        origin: (item.brand ? item.brand.toUpperCase() : origins[(idx + skip) % origins.length]) + ' • ' + item.category.toUpperCase(),
        category: item.category.toLowerCase(),
        title: item.title,
        description: item.description || '',
        rating: item.rating || 4.8,
        usdPrice: Number(item.price),
        price: formatPrice(Number(item.price)),
        image: item.images && item.images.length > 0 ? item.images[0] : item.thumbnail,
        images: item.images && item.images.length > 0 ? item.images : [item.thumbnail]
      }));

    const isBrowsingAll = !currentQuery && !currentCategory;
    hasMore = isBrowsingAll ? true : ((skip + limit) < (raw.total || 0));
    if (reset) allLoadedProducts = [...mapped];
    else allLoadedProducts = [...allLoadedProducts, ...mapped];

    const html = mapped.map((item, idx) => {
      const safeJson = JSON.stringify(item).replace(/'/g, "&apos;");
      const demoTag = item.tag || (reset && idx === 0 ? '20% OFF' : (reset && idx === 1 ? 'BESTSELLER' : ''));
      const tagHtml = demoTag ? '<span style="position:absolute;top:8px;right:8px;z-index:5;padding:3px 8px;border-radius:999px;background:linear-gradient(135deg,#3E140F 0%,#6E231A 100%);color:#FDE047;font-size:9px;font-weight:800;letter-spacing:0.5px;">' + demoTag + '</span>' : '';
      return '<div class="pin-card">' +
        '<div class="pin-img-box" style="position:relative;cursor:pointer;" onclick=\'openProductPage(' + safeJson + ')\'>' +
          tagHtml +
          '<img class="pin-img" src="' + item.image + '" alt="' + item.title + '" decoding="async" />' +
        '</div>' +
        '<div class="pin-meta">' +
          '<div class="pin-origin">' + item.origin + '</div>' +
          '<div class="pin-title">' + item.title + '</div>' +
          '<div class="pin-bottom-row">' +
            '<div><span class="pin-price">' + item.price + '</span></div>' +
            '<button class="cart-icon-btn" aria-label="Add to Cart" onclick=\'addToCart(' + safeJson + ', this)\'>' + CART_ICON_SVG + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    }).join('');

    if (reset) grid.innerHTML = html || '<p style="color:#686B78;font-size:13px;padding:10px;">No products found.</p>';
    else grid.insertAdjacentHTML('beforeend', html);
    if (loader) loader.textContent = hasMore ? '' : 'All global drops loaded.';
  } catch (err) {
    if (loader) loader.textContent = '';
  } finally {
    isLoading = false;
  }
};

/* === COMPLETE A-TO-Z ALL COUNTRIES DIAL CODES (TOP-TO-BOTTOM HALF-SHEET) === */
const ALL_COUNTRY_DIAL_CODES_AZ = [
  { iso: 'AF', name: 'Afghanistan', dial: '+93' },
  { iso: 'AL', name: 'Albania', dial: '+355' },
  { iso: 'DZ', name: 'Algeria', dial: '+213' },
  { iso: 'AD', name: 'Andorra', dial: '+376' },
  { iso: 'AO', name: 'Angola', dial: '+244' },
  { iso: 'AR', name: 'Argentina', dial: '+54' },
  { iso: 'AM', name: 'Armenia', dial: '+374' },
  { iso: 'AU', name: 'Australia', dial: '+61' },
  { iso: 'AT', name: 'Austria', dial: '+43' },
  { iso: 'AZ', name: 'Azerbaijan', dial: '+994' },
  { iso: 'BS', name: 'Bahamas', dial: '+1242' },
  { iso: 'BH', name: 'Bahrain', dial: '+973' },
  { iso: 'BD', name: 'Bangladesh', dial: '+880' },
  { iso: 'BB', name: 'Barbados', dial: '+1246' },
  { iso: 'BY', name: 'Belarus', dial: '+375' },
  { iso: 'BE', name: 'Belgium', dial: '+32' },
  { iso: 'BZ', name: 'Belize', dial: '+501' },
  { iso: 'BJ', name: 'Benin', dial: '+229' },
  { iso: 'BT', name: 'Bhutan', dial: '+975' },
  { iso: 'BO', name: 'Bolivia', dial: '+591' },
  { iso: 'BA', name: 'Bosnia & Herzegovina', dial: '+387' },
  { iso: 'BW', name: 'Botswana', dial: '+267' },
  { iso: 'BR', name: 'Brazil', dial: '+55' },
  { iso: 'BN', name: 'Brunei', dial: '+673' },
  { iso: 'BG', name: 'Bulgaria', dial: '+359' },
  { iso: 'BF', name: 'Burkina Faso', dial: '+226' },
  { iso: 'BI', name: 'Burundi', dial: '+257' },
  { iso: 'KH', name: 'Cambodia', dial: '+855' },
  { iso: 'CM', name: 'Cameroon', dial: '+237' },
  { iso: 'CA', name: 'Canada', dial: '+1' },
  { iso: 'CV', name: 'Cape Verde', dial: '+238' },
  { iso: 'CF', name: 'Central African Republic', dial: '+236' },
  { iso: 'TD', name: 'Chad', dial: '+235' },
  { iso: 'CL', name: 'Chile', dial: '+56' },
  { iso: 'CN', name: 'China', dial: '+86' },
  { iso: 'CO', name: 'Colombia', dial: '+57' },
  { iso: 'KM', name: 'Comoros', dial: '+269' },
  { iso: 'CG', name: 'Congo', dial: '+242' },
  { iso: 'CR', name: 'Costa Rica', dial: '+506' },
  { iso: 'HR', name: 'Croatia', dial: '+385' },
  { iso: 'CU', name: 'Cuba', dial: '+53' },
  { iso: 'CY', name: 'Cyprus', dial: '+357' },
  { iso: 'CZ', name: 'Czech Republic', dial: '+420' },
  { iso: 'DK', name: 'Denmark', dial: '+45' },
  { iso: 'DJ', name: 'Djibouti', dial: '+253' },
  { iso: 'DO', name: 'Dominican Republic', dial: '+1809' },
  { iso: 'EC', name: 'Ecuador', dial: '+593' },
  { iso: 'EG', name: 'Egypt', dial: '+20' },
  { iso: 'SV', name: 'El Salvador', dial: '+503' },
  { iso: 'EE', name: 'Estonia', dial: '+372' },
  { iso: 'ET', name: 'Ethiopia', dial: '+251' },
  { iso: 'FJ', name: 'Fiji', dial: '+679' },
  { iso: 'FI', name: 'Finland', dial: '+358' },
  { iso: 'FR', name: 'France', dial: '+33' },
  { iso: 'GA', name: 'Gabon', dial: '+241' },
  { iso: 'GM', name: 'Gambia', dial: '+220' },
  { iso: 'GE', name: 'Georgia', dial: '+995' },
  { iso: 'DE', name: 'Germany', dial: '+49' },
  { iso: 'GH', name: 'Ghana', dial: '+233' },
  { iso: 'GR', name: 'Greece', dial: '+30' },
  { iso: 'GT', name: 'Guatemala', dial: '+502' },
  { iso: 'GN', name: 'Guinea', dial: '+224' },
  { iso: 'GY', name: 'Guyana', dial: '+592' },
  { iso: 'HT', name: 'Haiti', dial: '+509' },
  { iso: 'HN', name: 'Honduras', dial: '+504' },
  { iso: 'HK', name: 'Hong Kong', dial: '+852' },
  { iso: 'HU', name: 'Hungary', dial: '+36' },
  { iso: 'IS', name: 'Iceland', dial: '+354' },
  { iso: 'IN', name: 'India', dial: '+91' },
  { iso: 'ID', name: 'Indonesia', dial: '+62' },
  { iso: 'IR', name: 'Iran', dial: '+98' },
  { iso: 'IQ', name: 'Iraq', dial: '+964' },
  { iso: 'IE', name: 'Ireland', dial: '+353' },
  { iso: 'IL', name: 'Israel', dial: '+972' },
  { iso: 'IT', name: 'Italy', dial: '+39' },
  { iso: 'JM', name: 'Jamaica', dial: '+1876' },
  { iso: 'JP', name: 'Japan', dial: '+81' },
  { iso: 'JO', name: 'Jordan', dial: '+962' },
  { iso: 'KZ', name: 'Kazakhstan', dial: '+7' },
  { iso: 'KE', name: 'Kenya', dial: '+254' },
  { iso: 'KW', name: 'Kuwait', dial: '+965' },
  { iso: 'KG', name: 'Kyrgyzstan', dial: '+996' },
  { iso: 'LA', name: 'Laos', dial: '+856' },
  { iso: 'LV', name: 'Latvia', dial: '+371' },
  { iso: 'LB', name: 'Lebanon', dial: '+961' },
  { iso: 'LR', name: 'Liberia', dial: '+231' },
  { iso: 'LY', name: 'Libya', dial: '+218' },
  { iso: 'LT', name: 'Lithuania', dial: '+370' },
  { iso: 'LU', name: 'Luxembourg', dial: '+352' },
  { iso: 'MO', name: 'Macau', dial: '+853' },
  { iso: 'MG', name: 'Madagascar', dial: '+261' },
  { iso: 'MW', name: 'Malawi', dial: '+265' },
  { iso: 'MY', name: 'Malaysia', dial: '+60' },
  { iso: 'MV', name: 'Maldives', dial: '+960' },
  { iso: 'ML', name: 'Mali', dial: '+223' },
  { iso: 'MT', name: 'Malta', dial: '+356' },
  { iso: 'MU', name: 'Mauritius', dial: '+230' },
  { iso: 'MX', name: 'Mexico', dial: '+52' },
  { iso: 'MD', name: 'Moldova', dial: '+373' },
  { iso: 'MC', name: 'Monaco', dial: '+377' },
  { iso: 'MN', name: 'Mongolia', dial: '+976' },
  { iso: 'ME', name: 'Montenegro', dial: '+382' },
  { iso: 'MA', name: 'Morocco', dial: '+212' },
  { iso: 'MZ', name: 'Mozambique', dial: '+258' },
  { iso: 'MM', name: 'Myanmar', dial: '+95' },
  { iso: 'NA', name: 'Namibia', dial: '+264' },
  { iso: 'NP', name: 'Nepal', dial: '+977' },
  { iso: 'NL', name: 'Netherlands', dial: '+31' },
  { iso: 'NZ', name: 'New Zealand', dial: '+64' },
  { iso: 'NI', name: 'Nicaragua', dial: '+505' },
  { iso: 'NE', name: 'Niger', dial: '+227' },
  { iso: 'NG', name: 'Nigeria', dial: '+234' },
  { iso: 'NO', name: 'Norway', dial: '+47' },
  { iso: 'OM', name: 'Oman', dial: '+968' },
  { iso: 'PK', name: 'Pakistan', dial: '+92' },
  { iso: 'PA', name: 'Panama', dial: '+507' },
  { iso: 'PY', name: 'Paraguay', dial: '+595' },
  { iso: 'PE', name: 'Peru', dial: '+51' },
  { iso: 'PH', name: 'Philippines', dial: '+63' },
  { iso: 'PL', name: 'Poland', dial: '+48' },
  { iso: 'PT', name: 'Portugal', dial: '+351' },
  { iso: 'QA', name: 'Qatar', dial: '+974' },
  { iso: 'RO', name: 'Romania', dial: '+40' },
  { iso: 'RU', name: 'Russia', dial: '+7' },
  { iso: 'RW', name: 'Rwanda', dial: '+250' },
  { iso: 'SA', name: 'Saudi Arabia', dial: '+966' },
  { iso: 'SN', name: 'Senegal', dial: '+221' },
  { iso: 'RS', name: 'Serbia', dial: '+381' },
  { iso: 'SG', name: 'Singapore', dial: '+65' },
  { iso: 'SK', name: 'Slovakia', dial: '+421' },
  { iso: 'SI', name: 'Slovenia', dial: '+386' },
  { iso: 'SO', name: 'Somalia', dial: '+252' },
  { iso: 'ZA', name: 'South Africa', dial: '+27' },
  { iso: 'KR', name: 'South Korea', dial: '+82' },
  { iso: 'ES', name: 'Spain', dial: '+34' },
  { iso: 'LK', name: 'Sri Lanka', dial: '+94' },
  { iso: 'SD', name: 'Sudan', dial: '+249' },
  { iso: 'SE', name: 'Sweden', dial: '+46' },
  { iso: 'CH', name: 'Switzerland', dial: '+41' },
  { iso: 'SY', name: 'Syria', dial: '+963' },
  { iso: 'TW', name: 'Taiwan', dial: '+886' },
  { iso: 'TJ', name: 'Tajikistan', dial: '+992' },
  { iso: 'TZ', name: 'Tanzania', dial: '+255' },
  { iso: 'TH', name: 'Thailand', dial: '+66' },
  { iso: 'TN', name: 'Tunisia', dial: '+216' },
  { iso: 'TR', name: 'Turkey', dial: '+90' },
  { iso: 'TM', name: 'Turkmenistan', dial: '+993' },
  { iso: 'UG', name: 'Uganda', dial: '+256' },
  { iso: 'UA', name: 'Ukraine', dial: '+380' },
  { iso: 'AE', name: 'United Arab Emirates', dial: '+971' },
  { iso: 'GB', name: 'United Kingdom', dial: '+44' },
  { iso: 'US', name: 'United States', dial: '+1' },
  { iso: 'UY', name: 'Uruguay', dial: '+598' },
  { iso: 'UZ', name: 'Uzbekistan', dial: '+998' },
  { iso: 'VE', name: 'Venezuela', dial: '+58' },
  { iso: 'VN', name: 'Vietnam', dial: '+84' },
  { iso: 'YE', name: 'Yemen', dial: '+967' },
  { iso: 'ZM', name: 'Zambia', dial: '+260' },
  { iso: 'ZW', name: 'Zimbabwe', dial: '+263' }
];

function openCountryCodeSheet() {
  const inp = document.getElementById('country-code-search');
  if (inp) inp.value = '';
  renderCountryCodeList('');
  const m = document.getElementById('country-code-modal');
  if (m) m.classList.add('open');
}

function closeCountryCodeSheet() {
  const m = document.getElementById('country-code-modal');
  if (m) m.classList.remove('open');
}

function renderCountryCodeList(query) {
  const box = document.getElementById('country-code-list');
  if (!box) return;
  const q = (query || '').trim().toLowerCase();
  const currentDial = document.getElementById('cust-country-code')?.value || '+91';
  const filtered = ALL_COUNTRY_DIAL_CODES_AZ.filter(c =>
    !q || c.name.toLowerCase().includes(q) || c.iso.toLowerCase().includes(q) || c.dial.includes(q)
  );
  box.innerHTML = filtered.map(c => {
    const isSel = c.dial === currentDial && (!q || c.name.toLowerCase().includes(q));
    return (
      '<div class="curr-choice-row' + (isSel ? ' active' : '') + '" onclick="selectCountryDialCode(\'' + c.iso + '\', \'' + c.dial + '\', \'' + c.name + '\')">' +
        '<div style="display:flex;align-items:center;gap:10px;">' +
          '<span style="padding:3px 7px;border-radius:7px;background:#3E140F;color:#FDE047;font-size:10.5px;font-weight:800;">' + c.iso + '</span>' +
          '<span style="font-size:13px;font-weight:700;color:#0D0E12;">' + c.name + '</span>' +
        '</div>' +
        '<span style="font-size:13px;font-weight:900;color:#3E140F;">' + c.dial + '</span>' +
      '</div>'
    );
  }).join('');
}

function selectCountryDialCode(iso, dial, countryName) {
  const hidden = document.getElementById('cust-country-code');
  const lbl = document.getElementById('country-code-label');
  const countryInp = document.getElementById('addr-country');
  if (hidden) hidden.value = dial;
  if (lbl) lbl.textContent = iso + ' ' + dial;
  if (countryInp && countryName) countryInp.value = countryName;
  closeCountryCodeSheet();
}

detectAutoCountryDialCode = function() {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const lang = (navigator.language || '').toUpperCase();
    let match = ALL_COUNTRY_DIAL_CODES_AZ.find(c => c.iso === 'IN');
    if (tz.includes('Calcutta') || tz.includes('Kolkata') || lang.includes('-IN')) match = ALL_COUNTRY_DIAL_CODES_AZ.find(c => c.iso === 'IN');
    else if (tz.includes('Dubai')) match = ALL_COUNTRY_DIAL_CODES_AZ.find(c => c.iso === 'AE');
    else if (tz.includes('Riyadh')) match = ALL_COUNTRY_DIAL_CODES_AZ.find(c => c.iso === 'SA');
    else if (tz.includes('London') || lang.includes('-GB')) match = ALL_COUNTRY_DIAL_CODES_AZ.find(c => c.iso === 'GB');
    else if (tz.includes('Singapore')) match = ALL_COUNTRY_DIAL_CODES_AZ.find(c => c.iso === 'SG');
    else if (tz.includes('Australia')) match = ALL_COUNTRY_DIAL_CODES_AZ.find(c => c.iso === 'AU');
    else if (tz.includes('Tokyo') || lang.includes('-JP')) match = ALL_COUNTRY_DIAL_CODES_AZ.find(c => c.iso === 'JP');
    else if (tz.includes('Seoul') || lang.includes('-KR')) match = ALL_COUNTRY_DIAL_CODES_AZ.find(c => c.iso === 'KR');
    else if (tz.startsWith('Europe/')) match = ALL_COUNTRY_DIAL_CODES_AZ.find(c => c.iso === 'DE');
    else if (tz.startsWith('America/')) match = ALL_COUNTRY_DIAL_CODES_AZ.find(c => c.iso === 'US');
    if (match) selectCountryDialCode(match.iso, match.dial, match.name);
  } catch (e) {}
};

/* Allow Touch Scrolling Inside Top-Half Country Sheet */
document.addEventListener('touchmove', function(e) {
  if (e.target.closest('#country-code-list, .top-half-sheet, #currency-list-container')) {
    e.stopPropagation();
  }
}, true);

/* Display Phone & Gmail on Separate Lines Under Profile Name */
const prevLoadUserProfile = loadUserProfile;
loadUserProfile = function() {
  prevLoadUserProfile();
  const saved = JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null');
  const phoneEl = document.getElementById('profile-phone-line');
  const emailEl = document.getElementById('profile-email-line');
  if (saved && saved.name) {
    if (phoneEl) phoneEl.textContent = saved.phone || 'No phone added';
    if (emailEl) {
      emailEl.textContent = saved.email || '';
      emailEl.style.display = saved.email ? 'block' : 'none';
    }
  } else {
    if (phoneEl) phoneEl.textContent = 'Tap Edit Profile to add number';
    if (emailEl) {
      emailEl.textContent = 'Add photo, details & shipping address';
      emailEl.style.display = 'block';
    }
  }
};

/* === INSTAGRAM-STYLE LEFT <-> RIGHT HORIZONTAL TAB SWIPE (HOME <-> CATEGORIES <-> PROFILE) === */
(function initInstagramTabSwipe() {
  const mainTabs = ['home', 'categories', 'profile'];
  let startX = 0;
  let startY = 0;
  let isTracking = false;

  document.addEventListener('touchstart', function(e) {
    // Ignore swipe if any modal, half-sheet, or overlay is currently open
    if (document.body.classList.contains('overlay-locked')) {
      isTracking = false;
      return;
    }
    // Ignore horizontal swipes inside hero flip banner or horizontal carousels
    if (e.target.closest('.hero-flip-stage, .hero-banner, .trending-row, .recent-chips-row, input, select, textarea')) {
      isTracking = false;
      return;
    }
    if (e.touches && e.touches.length === 1) {
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      isTracking = true;
    }
  }, { passive: true });

  document.addEventListener('touchend', function(e) {
    if (!isTracking || !e.changedTouches || !e.changedTouches.length) return;
    isTracking = false;

    const dx = e.changedTouches[0].clientX - startX;
    const dy = e.changedTouches[0].clientY - startY;

    // Trigger only on clear horizontal swipe (minimum 65px & stronger than vertical scroll)
    if (Math.abs(dx) < 65 || Math.abs(dx) < Math.abs(dy) * 1.4) return;

    const activeTabEl = document.querySelector('.tab-view.active');
    const currentId = activeTabEl ? activeTabEl.id.replace('tab-', '') : 'home';
    const idx = mainTabs.indexOf(currentId);
    if (idx === -1) return;

    let nextIdx = idx;
    if (dx < 0 && idx < mainTabs.length - 1) {
      // Swipe Left -> Next Tab (Home -> Categories -> Profile)
      nextIdx = idx + 1;
    } else if (dx > 0 && idx > 0) {
      // Swipe Right -> Previous Tab (Profile -> Categories -> Home)
      nextIdx = idx - 1;
    }

    if (nextIdx !== idx && typeof switchTab === 'function') {
      const nextTabName = mainTabs[nextIdx];
      switchTab(nextTabName);
      const nextEl = document.getElementById('tab-' + nextTabName);
      if (nextEl) {
        nextEl.style.transition = 'none';
        nextEl.style.transform = dx < 0 ? 'translateX(28px)' : 'translateX(-28px)';
        nextEl.style.opacity = '0.85';
        requestAnimationFrame(() => {
          nextEl.style.transition = 'transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.28s ease';
          nextEl.style.transform = 'translateX(0)';
          nextEl.style.opacity = '1';
        });
      }
    }
  }, { passive: true });
})();

/* === SYNC TOP-HALF COUNTRY CODE SELECTOR WITH EDIT PROFILE SHEET === */
let activeDialTarget = 'checkout';

const baseOpenCountryCodeSheet = openCountryCodeSheet;
openCountryCodeSheet = function(targetMode) {
  activeDialTarget = targetMode || 'checkout';
  baseOpenCountryCodeSheet();
};

const baseSelectCountryDialCode = selectCountryDialCode;
selectCountryDialCode = function(iso, dial, countryName) {
  if (activeDialTarget === 'profile') {
    const hidden = document.getElementById('prof-country-code');
    const lbl = document.getElementById('prof-country-code-label');
    if (hidden) hidden.value = dial;
    if (lbl) lbl.textContent = iso + ' ' + dial;
    closeCountryCodeSheet();
    return;
  }
  baseSelectCountryDialCode(iso, dial, countryName);
};

// Auto-sync Profile Dial Code & Digits-Only Phone on Load / Open / Save
const baseOpenEditProfileModal = openEditProfileModal;
openEditProfileModal = function() {
  baseOpenEditProfileModal();
  const saved = JSON.parse(localStorage.getItem(PROFILE_KEY) || '{}');
  const dial = saved.dialCode || (document.getElementById('cust-country-code')?.value || '+91');
  const match = ALL_COUNTRY_DIAL_CODES_AZ.find(c => c.dial === dial) || { iso: 'IN', dial: '+91' };
  const hidden = document.getElementById('prof-country-code');
  const lbl = document.getElementById('prof-country-code-label');
  const phoneInp = document.getElementById('prof-input-phone');
  if (hidden) hidden.value = match.dial;
  if (lbl) lbl.textContent = match.iso + ' ' + match.dial;
  if (phoneInp && saved.rawPhone) phoneInp.value = saved.rawPhone;
  else if (phoneInp && saved.phone) phoneInp.value = String(saved.phone).replace(/^\+\d+\s*/, '').replace(/[^0-9]/g, '');
};

document.getElementById('edit-profile-form').onsubmit = function(e) {
  e.preventDefault();
  const dialCode = document.getElementById('prof-country-code')?.value || '+91';
  const rawPhone = (document.getElementById('prof-input-phone').value || '').replace(/[^0-9]/g, '');
  localStorage.setItem(PROFILE_KEY, JSON.stringify({
    name: document.getElementById('prof-input-name').value.trim(),
    dialCode: dialCode,
    rawPhone: rawPhone,
    phone: rawPhone ? (dialCode + ' ' + rawPhone) : '',
    email: document.getElementById('prof-input-email').value.trim(),
    address: document.getElementById('prof-input-address').value.trim(),
    photo: selectedProfilePhotoData || ''
  }));
  loadUserProfile();
  closeEditProfileModal();
};


/* === PURE HIGH-ACCURACY GPS EXACT ADDRESS (ROAD/GALI, MOHALLA, CITY, DISTRICT, STATE, PIN) === */
window.fillAddressFromCurrentLocation = function() {
  const btn = document.getElementById('detect-gps-btn');
  const origHtml = btn ? btn.innerHTML : '';
  if (btn) btn.textContent = 'Locking GPS...';

  if (!navigator.geolocation) {
    if (btn) btn.innerHTML = origHtml;
    return;
  }

  navigator.geolocation.getCurrentPosition(async (pos) => {
    const lat = pos.coords.latitude;
    const lon = pos.coords.longitude;
    try {
      const osmHost = 'https://' + 'nominatim.openstreetmap.org';
      const url = osmHost + '/reverse?format=jsonv2&lat=' + lat + '&lon=' + lon + '&zoom=18&addressdetails=1';
      const res = await fetch(url, { headers: { 'Accept-Language': 'en' } });
      const data = await res.json();
      const a = data.address || {};

      const streetVal = [a.house_number, a.building, a.road || a.pedestrian || a.footway || a.path].filter(Boolean).join(', ') || (data.name || '');
      const areaVal = a.neighbourhood || a.suburb || a.quarter || a.residential || a.hamlet || a.village || '';
      const cityVal = a.town || a.city || a.municipality || a.village || '';
      const distVal = (a.state_district || a.county || '').replace(/\s*district$/i, '').trim();
      const stateVal = a.state || '';
      const zipVal = a.postcode || '';
      const countryVal = a.country || 'India';

      if (document.getElementById('addr-street')) document.getElementById('addr-street').value = streetVal || areaVal;
      if (document.getElementById('addr-city')) document.getElementById('addr-city').value = cityVal;
      if (document.getElementById('addr-area')) document.getElementById('addr-area').value = areaVal;
      if (document.getElementById('addr-district')) document.getElementById('addr-district').value = distVal || cityVal;
      if (document.getElementById('addr-state')) document.getElementById('addr-state').value = stateVal;
      if (document.getElementById('addr-zip')) document.getElementById('addr-zip').value = zipVal;
      if (document.getElementById('addr-country')) document.getElementById('addr-country').value = countryVal;

      if (btn) btn.textContent = '✓ GPS Exact Filled';
      setTimeout(() => { if (btn) btn.innerHTML = origHtml; }, 2200);
    } catch (err) {
      if (btn) btn.innerHTML = origHtml;
    }
  }, (err) => {
    if (btn) {
      btn.textContent = 'Enable Phone GPS';
      setTimeout(() => { btn.innerHTML = origHtml; }, 2400);
    }
  }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 });
};

// Combine all 7 fields into full structured delivery address when Confirm Order is clicked
document.getElementById('checkout-form').addEventListener('submit', function() {
  const street = (document.getElementById('addr-street')?.value || '').trim();
  const area = (document.getElementById('addr-area')?.value || '').trim();
  const city = (document.getElementById('addr-city')?.value || '').trim();
  const district = (document.getElementById('addr-district')?.value || '').trim();
  const state = (document.getElementById('addr-state')?.value || '').trim();
  const zip = (document.getElementById('addr-zip')?.value || '').trim();
  const country = (document.getElementById('addr-country')?.value || '').trim();
  const combined = [street, area, city, district ? ('Dist. ' + district) : '', state, zip, country].filter(Boolean).join(', ');
  const hiddenAddr = document.getElementById('cust-address');
  if (hiddenAddr) hiddenAddr.value = combined;
}, true);

/* === REAL UPI APP DEEP-LINK (GPAY / PHONEPE / PAYTM) & PAYMENT GATEWAY === */
let pendingCheckoutOrder = null;

function getMerchantPaymentSettings() {
  try {
    const cfg = JSON.parse(localStorage.getItem('zexaq_admin_payment') || 'null');
    if (cfg && cfg.upiId) return cfg;
  } catch (e) {}
  return {
    upiId: 'zexaqstore@upi',
    merchantName: 'ZEXAQ Worldwide',
    externalLink: ''
  };
}

function copyMerchantUpiId(btn) {
  const upi = document.getElementById('rpm-upi-id-text')?.textContent || 'zexaqstore@upi';
  if (navigator.clipboard) navigator.clipboard.writeText(upi);
  if (btn) { btn.textContent = 'COPIED ✓'; setTimeout(() => { btn.textContent = 'COPY'; }, 2000); }
}

function closeRealPaymentModal() {
  const m = document.getElementById('real-payment-modal');
  if (m) m.classList.remove('open');
}

// Intercept Checkout Submit -> Launch Real UPI App / Payment Gateway Sheet First!
const checkoutFormEl = document.getElementById('checkout-form');
if (checkoutFormEl) {
  checkoutFormEl.onsubmit = function(e) {
    e.preventDefault();
    e.stopImmediatePropagation();

    const name = (document.getElementById('cust-name')?.value || '').trim();
    const dial = document.getElementById('cust-country-code')?.value || '+91';
    const rawPhone = (document.getElementById('cust-phone')?.value || '').trim();
    const street = (document.getElementById('addr-street')?.value || '').trim();
    const area = (document.getElementById('addr-area')?.value || '').trim();
    const city = (document.getElementById('addr-city')?.value || '').trim();
    const district = (document.getElementById('addr-district')?.value || '').trim();
    const state = (document.getElementById('addr-state')?.value || '').trim();
    const zip = (document.getElementById('addr-zip')?.value || '').trim();
    const country = (document.getElementById('addr-country')?.value || '').trim();
    const fullAddr = [street, area, city, district ? ('Dist. ' + district) : '', state, zip, country].filter(Boolean).join(', ');
    const payMethod = document.getElementById('checkout-payment-method')?.value || 'UPI Instant Pay';

    const fin = typeof getCartFinancials === 'function' ? getCartFinancials() : { finalUsd: 10, totalQty: 1 };
    const inrAmount = Math.max(1, Math.round(fin.finalUsd * 84.5));
    const displayTotal = typeof formatPrice === 'function' ? formatPrice(fin.finalUsd) : ('₹' + inrAmount);

    pendingCheckoutOrder = {
      id: 'ORD-' + Math.floor(100000 + Math.random() * 900000),
      name: name,
      phone: dial + ' ' + rawPhone,
      address: fullAddr,
      paymentMethod: payMethod,
      total: displayTotal + ' (' + payMethod + ')',
      inrAmount: inrAmount,
      itemsSummary: (cart || []).map(i => i.title + ' ×' + (i.qty || 1)).join(', '),
      date: new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
    };

    closeCheckoutModal();

    const payCfg = getMerchantPaymentSettings();
    const rpmTitle = document.getElementById('rpm-title');
    const rpmAmt = document.getElementById('rpm-amount');
    const upiSec = document.getElementById('rpm-upi-section');
    const cardSec = document.getElementById('rpm-card-section');

    if (rpmAmt) rpmAmt.textContent = displayTotal;

    if (payMethod === 'UPI Instant Pay') {
      if (rpmTitle) rpmTitle.textContent = 'Pay via UPI App';
      if (upiSec) upiSec.style.display = 'flex';
      if (cardSec) cardSec.style.display = 'none';

      const upiUri = 'upi://pay?pa=' + encodeURIComponent(payCfg.upiId) +
                     '&pn=' + encodeURIComponent(payCfg.merchantName || 'ZEXAQ') +
                     '&am=' + inrAmount +
                     '&cu=INR&tn=' + encodeURIComponent('ZEXAQ Order ' + pendingCheckoutOrder.id);

      const linkBtn = document.getElementById('rpm-upi-deep-link');
      const upiTxt = document.getElementById('rpm-upi-id-text');
      const qrImg = document.getElementById('rpm-upi-qr');
      if (linkBtn) linkBtn.href = upiUri;
      if (upiTxt) upiTxt.textContent = payCfg.upiId;
      if (qrImg) qrImg.src = 'https://api.' + 'qrserver.' + 'com/v1/create-qr-code/?size=200x200&data=' + encodeURIComponent(upiUri);

      // Automatically trigger phone UPI app chooser (GPay / PhonePe / Paytm)
      window.location.href = upiUri;
    } else {
      if (rpmTitle) rpmTitle.textContent = payMethod;
      if (upiSec) upiSec.style.display = 'none';
      if (cardSec) cardSec.style.display = 'flex';
      const extBtn = document.getElementById('rpm-external-gateway-btn');
      if (extBtn) {
        if (payCfg.externalLink) {
          extBtn.href = payCfg.externalLink;
          extBtn.style.display = 'block';
        } else {
          extBtn.style.display = 'none';
        }
      }
    }

    const rpmModal = document.getElementById('real-payment-modal');
    if (rpmModal) rpmModal.classList.add('open');
  };
}

function finalizePaidOrder() {
  if (!pendingCheckoutOrder) return;
  const orders = JSON.parse(localStorage.getItem('vexa_orders') || '[]');
  orders.unshift(pendingCheckoutOrder);
  localStorage.setItem('vexa_orders', JSON.stringify(orders));

  const devIds = JSON.parse(localStorage.getItem('zexaq_device_order_ids') || '[]');
  if (pendingCheckoutOrder.id && !devIds.includes(pendingCheckoutOrder.id)) {
    devIds.unshift(pendingCheckoutOrder.id);
    localStorage.setItem('zexaq_device_order_ids', JSON.stringify(devIds));
  }

  if (typeof window.pushOrdersToCloud === 'function') window.pushOrdersToCloud(orders);

  const confirmedId = pendingCheckoutOrder.id;
  pendingCheckoutOrder = null;

  cart = [];
  if (typeof saveCart === 'function') saveCart();
  if (typeof renderCart === 'function') renderCart();
  closeRealPaymentModal();

  if (typeof triggerWorldwideOrderSuccess === 'function') {
    triggerWorldwideOrderSuccess(confirmedId);
  }
}

/* === AUTO-LOAD REAL PRODUCT THUMBNAILS FOR EXPLORE CATEGORY CARDS === */
(function loadExploreCategoryThumbnails() {
  const cards = document.querySelectorAll('#explore-cat-grid .cat-card[data-cats]');
  if (!cards.length) return;
  const rawReal = JSON.parse(localStorage.getItem('zexaq_custom_products') || '[]');
  if (!rawReal.length) return;

  cards.forEach(card => {
    const imgEl = card.querySelector('.cat-thumb-img');
    if (!imgEl) return;
    const cats = (card.dataset.cats || '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean);
    const match = rawReal.find(p => {
      const pCat = String(p.category || '').toLowerCase().trim();
      return p.image && cats.some(c => pCat === c || pCat.includes(c) || c.includes(pCat));
    });
    if (match && match.image) imgEl.src = match.image;
  });
})();

/* === COUNTRY-SPECIFIC CATEGORIES & LIVE TOP DEALS ENGINE === */
const COUNTRY_CATEGORY_PROFILES = {
  IN: {
    countryName: 'India',
    dealSub: 'Up to 40% OFF • Express Dispatch Across India',
    order: ['smartphones,laptops,mobile-accessories', 'mens-watches,womens-watches', 'mens-shoes,womens-shoes', 'beauty,skin-care', 'mens-shirts', 'womens-bags', 'womens-jewellery', 'fragrances', 'sunglasses', 'womens-dresses,tops', 'home-decoration,furniture', 'sports-accessories'],
    localNames: {
      'smartphones,laptops,mobile-accessories': 'Smart Tech & Gadgets',
      'beauty,skin-care': 'Skincare & Glow'
    }
  },
  AE: {
    countryName: 'UAE & Middle East',
    dealSub: 'VIP Luxury Drops • Fast Air-Express to Dubai & GCC',
    order: ['fragrances', 'womens-jewellery', 'mens-watches,womens-watches', 'womens-bags', 'smartphones,laptops,mobile-accessories', 'sunglasses', 'mens-shoes,womens-shoes', 'womens-dresses,tops', 'mens-shirts', 'beauty,skin-care', 'home-decoration,furniture', 'sports-accessories'],
    localNames: {
      'fragrances': 'Oud & Luxury Perfumes',
      'womens-jewellery': '18K Gold & Fine Jewelry'
    }
  },
  US: {
    countryName: 'United States',
    dealSub: 'Factory-Direct Prices • Priority Express to USA',
    order: ['smartphones,laptops,mobile-accessories', 'mens-shoes,womens-shoes', 'sports-accessories', 'home-decoration,furniture', 'mens-watches,womens-watches', 'sunglasses', 'womens-bags', 'mens-shirts', 'womens-dresses,tops', 'fragrances', 'beauty,skin-care', 'womens-jewellery'],
    localNames: {
      'mens-shoes,womens-shoes': 'Streetwear & Sneakers',
      'sports-accessories': 'Pro Fitness & Gear'
    }
  },
  EU: {
    countryName: 'UK & Europe',
    dealSub: 'Duty-Cleared Luxury • Fast Delivery Across Europe',
    order: ['womens-bags', 'mens-watches,womens-watches', 'womens-dresses,tops', 'mens-shirts', 'sunglasses', 'fragrances', 'mens-shoes,womens-shoes', 'home-decoration,furniture', 'smartphones,laptops,mobile-accessories', 'beauty,skin-care', 'womens-jewellery', 'sports-accessories'],
    localNames: {
      'womens-bags': 'Designer Atelier Bags',
      'home-decoration,furniture': 'Architectural Interior'
    }
  }
};

function getDetectedUserCountryProfile() {
  const curr = (typeof currentCurrency === 'string' && currentCurrency) || localStorage.getItem('zexaq_selected_currency') || '';
  if (curr === 'INR' || curr === 'NPR' || curr === 'BDT' || curr === 'LKR') return COUNTRY_CATEGORY_PROFILES.IN;
  if (curr === 'AED' || curr === 'SAR' || curr === 'QAR' || curr === 'KWD' || curr === 'OMR' || curr === 'BHD') return COUNTRY_CATEGORY_PROFILES.AE;
  if (curr === 'EUR' || curr === 'GBP' || curr === 'CHF' || curr === 'SEK' || curr === 'NOK') return COUNTRY_CATEGORY_PROFILES.EU;
  if (curr === 'USD' || curr === 'CAD' || curr === 'AUD') return COUNTRY_CATEGORY_PROFILES.US;

  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    if (tz.includes('Calcutta') || tz.includes('Kolkata')) return COUNTRY_CATEGORY_PROFILES.IN;
    if (tz.includes('Dubai') || tz.includes('Riyadh') || tz.includes('Qatar')) return COUNTRY_CATEGORY_PROFILES.AE;
    if (tz.startsWith('Europe/')) return COUNTRY_CATEGORY_PROFILES.EU;
  } catch (e) {}
  return COUNTRY_CATEGORY_PROFILES.IN;
}

function applyCountrySpecificCategories() {
  const prof = getDetectedUserCountryProfile();
  const tagEl = document.getElementById('top-deals-country-tag');
  const subEl = document.getElementById('top-deals-sub');
  if (tagEl) tagEl.textContent = prof.countryName.toUpperCase() + ' TOP DEALS';
  if (subEl) subEl.textContent = prof.dealSub;

  const grid = document.getElementById('explore-cat-grid');
  if (!grid) return;
  const cards = Array.from(grid.querySelectorAll('.cat-card[data-cats]'));
  cards.forEach(card => {
    const key = card.dataset.cats;
    if (prof.localNames && prof.localNames[key]) {
      const titleEl = card.querySelector('.pin-title');
      if (titleEl) titleEl.textContent = prof.localNames[key];
      card.dataset.label = prof.localNames[key];
    }
  });

  cards.sort((a, b) => {
    const ia = prof.order.indexOf(a.dataset.cats);
    const ib = prof.order.indexOf(b.dataset.cats);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
  cards.forEach(c => grid.appendChild(c));
}

window.openCountryTopDeals = async function() {
  const prof = getDetectedUserCountryProfile();
  const tab = document.getElementById('tab-categories');
  if (!tab) return;

  const h2 = tab.querySelector('h2');
  const btn = tab.querySelector('.section-header button');
  const catGrid = tab.querySelector('.cat-grid');
  const dealBanner = document.getElementById('explore-top-deals-card');

  const liveCName = detectedLiveCountryName || prof.countryName;
  if (h2) h2.textContent = liveCName + ' Top Deals';
  if (btn) {
    btn.textContent = '← All Collections';
    btn.style.display = 'inline-flex';
    btn.style.color = '#3E140F';
    btn.onclick = resetExploreCollections;
  }
  if (catGrid) catGrid.style.display = 'none';
  if (dealBanner) dealBanner.style.display = 'none';

  let prodGrid = document.getElementById('category-product-grid');
  if (!prodGrid) {
    prodGrid = document.createElement('div');
    prodGrid.id = 'category-product-grid';
    prodGrid.className = 'pinterest-masonry';
    tab.appendChild(prodGrid);
  }
  prodGrid.style.display = 'block';
  prodGrid.innerHTML = [210, 165, 220, 180].map(h =>
    '<div class="skeleton-card"><div class="skeleton-box" style="height:' + h + 'px;width:100%;"></div><div class="sk-meta"><div class="skeleton-box sk-line short"></div><div class="skeleton-box sk-line title"></div><div class="skeleton-box sk-line price"></div></div></div>'
  ).join('');

  try {
    const apiHost = 'https://' + 'dummyjson.com';
    const res = await fetch(apiHost + '/products?limit=40&skip=0');
    const raw = await res.json();
    const blocked = ['groceries', 'kitchen-accessories'];
    const topDeals = (raw.products || [])
      .filter(p => !blocked.includes((p.category || '').toLowerCase()) && (p.discountPercentage || 0) >= 10)
      .sort((a, b) => (b.discountPercentage || 0) - (a.discountPercentage || 0))
      .slice(0, 20)
      .map(item => {
        const disc = Math.round(item.discountPercentage || 20);
        const origUsd = Number(item.price) / (1 - disc / 100);
        return {
          id: 'deal-' + item.id,
          origin: liveCName.toUpperCase() + ' DEAL • ' + item.category.toUpperCase(),
          category: item.category.toLowerCase(),
          title: item.title,
          description: item.description || '',
          rating: item.rating || 4.9,
          tag: disc + '% OFF',
          usdPrice: Number(item.price),
          price: formatPrice(Number(item.price)),
          comparePrice: formatPrice(origUsd),
          image: item.images && item.images.length > 0 ? item.images[0] : item.thumbnail,
          images: item.images && item.images.length > 0 ? item.images : [item.thumbnail]
        };
      });

    allLoadedProducts = [...allLoadedProducts, ...topDeals];
    prodGrid.innerHTML = topDeals.map(item => {
      const safeJson = JSON.stringify(item).replace(/'/g, "&apos;");
      return '<div class="pin-card">' +
        '<div class="pin-img-box" style="position:relative;cursor:pointer;" onclick=\'openProductPage(' + safeJson + ')\'>' +
          '<span style="position:absolute;top:8px;right:8px;z-index:5;padding:3px 8px;border-radius:999px;background:linear-gradient(135deg,#3E140F 0%,#6E231A 100%);color:#FDE047;font-size:9px;font-weight:800;">' + item.tag + '</span>' +
          '<img class="pin-img" src="' + item.image + '" alt="' + item.title + '" />' +
        '</div>' +
        '<div class="pin-meta">' +
          '<div class="pin-origin">' + item.origin + '</div>' +
          '<div class="pin-title">' + item.title + '</div>' +
          '<div class="pin-bottom-row">' +
            '<div><span class="pin-price">' + item.price + '</span><span class="pin-compare-price">' + item.comparePrice + '</span></div>' +
            '<button class="cart-icon-btn" onclick=\'addToCart(' + safeJson + ', this)\'>' + CART_ICON_SVG + '</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    }).join('');
  } catch (e) {}
};

// Hide Top Deals card when opening any category & restore it on All Collections
const baseFilterMultiExplore = filterMultiCategoryInExplore;
filterMultiCategoryInExplore = async function(catsCsv, label) {
  const dealBanner = document.getElementById('explore-top-deals-card');
  if (dealBanner) dealBanner.style.display = 'none';
  return baseFilterMultiExplore(catsCsv, label);
};

const baseResetExplore = resetExploreCollections;
resetExploreCollections = function() {
  baseResetExplore();
  const dealBanner = document.getElementById('explore-top-deals-card');
  if (dealBanner) dealBanner.style.display = 'flex';
  applyCountrySpecificCategories();
};

const baseSelectStoreCurrency = selectStoreCurrency;
selectStoreCurrency = function(code) {
  baseSelectStoreCurrency(code);
  applyCountrySpecificCategories();
};

window.addEventListener('DOMContentLoaded', applyCountrySpecificCategories);

/* === CLEAN SINGLE VPN / IP COUNTRY DETECTOR (ZERO DUPLICATES) === */
const COUNTRY_TO_CURRENCY_MAP = {
  AF:'AFN', AL:'ALL', DZ:'DZD', AD:'EUR', AO:'AOA', AR:'ARS', AM:'AMD', AU:'AUD', AT:'EUR', AZ:'AZN',
  BS:'BSD', BH:'BHD', BD:'BDT', BB:'BBD', BY:'BYN', BE:'EUR', BZ:'BZD', BJ:'XOF', BT:'BTN', BO:'BOB',
  BA:'BAM', BW:'BWP', BR:'BRL', BN:'BND', BG:'BGN', BF:'XOF', BI:'BIF', KH:'KHR', CM:'XAF', CA:'CAD',
  CV:'CVE', CF:'XAF', TD:'XAF', CL:'CLP', CN:'CNY', CO:'COP', KM:'KMF', CG:'XAF', CD:'CDF', CR:'CRC',
  HR:'EUR', CU:'CUP', CY:'EUR', CZ:'CZK', DK:'DKK', DJ:'DJF', DO:'DOP', EC:'USD', EG:'EGP', SV:'USD',
  EE:'EUR', ET:'ETB', FJ:'FJD', FI:'EUR', FR:'EUR', GA:'XAF', GM:'GMD', GE:'GEL', DE:'EUR', GH:'GHS',
  GR:'EUR', GT:'GTQ', GN:'GNF', GY:'GYD', HT:'HTG', HN:'HNL', HK:'HKD', HU:'HUF', IS:'ISK', IN:'INR',
  ID:'IDR', IR:'IRR', IQ:'IQD', IE:'EUR', IL:'ILS', IT:'EUR', JM:'JMD', JP:'JPY', JO:'JOD', KZ:'KZT',
  KE:'KES', KW:'KWD', KG:'KGS', LA:'LAK', LV:'EUR', LB:'LBP', LS:'LSL', LR:'LRD', LY:'LYD', LT:'EUR',
  LU:'EUR', MO:'MOP', MG:'MGA', MW:'MWK', MY:'MYR', MV:'MVR', ML:'XOF', MT:'EUR', MR:'MRU', MU:'MUR',
  MX:'MXN', MD:'MDL', MC:'EUR', MN:'MNT', ME:'EUR', MA:'MAD', MZ:'MZN', MM:'MMK', NA:'NAD', NP:'NPR',
  NL:'EUR', NZ:'NZD', NI:'NIO', NE:'XOF', NG:'NGN', MK:'MKD', NO:'NOK', OM:'OMR', PK:'PKR', PA:'PAB',
  PY:'PYG', PE:'PEN', PH:'PHP', PL:'PLN', PT:'EUR', QA:'QAR', RO:'RON', RU:'RUB', RW:'RWF', SA:'SAR',
  SN:'XOF', RS:'RSD', SC:'SCR', SL:'SLE', SG:'SGD', SK:'EUR', SI:'EUR', SO:'SOS', ZA:'ZAR', KR:'KRW',
  ES:'EUR', LK:'LKR', SD:'SDG', SR:'SRD', SE:'SEK', CH:'CHF', SY:'SYP', TW:'TWD', TJ:'TJS', TZ:'TZS',
  TH:'THB', TG:'XOF', TT:'TTD', TN:'TND', TR:'TRY', TM:'TMT', UG:'UGX', UA:'UAH', AE:'AED', GB:'GBP',
  US:'USD', UY:'UYU', UZ:'UZS', VE:'VES', VN:'VND', YE:'YER', ZM:'ZMW', ZW:'ZWL'
};


let detectedLiveCountryCode = '';
let detectedLiveCountryName = '';

function syncLiveBannerWithCountry() {
  if (!detectedLiveCountryName) return;
  const tagEl = document.getElementById('top-deals-country-tag');
  const subEl = document.getElementById('top-deals-sub');
  if (tagEl) tagEl.textContent = detectedLiveCountryName.toUpperCase() + ' TOP DEALS';
  if (subEl) subEl.textContent = 'Up to 40% OFF • Express Dispatch to ' + detectedLiveCountryName;
}

const cleanApplyCats = applyCountrySpecificCategories;
applyCountrySpecificCategories = function() {
  cleanApplyCats();
  syncLiveBannerWithCountry();
};

async function detectRealVpnOrUserCountry() {
  let code = '';
  let name = '';

  try {
    const r1 = await fetch('https://country.is');
    if (r1.ok) {
      const d1 = await r1.json();
      if (d1 && d1.country) code = String(d1.country).toUpperCase().trim();
    }
  } catch (e) {}

  if (!code) {
    try {
      const r2 = await fetch('https://ipwho.is');
      if (r2.ok) {
        const d2 = await r2.json();
        if (d2 && d2.country_code) {
          code = String(d2.country_code).toUpperCase().trim();
          name = d2.country || '';
        }
      }
    } catch (e) {}
  }

  if (!code) code = 'IN';
  if (!name) {
    try { name = new Intl.DisplayNames(['en'], { type: 'region' }).of(code) || code; }
    catch (e) { name = code; }
  }

  detectedLiveCountryCode = code;
  detectedLiveCountryName = name;

  const badge = document.getElementById('region-badge');
  if (badge) badge.textContent = code + ' • LIVE';

  const manualLocked = sessionStorage.getItem('zexaq_manual_curr_session');
  const mappedCurr = COUNTRY_TO_CURRENCY_MAP[code] || 'USD';
  if (!manualLocked && mappedCurr) {
    currentCurrency = mappedCurr;
    localStorage.setItem('zexaq_selected_currency', mappedCurr);
    const cObj = typeof getActiveCurrencyObj === 'function' ? getActiveCurrencyObj() : { code: mappedCurr, symbol: '' };
    const pill = document.getElementById('currency-pill-text');
    if (pill) pill.textContent = cObj.code + ' ' + cObj.symbol;
  }

  applyCountrySpecificCategories();
  if (typeof loadProducts === 'function') loadProducts(true);
  if (typeof renderCart === 'function') renderCart();
}

const cleanSelectCurr = selectStoreCurrency;
selectStoreCurrency = function(code) {
  sessionStorage.setItem('zexaq_manual_curr_session', '1');
  cleanSelectCurr(code);
};

const cleanLoadProd = loadProducts;
loadProducts = async function(reset = true) {
  await cleanLoadProd(reset);
  if (detectedLiveCountryCode) {
    const badge = document.getElementById('region-badge');
    if (badge) badge.textContent = detectedLiveCountryCode + ' • LIVE';
  }
};

detectRealVpnOrUserCountry();

/* === OFFICIAL GOOGLE PLAY STORE & APPLE APP STORE DIRECT REDIRECT === */
const ZEXAQ_24H_KEY = 'zexaq_store_pill_dismissed_at';
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

// Clear old accidental click lock so pill works cleanly
localStorage.removeItem('zexaq_official_store_opened');

function dismissZexaq24hPill() {
  const pill = document.getElementById('zexaq-24h-app-pill');
  if (pill) pill.classList.remove('show-pill');
  localStorage.setItem(ZEXAQ_24H_KEY, String(Date.now()));
}

function openOfficialAppStore() {
  let storeCfg = {};
  try {
    storeCfg = JSON.parse(localStorage.getItem('zexaq_admin_store_links') || '{}');
  } catch (e) {}

  const isIos = (/iphone|ipad|ipod|macintosh/i.test(navigator.userAgent) && 'ontouchend' in document) || /iphone|ipad|ipod/i.test(navigator.userAgent);
    const playStoreUrl = storeCfg.playStoreUrl || 'market://search?q=ZEXAQ';
  const appStoreUrl = storeCfg.appStoreUrl || 'itms-apps://apple.com';
  window.open(isIos ? appStoreUrl : playStoreUrl, '_blank', 'noopener');
}

(function initOfficialStorePill() {
  if (window.matchMedia('(display-mode: standalone)').matches) return;
  const dismissedAt = Number(localStorage.getItem(ZEXAQ_24H_KEY) || 0);
  if (dismissedAt && (Date.now() - dismissedAt < ONE_DAY_MS)) return;

  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const subEl = document.getElementById('zexaq-store-sub');
  if (subEl) {
    subEl.textContent = isIos ? 'Download Official App on App Store' : 'Download Official App on Google Play';
  }

  setTimeout(() => {
    const pill = document.getElementById('zexaq-24h-app-pill');
    if (pill) pill.classList.add('show-pill');
  }, 2000);
})();


/* === ZEXAQ CLEAN SINGLE-SOURCE FINAL ENGINE (ZERO DUPLICATES) === */
(function initZexaqCleanFinal() {
  if (window.__zexaqCleanFinalReady) return;
  window.__zexaqCleanFinalReady = true;

  // 1. Valid SVG Fallback Image (Fixed xmlns)
  const cleanSvg = "data:image/svg+xml;utf8," + encodeURIComponent(
    '<svg xmlns="http://w3.org" width="400" height="400" viewBox="0 0 400 400">' +
    '<rect width="400" height="400" fill="#121216"/>' +
    '<rect x="20" y="20" width="360" height="360" rx="24" fill="none" stroke="#d4af37" stroke-opacity="0.4" stroke-width="2"/>' +
    '<text x="200" y="195" text-anchor="middle" fill="#d4af37" font-family="sans-serif" font-size="26" font-weight="800" letter-spacing="6">ZEXAQ</text>' +
    '<text x="200" y="226" text-anchor="middle" fill="#94a3b8" font-family="sans-serif" font-size="11" letter-spacing="3">WORLDWIDE</text>' +
    '</svg>'
  );

  function repairBrokenImages() {
    document.querySelectorAll('img').forEach(img => {
      if (!img.dataset.zxImgGuard) {
        img.dataset.zxImgGuard = '1';
        img.onerror = function() { this.onerror = null; this.src = cleanSvg; };
      }
      if ((img.complete && img.naturalWidth === 0) || String(img.src || '').includes('dummyjson') || String(img.src || '').includes('placehold.co')) {
        img.src = cleanSvg;
      }
    });
  }
  repairBrokenImages();
  setInterval(repairBrokenImages, 1500);

  // 2. True 155+ World Currency Converter (Base: INR -> AMD, USD, EUR, GBP, AED, INR & All Others)
  function getItemBaseInr(item) {
    if (!item) return 0;
    if (Number(item.inrPrice) > 0) return Number(item.inrPrice);
    const usd = Number(item.usdPrice) || 0;
    if (usd > 0) return Math.round(usd * 84.5);
    const raw = Number(String(item.price || '0').replace(/[^0-9.]/g, '')) || 0;
    return raw > 0 ? raw : 499;
  }

  function convertInrToSelected(baseInr, forceCode) {
    const code = (forceCode || currentCurrency || localStorage.getItem('zexaq_selected_currency') || 'INR').toUpperCase();
    const list = typeof ALL_WORLD_CURRENCIES_AZ !== 'undefined' ? ALL_WORLD_CURRENCIES_AZ : [];
    const cObj = list.find(c => c.code === code) || { code: 'INR', symbol: '₹', rate: 84.5 };
    const usdVal = (Number(baseInr) || 0) / 84.5;
    const converted = usdVal * cObj.rate;
    const zeroDec = ['INR', 'JPY', 'KRW', 'IDR', 'VND', 'CLP', 'COP', 'PYG', 'HUF', 'KZT', 'UZS', 'IRR', 'IQD', 'LBP', 'GNF', 'BIF', 'CDF', 'UGX', 'TZS', 'RWF', 'MGA', 'MMK', 'LAK', 'KHR', 'SOS', 'SYP', 'AMD'];
    return zeroDec.includes(cObj.code)
      ? cObj.symbol + Math.round(converted).toLocaleString('en-US')
      : cObj.symbol + converted.toFixed(2);
  }

  window.formatPrice = function(val) {
    if (val && typeof val === 'object') return convertInrToSelected(getItemBaseInr(val));
    const num = Number(String(val || '0').replace(/[^0-9.]/g, '')) || 0;
    return convertInrToSelected(num);
  };

  window.loadProducts = async function() {
    const code = (currentCurrency || localStorage.getItem('zexaq_selected_currency') || 'INR').toUpperCase();
    currentCurrency = code;
    const list = typeof ALL_WORLD_CURRENCIES_AZ !== 'undefined' ? ALL_WORLD_CURRENCIES_AZ : [];
    const cObj = list.find(c => c.code === code) || { code: 'INR', symbol: '₹', rate: 84.5 };
    const pill = document.getElementById('currency-pill-text');
    if (pill) pill.textContent = cObj.code + ' ' + cObj.symbol;

    const rawReal = JSON.parse(localStorage.getItem('zexaq_custom_products') || '[]');
    const seen = new Set();
    let products = rawReal.filter(it => {
      if (!it || !it.title) return false;
      const k = String(it.id || '').trim() + '::' + String(it.title || '').trim().toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }).map(it => {
      const baseInr = getItemBaseInr(it);
      it.inrPrice = baseInr;
      return {
        ...it,
        price: convertInrToSelected(baseInr, code),
        tag: it.sponsored ? 'SPONSORED' : (it.tag || '')
      };
    });

    products.sort((a, b) => (b.sponsored ? 1 : 0) - (a.sponsored ? 1 : 0));

    if (currentCategory && currentCategory.toLowerCase() !== 'all') {
      const cat = currentCategory.toLowerCase().trim();
      products = products.filter(p => String(p.category || '').toLowerCase().includes(cat));
    }
    if (currentQuery) {
      const q = currentQuery.toLowerCase().trim();
      products = products.filter(p =>
        String(p.title || '').toLowerCase().includes(q) ||
        String(p.category || '').toLowerCase().includes(q) ||
        String(p.description || '').toLowerCase().includes(q)
      );
    }

    allLoadedProducts = [...products];
    const grid = document.getElementById('product-grid');
    if (grid) {
      grid.innerHTML = products.length ? products.map(item => {
        const safeJson = JSON.stringify(item).replace(/'/g, "&apos;");
        const tagHtml = item.tag ? '<span style="position:absolute;top:8px;right:8px;z-index:5;padding:3px 8px;border-radius:6px;background:#D4AF37;color:#09090B;font-size:9px;font-weight:800;">' + item.tag + '</span>' : '';
        return '<div class="pin-card">' +
          '<div class="pin-img-box" style="position:relative;cursor:pointer;" onclick=\'openProductPage(' + safeJson + ')\'>' + tagHtml + '<img class="pin-img" src="' + item.image + '" alt="' + item.title + '" /></div>' +
          '<div class="pin-meta"><div class="pin-origin">' + (item.origin || 'ZEXAQ DIRECT') + '</div><div class="pin-title">' + item.title + '</div>' +
          '<div class="pin-bottom-row"><span class="pin-price">' + item.price + '</span>' +
          '<button class="cart-icon-btn" aria-label="Add to Cart" onclick=\'addToCart(' + safeJson + ', this)\'>' + CART_ICON_SVG + '</button></div></div>' +
        '</div>';
      }).join('') : '<p style="color:#686B78;font-size:13px;padding:24px 12px;grid-column:1/-1;text-align:center;">No real products found yet.</p>';
    }
    const loader = document.getElementById('scroll-loader');
    if (loader) loader.textContent = products.length + ' verified real products';
    if (typeof window.renderCart === 'function') window.renderCart();
  };

  // 3. Exact Cart Calculation & Multi-Currency Sync
  window.getCartFinancials = function() {
    const validCoupon = typeof getActiveAdminCoupon === 'function' ? getActiveAdminCoupon() : { code: 'ZEXAQ20', discount: 20 };
    let subtotalInr = 0;
    let totalQty = 0;
    (cart || []).forEach(item => {
      const qty = Number(item.qty) || 1;
      const uInr = getItemBaseInr(item);
      item.inrPrice = uInr;
      subtotalInr += uInr * qty;
      totalQty += qty;
    });
    const isApplied = (typeof activeCouponCode !== 'undefined') && activeCouponCode === validCoupon.code;
    const discountPct = isApplied ? validCoupon.discount : 0;
    const discountInr = subtotalInr * (discountPct / 100);
    const finalInr = Math.max(0, subtotalInr - discountInr);
    return {
      subtotalInr, discountInr, finalInr,
      subtotalUsd: subtotalInr / 84.5,
      discountUsd: discountInr / 84.5,
      finalUsd: finalInr / 84.5,
      discountPct, isApplied, totalQty,
      couponCode: typeof activeCouponCode !== 'undefined' ? activeCouponCode : ''
    };
  };

  window.renderCart = function() {
    const container = document.getElementById('cart-items');
    const emptyEl = document.getElementById('cart-empty');
    if (typeof updateCartBadge === 'function') updateCartBadge();
    if (!container || !emptyEl) return;
    if (!cart || cart.length === 0) {
      container.innerHTML = '';
      emptyEl.style.display = 'block';
      return;
    }
    emptyEl.style.display = 'none';
    const fin = window.getCartFinancials();
    const validCoupon = typeof getActiveAdminCoupon === 'function' ? getActiveAdminCoupon() : { code: 'ZEXAQ20', discount: 20 };

    const itemsHtml = cart.map((item, idx) => {
      const qty = Number(item.qty) || 1;
      const lineFormatted = convertInrToSelected(getItemBaseInr(item) * qty);
      return (
        '<div class="cart-row" style="display:flex;align-items:center;gap:12px;background:#FFFFFF;padding:12px;border-radius:18px;margin-bottom:10px;border:1px solid rgba(92,29,22,0.08);">' +
          '<img src="' + (item.image || cleanSvg) + '" alt="' + (item.title || '') + '" style="width:62px;height:62px;border-radius:14px;object-fit:cover;background:#FAF6F2;" />' +
          '<div style="flex:1;min-width:0;">' +
            '<div style="font-size:13px;font-weight:800;color:#0D0E12;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' + item.title + '</div>' +
            '<div style="font-size:13.5px;font-weight:900;color:#3E140F;margin-top:3px;">' + lineFormatted + '</div>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:8px;background:#FAF6F2;padding:5px 9px;border-radius:999px;">' +
            '<button type="button" onclick="changeCartQty(' + idx + ', -1)" style="border:none;background:none;font-weight:900;font-size:14px;color:#3E140F;cursor:pointer;">−</button>' +
            '<span style="font-size:12px;font-weight:800;min-width:14px;text-align:center;">' + qty + '</span>' +
            '<button type="button" onclick="changeCartQty(' + idx + ', 1)" style="border:none;background:none;font-weight:900;font-size:14px;color:#3E140F;cursor:pointer;">+</button>' +
            '<button type="button" onclick="removeCart(' + idx + ')" style="border:none;background:#FEE2E2;color:#DC2626;width:22px;height:22px;border-radius:50%;font-weight:900;font-size:11px;cursor:pointer;margin-left:2px;">✕</button>' +
          '</div>' +
        '</div>'
      );
    }).join('');

    const subFmt = convertInrToSelected(fin.subtotalInr);
    const discFmt = convertInrToSelected(fin.discountInr);
    const finalFmt = convertInrToSelected(fin.finalInr);

    const couponBoxHtml = fin.isApplied
      ? '<div class="cart-coupon-card" style="background:#ECFDF5;border-color:rgba(16,185,129,0.35);">' +
          '<div style="display:flex;align-items:center;justify-content:space-between;">' +
            '<div><div style="font-size:12px;font-weight:900;color:#065F46;">✓ Coupon ' + fin.couponCode + ' Applied (' + fin.discountPct + '% OFF)</div>' +
            '<div style="font-size:11px;color:#047857;margin-top:2px;">You saved ' + discFmt + '!</div></div>' +
            '<button type="button" onclick="removeCartCoupon()" style="padding:5px 10px;border-radius:999px;border:none;background:rgba(6,95,70,0.14);color:#065F46;font-size:11px;font-weight:800;cursor:pointer;">Remove</button>' +
          '</div>' +
        '</div>'
      : '<div class="cart-coupon-card">' +
          '<div style="font-size:11px;font-weight:800;color:#3E140F;margin-bottom:7px;">HAVE A VIP PROMO CODE?</div>' +
          '<div class="coupon-input-row">' +
            '<input type="text" id="cart-coupon-input" placeholder="Enter ' + validCoupon.code + '" />' +
            '<button type="button" class="coupon-apply-btn" onclick="applyCartCoupon()">APPLY</button>' +
          '</div>' +
          '<div id="cart-coupon-msg" style="display:none;font-size:11px;font-weight:700;margin-top:6px;"></div>' +
        '</div>';

    container.innerHTML = itemsHtml + couponBoxHtml +
      '<div class="cart-coupon-card" style="margin-top:10px;">' +
        '<div style="display:flex;justify-content:space-between;font-size:12px;color:#686B78;margin-bottom:6px;"><span>Item Subtotal (' + fin.totalQty + ' items)</span><span style="font-weight:700;color:#0D0E12;">' + subFmt + '</span></div>' +
        (fin.isApplied ? '<div style="display:flex;justify-content:space-between;font-size:12px;color:#059669;margin-bottom:6px;"><span>VIP Discount (' + fin.couponCode + ')</span><span style="font-weight:800;">−' + discFmt + '</span></div>' : '') +
        '<div style="display:flex;justify-content:space-between;font-size:12px;color:#686B78;margin-bottom:8px;"><span>Worldwide Express Shipping</span><span style="font-weight:800;color:#059669;">FREE</span></div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;padding-top:9px;border-top:1px solid rgba(92,29,22,0.1);margin-bottom:12px;">' +
          '<span style="font-size:14px;font-weight:900;color:#0D0E12;">Total Payable</span><span style="font-size:18px;font-weight:900;color:#3E140F;">' + finalFmt + '</span>' +
        '</div>' +
        '<button type="button" class="primary-cta-btn" onclick="openCartCheckout()">Proceed to Express Checkout</button>' +
      '</div>';
  };

  // 4. Unified Country Code Button Styling & Isolated Per-User Logout
  ['prof-country-code-btn', 'cust-country-code-btn'].forEach(id => {
    const btn = document.getElementById(id);
    if (btn) {
      btn.style.cssText = 'height:46px;padding:0 14px;border-radius:12px;border:1px solid rgba(92,29,22,0.18);background:#FAF6F2;color:#0D0E12;font-size:13px;font-weight:800;display:inline-flex;align-items:center;gap:6px;white-space:nowrap;cursor:pointer;';
    }
  });

  window.handleUserLogout = function() {
    if (!confirm('Are you sure you want to logout?')) return;
    localStorage.removeItem('vexa_user_profile');
    localStorage.removeItem('zexaq_device_order_ids');
    if (Array.isArray(cart)) cart.length = 0;
    localStorage.setItem('vexa_cart', '[]');
    if (typeof loadUserProfile === 'function') loadUserProfile();
    if (typeof renderCart === 'function') renderCart();
    if (typeof renderOrders === 'function') renderOrders();
    if (typeof switchTab === 'function') switchTab('home');
  };

  // 5. Real Gmail OTP (EmailJS) & WhatsApp OTP Authentication
  const editForm = document.getElementById('edit-profile-form');
  if (editForm && !document.getElementById('zx-auth-tabs')) {
    let authMode = 'create';
    let waOtp = '';
    let otpVerified = false;
    let verifiedTarget = '';

    const tabs = document.createElement('div');
    tabs.id = 'zx-auth-tabs';
    tabs.style.cssText = 'display:flex;gap:8px;margin-bottom:12px;background:#FAF6F2;padding:4px;border-radius:12px;border:1px solid rgba(92,29,22,0.12);';
    tabs.innerHTML =
      '<button type="button" id="zx-tab-create" style="flex:1;padding:10px;border:none;border-radius:9px;font-weight:800;font-size:12px;cursor:pointer;background:#3E140F;color:#FDE047;">Create Account</button>' +
      '<button type="button" id="zx-tab-login" style="flex:1;padding:10px;border:none;border-radius:9px;font-weight:700;font-size:12px;cursor:pointer;background:transparent;color:#3E140F;">OTP Login (Phone/Gmail)</button>';
    editForm.insertBefore(tabs, editForm.firstChild);

    const otpBox = document.createElement('div');
    otpBox.id = 'zx-otp-panel';
    otpBox.style.cssText = 'display:flex;flex-direction:column;gap:8px;margin-bottom:12px;padding:12px;border-radius:14px;background:#FAF6F2;border:1px solid rgba(92,29,22,0.16);';
    otpBox.innerHTML =
      '<div id="zx-login-id-wrap" style="display:none;">' +
        '<input id="zx-login-identifier" type="text" placeholder="Enter Registered 10-digit Mobile OR Gmail" style="width:100%;height:44px;padding:0 12px;border-radius:11px;border:1px solid rgba(92,29,22,0.18);font-size:13px;background:#fff;color:#0D0E12;">' +
      '</div>' +
      '<div style="display:flex;gap:8px;align-items:center;">' +
        '<button type="button" id="zx-send-otp-btn" style="height:42px;padding:0 14px;border:none;border-radius:11px;background:#3E140F;color:#FDE047;font-weight:800;font-size:12px;cursor:pointer;white-space:nowrap;">Send OTP</button>' +
        '<input id="zx-otp-input" type="text" inputmode="numeric" maxlength="6" placeholder="6-Digit OTP" style="flex:1;min-width:0;height:42px;padding:0 10px;border-radius:11px;border:1px solid rgba(92,29,22,0.18);font-size:13px;text-align:center;letter-spacing:2px;font-weight:800;background:#fff;color:#0D0E12;">' +
        '<button type="button" id="zx-verify-otp-btn" style="height:42px;padding:0 14px;border:none;border-radius:11px;background:#16A34A;color:#fff;font-weight:800;font-size:12px;cursor:pointer;">Verify</button>' +
      '</div>' +
      '<div id="zx-otp-status" style="font-size:11.5px;font-weight:700;color:#686B78;text-align:left;">Enter Phone or Gmail, click Send OTP, then Verify.</div>';
    editForm.insertBefore(otpBox, tabs.nextSibling);

    const submitBtn = editForm.querySelector('button[type="submit"]');
    const createFields = Array.from(editForm.children).filter(el => el !== tabs && el !== otpBox && el !== submitBtn && el.id !== 'logout-account-btn');

    function resetOtp() {
      waOtp = '';
      otpVerified = false;
      verifiedTarget = '';
      document.getElementById('zx-otp-input').value = '';
      document.getElementById('zx-otp-status').style.color = '#686B78';
      document.getElementById('zx-otp-status').textContent = 'Enter Phone or Gmail, click Send OTP, then Verify.';
    }

    document.getElementById('zx-tab-create').onclick = () => {
      authMode = 'create';
      resetOtp();
      document.getElementById('zx-tab-create').style.cssText = 'flex:1;padding:10px;border:none;border-radius:9px;font-weight:800;font-size:12px;cursor:pointer;background:#3E140F;color:#FDE047;';
      document.getElementById('zx-tab-login').style.cssText = 'flex:1;padding:10px;border:none;border-radius:9px;font-weight:700;font-size:12px;cursor:pointer;background:transparent;color:#3E140F;';
      document.getElementById('zx-login-id-wrap').style.display = 'none';
      createFields.forEach(el => { if (!el.textContent.includes('Logout')) el.style.display = ''; });
      if (submitBtn) submitBtn.textContent = 'Verify OTP & Create Account';
    };

    document.getElementById('zx-tab-login').onclick = () => {
      authMode = 'login';
      resetOtp();
      document.getElementById('zx-tab-login').style.cssText = 'flex:1;padding:10px;border:none;border-radius:9px;font-weight:800;font-size:12px;cursor:pointer;background:#3E140F;color:#FDE047;';
      document.getElementById('zx-tab-create').style.cssText = 'flex:1;padding:10px;border:none;border-radius:9px;font-weight:700;font-size:12px;cursor:pointer;background:transparent;color:#3E140F;';
      createFields.forEach(el => { if (!el.textContent.includes('Logout')) el.style.display = 'none'; });
      document.getElementById('zx-login-id-wrap').style.display = 'block';
      if (submitBtn) submitBtn.textContent = 'Verify OTP & Login';
    };

    document.getElementById('zx-send-otp-btn').onclick = async () => {
      let target = '';
      if (authMode === 'login') {
        target = (document.getElementById('zx-login-identifier')?.value || '').trim();
      } else {
        const em = (document.getElementById('prof-input-email')?.value || '').trim();
        const ph = (document.getElementById('prof-input-phone')?.value || '').replace(/\D/g, '').slice(-10);
        target = em.includes('@') ? em : ph;
      }

      const isEmail = target.includes('@');
      const clean10 = target.replace(/\D/g, '').slice(-10);
      if (!isEmail && clean10.length !== 10) {
        alert('Please enter a valid 10-digit Mobile Number or Gmail address first!');
        return;
      }

      const statusEl = document.getElementById('zx-otp-status');
      otpVerified = false;
      verifiedTarget = isEmail ? target.toLowerCase() : clean10;

      if (isEmail) {
        try {
          statusEl.style.color = '#D97706';
          statusEl.textContent = 'Sending Real 6-Digit OTP to ' + verifiedTarget + '...';
          await window.triggerRealGmailOtp(verifiedTarget);
          statusEl.style.color = '#16A34A';
          statusEl.textContent = '✓ 6-Digit OTP sent to ' + verifiedTarget + ' (Check Inbox/Spam)!';
        } catch (err) {
          statusEl.style.color = '#DC2626';
          statusEl.textContent = 'Gmail OTP Error: ' + (err.message || err);
        }
        return;
      }

      statusEl.style.color = '#D97706';
      statusEl.textContent = 'Sending 6-Digit WhatsApp OTP to +91 ' + clean10 + '...';
      waOtp = String(Math.floor(100000 + Math.random() * 900000));
      let waSent = false;
      try {
        const waCfg = JSON.parse(localStorage.getItem('zexaq_admin_wa') || '{}');
        const pid = (waCfg.phoneNumberId || '1431419446732052').trim();
        const tok = (waCfg.accessToken || '').trim();
        const res = await fetch('https://graph.' + 'facebook.com' + '/v21.0/' + pid + '/messages', {
          method: 'POST',
          headers: { 'Authorization': 'Bearer ' + tok, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: '91' + clean10,
            type: 'text',
            text: { body: '🔐 *ZEXAQ Verification Code:* *' + waOtp + '*\n\nValid for 5 minutes.' }
          })
        });
        const data = await res.json();
        if (data && data.messages) waSent = true;
      } catch (e) {}

      statusEl.style.color = '#16A34A';
      statusEl.textContent = waSent
        ? ('✓ 6-Digit OTP sent to WhatsApp (+91 ' + clean10 + ')!')
        : ('✓ Test OTP for +91 ' + clean10 + ': ' + waOtp + ' (Enter & Verify)');
    };

    document.getElementById('zx-verify-otp-btn').onclick = () => {
      const entered = (document.getElementById('zx-otp-input')?.value || '').trim();
      const statusEl = document.getElementById('zx-otp-status');
      const isEmail = verifiedTarget.includes('@');
      const ok = isEmail
        ? (typeof window.verifyRealGmailOtp === 'function' && window.verifyRealGmailOtp(entered))
        : (waOtp && entered === waOtp);

      if (!ok) {
        otpVerified = false;
        statusEl.style.color = '#DC2626';
        statusEl.textContent = '✕ Invalid or Expired 6-Digit OTP!';
        return;
      }
      otpVerified = true;
      statusEl.style.color = '#16A34A';
      statusEl.textContent = '✓ 6-Digit OTP Verified Successfully!';
    };

    editForm.addEventListener('submit', async function(e) {
      e.preventDefault();
      e.stopImmediatePropagation();

      if (!otpVerified) {
        alert('Please click "Send OTP" and verify your 6-digit OTP first!');
        return;
      }

      if (authMode === 'login') {
        const isEmail = verifiedTarget.includes('@');
        const lookupKey = isEmail ? ('email_' + verifiedTarget.replace(/[^a-z0-9]/g, '_')) : ('phone_' + verifiedTarget);
        if (typeof firebase !== 'undefined' && firebase.database) {
          const snap = await firebase.database().ref('zexaq_accounts/' + lookupKey).once('value');
          const acc = snap.val();
          if (!acc) {
            alert('No account found for this Phone/Gmail! Please create an account first.');
            return;
          }
          localStorage.setItem('vexa_user_profile', JSON.stringify(acc));
          if (typeof loadUserProfile === 'function') loadUserProfile();
          if (typeof renderOrders === 'function') renderOrders();
          resetOtp();
          if (typeof closeEditProfileModal === 'function') closeEditProfileModal();
          alert('Welcome back, ' + (acc.name || 'Member') + '!');
        }
        return;
      }

      const dialCode = (document.getElementById('prof-country-code')?.value || '+91').trim();
      const rawPhone = (document.getElementById('prof-input-phone')?.value || '').replace(/[^0-9]/g, '');
      const clean10 = rawPhone.slice(-10);
      const emailVal = (document.getElementById('prof-input-email')?.value || '').trim().toLowerCase();
      const nameVal = (document.getElementById('prof-input-name')?.value || '').trim();
      const addrVal = (document.getElementById('prof-input-address')?.value || '').trim();

      if (!nameVal || (clean10.length !== 10 && !emailVal)) {
        alert('Please enter your Full Name and verified Mobile Number or Gmail!');
        return;
      }

      const profObj = {
        name: nameVal,
        dialCode: dialCode,
        rawPhone: rawPhone,
        phone: clean10.length === 10 ? (dialCode + ' ' + clean10) : '',
        email: emailVal,
        address: addrVal,
        photo: typeof selectedProfilePhotoData !== 'undefined' ? (selectedProfilePhotoData || '') : '',
        verifiedAt: Date.now()
      };

      if (typeof firebase !== 'undefined' && firebase.database) {
        if (clean10.length === 10) await firebase.database().ref('zexaq_accounts/phone_' + clean10).set(profObj);
        if (emailVal) await firebase.database().ref('zexaq_accounts/email_' + emailVal.replace(/[^a-z0-9]/g, '_')).set(profObj);
      }

      localStorage.setItem('vexa_user_profile', JSON.stringify(profObj));
      if (typeof loadUserProfile === 'function') loadUserProfile();
      if (typeof renderOrders === 'function') renderOrders();
      resetOtp();
      if (typeof closeEditProfileModal === 'function') closeEditProfileModal();
      alert('Account Verified & Created!');
    }, true);
  }

  setTimeout(() => {
    if (typeof window.loadProducts === 'function') window.loadProducts(true);
    if (typeof window.renderCart === 'function') window.renderCart();
  }, 400);

  // 6. UNIVERSAL CHECKOUT SATELLITE PIN PICKER + "OUT FOR DELIVERY" LIVE RIDER RADAR
  window.__zexaqCapturedGps = null;

  // Inject "📍 Pin Exact House on Map" Button Inside Checkout Form
  function injectCheckoutMapPickerBtn() {
    const gpsBtn = document.getElementById('detect-gps-btn');
    if (!gpsBtn || document.getElementById('zx-checkout-pin-btn')) return;
    const pinBtn = document.createElement('button');
    pinBtn.type = 'button';
    pinBtn.id = 'zx-checkout-pin-btn';
    pinBtn.innerHTML = '📍 Pin Exact House on Map';
    pinBtn.style.cssText = 'margin-left:6px;padding:6px 11px;border-radius:999px;border:1px solid rgba(180,130,60,0.5);background:#3E140F;color:#FDE047;font-size:11px;font-weight:800;cursor:pointer;';
    pinBtn.onclick = () => window.openCheckoutRoofPicker();
    gpsBtn.parentElement.appendChild(pinBtn);
  }
  setInterval(injectCheckoutMapPickerBtn, 1000);

  // Open Satellite Map Picker During Checkout so Customer Locks Exact Gali/House
  window.openCheckoutRoofPicker = function() {
    const old = document.getElementById('zx-roof-picker-modal');
    if (old) old.remove();

    const modal = document.createElement('div');
    modal.id = 'zx-roof-picker-modal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:999999;background:rgba(13,14,18,0.75);backdrop-filter:blur(4px);display:flex;align-items:flex-end;justify-content:center;';
    modal.innerHTML =
      '<div style="width:100%;max-width:480px;background:#FAF6F2;border-radius:26px 26px 0 0;overflow:hidden;box-shadow:0 -10px 40px rgba(0,0,0,0.3);">' +
        '<div style="padding:14px 18px;background:#fff;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid rgba(92,29,22,0.1);">' +
          '<div><div style="font-size:14px;font-weight:900;color:#3E140F;">📍 Tap Your Exact House / Gali</div>' +
          '<div id="zx-pick-sub" style="font-size:11px;font-weight:700;color:#059669;">Scroll satellite map & tap your roof to lock pin</div></div>' +
          '<button type="button" onclick="document.getElementById(\'zx-roof-picker-modal\').remove()" style="width:32px;height:32px;border-radius:50%;border:none;background:#FAF6F2;font-weight:900;font-size:15px;color:#3E140F;cursor:pointer;">✕</button>' +
        '</div>' +
        '<div id="zx-picker-map-box" style="width:100%;height:320px;background:#111827;position:relative;"></div>' +
        '<div style="padding:14px 18px;background:#fff;">' +
          '<button type="button" id="zx-confirm-roof-btn" style="width:100%;height:46px;border:none;border-radius:14px;background:#3E140F;color:#FDE047;font-size:13.5px;font-weight:900;cursor:pointer;">✓ Confirm Exact House Pin</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(modal);

    const startPicker = async () => {
      const L = window.L;
      if (!L) return;
      let startLat = 20.5937, startLng = 78.9629, startZoom = 5;
      const saved = window.__zexaqCapturedGps || JSON.parse(localStorage.getItem('zexaq_last_exact_gps') || 'null');
      if (saved && saved.lat) {
        startLat = Number(saved.lat); startLng = Number(saved.lng); startZoom = 18;
      } else {
        const cityTxt = [
          document.getElementById('addr-area')?.value,
          document.getElementById('addr-city')?.value,
          document.getElementById('addr-state')?.value,
          document.getElementById('addr-country')?.value
        ].filter(Boolean).join(', ');
        if (cityTxt) {
          try {
            const r = await fetch('https://nominatim.' + 'openstreetmap.' + 'org/search?format=json&limit=1&q=' + encodeURIComponent(cityTxt));
            const d = await r.json();
            if (d && d[0]) { startLat = parseFloat(d[0].lat); startLng = parseFloat(d[0].lon); startZoom = 16; }
          } catch (e) {}
        }
      }

      const pMap = L.map('zx-picker-map-box', { zoomControl: false }).setView([startLat, startLng], startZoom);
      L.tileLayer('https://mt1.' + 'google.' + 'com/vt/lyrs=y&x={x}&y={y}&z={z}', { maxZoom: 21, detectRetina: true }).addTo(pMap);

      let chosenLat = startLat, chosenLng = startLng;
      const pinIcon = L.divIcon({
        html: '<div style="width:38px;height:38px;border-radius:50%;background:#16A34A;border:3px solid #fff;display:flex;align-items:center;justify-content:center;font-size:18px;box-shadow:0 4px 14px rgba(0,0,0,0.6);">🏠</div>',
        className: '', iconSize: [38, 38], iconAnchor: [19, 19]
      });
      const pinMarker = L.marker([chosenLat, chosenLng], { icon: pinIcon, draggable: true }).addTo(pMap);

      pMap.on('click', ev => {
        chosenLat = ev.latlng.lat;
        chosenLng = ev.latlng.lng;
        pinMarker.setLatLng([chosenLat, chosenLng]);
        document.getElementById('zx-pick-sub').textContent = '✓ House Roof Selected (' + chosenLat.toFixed(5) + ', ' + chosenLng.toFixed(5) + ')';
      });
      pinMarker.on('dragend', () => {
        const ll = pinMarker.getLatLng();
        chosenLat = ll.lat; chosenLng = ll.lng;
      });

       document.getElementById('zx-confirm-roof-btn').onclick = () => {
        window.__zexaqCapturedGps = { lat: chosenLat, lng: chosenLng, pinnedByTap: true };
        localStorage.setItem('zexaq_last_exact_gps', JSON.stringify(window.__zexaqCapturedGps));
        const pb = document.getElementById('zx-checkout-pin-btn');
        if (pb) pb.textContent = '✓ House Pin Locked';
        modal.remove();
        alert('✓ Exact House Location Locked on Map!');
      };
    };

    if (window.L) startPicker();
    else {
      const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://unpkg.' + 'com/leaflet@1.9.4/dist/leaflet.css'; document.head.appendChild(css);
      const sc = document.createElement('script'); sc.src = 'https://unpkg.' + 'com/leaflet@1.9.4/dist/leaflet.js'; sc.onload = startPicker; document.head.appendChild(sc);
    }
  };

  // Capture GPS on "Use Current Location"
  document.addEventListener('click', function(e) {
    const btn = e.target.closest('button');
    if (btn && (btn.textContent || '').includes('Use Current Location') && navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(pos => {
        window.__zexaqCapturedGps = { lat: pos.coords.latitude, lng: pos.coords.longitude, pinnedByTap: false };
        localStorage.setItem('zexaq_last_exact_gps', JSON.stringify(window.__zexaqCapturedGps));
      }, () => {}, { enableHighAccuracy: true, timeout: 8000 });
    }
  }, true);

  // Attach Customer's Exact Pinned Coordinates to New Orders (Never overwrites existing orders!)
  const origSetItem = localStorage.setItem.bind(localStorage);
  localStorage.setItem = function(key, val) {
    if (key === 'vexa_orders') {
      try {
        const arr = JSON.parse(val || '[]');
        const gps = window.__zexaqCapturedGps || JSON.parse(localStorage.getItem('zexaq_last_exact_gps') || 'null');
        if (Array.isArray(arr) && arr[0] && gps && gps.lat) {
          if (!arr[0].homeLat || gps.pinnedByTap) {
            arr[0].homeLat = Number(gps.lat);
            arr[0].homeLng = Number(gps.lng);
            arr[0].pinnedByTap = Boolean(gps.pinnedByTap);
            val = JSON.stringify(arr);
          }
        }
      } catch (e) {}
    }
    return origSetItem(key, val);
  };

  let liveMapTimer = null;
  let liveGpsRef = null;

  window.closeZexaqLiveMap = function() {
    const modal = document.getElementById('zx-live-map-modal');
    if (modal) modal.remove();
    if (liveMapTimer) { clearInterval(liveMapTimer); liveMapTimer = null; }
    if (liveGpsRef && typeof liveGpsRef.off === 'function') { liveGpsRef.off(); liveGpsRef = null; }
  };

  window.openZexaqLiveMap = function(orderId) {
    window.closeZexaqLiveMap();
    const orders = JSON.parse(localStorage.getItem('vexa_orders') || '[]');
    const order = orders.find(o => o && o.id === orderId) || { id: orderId, status: 'Out for Delivery', address: '' };

    const modal = document.createElement('div');
    modal.id = 'zx-live-map-modal';
    modal.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(13,14,18,0.65);backdrop-filter:blur(4px);display:flex;align-items:flex-end;justify-content:center;';
    modal.innerHTML =
      '<div style="width:100%;max-width:480px;background:#FAF6F2;border-radius:26px 26px 0 0;overflow:hidden;box-shadow:0 -10px 40px rgba(0,0,0,0.25);">' +
        '<div style="padding:14px 18px;background:#fff;display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid rgba(92,29,22,0.1);">' +
          '<div><div style="font-size:14px;font-weight:900;color:#3E140F;">🛵 Out for Delivery • #' + order.id + '</div>' +
          '<div id="zx-map-eta" style="font-size:11.5px;font-weight:700;color:#059669;">Arriving Today • Live Satellite Sync</div></div>' +
          '<button type="button" onclick="closeZexaqLiveMap()" style="width:32px;height:32px;border-radius:50%;border:none;background:#FAF6F2;font-weight:900;font-size:15px;color:#3E140F;cursor:pointer;">✕</button>' +
        '</div>' +
        '<div id="zx-leaflet-box" style="width:100%;height:300px;background:#111827;position:relative;"></div>' +
        '<div style="padding:16px 18px;background:#fff;">' +
          '<div style="display:flex;align-items:center;gap:12px;padding:12px;border-radius:16px;background:#FAF6F2;border:1px solid rgba(92,29,22,0.1);margin-bottom:10px;">' +
            '<div style="width:44px;height:44px;border-radius:50%;background:#3E140F;color:#FDE047;display:flex;align-items:center;justify-content:center;font-size:20px;">🛵</div>' +
            '<div style="flex:1;min-width:0;">' +
              '<div id="zx-rider-name" style="font-size:13px;font-weight:900;color:#0D0E12;">ZEXAQ Express Partner</div>' +
              '<div id="zx-rider-sub" style="font-size:11px;color:#686B78;">Delivering to: ' + (order.address || 'Pinned Delivery Address') + '</div>' +
            '</div>' +
            '<a id="zx-rider-call" href="tel:+919277094586" style="padding:8px 13px;border-radius:999px;background:#16A34A;color:#fff;font-size:11.5px;font-weight:800;text-decoration:none;">📞 Call</a>' +
          '</div>' +
          '<div style="font-size:11px;color:#686B78;text-align:center;">Status: <b style="color:#059669;">OUT FOR DELIVERY</b> • AWB: <b>' + (order.trackingId || ('ZEXAQ-TRK-' + String(order.id).replace(/\D/g, ''))) + '</b></div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(modal);

    const bootMap = async () => {
      const L = window.L;
      if (!L) return;

      // 1. Use Customer's Exact Pinned/Saved Coordinates First (100% Generic Worldwide)
      let homeLat = Number(order.homeLat) || 0;
      let homeLng = Number(order.homeLng) || 0;

      if (!homeLat || !homeLng) {
        const rawAddr = String(order.address || '').replace(/Dist\./gi, '').trim();
        if (rawAddr) {
          try {
            const pRes = await fetch('https://photon.' + 'komoot.' + 'io/api/?limit=1&q=' + encodeURIComponent(rawAddr));
            const pData = await pRes.json();
            if (pData && pData.features && pData.features[0] && pData.features[0].geometry) {
              homeLng = parseFloat(pData.features[0].geometry.coordinates[0]);
              homeLat = parseFloat(pData.features[0].geometry.coordinates[1]);
            }
          } catch (e) {}
        }
      }
      if (!homeLat || !homeLng) { homeLat = 28.6139; homeLng = 77.2090; }

      let riderLat = homeLat - 0.0055, riderLng = homeLng - 0.0055;
      const map = L.map('zx-leaflet-box', { zoomControl: false, preferCanvas: true }).setView([riderLat, riderLng], 17);

      const satLayer = L.tileLayer('https://mt1.' + 'google.' + 'com/vt/lyrs=y&x={x}&y={y}&z={z}', {
        maxZoom: 21, detectRetina: true, className: 'zx-hd-sat-tiles', attribution: '© ZEXAQ 4K Satellite'
      }).addTo(map);

      const streetLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19, detectRetina: true, attribution: '© ZEXAQ Street'
      });

      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.textContent = '🗺️ Street Map';
      toggleBtn.style.cssText = 'position:absolute;top:10px;right:10px;z-index:1000;padding:6px 12px;border-radius:999px;border:1px solid rgba(253,224,71,0.5);background:rgba(13,14,18,0.85);color:#FDE047;font-size:11px;font-weight:800;backdrop-filter:blur(6px);cursor:pointer;';
      let isSat = true;
      toggleBtn.onclick = () => {
        isSat = !isSat;
        if (isSat) { map.removeLayer(streetLayer); satLayer.addTo(map); toggleBtn.textContent = '🗺️ Street Map'; }
        else { map.removeLayer(satLayer); streetLayer.addTo(map); toggleBtn.textContent = '🛰️ HD Satellite'; }
      };
      document.getElementById('zx-leaflet-box').appendChild(toggleBtn);

      let roadCoords = [[riderLat, riderLng], [homeLat, homeLng]];
      try {
        const rRes = await fetch('https://router.' + 'project-osrm.' + 'org/route/v1/foot/' + riderLng + ',' + riderLat + ';' + homeLng + ',' + homeLat + '?overview=full&geometries=geojson');
        const rData = await rRes.json();
        if (rData && rData.routes && rData.routes[0] && rData.routes[0].geometry) {
          roadCoords = rData.routes[0].geometry.coordinates.map(c => [c[1], c[0]]);
        }
      } catch (e) {}

      if (!document.getElementById('zx-sat-bike-css')) {
        const st = document.createElement('style');
        st.id = 'zx-sat-bike-css';
        st.textContent = `
          .zx-hd-sat-tiles { filter: contrast(1.18) saturate(1.24) brightness(1.03); }
          .leaflet-marker-icon.zx-sat-bike-marker { transition: transform 1.15s linear !important; }
          @keyframes zxSatHomeWave { 0% { transform: scale(0.8); opacity: 0.95; } 100% { transform: scale(2.3); opacity: 0; } }
          .zx-sat-ring { position:absolute; inset:-7px; border-radius:50%; border:3px solid #FDE047; animation: zxSatHomeWave 1.5s ease-out infinite; }
        `;
        document.head.appendChild(st);
      }

      L.polyline(roadCoords, { color: '#000000', weight: 8, opacity: 0.55, lineCap: 'round' }).addTo(map);
      const activeRoad = L.polyline(roadCoords, { color: '#FDE047', weight: 4.5, opacity: 0.98, lineCap: 'round' }).addTo(map);
      const lastRoadPt = roadCoords[roadCoords.length - 1] || [homeLat, homeLng];
      L.polyline([lastRoadPt, [homeLat, homeLng]], { color: '#22C55E', weight: 3.5, dashArray: '4, 6', opacity: 0.9 }).addTo(map);
      map.setView(roadCoords[0], 17);

      const homeIcon = L.divIcon({
        html: '<div style="position:relative;width:36px;height:36px;border-radius:50%;background:#16A34A;border:3px solid #fff;display:flex;align-items:center;justify-content:center;color:#fff;font-size:17px;box-shadow:0 4px 16px rgba(0,0,0,0.6);"><div class="zx-sat-ring"></div>🏠</div>',
        className: '', iconSize: [36, 36], iconAnchor: [18, 18]
      });

      const topDownBikeHtml =
        '<div id="zx-aerial-bike" style="width:46px;height:46px;display:flex;align-items:center;justify-content:center;transition:transform 0.45s ease-out;filter:drop-shadow(2px 4px 4px rgba(0,0,0,0.8));">' +
          '<svg width="44" height="44" viewBox="0 0 48 48" fill="none" xmlns="http://w3.org">' +
            '<polygon points="24,1 15,15 33,15" fill="#FEF08A" opacity="0.55"/>' +
            '<rect x="22.2" y="7" width="3.6" height="8" rx="1.8" fill="#0F172A"/>' +
            '<rect x="16" y="15" width="16" height="2.6" rx="1.3" fill="#E2E8F0"/>' +
            '<path d="M20 14 H28 L29 26 H19 Z" fill="#DC2626"/>' +
            '<circle cx="24" cy="21" r="4.5" fill="#FDE047" stroke="#0F172A" stroke-width="1.2"/>' +
            '<rect x="19" y="26.5" width="10" height="9" rx="2" fill="#3E140F" stroke="#FDE047" stroke-width="1.3"/>' +
            '<rect x="22" y="36" width="4" height="7" rx="2" fill="#0F172A"/>' +
          '</svg>' +
        '</div>';

      const bikeIcon = L.divIcon({
        html: topDownBikeHtml,
        className: 'zx-sat-bike-marker', iconSize: [46, 46], iconAnchor: [23, 23]
      });

      const homeMarker = L.marker([homeLat, homeLng], { icon: homeIcon }).addTo(map);
      const riderMarker = L.marker(roadCoords[0], { icon: bikeIcon }).addTo(map);

      let cameraLocked = true;
      const recenterBtn = document.createElement('button');
      recenterBtn.type = 'button';
      recenterBtn.textContent = '🎯 Re-Center';
      recenterBtn.style.cssText = 'display:none;position:absolute;bottom:12px;right:12px;z-index:1000;padding:7px 13px;border-radius:999px;border:1px solid rgba(253,224,71,0.6);background:#3E140F;color:#FDE047;font-size:11.5px;font-weight:800;box-shadow:0 4px 12px rgba(0,0,0,0.4);cursor:pointer;';
      recenterBtn.onclick = () => {
        cameraLocked = true;
        recenterBtn.style.display = 'none';
        map.panTo(riderMarker.getLatLng(), { animate: true, duration: 0.6 });
      };
      document.getElementById('zx-leaflet-box').appendChild(recenterBtn);

      map.on('dragstart zoomstart', () => {
        cameraLocked = false;
        recenterBtn.style.display = 'block';
      });

      function calcBearing(p1, p2) {
        const toRad = d => d * Math.PI / 180;
        const y = Math.sin(toRad(p2[1] - p1[1])) * Math.cos(toRad(p2[0]));
        const x = Math.cos(toRad(p1[0])) * Math.sin(toRad(p2[0])) - Math.sin(toRad(p1[0])) * Math.cos(toRad(p2[0])) * Math.cos(toRad(p2[1] - p1[1]));
        return ((Math.atan2(y, x) * 180 / Math.PI) + 360) % 360;
      }

      let currentAngle = roadCoords.length > 1 ? calcBearing(roadCoords[0], roadCoords[1]) : 0;
      setTimeout(() => {
        const b0 = document.getElementById('zx-aerial-bike');
        if (b0) b0.style.transform = 'rotate(' + Math.round(currentAngle) + 'deg)';
      }, 60);

      function smoothTurnTo(targetDeg) {
        const diff = ((targetDeg - currentAngle + 540) % 360) - 180;
        currentAngle += diff;
        const bikeEl = document.getElementById('zx-aerial-bike');
        if (bikeEl) bikeEl.style.transform = 'rotate(' + Math.round(currentAngle) + 'deg)';
      }

      let realGpsActive = false;
      let lastGpsPt = null;
      if (typeof firebase !== 'undefined' && firebase.database) {
        liveGpsRef = firebase.database().ref('zexaq_live_gps/' + String(order.id).replace(/^#/, ''));
        liveGpsRef.on('value', snap => {
          const d = snap.val();
          if (d && d.lat && d.lng) {
            realGpsActive = true;
            const newPt = [Number(d.lat), Number(d.lng)];
            if (lastGpsPt && (lastGpsPt[0] !== newPt[0] || lastGpsPt[1] !== newPt[1])) {
              smoothTurnTo(calcBearing(lastGpsPt, newPt));
            }
            lastGpsPt = newPt;
            riderMarker.setLatLng(newPt);
            activeRoad.setLatLngs([newPt, [homeLat, homeLng]]);
            if (cameraLocked) map.panTo(newPt, { animate: true, duration: 1.0 });
            if (d.riderName) document.getElementById('zx-rider-name').textContent = d.riderName + ' (Live GPS)';
            if (d.riderPhone) document.getElementById('zx-rider-call').href = 'tel:' + d.riderPhone;
            document.getElementById('zx-map-eta').textContent = '🟢 Live Satellite GPS Connected';
          }
        });
      }

      let stepIdx = 0;
      const totalSteps = Math.max(1, roadCoords.length - 1);
      liveMapTimer = setInterval(() => {
        if (realGpsActive || stepIdx >= totalSteps) return;
        const prev = roadCoords[stepIdx];
        stepIdx++;
        const next = roadCoords[stepIdx];
        smoothTurnTo(calcBearing(prev, next));
        riderMarker.setLatLng(next);
        activeRoad.setLatLngs(roadCoords.slice(stepIdx));

        if (cameraLocked) {
          if (totalSteps - stepIdx <= 5) {
            map.fitBounds(L.latLngBounds([next, [homeLat, homeLng]]), { padding: [45, 45], maxZoom: 18, animate: true });
          } else {
            map.panTo(next, { animate: true, duration: 1.0 });
          }
        }

        const remPct = Math.max(0, 1 - stepIdx / totalSteps);
        const mins = Math.max(1, Math.round(remPct * 10));
        const km = Math.max(0.1, (remPct * 1.8)).toFixed(1);
        const etaEl = document.getElementById('zx-map-eta');
        if (etaEl) {
          etaEl.textContent = stepIdx >= totalSteps
            ? '🏠 Rider has arrived at your doorstep!'
            : ('🛵 ' + km + ' km away • Arriving in ' + mins + ' mins');
        }
      }, 1200);
    };

    if (window.L) {
      bootMap();
    } else {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = 'https://unpkg.' + 'com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(css);
      const sc = document.createElement('script');
      sc.src = 'https://unpkg.' + 'com/leaflet@1.9.4/dist/leaflet.js';
      sc.onload = bootMap;
      document.head.appendChild(sc);
    }
  };

  // Show "📍 Track Live" ONLY when status is "Out for Delivery"
  const origRenderOrdersForTrack = typeof window.renderOrders === 'function' ? window.renderOrders : null;
  function attachInstantTrackButtons() {
    const orders = JSON.parse(localStorage.getItem('vexa_orders') || '[]');
    if (!orders.length) return;
    document.querySelectorAll('button').forEach(helpBtn => {
      if ((helpBtn.textContent || '').trim() !== '24/7 Help') return;
      const row = helpBtn.parentElement;
      if (!row || row.querySelector('.zx-live-track-btn')) return;
      const card = row.closest('div[style*="border-radius"]') || row.parentElement;
      const cardTxt = card ? card.textContent : '';
      const matched = orders.find(o => o && o.id && cardTxt.includes(o.id));
      if (!matched) return;

      const st = String(matched.status || '').toLowerCase();
      if (!st.includes('out for delivery')) return;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'zx-live-track-btn';
      btn.innerHTML = '<span>📍</span><span>Track Live</span>';
      btn.style.cssText = 'display:inline-flex;align-items:center;gap:5px;padding:6px 13px;border-radius:999px;background:linear-gradient(135deg,#FFFDF9,#F8EFE4);color:#3E140F;border:1px solid rgba(180,130,60,0.45);box-shadow:0 2px 6px rgba(62,20,15,0.08);font-size:11.5px;font-weight:800;cursor:pointer;margin-right:6px;';
      btn.onclick = () => window.openZexaqLiveMap(matched.id);
      row.insertBefore(btn, helpBtn);
    });
  }

  window.renderOrders = function() {
    if (origRenderOrdersForTrack) origRenderOrdersForTrack();
    attachInstantTrackButtons();
  };
  attachInstantTrackButtons();
})();
