let sellerImgData = '';
let activeBoostTarget = null;

document.getElementById('sp-file').addEventListener('change', function() {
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
      sellerImgData = c.toDataURL('image/jpeg', 0.8);
    };
    img.src = e.target.result;
  };
  r.readAsDataURL(this.files[0]);
});

document.getElementById('seller-account-form').addEventListener('submit', function(e) {
  e.preventDefault();
  const acc = {
    brand: document.getElementById('s-brand').value.trim(),
    phone: document.getElementById('s-phone').value.trim(),
    upi: document.getElementById('s-upi').value.trim(),
    pickup: document.getElementById('s-pickup').value.trim()
  };
  localStorage.setItem('zexaq_seller_account', JSON.stringify(acc));
  loadSellerStudio();
});

document.getElementById('seller-prod-form').addEventListener('submit', function(e) {
  e.preventDefault();
  const acc = JSON.parse(localStorage.getItem('zexaq_seller_account') || '{}');
  const brandName = acc.brand || 'ZEXAQ Partner';
  const priceInr = Number(document.getElementById('sp-price').value || 0);
  const mrpInr = Number(document.getElementById('sp-mrp').value || 0);
  const fallbackImg = "data:image/svg+xml;utf8,<svg xmlns='http://w3.org' width='500' height='500' viewBox='0 0 500 500'><rect width='500' height='500' fill='%23121216'/><rect x='24' y='24' width='452' height='452' rx='28' fill='none' stroke='%23d4af37' stroke-opacity='0.35' stroke-width='2'/><text x='250' y='242' text-anchor='middle' fill='%23d4af37' font-family='sans-serif' font-size='28' font-weight='800' letter-spacing='6'>ZEXAQ</text><text x='250' y='278' text-anchor='middle' fill='%2394a3b8' font-family='sans-serif' font-size='14' letter-spacing='3'>WORLDWIDE DIRECT</text></svg>";
  const imgUrl = sellerImgData || document.getElementById('sp-url').value.trim() || fallbackImg;

  const newItem = {
    id: 'seller-' + Date.now(),
    sellerName: brandName,
    sellerPhone: acc.phone || 'Verified Partner',
    sellerUpi: acc.upi || '',
    pickupAddress: acc.pickup || '',
    title: document.getElementById('sp-title').value.trim(),
    usdPrice: Number((priceInr / 84.5).toFixed(2)),
    usdComparePrice: mrpInr > priceInr ? Number((mrpInr / 84.5).toFixed(2)) : 0,
    category: document.getElementById('sp-cat').value,
    fulfillment: document.getElementById('sp-fulfill').value,
    origin: brandName.toUpperCase() + ' • VERIFIED SELLER',
    rating: 4.9,
    description: document.getElementById('sp-desc').value.trim(),
    image: imgUrl,
    images: [imgUrl],
    sponsored: false,
    boostUtr: '',
    boostPaid: false
  };

  const payCfg = JSON.parse(localStorage.getItem('zexaq_admin_payment') || '{}');
  if (payCfg.autoApproveSellers) {
    const live = JSON.parse(localStorage.getItem('zexaq_custom_products') || '[]');
    live.unshift({ ...newItem, tag: 'VERIFIED SELLER' });
    localStorage.setItem('zexaq_custom_products', JSON.stringify(live));
    if (typeof window.pushProductsToCloud === 'function') window.pushProductsToCloud(live);
  } else {
    const pending = JSON.parse(localStorage.getItem('zexaq_seller_submissions') || '[]');
    pending.unshift(newItem);
    localStorage.setItem('zexaq_seller_submissions', JSON.stringify(pending));
    if (typeof window.pushSellerSubsToCloud === 'function') window.pushSellerSubsToCloud(pending);
  }

  sellerImgData = '';
  this.reset();
  const toast = document.getElementById('sp-toast');
  toast.textContent = payCfg.autoApproveSellers
    ? '✓ Published Live Instantly! Want Top #1 Rank? Tap Boost below & pay Ad Fee.'
    : '✓ Submitted! Once approved by ZEXAQ Admin, it goes live globally.';
  toast.style.display = 'block';
  setTimeout(() => { toast.style.display = 'none'; }, 3500);
  loadSellerStudio();
});

window.openSellerBoostModal = function(sourceType, prodId, prodTitle) {
  const payCfg = JSON.parse(localStorage.getItem('zexaq_admin_payment') || '{}');
  const adminUpi = payCfg.upiId || 'zexaqstore@upi';
  const adFee = Number(payCfg.adFeeInr || 199);
  activeBoostTarget = { sourceType: sourceType, prodId: prodId };

  document.getElementById('boost-prod-name').textContent = 'Product: ' + prodTitle;
  document.getElementById('boost-fee-text').textContent = 'Pay ₹' + adFee + '/week Ad Fee to ' + adminUpi + ' and enter your 12-digit UTR below.';

  const upiUri = 'upi://pay?pa=' + encodeURIComponent(adminUpi) + '&pn=' + encodeURIComponent('ZEXAQ Ads') + '&am=' + adFee + '&cu=INR&tn=' + encodeURIComponent('ZEXAQ Boost ' + prodId);
  document.getElementById('boost-upi-pay-link').href = upiUri;
  document.getElementById('boost-upi-qr').src = 'https://api.' + 'qrserver.' + 'com/v1/create-qr-code/?size=200x200&data=' + encodeURIComponent(upiUri);
  document.getElementById('boost-utr-inp').value = '';
  document.getElementById('boost-msg').textContent = '';

  const box = document.getElementById('seller-boost-box');
  box.style.display = 'block';
  box.scrollIntoView({ behavior: 'smooth' });
};

document.getElementById('close-boost-box-btn')?.addEventListener('click', function() {
  document.getElementById('seller-boost-box').style.display = 'none';
});

document.getElementById('submit-boost-utr-btn')?.addEventListener('click', function() {
  const utr = (document.getElementById('boost-utr-inp').value || '').replace(/[^0-9]/g, '');
  const msg = document.getElementById('boost-msg');
  if (utr.length !== 12) {
    msg.style.color = '#DC2626';
    msg.textContent = 'Blocked: Enter a valid 12-digit UPI UTR / Transaction Number!';
    return;
  }
  if (!activeBoostTarget) return;

  const key = activeBoostTarget.sourceType === 'live' ? 'zexaq_custom_products' : 'zexaq_seller_submissions';
  const list = JSON.parse(localStorage.getItem(key) || '[]');
  const idx = list.findIndex(x => String(x.id) === String(activeBoostTarget.prodId));
  if (idx >= 0) {
    list[idx].boostUtr = utr;
    list[idx].boostPaid = true;
    localStorage.setItem(key, JSON.stringify(list));
    if (key === 'zexaq_custom_products' && typeof window.pushProductsToCloud === 'function') {
      window.pushProductsToCloud(list);
    } else if (typeof window.pushSellerSubsToCloud === 'function') {
      window.pushSellerSubsToCloud(list);
    }
  }

  msg.style.color = '#059669';
  msg.textContent = '✓ UTR #' + utr + ' Submitted! Top #1 Sponsor badge activates as soon as Admin verifies payment.';
  setTimeout(() => {
    document.getElementById('seller-boost-box').style.display = 'none';
    loadSellerStudio();
  }, 1500);
});

function loadSellerStudio() {
  const acc = JSON.parse(localStorage.getItem('zexaq_seller_account') || '{}');
  if (acc.brand) {
    document.getElementById('s-brand').value = acc.brand;
    document.getElementById('s-phone').value = acc.phone || '';
    document.getElementById('s-upi').value = acc.upi || '';
    document.getElementById('s-pickup').value = acc.pickup || '';
    document.getElementById('seller-welcome-title').textContent = acc.brand + ' Dashboard';
  }

  const payCfg = JSON.parse(localStorage.getItem('zexaq_admin_payment') || '{}');
  const adFee = Number(payCfg.adFeeInr || 199);
  const pending = JSON.parse(localStorage.getItem('zexaq_seller_submissions') || '[]');
  const approved = JSON.parse(localStorage.getItem('zexaq_custom_products') || '[]').filter(p => String(p.id || '').startsWith('seller-'));

  document.getElementById('stat-live-count').textContent = approved.length;
  document.getElementById('stat-pend-count').textContent = pending.length;

  const box = document.getElementById('seller-my-items');
  box.innerHTML = '';
  const combined = approved.map(p => ({ ...p, _src: 'live' })).concat(pending.map(p => ({ ...p, _src: 'pend' })));

  if (combined.length === 0) {
    const emptyP = document.createElement('p');
    emptyP.style.cssText = 'font-size:12px;color:#686B78;margin-top:8px;';
    emptyP.textContent = 'No products listed yet. Submit your first item above!';
    box.appendChild(emptyP);
    return;
  }

  combined.forEach(p => {
    const row = document.createElement('div');
    row.className = 'prod-row';
    const img = document.createElement('img');
    img.src = p.image;
    const mid = document.createElement('div');
    mid.style.cssText = 'flex:1;min-width:0;font-size:11.5px;font-weight:700;';
    const statusTxt = p.sponsored
      ? ' • ★ SPONSORED LIVE'
      : (p.boostPaid ? (' • UTR #' + p.boostUtr + ' (Verifying)') : (p._src === 'live' ? ' • Live' : ' • Pending Approval'));
    mid.textContent = p.title + ' • ₹' + Math.round(p.usdPrice * 84.5) + statusTxt;

    row.appendChild(img);
    row.appendChild(mid);

    if (!p.sponsored && !p.boostPaid) {
      const boostBtn = document.createElement('button');
      boostBtn.type = 'button';
      boostBtn.className = 'mini-btn';
      boostBtn.style.cssText = 'background:#FEF08A;color:#713F12;padding:6px 10px;border-radius:10px;border:none;font-weight:800;font-size:10.5px;cursor:pointer;';
      boostBtn.textContent = '★ Boost ₹' + adFee;
      boostBtn.onclick = () => window.openSellerBoostModal(p._src, p.id, p.title);
      row.appendChild(boostBtn);
    }
    box.appendChild(row);
  });
}

setInterval(() => {
  if (document.activeElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) return;
  loadSellerStudio();
}, 3000);

loadSellerStudio();

/* === AMAZON-STYLE VARIANT BUILDER & 100+ BULK CSV UPLOAD FOR SELLER PORTAL === */
(function initAmazonSellerTools() {
  const form = document.getElementById('seller-upload-form') || document.querySelector('form');
  if (!form || document.getElementById('zx-variant-builder')) return;

  const box = document.createElement('div');
  box.id = 'zx-variant-builder';
  box.style.cssText = 'margin:14px 0;padding:14px;border-radius:14px;background:rgba(212,175,55,0.06);border:1px solid rgba(212,175,55,0.28);';
  box.innerHTML = `
    <div style="font-size:12px;font-weight:800;color:#d4af37;letter-spacing:0.6px;margin-bottom:8px;">PRODUCT VARIATIONS (OPTIONAL — AMAZON STYLE)</div>
    <select id="zx-var-theme" style="width:100%;padding:10px;border-radius:10px;background:#09090b;color:#fff;border:1px solid rgba(255,255,255,0.14);font-size:13px;margin-bottom:8px;">
      <option value="">No Variations (Single Item — e.g. Charger, Book)</option>
      <option value="Select Storage">Storage Capacity (e.g. 64GB, 128GB)</option>
      <option value="Select Color">Color (e.g. Midnight Black, Titanium Gold)</option>
      <option value="Select Size">Size (e.g. S, M, L, XL or UK 8, UK 9)</option>
      <option value="Select Wattage">Wattage / Power (e.g. 20W, 65W)</option>
    </select>
    <input id="zx-var-values" type="text" placeholder="Type exact available options separated by comma..." style="display:none;width:100%;padding:10px;border-radius:10px;background:#09090b;color:#fff;border:1px solid rgba(255,255,255,0.14);font-size:13px;">
    <div style="margin-top:12px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.08);display:flex;gap:8px;flex-wrap:wrap;">
      <button type="button" id="zx-dl-csv" style="flex:1;padding:9px;border-radius:10px;border:1px solid rgba(212,175,55,0.4);background:transparent;color:#d4af37;font-size:12px;font-weight:700;cursor:pointer;">⬇ Sample CSV (100 Products)</button>
      <label style="flex:1;padding:9px;border-radius:10px;background:#d4af37;color:#09090b;font-size:12px;font-weight:800;text-align:center;cursor:pointer;">⬆ Bulk Upload CSV<input id="zx-up-csv" type="file" accept=".csv" style="display:none;"></label>
    </div>
  `;

  const submitBtn = form.querySelector('button[type="submit"]');
  if (submitBtn) form.insertBefore(box, submitBtn);
  else form.appendChild(box);

  const themeSel = document.getElementById('zx-var-theme');
  const valInp = document.getElementById('zx-var-values');
  themeSel.onchange = () => { valInp.style.display = themeSel.value ? 'block' : 'none'; };

  // Attach chosen theme + values to newly saved products
  form.addEventListener('submit', () => {
    const theme = themeSel.value;
    const vals = theme ? valInp.value.split(',').map(s => s.trim()).filter(Boolean) : [];
    setTimeout(() => {
      const list = JSON.parse(localStorage.getItem('zexaq_custom_products') || '[]');
      if (list.length) {
        list[0].variantTheme = theme;
        list[0].variants = vals;
        localStorage.setItem('zexaq_custom_products', JSON.stringify(list));
        if (typeof window.pushProductsToCloud === 'function') window.pushProductsToCloud(list);
      }
    }, 150);
  });

  // Download Sample CSV Template
  document.getElementById('zx-dl-csv').onclick = () => {
    const csv = 'title,category,usdPrice,image,variantTheme,variants\n' +
      'ZEXAQ 65W GaN Fast Charger,Electronics,14.99,,,\n' +
      'ZEXAQ Titanium Smartwatch,Watches,49.99,Select Color,"Obsidian Black, Champagne Gold"\n';
    const a = document.createElement('a');
    a.href = 'data:text/csv;charset=utf-8,' + encodeURIComponent(csv);
    a.download = 'zexaq_bulk_products_template.csv';
    a.click();
  };

  // Bulk Upload 100+ Products from CSV
  document.getElementById('zx-up-csv').onchange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const lines = String(reader.result || '').split(/\r?\n/).slice(1).filter(Boolean);
      const existing = JSON.parse(localStorage.getItem('zexaq_custom_products') || '[]');
      const fallbackSvg = "data:image/svg+xml;utf8,<svg xmlns='http://w3.org' width='400' height='400'><rect width='400' height='400' fill='%23121216'/><text x='200' y='205' text-anchor='middle' fill='%23d4af37' font-family='sans-serif' font-size='22' font-weight='800'>ZEXAQ</text></svg>";
      let added = 0;
      lines.forEach((line, idx) => {
        const cols = line.match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g) || line.split(',');
        const title = (cols[0] || '').replace(/^"|"$/g, '').trim();
        if (!title) return;
        const category = (cols[1] || 'General').replace(/^"|"$/g, '').trim();
        const usdPrice = Number((cols[2] || '15').replace(/[^\d.]/g, '')) || 15;
        const image = (cols[3] || '').replace(/^"|"$/g, '').trim() || fallbackSvg;
        const variantTheme = (cols[4] || '').replace(/^"|"$/g, '').trim();
        const rawVars = (cols[5] || '').replace(/^"|"$/g, '').trim();
        existing.unshift({
          id: 'ZX-BULK-' + Date.now() + '-' + idx,
          title, category, usdPrice, image,
          variantTheme,
          variants: rawVars ? rawVars.split(',').map(s => s.trim()).filter(Boolean) : [],
          origin: 'ZEXAQ VERIFIED SELLER'
        });
        added++;
      });
      localStorage.setItem('zexaq_custom_products', JSON.stringify(existing));
      if (typeof window.pushProductsToCloud === 'function') window.pushProductsToCloud(existing);
      alert(added + ' products uploaded to ZEXAQ Marketplace & synced to Cloud!');
    };
    reader.readAsText(file);
  };
})();
