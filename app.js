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

        // Thoda sa bhi niche scroll karne par (delta > 6px)
        if (delta > 6 && currentScrollY > 25) {
          bottomNav.classList.add('nav-hidden');
          if (searchDrawer.classList.contains('open')) {
            searchDrawer.classList.remove('open');
            searchInput.blur(); // Mobile keyboard bhi band ho jayega
          }
        } else if (delta < -6) {
          // Upar scroll karne par footer wapas aayega
          bottomNav.classList.remove('nav-hidden');
        }

        lastScrollY = currentScrollY;
        ticking = false;
      });
      ticking = true;
    }
  }, { passive: true });
}

// Search Toggle Button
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

// Fetch & Render Products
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
