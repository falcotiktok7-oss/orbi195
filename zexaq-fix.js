(function () {
  if (window.__zexaqFixLoaded) return;
  window.__zexaqFixLoaded = true;

  // 1. All-Rounder Error Catcher
  window.addEventListener('error', function (ev) {
    if (ev && ev.message && !String(ev.message).includes('ResizeObserver')) {
      console.error('ZEXAQ Error:', ev.message, 'Line:', ev.lineno);
    }
  });

  // 2. Permanent Multi-Currency Engine (Auto-Detect + Manual Override)
  const RATES = {
    INR: { symbol: '₹', rate: 84.5 },
    USD: { symbol: '$', rate: 1 },
    EUR: { symbol: '€', rate: 0.92 },
    GBP: { symbol: '£', rate: 0.79 },
    AED: { symbol: 'AED ', rate: 3.67 }
  };

  function getInitialCurrency() {
    const saved = localStorage.getItem('zexaq_selected_currency');
    if (saved && RATES[saved]) return saved;
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const auto = (tz.includes('Calcutta') || tz.includes('Kolkata')) ? 'INR' : 'USD';
    localStorage.setItem('zexaq_selected_currency', auto);
    return auto;
  }

  let activeCurrency = getInitialCurrency();

  function formatMoney(baseInr) {
    const meta = RATES[activeCurrency] || RATES.INR;
    const inr = Number(baseInr) || 0;
    if (activeCurrency === 'INR') return '₹' + Math.round(inr).toLocaleString('en-IN');
    return meta.symbol + ((inr / 84.5) * meta.rate).toFixed(2);
  }

  function refreshAllPrices(newCurr) {
    if (newCurr && RATES[newCurr]) {
      activeCurrency = newCurr;
      localStorage.setItem('zexaq_selected_currency', newCurr);
    }
    window.currentCurrency = activeCurrency;

    // Sync all currency dropdowns
    document.querySelectorAll('select').forEach(sel => {
      if (Array.from(sel.options).some(o => o.value === 'USD' || o.value === 'INR')) {
        sel.value = activeCurrency;
      }
    });

    // Update Product Cards
    const rawReal = JSON.parse(localStorage.getItem('zexaq_custom_products') || '[]');
    const seen = new Set();
    const list = rawReal.filter(it => {
      if (!it || !it.title) return false;
      const k = String(it.id || '') + '::' + String(it.title).toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }).map(it => {
      const baseInr = Number(it.inrPrice) || (Number(it.usdPrice) > 100 ? Number(it.usdPrice) : Math.round((Number(it.usdPrice) || 12) * 84.5));
      it.inrPrice = baseInr;
      return {
        ...it,
        price: formatMoney(baseInr),
        tag: it.sponsored ? 'SPONSORED' : (it.tag || '')
      };
    });

    const grid = document.getElementById('product-grid');
    if (grid && list.length) {
      grid.innerHTML = list.map(item => {
        const safeJson = JSON.stringify(item).replace(/'/g, "&apos;");
        const tagHtml = item.tag ? '<span style="position:absolute;top:8px;right:8px;z-index:5;padding:3px 8px;border-radius:6px;background:#D4AF37;color:#09090B;font-size:9px;font-weight:800;">' + item.tag + '</span>' : '';
        return '<div class="pin-card">' +
          '<div class="pin-img-box" style="position:relative;cursor:pointer;" onclick=\'openProductPage(' + safeJson + ')\'>' + tagHtml + '<img class="pin-img" src="' + item.image + '" alt="' + item.title + '" /></div>' +
          '<div class="pin-meta"><div class="pin-origin">' + (item.origin || 'ZEXAQ DIRECT') + '</div><div class="pin-title">' + item.title + '</div>' +
          '<div class="pin-bottom-row"><span class="pin-price">' + item.price + '</span>' +
          '<button class="cart-icon-btn" aria-label="Add to Cart" onclick=\'addToCart(' + safeJson + ', this)\'>' + (typeof CART_ICON_SVG !== 'undefined' ? CART_ICON_SVG : '+') + '</button></div></div>' +
        '</div>';
      }).join('');
    }

    // Update Cart Prices
    const cartList = JSON.parse(localStorage.getItem('vexa_cart') || '[]');
    let subInr = 0;
    cartList.forEach(it => {
      const q = Number(it.qty) || 1;
      const uInr = Number(it.inrPrice) || Math.round((Number(it.usdPrice) || 12) * 84.5);
      it.inrPrice = uInr;
      it.price = formatMoney(uInr);
      subInr += uInr * q;
    });
    localStorage.setItem('vexa_cart', JSON.stringify(cartList));
    const subEl = document.getElementById('cart-subtotal');
    const totEl = document.getElementById('cart-total');
    if (subEl) subEl.textContent = formatMoney(subInr);
    if (totEl) totEl.textContent = formatMoney(subInr);
  }

  window.changeCurrency = function (val) { refreshAllPrices(val); };

  function bindCurrencyDropdowns() {
    document.querySelectorAll('select').forEach(sel => {
      if (!sel.dataset.zxCurrBound && Array.from(sel.options).some(o => o.value === 'USD' || o.value === 'INR')) {
        sel.dataset.zxCurrBound = '1';
        sel.value = activeCurrency;
        sel.addEventListener('change', function (e) {
          refreshAllPrices(e.target.value);
        });
      }
    });
  }

  // 3. Clean Unified Country Code Styling
  function styleCountryDropdowns() {
    ['prof-country-code', 'cust-country-code'].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.style.cssText = 'height:46px;padding:0 12px;border-radius:12px;border:1px solid #e2e8f0;background:#f8fafc;color:#0f172a;font-size:13.5px;font-weight:700;outline:none;appearance:auto;';
      }
    });
  }

  // 4. Initialize After Page Load
  window.addEventListener('DOMContentLoaded', function () {
    bindCurrencyDropdowns();
    styleCountryDropdowns();
    setTimeout(function () {
      bindCurrencyDropdowns();
      refreshAllPrices(activeCurrency);
    }, 600);
  });
})();
