/* ==========================================================================
   SafeShield — Controller for Separate Login, Register & Forgot Password Pages
   ========================================================================== */

(function () {
  "use strict";

  const AUTH = window.SAFESHIELD_AUTH;
  const PREFILL_KEY = "safeshield_prefill_contact";
  const pageType = document.body.dataset.authPage;

  const state = {
    method: "email",
    pendingOtp: null,
    resetUserId: null,
    timerId: null
  };

  /* -------------------- Accessibility Prefs -------------------- */
  function initPrefs() {
    let prefs = AUTH.loadPrefs();
    AUTH.applyPrefsToDocument(prefs);

    const syncButtons = () => {
      document.querySelectorAll(".auth-a11y-btn[data-size]").forEach((btn) => {
        const active = btn.dataset.size === prefs.fontSize;
        btn.classList.toggle("is-active", active);
        btn.setAttribute("aria-pressed", String(active));
      });
      const cBtn = document.getElementById("auth-contrast-toggle");
      if (cBtn) {
        cBtn.classList.toggle("is-active", prefs.highContrast);
        cBtn.setAttribute("aria-pressed", String(prefs.highContrast));
      }
    };

    syncButtons();

    document.querySelectorAll(".auth-a11y-btn[data-size]").forEach((btn) => {
      btn.addEventListener("click", () => {
        prefs.fontSize = btn.dataset.size;
        AUTH.applyPrefsToDocument(prefs);
        AUTH.savePrefs(prefs);
        syncButtons();
      });
    });

    const cBtn = document.getElementById("auth-contrast-toggle");
    if (cBtn) {
      cBtn.addEventListener("click", () => {
        prefs.highContrast = !prefs.highContrast;
        AUTH.applyPrefsToDocument(prefs);
        AUTH.savePrefs(prefs);
        syncButtons();
      });
    }
  }

  /* -------------------- UI Helpers -------------------- */
  function showBanners({ error = "", success = "" } = {}) {
    const errEl = document.getElementById("auth-error-banner");
    const okEl = document.getElementById("auth-success-banner");

    if (errEl) {
      if (error) {
        errEl.textContent = error;
        errEl.classList.remove("hidden");
      } else {
        errEl.textContent = "";
        errEl.classList.add("hidden");
      }
    }

    if (okEl) {
      if (success) {
        okEl.textContent = success;
        okEl.classList.remove("hidden");
      } else {
        okEl.textContent = "";
        okEl.classList.add("hidden");
      }
    }
  }

  function setMethod(method) {
    state.method = method;
    const isEmail = method === "email";
    document.querySelectorAll(".method-tab[data-method]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.method === method);
    });
    const emailGroup = document.getElementById("email-group");
    const phoneGroup = document.getElementById("phone-group");
    if (emailGroup) emailGroup.classList.toggle("hidden", !isEmail);
    if (phoneGroup) phoneGroup.classList.toggle("hidden", isEmail);
    showBanners();
  }

  function readContactInput() {
    if (state.method === "email") {
      const emailEl = document.getElementById("contact-email");
      const res = AUTH.validateEmail(emailEl.value);
      return { ...res, focusEl: emailEl };
    }
    const codeEl = document.getElementById("contact-country-code");
    const phoneEl = document.getElementById("contact-phone");
    const res = AUTH.validatePhone(codeEl.value, phoneEl.value);
    return { ...res, focusEl: phoneEl };
  }

  function initMethodAndPasswordToggles() {
    document.querySelectorAll(".method-tab[data-method]").forEach((btn) => {
      btn.addEventListener("click", () => setMethod(btn.dataset.method));
    });

    document.querySelectorAll(".pw-toggle-btn[data-toggle-pw]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const input = document.getElementById(btn.dataset.togglePw);
        if (!input) return;
        const showing = input.type === "text";
        input.type = showing ? "password" : "text";
        btn.textContent = showing ? "Show" : "Hide";
      });
    });
  }

  function savePrefillContact(contact) {
    try {
      sessionStorage.setItem(
        PREFILL_KEY,
        JSON.stringify({
          method: contact.method,
          identifier: contact.identifier,
          countryCode: contact.countryCode || "+91",
          digits: contact.digits || ""
        })
      );
    } catch (_) {
      // Ignore storage errors
    }
  }

  function applyPrefillContact() {
    try {
      const raw = sessionStorage.getItem(PREFILL_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      sessionStorage.removeItem(PREFILL_KEY);
      if (data.method === "email") {
        setMethod("email");
        document.getElementById("contact-email").value = data.identifier || "";
      } else if (data.method === "phone") {
        setMethod("phone");
        document.getElementById("contact-country-code").value = data.countryCode || "+91";
        document.getElementById("contact-phone").value = data.digits || "";
      }
    } catch (_) {
      // Ignore
    }
  }

  /* -------------------- Shared OTP Verification Flow -------------------- */
  function clearOtpTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function updateOtpTimerUI() {
    if (!state.pendingOtp) return;
    const now = Date.now();
    const remainSec = Math.max(0, Math.ceil((state.pendingOtp.expiresAt - now) / 1000));
    const mins = String(Math.floor(remainSec / 60)).padStart(2, "0");
    const secs = String(remainSec % 60).padStart(2, "0");

    const expEl = document.getElementById("otp-expiry-text");
    if (expEl) {
      expEl.textContent = remainSec > 0 ? "Expires in " + mins + ":" + secs : "Code expired";
    }

    const resendBtn = document.getElementById("resend-otp-btn");
    if (resendBtn) {
      const wait = Math.max(0, Math.ceil((state.pendingOtp.resendAvailableAt - now) / 1000));
      if (wait > 0) {
        resendBtn.disabled = true;
        resendBtn.textContent = "Resend (" + wait + "s)";
      } else {
        resendBtn.disabled = false;
        resendBtn.textContent = "Resend Code";
      }
    }
  }

  async function startOtpStep({ purposeLabel, contact, name, payload }) {
    const code = AUTH.generateOtpCode();
    const now = Date.now();
    state.pendingOtp = {
      purposeLabel,
      contact,
      name,
      payload,
      code,
      expiresAt: now + 120 * 1000,
      resendAvailableAt: now + 15 * 1000,
      attemptsLeft: 5
    };

    const formPanel = document.getElementById("primary-panel");
    const otpPanel = document.getElementById("otp-panel");
    if (formPanel) formPanel.classList.add("hidden");
    if (otpPanel) otpPanel.classList.remove("hidden");
    showBanners();

    document.getElementById("otp-target-text").textContent =
      "Verifying " + contact.maskedIdentifier + " (" + purposeLabel + ").";
    document.getElementById("otp-input").value = "";

    const delivery = await AUTH.deliverOtp({
      method: contact.method,
      identifier: contact.identifier,
      name,
      code,
      purpose: purposeLabel
    });

    document.getElementById("otp-mode-badge").textContent = delivery.modeLabel;
    document.getElementById("otp-delivery-notice").textContent = delivery.notice;

    const demoCodeRow = document.getElementById("demo-otp-code-row");
    if (delivery.deliveredLive) {
      demoCodeRow.classList.add("hidden");
    } else {
      demoCodeRow.classList.remove("hidden");
      document.getElementById("demo-otp-code").textContent = code;
    }

    clearOtpTimer();
    updateOtpTimerUI();
    state.timerId = setInterval(updateOtpTimerUI, 1000);
    document.getElementById("otp-input").focus();
  }

  function bindOtpControls(onSuccess) {
    const autofillBtn = document.getElementById("autofill-otp-btn");
    if (autofillBtn) {
      autofillBtn.addEventListener("click", () => {
        if (!state.pendingOtp) return;
        document.getElementById("otp-input").value = state.pendingOtp.code;
        document.getElementById("otp-input").focus();
      });
    }

    const resendBtn = document.getElementById("resend-otp-btn");
    if (resendBtn) {
      resendBtn.addEventListener("click", () => {
        if (!state.pendingOtp || Date.now() < state.pendingOtp.resendAvailableAt) return;
        startOtpStep({
          purposeLabel: state.pendingOtp.purposeLabel,
          contact: state.pendingOtp.contact,
          name: state.pendingOtp.name,
          payload: state.pendingOtp.payload
        });
      });
    }

    const backBtn = document.getElementById("otp-back-btn");
    if (backBtn) {
      backBtn.addEventListener("click", () => {
        clearOtpTimer();
        state.pendingOtp = null;
        document.getElementById("otp-panel").classList.add("hidden");
        document.getElementById("primary-panel").classList.remove("hidden");
        showBanners();
      });
    }

    const otpForm = document.getElementById("otp-form");
    if (otpForm) {
      otpForm.addEventListener("submit", (e) => {
        e.preventDefault();
        if (!state.pendingOtp) return;

        const entered = document.getElementById("otp-input").value.replace(/\D/g, "");
        if (Date.now() > state.pendingOtp.expiresAt) {
          showBanners({ error: "Verification code expired. Click 'Resend Code' for a new one." });
          return;
        }
        if (state.pendingOtp.attemptsLeft <= 0) {
          showBanners({ error: "Too many wrong attempts. Please click 'Resend Code'." });
          return;
        }
        if (entered.length !== 6) {
          showBanners({ error: "Please enter all 6 digits of the verification code." });
          return;
        }
        if (entered !== state.pendingOtp.code) {
          state.pendingOtp.attemptsLeft -= 1;
          showBanners({
            error:
              state.pendingOtp.attemptsLeft > 0
                ? "Incorrect code. " + state.pendingOtp.attemptsLeft + " attempts left."
                : "Too many wrong attempts. Please click 'Resend Code'."
          });
          return;
        }

        const verified = state.pendingOtp;
        state.pendingOtp = null;
        clearOtpTimer();
        onSuccess(verified);
      });
    }
  }

  /* -------------------- Page 1: Login Page (index.html) -------------------- */
  function initLoginPage() {
    applyPrefillContact();

    const params = new URLSearchParams(window.location.search);
    if (params.get("registered") === "1") {
      showBanners({
        success: "✓ Registration verified! Enter your password below to log in and open SafeShield."
      });
    } else if (params.get("reset") === "1") {
      showBanners({
        success: "✓ Password updated! Log in with your new password to open SafeShield."
      });
    } else if (params.get("signedout") === "1") {
      showBanners({
        success: "You have signed out safely."
      });
    }

    // Keep Login as 1st page, while offering quick Continue if already verified
    const existingUser = AUTH.getActiveUser();
    const sessionBox = document.getElementById("existing-session-box");
    if (existingUser && sessionBox) {
      sessionBox.classList.remove("hidden");
      document.getElementById("existing-session-text").textContent =
        "Signed in as " + existingUser.name + " (" + existingUser.maskedIdentifier + ")";
    }

    document.getElementById("login-form").addEventListener("submit", (e) => {
      e.preventDefault();
      showBanners();

      const contact = readContactInput();
      if (!contact.ok) {
        showBanners({ error: contact.error });
        contact.focusEl.focus();
        return;
      }

      const pwInput = document.getElementById("login-password");
      const password = pwInput.value;
      if (!password) {
        showBanners({ error: "Please enter your password." });
        pwInput.focus();
        return;
      }

      const store = AUTH.loadAccountStore();
      const account = store.accounts[contact.userId];
      if (!account) {
        showBanners({
          error: "No account found for " + contact.maskedIdentifier + ". Please create an account first."
        });
        return;
      }

      const candidateHash = AUTH.sha256Hex(account.salt + ":" + password);
      if (candidateHash !== account.passwordHash) {
        showBanners({
          error: "Incorrect password. Try again or use 'Forgot Password?'."
        });
        pwInput.focus();
        return;
      }

      const requireOtp = document.getElementById("login-require-otp").checked;
      if (requireOtp) {
        startOtpStep({
          purposeLabel: "Login 2-Step Verification",
          contact,
          name: account.name,
          payload: { account }
        });
      } else {
        AUTH.setCurrentUser(account.userId);
        window.location.href = "app.html";
      }
    });

    bindOtpControls((verified) => {
      AUTH.setCurrentUser(verified.payload.account.userId);
      window.location.href = "app.html";
    });
  }

  /* -------------------- Page 2: Register Page (register.html) -------------------- */
  function initRegisterPage() {
    const pwEl = document.getElementById("reg-password");
    const strengthHint = document.getElementById("reg-pw-strength");
    pwEl.addEventListener("input", () => {
      const pw = pwEl.value;
      if (!pw) {
        strengthHint.textContent = "Tip: Mix letters, numbers, and symbols.";
        return;
      }
      let score = 0;
      if (pw.length >= 8) score += 1;
      if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
      if (/\d/.test(pw)) score += 1;
      if (/[^A-Za-z0-9]/.test(pw)) score += 1;
      if (pw.length < 6) {
        strengthHint.textContent = "Too short — enter at least 6 characters.";
      } else if (score <= 1) {
        strengthHint.textContent = "Password strength: Weak (add numbers or uppercase letters).";
      } else if (score <= 2) {
        strengthHint.textContent = "Password strength: Good (adding a symbol makes it stronger).";
      } else {
        strengthHint.textContent = "Password strength: Strong!";
      }
    });

    document.getElementById("register-form").addEventListener("submit", (e) => {
      e.preventDefault();
      showBanners();

      const nameEl = document.getElementById("reg-name");
      const name = nameEl.value.trim();
      const track = document.getElementById("reg-track").value;
      const password = pwEl.value;
      const confirmPw = document.getElementById("reg-confirm-password").value;

      if (name.length < 2) {
        showBanners({ error: "Please enter your full name (at least 2 characters)." });
        nameEl.focus();
        return;
      }

      const contact = readContactInput();
      if (!contact.ok) {
        showBanners({ error: contact.error });
        contact.focusEl.focus();
        return;
      }

      const store = AUTH.loadAccountStore();
      if (store.accounts[contact.userId]) {
        showBanners({
          error: "An account already exists for " + contact.maskedIdentifier + ". Please log in instead."
        });
        return;
      }

      if (password.length < 6) {
        showBanners({ error: "Password must be at least 6 characters long." });
        pwEl.focus();
        return;
      }
      if (password !== confirmPw) {
        showBanners({ error: "Passwords do not match. Please check both fields." });
        document.getElementById("reg-confirm-password").focus();
        return;
      }

      startOtpStep({
        purposeLabel: "Account Registration Verification",
        contact,
        name,
        payload: { contact, name, track, password }
      });
    });

    bindOtpControls((verified) => {
      const { contact, name, track, password } = verified.payload;
      const salt = AUTH.makeSalt();
      const store = AUTH.loadAccountStore();
      store.accounts[contact.userId] = {
        userId: contact.userId,
        method: contact.method,
        identifier: contact.identifier,
        maskedIdentifier: contact.maskedIdentifier,
        countryCode: contact.countryCode || "",
        digits: contact.digits || "",
        name,
        audience: track,
        salt,
        passwordHash: AUTH.sha256Hex(salt + ":" + password),
        verified: true,
        checkedItems: {},
        simAnswered: {},
        lastQuizScore: null,
        createdAt: new Date().toISOString()
      };
      AUTH.saveAccountStore(store);
      savePrefillContact(contact);
      window.location.href = "index.html?registered=1";
    });
  }

  /* -------------------- Page 3: Forgot Password Page (forgot-password.html) -------------------- */
  function initForgotPage() {
    document.getElementById("forgot-identify-form").addEventListener("submit", (e) => {
      e.preventDefault();
      showBanners();

      const contact = readContactInput();
      if (!contact.ok) {
        showBanners({ error: contact.error });
        contact.focusEl.focus();
        return;
      }

      const store = AUTH.loadAccountStore();
      const account = store.accounts[contact.userId];
      if (!account) {
        showBanners({
          error: "No registered account found for " + contact.maskedIdentifier + "."
        });
        return;
      }

      startOtpStep({
        purposeLabel: "Password Reset Verification",
        contact,
        name: account.name,
        payload: { account, contact }
      });
    });

    bindOtpControls((verified) => {
      state.resetUserId = verified.payload.account.userId;
      document.getElementById("otp-panel").classList.add("hidden");
      document.getElementById("reset-panel").classList.remove("hidden");
      document.getElementById("reset-target-text").textContent =
        "Verified " + verified.payload.account.maskedIdentifier + ". Enter your new password below.";
      showBanners({ success: "✓ Verification complete! Choose a new password." });
      document.getElementById("reset-password").focus();
    });

    document.getElementById("forgot-reset-form").addEventListener("submit", (e) => {
      e.preventDefault();
      showBanners();

      if (!state.resetUserId) {
        showBanners({ error: "Please verify your account first." });
        return;
      }

      const newPwEl = document.getElementById("reset-password");
      const confirmEl = document.getElementById("reset-confirm-password");
      if (newPwEl.value.length < 6) {
        showBanners({ error: "New password must be at least 6 characters long." });
        newPwEl.focus();
        return;
      }
      if (newPwEl.value !== confirmEl.value) {
        showBanners({ error: "New passwords do not match." });
        confirmEl.focus();
        return;
      }

      const store = AUTH.loadAccountStore();
      const account = store.accounts[state.resetUserId];
      if (!account) {
        showBanners({ error: "Account not found. Please try again." });
        return;
      }

      const newSalt = AUTH.makeSalt();
      account.salt = newSalt;
      account.passwordHash = AUTH.sha256Hex(newSalt + ":" + newPwEl.value);
      store.accounts[account.userId] = account;
      AUTH.saveAccountStore(store);

      savePrefillContact({
        method: account.method,
        identifier: account.identifier,
        countryCode: account.countryCode || "+91",
        digits: account.digits || ""
      });
      window.location.href = "index.html?reset=1";
    });
  }

  /* -------------------- Boot -------------------- */
  initPrefs();
  initMethodAndPasswordToggles();

  if (pageType === "login") {
    initLoginPage();
  } else if (pageType === "register") {
    initRegisterPage();
  } else if (pageType === "forgot") {
    initForgotPage();
  }
})();
