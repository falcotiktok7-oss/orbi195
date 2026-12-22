window.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => {
    document.getElementById('splash-screen').classList.add('hidden');
  }, 1200);

  loadProducts();
  setupScrollFooter();
});

// Smart Scroll Direction Detector: Scroll Down = Footer Hides, Scroll Up = Footer Returns
function setupScrollFooter() {
  const bottomNav = document.getElementById('bottom-nav');
  let lastScrollY = window.scrollY;
  let ticking = false;

  window.addEventListener('scroll', () => {
    if (!ticking) {
      window.requestAnimationFrame(() => {
        const currentScrollY = window.scrollY;
        if (currentScrollY > lastScrollY && currentScrollY > 60) {
          bottomNav.classList.add('nav-hidden');
        } else if (currentScrollY < lastScrollY) {
          bottomNav.classList.remove('nav-hidden');
        }
        lastScrollY = currentScrollY;
        ticking = false;
      });
      ticking = true;
    }
  }, { passive: true });
}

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
    switchTab('home');
    loadProducts('', e.target.value.trim());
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
  switchTab('home');
  loadProducts(cat, '');
}

// Shopping Bag Logic
let bag = [];

function addToBag(item, btnEl) {
  bag.push(item);
  document.getElementById('bag-count').textContent = bag.length;
  document.getElementById('bag-count').classList.add('show');
  document.getElementById('header-bag-dot').classList.add('show');

  if (btnEl) {
    const oldText = btnEl.textContent;
    btnEl.textContent = 'Added';
    btnEl.style.background = '#2563EB';
    setTimeout(() => {
      btnEl.textContent = oldText;
      btnEl.style.background = '';
    }, 700);
  }
  renderBag();
}

function renderBag() {
  const container = document.getElementById('bag-items');
  const empty = document.getElementById('bag-empty');
  if (!bag.length) {
    container.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';
  container.innerHTML = bag.map((i, idx) => `
    <div class="cat-card" style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
      <div>
        <div class="pin-origin">${i.origin}</div>
        <div class="pin-title">${i.title}</div>
        <div class="pin-price">${i.price}</div>
      </div>
      <button class="pin-save-btn" style="position:static;background:#DC2626;" onclick="removeBag(${idx})">Remove</button>
    </div>
  `).join('');
}

function removeBag(idx) {
  bag.splice(idx, 1);
  document.getElementById('bag-count').textContent = bag.length;
  if (!bag.length) {
    document.getElementById('bag-count').classList.remove('show');
    document.getElementById('header-bag-dot').classList.remove('show');
  }
  renderBag();
}

// Fetch & Render Staggered Animated Products
async function loadProducts(cat = '', q = '') {
  const grid = document.getElementById('product-grid');
  grid.innerHTML = '<p style="color:#686B78;font-size:13px;padding:10px;">Curating global drops...</p>';

  const params = new URLSearchParams();
  if (cat) params.set('category', cat);
  if (q) params.set('q', q);

  const res = await fetch(`/api/mart${params.toString() ? '?' + params.toString() : ''}`);
  const data = await res.json();

  grid.innerHTML = (data.products || []).map((item, idx) => `
    <div class="pin-card" style="animation-delay: ${Math.min(idx * 45, 450)}ms">
      <div class="pin-img-box">
        <img class="pin-img" src="${item.image}" alt="${item.title}" loading="lazy" />
        <button class="pin-save-btn" onclick='addToBag(${JSON.stringify(item).replace(/'/g, "&apos;")}, this)'>+ Bag</button>
      </div>
      <div class="pin-meta">
        <div class="pin-origin">${item.origin}</div>
        <div class="pin-title">${item.title}</div>
        <div class="pin-price">${item.price}</div>
      </div>
    </div>
  `).join('');
}
