/* ==========================================================================
   SafeShield — Shared Auth Storage, Hashing, Validation & OTP Delivery
   ========================================================================== */

(function () {
  "use strict";

  const PREFS_KEY = "safeshield_prefs_v2";
  const ACCOUNTS_KEY = "safeshield_accounts_v2";

  function readJson(key) {
    try {
      return JSON.parse(localStorage.getItem(key) || "{}");
    } catch (_) {
      return {};
    }
  }

  function writeJson(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {
      // Ignore storage errors in restricted contexts
    }
  }

  function sha256Hex(message) {
    const bytes = new TextEncoder().encode(message);
    const K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];
    const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    const bitLen = bytes.length * 8;
    const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
    const padded = new Uint8Array(paddedLen);
    padded.set(bytes);
    padded[bytes.length] = 0x80;
    const view = new DataView(padded.buffer);
    view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
    view.setUint32(paddedLen - 4, bitLen >>> 0, false);

    const W = new Uint32Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let off = 0; off < paddedLen; off += 64) {
      for (let i = 0; i < 16; i++) W[i] = view.getUint32(off + i * 4, false);
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(W[i - 15], 7) ^ rotr(W[i - 15], 18) ^ (W[i - 15] >>> 3);
        const s1 = rotr(W[i - 2], 17) ^ rotr(W[i - 2], 19) ^ (W[i - 2] >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ ((~e) & g);
        const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0;
      H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0;
      H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }
    return H.map((v) => v.toString(16).padStart(8, "0")).join("");
  }

  function makeSalt() {
    if (window.crypto && typeof window.crypto.getRandomValues === "function") {
      const arr = new Uint32Array(2);
      window.crypto.getRandomValues(arr);
      return arr[0].toString(16) + arr[1].toString(16);
    }
    return Math.random().toString(36).slice(2) + Date.now().toString(36);
  }

  function generateOtpCode() {
    if (window.crypto && typeof window.crypto.getRandomValues === "function") {
      const buf = new Uint32Array(1);
      window.crypto.getRandomValues(buf);
      return String(100000 + (buf[0] % 900000));
    }
    return String(Math.floor(100000 + Math.random() * 900000));
  }

  function loadPrefs() {
    const prefs = readJson(PREFS_KEY);
    return {
      fontSize: ["normal", "large", "xlarge"].includes(prefs.fontSize) ? prefs.fontSize : "normal",
      highContrast: Boolean(prefs.highContrast)
    };
  }

  function savePrefs(prefs) {
    writeJson(PREFS_KEY, {
      fontSize: prefs.fontSize,
      highContrast: Boolean(prefs.highContrast)
    });
  }

  function applyPrefsToDocument(prefs) {
    document.documentElement.setAttribute("data-font-size", prefs.fontSize);
    document.documentElement.setAttribute("data-contrast", prefs.highContrast ? "high" : "standard");
  }

  function loadAccountStore() {
    const raw = readJson(ACCOUNTS_KEY);
    return {
      currentUserId: typeof raw.currentUserId === "string" ? raw.currentUserId : null,
      accounts: raw.accounts && typeof raw.accounts === "object" ? raw.accounts : {}
    };
  }

  function saveAccountStore(store) {
    writeJson(ACCOUNTS_KEY, store);
  }

  function getActiveUser() {
    const store = loadAccountStore();
    if (!store.currentUserId) return null;
    const acc = store.accounts[store.currentUserId];
    return acc && acc.verified ? acc : null;
  }

  function setCurrentUser(userId) {
    const store = loadAccountStore();
    store.currentUserId = userId || null;
    saveAccountStore(store);
  }

  function maskEmail(email) {
    const parts = email.split("@");
    const local = parts[0] || "u";
    const domain = parts[1] || "example.com";
    if (local.length <= 2) return local[0] + "***@" + domain;
    return local.slice(0, 2) + "***" + local.slice(-1) + "@" + domain;
  }

  function maskPhone(countryCode, digits) {
    const visible = digits.slice(-4);
    const hiddenLen = Math.max(4, digits.length - 4);
    return countryCode + " " + "•".repeat(hiddenLen) + visible;
  }

  function validateEmail(rawEmail) {
    const email = String(rawEmail || "").trim().toLowerCase();
    if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)) {
      return {
        ok: false,
        error: "Please enter a valid email address (for example, name@gmail.com)."
      };
    }
    return {
      ok: true,
      userId: "email:" + email,
      method: "email",
      identifier: email,
      maskedIdentifier: maskEmail(email)
    };
  }

  function validatePhone(countryCode, rawPhone) {
    const digits = String(rawPhone || "").replace(/\D/g, "");
    const needsTen = countryCode === "+91" || countryCode === "+1";
    if ((needsTen && digits.length !== 10) || (!needsTen && (digits.length < 7 || digits.length > 15))) {
      return {
        ok: false,
        error: needsTen
          ? "Please enter a valid 10-digit mobile number."
          : "Please enter a valid phone number (7 to 15 digits)."
      };
    }
    const fullPhone = countryCode + digits;
    return {
      ok: true,
      userId: "phone:" + fullPhone,
      method: "phone",
      identifier: fullPhone,
      maskedIdentifier: maskPhone(countryCode, digits),
      countryCode,
      digits
    };
  }

  function hasEmailJsConfig() {
    const cfg = window.SAFESHIELD_AUTH_CONFIG && window.SAFESHIELD_AUTH_CONFIG.emailjs;
    return Boolean(cfg && cfg.publicKey && cfg.serviceId && cfg.templateId);
  }

  async function deliverOtp({ method, identifier, name, code, purpose }) {
    if (method === "email" && hasEmailJsConfig()) {
      const cfg = window.SAFESHIELD_AUTH_CONFIG.emailjs;
      try {
        const res = await fetch("https://api.emailjs.com/api/v1.0/email/send", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            service_id: cfg.serviceId,
            template_id: cfg.templateId,
            user_id: cfg.publicKey,
            template_params: {
              to_email: identifier,
              to_name: name || "SafeShield User",
              otp_code: code,
              purpose
            }
          })
        });
        if (res.ok) {
          return {
            deliveredLive: true,
            modeLabel: "Live Email Sent",
            notice:
              "A 6-digit verification code has been emailed to " + identifier + ". Check your inbox (and spam folder)."
          };
        }
      } catch (_) {
        // Fall back safely to demo notice if offline or blocked
      }
    }

    const channelExplain =
      method === "phone"
        ? "Static sites on GitHub Pages cannot send real SMS directly without an external SMS/Auth backend (like Firebase Phone Auth)."
        : "No EmailJS key is configured in auth-config.js yet, so this static site generated a local verification code.";

    return {
      deliveredLive: false,
      modeLabel: "Demo OTP Mode",
      notice: channelExplain + " Use the 6-digit code shown below to complete verification."
    };
  }

  window.SAFESHIELD_AUTH = {
    sha256Hex,
    makeSalt,
    generateOtpCode,
    loadPrefs,
    savePrefs,
    applyPrefsToDocument,
    loadAccountStore,
    saveAccountStore,
    getActiveUser,
    setCurrentUser,
    validateEmail,
    validatePhone,
    deliverOtp
  };
})();
