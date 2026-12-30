let tempImg = '';
const SEC_PIN_KEY = 'zexaq_admin_pin';
const SEC_PHONES_LIST_KEY = 'zexaq_admin_phones_list';
const SEC_FINGERS_LIST_KEY = 'zexaq_admin_fingers_list';
const SEC_FACES_LIST_KEY = 'zexaq_admin_faces_list';
const SEC_TOTP_KEY = 'zexaq_admin_totp_secret';
const SEC_GMAIL_KEY = 'zexaq_admin_owner_gmail';
const TRUSTED_DEVICE_KEY = 'zexaq_trusted_owner_device';
let pendingTotpSecret = '';

(function migrateLegacySecurity() {
  const oldPhone = localStorage.getItem('zexaq_admin_owner_phone');
  if (oldPhone && !localStorage.getItem(SEC_PHONES_LIST_KEY)) {
    localStorage.setItem(SEC_PHONES_LIST_KEY, JSON.stringify([{ label: 'Primary', number: oldPhone }]));
  }
  const oldFace = localStorage.getItem('zexaq_admin_face_id');
  if (oldFace && !localStorage.getItem(SEC_FACES_LIST_KEY)) {
    try {
      localStorage.setItem(SEC_FACES_LIST_KEY, JSON.stringify([{ name: 'Face #1', sig: JSON.parse(oldFace) }]));
    } catch (e) {}
  }
})();

function getPhonesList() {
  try { return JSON.parse(localStorage.getItem(SEC_PHONES_LIST_KEY) || '[]'); } catch (e) { return []; }
}
function getFingersList() {
  try { return JSON.parse(localStorage.getItem(SEC_FINGERS_LIST_KEY) || '[]'); } catch (e) { return []; }
}
function getFacesList() {
  try { return JSON.parse(localStorage.getItem(SEC_FACES_LIST_KEY) || '[]'); } catch (e) { return []; }
}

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

document.querySelectorAll('.a-nav-btn').forEach(btn => {
  btn.addEventListener('click', function() {
    document.querySelectorAll('.a-nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.admin-view').forEach(v => v.classList.remove('active'));
    this.classList.add('active');
    const target = document.getElementById('admin-tab-' + this.dataset.atab);
    if (target) target.classList.add('active');
  });
});

document.getElementById('lock-vault-now-btn').addEventListener('click', function() {
  document.getElementById('admin-pin-inp').value = '';
  document.getElementById('pin-err').style.display = 'none';
  initVaultGate();
  document.getElementById('pin-gate').style.display = 'flex';
});

function initVaultGate() {
  const step1 = document.getElementById('step1-unlock-area');
  const step2 = document.getElementById('new-device-2fa-box');
  if (step1) step1.style.display = 'block';
  if (step2) step2.style.display = 'none';

  const isTrusted = localStorage.getItem(TRUSTED_DEVICE_KEY) === '1';
  const hasWebAuthn = !!window.PublicKeyCredential;
  const fingerBtn = document.getElementById('finger-unlock-btn');
  const faceBtn = document.getElementById('face-unlock-btn');

  if (fingerBtn) fingerBtn.style.display = (isTrusted && getFingersList().length > 0 && hasWebAuthn) ? 'block' : 'none';
  if (faceBtn) faceBtn.style.display = (isTrusted && getFacesList().length > 0) ? 'block' : 'none';

  const phones = getPhonesList();
  const sel = document.getElementById('forgot-phone-select');
  if (sel) {
    sel.innerHTML = '';
    if (phones.length === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = 'No Registered Mobile Found';
      sel.appendChild(opt);
    } else {
      phones.forEach(p => {
        const opt = document.createElement('option');
        opt.value = p.number;
        opt.textContent = p.label + ' (+91 ******' + p.number.slice(-4) + ')';
        sel.appendChild(opt);
      });
    }
  }
}
initVaultGate();

function openVaultSuccess() {
  localStorage.setItem(TRUSTED_DEVICE_KEY, '1');
  document.getElementById('pin-gate').style.display = 'none';
  refreshDashboard();
}

document.getElementById('unlock-admin-btn').addEventListener('click', function() {
  const enteredPin = (document.getElementById('admin-pin-inp').value || '').trim();
  const realPin = localStorage.getItem(SEC_PIN_KEY) || '7860';
  const errEl = document.getElementById('pin-err');

  if (!enteredPin || enteredPin !== realPin) {
    errEl.textContent = 'Invalid Secret Access PIN';
    errEl.style.display = 'block';
    return;
  }

  errEl.style.display = 'none';
  const isTrusted = localStorage.getItem(TRUSTED_DEVICE_KEY) === '1';
  const hasTotp = !!localStorage.getItem(SEC_TOTP_KEY);

  if (isTrusted || !hasTotp) {
    openVaultSuccess();
    return;
  }

  document.getElementById('step1-unlock-area').style.display = 'none';
  document.getElementById('new-device-2fa-box').style.display = 'block';
  const subEl = document.getElementById('vault-gate-sub');
  if (subEl) subEl.textContent = 'PIN Verified • Complete 2nd Step on New Mobile';
});

document.getElementById('new-dev-finger-btn').addEventListener('click', async function() {
  const errEl = document.getElementById('pin-err');
  if (!window.PublicKeyCredential) {
    errEl.textContent = 'Fingerprint unavailable • Use 6-Digit Google Authenticator';
    errEl.style.display = 'block';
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
    const fingers = getFingersList();
    fingers.push({ name: 'Finger #' + (fingers.length + 1), id: b64 });
    localStorage.setItem(SEC_FINGERS_LIST_KEY, JSON.stringify(fingers));
    openVaultSuccess();
  } catch (e) {
    errEl.textContent = 'Fingerprint cancelled • Use 6-Digit Google Authenticator';
    errEl.style.display = 'block';
  }
});

document.getElementById('new-dev-totp-btn').addEventListener('click', async function() {
  const savedTotp = localStorage.getItem(SEC_TOTP_KEY) || '';
  const code = (document.getElementById('new-dev-totp-inp').value || '').trim();
  const errEl = document.getElementById('pin-err');

  const ok = await verifyTotpCode(savedTotp, code);
  if (ok) {
    openVaultSuccess();
  } else {
    errEl.textContent = 'Invalid 6-Digit Google Authenticator Code!';
    errEl.style.display = 'block';
  }
});

document.getElementById('finger-unlock-btn').addEventListener('click', async function() {
  const fingers = getFingersList();
  if (fingers.length === 0) return;
  try {
    const challenge = new Uint8Array(32);
    crypto.getRandomValues(challenge);
    const allowList = fingers.map(f => ({
      id: Uint8Array.from(atob(f.id), c => c.charCodeAt(0)),
      type: 'public-key'
    }));
    await navigator.credentials.get({
      publicKey: {
        challenge: challenge,
        rpId: window.location.hostname,
        allowCredentials: allowList,
        userVerification: 'required',
        timeout: 60000
      }
    });
    openVaultSuccess();
  } catch (e) {
    document.getElementById('pin-err').textContent = 'Fingerprint failed • Use Face ID or PIN';
    document.getElementById('pin-err').style.display = 'block';
  }
});

document.getElementById('register-finger-btn').addEventListener('click', async function() {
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
    const fingers = getFingersList();
    const label = 'Finger #' + (fingers.length + 1);
    const cred = await navigator.credentials.create({
      publicKey: {
        challenge: challenge,
        rp: { name: 'ZEXAQ Command Vault', id: window.location.hostname },
        user: { id: userId, name: 'finger' + Date.now() + '@zexaq.com', displayName: 'ZEXAQ ' + label },
        pubKeyCredParams: [{ alg: -7, type: 'public-key' }, { alg: -257, type: 'public-key' }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' },
        timeout: 60000
      }
    });
    const b64 = btoa(String.fromCharCode(...new Uint8Array(cred.rawId)));
    fingers.push({ name: label, id: b64 });
    localStorage.setItem(SEC_FINGERS_LIST_KEY, JSON.stringify(fingers));
    renderSecurityLists();
  } catch (e) {
    statusEl.textContent = 'Fingerprint registration cancelled.';
  }
});

let activeCamStream = null;
let faceScanTimer = null;

function stopActiveFaceCam() {
  if (faceScanTimer) { clearInterval(faceScanTimer); faceScanTimer = null; }
  if (activeCamStream) { activeCamStream.getTracks().forEach(t => t.stop()); activeCamStream = null; }
}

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
  return Math.max(0, 100 - (diff / sigA.length) * 0.95);
}

async function isRealFaceInFrame(videoEl) {
  if ('FaceDetector' in window) {
    try {
      const detector = new FaceDetector({ fastMode: true });
      const faces = await detector.detect(videoEl);
      return Array.isArray(faces) && faces.length > 0;
    } catch (e) {}
  }
  const sig = computeFaceSignature(videoEl);
  const variance = sig.reduce((a, b) => a + Math.abs(b), 0) / sig.length;
  return variance > 10;
}

document.getElementById('register-face-btn').addEventListener('click', async function() {
  const box = document.getElementById('face-reg-cam-box');
  const vid = document.getElementById('face-reg-video');
  const hint = document.getElementById('face-reg-hint');
  const statusEl = document.getElementById('bio-status-text');

  try {
    stopActiveFaceCam();
    activeCamStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
    vid.srcObject = activeCamStream;
    vid.style.borderColor = '#FDE047';
    if (hint) hint.textContent = 'Align face inside circle...';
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
          const faces = getFacesList();
          faces.push({ name: 'Face #' + (faces.length + 1), sig: sig });
          localStorage.setItem(SEC_FACES_LIST_KEY, JSON.stringify(faces));
          if (typeof window.pushSecurityToCloud === 'function') window.pushSecurityToCloud();
          stopActiveFaceCam();
          setTimeout(() => {
            box.style.display = 'none';
            renderSecurityLists();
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

document.getElementById('face-unlock-btn').addEventListener('click', async function() {
  const box = document.getElementById('face-unlock-cam-box');
  const vid = document.getElementById('face-unlock-video');
  const st = document.getElementById('face-unlock-status');
  const faces = getFacesList();
  if (faces.length === 0) return;

  try {
    stopActiveFaceCam();
    activeCamStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
    vid.srcObject = activeCamStream;
    vid.style.borderColor = '#FDE047';
    box.style.display = 'block';
    st.textContent = 'Scanning Owner Face...';

    let attempts = 0;
    faceScanTimer = setInterval(async () => {
      if (!vid || vid.readyState < 2) return;
      attempts++;
      const hasFace = await isRealFaceInFrame(vid);
      if (hasFace) {
        const liveSig = computeFaceSignature(vid);
        const bestScore = Math.max(...faces.map(f => compareFaceSignatures(f.sig, liveSig)));
        if (bestScore >= 42) {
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


window.removeFingerProfile = function(idx) {
  const list = getFingersList();
  list.splice(idx, 1);
  localStorage.setItem(SEC_FINGERS_LIST_KEY, JSON.stringify(list));
  renderSecurityLists();
};

window.removeFaceProfile = function(idx) {
  const list = getFacesList();
  list.splice(idx, 1);
  localStorage.setItem(SEC_FACES_LIST_KEY, JSON.stringify(list));
  if (typeof window.pushSecurityToCloud === 'function') window.pushSecurityToCloud();
  renderSecurityLists();
};

window.removePhoneProfile = function(idx) {
  const list = getPhonesList();
  list.splice(idx, 1);
  localStorage.setItem(SEC_PHONES_LIST_KEY, JSON.stringify(list));
  if (typeof window.pushSecurityToCloud === 'function') window.pushSecurityToCloud();
  renderSecurityLists();
};

function renderSecurityLists() {
  const fingers = getFingersList();
  const faces = getFacesList();
  const phones = getPhonesList();

  const statusEl = document.getElementById('bio-status-text');
  if (statusEl) {
    statusEl.textContent = 'Fingerprints: ' + fingers.length + ' Active • Face Profiles: ' + faces.length + ' Active';
  }

  const bioBox = document.getElementById('saved-bio-list');
  if (bioBox) {
    bioBox.innerHTML = '';
    fingers.forEach((f, i) => {
      const chip = document.createElement('span');
      chip.style.cssText = 'display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;background:rgba(255,255,255,0.12);color:#FDE047;font-size:10.5px;font-weight:700;margin:3px;';
      chip.textContent = f.name + ' ';
      const xBtn = document.createElement('b');
      xBtn.textContent = '✕';
      xBtn.style.cssText = 'cursor:pointer;color:#FCA5A5;';
      xBtn.onclick = () => window.removeFingerProfile(i);
      chip.appendChild(xBtn);
      bioBox.appendChild(chip);
    });
    faces.forEach((f, i) => {
      const chip = document.createElement('span');
      chip.style.cssText = 'display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;background:rgba(34,197,94,0.2);color:#86EFAC;font-size:10.5px;font-weight:700;margin:3px;';
      chip.textContent = f.name + ' ';
      const xBtn = document.createElement('b');
      xBtn.textContent = '✕';
      xBtn.style.cssText = 'cursor:pointer;color:#FCA5A5;';
      xBtn.onclick = () => window.removeFaceProfile(i);
      chip.appendChild(xBtn);
      bioBox.appendChild(chip);
    });
  }

  const phoneListBox = document.getElementById('saved-phones-list');
  if (phoneListBox) {
    phoneListBox.innerHTML = '';
    phones.forEach((p, i) => {
      const row = document.createElement('div');
      row.className = 'row-item';
      const info = document.createElement('div');
      info.style.flex = '1';
      const t1 = document.createElement('div');
      t1.style.cssText = 'font-size:12px;font-weight:800;';
      t1.textContent = p.label;
      const t2 = document.createElement('div');
      t2.style.cssText = 'font-size:11px;color:#059669;font-weight:700;';
      t2.textContent = '+91 ' + p.number;
      info.appendChild(t1);
      info.appendChild(t2);
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'mini-btn btn-del';
      delBtn.textContent = 'Remove';
      delBtn.onclick = () => window.removePhoneProfile(i);
      row.appendChild(info);
      row.appendChild(delBtn);
      phoneListBox.appendChild(row);
    });
  }

  const otpSel = document.getElementById('sec-otp-phone-select');
  if (otpSel) {
    otpSel.innerHTML = '';
    if (phones.length === 0) {
      const opt = document.createElement('option');
      opt.value = '';
      opt.textContent = 'Add a 10-digit Mobile Number first';
      otpSel.appendChild(opt);
    } else {
      phones.forEach(p => {
        const opt = document.createElement('option');
        opt.value = p.number;
        opt.textContent = p.label + ' (+91 ' + p.number + ')';
        otpSel.appendChild(opt);
      });
    }
  }

  const totpBadge = document.getElementById('totp-active-badge');
  if (totpBadge) {
    totpBadge.style.display = localStorage.getItem(SEC_TOTP_KEY) ? 'block' : 'none';
  }
}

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
  const num = (document.getElementById('sec-owner-phone').value || '').replace(/[^0-9]/g, '');
  const lbl = (document.getElementById('sec-phone-label').value || '').trim() || 'Owner Mobile';
  if (num.length !== 10) {
    showSecToast('Enter a valid 10-digit mobile number!', true);
    return;
  }
  const phones = getPhonesList();
  const existingIdx = phones.findIndex(p => p.number === num);
  if (existingIdx >= 0) phones[existingIdx].label = lbl;
  else phones.push({ label: lbl, number: num });

  localStorage.setItem(SEC_PHONES_LIST_KEY, JSON.stringify(phones));
  if (typeof window.pushSecurityToCloud === 'function') window.pushSecurityToCloud();
  document.getElementById('sec-owner-phone').value = '';
  document.getElementById('sec-phone-label').value = '';
  renderSecurityLists();
  showSecToast('✓ Mobile (+91 ' + num + ') Added & Synced to Cloud!', false);
});

document.getElementById('gen-totp-btn').addEventListener('click', function() {
  const gmail = (document.getElementById('sec-owner-gmail').value || '').trim();
  if (!gmail || !gmail.includes('@')) {
    showSecToast('Enter your Owner Gmail address first!', true);
    return;
  }
  pendingTotpSecret = generateBase32Secret(16);
  const otpAuthUri = 'otpauth://totp/ZEXAQ:' + encodeURIComponent(gmail) + '?secret=' + pendingTotpSecret + '&issuer=ZEXAQ';
  document.getElementById('totp-secret-text').textContent = pendingTotpSecret;
  const qrHolder = document.getElementById('totp-local-qr-box');
  if (qrHolder) {
    qrHolder.innerHTML = '';
    const link = document.createElement('a');
    link.href = otpAuthUri;
    link.textContent = '1-Tap Open Google Authenticator App ↗';
    link.style.cssText = 'display:inline-block;padding:10px 14px;border-radius:12px;background:#3E140F;color:#FDE047;font-size:11.5px;font-weight:800;text-decoration:none;';
    qrHolder.appendChild(link);
  }
  document.getElementById('totp-setup-box').style.display = 'block';
});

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
  if (typeof window.pushSecurityToCloud === 'function') window.pushSecurityToCloud();
  pendingTotpSecret = '';
  document.getElementById('totp-setup-box').style.display = 'none';
  document.getElementById('totp-verify-setup-inp').value = '';
  renderSecurityLists();
  showSecToast('✓ Google Authenticator Activated & Synced!', false);
});

document.getElementById('send-pin-otp-btn').addEventListener('click', async function() {
  const gmail = (document.getElementById('sec-owner-gmail').value || localStorage.getItem(SEC_GMAIL_KEY) || '').trim();
  if (!gmail || !gmail.includes('@')) {
    showSecToast('Enter & save your Owner Gmail address above first!', true);
    return;
  }
  try {
    this.textContent = 'Sending Gmail OTP...';
    await window.triggerRealGmailOtp(gmail);
    this.textContent = 'Gmail OTP Sent ✓';
    showSecToast('✓ Real 6-Digit OTP sent to ' + gmail + ' (Check Inbox/Spam)', false);
  } catch (err) {
    this.textContent = 'Send Gmail OTP';
    showSecToast('Gmail OTP Error: ' + (err.message || err), true);
  }
});

document.getElementById('save-security-btn').addEventListener('click', function() {
  const enteredCode = (document.getElementById('sec-pin-otp-inp').value || '').trim();
  const gmailOk = (typeof window.verifyRealGmailOtp === 'function') && window.verifyRealGmailOtp(enteredCode);

  if (!gmailOk) {
    showSecToast('Invalid or Expired 6-Digit Gmail OTP!', true);
    return;
  }
  const newPin = (document.getElementById('sec-new-pin').value || '').trim();
  if (newPin.length < 4) {
    showSecToast('Enter a 4 to 8 digit Secret PIN!', true);
    return;
  }
  localStorage.setItem(SEC_PIN_KEY, newPin);
  if (typeof window.pushSecurityToCloud === 'function') window.pushSecurityToCloud();
  document.getElementById('sec-pin-otp-inp').value = '';
  document.getElementById('sec-new-pin').value = '';
  document.getElementById('send-pin-otp-btn').textContent = 'Send Gmail OTP';
  showSecToast('✓ Gmail OTP Verified! Secret PIN Updated.', false);
});

document.getElementById('open-forgot-pin-btn').addEventListener('click', function() {
  initVaultGate();
  const box = document.getElementById('forgot-pin-box');
  if (box) box.style.display = box.style.display === 'none' ? 'block' : 'none';
});

document.getElementById('forgot-send-sms-btn').addEventListener('click', async function() {
  const gmail = (localStorage.getItem(SEC_GMAIL_KEY) || '').trim();
  const errEl = document.getElementById('pin-err');
  if (!gmail) {
    errEl.textContent = 'No Registered Owner Gmail found!';
    errEl.style.display = 'block';
    return;
  }
  try {
    this.textContent = 'Sending Gmail OTP...';
    await window.triggerRealGmailOtp(gmail);
    this.textContent = 'OTP Sent to Gmail ✓';
    errEl.style.display = 'none';
  } catch (err) {
    this.textContent = 'Send Gmail OTP';
    errEl.textContent = 'Gmail OTP Error: ' + (err.message || err);
    errEl.style.display = 'block';
  }
});

document.getElementById('submit-forgot-pin-btn').addEventListener('click', function() {
  const otpCode = (document.getElementById('forgot-sms-otp-inp').value || '').trim();
  const newPin = (document.getElementById('forgot-new-pin').value || '').trim();
  const errEl = document.getElementById('pin-err');

  const gmailOk = (typeof window.verifyRealGmailOtp === 'function') && window.verifyRealGmailOtp(otpCode);
  if (!gmailOk) {
    errEl.textContent = 'Invalid or Expired 6-Digit Gmail OTP!';
    errEl.style.display = 'block';
    return;
  }
  if (newPin.length < 4) {
    errEl.textContent = 'Enter a 4 to 8 digit New Secret PIN!';
    errEl.style.display = 'block';
    return;
  }
  localStorage.setItem(SEC_PIN_KEY, newPin);
  if (typeof window.pushSecurityToCloud === 'function') window.pushSecurityToCloud();
  document.getElementById('forgot-pin-box').style.display = 'none';
  openVaultSuccess();
});

// === 1,000+ BULK PRODUCT CSV / JSON IMPORTER ===
function parseCsvRows(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0);
  if (lines.length < 2) return [];
  const parseLine = (line) => {
    const out = [];
    let cur = '', inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') { inQ = !inQ; }
      else if (ch === ',' && !inQ) { out.push(cur.trim()); cur = ''; }
      else { cur += ch; }
    }
    out.push(cur.trim());
    return out;
    };
  
 const headers = parseLine(lines[0]).map(h => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const items = [];
  const defImg = 'https://cdn.' + 'dummyjson.com';
  for (let r = 1; r < lines.length; r++) {
    const cols = parseLine(lines[r]);
    const obj = {};
    headers.forEach((h, idx) => { obj[h] = cols[idx] || ''; });
    const title = obj.title || obj.name || obj.productname || '';
    const priceInr = Number(String(obj.priceinr || obj.price || obj.sellingprice || 0).replace(/[^0-9.]/g, ''));
    if (!title || priceInr <= 0) continue;
    const mrpInr = Number(String(obj.mrp || obj.mrpinr || obj.compareprice || 0).replace(/[^0-9.]/g, ''));
    const imgUrl = obj.imageurl || obj.image || obj.photo || defImg;
    const tagVal = (obj.tag || '').toUpperCase();
    items.push({
      id: 'bulk-' + Date.now() + '-' + r,
      title: title,
      usdPrice: Number((priceInr / 84.5).toFixed(2)),
      usdComparePrice: mrpInr > priceInr ? Number((mrpInr / 84.5).toFixed(2)) : 0,
      category: obj.category || 'mens-watches',
      tag: tagVal,
      sponsored: tagVal === 'SPONSORED',
      origin: (obj.brand || obj.origin || 'ZEXAQ VERIFIED • INDIA').toUpperCase(),
      rating: Number(obj.rating || 4.8),
      description: obj.description || obj.desc || 'Verified ZEXAQ Catalog Product with Express Delivery.',
      image: imgUrl,
      images: [imgUrl]
    });
  }
  return items;
}

document.getElementById('download-csv-sample-btn')?.addEventListener('click', function() {
  const img1 = 'https://cdn.' + 'dummyjson.com';
  const img2 = 'https://cdn.' + 'dummyjson.com';
  const sample = [
    'Title,PriceINR,MRP,Category,ImageURL,Brand,Tag,Description',
    '"ZEXAQ Chronograph Steel Watch",1499,2999,mens-watches,"' + img1 + '","ZEXAQ GENEVA","SPONSORED","Waterproof sapphire glass automatic watch"',
    '"ZEXAQ AirPulse Pro Earbuds",1299,2499,smartphones,"' + img2 + '","ZEXAQ AUDIO","BESTSELLER","Active noise cancellation with 40hr battery"'
  ].join('\n');
  const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'zexaq-1000-products-sample.csv';
  a.click();
});

document.getElementById('bulk-prod-file')?.addEventListener('change', function() {
  const file = this.files && this.files[0];
  const st = document.getElementById('bulk-import-status');
  if (!file) return;
  st.textContent = 'Reading & importing catalog...';
  const defImg = 'https://cdn.' + 'dummyjson.com';
  const reader = new FileReader();
  reader.onload = function(ev) {
    try {
      const raw = String(ev.target.result || '');
      let imported = [];
      if (file.name.toLowerCase().endsWith('.json')) {
        const parsed = JSON.parse(raw);
        const arr = Array.isArray(parsed) ? parsed : (parsed.products || []);
        imported = arr.map((x, idx) => {
          const pInr = Number(x.priceInr || x.price || 999);
          const mInr = Number(x.mrpInr || x.mrp || 0);
          const im = x.image || x.imageUrl || defImg;
          return {
            id: 'bulk-' + Date.now() + '-' + idx,
            title: String(x.title || x.name || 'ZEXAQ Item #' + (idx + 1)),
            usdPrice: Number((pInr / 84.5).toFixed(2)),
            usdComparePrice: mInr > pInr ? Number((mInr / 84.5).toFixed(2)) : 0,
            category: x.category || 'mens-watches',
            tag: (x.tag || '').toUpperCase(),
            sponsored: String(x.tag || '').toUpperCase() === 'SPONSORED',
            origin: String(x.brand || 'ZEXAQ OFFICIAL • INDIA').toUpperCase(),
            rating: Number(x.rating || 4.8),
            description: String(x.description || 'Verified ZEXAQ Product'),
            image: im,
            images: [im]
          };
        });
      } else {
        imported = parseCsvRows(raw);
      }

      if (imported.length === 0) {
        st.textContent = 'No valid rows found! Check CSV headers (Title, PriceINR, Category, ImageURL).';
        return;
      }
      const existing = JSON.parse(localStorage.getItem('zexaq_custom_products') || '[]');
      const merged = imported.concat(existing);
      localStorage.setItem('zexaq_custom_products', JSON.stringify(merged));
      if (typeof window.pushProductsToCloud === 'function') window.pushProductsToCloud(merged);
      st.textContent = '✓ Successfully Published ' + imported.length + ' Real Products Live to Cloud!';
      refreshDashboard();
    } catch (err) {
      st.textContent = 'Import Error: ' + (err.message || 'Invalid file format');
    }
  };
  reader.readAsText(file);
});

// === SINGLE PRODUCT UPLOAD & CLOUD SYNC ===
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
  const fallbackImg = 'https://cdn.' + 'dummyjson.com';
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
  if (typeof window.pushProductsToCloud === 'function') window.pushProductsToCloud(list);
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
  if (typeof window.pushProductsToCloud === 'function') window.pushProductsToCloud(list);
  refreshDashboard();
};

window.delCustomProd = function(idx) {
  const list = JSON.parse(localStorage.getItem('zexaq_custom_products') || '[]');
  list.splice(idx, 1);
  localStorage.setItem('zexaq_custom_products', JSON.stringify(list));
  if (typeof window.pushProductsToCloud === 'function') window.pushProductsToCloud(list);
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
    if (typeof window.pushProductsToCloud === 'function') window.pushProductsToCloud(live);
  }
  localStorage.setItem('zexaq_seller_submissions', JSON.stringify(pending));
  if (typeof window.pushSellerSubsToCloud === 'function') window.pushSellerSubsToCloud(pending);
  refreshDashboard();
};

window.rejectSellerItem = function(idx) {
  const pending = JSON.parse(localStorage.getItem('zexaq_seller_submissions') || '[]');
  pending.splice(idx, 1);
  localStorage.setItem('zexaq_seller_submissions', JSON.stringify(pending));
  if (typeof window.pushSellerSubsToCloud === 'function') window.pushSellerSubsToCloud(pending);
  refreshDashboard();
};
  
// === 1,000+ SELLERS AUTO-APPROVE & 1-CLICK APPROVE ALL ===
window.approveAllPendingSellers = function() {
  const pending = JSON.parse(localStorage.getItem('zexaq_seller_submissions') || '[]');
  if (pending.length === 0) return;
  const live = JSON.parse(localStorage.getItem('zexaq_custom_products') || '[]');
  const stamped = pending.map((item, i) => ({
    ...item,
    id: 'seller-' + Date.now() + '-' + i,
    sponsored: false,
    tag: 'VERIFIED SELLER'
  }));
  const merged = stamped.concat(live);
  localStorage.setItem('zexaq_custom_products', JSON.stringify(merged));
  localStorage.setItem('zexaq_seller_submissions', '[]');
  if (typeof window.pushProductsToCloud === 'function') window.pushProductsToCloud(merged);
  if (typeof window.pushSellerSubsToCloud === 'function') window.pushSellerSubsToCloud([]);
  refreshDashboard();
};

document.getElementById('approve-all-sellers-btn')?.addEventListener('click', function() {
  window.approveAllPendingSellers();
});

document.getElementById('toggle-auto-approve-btn')?.addEventListener('click', function() {
  const pay = JSON.parse(localStorage.getItem('zexaq_admin_payment') || '{}');
  pay.autoApproveSellers = !pay.autoApproveSellers;
  localStorage.setItem('zexaq_admin_payment', JSON.stringify(pay));
  if (typeof window.pushStoreSettingsToCloud === 'function') window.pushStoreSettingsToCloud();
  if (pay.autoApproveSellers) window.approveAllPendingSellers();
  refreshDashboard();
});

window.clearAllTestOrders = function() {
  if (!confirm('Delete all old/fake test orders from Store & Cloud?')) return;
  localStorage.setItem('vexa_orders', '[]');
  if (typeof window.pushOrdersToCloud === 'function') window.pushOrdersToCloud([]);
  refreshDashboard();
};

window.updateOrderTracking = async function(orderIdx, newStatus, courierName, awbNumber) {
  const orders = JSON.parse(localStorage.getItem('vexa_orders') || '[]');
  if (!orders[orderIdx]) return;
  orders[orderIdx].status = newStatus;
  orders[orderIdx].courier = courierName;
  orders[orderIdx].trackingId = awbNumber;
  orders[orderIdx].updatedAt = new Date().toLocaleString();
  localStorage.setItem('vexa_orders', JSON.stringify(orders));
  if (typeof window.pushOrdersToCloud === 'function') window.pushOrdersToCloud(orders);
  refreshDashboard();

  const rawPh = String(orders[orderIdx].rawMobile || orders[orderIdx].phone || '').replace(/\D/g, '');
  if ((newStatus === 'Out for Delivery' || newStatus === 'Delivered' || newStatus === 'Cancelled') && rawPh.length >= 10) {
    const waPhone = '91' + rawPh.slice(-10);
    const custName = orders[orderIdx].name || 'Valued Customer';
    const ordId = orders[orderIdx].id || '';
    const itemTxt = orders[orderIdx].itemsSummary || 'ZEXAQ Order';
    const trackLine = (courierName || awbNumber)
      ? '\n• *Courier:* ' + (courierName || 'Express') + (awbNumber ? ' (*' + awbNumber + '*)' : '')
      : '';

    const brandCfg = JSON.parse(localStorage.getItem('zexaq_admin_brand') || '{}');
    const cleanSiteUrl = (brandCfg.siteUrl || window.location.origin || 'https://vercel.app').replace(/\/+$/, '');
    const statusPageUrl = cleanSiteUrl + '/' + (newStatus === 'Delivered' ? 'Thanks.html' : (newStatus === 'Cancelled' ? 'support.html' : '')) + (newStatus === 'Out for Delivery' ? '' : ('?id=' + encodeURIComponent(ordId)));

    let msg = '';
    if (newStatus === 'Out for Delivery') {
      msg = '🚚 *Out for Delivery Today!* ✨\n\n' +
        'Hello *' + custName + '*,\n' +
        'Great news! Our delivery partner is on the way to deliver your *ZEXAQ Worldwide* order today! 🛵\n' +
        '• *Order ID:* #' + ordId + '\n' +
        '• *Items:* ' + itemTxt +
        trackLine + '\n\n' +
        '📍 *Track Your Delivery Rider Live on Map:*\n' +
        '👉 ' + cleanSiteUrl + '\n\n' +
        'Please keep your phone reachable. Team *ZEXAQ Worldwide* 💛';
    } else if (newStatus === 'Delivered') {
      msg = '🎉 *Order Delivered Successfully!* ✨\n\n' +
        'Hello *' + custName + '*,\n' +
        'Your *ZEXAQ Worldwide* package has been safely delivered! 📦\n' +
        '• *Order ID:* #' + ordId + '\n' +
        '• *Items:* ' + itemTxt +
        trackLine + '\n\n' +
        '⭐ *View Delivery Receipt & Rate Product:*\n' +
        '👉 ' + statusPageUrl + '\n\n' +
        'Thank you for shopping with *ZEXAQ Worldwide*! 💛';
    } else {
      msg = '❌ *Order Cancelled*\n\n' +
        'Hello *' + custName + '*,\n' +
        'Your *ZEXAQ Worldwide* order has been cancelled.\n' +
        '• *Order ID:* #' + ordId + '\n' +
        '• *Items:* ' + itemTxt + '\n\n' +
        '🔎 *View Cancellation Details & Shop Again:*\n' +
        '👉 ' + statusPageUrl + '\n\n' +
        'Team *ZEXAQ Worldwide* 🤝';
    }


     let waCfg = JSON.parse(localStorage.getItem('zexaq_admin_wa') || '{}');
 if ((!waCfg.accessToken || !waCfg.phoneNumberId) && typeof firebase !== 'undefined' && firebase.database) {
   try {
     const snap = await firebase.database().ref('zexaq_settings/wa').once('value');
     if (snap.val()) waCfg = snap.val();
   } catch (e) {}
 }
 const phoneNumberId = (waCfg.phoneNumberId || '1431419446732052').trim();
 const accessToken = (waCfg.accessToken || '').trim();
 if (!accessToken) { alert('Please save your WhatsApp Access Token in Bank & Ads tab first!'); return; }
 const apiUrl = 'https://graph.' + 'facebook.com' + '/v21.0/' + phoneNumberId + '/messages';

    fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + accessToken,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: waPhone,
        type: 'text',
        text: {
          preview_url: false,
          body: msg
        }
      })
    }).catch(() => {});
  }
};



document.getElementById('save-admin-settings-btn').addEventListener('click', function() {
  const prevPay = JSON.parse(localStorage.getItem('zexaq_admin_payment') || '{}');
  localStorage.setItem('zexaq_admin_payment', JSON.stringify({
    upiId: document.getElementById('cfg-upi').value.trim() || 'zexaqstore@upi',
    merchantName: 'ZEXAQ Worldwide',
    commissionPct: Number(document.getElementById('cfg-commission').value || 15),
    adFeeInr: Number(document.getElementById('cfg-ad-fee').value || 199),
    externalLink: document.getElementById('cfg-ext-link').value.trim(),
    catalogMode: document.getElementById('cfg-catalog-mode')?.value || 'real_only',
    autoApproveSellers: Boolean(prevPay.autoApproveSellers)
  }));
  localStorage.setItem('zexaq_admin_coupon', JSON.stringify({
    code: (document.getElementById('cfg-coupon-code').value || 'ZEXAQ20').trim().toUpperCase(),
    discount: Number(document.getElementById('cfg-coupon-disc').value || 20)
  }));
  localStorage.setItem('zexaq_admin_store_links', JSON.stringify({
    playStoreUrl: document.getElementById('cfg-play-url').value.trim(),
    appStoreUrl: document.getElementById('cfg-ios-url').value.trim()
  }));
  localStorage.setItem('zexaq_admin_brand', JSON.stringify({
    siteUrl: (document.getElementById('cfg-site-url')?.value || ('https://orbi195' + '.vercel.app')).trim().replace(/\/+$/, ''),
    supportEmail: (document.getElementById('cfg-support-email')?.value || 'support@zexaq.com').trim()
  }));
    localStorage.setItem('zexaq_admin_wa', JSON.stringify({
    phoneNumberId: (document.getElementById('cfg-wa-phone-id')?.value || '1431419446732052').trim(),
    accessToken: (document.getElementById('cfg-wa-token')?.value || '').trim()
  }));
    if (typeof firebase !== 'undefined' && firebase.database) {
    firebase.database().ref('zexaq_settings/wa').set(JSON.parse(localStorage.getItem('zexaq_admin_wa') || '{}'));
    }
  
  if (typeof window.pushStoreSettingsToCloud === 'function') window.pushStoreSettingsToCloud();
  const t = document.getElementById('saved-toast');
  t.style.display = 'block';
  setTimeout(() => { t.style.display = 'none'; }, 2200);
});

function refreshDashboard() {
  document.getElementById('sec-owner-gmail').value = localStorage.getItem(SEC_GMAIL_KEY) || '';
  renderSecurityLists();

  const payCheck = JSON.parse(localStorage.getItem('zexaq_admin_payment') || '{}');
  const autoBtn = document.getElementById('toggle-auto-approve-btn');
  if (autoBtn) {
    autoBtn.textContent = payCheck.autoApproveSellers ? 'Auto-Approve: ON ✓' : 'Auto-Approve: OFF';
  }

  const pending = JSON.parse(localStorage.getItem('zexaq_seller_submissions') || '[]');
  document.getElementById('seller-pend-count').textContent = pending.length + ' PENDING';
  const sellerBox = document.getElementById('admin-seller-list');
  sellerBox.innerHTML = '';

  if (pending.length === 0) {
    const p = document.createElement('p');
    p.className = 'card-sub';
    p.textContent = 'No pending seller submissions right now.';
    sellerBox.appendChild(p);
  } else {
    pending.forEach((s, i) => {
      const row = document.createElement('div');
      row.className = 'row-item';
      const img = document.createElement('img');
      img.src = s.image;
      const mid = document.createElement('div');
      mid.style.cssText = 'flex:1;min-width:0;font-size:11.5px;font-weight:700;';
      const utrTag = s.boostPaid ? (' • PAID UTR: ' + s.boostUtr) : ' • Unpaid Ad';
      mid.textContent = s.title + ' • ₹' + Math.round(s.usdPrice * 84.5) + ' (' + (s.sellerName || 'Seller') + ')' + utrTag;
      const b1 = document.createElement('button');
      b1.className = 'mini-btn btn-ok';
      b1.textContent = 'Approve';
      b1.onclick = () => window.approveSellerItem(i, false);
      const b2 = document.createElement('button');
      b2.className = 'mini-btn';
      b2.style.cssText = s.boostPaid ? 'background:#22C55E;color:#FFF;' : 'background:#E5E7EB;color:#6B7280;';
      b2.textContent = s.boostPaid ? '★ Verify UTR & Sponsor' : 'No Ad Paid';
      b2.onclick = () => {
        if (!s.boostPaid) {
          alert('Blocked: Seller has NOT paid the Ad Fee UTR yet!');
          return;
        }
        window.approveSellerItem(i, true);
      };
      const b3 = document.createElement('button');
      b3.className = 'mini-btn btn-del';
      b3.textContent = '✕';
      b3.onclick = () => window.rejectSellerItem(i);
      row.appendChild(img);
      row.appendChild(mid);
      row.appendChild(b1);
      row.appendChild(b2);
      row.appendChild(b3);
      sellerBox.appendChild(row);
    });
  }

    const myProds = JSON.parse(localStorage.getItem('zexaq_custom_products') || '[]');
  const myBox = document.getElementById('admin-my-prods');
  myBox.innerHTML = '';
  const countBadge = document.createElement('div');
  countBadge.style.cssText = 'font-size:11px;font-weight:800;color:#059669;margin-bottom:6px;';
  countBadge.textContent = 'Total Live Real Products: ' + myProds.length + ' (Showing latest 50 below)';
  myBox.appendChild(countBadge);

  myProds.slice(0, 50).forEach((p, i) => {
    const row = document.createElement('div');
    row.className = 'row-item';
    const img = document.createElement('img');
    img.src = p.image;
    const mid = document.createElement('div');
    mid.style.cssText = 'flex:1;min-width:0;font-size:11.5px;font-weight:700;';
    const isSellerProd = String(p.id || '').startsWith('seller-');
    const paidLabel = isSellerProd ? (p.boostPaid ? (' • PAID UTR: ' + p.boostUtr) : ' • Unpaid Ad') : ' • Owner Item';
    mid.textContent = p.title + ' • ₹' + Math.round(p.usdPrice * 84.5) + (p.sponsored ? ' ★' : '') + paidLabel;
    const b1 = document.createElement('button');
    b1.className = 'mini-btn';
    b1.style.cssText = 'background:#FEF08A;color:#713F12;';
    b1.textContent = p.sponsored ? 'Unboost' : (isSellerProd && !p.boostPaid ? 'Unpaid' : '★ Boost');
    b1.onclick = () => {
      if (!p.sponsored && isSellerProd && !p.boostPaid) {
        alert('Blocked: Seller has NOT paid Ad Fee UTR yet!');
        return;
      }
      window.toggleSponsorProd(i);
    };
    const b2 = document.createElement('button');
    b2.className = 'mini-btn btn-del';
    b2.textContent = 'Del';
    b2.onclick = () => window.delCustomProd(i);
    row.appendChild(img);
    row.appendChild(mid);
    row.appendChild(b1);
    row.appendChild(b2);
    myBox.appendChild(row);
  });


  const pay = JSON.parse(localStorage.getItem('zexaq_admin_payment') || '{}');
  if (pay.upiId) document.getElementById('cfg-upi').value = pay.upiId;
  if (pay.commissionPct) document.getElementById('cfg-commission').value = pay.commissionPct;
  if (pay.adFeeInr) document.getElementById('cfg-ad-fee').value = pay.adFeeInr;
  if (pay.externalLink) document.getElementById('cfg-ext-link').value = pay.externalLink;
  if (pay.catalogMode && document.getElementById('cfg-catalog-mode')) {
    document.getElementById('cfg-catalog-mode').value = pay.catalogMode;
  }
  const cpn = JSON.parse(localStorage.getItem('zexaq_admin_coupon') || '{}');
  if (cpn.code) document.getElementById('cfg-coupon-code').value = cpn.code;
  if (cpn.discount) document.getElementById('cfg-coupon-disc').value = cpn.discount;
  const links = JSON.parse(localStorage.getItem('zexaq_admin_store_links') || '{}');
  if (links.playStoreUrl) document.getElementById('cfg-play-url').value = links.playStoreUrl;
  if (links.appStoreUrl) document.getElementById('cfg-ios-url').value = links.appStoreUrl;

  const commRate = Number(pay.commissionPct || 15);
  const orders = JSON.parse(localStorage.getItem('vexa_orders') || '[]');
  const ordBox = document.getElementById('admin-orders-box');
  ordBox.innerHTML = '';
  if (orders.length === 0) {
    const p = document.createElement('p');
    p.className = 'card-sub';
    p.textContent = 'No customer orders yet.';
    ordBox.appendChild(p);
  } else {
    orders.forEach((o, idx) => {
      const rawTotal = o.total || o.totalPrice || o.amount || o.price || '0';
      const amtNum = Number(o.inrAmount || String(rawTotal).replace(/[^0-9.]/g, '') || 0);
      const yourProfit = Math.round((amtNum * commRate) / 100);
      const sellerShare = Math.max(0, amtNum - yourProfit);
      const totalLabel = String(rawTotal).includes('₹') || String(rawTotal).includes('$') ? rawTotal : ('₹' + amtNum);
      const itemsLabel = o.itemsSummary || (Array.isArray(o.items) ? o.items.map(x => x.title).join(', ') : 'ZEXAQ Order');
      const buyerPhone = o.phone || o.mobile || o.customerPhone || 'Verified Buyer';
      const fullAddr = [o.address, o.city, o.state, o.pincode].filter(Boolean).join(', ') || 'Address Provided';

      const card = document.createElement('div');
      card.className = 'row-item';
      card.style.cssText = 'display:block;padding:12px;';

      const head = document.createElement('div');
      head.style.cssText = 'font-size:12px;font-weight:800;color:#3E140F;';
      head.textContent = '#' + (o.id || 'ORD') + ' • ' + totalLabel + ' | Your Profit: ₹' + yourProfit + ' • Seller Payout: ₹' + sellerShare;

      const prodLine = document.createElement('div');
      prodLine.style.cssText = 'font-size:11.5px;font-weight:700;margin-top:4px;';
      prodLine.textContent = 'Items: ' + itemsLabel;

      const buyerLine = document.createElement('div');
      buyerLine.style.cssText = 'font-size:11px;color:#374151;margin-top:3px;';
      buyerLine.textContent = 'Buyer: ' + (o.name || 'Customer') + ' (' + buyerPhone + ') • Payment: ' + (o.paymentMethod || 'UPI');

      const addrLine = document.createElement('div');
      addrLine.style.cssText = 'font-size:10.5px;color:#686B78;margin-top:2px;';
      addrLine.textContent = 'Delivery Address: ' + fullAddr;

      const trackGrid = document.createElement('div');
      trackGrid.className = 'grid-2';
      trackGrid.style.marginTop = '8px';

      const stSel = document.createElement('select');
      ['Confirmed', 'Packed', 'Shipped', 'Out for Delivery', 'Delivered', 'Cancelled'].forEach(stName => {
        const opt = document.createElement('option');
        opt.value = stName;
        opt.textContent = 'Status: ' + stName;
        if ((o.status || 'Confirmed') === stName) opt.selected = true;
        stSel.appendChild(opt);
      });

      const courierInp = document.createElement('input');
      courierInp.placeholder = 'Courier (e.g. Delhivery)';
      courierInp.value = o.courier || '';

      const awbInp = document.createElement('input');
      awbInp.placeholder = 'Tracking AWB No.';
      awbInp.value = o.trackingId || '';

      const saveTrackBtn = document.createElement('button');
      saveTrackBtn.type = 'button';
      saveTrackBtn.className = 'btn-primary';
      saveTrackBtn.style.marginTop = '6px';
      saveTrackBtn.textContent = 'Update Tracking';
      saveTrackBtn.onclick = () => {
        window.updateOrderTracking(idx, stSel.value, courierInp.value.trim(), awbInp.value.trim());
        saveTrackBtn.textContent = '✓ Tracking Live!';
      };

      trackGrid.appendChild(stSel);
      trackGrid.appendChild(courierInp);
      trackGrid.appendChild(awbInp);
      trackGrid.appendChild(saveTrackBtn);

      card.appendChild(head);
      card.appendChild(prodLine);
      card.appendChild(buyerLine);
      card.appendChild(addrLine);
      card.appendChild(trackGrid);
      ordBox.appendChild(card);
    });
  }
}
  

/* === 5-LAYER ANTI-BOT, ANTI-BRUTE-FORCE & INTRUDER SHIELD === */
const FAIL_COUNT_KEY = 'zexaq_vault_fail_count';
const LOCK_UNTIL_KEY = 'zexaq_vault_lock_until';
const INTRUDER_LOG_KEY = 'zexaq_vault_intruder_logs';
const vaultLoadedAt = Date.now();
let lastActivityTime = Date.now();

function logIntruderEvent(reason) {
  const logs = JSON.parse(localStorage.getItem(INTRUDER_LOG_KEY) || '[]');
  logs.unshift({
    time: new Date().toLocaleString(),
    reason: reason,
    agent: (navigator.userAgent || 'Unknown').slice(0, 55)
  });
  localStorage.setItem(INTRUDER_LOG_KEY, JSON.stringify(logs.slice(0, 20)));
}

function checkVaultFreezeState() {
  const lockUntil = Number(localStorage.getItem(LOCK_UNTIL_KEY) || 0);
  const errEl = document.getElementById('pin-err');
  const unlockBtn = document.getElementById('unlock-admin-btn');
  if (lockUntil > Date.now()) {
    const minsLeft = Math.ceil((lockUntil - Date.now()) / 60000);
    if (errEl) {
      errEl.textContent = 'VAULT FROZEN: Too many failed attempts. Try after ' + minsLeft + ' min.';
      errEl.style.display = 'block';
    }
    if (unlockBtn) unlockBtn.disabled = true;
    return true;
  }
  if (unlockBtn) unlockBtn.disabled = false;
  return false;
}
checkVaultFreezeState();

document.getElementById('unlock-admin-btn').addEventListener('click', function(e) {
  if (checkVaultFreezeState()) {
    e.stopImmediatePropagation();
    return;
  }
  const trapVal = (document.getElementById('bot-trap-field')?.value || '').trim();
  const isTooFast = (Date.now() - vaultLoadedAt) < 400;
  if (trapVal !== '' || isTooFast) {
    e.stopImmediatePropagation();
    logIntruderEvent('Automated Bot Blocked (Honeypot / Speed Trap)');
    localStorage.setItem(LOCK_UNTIL_KEY, String(Date.now() + 15 * 60 * 1000));
    checkVaultFreezeState();
    return;
  }

  const enteredPin = (document.getElementById('admin-pin-inp').value || '').trim();
  const realPin = localStorage.getItem(SEC_PIN_KEY) || '7860';
  if (enteredPin !== realPin) {
    const fails = Number(localStorage.getItem(FAIL_COUNT_KEY) || 0) + 1;
    localStorage.setItem(FAIL_COUNT_KEY, String(fails));
    logIntruderEvent('Failed PIN Attempt #' + fails);
    if (fails >= 3) {
      localStorage.setItem(LOCK_UNTIL_KEY, String(Date.now() + 15 * 60 * 1000));
      localStorage.setItem(FAIL_COUNT_KEY, '0');
      checkVaultFreezeState();
    }
  } else {
    localStorage.setItem(FAIL_COUNT_KEY, '0');
  }
}, true);

['click', 'touchstart', 'keydown'].forEach(evt => {
  document.addEventListener(evt, () => { lastActivityTime = Date.now(); }, { passive: true });
});

setInterval(() => {
  const gate = document.getElementById('pin-gate');
  if (gate && gate.style.display === 'none' && (Date.now() - lastActivityTime) > 15 * 60 * 1000) {
    document.getElementById('lock-vault-now-btn')?.click();
  }
}, 15000);

const origRenderSecLists = renderSecurityLists;
renderSecurityLists = function() {
  origRenderSecLists();
  const box = document.getElementById('intruder-log-box');
  if (!box) return;
  const logs = JSON.parse(localStorage.getItem(INTRUDER_LOG_KEY) || '[]');
  box.innerHTML = '';
  if (logs.length === 0) {
    const p = document.createElement('p');
    p.className = 'card-sub';
    p.textContent = '✓ Clean: Zero bot or unauthorized attempts detected.';
    box.appendChild(p);
  } else {
    logs.forEach(item => {
      const row = document.createElement('div');
      row.className = 'row-item';
      row.style.display = 'block';
      row.textContent = '⚠ ' + item.reason + ' • ' + item.time;
      box.appendChild(row);
    });
  }
};

document.getElementById('clear-intruder-log-btn')?.addEventListener('click', function() {
  localStorage.removeItem(INTRUDER_LOG_KEY);
  renderSecurityLists();
});

(function(){
  const b = JSON.parse(localStorage.getItem('zexaq_admin_brand') || '{}');
  if (document.getElementById('cfg-site-url')) document.getElementById('cfg-site-url').value = b.siteUrl || ('https://orbi195' + '.vercel.app');
  if (document.getElementById('cfg-support-email')) document.getElementById('cfg-support-email').value = b.supportEmail || 'support@zexaq.com';
})();

(function(){
  const w = JSON.parse(localStorage.getItem('zexaq_admin_wa') || '{}');
  if (document.getElementById('cfg-wa-phone-id')) document.getElementById('cfg-wa-phone-id').value = w.phoneNumberId || '1431419446732052';
  if (document.getElementById('cfg-wa-token') && w.accessToken) document.getElementById('cfg-wa-token').value = w.accessToken;
})();

window.addEventListener('error', function(ev) {
  alert('Admin JS Error: ' + (ev.message || 'Error') + ' (Line ' + (ev.lineno || '?') + ')');
});
