// Student Test Controller — Physics 11 (§ 1–§ 15), Mobile-Hardened, Telegram #group Hashtags
(function () {
  "use strict";

  const DEFAULT_CONFIG = {
    title: "Контрольный тест по физике (§ 1–§ 15)",
    qCount: 30,
    totalMinutes: 18,
    maxViolations: 3,
    penaltySec: 60,        // seconds deducted per violation
    speedStep: 0.5,        // timer speed multiplier boost per violation (1.0 -> 1.5 -> 2.0)
    burnOnCheat: true,     // burn current question (0 pts) & advance on tab switch / screenshot
    singleAttempt: true,   // lock device after completion for this sessionId
    paragraphs: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    groups: [],            // optional preset group list from teacher (e.g. ["111", "112", "Т-21"])
    accessCode: "",
    sessionId: "default-demo",
    tgToken: "",
    tgChatId: "",
    workerUrl: ""
  };

  // ==================== Config Decoding ====================
  function decodeConfigFromUrl() {
    let raw = "";
    const hash = window.location.hash || "";
    const mHash = hash.match(/c=([^&]+)/);
    if (mHash) raw = mHash[1];
    if (!raw) {
      const sp = new URLSearchParams(window.location.search);
      raw = sp.get("c") || "";
    }
    if (!raw) return Object.assign({}, DEFAULT_CONFIG, { isDemo: true, missingConfig: true });

    // Immediately wipe #c=... / ?c=... from the browser address bar so students CANNOT copy or share the active test link!
    try {
      const cleanPath = window.location.pathname || "./";
      window.history.replaceState(null, "", cleanPath);
    } catch (_) {}

    try {
      const b64 = raw.replace(/-/g, "+").replace(/_/g, "/");
      const pad = b64.length % 4 === 0 ? "" : "=".repeat(4 - (b64.length % 4));
      const bin = atob(b64 + pad);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const parsed = JSON.parse(new TextDecoder("utf-8").decode(bytes));
      // Support both compact short keys (for crisp small QR codes) and full keys
      const expanded = {
        title: parsed.t !== undefined ? parsed.t : parsed.title,
        qCount: parsed.n !== undefined ? parsed.n : parsed.qCount,
        totalMinutes: parsed.m !== undefined ? parsed.m : parsed.totalMinutes,
        maxViolations: parsed.v !== undefined ? parsed.v : parsed.maxViolations,
        penaltySec: parsed.p !== undefined ? parsed.p : parsed.penaltySec,
        speedStep: parsed.s !== undefined ? parsed.s : parsed.speedStep,
        burnOnCheat: parsed.b !== undefined ? Boolean(parsed.b) : parsed.burnOnCheat,
        singleAttempt: parsed.a !== undefined ? Boolean(parsed.a) : parsed.singleAttempt,
        paragraphs: parsed.r !== undefined ? parsed.r : parsed.paragraphs,
        groups: parsed.g !== undefined ? parsed.g : parsed.groups,
        accessCode: parsed.k !== undefined ? parsed.k : parsed.accessCode,
        sessionId: parsed.i !== undefined ? parsed.i : parsed.sessionId,
        tgToken: parsed.tk !== undefined ? parsed.tk : parsed.tgToken,
        tgChatId: parsed.ci !== undefined ? parsed.ci : parsed.tgChatId,
        workerUrl: parsed.w !== undefined ? parsed.w : parsed.workerUrl
      };
      Object.keys(expanded).forEach((k) => { if (expanded[k] === undefined) delete expanded[k]; });
      const cfg = Object.assign({}, DEFAULT_CONFIG, expanded);
      cfg.isDemo = !(cfg.workerUrl || (cfg.tgToken && cfg.tgChatId));
      if (!Array.isArray(cfg.paragraphs) || cfg.paragraphs.length === 0) {
        cfg.paragraphs = DEFAULT_CONFIG.paragraphs.slice();
      }
      if (!Array.isArray(cfg.groups)) cfg.groups = [];
      return cfg;
    } catch (e) {
      console.error("Config parse error:", e);
      return Object.assign({}, DEFAULT_CONFIG, { isDemo: true });
    }
  }

  // ==================== Crypto-strong Shuffle & Stratified Sampling ====================
  function cryptoRandInt(max) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return arr[0] % max;
  }

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = cryptoRandInt(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function buildStudentVariant(allQuestions, selectedParagraphs, targetCount) {
    const allowed = new Set(selectedParagraphs.map(Number));
    const pool = allQuestions.filter((q) => allowed.has(q.p));
    const count = Math.min(targetCount, pool.length);

    const byPara = new Map();
    pool.forEach((q) => {
      if (!byPara.has(q.p)) byPara.set(q.p, []);
      byPara.get(q.p).push(q);
    });

    for (const [p, list] of byPara.entries()) {
      byPara.set(p, shuffle(list));
    }

    const picked = [];
    const pickedIds = new Set();
    const paraKeys = shuffle(Array.from(byPara.keys()));

    let round = 0;
    while (picked.length < count) {
      let addedAny = false;
      for (const p of paraKeys) {
        if (picked.length >= count) break;
        const list = byPara.get(p);
        if (round < list.length) {
          const q = list[round];
          if (!pickedIds.has(q.id)) {
            picked.push(prepareQuestionInstance(q));
            pickedIds.add(q.id);
            addedAny = true;
          }
        }
      }
      if (!addedAny) break;
      round++;
    }

    return shuffle(picked);
  }

  function prepareQuestionInstance(q) {
    const inst = Object.assign({}, q);
    if (q.t === "single") {
      const indexed = q.o.map((text, idx) => ({ text, isCorrect: idx === q.a }));
      inst.shuffledOptions = shuffle(indexed);
    } else if (q.t === "multi") {
      const correctSet = new Set(q.a);
      const indexed = q.o.map((text, idx) => ({ text, isCorrect: correctSet.has(idx) }));
      inst.shuffledOptions = shuffle(indexed);
    } else if (q.t === "match") {
      inst.leftShuffled = shuffle(q.left.map((text, idx) => ({ pairId: idx, text })));
      inst.rightShuffled = shuffle(q.right.map((text, idx) => ({ pairId: idx, text })));
    } else if (q.t === "order") {
      const base = q.items.map((text, idx) => ({ correctPos: idx, text }));
      let mixed = shuffle(base);
      let tries = 0;
      while (mixed.every((it, idx) => it.correctPos === idx) && tries < 10) {
        mixed = shuffle(base);
        tries++;
      }
      inst.initialOrder = mixed;
    }
    return inst;
  }

  // ==================== Helpers ====================
  function calcBelarusGrade(pct) {
    if (pct >= 96) return 10;
    if (pct >= 88) return 9;
    if (pct >= 80) return 8;
    if (pct >= 72) return 7;
    if (pct >= 62) return 6;
    if (pct >= 52) return 5;
    if (pct >= 42) return 4;
    if (pct >= 30) return 3;
    if (pct >= 18) return 2;
    return 1;
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  // Turn any group name ("Т-21", "111 гр", "П 12") into a valid clickable Telegram hashtag "#группа_Т_21"
  function makeGroupHashtag(groupRaw) {
    const cleaned = String(groupRaw || "без_группы")
      .trim()
      .toUpperCase()
      .replace(/[^0-9A-ZА-ЯЁ]+/gi, "_")
      .replace(/^_+|_+$/g, "");
    return "#группа_" + (cleaned || "0");
  }

  // ==================== State & DOM ====================
  const cfg = decodeConfigFromUrl();
  const bank = window.PhysicsBank.getAll();

  const state = {
    studentGroup: "",
    studentLastName: "",
    studentFirstName: "",
    studentFullName: "",
    variant: [],
    currentIndex: 0,
    answers: [],
    remainingSec: cfg.totalMinutes * 60,
    speedMultiplier: 1.0,
    startedAtMs: 0,
    qStartedAtMs: 0,
    timerId: null,
    lastTickMs: 0,
    pausedByShield: false,
    finished: false,
    forceFinishedByCheat: false,
    lastTelegramHtml: "",
    lastBackupCode: "",
    antiCheat: null,
    uiSingle: null,
    uiMulti: new Set(),
    uiMatchSelectedLeft: null,
    uiMatchPairs: {},
    uiOrderList: [],
    uiNumberVal: ""
  };

  const $ = (id) => document.getElementById(id);

  // ==================== Init Intro Screen ====================
  function initIntro() {
    if (cfg.missingConfig) {
      $("screenStart").classList.add("hidden");
      $("screenGate").classList.remove("hidden");
      return;
    }

    $("headerTitle").textContent = cfg.title;
    $("testTitleHeading").textContent = cfg.title;

    if (cfg.isDemo) {
      $("demoBanner").classList.remove("hidden");
    }

    // Group selector (dropdown if teacher defined groups, else free input)
    if (cfg.groups && cfg.groups.length > 0) {
      $("groupInputWrap").classList.add("hidden");
      $("studentGroup").required = false;
      $("groupSelectWrap").classList.remove("hidden");
      const sel = $("studentGroupSelect");
      sel.required = true;
      sel.innerHTML = `<option value="">— Выберите вашу группу —</option>` +
        cfg.groups.map((g) => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`).join("");
    }

    if (cfg.accessCode) {
      $("accessCodeGroup").classList.remove("hidden");
      $("accessCodeInput").required = true;
    }

    const poolSize = bank.questions.filter((q) => cfg.paragraphs.includes(q.p)).length;
    const actualQ = Math.min(cfg.qCount, poolSize);

    $("examInfoPills").innerHTML = `
      <span class="pill">🎲 ${actualQ} заданий</span>
      <span class="pill">⏱ ${cfg.totalMinutes} мин</span>
      <span class="pill warn">⚡ Штраф: −${cfg.penaltySec} с + ×${(1 + cfg.speedStep).toFixed(1)}</span>
      <span class="pill danger">🛡️ Нарушений: макс. ${cfg.maxViolations}</span>
    `;

    // Single-attempt device lock
    const lockKey = "ph11_done_" + cfg.sessionId;
    const prevDone = localStorage.getItem(lockKey);
    if (cfg.singleAttempt && !cfg.isDemo && prevDone) {
      try {
        const info = JSON.parse(prevDone);
        $("lockBanner").innerHTML = `🔒 <strong>Повторная попытка заблокирована.</strong> Тест уже пройден с этого устройства (${escapeHtml(info.name)}, гр. ${escapeHtml(info.grp)} — ошибок: ${escapeHtml(info.errors)}, ${escapeHtml(info.time)}).`;
        $("lockBanner").classList.remove("hidden");
        $("startBtn").disabled = true;
        $("startBtn").textContent = "Попытка уже использована";
      } catch (_) {}
    }
  }

  function getWatermark() {
    const now = new Date().toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    return `Гр.${state.studentGroup} • ${state.studentLastName} ${state.studentFirstName} • ${now}`;
  }

  // ==================== Start Exam ====================
  function startExam(e) {
    e.preventDefault();
    const grp = (cfg.groups && cfg.groups.length > 0
      ? $("studentGroupSelect").value
      : $("studentGroup").value
    ).trim().replace(/\s+/g, " ");
    const last = $("studentLastName").value.trim().replace(/\s+/g, " ");
    const first = $("studentFirstName").value.trim().replace(/\s+/g, " ");
    const errEl = $("startError");
    errEl.classList.add("hidden");

    if (!grp) {
      errEl.textContent = "Укажите или выберите вашу группу.";
      errEl.classList.remove("hidden");
      return;
    }
    if (last.length < 2 || first.length < 2) {
      errEl.textContent = "Введите корректно Фамилию и Имя.";
      errEl.classList.remove("hidden");
      return;
    }
    if (cfg.accessCode) {
      const entered = $("accessCodeInput").value.trim().toLowerCase();
      if (entered !== String(cfg.accessCode).trim().toLowerCase()) {
        errEl.textContent = "Неверный код доступа.";
        errEl.classList.remove("hidden");
        return;
      }
    }

    state.studentGroup = grp;
    state.studentLastName = last;
    state.studentFirstName = first;
    state.studentFullName = `${last} ${first}`;
    state.variant = buildStudentVariant(bank.questions, cfg.paragraphs, cfg.qCount);
    state.currentIndex = 0;
    state.answers = [];
    state.remainingSec = cfg.totalMinutes * 60;
    state.speedMultiplier = 1.0;
    state.startedAtMs = Date.now();
    state.lastTickMs = Date.now();
    state.finished = false;
    state.forceFinishedByCheat = false;
    state.pausedByShield = false;

    $("screenStart").classList.add("hidden");
    $("screenResult").classList.add("hidden");
    $("screenExam").classList.remove("hidden");
    $("examHud").classList.remove("hidden");
    $("headerSub").textContent = `Гр. ${state.studentGroup} • ${state.studentFullName}`;
    updateHud();

    state.antiCheat = new window.AntiCheatEngine({
      maxViolations: cfg.maxViolations,
      getContext: () => ({ qNum: state.currentIndex + 1 }),
      onViolation: handleViolation,
      onForceFinish: () => {
        state.forceFinishedByCheat = true;
        finishExam("Превышен лимит нарушений — тест принудительно завершён!");
      }
    });
    state.antiCheat.start();

    state.timerId = setInterval(timerTick, 250);
    renderCurrentQuestion();
  }

  function timerTick() {
    if (state.finished) return;
    const now = Date.now();
    const dt = (now - state.lastTickMs) / 1000;
    state.lastTickMs = now;

    state.remainingSec -= dt * state.speedMultiplier;
    updateHud();

    if (state.remainingSec <= 0) {
      state.remainingSec = 0;
      finishExam("Время вышло!");
    }
  }

  function updateHud() {
    const tEl = $("globalTimer");
    tEl.textContent = "⏱ " + formatTime(state.remainingSec);
    tEl.classList.remove("warn", "danger");
    if (state.remainingSec <= 120) tEl.classList.add("danger");
    else if (state.remainingSec <= 300) tEl.classList.add("warn");

    const vCount = state.antiCheat ? state.antiCheat.getViolations().length : 0;
    const vEl = $("violationsHud");
    vEl.textContent = `🛡️ ${vCount}/${cfg.maxViolations}`;
    vEl.className = "pill " + (vCount === 0 ? "success" : vCount + 1 >= cfg.maxViolations ? "danger" : "warn");

    const spEl = $("speedBadge");
    if (state.speedMultiplier > 1.01) {
      spEl.textContent = `⚡ Таймер ×${state.speedMultiplier.toFixed(1)}`;
      spEl.classList.remove("hidden");
    } else {
      spEl.classList.add("hidden");
    }
  }

  // ==================== Violation Handler ====================
  function handleViolation(entry, isFatal) {
    if (state.finished) return;

    state.remainingSec = Math.max(0, state.remainingSec - cfg.penaltySec);
    state.speedMultiplier = Math.min(3.0, Number((state.speedMultiplier + cfg.speedStep).toFixed(2)));
    updateHud();

    let burnNote = "";
    if (!isFatal && cfg.burnOnCheat && state.currentIndex < state.variant.length) {
      const q = state.variant[state.currentIndex];
      const spent = (Date.now() - state.qStartedAtMs) / 1000;
      state.answers.push({
        q,
        isCorrect: false,
        score: 0,
        timeSpentSec: Math.round(spent * 10) / 10,
        burned: true
      });
      state.currentIndex++;
      burnNote = " • Вопрос аннулирован (0 б.)!";
    }

    if (isFatal) {
      $("shieldOverlay").classList.add("hidden");
      return;
    }

    state.pausedByShield = true;
    $("shieldTitle").textContent = `Нарушение ${entry.num} из ${cfg.maxViolations}!`;
    $("shieldReason").textContent = entry.label;
    $("shieldStats").innerHTML =
      `Штраф: <strong>−${cfg.penaltySec} сек</strong> • Скорость таймера: <strong>×${state.speedMultiplier.toFixed(1)}</strong>${burnNote}<br>` +
      `При ${cfg.maxViolations} нарушениях тест автоматически завершится и уйдёт преподавателю.`;
    $("shieldOverlay").classList.remove("hidden");

    if (state.currentIndex >= state.variant.length) {
      $("shieldOverlay").classList.add("hidden");
      finishExam("Вопросы закончились (последний вопрос аннулирован из-за нарушения).");
    }
  }

  $("shieldResumeBtn").addEventListener("click", () => {
    $("shieldOverlay").classList.add("hidden");
    state.pausedByShield = false;
    if (state.antiCheat) state.antiCheat.tryEnterFullscreen();
    if (!state.finished) {
      renderCurrentQuestion();
    }
  });

  // ==================== Question Rendering (All 5 Types) ====================
  const TYPE_LABELS = {
    single: "Один ответ",
    multi: "Несколько ответов",
    match: "Соответствие (4 пары)",
    number: "Числовой ответ",
    order: "Последовательность"
  };

  function getSafeCanvasWidth() {
    const wrapW = $("questionCanvasWrap").clientWidth;
    const vw = Math.max(280, window.innerWidth - 62);
    return wrapW > 100 ? Math.min(wrapW, vw + 16) : vw;
  }

  function renderCurrentQuestion() {
    if (state.currentIndex >= state.variant.length) {
      finishExam("Все вопросы пройдены!");
      return;
    }

    const q = state.variant[state.currentIndex];
    state.qStartedAtMs = Date.now();
    state.uiSingle = null;
    state.uiMulti = new Set();
    state.uiMatchSelectedLeft = null;
    state.uiMatchPairs = {};
    state.uiOrderList = q.t === "order" ? q.initialOrder.slice() : [];
    state.uiNumberVal = "";

    const total = state.variant.length;
    $("progressFill").style.width = `${(state.currentIndex / total) * 100}%`;
    $("qCounter").textContent = `Вопрос ${state.currentIndex + 1} из ${total}`;
    $("qParagraph").textContent = `§ ${q.p}`;
    $("qTypeTag").textContent = TYPE_LABELS[q.t] || "Задание";
    $("nextBtn").textContent = state.currentIndex === total - 1 ? "Завершить тест ✓" : "Ответить и далее →";

    const wrapW = getSafeCanvasWidth();
    const wm = getWatermark();
    window.CanvasRenderer.renderQuestionCanvas($("questionCanvas"), q, {
      width: wrapW,
      watermark: wm,
      seed: q.id * 31 + state.currentIndex * 7
    });

    const box = $("answerContainer");
    box.innerHTML = "";

    if (q.t === "single") {
      renderSingleUI(box, q, wrapW);
      $("answerHint").textContent = "Выберите один правильный вариант.";
    } else if (q.t === "multi") {
      renderMultiUI(box, q, wrapW);
      $("answerHint").textContent = "Отметьте ВСЕ верные утверждения (2, 3 или 4).";
    } else if (q.t === "match") {
      renderMatchUI(box, q, wrapW);
      $("answerHint").textContent = "Нажмите пункт слева (А–Г), затем его пару справа (1–4).";
    } else if (q.t === "number") {
      renderNumberUI(box, q);
      $("answerHint").textContent = "Введите только число (через запятую или точку).";
    } else if (q.t === "order") {
      renderOrderUI(box, q, wrapW);
      $("answerHint").textContent = "Расставьте по порядку кнопками ▲ и ▼.";
    }

    updateNextButtonState();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function renderSingleUI(box, q, wrapW) {
    const list = document.createElement("div");
    list.className = "options-list";
    const letters = ["А", "Б", "В", "Г"];
    const optW = Math.max(200, wrapW - 72);

    q.shuffledOptions.forEach((opt, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option-btn";
      btn.innerHTML = `<span class="option-key">${letters[idx]}</span><div class="option-canvas-box"><canvas></canvas></div>`;
      window.CanvasRenderer.renderTextCanvas(btn.querySelector("canvas"), opt.text, {
        width: optW,
        fontSize: wrapW < 420 ? 14.5 : 15.5,
        fontWeight: "600",
        padX: 5,
        padY: 5,
        seed: q.id * 17 + idx
      });
      btn.addEventListener("click", () => {
        state.uiSingle = idx;
        list.querySelectorAll(".option-btn").forEach((b, i) => b.classList.toggle("selected", i === idx));
        updateNextButtonState();
      });
      list.appendChild(btn);
    });
    box.appendChild(list);
  }

  function renderMultiUI(box, q, wrapW) {
    const list = document.createElement("div");
    list.className = "options-list";
    const optW = Math.max(200, wrapW - 72);

    q.shuffledOptions.forEach((opt, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option-btn";
      btn.innerHTML = `<span class="option-key">☐</span><div class="option-canvas-box"><canvas></canvas></div>`;
      window.CanvasRenderer.renderTextCanvas(btn.querySelector("canvas"), opt.text, {
        width: optW,
        fontSize: wrapW < 420 ? 14 : 15,
        fontWeight: "600",
        padX: 5,
        padY: 5,
        seed: q.id * 23 + idx
      });
      btn.addEventListener("click", () => {
        if (state.uiMulti.has(idx)) state.uiMulti.delete(idx);
        else state.uiMulti.add(idx);
        const on = state.uiMulti.has(idx);
        btn.classList.toggle("selected", on);
        btn.querySelector(".option-key").textContent = on ? "✓" : "☐";
        updateNextButtonState();
      });
      list.appendChild(btn);
    });
    box.appendChild(list);
  }

  function renderMatchUI(box, q, wrapW) {
    const hint = document.createElement("div");
    hint.className = "match-hint";
    hint.textContent = "Шаг 1: выберите пункт (А–Г). Шаг 2: выберите его пару (1–4).";
    box.appendChild(hint);

    const grid = document.createElement("div");
    grid.className = "match-grid";

    const leftCol = document.createElement("div");
    leftCol.className = "match-col";
    leftCol.innerHTML = `<div class="match-col-title">Понятие / Величина</div>`;

    const rightCol = document.createElement("div");
    rightCol.className = "match-col";
    rightCol.innerHTML = `<div class="match-col-title">Значение / Описание</div>`;

    const letters = ["А", "Б", "В", "Г"];
    const isNarrow = window.innerWidth <= 640;
    const colW = isNarrow ? Math.max(190, wrapW - 68) : Math.max(170, Math.floor((wrapW - 16) / 2) - 62);

    const leftBtns = [];
    const rightBtns = [];

    function refreshMatchStyles() {
      const rev = {};
      Object.entries(state.uiMatchPairs).forEach(([l, r]) => { rev[r] = Number(l); });

      leftBtns.forEach((btn, lIdx) => {
        btn.className = "match-item";
        const badge = btn.querySelector(".match-badge");
        badge.className = "match-badge";
        if (state.uiMatchSelectedLeft === lIdx) btn.classList.add("active");
        if (state.uiMatchPairs[lIdx] !== undefined) {
          btn.classList.add(`pair-color-${lIdx}`);
          badge.classList.add(`pair-badge-${lIdx}`);
          badge.textContent = `${letters[lIdx]}↔${state.uiMatchPairs[lIdx] + 1}`;
        } else {
          badge.textContent = letters[lIdx];
        }
      });

      rightBtns.forEach((btn, rIdx) => {
        btn.className = "match-item";
        const badge = btn.querySelector(".match-badge");
        badge.className = "match-badge";
        if (rev[rIdx] !== undefined) {
          const lIdx = rev[rIdx];
          btn.classList.add(`pair-color-${lIdx}`);
          badge.classList.add(`pair-badge-${lIdx}`);
          badge.textContent = `${letters[lIdx]}↔${rIdx + 1}`;
        } else {
          badge.textContent = String(rIdx + 1);
        }
      });
      updateNextButtonState();
    }

    q.leftShuffled.forEach((item, lIdx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "match-item";
      btn.innerHTML = `<span class="match-badge">${letters[lIdx]}</span><div class="option-canvas-box"><canvas></canvas></div>`;
      window.CanvasRenderer.renderTextCanvas(btn.querySelector("canvas"), item.text, {
        width: colW, fontSize: 14, fontWeight: "600", padX: 4, padY: 5, seed: q.id * 11 + lIdx
      });
      btn.addEventListener("click", () => {
        state.uiMatchSelectedLeft = state.uiMatchSelectedLeft === lIdx ? null : lIdx;
        refreshMatchStyles();
      });
      leftBtns.push(btn);
      leftCol.appendChild(btn);
    });

    q.rightShuffled.forEach((item, rIdx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "match-item";
      btn.innerHTML = `<span class="match-badge">${rIdx + 1}</span><div class="option-canvas-box"><canvas></canvas></div>`;
      window.CanvasRenderer.renderTextCanvas(btn.querySelector("canvas"), item.text, {
        width: colW, fontSize: 13.5, fontWeight: "600", padX: 4, padY: 5, seed: q.id * 19 + rIdx
      });
      btn.addEventListener("click", () => {
        if (state.uiMatchSelectedLeft === null) {
          for (const [l, r] of Object.entries(state.uiMatchPairs)) {
            if (r === rIdx) delete state.uiMatchPairs[l];
          }
          refreshMatchStyles();
          return;
        }
        for (const [l, r] of Object.entries(state.uiMatchPairs)) {
          if (r === rIdx) delete state.uiMatchPairs[l];
        }
        state.uiMatchPairs[state.uiMatchSelectedLeft] = rIdx;
        let nextLeft = null;
        for (let i = 0; i < q.leftShuffled.length; i++) {
          if (state.uiMatchPairs[i] === undefined) { nextLeft = i; break; }
        }
        state.uiMatchSelectedLeft = nextLeft;
        refreshMatchStyles();
      });
      rightBtns.push(btn);
      rightCol.appendChild(btn);
    });

    grid.appendChild(leftCol);
    grid.appendChild(rightCol);
    box.appendChild(grid);

    state.uiMatchSelectedLeft = 0;
    refreshMatchStyles();
  }

  function renderNumberUI(box, q) {
    const wrap = document.createElement("div");
    wrap.className = "number-answer-box";
    wrap.innerHTML = `
      <label for="numInput" style="margin:0;white-space:nowrap;">Ответ:</label>
      <input type="text" id="numInput" inputmode="decimal" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Число">
      <span class="number-unit">${escapeHtml(q.unit || "")}</span>
    `;
    box.appendChild(wrap);
    const inp = wrap.querySelector("#numInput");
    inp.addEventListener("input", () => {
      state.uiNumberVal = inp.value.trim();
      updateNextButtonState();
    });
    inp.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !$("nextBtn").disabled) {
        e.preventDefault();
        submitCurrentAnswer();
      }
    });
  }

  function renderOrderUI(box, q, wrapW) {
    const list = document.createElement("div");
    list.className = "order-list";
    box.appendChild(list);
    const optW = Math.max(170, wrapW - 110);

    function drawList() {
      list.innerHTML = "";
      state.uiOrderList.forEach((item, idx) => {
        const row = document.createElement("div");
        row.className = "order-row";
        row.innerHTML = `
          <span class="order-pos">${idx + 1}</span>
          <div class="option-canvas-box"><canvas></canvas></div>
          <div class="order-controls">
            <button type="button" class="order-move-btn" data-dir="-1" ${idx === 0 ? "disabled" : ""} title="Вверх">▲</button>
            <button type="button" class="order-move-btn" data-dir="1" ${idx === state.uiOrderList.length - 1 ? "disabled" : ""} title="Вниз">▼</button>
          </div>
        `;
        window.CanvasRenderer.renderTextCanvas(row.querySelector("canvas"), item.text, {
          width: optW, fontSize: 14, fontWeight: "600", padX: 5, padY: 5, seed: q.id * 29 + item.correctPos
        });
        row.querySelectorAll(".order-move-btn").forEach((b) => {
          b.addEventListener("click", () => {
            const dir = Number(b.dataset.dir);
            const target = idx + dir;
            if (target < 0 || target >= state.uiOrderList.length) return;
            const tmp = state.uiOrderList[idx];
            state.uiOrderList[idx] = state.uiOrderList[target];
            state.uiOrderList[target] = tmp;
            drawList();
          });
        });
        list.appendChild(row);
      });
    }

    drawList();
  }

  function updateNextButtonState() {
    const q = state.variant[state.currentIndex];
    if (!q) return;
    let ready = false;
    if (q.t === "single") ready = state.uiSingle !== null;
    else if (q.t === "multi") ready = state.uiMulti.size > 0;
    else if (q.t === "match") ready = Object.keys(state.uiMatchPairs).length === q.leftShuffled.length;
    else if (q.t === "number") ready = state.uiNumberVal !== "" && !Number.isNaN(Number(state.uiNumberVal.replace(",", ".")));
    else if (q.t === "order") ready = true;
    $("nextBtn").disabled = !ready;
  }

  // ==================== Evaluate Answer ====================
  function submitCurrentAnswer() {
    const q = state.variant[state.currentIndex];
    const spent = Math.round(((Date.now() - state.qStartedAtMs) / 1000) * 10) / 10;
    let isCorrect = false;

    if (q.t === "single") {
      isCorrect = Boolean(q.shuffledOptions[state.uiSingle] && q.shuffledOptions[state.uiSingle].isCorrect);
    } else if (q.t === "multi") {
      let allMatch = true;
      q.shuffledOptions.forEach((opt, idx) => {
        if (opt.isCorrect !== state.uiMulti.has(idx)) allMatch = false;
      });
      isCorrect = allMatch;
    } else if (q.t === "match") {
      let matched = 0;
      for (let l = 0; l < q.leftShuffled.length; l++) {
        const r = state.uiMatchPairs[l];
        if (r !== undefined && q.leftShuffled[l].pairId === q.rightShuffled[r].pairId) matched++;
      }
      isCorrect = matched === q.leftShuffled.length;
    } else if (q.t === "number") {
      const val = Number(state.uiNumberVal.replace(",", ".").replace(/\s+/g, ""));
      const tol = q.tol !== undefined ? q.tol : 0.01;
      isCorrect = !Number.isNaN(val) && Math.abs(val - q.ans) <= tol;
    } else if (q.t === "order") {
      isCorrect = state.uiOrderList.every((it, idx) => it.correctPos === idx);
    }

    state.answers.push({
      q,
      isCorrect,
      score: isCorrect ? 1 : 0,
      timeSpentSec: spent,
      burned: false
    });

    state.currentIndex++;
    renderCurrentQuestion();
  }

  // ==================== Finish & Telegram Delivery ====================
  function finishExam(reasonText) {
    if (state.finished) return;
    state.finished = true;

    if (state.timerId) clearInterval(state.timerId);
    const violations = state.antiCheat ? state.antiCheat.getViolations() : [];
    if (state.antiCheat) state.antiCheat.stop();
    $("shieldOverlay").classList.add("hidden");

    const total = state.variant.length;
    const correctCount = state.answers.filter((a) => a.isCorrect).length;
    const errorCount = total - correctCount;
    const burnedCount = state.answers.filter((a) => a.burned).length;
    const pct = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    const grade = calcBelarusGrade(pct);
    const elapsedSec = Math.round((Date.now() - state.startedAtMs) / 1000);

    const times = state.answers.filter((a) => !a.burned).map((a) => a.timeSpentSec);
    const avgSec = times.length ? (times.reduce((s, x) => s + x, 0) / times.length).toFixed(1) : "0";
    const maxSec = times.length ? Math.max(...times).toFixed(1) : "0";
    const slowCorrectCount = state.answers.filter((a) => !a.burned && a.isCorrect && a.timeSpentSec >= 55).length;

    let aiRisk = "🟢 Низкий";
    if (state.forceFinishedByCheat || violations.length >= 2) aiRisk = "🔴 Высокий";
    else if (violations.length === 1 || slowCorrectCount >= 3) aiRisk = `🟡 Средний (пауз >55с: ${slowCorrectCount})`;

    const paraMap = {};
    state.variant.forEach((q) => {
      if (!paraMap[q.p]) paraMap[q.p] = { ok: 0, total: 0 };
      paraMap[q.p].total++;
    });
    state.answers.forEach((a) => {
      if (a.isCorrect) paraMap[a.q.p].ok++;
    });

    if (cfg.singleAttempt && !cfg.isDemo) {
      localStorage.setItem("ph11_done_" + cfg.sessionId, JSON.stringify({
        name: state.studentFullName,
        grp: state.studentGroup,
        errors: `${errorCount}/${total}`,
        time: new Date().toLocaleString("ru-RU")
      }));
    }

    $("screenExam").classList.add("hidden");
    $("examHud").classList.add("hidden");
    $("screenResult").classList.remove("hidden");

    $("resultHeading").textContent = state.forceFinishedByCheat
      ? "🚫 Тест аннулирован (нарушения)"
      : "✅ Тест завершён";
    $("resultSub").textContent = `Группа ${state.studentGroup} • ${state.studentFullName} • ${reasonText}`;
    $("resErrors").textContent = String(errorCount);
    $("resScore").textContent = `${correctCount} / ${total} (${pct}%)`;
    $("resGrade").textContent = `${grade} / 10`;

    let honestyStatus = "🟢 Чисто";
    if (state.forceFinishedByCheat) honestyStatus = "🔴 Прерван за нарушения";
    else if (violations.length > 0) honestyStatus = `🟡 Нарушений: ${violations.length}`;

    $("resSummaryPills").innerHTML = `
      <span class="pill">${honestyStatus}</span>
      <span class="pill">⏱ Время: ${formatTime(elapsedSec)}</span>
      <span class="pill">⚡ Таймер: ×${state.speedMultiplier.toFixed(1)}</span>
    `;

    if (violations.length > 0) {
      const box = $("resViolationBox");
      box.classList.remove("hidden");
      box.innerHTML = `<strong>Зафиксированные нарушения (${violations.length}):</strong><ul style="margin:6px 0 0;padding-left:18px;">` +
        violations.map((v) => `<li>[${v.time}] Вопрос №${v.qNum}: ${escapeHtml(v.label)}</li>`).join("") +
        `</ul>`;
    } else {
      $("resViolationBox").classList.add("hidden");
    }

    const grid = $("resParaGrid");
    grid.innerHTML = "";
    const weakParas = [];
    Object.keys(paraMap).map(Number).sort((a, b) => a - b).forEach((p) => {
      const st = paraMap[p];
      const cls = st.ok === st.total ? "ok" : st.ok === 0 ? "bad" : "mid";
      if (st.ok < st.total) weakParas.push(`§${p} (${st.ok}/${st.total})`);
      const el = document.createElement("div");
      el.className = "para-chip " + cls;
      el.innerHTML = `<strong>§ ${p}</strong><span>${st.ok}/${st.total}</span>`;
      grid.appendChild(el);
    });

    const grpTag = makeGroupHashtag(state.studentGroup);
    const violText = violations.length === 0
      ? "🟢 Нарушений нет"
      : violations.map((v) => `• [${v.time}] В${v.qNum}: ${escapeHtml(v.label)}`).join("\n");
    const weakText = weakParas.length ? weakParas.join(", ") : "без ошибок";
    const dataLine = `DATA|${state.studentGroup}|${state.studentLastName}|${state.studentFirstName}|${errorCount}|${correctCount}|${total}|${grade}|${violations.length}|${formatTime(elapsedSec)}`;

    const tgMsg = [
      `${grpTag}`,
      `👤 <b>${escapeHtml(state.studentLastName)} ${escapeHtml(state.studentFirstName)}</b>`,
      `🏫 <b>Группа:</b> ${escapeHtml(state.studentGroup)}`,
      `❌ <b>Ошибок:</b> <b>${errorCount}</b> из ${total}`,
      `✅ <b>Верно:</b> ${correctCount}/${total} (${pct}%) • <b>Отметка: ${grade}</b>`,
      `⏱ <b>Время:</b> ${formatTime(elapsedSec)} (ср. ${avgSec} с, макс. ${maxSec} с) • Таймер: ×${state.speedMultiplier.toFixed(1)}`,
      `🛡️ <b>Анти-чит (${violations.length}/${cfg.maxViolations}):</b> ${state.forceFinishedByCheat ? "🔴 ПРЕРВАН" : violations.length ? "🟡 НАРУШЕНИЯ" : "🟢 ЧИСТО"} • Риск ИИ: ${aiRisk}`,
      burnedCount ? `🔥 Сожжено вопросов при сворачивании: ${burnedCount}` : "",
      violations.length ? violText : "",
      `📉 <b>Слабые §:</b> ${escapeHtml(weakText)}`,
      `<code>${escapeHtml(dataLine)}</code>`
    ].filter(Boolean).join("\n");

    state.lastTelegramHtml = tgMsg;
    state.lastBackupCode = dataLine;

    if (cfg.isDemo) {
      $("tgStatusBox").className = "alert alert-warn";
      $("tgStatusBox").innerHTML = "ℹ️ <strong>Демо-режим:</strong> результат сформирован, но не отправлен (бот не подключён).";
      $("demoResultActions").classList.remove("hidden");
    } else {
      sendToTelegram(tgMsg);
    }
  }

  async function sendToTelegram(htmlText) {
    const box = $("tgStatusBox");
    box.className = "alert alert-info";
    box.textContent = "⏳ Отправляем результат преподавателю в Telegram...";
    $("retryTgWrap").classList.add("hidden");

    try {
      let ok = false;
      if (cfg.workerUrl) {
        const resp = await fetch(cfg.workerUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: htmlText, parse_mode: "HTML" })
        });
        ok = resp.ok;
      } else if (cfg.tgToken && cfg.tgChatId) {
        const form = new URLSearchParams();
        form.append("chat_id", cfg.tgChatId);
        form.append("text", htmlText);
        form.append("parse_mode", "HTML");
        form.append("disable_web_page_preview", "true");

        const resp = await fetch(`https://api.telegram.org/bot${cfg.tgToken}/sendMessage`, {
          method: "POST",
          body: form
        });
        const data = await resp.json();
        ok = Boolean(resp.ok && data && data.ok);
      }

      if (ok) {
        box.className = "alert alert-success";
        box.innerHTML = "✅ <strong>Результат отправлен преподавателю!</strong> Можете закрывать страницу.";
      } else {
        throw new Error("Telegram API error");
      }
    } catch (err) {
      console.error("Telegram send failed:", err);
      box.className = "alert alert-danger";
      box.innerHTML = "⚠️ <strong>Ошибка сети при отправке.</strong> Нажмите «Повторить отправку» или скопируйте код результата.";
      $("retryTgWrap").classList.remove("hidden");
    }
  }

  $("startForm").addEventListener("submit", startExam);
  $("nextBtn").addEventListener("click", submitCurrentAnswer);
  $("retryTgBtn").addEventListener("click", () => sendToTelegram(state.lastTelegramHtml));
  $("copyBackupBtn").addEventListener("click", () => {
    navigator.clipboard.writeText(state.lastBackupCode).then(() => {
      $("copyBackupBtn").textContent = "✅ Скопировано!";
    }).catch(() => {
      prompt("Скопируйте код:", state.lastBackupCode);
    });
  });
  $("restartDemoBtn").addEventListener("click", () => window.location.reload());

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    if (state.finished || $("screenExam").classList.contains("hidden")) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const q = state.variant[state.currentIndex];
      if (!q) return;
      window.CanvasRenderer.renderQuestionCanvas($("questionCanvas"), q, {
        width: getSafeCanvasWidth(),
        watermark: getWatermark(),
        seed: q.id * 31 + state.currentIndex * 7
      });
    }, 180);
  });

  initIntro();
})();
