let tempImg = '';
const SEC_PIN_KEY = 'zexaq_admin_pin';
const SEC_PHONE_KEY = 'zexaq_admin_owner_phone';
const SEC_BIO_KEY = 'zexaq_admin_bio_id';

if (window.location.search.includes('reset=1')) {
  localStorage.removeItem(SEC_PIN_KEY);
  localStorage.removeItem(SEC_PHONE_KEY);
  localStorage.removeItem(SEC_BIO_KEY);
}

// 4-Tab Switcher
document.querySelectorAll('.a-nav-btn').forEach(btn => {
  btn.addEventListener('click', function() {
    document.querySelectorAll('.a-nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.admin-view').forEach(v => v.classList.remove('active'));
    this.classList.add('active');
    const target = document.getElementById('admin-tab-' + this.dataset.atab);
    if (target) target.classList.add('active');
  });
});

// Lock Now Button
document.getElementById('lock-vault-now-btn').addEventListener('click', function() {
  document.getElementById('admin-pin-inp').value = '';
  document.getElementById('pin-err').style.display = 'none';
  initVaultGate();
  document.getElementById('pin-gate').style.display = 'flex';
});

function initVaultGate() {
  const savedPhone = localStorage.getItem(SEC_PHONE_KEY) || '';
  const phoneInp = document.getElementById('owner-verify-phone');
  if (phoneInp) {
    phoneInp.style.display = savedPhone ? 'block' : 'none';
    phoneInp.value = '';
  }
  const bioId = localStorage.getItem(SEC_BIO_KEY);
  const bioBtn = document.getElementById('biometric-unlock-btn');
  if (bioBtn) {
    bioBtn.style.display = (bioId && window.PublicKeyCredential) ? 'block' : 'none';
  }
}
initVaultGate();

function openVaultSuccess() {
  document.getElementById('pin-gate').style.display = 'none';
  refreshDashboard();
}

// Unlock via PIN + Registered Owner Mobile Number
document.getElementById('unlock-admin-btn').addEventListener('click', function() {
  const enteredPin = (document.getElementById('admin-pin-inp').value || '').trim();
  const realPin = localStorage.getItem(SEC_PIN_KEY) || '7860';
  const savedPhone = localStorage.getItem(SEC_PHONE_KEY) || '';
  const enteredPhone = (document.getElementById('owner-verify-phone').value || '').replace(/[^0-9]/g, '');

  const phoneOk = !savedPhone || (enteredPhone === savedPhone);
  if (enteredPin === realPin && phoneOk) {
    openVaultSuccess();
  } else {
    document.getElementById('pin-err').textContent = !phoneOk ? 'Registered Mobile Mismatch' : 'Invalid Secret Access Code';
    document.getElementById('pin-err').style.display = 'block';
  }
});

// Unlock via Phone Fingerprint / Face ID (Real WebAuthn with rpId)
document.getElementById('biometric-unlock-btn').addEventListener('click', async function() {
  try {
    const rawIdB64 = localStorage.getItem(SEC_BIO_KEY);
    if (!rawIdB64) return;
    const rawId = Uint8Array.from(atob(rawIdB64), c => c.charCodeAt(0));
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    await navigator.credentials.get({
      publicKey: {
        challenge: challenge,
        rpId: window.location.hostname,
        allowCredentials: [{ id: rawId, type: 'public-key' }],
        userVerification: 'required',
        timeout: 60000
      }
    });
    openVaultSuccess();
  } catch (e) {
    document.getElementById('pin-err').textContent = 'Biometric failed • Use Secret Code';
    document.getElementById('pin-err').style.display = 'block';
  }
});

// Register Fingerprint / Face ID inside Security Tab
document.getElementById('register-bio-btn').addEventListener('click', async function() {
  const statusEl = document.getElementById('bio-status-text');
  if (!window.PublicKeyCredential) {
    statusEl.textContent = 'Device does not support WebAuthn Biometric.';
    return;
  }
  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const userId = new Uint8Array(16);
    crypto.getRandomValues(userId);

    const cred = await navigator.credentials.create({
      publicKey: {
        challenge: challenge,
        rp: { name: 'ZEXAQ Command Vault', id: window.location.hostname },
        user: { id: userId, name: 'owner@zexaq.com', displayName: 'ZEXAQ Owner' },
        pubKeyCredParams: [{ alg: -7, type: 'public-key' }, { alg: -257, type: 'public-key' }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
        timeout: 60000
      }
    });
    const b64 = btoa(String.fromCharCode(...new Uint8Array(cred.rawId)));
    localStorage.setItem(SEC_BIO_KEY, b64);
    statusEl.textContent = '✓ Fingerprint / Face ID Active on This Phone!';
  } catch (e) {
    statusEl.textContent = 'Biometric prompt cancelled or phone lock not set.';
  }
});

// Save Custom Secret PIN & Owner Mobile Number
document.getElementById('sec-owner-phone').addEventListener('input', function() {
  this.value = this.value.replace(/[^0-9]/g, '');
});

document.getElementById('save-security-btn').addEventListener('click', function() {
  const newPhone = (document.getElementById('sec-owner-phone').value || '').replace(/[^0-9]/g, '');
  const newPin = (document.getElementById('sec-new-pin').value || '').trim();
  const toast = document.getElementById('sec-saved-toast');

  if (newPhone.length === 10) {
    localStorage.setItem(SEC_PHONE_KEY, newPhone);
  } else if (newPhone.length === 0) {
    localStorage.removeItem(SEC_PHONE_KEY);
  } else {
    toast.textContent = 'Please enter valid 10-digit mobile number!';
    toast.style.color = '#DC2626';
    toast.style.display = 'block';
    return;
  }

  if (newPin.length >= 4) {
    localStorage.setItem(SEC_PIN_KEY, newPin);
    document.getElementById('sec-new-pin').value = '';
  }

  toast.textContent = '✓ Security Updated Successfully!';
  toast.style.color = '#059669';
  toast.style.display = 'block';
  setTimeout(() => { toast.style.display = 'none'; }, 2400);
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

document.getElementById('add-prod-form').addEventListener('submit', function(e) {
  e.preventDefault();
  const priceInr = Number(document.getElementById('p-price-inr').value || 0);
  const mrpInr = Number(document.getElementById('p-mrp-inr').value || 0);
  const tagVal = document.getElementById('p-tag').value;
  const fallbackImg = 'https://dummyjson.com';
  const imgUrl = tempImg || document.getElementById('p-photo-url').value.trim() || fallbackImg;
  const list = JSON.parse(localStorage.getItem('zexaq_custom_products') || '[]');
  list.unshift({
    id: 'real-' + Date.now(),
    title: document.getElementById('p-title').value.trim(),
    usdPrice: Number((priceInr / 84.5).toFixed(2)),
    usdComparePrice: mrpInr > priceInr ? Number((mrpInr / 84.5).toFixed(2)) : 0,
    category: document.getElementById('p-cat').value,
    tag: tagVal,
    sponsored: tagVal === 'SPONSORED',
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

window.toggleSponsorProd = function(idx) {
  const list = JSON.parse(localStorage.getItem('zexaq_custom_products') || '[]');
  if (!list[idx]) return;
  const isSp = !list[idx].sponsored;
  list[idx].sponsored = isSp;
  list[idx].tag = isSp ? 'SPONSORED' : '';
  if (isSp) {
    const item = list.splice(idx, 1)[0];
    list.unshift(item);
  }
  localStorage.setItem('zexaq_custom_products', JSON.stringify(list));
  refreshDashboard();
};

window.delCustomProd = function(idx) {
  const list = JSON.parse(localStorage.getItem('zexaq_custom_products') || '[]');
  list.splice(idx, 1);
  localStorage.setItem('zexaq_custom_products', JSON.stringify(list));
  refreshDashboard();
};

window.approveSellerItem = function(idx, makeSponsored) {
  const pending = JSON.parse(localStorage.getItem('zexaq_seller_submissions') || '[]');
  const item = pending.splice(idx, 1)[0];
  if (item) {
    const live = JSON.parse(localStorage.getItem('zexaq_custom_products') || '[]');
    live.unshift({
      ...item,
      id: 'seller-' + Date.now(),
      sponsored: !!makeSponsored,
      tag: makeSponsored ? 'SPONSORED' : 'VERIFIED SELLER'
    });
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
    commissionPct: Number(document.getElementById('cfg-commission').value || 15),
    adFeeInr: Number(document.getElementById('cfg-ad-fee').value || 199),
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
  const savedPhone = localStorage.getItem(SEC_PHONE_KEY) || '';
  document.getElementById('sec-owner-phone').value = savedPhone;
  document.getElementById('bio-status-text').textContent = localStorage.getItem(SEC_BIO_KEY)
    ? '✓ Fingerprint / Face ID Active on This Phone!'
    : 'Status: Ready to Register Biometric';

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
        '</div>' +
        '<button class="mini-btn btn-ok" onclick="approveSellerItem(' + i + ', false)">Approve</button>' +
        '<button class="mini-btn" style="background:#FEF08A;color:#713F12;" onclick="approveSellerItem(' + i + ', true)">★ Sponsor</button>' +
        '<button class="mini-btn btn-del" onclick="rejectSellerItem(' + i + ')">✕</button>' +
      '</div>'
    ).join('');

  const myProds = JSON.parse(localStorage.getItem('zexaq_custom_products') || '[]');
  document.getElementById('admin-my-prods').innerHTML = myProds.map((p, i) =>
    '<div class="row-item">' +
      '<img src="' + p.image + '" alt="" />' +
      '<div style="flex:1;min-width:0;">' +
        '<div style="font-size:12.5px;font-weight:800;">' + p.title + '</div>' +
        '<div style="font-size:11px;color:#059669;font-weight:800;">₹' + Math.round(p.usdPrice * 84.5) + (p.sponsored ? ' • ★ SPONSORED' : '') + '</div>' +
      '</div>' +
      '<button class="mini-btn" style="background:#FEF08A;color:#713F12;" onclick="toggleSponsorProd(' + i + ')">' + (p.sponsored ? 'Unboost' : '★ Boost') + '</button>' +
      '<button class="mini-btn btn-del" onclick="delCustomProd(' + i + ')">Del</button>' +
    '</div>'
  ).join('');

  const pay = JSON.parse(localStorage.getItem('zexaq_admin_payment') || '{}');
  if (pay.upiId) document.getElementById('cfg-upi').value = pay.upiId;
  if (pay.commissionPct) document.getElementById('cfg-commission').value = pay.commissionPct;
  if (pay.adFeeInr) document.getElementById('cfg-ad-fee').value = pay.adFeeInr;
  if (pay.externalLink) document.getElementById('cfg-ext-link').value = pay.externalLink;
  const cpn = JSON.parse(localStorage.getItem('zexaq_admin_coupon') || '{}');
  if (cpn.code) document.getElementById('cfg-coupon-code').value = cpn.code;
  if (cpn.discount) document.getElementById('cfg-coupon-disc').value = cpn.discount;
  const links = JSON.parse(localStorage.getItem('zexaq_admin_store_links') || '{}');
  if (links.playStoreUrl) document.getElementById('cfg-play-url').value = links.playStoreUrl;
  if (links.appStoreUrl) document.getElementById('cfg-ios-url').value = links.appStoreUrl;

  const commRate = Number(pay.commissionPct || 15);
  const orders = JSON.parse(localStorage.getItem('vexa_orders') || '[]');
  document.getElementById('admin-orders-box').innerHTML = orders.length === 0
    ? '<p class="card-sub">No customer orders yet.</p>'
    : orders.map(o => {
        const amtNum = Number(o.inrAmount || String(o.total || o.amount || '0').replace(/[^0-9.]/g, '') || 0);
        const yourProfit = Math.round((amtNum * commRate) / 100);
        const totalLabel = o.total || o.amount || ('₹' + amtNum);
        const itemsLabel = o.itemsSummary || (Array.isArray(o.items) ? o.items.map(x => x.title).join(', ') : 'ZEXAQ Order');
        return '<div class="row-item" style="display:block;">' +
          '<div style="font-size:12px;font-weight:800;color:#3E140F;">#' + (o.id || 'ORD') + ' • ' + totalLabel + ' <span style="color:#059669;">(Your ' + commRate + '% Profit: ₹' + yourProfit + ')</span></div>' +
          '<div style="font-size:11px;font-weight:700;margin-top:2px;">' + itemsLabel + '</div>' +
          '<div style="font-size:10.5px;color:#686B78;margin-top:2px;">' + (o.name || 'Buyer') + ' (' + (o.phone || 'Verified') + ') — ' + (o.address || '') + '</div>' +
        '</div>';
      }).join('');
}
