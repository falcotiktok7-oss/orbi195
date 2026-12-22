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

// Search History Management (LocalStorage)
const HISTORY_KEY = 'vexa_search_history';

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
  if (list.length > 7) list = list.slice(0, 7);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
  renderSearchHistory();
}

function deleteHistoryTerm(e, term) {
  e.stopPropagation();
  const list = getSearchHistory().filter(item => item !== term);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
  renderSearchHistory();
}

function runHistorySearch(term) {
  const input = document.getElementById('search-input');
  const drawer = document.getElementById('search-drawer');
  input.value = term;
  currentCategory = '';
  currentQuery = term;
  saveSearchTerm(term);
  input.blur();
  drawer.classList.remove('open');

  navBtns.forEach(b => b.classList.toggle('active', b.dataset.tab === 'home'));
  views.forEach(v => v.classList.toggle('active', v.id === 'tab-home'));
  window.scrollTo({ top: 0, behavior: 'smooth' });
  loadProducts(true);
}

function renderSearchHistory() {
  const bar = document.getElementById('search-history-bar');
  if (!bar) return;
  const history = getSearchHistory();
  const trending = ['Watches', 'iPhone', 'Sneakers', 'Fragrances', 'Laptops'];

  const clockSvg = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15 14"/></svg>`;
  const sparkSvg = `<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>`;

  const recentHtml = history.map(term => `
    <div class="history-pill" onclick="runHistorySearch('${term.replace(/'/g, "\\'")}')">
      ${clockSvg}
      <span>${term}</span>
      <span class="pill-del" onclick="deleteHistoryTerm(event, '${term.replace(/'/g, "\\'")}')">&times;</span>
    </div>
  `).join('');

  const trendingHtml = trending
    .filter(t => !history.some(h => h.toLowerCase() === t.toLowerCase()))
    .map(term => `
      <div class="history-pill trending" onclick="runHistorySearch('${term}')">
        ${sparkSvg}
        <span>${term}</span>
      </div>
    `).join('');

  bar.innerHTML = recentHtml + trendingHtml;
}

document.getElementById('toggle-search').addEventListener('click', () => {
  const drawer = document.getElementById('search-drawer');
  drawer.classList.toggle('open');
  if (drawer.classList.contains('open')) {
    renderSearchHistory();
    document.getElementById('search-input').focus();
  }
});

document.getElementById('search-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('search-input');
  const drawer = document.getElementById('search-drawer');
  const q = input.value.trim();

  currentCategory = '';
  currentQuery = q;
  if (q) saveSearchTerm(q);

  input.blur();
  drawer.classList.remove('open');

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

  // Home icon ya Logo par click karte hi search clear hokar fresh Home feed wapas aayegi
  if (tabName === 'home') {
    const searchInput = document.getElementById('search-input');
    const searchDrawer = document.getElementById('search-drawer');
    if (searchInput && searchInput.value !== '') {
      searchInput.value = '';
    }
    if (searchDrawer) {
      searchDrawer.classList.remove('open');
    }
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
  cart.push(item);
  const badge = document.getElementById('header-cart-badge');
  badge.textContent = cart.length;
  badge.classList.add('show');

  if (btnEl) {
    btnEl.classList.add('added');
    setTimeout(() => btnEl.classList.remove('added'), 650);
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
        <div class="pin-title" style="margin-bottom:4px;">${i.title}</div>
        <div class="pin-price">${i.price}</div>
      </div>
      <button class="icon-btn" style="background:#FEE2E2;color:#DC2626;width:auto;padding:0 12px;font-size:11px;font-weight:700;" onclick="removeCart(${idx})">Remove</button>
    </div>
  `).join('');
}

function removeCart(idx) {
  cart.splice(idx, 1);
  const badge = document.getElementById('header-cart-badge');
  badge.textContent = cart.length;
  if (!cart.length) badge.classList.remove('show');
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
    const items = data.products || [];

    if (items.length === 0 && hasMore) {
      isLoading = false;
      currentPage += 1;
      return loadProducts(false);
    }

    const html = items.map((item, idx) => `
      <div class="pin-card" style="animation-delay: ${Math.min(idx * 35, 350)}ms">
        <div class="pin-img-box">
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
