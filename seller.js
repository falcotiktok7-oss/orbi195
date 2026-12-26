let sellerImgData = '';

document.getElementById('s-phone').addEventListener('input', function() {
  this.value = this.value.replace(/[^0-9+]/g, '');
});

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
  const fallbackImg = 'https://dummyjson.com';
  const imgUrl = sellerImgData || document.getElementById('sp-url').value.trim() || fallbackImg;

  const pending = JSON.parse(localStorage.getItem('zexaq_seller_submissions') || '[]');
  pending.unshift({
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
    images: [imgUrl]
  });
  localStorage.setItem('zexaq_seller_submissions', JSON.stringify(pending));
  sellerImgData = '';
  this.reset();
  const toast = document.getElementById('sp-toast');
  toast.style.display = 'block';
  setTimeout(() => { toast.style.display = 'none'; }, 3000);
  loadSellerStudio();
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

  const pending = JSON.parse(localStorage.getItem('zexaq_seller_submissions') || '[]');
  const approved = JSON.parse(localStorage.getItem('zexaq_custom_products') || '[]').filter(p => String(p.id || '').startsWith('seller-'));

  document.getElementById('stat-live-count').textContent = approved.length;
  document.getElementById('stat-pend-count').textContent = pending.length;

  const box = document.getElementById('seller-my-items');
  const allHtml = [
    ...approved.map(p =>
      '<div class="prod-row"><img src="' + p.image + '" alt="" /><div style="flex:1;min-width:0;"><div style="font-size:12.5px;font-weight:800;">' + p.title + '</div><div style="font-size:11px;color:#059669;font-weight:800;">₹' + Math.round(p.usdPrice * 84.5) + ' • LIVE ON STORE ✓</div></div></div>'
    ),
    ...pending.map(p =>
      '<div class="prod-row"><img src="' + p.image + '" alt="" /><div style="flex:1;min-width:0;"><div style="font-size:12.5px;font-weight:800;">' + p.title + '</div><div style="font-size:11px;color:#D97706;font-weight:800;">₹' + Math.round(p.usdPrice * 84.5) + ' • PENDING ADMIN APPROVAL</div></div></div>'
    )
  ].join('');

  box.innerHTML = allHtml || '<p style="font-size:12px;color:#686B78;margin-top:8px;">No products listed yet. Submit your first product above!</p>';
}

loadSellerStudio();

