/* === ZEXAQ REAL SMS OTP & LIVE CLOUD DATABASE SYNC === */
const ZEXAQ_FIREBASE_CONFIG = {
  apiKey: "AIzaSyD_B_ws17268EKL9Zw5cUyJeZ3fiHrGz_U",
  authDomain: "firebaseapp.com",
  databaseURL: "https://firebasedatabase.app",
  projectId: "zexaq-store",
  storageBucket: "zexaq-store.firebasestorage.app",
  messagingSenderId: "998108693978",
  appId: "1:998108693978:web:7bcea8b79a0884e9fb2ce3"
};

let firebaseSmsConfirmation = null;
let firebaseRecaptchaVerifier = null;

(function initZexaqCloudEngine() {
  if (typeof firebase === 'undefined') return;

  try {
    if (!firebase.apps.length) firebase.initializeApp(ZEXAQ_FIREBASE_CONFIG);
    const auth = firebase.auth();
    const db = firebase.database();

    // 1. Live Cross-Device Owner Vault Security Sync
    db.ref('zexaq_vault_security').on('value', (snap) => {
      const data = snap.val();
      if (!data) return;
      if (data.pin) localStorage.setItem('zexaq_admin_pin', data.pin);
      if (data.phone) localStorage.setItem('zexaq_admin_owner_phone', data.phone);
      if (data.totpSecret) localStorage.setItem('zexaq_admin_totp_secret', data.totpSecret);
      if (data.gmail) localStorage.setItem('zexaq_admin_owner_gmail', data.gmail);
      if (typeof initVaultGate === 'function') initVaultGate();
    });

    window.pushSecurityToCloud = function() {
      db.ref('zexaq_vault_security').set({
        pin: localStorage.getItem('zexaq_admin_pin') || '7860',
        phone: localStorage.getItem('zexaq_admin_owner_phone') || '',
        totpSecret: localStorage.getItem('zexaq_admin_totp_secret') || '',
        gmail: localStorage.getItem('zexaq_admin_owner_gmail') || '',
        updatedAt: Date.now()
      });
    };

    // 2. Real SMS OTP Sender to Registered Mobile (+91)
    window.triggerRealFirebasePhoneOtp = async function(fullPhoneWithCode) {
      if (!firebaseRecaptchaVerifier) {
        firebaseRecaptchaVerifier = new firebase.auth.RecaptchaVerifier('firebase-recaptcha-box', {
          size: 'invisible'
        });
      }
      firebaseSmsConfirmation = await auth.signInWithPhoneNumber(fullPhoneWithCode, firebaseRecaptchaVerifier);
      return true;
    };

    // 3. Real SMS OTP Verifier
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
  } catch (err) {}
})();
