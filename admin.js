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
    if (bioBox) {
    bioBox.innerHTML = '';
    fingers.forEach((f, i) => {
      const chip = document.createElement('span');
      chip.style.cssText = 'display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;background:rgba(255,255,255,0.12);color:#FDE047;font-size:10.5px;font-weight:700;margin:3px;';
      chip.textContent = f.name + ' ';
      const xBtn = document.createElement('b');
      xBtn.textContent = '✕';
      xBtn.style.cssText = 'cursor:pointer;color:#FCA5A5;';
      xBtn.onclick = () => window.removeFingerProfile(i);
      chip.appendChild(xBtn);
      bioBox.appendChild(chip);
    });
    faces.forEach((f, i) => {
      const chip = document.createElement('span');
      chip.style.cssText = 'display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;background:rgba(34,197,94,0.2);color:#86EFAC;font-size:10.5px;font-weight:700;margin:3px;';
      chip.textContent = f.name + ' ';
      const xBtn = document.createElement('b');
      xBtn.textContent = '✕';
      xBtn.style.cssText = 'cursor:pointer;color:#FCA5A5;';
      xBtn.onclick = () => window.removeFaceProfile(i);
      chip.appendChild(xBtn);
      bioBox.appendChild(chip);
    });
  }

  const phoneListBox = document.getElementById('saved-phones-list');
  if (phoneListBox) {
    phoneListBox.innerHTML = '';
    phones.forEach((p, i) => {
      const row = document.createElement('div');
      row.className = 'row-item';
      const info = document.createElement('div');
      info.style.flex = '1';
      const t1 = document.createElement('div');
      t1.style.cssText = 'font-size:12px;font-weight:800;';
      t1.textContent = p.label;
      const t2 = document.createElement('div');
      t2.style.cssText = 'font-size:11px;color:#059669;font-weight:700;';
      t2.textContent = '+91 ' + p.number;
      info.appendChild(t1);
      info.appendChild(t2);
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'mini-btn btn-del';
      delBtn.textContent = 'Remove';
      delBtn.onclick = () => window.removePhoneProfile(i);
      row.appendChild(info);
      row.appendChild(delBtn);
      phoneListBox.appendChild(row);
    });
  }

  const otpSel = document.getElementById('sec-otp-phone-select');
  if (otpSel) {
    otpSel.innerHTML = '';
    if (phones.length === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = 'Add a 10-digit Mobile Number first';
      otpSel.appendChild(opt);
    } else {
      phones.forEach(p => {
        const opt = document.createElement('option');
        opt.value = p.number;
        opt.textContent = p.label + ' (+91 ' + p.number + ')';
        otpSel.appendChild(opt);
      });
    }
  }

  const totpBadge = document.getElementById('totp-active-badge');
  if (totpBadge) {
    totpBadge.style.display = localStorage.getItem(SEC_TOTP_KEY) ? 'block' : 'none';
  }
}

