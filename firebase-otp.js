/* === ZEXAQ REAL SMS OTP & MULTI-DEVICE CLOUD SECURITY SYNC === */
const ZEXAQ_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyD_B_ws17268EXL9ZwScUyJeZ3fiHrGz_U',
  authDomain: 'zexaq-store' + '.firebaseapp.com',
  databaseURL: 'https://' + 'zexaq-store-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'zexaq-store',
  storageBucket: 'zexaq-store' + '.firebasestorage.app',
  messagingSenderId: '998108693978',
  appId: '1:998108693978:web:7bcea8b79a0884e9fb2ce3'
};

let firebaseSmsConfirmation = null;
let firebaseRecaptchaVerifier = null;

function loadScriptOnce(src) {
  return new Promise((resolve) => {
    const s = document.createElement('script');
    s.src = src;
    s.onload = resolve;
    s.onerror = resolve;
    document.head.appendChild(s);
  });
}

(async function initZexaqCloudEngine() {
  const cdnBase = 'https://www.' + 'gstatic.' + 'com/firebasejs/10.12.2/';
  if (typeof firebase === 'undefined') {
    await loadScriptOnce(cdnBase + 'firebase-app-compat.js');
    await loadScriptOnce(cdnBase + 'firebase-auth-compat.js');
    await loadScriptOnce(cdnBase + 'firebase-database-compat.js');
  }
  if (typeof firebase === 'undefined') return;

  if (!firebase.apps.length) firebase.initializeApp(ZEXAQ_FIREBASE_CONFIG);
  const auth = firebase.auth();
  const db = firebase.database();

  db.ref('zexaq_vault_security').on('value', (snap) => {
    const data = snap.val();
    if (!data) return;
    if (data.pin) localStorage.setItem('zexaq_admin_pin', data.pin);
    if (data.phonesJson) localStorage.setItem('zexaq_admin_phones_list', data.phonesJson);
    if (data.facesJson) localStorage.setItem('zexaq_admin_faces_list', data.facesJson);
    if (data.totpSecret) localStorage.setItem('zexaq_admin_totp_secret', data.totpSecret);
    if (data.gmail) localStorage.setItem('zexaq_admin_owner_gmail', data.gmail);
    if (typeof initVaultGate === 'function') initVaultGate();
    if (typeof renderSecurityLists === 'function') renderSecurityLists();
  });

  window.pushSecurityToCloud = function() {
    db.ref('zexaq_vault_security').set({
      pin: localStorage.getItem('zexaq_admin_pin') || '7860',
      phonesJson: localStorage.getItem('zexaq_admin_phones_list') || '[]',
      facesJson: localStorage.getItem('zexaq_admin_faces_list') || '[]',
      totpSecret: localStorage.getItem('zexaq_admin_totp_secret') || '',
      gmail: localStorage.getItem('zexaq_admin_owner_gmail') || '',
      updatedAt: Date.now()
    });
  };

  window.triggerRealFirebasePhoneOtp = async function(fullPhoneWithCode) {
    try {
      if (!firebaseRecaptchaVerifier) {
        firebaseRecaptchaVerifier = new firebase.auth.RecaptchaVerifier('firebase-recaptcha-box', {
          size: 'invisible'
        });
      }
      firebaseSmsConfirmation = await auth.signInWithPhoneNumber(fullPhoneWithCode, firebaseRecaptchaVerifier);
      return true;
    } catch (err) {
      alert(
        'EXACT FIREBASE DIAGNOSTIC:\n' +
        'Error Code: ' + (err.code || 'none') + '\n' +
        'Message: ' + (err.message || err) + '\n' +
        'Key Used: ' + ZEXAQ_FIREBASE_CONFIG.apiKey + '\n' +
        'Domain: ' + ZEXAQ_FIREBASE_CONFIG.authDomain
      );
      throw err;
    }
  };

  window.verifyRealFirebasePhoneOtp = async function(sixDigitCode) {
    if (!firebaseSmsConfirmation) return false;
    try {
      await firebaseSmsConfirmation.confirm(sixDigitCode);
      firebaseSmsConfirmation = null;
      return true;
    } catch (e) {
      return false;
    }
  };
})();

/* === REAL GMAIL EMAIL OTP ENGINE (EMAILJS - 100% FREE & LIVE) === */
const ZEXAQ_EMAILJS_CFG = {
  serviceId: 'service_o6oxqlk',
  templateId: 'template_sgth28t',
  publicKey: 'pQyMOboIxYvWIaeZE'
};

let activeGmailOtpCode = '';
let activeGmailOtpExpiry = 0;

window.triggerRealGmailOtp = async function(targetGmail) {
  const email = (targetGmail || localStorage.getItem('zexaq_admin_owner_gmail') || '').trim();
  if (!email || !email.includes('@')) {
    throw new Error('Save your Owner Gmail first!');
  }

  const randomOtp = String(Math.floor(100000 + Math.random() * 900000));
  const expDate = new Date(Date.now() + 15 * 60 * 1000);
  const expText = expDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const apiUrl = 'https://api.' + 'emailjs.' + 'com/api/v1.0/email/send';

  const res = await fetch(apiUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      service_id: ZEXAQ_EMAILJS_CFG.serviceId,
      template_id: ZEXAQ_EMAILJS_CFG.templateId,
      user_id: ZEXAQ_EMAILJS_CFG.publicKey,
      template_params: {
        email: email,
        passcode: randomOtp,
        time: expText
      }
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(errText || 'EmailJS send failed');
  }

  activeGmailOtpCode = randomOtp;
  activeGmailOtpExpiry = Date.now() + 15 * 60 * 1000;
  return email;
};

window.verifyRealGmailOtp = function(enteredSixDigits) {
  const clean = (enteredSixDigits || '').trim();
  if (!activeGmailOtpCode || Date.now() > activeGmailOtpExpiry) return false;
  if (clean === activeGmailOtpCode) {
    activeGmailOtpCode = '';
    activeGmailOtpExpiry = 0;
    return true;
  }
  return false;
};

/* === LIVE CLOUD BRIDGE: BANK/ADS SETTINGS + 1000+ REAL PRODUCTS + ORDERS & TRACKING === */
(function initZexaqMarketplaceCloudSync() {
  const waitFb = setInterval(() => {
    if (typeof firebase === 'undefined' || !firebase.apps || !firebase.apps.length) return;
    clearInterval(waitFb);
    const db = firebase.database();

    // 1. Live Real Products (Single + 1,000+ Bulk + Sponsored Ads)
    db.ref('zexaq_products').on('value', (snap) => {
      const val = snap.val();
      if (Array.isArray(val)) {
        localStorage.setItem('zexaq_custom_products', JSON.stringify(val));
        if (typeof refreshDashboard === 'function') refreshDashboard();
        if (typeof renderProducts === 'function') renderProducts();
      }
    });

    window.pushProductsToCloud = function(list) {
      db.ref('zexaq_products').set(Array.isArray(list) ? list : []);
    };

    // 2. Live Seller Submissions
    db.ref('zexaq_seller_submissions').on('value', (snap) => {
      const val = snap.val();
      if (Array.isArray(val)) {
        localStorage.setItem('zexaq_seller_submissions', JSON.stringify(val));
        if (typeof refreshDashboard === 'function') refreshDashboard();
      }
    });

    window.pushSellerSubsToCloud = function(list) {
      db.ref('zexaq_seller_submissions').set(Array.isArray(list) ? list : []);
    };

    // 3. Live Customer Orders & Courier Tracking Status
    db.ref('zexaq_orders').on('value', (snap) => {
      const val = snap.val();
      if (Array.isArray(val)) {
        localStorage.setItem('vexa_orders', JSON.stringify(val));
        if (typeof refreshDashboard === 'function') refreshDashboard();
        if (typeof renderOrders === 'function') renderOrders();
      }
    });

    window.pushOrdersToCloud = function(list) {
      db.ref('zexaq_orders').set(Array.isArray(list) ? list : []);
    };

    // 4. Live Bank UPI, Commission %, Coupon, Brand URL/Email & App Store Links
    db.ref('zexaq_store_settings').on('value', (snap) => {
      const cfg = snap.val();
      if (!cfg) return;
      if (cfg.payment) localStorage.setItem('zexaq_admin_payment', JSON.stringify(cfg.payment));
      if (cfg.coupon) localStorage.setItem('zexaq_admin_coupon', JSON.stringify(cfg.coupon));
      if (cfg.links) localStorage.setItem('zexaq_admin_store_links', JSON.stringify(cfg.links));
      if (cfg.brand) localStorage.setItem('zexaq_admin_brand', JSON.stringify(cfg.brand));
      if (typeof refreshDashboard === 'function') refreshDashboard();
      if (typeof applyAdminStoreLinks === 'function') applyAdminStoreLinks();
    });

    window.pushStoreSettingsToCloud = function() {
      db.ref('zexaq_store_settings').set({
        payment: JSON.parse(localStorage.getItem('zexaq_admin_payment') || '{}'),
        coupon: JSON.parse(localStorage.getItem('zexaq_admin_coupon') || '{}'),
        links: JSON.parse(localStorage.getItem('zexaq_admin_store_links') || '{}'),
        brand: JSON.parse(localStorage.getItem('zexaq_admin_brand') || '{}'),
        updatedAt: Date.now()
      });
    };

    // 5. Live Verified Customer Product Reviews (From Thanks.html & Storefront)
    db.ref('zexaq_reviews').on('value', (snap) => {
      const val = snap.val();
      if (Array.isArray(val)) {
        localStorage.setItem('zexaq_product_reviews', JSON.stringify(val));
        if (typeof renderProducts === 'function') renderProducts();
      }
    });

    window.pushReviewsToCloud = function(list) {
      db.ref('zexaq_reviews').set(Array.isArray(list) ? list : []);
    };
  }, 300);
})();
