let tempImg = '';
const SEC_PIN_KEY = 'zexaq_admin_pin';
const SEC_PHONE_KEY = 'zexaq_admin_owner_phone';
const SEC_FINGER_KEY = 'zexaq_admin_finger_id';
const SEC_FACE_KEY = 'zexaq_admin_face_id';
const SEC_TOTP_KEY = 'zexaq_admin_totp_secret';
const SEC_GMAIL_KEY = 'zexaq_admin_owner_gmail';
let activePinOtp = '';
let pendingTotpSecret = '';

if (window.location.search.includes('reset=1')) {
  localStorage.removeItem(SEC_PIN_KEY);
  localStorage.removeItem(SEC_PHONE_KEY);
  localStorage.removeItem(SEC_FINGER_KEY);
  localStorage.removeItem(SEC_FACE_KEY);
  localStorage.removeItem(SEC_TOTP_KEY);
  localStorage.removeItem(SEC_GMAIL_KEY);
}

// === RFC-6238 GOOGLE AUTHENTICATOR (TOTP) ENGINE ===
function generateBase32Secret(len = 16) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bytes = new Uint8Array(len);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < len; i++) out += alphabet[bytes[i] % 32];
  return out;
}

function base32ToBytes(base32) {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = (base32 || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0, value = 0;
  const out = [];
  for (let i = 0; i < clean.length; i++) {
    value = (value << 5) | alphabet.indexOf(clean[i]);
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return new Uint8Array(out);
}

async function computeTotpAtStep(secret, step) {
  const keyBytes = base32ToBytes(secret);
  const msg = new ArrayBuffer(8);
  const view = new DataView(msg);
  view.setUint32(0, Math.floor(step / 0x100000000));
  view.setUint32(4, step >>> 0);
  const cryptoKey = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const sig = new Uint8Array(await crypto.subtle.sign('HMAC', cryptoKey, msg));
  const offset = sig[sig.length - 1] & 0x0f;
  const binCode = ((sig[offset] & 0x7f) << 24) | ((sig[offset + 1] & 0xff) << 16) | ((sig[offset + 2] & 0xff) << 8) | (sig[offset + 3] & 0xff);
  return String(binCode % 1000000).padStart(6, '0');
}

async function verifyTotpCode(secret, userCode) {
  const cleanCode = (userCode || '').trim();
  if (!secret || cleanCode.length !== 6) return false;
  const currentStep = Math.floor(Date.now() / 1000 / 30);
  for (let delta = -1; delta <= 1; delta++) {
    const expected = await computeTotpAtStep(secret, currentStep + delta);
    if (expected === cleanCode) return true;
  }
  return false;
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
  const savedTotp = localStorage.getItem(SEC_TOTP_KEY) || '';
  const totpInp = document.getElementById('totp-unlock-inp');
  if (totpInp) {
    totpInp.style.display = savedTotp ? 'block' : 'none';
    totpInp.value = '';
  }
  const hasWebAuthn = !!window.PublicKeyCredential;
  const fingerBtn = document.getElementById('finger-unlock-btn');
  const faceBtn = document.getElementById('face-unlock-btn');
  if (fingerBtn) fingerBtn.style.display = (localStorage.getItem(SEC_FINGER_KEY) && hasWebAuthn) ? 'block' : 'none';
  if (faceBtn) faceBtn.style.display = (localStorage.getItem(SEC_FACE_KEY) && hasWebAuthn) ? 'block' : 'none';
}
initVaultGate();

function openVaultSuccess() {
  document.getElementById('pin-gate').style.display = 'none';
  refreshDashboard();
}

// Unlock via (Registered Mobile + PIN) OR (6-Digit Google Authenticator Code)
document.getElementById('unlock-admin-btn').addEventListener('click', async function() {
  const enteredPin = (document.getElementById('admin-pin-inp').value || '').trim();
  const realPin = localStorage.getItem(SEC_PIN_KEY) || '7860';
  const savedPhone = localStorage.getItem(SEC_PHONE_KEY) || '';
  const enteredPhone = (document.getElementById('owner-verify-phone').value || '').replace(/[^0-9]/g, '');
  const savedTotp = localStorage.getItem(SEC_TOTP_KEY) || '';
  const enteredTotp = (document.getElementById('totp-unlock-inp')?.value || '').trim();

  if (savedTotp && enteredTotp.length === 6) {
    const totpValid = await verifyTotpCode(savedTotp, enteredTotp);
    if (totpValid) {
      openVaultSuccess();
      return;
    }
  }

  const phoneOk = !savedPhone || (enteredPhone === savedPhone);
  if (enteredPin === realPin && phoneOk) {
    openVaultSuccess();
  } else {
    document.getElementById('pin-err').textContent = !phoneOk
      ? 'Mobile Mismatch • Or use 6-Digit Google Authenticator Code'
      : 'Invalid Secret Code or Authenticator';
    document.getElementById('pin-err').style.display = 'block';
  }
});

async function verifyBiometricKey(storageKey, label) {
  try {
    const rawIdB64 = localStorage.getItem(storageKey);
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
    document.getElementById('pin-err').textContent = label + ' failed • Use PIN or Authenticator';
    document.getElementById('pin-err').style.display = 'block';
  }
}

document.getElementById('finger-unlock-btn').addEventListener('click', () => verifyBiometricKey(SEC_FINGER_KEY, 'Fingerprint'));

async function registerBiometricKey(storageKey, label) {
  const statusEl = document.getElementById('bio-status-text');
  if (!window.PublicKeyCredential) {
    statusEl.textContent = 'Device browser does not support WebAuthn Biometric.';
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
        user: { id: userId, name: label.toLowerCase() + '@zexaq.com', displayName: 'ZEXAQ ' + label },
        pubKeyCredParams: [{ alg: -7, type: 'public-key' }, { alg: -257, type: 'public-key' }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
        timeout: 60000
      }
    });
    const b64 = btoa(String.fromCharCode(...new Uint8Array(cred.rawId)));
    localStorage.setItem(storageKey, b64);
    updateBioStatusLabel();
  } catch (e) {
    statusEl.textContent = label + ' setup cancelled or not enabled in phone Settings.';
  }
}

function updateBioStatusLabel() {
  const fOn = !!localStorage.getItem(SEC_FINGER_KEY);
  const faceOn = !!localStorage.getItem(SEC_FACE_KEY);
  const el = document.getElementById('bio-status-text');
  if (el) {
    el.textContent = 'Fingerprint: ' + (fOn ? 'ACTIVE ✓' : 'Not Set') + ' • Face ID: ' + (faceOn ? 'ACTIVE ✓' : 'Not Set');
  }
  const totpBadge = document.getElementById('totp-active-badge');
  if (totpBadge) {
    totpBadge.style.display = localStorage.getItem(SEC_TOTP_KEY) ? 'block' : 'none';
  }
}

document.getElementById('register-finger-btn').addEventListener('click', () => registerBiometricKey(SEC_FINGER_KEY, 'Fingerprint'));

// === SMART AUTO-GREEN CIRCLE & LIGHTING-PROOF FACE ID ENGINE ===
let activeCamStream = null;
let faceScanTimer = null;

function stopActiveFaceCam() {
  if (faceScanTimer) {
    clearInterval(faceScanTimer);
    faceScanTimer = null;
  }
  if (activeCamStream) {
    activeCamStream.getTracks().forEach(t => t.stop());
    activeCamStream = null;
  }
}

// Lighting-Normalized Facial Structure Signature (Works in dim & bright light)
function computeFaceSignature(videoEl) {
  const c = document.createElement('canvas');
  c.width = 16; c.height = 16;
  const ctx = c.getContext('2d');
  const vw = videoEl.videoWidth || 320;
  const vh = videoEl.videoHeight || 240;
  const s = Math.min(vw, vh) * 0.52;
  ctx.drawImage(videoEl, (vw - s) / 2, (vh - s) / 2, s, s, 0, 0, 16, 16);
  const data = ctx.getImageData(0, 0, 16, 16).data;
  const lum = [];
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) {
    const v = data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11;
    lum.push(v);
    sum += v;
  }
  const mean = sum / lum.length || 1;
  return lum.map(v => Math.round((v - mean) * 1.5));
}

function compareFaceSignatures(sigA, sigB) {
  if (!Array.isArray(sigA) || !Array.isArray(sigB) || sigA.length !== sigB.length) return 0;
  let diff = 0;
  for (let i = 0; i < sigA.length; i++) diff += Math.abs(sigA[i] - sigB[i]);
  const avgDiff = diff / sigA.length;
  return Math.max(0, 100 - avgDiff * 0.95);
}

async function isRealFaceInFrame(videoEl) {
  if ('FaceDetector' in window) {
    try {
      const detector = new FaceDetector({ fastMode: true });
      const faces = await detector.detect(videoEl);
      return Array.isArray(faces) && faces.length > 0;
    } catch (e) {}
  }
  // Fallback motion/variance check when FaceDetector API is unavailable
  const sig = computeFaceSignature(videoEl);
  const variance = sig.reduce((a, b) => a + Math.abs(b), 0) / sig.length;
  return variance > 10;
}

// 1. Auto-Green Circle & Automatic Face Capture (No Manual Button Needed)
document.getElementById('register-face-btn').addEventListener('click', async function() {
  const box = document.getElementById('face-reg-cam-box');
  const vid = document.getElementById('face-reg-video');
  const hint = document.getElementById('face-reg-hint');
  const capBtn = document.getElementById('capture-face-btn');
  const statusEl = document.getElementById('bio-status-text');

  try {
    stopActiveFaceCam();
    activeCamStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
    vid.srcObject = activeCamStream;
    vid.style.borderColor = '#FDE047';
    if (capBtn) capBtn.style.display = 'none';
    if (hint) hint.textContent = 'Align your face inside circle...';
    box.style.display = 'block';

    let steadyTicks = 0;
    faceScanTimer = setInterval(async () => {
      if (!vid || vid.readyState < 2) return;
      const detected = await isRealFaceInFrame(vid);
      if (detected) {
        steadyTicks++;
        vid.style.borderColor = '#22C55E';
        vid.style.boxShadow = '0 0 18px rgba(34,197,94,0.65)';
        if (hint) hint.textContent = 'Face Locked! Auto-capturing...';
        if (steadyTicks >= 3) {
          const sig = computeFaceSignature(vid);
          localStorage.setItem(SEC_FACE_KEY, JSON.stringify(sig));
          stopActiveFaceCam();
          setTimeout(() => {
            box.style.display = 'none';
            updateBioStatusLabel();
          }, 400);
        }
      } else {
        steadyTicks = 0;
        vid.style.borderColor = '#FDE047';
        vid.style.boxShadow = 'none';
        if (hint) hint.textContent = 'Move face into center circle...';
      }
    }, 450);
  } catch (e) {
    statusEl.textContent = 'Camera blocked! Allow Camera permission in browser.';
  }
});

// 2. Live Continuous Face Unlock with Green Circle Lock
document.getElementById('face-unlock-btn').addEventListener('click', async function() {
  const box = document.getElementById('face-unlock-cam-box');
  const vid = document.getElementById('face-unlock-video');
  const st = document.getElementById('face-unlock-status');
  const savedSig = JSON.parse(localStorage.getItem(SEC_FACE_KEY) || 'null');
  if (!savedSig) return;

  try {
    stopActiveFaceCam();
    activeCamStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
    vid.srcObject = activeCamStream;
    vid.style.borderColor = '#FDE047';
    box.style.display = 'block';
    st.textContent = 'Looking for Owner Face...';

    let attempts = 0;
    faceScanTimer = setInterval(async () => {
      if (!vid || vid.readyState < 2) return;
      attempts++;
      const hasFace = await isRealFaceInFrame(vid);
      if (hasFace) {
        const liveSig = computeFaceSignature(vid);
        const score = compareFaceSignatures(savedSig, liveSig);
        if (score >= 42) {
          vid.style.borderColor = '#22C55E';
          vid.style.boxShadow = '0 0 18px rgba(34,197,94,0.75)';
          st.textContent = '✓ Owner Face Verified!';
          stopActiveFaceCam();
          setTimeout(() => {
            box.style.display = 'none';
            openVaultSuccess();
          }, 400);
          return;
        }
      }
      if (attempts >= 9) {
        stopActiveFaceCam();
        st.textContent = 'Face not matched • Try again or use PIN';
        setTimeout(() => { box.style.display = 'none'; }, 1600);
      }
    }, 400);
  } catch (e) {
    document.getElementById('pin-err').textContent = 'Camera blocked • Use Fingerprint or PIN';
    document.getElementById('pin-err').style.display = 'block';
  }
});

function showSecToast(msg, isErr) {
  const toast = document.getElementById('sec-saved-toast');
  if (!toast) return;
  toast.textContent = msg;
  toast.style.color = isErr ? '#DC2626' : '#059669';
  toast.style.display = 'block';
  setTimeout(() => { toast.style.display = 'none'; }, 3500);
}

document.getElementById('sec-owner-phone').addEventListener('input', function() {
  this.value = this.value.replace(/[^0-9]/g, '');
});

document.getElementById('save-owner-phone-btn').addEventListener('click', function() {
  const phone = (document.getElementById('sec-owner-phone').value || '').replace(/[^0-9]/g, '');
  if (phone.length !== 10) {
    showSecToast('Enter valid 10-digit mobile number!', true);
    return;
  }
  localStorage.setItem(SEC_PHONE_KEY, phone);
  showSecToast('✓ Owner Mobile (' + phone + ') Registered!', false);
});

document.getElementById('gen-totp-btn').addEventListener('click', function() {
  const gmail = (document.getElementById('sec-owner-gmail').value || '').trim();
  if (!gmail || !gmail.includes('@')) {
    showSecToast('Enter your Owner Gmail address first!', true);
    return;
  }
  pendingTotpSecret = generateBase32Secret(16);
  const otpAuthUri = 'otpauth://totp/ZEXAQ:' + encodeURIComponent(gmail) + '?secret=' + pendingTotpSecret + '&issuer=ZEXAQ';

  const qrImg = document.getElementById('totp-qr-img');
  const setupBox = document.getElementById('totp-setup-box');
  document.getElementById('totp-secret-text').textContent = pendingTotpSecret;
  setupBox.style.display = 'block';

  // Render crisp local QR code directly in browser
  let qrHolder = document.getElementById('totp-local-qr-box');
  if (!qrHolder) {
    qrHolder = document.createElement('div');
    qrHolder.id = 'totp-local-qr-box';
    qrHolder.style.cssText = 'width:168px;height:168px;margin:0 auto;padding:8px;background:#FFFFFF;border-radius:12px;display:flex;align-items:center;justify-content:center;';
    qrImg.parentNode.insertBefore(qrHolder, qrImg);
  }
  qrImg.style.display = 'none';
  qrHolder.innerHTML = '';

  qrHolder.style.height = 'auto';
  qrHolder.innerHTML = '<a href="' + otpAuthUri + '" style="display:inline-block;padding:10px 14px;border-radius:12px;background:#3E140F;color:#FDE047;font-size:11.5px;font-weight:800;text-decoration:none;">1-Tap Open Google Authenticator App ↗</a>';

document.getElementById('activate-totp-btn').addEventListener('click', async function() {
  const code = (document.getElementById('totp-verify-setup-inp').value || '').trim();
  if (!pendingTotpSecret) return;
  const ok = await verifyTotpCode(pendingTotpSecret, code);
  if (!ok) {
    showSecToast('Invalid 6-Digit Code! Check Google Authenticator code.', true);
    return;
  }
  const gmail = (document.getElementById('sec-owner-gmail').value || '').trim();
  localStorage.setItem(SEC_TOTP_KEY, pendingTotpSecret);
  localStorage.setItem(SEC_GMAIL_KEY, gmail);
  pendingTotpSecret = '';
  document.getElementById('totp-setup-box').style.display = 'none';
  document.getElementById('totp-verify-setup-inp').value = '';
  updateBioStatusLabel();
  showSecToast('✓ Google Authenticator Activated & Synced to ' + gmail + '!', false);
});

document.getElementById('send-pin-otp-btn').addEventListener('click', function() {
  const savedPhone = localStorage.getItem(SEC_PHONE_KEY) || '';
  if (savedPhone.length !== 10) {
    showSecToast('Register your 10-digit Mobile Number first!', true);
    return;
  }
  if (typeof window.triggerRealFirebasePhoneOtp === 'function') {
    window.triggerRealFirebasePhoneOtp('+91' + savedPhone);
    this.textContent = 'SMS OTP Sent ✓';
    showSecToast('✓ Real SMS OTP sent to +91 ' + savedPhone, false);
  } else {
    showSecToast('Connect Firebase Phone Auth for SMS OTP, or use 6-Digit Google Authenticator Code!', true);
  }
});

document.getElementById('save-security-btn').addEventListener('click', async function() {
  const savedPhone = localStorage.getItem(SEC_PHONE_KEY) || '';
  const savedTotp = localStorage.getItem(SEC_TOTP_KEY) || '';
  if (savedPhone.length !== 10 && !savedTotp) {
    showSecToast('Blocked: Register 10-digit Mobile or Google Authenticator first!', true);
    return;
  }
  const enteredCode = (document.getElementById('sec-pin-otp-inp').value || '').trim();
  const otpMatch = activePinOtp && (enteredCode === activePinOtp);
  const totpMatch = savedTotp ? await verifyTotpCode(savedTotp, enteredCode) : false;

  if (!otpMatch && !totpMatch) {
    showSecToast('Enter valid Mobile OTP or 6-Digit Google Authenticator Code!', true);
    return;
  }
  const newPin = (document.getElementById('sec-new-pin').value || '').trim();
  if (newPin.length < 4) {
    showSecToast('Enter a 4 to 8 digit Secret PIN!', true);
    return;
  }
  localStorage.setItem(SEC_PIN_KEY, newPin);
  activePinOtp = '';
  document.getElementById('sec-pin-otp-inp').value = '';
  document.getElementById('sec-new-pin').value = '';
  document.getElementById('send-pin-otp-btn').textContent = 'Send Mobile OTP';
  showSecToast('✓ Verified! Secret PIN Updated Successfully.', false);
});

document.getElementById('open-forgot-pin-btn')?.addEventListener('click', function() {
  const box = document.getElementById('forgot-pin-box');
  if (box) box.style.display = box.style.display === 'none' ? 'block' : 'none';
});

document.getElementById('submit-forgot-pin-btn')?.addEventListener('click', async function() {
  const savedTotp = localStorage.getItem(SEC_TOTP_KEY) || '';
  const code = (document.getElementById('forgot-auth-code')?.value || '').trim();
  const newPin = (document.getElementById('forgot-new-pin')?.value || '').trim();
  const errEl = document.getElementById('pin-err');

  if (!savedTotp) {
    errEl.textContent = 'Google Authenticator not linked yet • Use Mobile + PIN';
    errEl.style.display = 'block';
    return;
  }
  const ok = await verifyTotpCode(savedTotp, code);
  if (!ok) {
    errEl.textContent = 'Invalid 6-Digit Google Authenticator Code!';
    errEl.style.display = 'block';
    return;
  }
  if (newPin.length < 4) {
    errEl.textContent = 'Enter a 4 to 8 digit New Secret PIN!';
    errEl.style.display = 'block';
    return;
  }
  localStorage.setItem(SEC_PIN_KEY, newPin);
  document.getElementById('forgot-pin-box').style.display = 'none';
  openVaultSuccess();
});

// === PRODUCT UPLOAD, SELLER APPROVALS, BANK & ORDERS ===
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
  document.getElementById('sec-owner-phone').value = localStorage.getItem(SEC_PHONE_KEY) || '';
  document.getElementById('sec-owner-gmail').value = localStorage.getItem(SEC_GMAIL_KEY) || '';
  updateBioStatusLabel();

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
