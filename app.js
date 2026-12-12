/* ==========================================================================
   SafeShield — Interactive Application Logic
   ========================================================================== */

(function () {
  "use strict";

  const DATA = window.SAFESHIELD_DATA;
  const PREFS_KEY = "safeshield_prefs_v2";
  const ACCOUNTS_KEY = "safeshield_accounts_v2";

  const state = {
    audience: "all",
    scamCategory: "all",
    searchQuery: "",
    simIndex: 0,
    simAnswered: {}, // { [scenarioId]: boolean (wasUserCorrect) }
    quizIndex: 0,
    quizScore: 0,
    quizFinished: false,
    lastQuizScore: null,
    checkedItems: {},
    fontSize: "normal",
    highContrast: false,
    user: null
  };

  /* -------------------- Storage & Crypto Helpers -------------------- */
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
      // Ignore storage errors in restricted environments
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

  function applyAccountProgress(account) {
    state.checkedItems =
      account && account.checkedItems && typeof account.checkedItems === "object"
        ? { ...account.checkedItems }
        : {};
    state.simAnswered =
      account && account.simAnswered && typeof account.simAnswered === "object"
        ? { ...account.simAnswered }
        : {};
    state.lastQuizScore =
      account && typeof account.lastQuizScore === "number" ? account.lastQuizScore : null;
    state.audience =
      account && ["all", "student", "senior"].includes(account.audience)
        ? account.audience
        : "all";
  }

  function loadState() {
    const prefs = readJson(PREFS_KEY);
    if (["normal", "large", "xlarge"].includes(prefs.fontSize)) {
      state.fontSize = prefs.fontSize;
    }
    if (typeof prefs.highContrast === "boolean") {
      state.highContrast = prefs.highContrast;
    }

    const store = loadAccountStore();
    const active = store.currentUserId ? store.accounts[store.currentUserId] : null;
    if (active && active.verified) {
      state.user = active;
      applyAccountProgress(active);
    } else {
      state.user = null;
      applyAccountProgress(null);
    }
  }

  function saveState() {
    writeJson(PREFS_KEY, {
      fontSize: state.fontSize,
      highContrast: state.highContrast
    });

    if (state.user && state.user.userId) {
      const store = loadAccountStore();
      const existing = store.accounts[state.user.userId] || state.user;
      const updated = {
        ...existing,
        audience: state.audience,
        checkedItems: state.checkedItems,
        simAnswered: state.simAnswered,
        lastQuizScore: state.lastQuizScore
      };
      store.currentUserId = state.user.userId;
      store.accounts[state.user.userId] = updated;
      state.user = updated;
      saveAccountStore(store);
    }
  }

  /* -------------------- Speech Synthesis (Read Aloud) -------------------- */
  const speechSupported =
    "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance === "function";
  const stopSpeechBtn = document.getElementById("stop-speech-btn");
  const speechBanner = document.getElementById("speech-banner");

  let activeUtterance = null;
  let speechQueue = [];
  let speechTimer = null;
  let cachedVoices = [];
  let speechSessionId = 0;

  function showSpeechBanner(msg) {
    if (!speechBanner) return;
    speechBanner.textContent = msg;
    speechBanner.classList.remove("hidden");
  }

  function hideSpeechBanner() {
    if (!speechBanner) return;
    speechBanner.textContent = "";
    speechBanner.classList.add("hidden");
  }

  function refreshVoices() {
    if (!speechSupported) return [];
    cachedVoices = window.speechSynthesis.getVoices() || [];
    return cachedVoices;
  }

  if (speechSupported) {
    refreshVoices();
    if ("onvoiceschanged" in window.speechSynthesis) {
      window.speechSynthesis.addEventListener("voiceschanged", refreshVoices);
    }
  }

  function pickPreferredVoice() {
    const voices = cachedVoices.length ? cachedVoices : refreshVoices();
    if (!voices.length) return null;
    // Prefer local English voice (avoids silent network-voice stalls)
    return (
      voices.find((v) => v.localService && /^en[-_]/i.test(v.lang)) ||
      voices.find((v) => /^en[-_]/i.test(v.lang)) ||
      voices.find((v) => v.localService) ||
      voices[0]
    );
  }

  function splitIntoSpeechChunks(text) {
    const clean = String(text || "").replace(/\s+/g, " ").trim();
    if (!clean) return [];
    const sentences = clean.match(/[^.!?]+[.!?]*/g) || [clean];
    const chunks = [];
    let current = "";

    sentences.forEach((s) => {
      const part = s.trim();
      if (!part) return;
      if ((current + " " + part).trim().length <= 180) {
        current = (current + " " + part).trim();
      } else {
        if (current) chunks.push(current);
        if (part.length <= 180) {
          current = part;
        } else {
          // Break very long sentences by commas/spaces
          const words = part.split(" ");
          let buf = "";
          words.forEach((w) => {
            if ((buf + " " + w).trim().length <= 180) {
              buf = (buf + " " + w).trim();
            } else {
              if (buf) chunks.push(buf);
              buf = w;
            }
          });
          current = buf;
        }
      }
    });
    if (current) chunks.push(current);
    return chunks;
  }

  function playNextChunk(sessionId) {
    if (sessionId !== speechSessionId) return;
    if (!speechQueue.length) {
      activeUtterance = null;
      stopSpeechBtn.classList.add("hidden");
      hideSpeechBanner();
      return;
    }

    const chunk = speechQueue.shift();
    const utterance = new SpeechSynthesisUtterance(chunk);
    activeUtterance = utterance;

    const voice = pickPreferredVoice();
    if (voice) {
      utterance.voice = voice;
      utterance.lang = voice.lang;
    } else {
      utterance.lang = "en-US";
    }
    utterance.rate = 0.96;
    utterance.pitch = 1;
    utterance.volume = 1;

    utterance.onstart = () => {
      if (sessionId !== speechSessionId) return;
      stopSpeechBtn.classList.remove("hidden");
      showSpeechBanner("Reading aloud… Click 'Stop Audio' anytime to pause.");
    };

    utterance.onend = () => {
      if (sessionId !== speechSessionId) return;
      playNextChunk(sessionId);
    };

    utterance.onerror = (evt) => {
      if (sessionId !== speechSessionId) return;
      if (evt && (evt.error === "canceled" || evt.error === "interrupted")) {
        return;
      }
      activeUtterance = null;
      speechQueue = [];
      stopSpeechBtn.classList.add("hidden");
      showSpeechBanner(
        "Audio could not play in this viewer (" +
          (evt && evt.error ? evt.error : "no system voice") +
          "). Please open index.html in Microsoft Edge or Google Chrome and check your device volume."
      );
    };

    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }
    window.speechSynthesis.speak(utterance);
  }

  function speakText(text) {
    if (!speechSupported) {
      showSpeechBanner(
        "Read Aloud is not supported in this browser. Please open the page in Microsoft Edge or Google Chrome."
      );
      return;
    }

    clearTimeout(speechTimer);
    speechSessionId += 1;
    const mySession = speechSessionId;
    speechQueue = splitIntoSpeechChunks(text);
    if (!speechQueue.length) return;

    const wasBusy =
      window.speechSynthesis.speaking || window.speechSynthesis.pending;
    window.speechSynthesis.cancel();
    stopSpeechBtn.classList.remove("hidden");

    // Small delay after cancel() avoids Chromium silently dropping the new utterance
    speechTimer = setTimeout(() => {
      if (mySession !== speechSessionId) return;
      const voices = refreshVoices();
      if (!voices.length) {
        showSpeechBanner(
          "Attempting audio… If you cannot hear anything, open index.html in Edge/Chrome or enable Windows Speech voices."
        );
      }
      playNextChunk(mySession);
    }, wasBusy ? 90 : 20);
  }

  function stopSpeech() {
    clearTimeout(speechTimer);
    speechSessionId += 1;
    speechQueue = [];
    activeUtterance = null;
    if (speechSupported) {
      window.speechSynthesis.cancel();
    }
    stopSpeechBtn.classList.add("hidden");
    hideSpeechBanner();
  }

  /* -------------------- Accessibility & Navigation -------------------- */
  function applyAccessibility() {
    document.documentElement.setAttribute("data-font-size", state.fontSize);
    document.documentElement.setAttribute(
      "data-contrast",
      state.highContrast ? "high" : "standard"
    );

    document.querySelectorAll(".a11y-btn[data-size], .auth-a11y-btn[data-size]").forEach((btn) => {
      const active = btn.dataset.size === state.fontSize;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    const contrastBtn = document.getElementById("contrast-toggle");
    contrastBtn.classList.toggle("is-active", state.highContrast);
    contrastBtn.setAttribute("aria-pressed", String(state.highContrast));

    const authContrastBtn = document.getElementById("auth-contrast-toggle");
    authContrastBtn.classList.toggle("is-active", state.highContrast);
    authContrastBtn.setAttribute("aria-pressed", String(state.highContrast));
  }

  function setupAccessibilityControls() {
    document.querySelectorAll(".a11y-btn[data-size], .auth-a11y-btn[data-size]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.fontSize = btn.dataset.size;
        applyAccessibility();
        saveState();
      });
    });

    const toggleContrast = () => {
      state.highContrast = !state.highContrast;
      applyAccessibility();
      saveState();
    };
    document.getElementById("contrast-toggle").addEventListener("click", toggleContrast);
    document.getElementById("auth-contrast-toggle").addEventListener("click", toggleContrast);

    stopSpeechBtn.addEventListener("click", stopSpeech);

    document.getElementById("test-speech-btn").addEventListener("click", () => {
      speakText(
        "Audio check successful. SafeShield Read Aloud is ready to help you stay safe online."
      );
    });

    const navToggle = document.getElementById("nav-toggle");
    const primaryNav = document.getElementById("primary-nav");
    navToggle.addEventListener("click", () => {
      const open = primaryNav.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", String(open));
    });

    primaryNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        primaryNav.classList.remove("is-open");
        navToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* -------------------- Audience Switcher & Dashboard -------------------- */
  function applyAudience() {
    const content = DATA.audienceContent[state.audience];
    document.getElementById("hero-title").textContent = content.title;
    document.getElementById("hero-subtitle").textContent = content.subtitle;
    document.getElementById("audience-badge").textContent = content.badge;
    document.getElementById("recommended-tip").textContent = content.nextTip;

    document.querySelectorAll(".audience-pill").forEach((pill) => {
      const active = pill.dataset.audience === state.audience;
      pill.classList.toggle("is-active", active);
      pill.setAttribute("aria-pressed", String(active));
    });

    // Sync scam filter neatly if user picks student or senior
    if (state.audience === "student" || state.audience === "senior") {
      state.scamCategory = state.audience;
    } else {
      state.scamCategory = "all";
    }
    syncFilterTabs();
    renderScams();
  }

  function updateDashboard() {
    const totalChecklist = DATA.checklistGroups.reduce(
      (sum, g) => sum + g.items.length,
      0
    );
    const checkedCount = Object.values(state.checkedItems).filter(Boolean).length;

    const totalSim = DATA.simulatorScenarios.length;
    const simCorrectCount = Object.values(state.simAnswered).filter(Boolean).length;

    const totalQuiz = DATA.quizQuestions.length;
    const quizBest = state.lastQuizScore;

    document.getElementById("stat-checklist").textContent =
      checkedCount + " / " + totalChecklist;
    document.getElementById("stat-sim").textContent =
      simCorrectCount + " / " + totalSim;
    document.getElementById("stat-quiz").textContent =
      quizBest === null ? "—" : quizBest + " / " + totalQuiz;

    const checklistRatio = checkedCount / totalChecklist;
    const simRatio = simCorrectCount / totalSim;
    const quizRatio = quizBest === null ? 0 : quizBest / totalQuiz;
    const overallPct = Math.round(((checklistRatio + simRatio + quizRatio) / 3) * 100);

    document.getElementById("overall-progress-pct").textContent = overallPct + "%";
    document.getElementById("overall-progress-fill").style.width = overallPct + "%";
    document
      .getElementById("overall-progressbar")
      .setAttribute("aria-valuenow", String(overallPct));
  }

  /* -------------------- Scams Encyclopedia & Modal -------------------- */
  function syncFilterTabs() {
    document.querySelectorAll(".filter-tab").forEach((tab) => {
      const active = tab.dataset.category === state.scamCategory;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
    });
  }

  function renderScams() {
    const grid = document.getElementById("scams-grid");
    const emptyMsg = document.getElementById("scams-empty");
    const query = state.searchQuery.trim().toLowerCase();

    const filtered = DATA.scams.filter((scam) => {
      let matchesCategory = true;
      if (state.scamCategory === "student" || state.scamCategory === "senior") {
        matchesCategory =
          scam.category === state.scamCategory ||
          scam.audience.includes(state.scamCategory);
      } else if (state.scamCategory !== "all") {
        matchesCategory = scam.category === state.scamCategory;
      }

      const haystack = (
        scam.title +
        " " +
        scam.summary +
        " " +
        scam.howItWorks +
        " " +
        scam.redFlags.join(" ")
      ).toLowerCase();

      const matchesSearch = !query || haystack.includes(query);
      return matchesCategory && matchesSearch;
    });

    grid.innerHTML = "";
    if (filtered.length === 0) {
      emptyMsg.classList.remove("hidden");
      return;
    }
    emptyMsg.classList.add("hidden");

    filtered.forEach((scam) => {
      const card = document.createElement("article");
      card.className = "scam-card";

      const top = document.createElement("div");
      top.className = "scam-card-top";

      const catSpan = document.createElement("span");
      catSpan.className = "scam-tag";
      catSpan.textContent = scam.audienceLabel;

      const riskSpan = document.createElement("span");
      riskSpan.className = "risk-pill";
      riskSpan.textContent = scam.risk;

      top.append(catSpan, riskSpan);

      const title = document.createElement("h3");
      title.textContent = scam.title;

      const summary = document.createElement("p");
      summary.textContent = scam.summary;

      const bodyWrap = document.createElement("div");
      bodyWrap.append(top, title, summary);

      const footer = document.createElement("div");
      footer.className = "scam-card-footer";

      const openBtn = document.createElement("button");
      openBtn.type = "button";
      openBtn.className = "btn btn-secondary btn-sm";
      openBtn.textContent = "Inspect Red Flags →";
      openBtn.addEventListener("click", () => openScamModal(scam));

      footer.append(openBtn);
      card.append(bodyWrap, footer);
      grid.append(card);
    });
  }

  let activeModalScam = null;
  let lastFocusedEl = null;

  function openScamModal(scam) {
    activeModalScam = scam;
    lastFocusedEl = document.activeElement;
    const modal = document.getElementById("scam-modal");
    document.getElementById("modal-tag").textContent =
      scam.audienceLabel + " • " + scam.risk;
    document.getElementById("modal-title").textContent = scam.title;

    const body = document.getElementById("modal-body");
    body.innerHTML = "";

    const sections = [
      { label: "How This Scam Works", text: scam.howItWorks },
      { label: "Real-World Example", text: scam.example, isExample: true }
    ];

    sections.forEach((sec) => {
      const div = document.createElement("div");
      div.className = "modal-section";
      const h4 = document.createElement("h4");
      h4.textContent = sec.label;
      const p = document.createElement("p");
      p.textContent = sec.text;
      if (sec.isExample) p.className = "modal-example";
      div.append(h4, p);
      body.append(div);
    });

    const flagsDiv = document.createElement("div");
    flagsDiv.className = "modal-section";
    const flagsH4 = document.createElement("h4");
    flagsH4.textContent = "Warning Signs (Red Flags)";
    const ul = document.createElement("ul");
    scam.redFlags.forEach((flag) => {
      const li = document.createElement("li");
      li.textContent = flag;
      ul.append(li);
    });
    flagsDiv.append(flagsH4, ul);
    body.append(flagsDiv);

    const actionDiv = document.createElement("div");
    actionDiv.className = "modal-section";
    const actionH4 = document.createElement("h4");
    actionH4.textContent = "What You Should Do";
    const actionP = document.createElement("p");
    actionP.textContent = scam.whatToDo;
    actionDiv.append(actionH4, actionP);
    body.append(actionDiv);

    modal.classList.remove("hidden");
    document.getElementById("modal-close").focus();
  }

  function closeScamModal() {
    document.getElementById("scam-modal").classList.add("hidden");
    activeModalScam = null;
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
      lastFocusedEl.focus();
    }
  }

  /* -------------------- Interactive Simulator -------------------- */
  function renderSimulator() {
    const scenarios = DATA.simulatorScenarios;
    const item = scenarios[state.simIndex];
    const total = scenarios.length;

    document.getElementById("sim-counter").textContent =
      "Scenario " + (state.simIndex + 1) + " of " + total;
    document.getElementById("sim-channel").textContent = item.channel;
    document.getElementById("sim-target").textContent = item.target;
    document.getElementById("sim-sender").textContent = item.sender;

    const subjectRow = document.getElementById("sim-subject-row");
    if (item.subject) {
      subjectRow.classList.remove("hidden");
      document.getElementById("sim-subject").textContent = item.subject;
    } else {
      subjectRow.classList.add("hidden");
    }

    document.getElementById("sim-body").textContent = item.body;
    document.getElementById("sim-placeholder").classList.remove("hidden");
    document.getElementById("sim-result").classList.add("hidden");
    document.getElementById("btn-mark-scam").disabled = false;
    document.getElementById("btn-mark-safe").disabled = false;

    const nextBtn = document.getElementById("sim-next-btn");
    nextBtn.textContent =
      state.simIndex === total - 1 ? "Finish & Review First Scenario" : "Next Scenario →";
  }

  function evaluateSimulatorChoice(userSaysScam) {
    const item = DATA.simulatorScenarios[state.simIndex];
    const isCorrect = userSaysScam === item.isScam;
    state.simAnswered[item.id] = isCorrect;
    saveState();
    updateDashboard();

    document.getElementById("btn-mark-scam").disabled = true;
    document.getElementById("btn-mark-safe").disabled = true;

    const banner = document.getElementById("sim-result-banner");
    banner.className = "result-banner " + (isCorrect ? "is-correct" : "is-wrong");
    if (isCorrect) {
      banner.textContent = item.isScam
        ? "Great catch! You spotted the scam."
        : "Correct! This is a legitimate informational alert.";
    } else {
      banner.textContent = item.isScam
        ? "Watch out! This message is actually a scam."
        : "Actually, this message is safe—here is why.";
    }

    document.getElementById("sim-explanation").textContent = item.explanation;

    const clueList = document.getElementById("sim-clues");
    clueList.innerHTML = "";
    item.clues.forEach((clue) => {
      const li = document.createElement("li");
      li.textContent = clue;
      clueList.append(li);
    });

    document.getElementById("sim-placeholder").classList.add("hidden");
    document.getElementById("sim-result").classList.remove("hidden");
  }

  /* -------------------- Heuristic Message & Link Checker -------------------- */
  function analyzeSuspiciousText(rawText) {
    const text = rawText.trim();
    if (!text) return null;

    const lower = text.toLowerCase();
    const findings = [];
    let riskPoints = 0;

    // 1. Check URLs inside text
    const urlRegex = /(https?:\/\/[^\s]+|www\.[^\s]+)/gi;
    const urls = text.match(urlRegex) || [];
    const riskyTlds = [".xyz", ".top", ".click", ".tk", ".ml", ".ga", ".online", ".shop", ".club"];
    const shorteners = ["bit.ly", "tinyurl.com", "t.co", "rb.gy", "is.gd", "cutt.ly"];

    urls.forEach((url) => {
      const uLower = url.toLowerCase();
      if (uLower.startsWith("http://")) {
        riskPoints += 2;
        findings.push("Unencrypted HTTP link detected (" + url + ")—legitimate banking logins use HTTPS.");
      }
      if (/https?:\/\/\d{1,3}(\.\d{1,3}){3}/.test(uLower)) {
        riskPoints += 4;
        findings.push("Raw IP-address URL found (" + url + ")—strongly associated with phishing.");
      }
      if (riskyTlds.some((tld) => uLower.includes(tld))) {
        riskPoints += 3;
        findings.push("Suspicious domain extension found in " + url + " (often used in throwaway scam sites).");
      }
      if (shorteners.some((s) => uLower.includes(s))) {
        riskPoints += 2;
        findings.push("Shortened URL (" + url + ") hides the real destination website.");
      }
      if (/(sbi|hdfc|icici|axis|paytm|amazon|google|govt|kyc).*[.-](verify|login|update|secure|support)/i.test(uLower)) {
        riskPoints += 3;
        findings.push("Possible lookalike brand wording inside URL (" + url + "). Verify the exact root domain.");
      }
    });

    // 2. Credential / PIN / OTP solicitation (only flag if not an explicit warning "never share OTP")
    const warnsNeverShare = /never share.*(otp|pin|cvv)|do not share.*(otp|pin|cvv)/i.test(lower);
    if (!warnsNeverShare && /\b(otp|upi pin|atm pin|cvv|password|passcode)\b/i.test(lower)) {
      riskPoints += 4;
      findings.push("Requests sensitive codes (OTP, PIN, CVV, or password). Legitimate institutions never ask for these.");
    }

    // 3. Screen-sharing / remote access apps
    if (/(anydesk|teamviewer|quicksupport|rustdesk|\.apk)/i.test(lower)) {
      riskPoints += 5;
      findings.push("Mentions remote-access software or APK download—a major sign of tech-support/banking takeover scams.");
    }

    // 4. Artificial urgency or intimidation
    if (/(blocked|suspended|frozen|disconnected|digital arrest|arrest warrant|legal action|within \d+ (hour|hr|min)|tonight|immediately)/i.test(lower)) {
      riskPoints += 3;
      findings.push("Uses high-pressure urgency or threat of arrest/suspension to stop you from verifying calmly.");
    }

    // 5. Advance-fee job / lottery / UPI receive traps
    if (/(registration fee|refundable fee|security deposit|processing fee|deposit.*unlock|enter.*upi pin.*receive|scan.*qr.*receive)/i.test(lower)) {
      riskPoints += 4;
      findings.push("Asks for an upfront 'fee', deposit, or PIN entry to receive money/a job.");
    }

    // Determine risk tier
    let level = "low";
    let badge = "Low Risk Signals";
    let headline = "No obvious scam patterns detected";
    let summary =
      "This message does not trigger common automated fraud signals, though you should still double-check the sender before acting.";
    let advice =
      "Good habit: If this relates to your bank, utility, or college, open the official app or website manually rather than relying on links.";

    if (riskPoints >= 6) {
      level = "high";
      badge = "High Risk — Likely Scam";
      headline = "Multiple strong fraud indicators found";
      summary =
        "This text closely matches known phishing, impersonation, or financial scam scripts. Do not click links, share codes, or transfer money.";
      advice =
        "Recommended Action: Delete or block the sender. If you already clicked a link or shared an OTP, contact your bank immediately and report to 1930.";
    } else if (riskPoints >= 2) {
      level = "medium";
      badge = "Caution — Verify First";
      headline = "Some suspicious traits detected";
      summary =
        "At least one warning sign appeared. Treat this cautiously until verified through an official source.";
      advice =
        "Recommended Action: Do not reply to this message directly. Call the organization's official customer care number independently.";
    }

    if (findings.length === 0) {
      if (warnsNeverShare) {
        findings.push("Contains a genuine security reminder ('Never share OTP/PIN').");
      }
      if (urls.length === 0) {
        findings.push("No suspicious external login links detected.");
      }
      findings.push("No demands for upfront fees, remote-access apps, or urgent threats detected.");
    }

    return { level, badge, headline, summary, findings, advice };
  }

  function runChecker() {
    const input = document.getElementById("checker-input").value;
    const result = analyzeSuspiciousText(input);
    const emptyBox = document.getElementById("checker-empty");
    const resultBox = document.getElementById("checker-results");

    if (!result) {
      emptyBox.classList.remove("hidden");
      resultBox.classList.add("hidden");
      return;
    }

    emptyBox.classList.add("hidden");
    resultBox.classList.remove("hidden");

    const badge = document.getElementById("risk-badge");
    badge.className = "risk-badge risk-" + result.level;
    badge.textContent = result.badge;

    document.getElementById("risk-headline").textContent = result.headline;
    document.getElementById("risk-summary").textContent = result.summary;

    const list = document.getElementById("risk-findings");
    list.innerHTML = "";
    result.findings.forEach((f) => {
      const li = document.createElement("li");
      li.textContent = f;
      list.append(li);
    });

    document.getElementById("risk-advice").textContent = result.advice;
  }

  /* -------------------- Safe Practices Checklist -------------------- */
  function renderChecklist() {
    const container = document.getElementById("checklist-container");
    container.innerHTML = "";

    DATA.checklistGroups.forEach((group) => {
      const section = document.createElement("div");
      section.className = "checklist-group";

      const h3 = document.createElement("h3");
      h3.textContent = group.groupTitle;
      section.append(h3);

      group.items.forEach((item) => {
        const label = document.createElement("label");
        label.className = "check-item";

        const checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = Boolean(state.checkedItems[item.id]);
        checkbox.addEventListener("change", () => {
          state.checkedItems[item.id] = checkbox.checked;
          saveState();
          updateDashboard();
        });

        const textWrap = document.createElement("span");
        const title = document.createElement("span");
        title.className = "check-item-title";
        title.textContent = item.title;
        const desc = document.createElement("span");
        desc.className = "check-item-desc";
        desc.textContent = item.desc;

        textWrap.append(title, desc);
        label.append(checkbox, textWrap);
        section.append(label);
      });

      container.append(section);
    });
  }

  /* -------------------- Knowledge Quiz -------------------- */
  function renderQuizQuestion() {
    const total = DATA.quizQuestions.length;
    const q = DATA.quizQuestions[state.quizIndex];

    document.getElementById("quiz-card").classList.remove("hidden");
    document.getElementById("quiz-summary").classList.add("hidden");

    document.getElementById("quiz-progress-label").textContent =
      "Question " + (state.quizIndex + 1) + " of " + total;
    document.getElementById("quiz-audience-tag").textContent = q.audience;
    document.getElementById("quiz-question").textContent = q.question;

    const optionsWrap = document.getElementById("quiz-options");
    optionsWrap.innerHTML = "";

    const feedbackEl = document.getElementById("quiz-feedback");
    feedbackEl.classList.add("hidden");
    feedbackEl.textContent = "";

    const nextBtn = document.getElementById("quiz-next-btn");
    nextBtn.classList.add("hidden");
    nextBtn.textContent =
      state.quizIndex === total - 1 ? "See Final Score →" : "Next Question →";

    q.options.forEach((optText, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "quiz-option";
      btn.textContent = optText;
      btn.addEventListener("click", () => handleQuizAnswer(idx));
      optionsWrap.append(btn);
    });
  }

  function handleQuizAnswer(selectedIdx) {
    const q = DATA.quizQuestions[state.quizIndex];
    const buttons = document.querySelectorAll("#quiz-options .quiz-option");
    buttons.forEach((btn, idx) => {
      btn.disabled = true;
      if (idx === q.correctIndex) {
        btn.classList.add("is-correct");
      } else if (idx === selectedIdx) {
        btn.classList.add("is-wrong");
      }
    });

    const correct = selectedIdx === q.correctIndex;
    if (correct) {
      state.quizScore += 1;
    }

    const feedbackEl = document.getElementById("quiz-feedback");
    feedbackEl.textContent = (correct ? "Correct! " : "Not quite. ") + q.explanation;
    feedbackEl.classList.remove("hidden");
    document.getElementById("quiz-next-btn").classList.remove("hidden");
  }

  function showQuizSummary() {
    const total = DATA.quizQuestions.length;
    state.lastQuizScore = state.quizScore;
    saveState();
    updateDashboard();

    document.getElementById("quiz-card").classList.add("hidden");
    document.getElementById("quiz-summary").classList.remove("hidden");

    const pct = Math.round((state.quizScore / total) * 100);
    const badge = document.getElementById("summary-badge");
    const title = document.getElementById("summary-title");
    const text = document.getElementById("summary-text");

    if (pct >= 85) {
      badge.textContent = "Cyber Guardian (" + state.quizScore + " / " + total + ")";
      title.textContent = "Excellent! You Have Strong Fraud Instincts.";
      text.textContent =
        "You spotted almost every trap. Share these habits—and print the Family Quick Reference Card—for younger students or older relatives.";
    } else if (pct >= 55) {
      badge.textContent = "Safety Learner (" + state.quizScore + " / " + total + ")";
      title.textContent = "Good Foundation—A Few Traps to Watch.";
      text.textContent =
        "Review the scams you missed in the encyclopedia above and complete the Safe Digital Practices checklist.";
    } else {
      badge.textContent = "Getting Started (" + state.quizScore + " / " + total + ")";
      title.textContent = "Let's Strengthen Your Shield Together.";
      text.textContent =
        "Scammers rely on rush and fear. Walk through the 'Spot the Scam' simulator once more and retake the quiz anytime.";
    }
  }

  /* -------------------- Event Wiring -------------------- */
  function bindEvents() {
    // Audience switcher
    document.querySelectorAll(".audience-pill").forEach((pill) => {
      pill.addEventListener("click", () => {
        state.audience = pill.dataset.audience;
        saveState();
        applyAudience();
      });
    });

    // Scam filters & search
    document.querySelectorAll(".filter-tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        state.scamCategory = tab.dataset.category;
        syncFilterTabs();
        renderScams();
      });
    });

    document.getElementById("scam-search").addEventListener("input", (e) => {
      state.searchQuery = e.target.value;
      renderScams();
    });

    // Modal controls
    document.getElementById("modal-close").addEventListener("click", closeScamModal);
    document.getElementById("modal-backdrop").addEventListener("click", closeScamModal);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !document.getElementById("scam-modal").classList.contains("hidden")) {
        closeScamModal();
      }
    });

    document.getElementById("modal-read-btn").addEventListener("click", () => {
      if (!activeModalScam) return;
      const text =
        activeModalScam.title +
        ". " +
        activeModalScam.howItWorks +
        " Warning signs: " +
        activeModalScam.redFlags.join(". ") +
        ". What to do: " +
        activeModalScam.whatToDo;
      speakText(text);
    });

    // Simulator controls
    document.getElementById("btn-mark-scam").addEventListener("click", () => {
      evaluateSimulatorChoice(true);
    });
    document.getElementById("btn-mark-safe").addEventListener("click", () => {
      evaluateSimulatorChoice(false);
    });
    document.getElementById("sim-next-btn").addEventListener("click", () => {
      state.simIndex = (state.simIndex + 1) % DATA.simulatorScenarios.length;
      renderSimulator();
    });
    document.getElementById("sim-reset-btn").addEventListener("click", () => {
      state.simIndex = 0;
      state.simAnswered = {};
      saveState();
      updateDashboard();
      renderSimulator();
    });
    document.getElementById("sim-read-btn").addEventListener("click", () => {
      const item = DATA.simulatorScenarios[state.simIndex];
      speakText(
        item.channel + " from " + item.sender + ". Message says: " + item.body
      );
    });

    // Message checker
    document.getElementById("analyze-btn").addEventListener("click", runChecker);
    document.getElementById("clear-checker-btn").addEventListener("click", () => {
      document.getElementById("checker-input").value = "";
      document.getElementById("checker-empty").classList.remove("hidden");
      document.getElementById("checker-results").classList.add("hidden");
    });
    document.querySelectorAll(".sample-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.sample;
        document.getElementById("checker-input").value =
          DATA.checkerSamples[key] || "";
        runChecker();
      });
    });

    // Checklist reset
    document.getElementById("reset-checklist-btn").addEventListener("click", () => {
      state.checkedItems = {};
      saveState();
      renderChecklist();
      updateDashboard();
    });

    // Quiz controls
    document.getElementById("quiz-next-btn").addEventListener("click", () => {
      if (state.quizIndex < DATA.quizQuestions.length - 1) {
        state.quizIndex += 1;
        renderQuizQuestion();
      } else {
        showQuizSummary();
      }
    });

    document.getElementById("quiz-retake-btn").addEventListener("click", () => {
      state.quizIndex = 0;
      state.quizScore = 0;
      renderQuizQuestion();
    });

    document.getElementById("quiz-read-btn").addEventListener("click", () => {
      const q = DATA.quizQuestions[state.quizIndex];
      const text =
        q.question +
        " Options: " +
        q.options.map((o, i) => "Option " + (i + 1) + ": " + o).join(". ");
      speakText(text);
    });

    // Read-aloud buttons for hero & emergency
    document.getElementById("hero-read-btn").addEventListener("click", () => {
      const c = DATA.audienceContent[state.audience];
      speakText(
        c.title +
          " " +
          c.subtitle +
          " Golden rules: Never share your OTP, PIN, or CVV. Pause when pressured, hang up, and verify directly."
      );
    });

    document.getElementById("emergency-read-btn").addEventListener("click", () => {
      speakText(
        "If you were scammed: Step 1, hang up and uninstall remote-access apps. Step 2, call the official number on the back of your bank card to freeze your account. Step 3, report immediately to 1930 or cybercrime.gov.in. Step 4, save screenshots and transaction IDs and change your passwords."
      );
    });

    // Print safety reference
    document.getElementById("print-guide-btn").addEventListener("click", () => window.print());
    document.getElementById("print-certificate-btn").addEventListener("click", () => window.print());

    // Auth Portal & Sign-Out events
    bindAuthEvents();
  }

  /* -------------------- Separate Auth Portal (Login / Register / Forgot / Verify) -------------------- */
  const authFlow = {
    view: "login", // "login" | "register" | "forgot" | "verify"
    methods: {
      login: "gmail",
      register: "gmail",
      forgot: "gmail"
    },
    pendingOtp: null, // { purpose, returnView, payload, maskedIdentifier, code, expiresAt, resendAvailableAt, attemptsLeft }
    resetUserId: null,
    timerId: null
  };

  function generateOtpCode() {
    if (window.crypto && typeof window.crypto.getRandomValues === "function") {
      const buf = new Uint32Array(1);
      window.crypto.getRandomValues(buf);
      return String(100000 + (buf[0] % 900000));
    }
    return String(Math.floor(100000 + Math.random() * 900000));
  }

  function maskGmail(email) {
    const [local, domain = "gmail.com"] = email.split("@");
    if (local.length <= 2) return local[0] + "***@" + domain;
    return local.slice(0, 2) + "***" + local.slice(-1) + "@" + domain;
  }

  function maskPhone(countryCode, digits) {
    const visible = digits.slice(-4);
    const hiddenLen = Math.max(4, digits.length - 4);
    return countryCode + " " + "•".repeat(hiddenLen) + visible;
  }

  function showAuthBanners({ error = "", success = "" } = {}) {
    const errEl = document.getElementById("auth-error-banner");
    const okEl = document.getElementById("auth-success-banner");

    if (error) {
      errEl.textContent = error;
      errEl.classList.remove("hidden");
    } else {
      errEl.textContent = "";
      errEl.classList.add("hidden");
    }

    if (success) {
      okEl.textContent = success;
      okEl.classList.remove("hidden");
    } else {
      okEl.textContent = "";
      okEl.classList.add("hidden");
    }
  }

  function setContactMethod(formKey, method) {
    authFlow.methods[formKey] = method;
    const isGmail = method === "gmail";
    document.querySelectorAll('.method-tab[data-form="' + formKey + '"]').forEach((btn) => {
      btn.classList.toggle("is-active", btn.dataset.method === method);
    });
    const prefix = formKey === "register" ? "reg" : formKey;
    document.getElementById(prefix + "-gmail-group").classList.toggle("hidden", !isGmail);
    document.getElementById(prefix + "-phone-group").classList.toggle("hidden", isGmail);
    showAuthBanners();
  }

  function readAndValidateContact(formKey) {
    const method = authFlow.methods[formKey];
    const prefix = formKey === "register" ? "reg" : formKey;

    if (method === "gmail") {
      const email = document.getElementById(prefix + "-gmail").value.trim().toLowerCase();
      if (!/^[a-z0-9._%+-]+@(gmail\.com|googlemail\.com)$/.test(email)) {
        return {
          ok: false,
          focusId: prefix + "-gmail",
          error: "Please enter a valid @gmail.com address."
        };
      }
      return {
        ok: true,
        userId: "gmail:" + email,
        method: "gmail",
        identifier: email,
        maskedIdentifier: maskGmail(email)
      };
    }

    const code = document.getElementById(prefix + "-country-code").value;
    const digits = document.getElementById(prefix + "-phone").value.replace(/\D/g, "");
    const needsTen = code === "+91" || code === "+1";
    if ((needsTen && digits.length !== 10) || (!needsTen && (digits.length < 7 || digits.length > 15))) {
      return {
        ok: false,
        focusId: prefix + "-phone",
        error: needsTen
          ? "Please enter a valid 10-digit mobile number."
          : "Please enter a valid phone number (7 to 15 digits)."
      };
    }
    const fullPhone = code + digits;
    return {
      ok: true,
      userId: "phone:" + fullPhone,
      method: "phone",
      identifier: fullPhone,
      maskedIdentifier: maskPhone(code, digits),
      countryCode: code,
      digits
    };
  }

  function prefillLoginFromContact(contact) {
    setContactMethod("login", contact.method);
    if (contact.method === "gmail") {
      document.getElementById("login-gmail").value = contact.identifier;
    } else if (contact.countryCode && contact.digits) {
      document.getElementById("login-country-code").value = contact.countryCode;
      document.getElementById("login-phone").value = contact.digits;
    }
    document.getElementById("login-password").value = "";
  }

  function clearOtpTimer() {
    if (authFlow.timerId) {
      clearInterval(authFlow.timerId);
      authFlow.timerId = null;
    }
  }

  function showAuthView(viewName, banners = {}) {
    authFlow.view = viewName;
    if (viewName !== "verify") {
      clearOtpTimer();
    }

    const modeTabs = document.getElementById("auth-mode-tabs");
    const showTopTabs = viewName === "login" || viewName === "register";
    modeTabs.classList.toggle("hidden", !showTopTabs);

    document.getElementById("nav-tab-login").classList.toggle("is-active", viewName === "login");
    document.getElementById("nav-tab-login").setAttribute("aria-selected", String(viewName === "login"));
    document.getElementById("nav-tab-register").classList.toggle("is-active", viewName === "register");
    document.getElementById("nav-tab-register").setAttribute("aria-selected", String(viewName === "register"));

    ["login", "register", "forgot", "verify"].forEach((name) => {
      document.getElementById("view-" + name).classList.toggle("hidden", name !== viewName);
    });

    if (viewName === "forgot" && !authFlow.resetUserId) {
      document.getElementById("forgot-step-identify").classList.remove("hidden");
      document.getElementById("forgot-step-reset").classList.add("hidden");
    }

    showAuthBanners(banners);
  }

  function updateOtpCountdowns() {
    if (!authFlow.pendingOtp) return;
    const now = Date.now();
    const remainSec = Math.max(0, Math.ceil((authFlow.pendingOtp.expiresAt - now) / 1000));
    const mins = String(Math.floor(remainSec / 60)).padStart(2, "0");
    const secs = String(remainSec % 60).padStart(2, "0");

    document.getElementById("otp-expiry-text").textContent =
      remainSec > 0 ? "Expires in " + mins + ":" + secs : "Code expired";

    const resendBtn = document.getElementById("resend-otp-btn");
    const resendWait = Math.max(0, Math.ceil((authFlow.pendingOtp.resendAvailableAt - now) / 1000));
    if (resendWait > 0) {
      resendBtn.disabled = true;
      resendBtn.textContent = "Resend (" + resendWait + "s)";
    } else {
      resendBtn.disabled = false;
      resendBtn.textContent = "Resend Code";
    }
  }

  function startOtpVerification({ purpose, returnView, maskedIdentifier, payload }) {
    const now = Date.now();
    const code = generateOtpCode();
    authFlow.pendingOtp = {
      purpose,
      returnView,
      maskedIdentifier,
      payload,
      code,
      expiresAt: now + 120 * 1000,
      resendAvailableAt: now + 15 * 1000,
      attemptsLeft: 5
    };

    const titles = {
      register: "Verify Your Registration",
      login: "Verify Your Login (2FA)",
      forgot: "Verify Password Reset"
    };
    document.getElementById("verify-title").textContent = titles[purpose] || "Verify Your Code";
    document.getElementById("verify-subtitle").textContent =
      "Enter the 6-digit verification code for " + maskedIdentifier + ".";
    document.getElementById("demo-otp-code").textContent = code;
    document.getElementById("verify-otp-input").value = "";

    showAuthView("verify");
    clearOtpTimer();
    updateOtpCountdowns();
    authFlow.timerId = setInterval(updateOtpCountdowns, 1000);
    document.getElementById("verify-otp-input").focus();
  }

  function updatePasswordStrengthHint(pw) {
    const hint = document.getElementById("reg-pw-strength");
    if (!pw) {
      hint.textContent = "Tip: Mix letters, numbers, and symbols.";
      return;
    }
    let score = 0;
    if (pw.length >= 8) score += 1;
    if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
    if (/\d/.test(pw)) score += 1;
    if (/[^A-Za-z0-9]/.test(pw)) score += 1;

    if (pw.length < 6) {
      hint.textContent = "Too short — enter at least 6 characters.";
    } else if (score <= 1) {
      hint.textContent = "Password strength: Weak (add numbers or uppercase letters).";
    } else if (score <= 2) {
      hint.textContent = "Password strength: Good (adding a symbol makes it stronger).";
    } else {
      hint.textContent = "Password strength: Strong!";
    }
  }

  function syncPortalVisibility() {
    const authPortal = document.getElementById("auth-portal");
    const appShell = document.getElementById("app-shell");
    const isSignedIn = Boolean(state.user && state.user.verified);

    authPortal.classList.toggle("hidden", isSignedIn);
    appShell.classList.toggle("hidden", !isSignedIn);

    if (isSignedIn) {
      const label = state.user.name + " (" + state.user.maskedIdentifier + ")";
      document.getElementById("header-user-badge").textContent = "✓ " + label;
      document.getElementById("dashboard-user-label").textContent = label;
    } else {
      document.getElementById("header-user-badge").textContent = "";
      document.getElementById("dashboard-user-label").textContent = "";
    }
  }

  function enterAppWithAccount(account) {
    const store = loadAccountStore();
    store.currentUserId = account.userId;
    store.accounts[account.userId] = account;
    saveAccountStore(store);

    state.user = account;
    applyAccountProgress(account);
    applyAudience();
    renderSimulator();
    renderChecklist();
    state.quizIndex = 0;
    state.quizScore = 0;
    renderQuizQuestion();
    updateDashboard();
    syncPortalVisibility();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function signOutToPortal() {
    stopSpeech();
    const store = loadAccountStore();
    store.currentUserId = null;
    saveAccountStore(store);

    state.user = null;
    applyAccountProgress(null);
    document.getElementById("login-password").value = "";
    syncPortalVisibility();
    showAuthView("login", {
      success: "You have signed out safely. Log in anytime to reopen SafeShield."
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function bindAuthEvents() {
    // Top Login / Register tabs + navigation links
    document.getElementById("nav-tab-login").addEventListener("click", () => {
      authFlow.resetUserId = null;
      showAuthView("login");
    });
    document.getElementById("nav-tab-register").addEventListener("click", () => {
      authFlow.resetUserId = null;
      showAuthView("register");
    });
    document.getElementById("goto-register-btn").addEventListener("click", () => {
      showAuthView("register");
    });
    document.getElementById("goto-login-btn").addEventListener("click", () => {
      showAuthView("login");
    });
    document.getElementById("goto-forgot-btn").addEventListener("click", () => {
      authFlow.resetUserId = null;
      showAuthView("forgot");
    });
    document.getElementById("forgot-back-login-btn").addEventListener("click", () => {
      authFlow.resetUserId = null;
      showAuthView("login");
    });

    // Gmail / Phone switcher buttons across Login, Register, Forgot Password
    document.querySelectorAll(".method-tab").forEach((btn) => {
      btn.addEventListener("click", () => {
        setContactMethod(btn.dataset.form, btn.dataset.method);
      });
    });

    // Shared Show/Hide password toggles
    document.querySelectorAll(".pw-toggle-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const input = document.getElementById(btn.dataset.togglePw);
        const showing = input.type === "text";
        input.type = showing ? "password" : "text";
        btn.textContent = showing ? "Show" : "Hide";
      });
    });

    // Live password strength indicator on registration
    document.getElementById("reg-password").addEventListener("input", (e) => {
      updatePasswordStrengthHint(e.target.value);
    });

    // Register form submit -> validates & starts OTP verification
    document.getElementById("register-form").addEventListener("submit", (e) => {
      e.preventDefault();
      showAuthBanners();

      const name = document.getElementById("reg-name").value.trim();
      const track = document.getElementById("reg-track").value;
      const password = document.getElementById("reg-password").value;
      const confirmPw = document.getElementById("reg-confirm-password").value;

      if (name.length < 2) {
        showAuthBanners({ error: "Please enter your full name (at least 2 characters)." });
        document.getElementById("reg-name").focus();
        return;
      }

      const contact = readAndValidateContact("register");
      if (!contact.ok) {
        showAuthBanners({ error: contact.error });
        document.getElementById(contact.focusId).focus();
        return;
      }

      const store = loadAccountStore();
      if (store.accounts[contact.userId]) {
        showAuthBanners({
          error: "An account already exists for this " + (contact.method === "gmail" ? "Gmail" : "phone number") + ". Please Log In or use Forgot Password."
        });
        return;
      }

      if (password.length < 6) {
        showAuthBanners({ error: "Password must be at least 6 characters long." });
        document.getElementById("reg-password").focus();
        return;
      }
      if (password !== confirmPw) {
        showAuthBanners({ error: "Passwords do not match. Please check both fields." });
        document.getElementById("reg-confirm-password").focus();
        return;
      }

      startOtpVerification({
        purpose: "register",
        returnView: "register",
        maskedIdentifier: contact.maskedIdentifier,
        payload: { contact, name, track, password }
      });
    });

    // Login form submit -> validates password & optionally runs OTP verification, then opens app
    document.getElementById("login-form").addEventListener("submit", (e) => {
      e.preventDefault();
      showAuthBanners();

      const contact = readAndValidateContact("login");
      if (!contact.ok) {
        showAuthBanners({ error: contact.error });
        document.getElementById(contact.focusId).focus();
        return;
      }

      const password = document.getElementById("login-password").value;
      if (!password) {
        showAuthBanners({ error: "Please enter your password." });
        document.getElementById("login-password").focus();
        return;
      }

      const store = loadAccountStore();
      const account = store.accounts[contact.userId];
      if (!account) {
        showAuthBanners({
          error: "No account found for " + contact.maskedIdentifier + ". Please Register first."
        });
        return;
      }

      const enteredHash = sha256Hex(account.salt + ":" + password);
      if (enteredHash !== account.passwordHash) {
        showAuthBanners({
          error: "Incorrect password. Please try again or click 'Forgot Password?'."
        });
        document.getElementById("login-password").focus();
        return;
      }

      const requireOtp = document.getElementById("login-require-otp").checked;
      if (requireOtp) {
        startOtpVerification({
          purpose: "login",
          returnView: "login",
          maskedIdentifier: account.maskedIdentifier,
          payload: { account, contact }
        });
      } else {
        enterAppWithAccount(account);
      }
    });

    // Forgot password Step 1 -> find account & send OTP
    document.getElementById("forgot-identify-form").addEventListener("submit", (e) => {
      e.preventDefault();
      showAuthBanners();

      const contact = readAndValidateContact("forgot");
      if (!contact.ok) {
        showAuthBanners({ error: contact.error });
        document.getElementById(contact.focusId).focus();
        return;
      }

      const store = loadAccountStore();
      const account = store.accounts[contact.userId];
      if (!account) {
        showAuthBanners({
          error: "No registered account found for " + contact.maskedIdentifier + "."
        });
        return;
      }

      startOtpVerification({
        purpose: "forgot",
        returnView: "forgot",
        maskedIdentifier: account.maskedIdentifier,
        payload: { account, contact }
      });
    });

    // Forgot password Step 2 -> save new password after OTP verification
    document.getElementById("forgot-reset-form").addEventListener("submit", (e) => {
      e.preventDefault();
      showAuthBanners();

      if (!authFlow.resetUserId) {
        showAuthView("forgot", { error: "Please verify your account first." });
        return;
      }

      const newPw = document.getElementById("reset-password").value;
      const confirmPw = document.getElementById("reset-confirm-password").value;
      if (newPw.length < 6) {
        showAuthBanners({ error: "New password must be at least 6 characters long." });
        document.getElementById("reset-password").focus();
        return;
      }
      if (newPw !== confirmPw) {
        showAuthBanners({ error: "New passwords do not match." });
        document.getElementById("reset-confirm-password").focus();
        return;
      }

      const store = loadAccountStore();
      const account = store.accounts[authFlow.resetUserId];
      if (!account) {
        showAuthView("forgot", { error: "Account not found. Please try again." });
        return;
      }

      const newSalt = makeSalt();
      account.salt = newSalt;
      account.passwordHash = sha256Hex(newSalt + ":" + newPw);
      store.accounts[account.userId] = account;
      saveAccountStore(store);

      const prefillContact = {
        method: account.method,
        identifier: account.identifier
      };
      if (account.method === "phone" && account.countryCode && account.digits) {
        prefillContact.countryCode = account.countryCode;
        prefillContact.digits = account.digits;
      }

      authFlow.resetUserId = null;
      document.getElementById("reset-password").value = "";
      document.getElementById("reset-confirm-password").value = "";
      prefillLoginFromContact(prefillContact);
      showAuthView("login", {
        success: "✓ Password updated successfully! Log in with your new password to open SafeShield."
      });
    });

    // Shared OTP verification controls
    document.getElementById("autofill-otp-btn").addEventListener("click", () => {
      if (!authFlow.pendingOtp) return;
      document.getElementById("verify-otp-input").value = authFlow.pendingOtp.code;
      document.getElementById("verify-otp-input").focus();
    });

    document.getElementById("resend-otp-btn").addEventListener("click", () => {
      if (!authFlow.pendingOtp || Date.now() < authFlow.pendingOtp.resendAvailableAt) return;
      startOtpVerification({
        purpose: authFlow.pendingOtp.purpose,
        returnView: authFlow.pendingOtp.returnView,
        maskedIdentifier: authFlow.pendingOtp.maskedIdentifier,
        payload: authFlow.pendingOtp.payload
      });
    });

    document.getElementById("verify-back-btn").addEventListener("click", () => {
      const target = authFlow.pendingOtp ? authFlow.pendingOtp.returnView : "login";
      authFlow.pendingOtp = null;
      showAuthView(target);
    });

    document.getElementById("verify-otp-form").addEventListener("submit", (e) => {
      e.preventDefault();
      if (!authFlow.pendingOtp) return;

      const entered = document.getElementById("verify-otp-input").value.replace(/\D/g, "");
      if (Date.now() > authFlow.pendingOtp.expiresAt) {
        showAuthBanners({ error: "This verification code expired. Click 'Resend Code' for a new one." });
        return;
      }
      if (authFlow.pendingOtp.attemptsLeft <= 0) {
        showAuthBanners({ error: "Too many wrong attempts. Please click 'Resend Code'." });
        return;
      }
      if (entered.length !== 6) {
        showAuthBanners({ error: "Please enter all 6 digits of the verification code." });
        return;
      }
      if (entered !== authFlow.pendingOtp.code) {
        authFlow.pendingOtp.attemptsLeft -= 1;
        showAuthBanners({
          error:
            authFlow.pendingOtp.attemptsLeft > 0
              ? "Incorrect code. " + authFlow.pendingOtp.attemptsLeft + " attempts remaining."
              : "Too many wrong attempts. Please click 'Resend Code'."
        });
        return;
      }

      const { purpose, payload } = authFlow.pendingOtp;
      authFlow.pendingOtp = null;
      clearOtpTimer();

      if (purpose === "register") {
        const { contact, name, track, password } = payload;
        const salt = makeSalt();
        const newAccount = {
          userId: contact.userId,
          method: contact.method,
          identifier: contact.identifier,
          maskedIdentifier: contact.maskedIdentifier,
          countryCode: contact.countryCode || "",
          digits: contact.digits || "",
          name,
          audience: track,
          salt,
          passwordHash: sha256Hex(salt + ":" + password),
          verified: true,
          checkedItems: {},
          simAnswered: {},
          lastQuizScore: null,
          createdAt: new Date().toISOString()
        };

        const store = loadAccountStore();
        store.accounts[newAccount.userId] = newAccount;
        saveAccountStore(store);

        document.getElementById("register-form").reset();
        updatePasswordStrengthHint("");
        prefillLoginFromContact(contact);
        showAuthView("login", {
          success:
            "✓ Account registered and verified! Enter your password below to log in and open SafeShield."
        });
      } else if (purpose === "login") {
        enterAppWithAccount(payload.account);
      } else if (purpose === "forgot") {
        authFlow.resetUserId = payload.account.userId;
        showAuthView("forgot");
        document.getElementById("forgot-step-identify").classList.add("hidden");
        document.getElementById("forgot-step-reset").classList.remove("hidden");
        document.getElementById("forgot-reset-target").textContent =
          "Verified " + payload.account.maskedIdentifier + ". Set a new password below.";
        document.getElementById("reset-password").focus();
      }
    });

    // Sign-out buttons inside opened app
    document.getElementById("logout-btn").addEventListener("click", signOutToPortal);
    document.getElementById("dashboard-logout-btn").addEventListener("click", signOutToPortal);
  }

  /* -------------------- Boot -------------------- */
  function init() {
    loadState();
    applyAccessibility();
    setupAccessibilityControls();
    bindEvents();
    applyAudience();
    renderSimulator();
    renderChecklist();
    renderQuizQuestion();
    updateDashboard();
    syncPortalVisibility();
    if (!state.user) {
      showAuthView("login");
    }
  }

  init();
})();
