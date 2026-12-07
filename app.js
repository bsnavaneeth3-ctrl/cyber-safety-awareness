/* ==========================================================================
   SafeShield — Interactive Application Logic
   ========================================================================== */

(function () {
  "use strict";

  const DATA = window.SAFESHIELD_DATA;
  const STORAGE_KEY = "safeshield_state_v1";
  const AUTH_STORAGE_KEY = "safeshield_auth_v1";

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

  /* -------------------- Persistence & Auth Profiles -------------------- */
  function readJsonStorage(key) {
    try {
      return JSON.parse(localStorage.getItem(key) || "{}");
    } catch (_) {
      return {};
    }
  }

  function writeJsonStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (_) {
      // Ignore storage errors in restricted environments
    }
  }

  function loadAuthStore() {
    const store = readJsonStorage(AUTH_STORAGE_KEY);
    return {
      currentSession: store.currentSession || null,
      profiles: store.profiles && typeof store.profiles === "object" ? store.profiles : {}
    };
  }

  function applyProgressFromRecord(record) {
    state.checkedItems =
      record.checkedItems && typeof record.checkedItems === "object"
        ? { ...record.checkedItems }
        : {};
    state.simAnswered =
      record.simAnswered && typeof record.simAnswered === "object"
        ? { ...record.simAnswered }
        : {};
    state.lastQuizScore =
      typeof record.lastQuizScore === "number" ? record.lastQuizScore : null;
    state.audience = ["all", "student", "senior"].includes(record.audience)
      ? record.audience
      : "all";
  }

  function loadState() {
    const guestSaved = readJsonStorage(STORAGE_KEY);
    if (["normal", "large", "xlarge"].includes(guestSaved.fontSize)) {
      state.fontSize = guestSaved.fontSize;
    }
    if (typeof guestSaved.highContrast === "boolean") {
      state.highContrast = guestSaved.highContrast;
    }

    const authStore = loadAuthStore();
    if (authStore.currentSession && authStore.currentSession.userId) {
      state.user = authStore.currentSession;
      const profile = authStore.profiles[state.user.userId] || guestSaved;
      applyProgressFromRecord(profile);
    } else {
      state.user = null;
      applyProgressFromRecord(guestSaved);
    }
  }

  function saveState() {
    const guestSaved = readJsonStorage(STORAGE_KEY);
    writeJsonStorage(STORAGE_KEY, {
      ...guestSaved,
      fontSize: state.fontSize,
      highContrast: state.highContrast,
      ...(state.user
        ? {}
        : {
            checkedItems: state.checkedItems,
            simAnswered: state.simAnswered,
            lastQuizScore: state.lastQuizScore,
            audience: state.audience
          })
    });

    if (state.user && state.user.userId) {
      const authStore = loadAuthStore();
      authStore.currentSession = state.user;
      authStore.profiles[state.user.userId] = {
        name: state.user.name,
        method: state.user.method,
        maskedIdentifier: state.user.maskedIdentifier,
        audience: state.audience,
        checkedItems: state.checkedItems,
        simAnswered: state.simAnswered,
        lastQuizScore: state.lastQuizScore
      };
      writeJsonStorage(AUTH_STORAGE_KEY, authStore);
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

    document.querySelectorAll(".a11y-btn[data-size]").forEach((btn) => {
      const active = btn.dataset.size === state.fontSize;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", String(active));
    });

    const contrastBtn = document.getElementById("contrast-toggle");
    contrastBtn.classList.toggle("is-active", state.highContrast);
    contrastBtn.setAttribute("aria-pressed", String(state.highContrast));
  }

  function setupAccessibilityControls() {
    document.querySelectorAll(".a11y-btn[data-size]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.fontSize = btn.dataset.size;
        applyAccessibility();
        saveState();
      });
    });

    document.getElementById("contrast-toggle").addEventListener("click", () => {
      state.highContrast = !state.highContrast;
      applyAccessibility();
      saveState();
    });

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
      if (e.key === "Escape") {
        if (!document.getElementById("scam-modal").classList.contains("hidden")) {
          closeScamModal();
        }
        if (!document.getElementById("auth-modal").classList.contains("hidden")) {
          closeAuthModal();
        }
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

    // Login & Verification Portal events
    bindAuthEvents();
  }

  /* -------------------- Login & OTP Verification Portal -------------------- */
  const authFlow = {
    method: "gmail",
    pending: null, // { userId, method, identifier, maskedIdentifier, name, track, code, expiresAt, resendAvailableAt, attemptsLeft }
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
    const parts = email.split("@");
    const local = parts[0];
    const domain = parts[1] || "gmail.com";
    if (local.length <= 2) return local[0] + "***@" + domain;
    return local.slice(0, 2) + "***" + local.slice(-1) + "@" + domain;
  }

  function maskPhone(countryCode, digits) {
    const visible = digits.slice(-4);
    const hiddenLen = Math.max(4, digits.length - 4);
    return countryCode + " " + "•".repeat(hiddenLen) + visible;
  }

  function setAuthAlert(elId, message) {
    const el = document.getElementById(elId);
    if (!message) {
      el.textContent = "";
      el.classList.add("hidden");
    } else {
      el.textContent = message;
      el.classList.remove("hidden");
    }
  }

  function switchAuthMethod(method) {
    authFlow.method = method;
    const isGmail = method === "gmail";
    document.getElementById("tab-auth-gmail").classList.toggle("is-active", isGmail);
    document.getElementById("tab-auth-gmail").setAttribute("aria-selected", String(isGmail));
    document.getElementById("tab-auth-phone").classList.toggle("is-active", !isGmail);
    document.getElementById("tab-auth-phone").setAttribute("aria-selected", String(!isGmail));

    document.getElementById("auth-gmail-group").classList.toggle("hidden", !isGmail);
    document.getElementById("auth-phone-group").classList.toggle("hidden", isGmail);
    setAuthAlert("auth-error", "");
  }

  function clearOtpTimer() {
    if (authFlow.timerId) {
      clearInterval(authFlow.timerId);
      authFlow.timerId = null;
    }
  }

  function updateOtpCountdowns() {
    if (!authFlow.pending) return;
    const now = Date.now();
    const remainSec = Math.max(0, Math.ceil((authFlow.pending.expiresAt - now) / 1000));
    const mins = String(Math.floor(remainSec / 60)).padStart(2, "0");
    const secs = String(remainSec % 60).padStart(2, "0");

    const expiryEl = document.getElementById("otp-expiry-text");
    expiryEl.textContent = remainSec > 0 ? "Expires in " + mins + ":" + secs : "Code expired";

    const resendBtn = document.getElementById("resend-otp-btn");
    const resendWait = Math.max(0, Math.ceil((authFlow.pending.resendAvailableAt - now) / 1000));
    if (resendWait > 0) {
      resendBtn.disabled = true;
      resendBtn.textContent = "Resend (" + resendWait + "s)";
    } else {
      resendBtn.disabled = false;
      resendBtn.textContent = "Resend Code";
    }
  }

  function issueOtpChallenge(pendingMeta) {
    const now = Date.now();
    const code = generateOtpCode();
    authFlow.pending = {
      ...pendingMeta,
      code,
      expiresAt: now + 120 * 1000,
      resendAvailableAt: now + 15 * 1000,
      attemptsLeft: 5
    };

    document.getElementById("auth-verify-target").textContent =
      "Enter the 6-digit code generated for " +
      authFlow.pending.maskedIdentifier +
      " to finish signing in.";
    document.getElementById("demo-otp-code").textContent = code;
    document.getElementById("auth-otp-input").value = "";
    setAuthAlert("auth-verify-error", "");

    document.getElementById("auth-step-1").classList.add("hidden");
    document.getElementById("auth-step-2").classList.remove("hidden");

    clearOtpTimer();
    updateOtpCountdowns();
    authFlow.timerId = setInterval(updateOtpCountdowns, 1000);
    document.getElementById("auth-otp-input").focus();
  }

  function openAuthModal() {
    lastFocusedEl = document.activeElement;
    document.getElementById("auth-step-1").classList.remove("hidden");
    document.getElementById("auth-step-2").classList.add("hidden");
    document.getElementById("auth-track").value = state.audience;
    setAuthAlert("auth-error", "");
    setAuthAlert("auth-verify-error", "");
    document.getElementById("auth-modal").classList.remove("hidden");

    const focusTarget =
      authFlow.method === "gmail"
        ? document.getElementById("auth-gmail")
        : document.getElementById("auth-phone");
    focusTarget.focus();
  }

  function closeAuthModal() {
    clearOtpTimer();
    document.getElementById("auth-modal").classList.add("hidden");
    if (lastFocusedEl && typeof lastFocusedEl.focus === "function") {
      lastFocusedEl.focus();
    }
  }

  function updateAuthUI() {
    const openBtn = document.getElementById("open-auth-btn");
    const userBox = document.getElementById("header-user-box");
    const userBadge = document.getElementById("header-user-badge");
    const dashGuest = document.getElementById("dashboard-guest-view");
    const dashUser = document.getElementById("dashboard-user-view");
    const dashLabel = document.getElementById("dashboard-user-label");

    if (state.user) {
      openBtn.classList.add("hidden");
      userBox.classList.remove("hidden");
      userBadge.textContent = "✓ " + state.user.name + " (" + state.user.maskedIdentifier + ")";

      dashGuest.classList.add("hidden");
      dashUser.classList.remove("hidden");
      dashLabel.textContent = state.user.name + " • " + state.user.maskedIdentifier;
    } else {
      openBtn.classList.remove("hidden");
      userBox.classList.add("hidden");
      userBadge.textContent = "";

      dashGuest.classList.remove("hidden");
      dashUser.classList.add("hidden");
      dashLabel.textContent = "";
    }
  }

  function completeSignIn(verifiedMeta) {
    const authStore = loadAuthStore();
    const existingProfile = authStore.profiles[verifiedMeta.userId];
    const guestSaved = readJsonStorage(STORAGE_KEY);

    state.user = {
      userId: verifiedMeta.userId,
      method: verifiedMeta.method,
      identifier: verifiedMeta.identifier,
      maskedIdentifier: verifiedMeta.maskedIdentifier,
      name: verifiedMeta.name,
      verifiedAt: new Date().toISOString()
    };

    if (existingProfile) {
      applyProgressFromRecord(existingProfile);
    } else {
      // Carry over current guest progress and apply chosen track
      applyProgressFromRecord(guestSaved);
      state.audience = verifiedMeta.track;
    }

    saveState();
    applyAudience();
    renderChecklist();
    updateDashboard();
    updateAuthUI();
    closeAuthModal();
  }

  function signOutUser() {
    const authStore = loadAuthStore();
    authStore.currentSession = null;
    writeJsonStorage(AUTH_STORAGE_KEY, authStore);

    state.user = null;
    const guestSaved = readJsonStorage(STORAGE_KEY);
    applyProgressFromRecord(guestSaved);
    applyAudience();
    renderChecklist();
    updateDashboard();
    updateAuthUI();
  }

  function bindAuthEvents() {
    document.getElementById("open-auth-btn").addEventListener("click", openAuthModal);
    document.getElementById("dashboard-auth-btn").addEventListener("click", openAuthModal);
    document.getElementById("dashboard-switch-btn").addEventListener("click", openAuthModal);
    document.getElementById("header-logout-btn").addEventListener("click", signOutUser);

    document.getElementById("auth-close").addEventListener("click", closeAuthModal);
    document.getElementById("auth-backdrop").addEventListener("click", closeAuthModal);

    document.getElementById("tab-auth-gmail").addEventListener("click", () => {
      switchAuthMethod("gmail");
    });
    document.getElementById("tab-auth-phone").addEventListener("click", () => {
      switchAuthMethod("phone");
    });

    document.getElementById("auth-request-form").addEventListener("submit", (e) => {
      e.preventDefault();
      setAuthAlert("auth-error", "");

      const rawName = document.getElementById("auth-name").value.trim();
      const track = document.getElementById("auth-track").value;

      if (authFlow.method === "gmail") {
        const email = document.getElementById("auth-gmail").value.trim().toLowerCase();
        if (!/^[a-z0-9._%+-]+@(gmail\.com|googlemail\.com)$/.test(email)) {
          setAuthAlert("auth-error", "Please enter a valid @gmail.com email address.");
          document.getElementById("auth-gmail").focus();
          return;
        }
        const defaultName = rawName || email.split("@")[0];
        issueOtpChallenge({
          userId: "gmail:" + email,
          method: "gmail",
          identifier: email,
          maskedIdentifier: maskGmail(email),
          name: defaultName,
          track
        });
      } else {
        const code = document.getElementById("auth-country-code").value;
        const digits = document.getElementById("auth-phone").value.replace(/\D/g, "");
        const needsTen = code === "+91" || code === "+1";
        if ((needsTen && digits.length !== 10) || (!needsTen && (digits.length < 7 || digits.length > 15))) {
          setAuthAlert(
            "auth-error",
            needsTen
              ? "Please enter a valid 10-digit mobile number."
              : "Please enter a valid phone number (7 to 15 digits)."
          );
          document.getElementById("auth-phone").focus();
          return;
        }
        const fullPhone = code + digits;
        const defaultName = rawName || "User " + digits.slice(-4);
        issueOtpChallenge({
          userId: "phone:" + fullPhone,
          method: "phone",
          identifier: fullPhone,
          maskedIdentifier: maskPhone(code, digits),
          name: defaultName,
          track
        });
      }
    });

    document.getElementById("autofill-otp-btn").addEventListener("click", () => {
      if (!authFlow.pending) return;
      document.getElementById("auth-otp-input").value = authFlow.pending.code;
      document.getElementById("auth-otp-input").focus();
    });

    document.getElementById("resend-otp-btn").addEventListener("click", () => {
      if (!authFlow.pending || Date.now() < authFlow.pending.resendAvailableAt) return;
      issueOtpChallenge(authFlow.pending);
    });

    document.getElementById("auth-back-btn").addEventListener("click", () => {
      clearOtpTimer();
      document.getElementById("auth-step-2").classList.add("hidden");
      document.getElementById("auth-step-1").classList.remove("hidden");
      setAuthAlert("auth-verify-error", "");
    });

    document.getElementById("auth-verify-form").addEventListener("submit", (e) => {
      e.preventDefault();
      if (!authFlow.pending) return;

      const entered = document.getElementById("auth-otp-input").value.replace(/\D/g, "");
      if (Date.now() > authFlow.pending.expiresAt) {
        setAuthAlert("auth-verify-error", "This code has expired. Click 'Resend Code' for a new one.");
        return;
      }
      if (authFlow.pending.attemptsLeft <= 0) {
        setAuthAlert("auth-verify-error", "Too many incorrect attempts. Please click 'Resend Code'.");
        return;
      }
      if (entered.length !== 6) {
        setAuthAlert("auth-verify-error", "Please enter all 6 digits of the verification code.");
        return;
      }
      if (entered !== authFlow.pending.code) {
        authFlow.pending.attemptsLeft -= 1;
        setAuthAlert(
          "auth-verify-error",
          authFlow.pending.attemptsLeft > 0
            ? "Incorrect code. " + authFlow.pending.attemptsLeft + " attempts remaining."
            : "Too many incorrect attempts. Please click 'Resend Code'."
        );
        return;
      }

      completeSignIn(authFlow.pending);
    });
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
    updateAuthUI();
  }

  init();
})();
