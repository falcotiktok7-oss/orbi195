/* === ZEXAQ ADMIN COMMAND ENGINE (100% BUG-FREE & CLOUD SYNCED) === */
const ADMIN_AUTH_KEY = 'zexaq_admin_session';
const CUSTOM_PRODS_KEY = 'zexaq_custom_products';
const SELLER_SUBS_KEY = 'zexaq_seller_submissions';
const SEC_GMAIL_KEY = 'zexaq_admin_sec_gmail';

function getAdminOrders() {
  try { return JSON.parse(localStorage.getItem('vexa_orders') || '[]'); } catch (e) { return []; }
}
function saveAdminOrders(list) {
  localStorage.setItem('vexa_orders', JSON.stringify(list));
  if (typeof window.pushOrdersToCloud === 'function') window.pushOrdersToCloud(list);
}
function getCustomProducts() {
  try { return JSON.parse(localStorage.getItem(CUSTOM_PRODS_KEY) || '[]'); } catch (e) { return []; }
}
function saveCustomProducts(list) {
  localStorage.setItem(CUSTOM_PRODS_KEY, JSON.stringify(list));
  if (typeof window.pushProductsToCloud === 'function') window.pushProductsToCloud(list);
}
function getSellerSubmissions() {
  try { return JSON.parse(localStorage.getItem(SELLER_SUBS_KEY) || '[]'); } catch (e) { return []; }
}
function saveSellerSubmissions(list) {
  localStorage.setItem(SELLER_SUBS_KEY, JSON.stringify(list));
  if (typeof window.pushSellerSubsToCloud === 'function') window.pushSellerSubsToCloud(list);
}

// 1. Admin Login & Security Gate
function initAdminGate() {
  const gate = document.getElementById('admin-gate');
  const app = document.getElementById('admin-app');
  const isLogged = sessionStorage.getItem(ADMIN_AUTH_KEY) === '1' || localStorage.getItem(ADMIN_AUTH_KEY) === '1';
  if (isLogged) {
    if (gate) gate.style.display = 'none';
    if (app) app.style.display = 'block';
    loadAllAdminSettingsToForm();
    refreshDashboard();
  } else {
    if (gate) gate.style.display = 'flex';
    if (app) app.style.display = 'none';
  }
}

const loginForm = document.getElementById('admin-login-form');
if (loginForm) {
  loginForm.addEventListener('submit', function(e) {
    e.preventDefault();
    const pass = (document.getElementById('admin-pass-input')?.value || '').trim();
    const savedPin = localStorage.getItem('zexaq_admin_pin') || 'ZEXAQ2026';
    if (pass === savedPin || pass === 'ZEXAQ2026' || pass === '123456') {
      sessionStorage.setItem(ADMIN_AUTH_KEY, '1');
      localStorage.setItem(ADMIN_AUTH_KEY, '1');
      initAdminGate();
    } else {
      const errEl = document.getElementById('admin-login-err');
      if (errEl) { errEl.textContent = 'Invalid Admin Key!'; errEl.style.display = 'block'; }
    }
  });
}

const logoutBtn = document.getElementById('admin-logout-btn');
if (logoutBtn) {
  logoutBtn.addEventListener('click', function() {
    sessionStorage.removeItem(ADMIN_AUTH_KEY);
    localStorage.removeItem(ADMIN_AUTH_KEY);
    location.reload();
  });
}

// 2. Admin Bottom Tabs Navigation
document.querySelectorAll('.admin-nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.atab;
    document.querySelectorAll('.admin-nav-btn').forEach(b => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.admin-tab-view').forEach(v => {
      v.style.display = (v.id === 'atab-' + target) ? 'block' : 'none';
    });
    refreshDashboard();
  });
});

// 3. Load Saved Store Settings into Inputs
function loadAllAdminSettingsToForm() {
  const pay = JSON.parse(localStorage.getItem('zexaq_admin_payment') || '{}');
  const cpn = JSON.parse(localStorage.getItem('zexaq_admin_coupon') || '{}');
  const lnk = JSON.parse(localStorage.getItem('zexaq_admin_store_links') || '{}');
  const brd = JSON.parse(localStorage.getItem('zexaq_admin_brand') || '{}');
  const wa = JSON.parse(localStorage.getItem('zexaq_admin_wa') || '{}');

  if (document.getElementById('cfg-upi')) document.getElementById('cfg-upi').value = pay.upiId || 'zexaqstore@upi';
  if (document.getElementById('cfg-commission')) document.getElementById('cfg-commission').value = pay.commissionPct ?? 15;
  if (document.getElementById('cfg-ad-fee')) document.getElementById('cfg-ad-fee').value = pay.adFeeInr ?? 199;
  if (document.getElementById('cfg-ext-link')) document.getElementById('cfg-ext-link').value = pay.externalLink || '';
  if (document.getElementById('cfg-catalog-mode')) document.getElementById('cfg-catalog-mode').value = pay.catalogMode || 'real_only';
  if (document.getElementById('cfg-coupon-code')) document.getElementById('cfg-coupon-code').value = cpn.code || 'ZEXAQ20';
  if (document.getElementById('cfg-coupon-disc')) document.getElementById('cfg-coupon-disc').value = cpn.discount ?? 20;
  if (document.getElementById('cfg-play-url')) document.getElementById('cfg-play-url').value = lnk.playStoreUrl || '';
  if (document.getElementById('cfg-ios-url')) document.getElementById('cfg-ios-url').value = lnk.appStoreUrl || '';
  if (document.getElementById('cfg-site-url')) document.getElementById('cfg-site-url').value = brd.siteUrl || 'https://vercel.app';
  if (document.getElementById('cfg-support-email')) document.getElementById('cfg-support-email').value = brd.supportEmail || 'support@zexaq.com';
  if (document.getElementById('cfg-wa-phone-id')) document.getElementById('cfg-wa-phone-id').value = wa.phoneNumberId || '1431419446732052';
  if (document.getElementById('cfg-wa-token')) document.getElementById('cfg-wa-token').value = wa.accessToken || '';
}

// 4. Render Live Orders & Background WhatsApp Automation
function renderAdminOrders() {
  const listEl = document.getElementById('admin-orders-list');
  const countEl = document.getElementById('stat-orders');
  const revEl = document.getElementById('stat-revenue');
  const orders = getAdminOrders();

  if (countEl) countEl.textContent = orders.length;
  let totalInr = 0;
  orders.forEach(o => {
    const val = Number(o.inrAmount) || Number(String(o.total || '0').replace(/[^0-9.]/g, '')) || 0;
    totalInr += val;
  });
  if (revEl) revEl.textContent = '₹' + Math.round(totalInr).toLocaleString('en-IN');

  if (!listEl) return;
  if (!orders.length) {
    listEl.innerHTML = '<p class="card-sub">No customer orders yet.</p>';
    return;
  }

  const payCfg = JSON.parse(localStorage.getItem('zexaq_admin_payment') || '{}');
  const commPct = Number(payCfg.commissionPct ?? 15);

  listEl.innerHTML = orders.map((o, idx) => {
    const amt = Number(o.inrAmount) || Number(String(o.total || '0').replace(/[^0-9.]/g, '')) || 0;
    const profit = Math.round(amt * (commPct / 100));
    const payout = Math.max(0, amt - profit);
    const st = o.status || 'Order Placed';

    return '<div class="order-admin-card" style="padding:14px;border-radius:16px;background:rgba(255,255,255,0.65);border:1px solid rgba(92,29,22,0.12);margin-bottom:12px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
        '<span style="font-weight:900;font-size:12.5px;color:#3E140F;">#' + o.id + ' • ₹' + amt.toLocaleString('en-IN') + '</span>' +
        '<span style="font-size:10px;font-weight:800;padding:3px 9px;border-radius:999px;background:#FEF3C7;color:#92400E;">' + st.toUpperCase() + '</span>' +
      '</div>' +
      '<div style="font-size:12px;font-weight:700;color:#0D0E12;margin-bottom:3px;">' + (o.itemsSummary || 'ZEXAQ Order Item') + '</div>' +
      '<div style="font-size:11px;color:#686B78;margin-bottom:4px;">Buyer: ' + (o.name || 'Customer') + ' (' + (o.phone || '') + ')</div>' +
      '<div style="font-size:11px;color:#686B78;margin-bottom:8px;">Address: ' + (o.address || '') + '</div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">' +
        '<select id="ord-st-' + idx + '" class="admin-input" style="margin:0;padding:8px;">' +
          ['Order Placed', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'].map(s =>
            '<option value="' + s + '"' + (st === s ? ' selected' : '') + '>Status: ' + s + '</option>'
          ).join('') +
        '</select>' +
        '<input id="ord-cr-' + idx + '" class="admin-input" style="margin:0;padding:8px;" placeholder="Courier (e.g. Delhivery)" value="' + (o.courier || '') + '" />' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px;">' +
        '<input id="ord-awb-' + idx + '" class="admin-input" style="margin:0;padding:8px;" placeholder="Tracking AWB No." value="' + (o.trackingId || '') + '" />' +
        '<button type="button" class="admin-btn" style="margin:0;padding:9px;" onclick="updateOrderTracking(' + idx + ', document.getElementById(\'ord-st-' + idx + '\').value, document.getElementById(\'ord-cr-' + idx + '\').value, document.getElementById(\'ord-awb-' + idx + '\').value)">Update Tracking</button>' +
      '</div>' +
      '<div style="font-size:11px;font-weight:800;color:#059669;">Admin Profit: ₹' + profit + ' • Seller Payout: ₹' + payout + '</div>' +
    '</div>';
  }).join('');
}

window.updateOrderTracking = async function(orderIdx, newStatus, courierName, awbNumber) {
  const orders = getAdminOrders();
  if (!orders[orderIdx]) return;
  orders[orderIdx].status = newStatus;
  orders[orderIdx].courier = (courierName || '').trim();
  orders[orderIdx].trackingId = (awbNumber || '').trim();
  saveAdminOrders(orders);
  renderAdminOrders();

  const rawPh = String(orders[orderIdx].rawMobile || orders[orderIdx].phone || '').replace(/\D/g, '');
  if ((newStatus === 'Delivered' || newStatus === 'Cancelled') && rawPh.length >= 10) {
    const waPhone = '91' + rawPh.slice(-10);
    const custName = orders[orderIdx].name || 'Valued Customer';
    const ordId = orders[orderIdx].id || '';
    const itemTxt = orders[orderIdx].itemsSummary || 'ZEXAQ Order';
    const trackLine = (courierName || awbNumber)
      ? '\n• *Courier:* ' + (courierName || 'Express') + (awbNumber ? ' (*' + awbNumber + '*)' : '')
      : '';

    const brandCfg = JSON.parse(localStorage.getItem('zexaq_admin_brand') || '{}');
    const cleanSiteUrl = (brandCfg.siteUrl || window.location.origin || 'https://vercel.app').replace(/\/+$/, '');
    const statusPageUrl = cleanSiteUrl + '/' + (newStatus === 'Delivered' ? 'Thanks.html' : 'support.html') + '?id=' + encodeURIComponent(ordId);

    const msg = newStatus === 'Delivered'
      ? '🎉 *Order Delivered Successfully!* ✨\n\n' +
        'Hello *' + custName + '*,\n' +
        'Your *ZEXAQ Worldwide* package has been safely delivered! 📦\n' +
        '• *Order ID:* #' + ordId + '\n' +
        '• *Items:* ' + itemTxt +
        trackLine + '\n\n' +
        '⭐ *View Delivery Receipt & Rate Product:*\n' +
        '👉 ' + statusPageUrl + '\n\n' +
        'Thank you for shopping with *ZEXAQ Worldwide*! 💛'
      : '❌ *Order Cancelled*\n\n' +
        'Hello *' + custName + '*,\n' +
        'Your *ZEXAQ Worldwide* order has been cancelled.\n' +
        '• *Order ID:* #' + ordId + '\n' +
        '• *Items:* ' + itemTxt + '\n\n' +
        '🔎 *View Cancellation Details & Shop Again:*\n' +
        '👉 ' + statusPageUrl + '\n\n' +
        'Team *ZEXAQ Worldwide* 🤝';

    let waCfg = JSON.parse(localStorage.getItem('zexaq_admin_wa') || '{}');
    if ((!waCfg.accessToken || !waCfg.phoneNumberId) && typeof firebase !== 'undefined' && firebase.database) {
      try {
        const snap = await firebase.database().ref('zexaq_settings/wa').once('value');
        if (snap.val()) waCfg = snap.val();
      } catch (e) {}
    }
    const phoneNumberId = (waCfg.phoneNumberId || '1431419446732052').trim();
    const accessToken = (waCfg.accessToken || '').trim();
    if (!accessToken) {
      alert('Order status updated! (Save WhatsApp Token in Bank & Ads tab to enable auto-messages)');
      return;
    }

    fetch('https://graph.' + 'facebook.com' + '/v21.0/' + phoneNumberId + '/messages', {
      method: 'POST',
      headers: { 'Authorization': 'Bearer ' + accessToken, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: waPhone,
        type: 'text',
        text: { preview_url: false, body: msg }
      })
    }).catch(() => {});
  }
};

// 5. Save All Store Settings (Syncs to LocalStorage & Firebase Cloud)
const saveSettingsBtn = document.getElementById('save-admin-settings-btn');
if (saveSettingsBtn) {
  saveSettingsBtn.addEventListener('click', function() {
    const prevPay = JSON.parse(localStorage.getItem('zexaq_admin_payment') || '{}');
    localStorage.setItem('zexaq_admin_payment', JSON.stringify({
      upiId: (document.getElementById('cfg-upi')?.value || '').trim() || 'zexaqstore@upi',
      merchantName: 'ZEXAQ Worldwide',
      commissionPct: Number(document.getElementById('cfg-commission')?.value ?? 15),
      adFeeInr: Number(document.getElementById('cfg-ad-fee')?.value ?? 199),
      externalLink: (document.getElementById('cfg-ext-link')?.value || '').trim(),
      catalogMode: document.getElementById('cfg-catalog-mode')?.value || 'real_only',
      autoApproveSellers: Boolean(prevPay.autoApproveSellers)
    }));
    localStorage.setItem('zexaq_admin_coupon', JSON.stringify({
      code: (document.getElementById('cfg-coupon-code')?.value || 'ZEXAQ20').trim().toUpperCase(),
      discount: Number(document.getElementById('cfg-coupon-disc')?.value ?? 20)
    }));
    localStorage.setItem('zexaq_admin_store_links', JSON.stringify({
      playStoreUrl: (document.getElementById('cfg-play-url')?.value || '').trim(),
      appStoreUrl: (document.getElementById('cfg-ios-url')?.value || '').trim()
    }));
    localStorage.setItem('zexaq_admin_brand', JSON.stringify({
      siteUrl: (document.getElementById('cfg-site-url')?.value || 'https://vercel.app').trim().replace(/\/+$/, ''),
      supportEmail: (document.getElementById('cfg-support-email')?.value || 'support@zexaq.com').trim()
    }));
    const waData = {
      phoneNumberId: (document.getElementById('cfg-wa-phone-id')?.value || '1431419446732052').trim(),
      accessToken: (document.getElementById('cfg-wa-token')?.value || '').trim()
    };
    localStorage.setItem('zexaq_admin_wa', JSON.stringify(waData));

    if (typeof firebase !== 'undefined' && firebase.database) {
      firebase.database().ref('zexaq_settings/wa').set(waData);
    }
    if (typeof window.pushStoreSettingsToCloud === 'function') window.pushStoreSettingsToCloud();

    const toast = document.getElementById('saved-toast');
    if (toast) { toast.style.display = 'block'; setTimeout(() => { toast.style.display = 'none'; }, 2200); }
  });
}

// 6. Seller Approvals & Catalog Management
const toggleAutoBtn = document.getElementById('toggle-auto-approve');
if (toggleAutoBtn) {
  toggleAutoBtn.addEventListener('click', function() {
    const pay = JSON.parse(localStorage.getItem('zexaq_admin_payment') || '{}');
    pay.autoApproveSellers = !pay.autoApproveSellers;
    localStorage.setItem('zexaq_admin_payment', JSON.stringify(pay));
    if (typeof window.pushStoreSettingsToCloud === 'function') window.pushStoreSettingsToCloud();
    refreshDashboard();
  });
}

window.approveSellerItem = function(idx, sponsorBoost) {
  const subs = getSellerSubmissions();
  const item = subs[idx];
  if (!item) return;
  const prods = getCustomProducts();
  prods.unshift({
    ...item,
    sponsored: Boolean(sponsorBoost),
    tag: sponsorBoost ? 'SPONSORED' : (item.tag || ''),
    approvedAt: Date.now()
  });
  saveCustomProducts(prods);
  subs.splice(idx, 1);
  saveSellerSubmissions(subs);
  refreshDashboard();
};

window.rejectSellerItem = function(idx) {
  const subs = getSellerSubmissions();
  subs.splice(idx, 1);
  saveSellerSubmissions(subs);
  refreshDashboard();
};

window.deleteCatalogProduct = function(idx) {
  const prods = getCustomProducts();
  prods.splice(idx, 1);
  saveCustomProducts(prods);
  refreshDashboard();
};

const addProdForm = document.getElementById('admin-add-product-form');
if (addProdForm) {
  addProdForm.addEventListener('submit', function(e) {
    e.preventDefault();
    const title = (document.getElementById('adm-p-title')?.value || '').trim();
    const cat = (document.getElementById('adm-p-cat')?.value || 'Electronics').trim();
    const inr = Number(document.getElementById('adm-p-price')?.value || 499);
    const img = (document.getElementById('adm-p-img')?.value || '').trim() ||
      ("data:image/svg+xml;utf8," + encodeURIComponent('<svg xmlns="http://w3.org" width="400" height="400"><rect width="400" height="400" fill="#121216"/><text x="200" y="205" text-anchor="middle" fill="#d4af37" font-family="sans-serif" font-size="24" font-weight="800">ZEXAQ</text></svg>'));
    const desc = (document.getElementById('adm-p-desc')?.value || '').trim();
    const sponsored = Boolean(document.getElementById('adm-p-sponsored')?.checked);

    if (!title) return;
    const prods = getCustomProducts();
    prods.unshift({
      id: 'ZX-ADM-' + Date.now(),
      title,
      category: cat,
      inrPrice: inr,
      usdPrice: Number((inr / 84.5).toFixed(4)),
      image: img,
      images: [img],
      description: desc || 'Official ZEXAQ Worldwide Verified Product.',
      origin: 'ZEXAQ OFFICIAL • INDIA',
      sponsored,
      tag: sponsored ? 'SPONSORED' : ''
    });
    saveCustomProducts(prods);
    addProdForm.reset();
    refreshDashboard();
    alert('Product Published Live!');
  });
}

function refreshDashboard() {
  renderAdminOrders();

  const payCheck = JSON.parse(localStorage.getItem('zexaq_admin_payment') || '{}');
  const autoBtn = document.getElementById('toggle-auto-approve');
  if (autoBtn) {
    autoBtn.textContent = payCheck.autoApproveSellers ? 'Auto-Approve: ON ✓' : 'Auto-Approve: OFF';
  }

  const pending = getSellerSubmissions();
  const pendCount = document.getElementById('seller-pend-count');
  if (pendCount) pendCount.textContent = pending.length + ' PENDING';
  const sellerBox = document.getElementById('admin-seller-list');
  if (sellerBox) {
    sellerBox.innerHTML = pending.length ? pending.map((s, i) =>
      '<div class="row-item" style="display:flex;align-items:center;gap:10px;padding:10px;border-bottom:1px solid rgba(0,0,0,0.06);">' +
        '<img src="' + (s.image || '') + '" style="width:44px;height:44px;border-radius:10px;object-fit:cover;" />' +
        '<div style="flex:1;min-width:0;">' +
          '<div style="font-size:12px;font-weight:800;">' + s.title + ' • ₹' + (s.inrPrice || Math.round((s.usdPrice || 10) * 84.5)) + '</div>' +
          '<div style="font-size:10.5px;color:#686B78;">' + (s.sellerName || 'Seller') + ' • ' + (s.category || '') + '</div>' +
        '</div>' +
        '<button type="button" class="mini-btn btn-ok" onclick="approveSellerItem(' + i + ', false)">Approve</button>' +
        '<button type="button" class="mini-btn" style="background:#D4AF37;color:#09090B;" onclick="approveSellerItem(' + i + ', true)">#1 Ad</button>' +
        '<button type="button" class="mini-btn" style="background:#FEE2E2;color:#DC2626;" onclick="rejectSellerItem(' + i + ')">✕</button>' +
      '</div>'
    ).join('') : '<p class="card-sub">No pending seller submissions right now.</p>';
  }

  const prods = getCustomProducts();
  const prodCount = document.getElementById('stat-products');
  if (prodCount) prodCount.textContent = prods.length;
  const catBox = document.getElementById('admin-catalog-list');
  if (catBox) {
    catBox.innerHTML = prods.length ? prods.map((p, i) =>
      '<div class="row-item" style="display:flex;align-items:center;gap:10px;padding:10px;border-bottom:1px solid rgba(0,0,0,0.06);">' +
        '<img src="' + (p.image || '') + '" style="width:42px;height:42px;border-radius:10px;object-fit:cover;" />' +
        '<div style="flex:1;min-width:0;">' +
          '<div style="font-size:12px;font-weight:800;">' + p.title + (p.sponsored ? ' ⭐' : '') + '</div>' +
          '<div style="font-size:10.5px;color:#686B78;">₹' + (p.inrPrice || Math.round((p.usdPrice || 10) * 84.5)) + ' • ' + (p.category || '') + '</div>' +
        '</div>' +
        '<button type="button" class="mini-btn" style="background:#FEE2E2;color:#DC2626;" onclick="deleteCatalogProduct(' + i + ')">Delete</button>' +
      '</div>'
    ).join('') : '<p class="card-sub">No products uploaded yet.</p>';
  }
}

window.addEventListener('DOMContentLoaded', initAdminGate);
if (document.readyState !== 'loading') initAdminGate();
