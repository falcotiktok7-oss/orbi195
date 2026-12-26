let tempImg = '';

document.getElementById('unlock-admin-btn').addEventListener('click', function() {
  const pin = (document.getElementById('admin-pin-inp').value || '').trim();
  if (pin === (localStorage.getItem('zexaq_admin_pin') || '7860')) {
    document.getElementById('pin-gate').style.display = 'none';
    refreshDashboard();
  } else {
    document.getElementById('pin-err').style.display = 'block';
  }
});

document.getElementById('p-photo-file').addEventListener('change', function() {
  if (!this.files || !this.files[0]) return;
  const r = new FileReader();
  r.onload = (e) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      const s = Math.min(1, 500 / img.width);
      c.width = img.width * s;
      c.height = img.height * s;
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      tempImg = c.toDataURL('image/jpeg', 0.8);
    };
    img.src = e.target.result;
  };
  r.readAsDataURL(this.files[0]);
});

document.getElementById('btn-ai-enable').addEventListener('click', function() {
  localStorage.setItem('zexaq_ai_1000_enabled', '1');
  document.getElementById('ai-cat-status').textContent = '✓ Active: 1,080+ AI Global Products Live on Store!';
});

document.getElementById('btn-ai-disable').addEventListener('click', function() {
  localStorage.setItem('zexaq_ai_1000_enabled', '0');
  document.getElementById('ai-cat-status').textContent = 'AI Catalog Turned OFF (Showing Only Real/Seller Products)';
});

document.getElementById('add-prod-form').addEventListener('submit', function(e) {
  e.preventDefault();
  const priceInr = Number(document.getElementById('p-price-inr').value || 0);
  const mrpInr = Number(document.getElementById('p-mrp-inr').value || 0);
  const fallbackImg = 'https://dummyjson.com';
  const imgUrl = tempImg || document.getElementById('p-photo-url').value.trim() || fallbackImg;
  const list = JSON.parse(localStorage.getItem('zexaq_custom_products') || '[]');
  list.unshift({
    id: 'real-' + Date.now(),
    title: document.getElementById('p-title').value.trim(),
    usdPrice: Number((priceInr / 84.5).toFixed(2)),
    usdComparePrice: mrpInr > priceInr ? Number((mrpInr / 84.5).toFixed(2)) : 0,
    category: document.getElementById('p-cat').value,
    tag: document.getElementById('p-tag').value,
    origin: document.getElementById('p-origin').value.trim().toUpperCase(),
    rating: Number(document.getElementById('p-rating').value || 4.9),
    description: document.getElementById('p-desc').value.trim(),
    image: imgUrl,
    images: [imgUrl]
  });
  localStorage.setItem('zexaq_custom_products', JSON.stringify(list));
  tempImg = '';
  this.reset();
  refreshDashboard();
});

window.delCustomProd = function(idx) {
  const list = JSON.parse(localStorage.getItem('zexaq_custom_products') || '[]');
  list.splice(idx, 1);
  localStorage.setItem('zexaq_custom_products', JSON.stringify(list));
  refreshDashboard();
};

window.approveSellerItem = function(idx) {
  const pending = JSON.parse(localStorage.getItem('zexaq_seller_submissions') || '[]');
  const item = pending.splice(idx, 1)[0];
  if (item) {
    const live = JSON.parse(localStorage.getItem('zexaq_custom_products') || '[]');
    live.unshift({ ...item, id: 'seller-' + Date.now(), tag: 'VERIFIED SELLER' });
    localStorage.setItem('zexaq_custom_products', JSON.stringify(live));
  }
  localStorage.setItem('zexaq_seller_submissions', JSON.stringify(pending));
  refreshDashboard();
};

window.rejectSellerItem = function(idx) {
  const pending = JSON.parse(localStorage.getItem('zexaq_seller_submissions') || '[]');
  pending.splice(idx, 1);
  localStorage.setItem('zexaq_seller_submissions', JSON.stringify(pending));
  refreshDashboard();
};

document.getElementById('save-admin-settings-btn').addEventListener('click', function() {
  localStorage.setItem('zexaq_admin_payment', JSON.stringify({
    upiId: document.getElementById('cfg-upi').value.trim() || 'zexaqstore@upi',
    merchantName: 'ZEXAQ Worldwide',
    externalLink: document.getElementById('cfg-ext-link').value.trim()
  }));
  localStorage.setItem('zexaq_admin_coupon', JSON.stringify({
    code: (document.getElementById('cfg-coupon-code').value || 'ZEXAQ20').trim().toUpperCase(),
    discount: Number(document.getElementById('cfg-coupon-disc').value || 20)
  }));
  localStorage.setItem('zexaq_admin_store_links', JSON.stringify({
    playStoreUrl: document.getElementById('cfg-play-url').value.trim(),
    appStoreUrl: document.getElementById('cfg-ios-url').value.trim()
  }));
  const t = document.getElementById('saved-toast');
  t.style.display = 'block';
  setTimeout(() => { t.style.display = 'none'; }, 2200);
});

function refreshDashboard() {
  const aiOn = localStorage.getItem('zexaq_ai_1000_enabled') !== '0';
  document.getElementById('ai-cat-status').textContent = aiOn
    ? '✓ Active: 1,080+ AI Global Products Live on Store!'
    : 'AI Catalog Turned OFF (Showing Only Real/Seller Products)';

  const pending = JSON.parse(localStorage.getItem('zexaq_seller_submissions') || '[]');
  document.getElementById('seller-pend-count').textContent = pending.length + ' PENDING';
  document.getElementById('admin-seller-list').innerHTML = pending.length === 0
    ? '<p class="card-sub">No pending seller submissions right now.</p>'
    : pending.map((s, i) =>
      '<div class="row-item">' +
        '<img src="' + s.image + '" alt="" />' +
        '<div style="flex:1;min-width:0;">' +
          '<div style="font-size:12.5px;font-weight:800;">' + s.title + '</div>' +
          '<div style="font-size:10.5px;color:#686B78;">Seller: ' + s.sellerName + ' (' + s.sellerPhone + ') • ₹' + Math.round(s.usdPrice * 84.5) + '</div>' +
          '<div style="font-size:10px;color:#059669;font-weight:700;">Fulfillment: ' + s.fulfillment + '</div>' +
        '</div>' +
        '<button class="mini-btn btn-ok" onclick="approveSellerItem(' + i + ')">Approve</button>' +
        '<button class="mini-btn btn-del" onclick="rejectSellerItem(' + i + ')">Reject</button>' +
      '</div>'
    ).join('');

  const myProds = JSON.parse(localStorage.getItem('zexaq_custom_products') || '[]');
  document.getElementById('admin-my-prods').innerHTML = myProds.map((p, i) =>
    '<div class="row-item">' +
      '<img src="' + p.image + '" alt="" />' +
      '<div style="flex:1;min-width:0;">' +
        '<div style="font-size:12.5px;font-weight:800;">' + p.title + '</div>' +
        '<div style="font-size:11px;color:#059669;font-weight:800;">₹' + Math.round(p.usdPrice * 84.5) + '</div>' +
      '</div>' +
      '<button class="mini-btn btn-del" onclick="delCustomProd(' + i + ')">Delete</button>' +
    '</div>'
  ).join('');

  const pay = JSON.parse(localStorage.getItem('zexaq_admin_payment') || '{}');
  if (pay.upiId) document.getElementById('cfg-upi').value = pay.upiId;
  if (pay.externalLink) document.getElementById('cfg-ext-link').value = pay.externalLink;
  const cpn = JSON.parse(localStorage.getItem('zexaq_admin_coupon') || '{}');
  if (cpn.code) document.getElementById('cfg-coupon-code').value = cpn.code;
  if (cpn.discount) document.getElementById('cfg-coupon-disc').value = cpn.discount;
  const links = JSON.parse(localStorage.getItem('zexaq_admin_store_links') || '{}');
  if (links.playStoreUrl) document.getElementById('cfg-play-url').value = links.playStoreUrl;
  if (links.appStoreUrl) document.getElementById('cfg-ios-url').value = links.appStoreUrl;

  const orders = JSON.parse(localStorage.getItem('vexa_orders') || '[]');
  document.getElementById('admin-orders-box').innerHTML = orders.length === 0
    ? '<p class="card-sub">No customer orders yet.</p>'
    : orders.map(o =>
      '<div class="row-item" style="display:block;">' +
        '<div style="font-size:12px;font-weight:800;color:#3E140F;">#' + o.id + ' • ' + o.total + '</div>' +
        '<div style="font-size:11px;font-weight:700;">' + o.itemsSummary + '</div>' +
        '<div style="font-size:10.5px;color:#686B78;">' + o.name + ' (' + o.phone + ') — ' + o.address + '</div>' +
      '</div>'
    ).join('');
}
