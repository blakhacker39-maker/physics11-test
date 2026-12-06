// Student Test Controller — Physics 11 (§ 1–§ 15)
(function () {
  "use strict";

  const DEFAULT_CONFIG = {
    title: "Контрольный тест по физике (11 класс)",
    qCount: 30,
    totalMinutes: 18,
    maxViolations: 3,
    penaltySec: 60,        // seconds deducted per violation
    speedStep: 0.5,        // timer speed multiplier boost per violation (1.0 -> 1.5 -> 2.0)
    burnOnCheat: true,     // burn current question (0 pts) & advance on tab switch / screenshot
    singleAttempt: true,   // lock browser after completion for this sessionId
    paragraphs: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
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
    if (!raw) return Object.assign({}, DEFAULT_CONFIG, { isDemo: true });

    try {
      const b64 = raw.replace(/-/g, "+").replace(/_/g, "/");
      const pad = b64.length % 4 === 0 ? "" : "=".repeat(4 - (b64.length % 4));
      const bin = atob(b64 + pad);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const parsed = JSON.parse(new TextDecoder("utf-8").decode(bytes));
      const cfg = Object.assign({}, DEFAULT_CONFIG, parsed);
      cfg.isDemo = !(cfg.workerUrl || (cfg.tgToken && cfg.tgChatId));
      if (!Array.isArray(cfg.paragraphs) || cfg.paragraphs.length === 0) {
        cfg.paragraphs = DEFAULT_CONFIG.paragraphs.slice();
      }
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

    // Group by paragraph to guarantee balanced coverage of every selected paragraph
    const byPara = new Map();
    pool.forEach((q) => {
      if (!byPara.has(q.p)) byPara.set(q.p, []);
      byPara.get(q.p).push(q);
    });

    // Shuffle inside each paragraph, preferring type diversity
    for (const [p, list] of byPara.entries()) {
      byPara.set(p, shuffle(list));
    }

    const picked = [];
    const pickedIds = new Set();
    const paraKeys = shuffle(Array.from(byPara.keys()));

    // Round-robin pick from paragraphs until we hit targetCount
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
      // Keep left shuffled and right independently shuffled, tracking original pair index
      inst.leftShuffled = shuffle(q.left.map((text, idx) => ({ pairId: idx, text })));
      inst.rightShuffled = shuffle(q.right.map((text, idx) => ({ pairId: idx, text })));
    } else if (q.t === "order") {
      const base = q.items.map((text, idx) => ({ correctPos: idx, text }));
      let mixed = shuffle(base);
      // Ensure it is not already in exact solved order
      let tries = 0;
      while (mixed.every((it, idx) => it.correctPos === idx) && tries < 10) {
        mixed = shuffle(base);
        tries++;
      }
      inst.initialOrder = mixed;
    }
    return inst;
  }

  // ==================== Belarusian 10-Point Grade Scale ====================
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

  // ==================== State & DOM ====================
  const cfg = decodeConfigFromUrl();
  const bank = window.PhysicsBank.getAll();

  const state = {
    studentName: "",
    studentClass: "",
    variant: [],
    currentIndex: 0,
    answers: [],         // { q, userAnswer, isCorrect, partialScore, timeSpentSec, burned }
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
    // Interactive state for current question
    uiSingle: null,
    uiMulti: new Set(),
    uiMatchSelectedLeft: null,
    uiMatchPairs: {},    // leftIdx -> rightIdx
    uiOrderList: [],
    uiNumberVal: ""
  };

  const $ = (id) => document.getElementById(id);

  // ==================== Init Intro Screen ====================
  function initIntro() {
    $("headerTitle").textContent = cfg.title;
    $("testTitleHeading").textContent = cfg.title;

    if (cfg.isDemo) {
      $("demoBanner").classList.remove("hidden");
    }

    if (cfg.accessCode) {
      $("accessCodeGroup").classList.remove("hidden");
      $("accessCodeInput").required = true;
    }

    const pMin = Math.min(...cfg.paragraphs);
    const pMax = Math.max(...cfg.paragraphs);
    const paraLabel = cfg.paragraphs.length === 15
      ? "§ 1–§ 15 (все)"
      : `§ ${pMin}–§ ${pMax} (${cfg.paragraphs.length} пар.)`;

    const poolSize = bank.questions.filter((q) => cfg.paragraphs.includes(q.p)).length;
    const actualQ = Math.min(cfg.qCount, poolSize);

    $("examInfoPills").innerHTML = `
      <span class="pill">📚 ${paraLabel}</span>
      <span class="pill">🎲 ${actualQ} из ${poolSize} вопросов</span>
      <span class="pill">⏱ ${cfg.totalMinutes} мин</span>
      <span class="pill warn">⚡ Штраф: −${cfg.penaltySec} с + ускорение ×${(1 + cfg.speedStep).toFixed(1)}</span>
      <span class="pill danger">🛡️ Лимит нарушений: ${cfg.maxViolations}</span>
    `;

    // Check single-attempt lock
    const lockKey = "ph11_done_" + cfg.sessionId;
    const prevDone = localStorage.getItem(lockKey);
    if (cfg.singleAttempt && !cfg.isDemo && prevDone) {
      try {
        const info = JSON.parse(prevDone);
        $("lockBanner").innerHTML = `🔒 <strong>Повторная попытка заблокирована.</strong> Этот тест уже был пройден с данного устройства (${escapeHtml(info.name)}, ${escapeHtml(info.cls)} — ${escapeHtml(info.score)}, ${escapeHtml(info.time)}).`;
        $("lockBanner").classList.remove("hidden");
        $("startBtn").disabled = true;
        $("startBtn").textContent = "Попытка уже использована";
      } catch (_) {}
    }
  }

  // ==================== Watermark String ====================
  function getWatermark() {
    const now = new Date().toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    return `${state.studentName} • ${state.studentClass} • ${now}`;
  }

  // ==================== Start Exam ====================
  function startExam(e) {
    e.preventDefault();
    const name = $("studentName").value.trim().replace(/\s+/g, " ");
    const cls = $("studentClass").value.trim().replace(/\s+/g, " ");
    const errEl = $("startError");
    errEl.classList.add("hidden");

    if (name.split(" ").length < 2 || name.length < 5) {
      errEl.textContent = "Укажите полностью Фамилию и Имя (минимум два слова).";
      errEl.classList.remove("hidden");
      return;
    }
    if (cls.length < 2) {
      errEl.textContent = "Укажите ваш класс (например: 11 «А»).";
      errEl.classList.remove("hidden");
      return;
    }
    if (cfg.accessCode) {
      const entered = $("accessCodeInput").value.trim().toLowerCase();
      if (entered !== String(cfg.accessCode).trim().toLowerCase()) {
        errEl.textContent = "Неверный код доступа. Уточните код у учителя.";
        errEl.classList.remove("hidden");
        return;
      }
    }

    state.studentName = name;
    state.studentClass = cls;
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
    $("headerSub").textContent = `${state.studentName} • ${state.studentClass}`;
    updateHud();

    // Launch Anti-Cheat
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

    // Start accelerated-capable high-precision timer
    state.timerId = setInterval(timerTick, 250);

    renderCurrentQuestion();
  }

  function timerTick() {
    if (state.finished) return;
    const now = Date.now();
    const dt = (now - state.lastTickMs) / 1000;
    state.lastTickMs = now;

    // Timer ALWAYS runs (even while shield overlay is shown — you can't pause time by leaving!)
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

    // Deduct time penalty & accelerate countdown timer!
    state.remainingSec = Math.max(0, state.remainingSec - cfg.penaltySec);
    state.speedMultiplier = Math.min(3.0, Number((state.speedMultiplier + cfg.speedStep).toFixed(2)));
    updateHud();

    let burnNote = "";
    if (!isFatal && cfg.burnOnCheat && state.currentIndex < state.variant.length) {
      // Burn current question (0 points) so switching to ask AI yields nothing
      const q = state.variant[state.currentIndex];
      const spent = (Date.now() - state.qStartedAtMs) / 1000;
      state.answers.push({
        q,
        userAnswer: null,
        isCorrect: false,
        score: 0,
        timeSpentSec: Math.round(spent * 10) / 10,
        burned: true
      });
      state.currentIndex++;
      burnNote = " • Текущий вопрос аннулирован (0 б.)!";
    }

    if (isFatal) {
      $("shieldOverlay").classList.add("hidden");
      return;
    }

    // Show blackout shield overlay immediately
    state.pausedByShield = true;
    $("shieldTitle").textContent = `Нарушение ${entry.num} из ${cfg.maxViolations}!`;
    $("shieldReason").textContent = entry.label;
    $("shieldStats").innerHTML =
      `Штраф: <strong>−${cfg.penaltySec} сек</strong> • Новая скорость таймера: <strong>×${state.speedMultiplier.toFixed(1)}</strong>${burnNote}<br>` +
      `При достижении ${cfg.maxViolations} нарушений тест будет автоматически завершён и отправлен учителю.`;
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
    single: "Выбор 1 ответа",
    multi: "Несколько верных ответов",
    match: "Установите соответствие (4 пары)",
    number: "Краткий числовой ответ",
    order: "Установите последовательность"
  };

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

    // Progress & Meta
    const total = state.variant.length;
    $("progressFill").style.width = `${(state.currentIndex / total) * 100}%`;
    $("qCounter").textContent = `Вопрос ${state.currentIndex + 1} из ${total}`;
    $("qParagraph").textContent = `§ ${q.p}`;
    $("qTypeTag").textContent = TYPE_LABELS[q.t] || "Задание";
    $("nextBtn").textContent = state.currentIndex === total - 1 ? "Завершить тест ✓" : "Ответить и далее →";

    // Render Question Prompt + Diagram on HiDPI Canvas with live Watermark
    const wrapW = $("questionCanvasWrap").clientWidth || 720;
    const wm = getWatermark();
    window.CanvasRenderer.renderQuestionCanvas($("questionCanvas"), q, {
      width: wrapW,
      watermark: wm,
      seed: q.id * 31 + state.currentIndex * 7
    });

    const box = $("answerContainer");
    box.innerHTML = "";

    if (q.t === "single") {
      renderSingleUI(box, q, wm, wrapW);
      $("answerHint").textContent = "Выберите один правильный вариант.";
    } else if (q.t === "multi") {
      renderMultiUI(box, q, wm, wrapW);
      $("answerHint").textContent = "Отметьте ВСЕ верные утверждения (их может быть 2, 3 или 4).";
    } else if (q.t === "match") {
      renderMatchUI(box, q, wm, wrapW);
      $("answerHint").textContent = "Нажмите элемент слева, затем соответствующий ему справа (все 4 пары).";
    } else if (q.t === "number") {
      renderNumberUI(box, q);
      $("answerHint").textContent = "Введите только число (можно через запятую или точку).";
    } else if (q.t === "order") {
      renderOrderUI(box, q, wm, wrapW);
      $("answerHint").textContent = "Расставьте элементы в правильном порядке кнопками ▲ и ▼.";
    }

    updateNextButtonState();
  }

  function renderSingleUI(box, q, wm, wrapW) {
    const list = document.createElement("div");
    list.className = "options-list";
    const letters = ["А", "Б", "В", "Г"];
    const optW = Math.max(220, wrapW - 76);

    q.shuffledOptions.forEach((opt, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option-btn";
      btn.innerHTML = `<span class="option-key">${letters[idx]}</span><div class="option-canvas-box"><canvas></canvas></div>`;
      const cvs = btn.querySelector("canvas");
      window.CanvasRenderer.renderTextCanvas(cvs, opt.text, {
        width: optW,
        fontSize: wrapW < 420 ? 14.5 : 15.5,
        fontWeight: "600",
        padX: 6,
        padY: 6,
        watermark: "",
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

  function renderMultiUI(box, q, wm, wrapW) {
    const list = document.createElement("div");
    list.className = "options-list";
    const optW = Math.max(220, wrapW - 76);

    q.shuffledOptions.forEach((opt, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option-btn";
      btn.innerHTML = `<span class="option-key">☐</span><div class="option-canvas-box"><canvas></canvas></div>`;
      const cvs = btn.querySelector("canvas");
      window.CanvasRenderer.renderTextCanvas(cvs, opt.text, {
        width: optW,
        fontSize: wrapW < 420 ? 14 : 15,
        fontWeight: "600",
        padX: 6,
        padY: 6,
        watermark: "",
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

  function renderMatchUI(box, q, wm, wrapW) {
    const hint = document.createElement("div");
    hint.className = "match-hint";
    hint.textContent = "Шаг 1: выберите пункт в левой колонке (А–Г). Шаг 2: выберите его пару справа (1–4).";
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
    const colW = wrapW < 640 ? Math.max(200, wrapW - 70) : Math.max(180, Math.floor((wrapW - 16) / 2) - 62);

    const leftBtns = [];
    const rightBtns = [];

    function refreshMatchStyles() {
      // Find reverse mapping rightIdx -> leftIdx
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
          // If clicking an already-paired right item, unlink it
          for (const [l, r] of Object.entries(state.uiMatchPairs)) {
            if (r === rIdx) delete state.uiMatchPairs[l];
          }
          refreshMatchStyles();
          return;
        }
        // Unlink any existing pair using this right item
        for (const [l, r] of Object.entries(state.uiMatchPairs)) {
          if (r === rIdx) delete state.uiMatchPairs[l];
        }
        state.uiMatchPairs[state.uiMatchSelectedLeft] = rIdx;
        // Auto-select next unpaired left item for smooth speed!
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

    // Pre-select first left item for instant UX
    state.uiMatchSelectedLeft = 0;
    refreshMatchStyles();
  }

  function renderNumberUI(box, q) {
    const wrap = document.createElement("div");
    wrap.className = "number-answer-box";
    wrap.innerHTML = `
      <label for="numInput" style="margin:0;white-space:nowrap;">Ваш ответ:</label>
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
    setTimeout(() => inp.focus(), 60);
  }

  function renderOrderUI(box, q, wm, wrapW) {
    const list = document.createElement("div");
    list.className = "order-list";
    box.appendChild(list);

    const optW = Math.max(200, wrapW - 115);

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
          width: optW, fontSize: 14.5, fontWeight: "600", padX: 6, padY: 5, seed: q.id * 29 + item.correctPos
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
    let score = 0;

    if (q.t === "single") {
      isCorrect = Boolean(q.shuffledOptions[state.uiSingle] && q.shuffledOptions[state.uiSingle].isCorrect);
      score = isCorrect ? 1 : 0;
    } else if (q.t === "multi") {
      const selected = state.uiMulti;
      let allMatch = true;
      q.shuffledOptions.forEach((opt, idx) => {
        if (opt.isCorrect !== selected.has(idx)) allMatch = false;
      });
      isCorrect = allMatch;
      score = isCorrect ? 1 : 0;
    } else if (q.t === "match") {
      let matched = 0;
      for (let l = 0; l < q.leftShuffled.length; l++) {
        const r = state.uiMatchPairs[l];
        if (r !== undefined && q.leftShuffled[l].pairId === q.rightShuffled[r].pairId) {
          matched++;
        }
      }
      isCorrect = matched === q.leftShuffled.length;
      score = isCorrect ? 1 : 0;
    } else if (q.t === "number") {
      const val = Number(state.uiNumberVal.replace(",", ".").replace(/\s+/g, ""));
      const tol = q.tol !== undefined ? q.tol : 0.01;
      isCorrect = !Number.isNaN(val) && Math.abs(val - q.ans) <= tol;
      score = isCorrect ? 1 : 0;
    } else if (q.t === "order") {
      isCorrect = state.uiOrderList.every((it, idx) => it.correctPos === idx);
      score = isCorrect ? 1 : 0;
    }

    state.answers.push({
      q,
      isCorrect,
      score,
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
    const burnedCount = state.answers.filter((a) => a.burned).length;
    const answeredCount = state.answers.length;
    const pct = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    const grade = calcBelarusGrade(pct);
    const elapsedSec = Math.round((Date.now() - state.startedAtMs) / 1000);

    // Timing telemetry (to spot second-phone AI pauses)
    const times = state.answers.filter((a) => !a.burned).map((a) => a.timeSpentSec);
    const avgSec = times.length ? (times.reduce((s, x) => s + x, 0) / times.length).toFixed(1) : "0";
    const maxSec = times.length ? Math.max(...times).toFixed(1) : "0";
    const slowCorrectCount = state.answers.filter((a) => !a.burned && a.isCorrect && a.timeSpentSec >= 55).length;
    let aiRisk = "🟢 Низкий";
    if (state.forceFinishedByCheat || violations.length >= 2) aiRisk = "🔴 Высокий (были нарушения)";
    else if (violations.length === 1 || slowCorrectCount >= 3) aiRisk = `🟡 Средний (долгих пауз >55с: ${slowCorrectCount})`;

    // Paragraph stats
    const paraMap = {};
    state.variant.forEach((q) => {
      if (!paraMap[q.p]) paraMap[q.p] = { ok: 0, total: 0 };
      paraMap[q.p].total++;
    });
    state.answers.forEach((a) => {
      if (a.isCorrect) paraMap[a.q.p].ok++;
    });

    // Save single-attempt lock
    if (cfg.singleAttempt && !cfg.isDemo) {
      localStorage.setItem("ph11_done_" + cfg.sessionId, JSON.stringify({
        name: state.studentName,
        cls: state.studentClass,
        score: `${correctCount}/${total} (${pct}%)`,
        time: new Date().toLocaleString("ru-RU")
      }));
    }

    // Switch UI to result screen
    $("screenExam").classList.add("hidden");
    $("examHud").classList.add("hidden");
    $("screenResult").classList.remove("hidden");

    $("resultHeading").textContent = state.forceFinishedByCheat
      ? "🚫 Тест аннулирован из-за нарушений"
      : "✅ Тест завершён";
    $("resultSub").textContent = `${state.studentName} (${state.studentClass}) • ${reasonText}`;
    $("resScore").textContent = `${correctCount} / ${total}`;
    $("resPercent").textContent = `${pct}%`;
    $("resGrade").textContent = `${grade} / 10`;

    // Integrity status
    let honestyStatus = "🟢 Чисто (нарушений нет)";
    if (state.forceFinishedByCheat) honestyStatus = "🔴 Прерван за нарушения";
    else if (violations.length > 0) honestyStatus = `🟡 Нарушений: ${violations.length}`;

    $("resSummaryPills").innerHTML = `
      <span class="pill">${honestyStatus}</span>
      <span class="pill">⏱ Затрачено: ${formatTime(elapsedSec)}</span>
      <span class="pill">⚡ Скорость таймера: ×${state.speedMultiplier.toFixed(1)}</span>
      <span class="pill">📊 Ср. время: ${avgSec} с (макс. ${maxSec} с)</span>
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

    // Per-paragraph chips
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

    // Build Telegram HTML Report
    const violText = violations.length === 0
      ? "🟢 Нарушений не зафиксировано"
      : violations.map((v) => `• [${v.time}] В${v.qNum}: ${escapeHtml(v.label)}`).join("\n");

    const weakText = weakParas.length
      ? weakParas.join(", ")
      : "Все параграфы без ошибок!";

    const tgMsg = [
      `<b>📘 ${escapeHtml(cfg.title)}</b>`,
      `👤 <b>Ученик:</b> ${escapeHtml(state.studentName)}`,
      `🏫 <b>Класс:</b> ${escapeHtml(state.studentClass)}`,
      ``,
      `🎯 <b>Результат:</b> ${correctCount} из ${total} (<b>${pct}%</b>)`,
      `⭐ <b>Рек. отметка (10-б.):</b> <b>${grade}</b>`,
      `⏱ <b>Время:</b> ${formatTime(elapsedSec)} (ср. ${avgSec} с/вопр, макс. ${maxSec} с)`,
      `🤖 <b>Риск нейросети/2-го телефона:</b> ${aiRisk}`,
      `⚡ <b>Финальная скорость таймера:</b> ×${state.speedMultiplier.toFixed(1)}`,
      `📝 <b>Отвечено:</b> ${answeredCount}/${total}` + (burnedCount ? ` (🔥 сожжено: ${burnedCount})` : ""),
      ``,
      `🛡️ <b>Анти-чит (${violations.length}/${cfg.maxViolations}):</b> ${state.forceFinishedByCheat ? "🔴 ПРИНУДИТЕЛЬНО ЗАВЕРШЁН" : violations.length ? "🟡 ЕСТЬ НАРУШЕНИЯ" : "🟢 ЧИСТО"}`,
      violText,
      ``,
      `📉 <b>Ошибки по параграфам:</b> ${escapeHtml(weakText)}`
    ].join("\n");

    state.lastTelegramHtml = tgMsg;
    state.lastBackupCode = `ФИЗИКА11 | ${state.studentName} (${state.studentClass}) | ${correctCount}/${total} (${pct}%, отм.${grade}) | Нарушений:${violations.length}/${cfg.maxViolations} | Таймер:×${state.speedMultiplier.toFixed(1)} | Время:${formatTime(elapsedSec)} | Ошибки:${weakText}`;

    if (cfg.isDemo) {
      $("tgStatusBox").className = "alert alert-warn";
      $("tgStatusBox").innerHTML = "ℹ️ <strong>Демо-режим:</strong> Telegram не настроен, поэтому сообщение не отправлялось. Настройте бота в панели учителя — и результаты полетят прямо на телефон.";
      $("demoResultActions").classList.remove("hidden");
    } else {
      sendToTelegram(tgMsg);
    }
  }

  async function sendToTelegram(htmlText) {
    const box = $("tgStatusBox");
    box.className = "alert alert-info";
    box.textContent = "⏳ Отправляем результат учителю в Telegram...";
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
        // Use x-www-form-urlencoded (simple CORS request — no OPTIONS preflight!)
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
        box.innerHTML = "✅ <strong>Результат успешно отправлен учителю в Telegram!</strong> Можете закрывать страницу.";
      } else {
        throw new Error("Telegram API error");
      }
    } catch (err) {
      console.error("Telegram send failed:", err);
      box.className = "alert alert-danger";
      box.innerHTML = "⚠️ <strong>Не удалось отправить результат в Telegram</strong> (проверьте интернет или VPN). Нажмите «Повторить отправку» или скопируйте код результата и покажите учителю.";
      $("retryTgWrap").classList.remove("hidden");
    }
  }

  // ==================== Event Bindings ====================
  $("startForm").addEventListener("submit", startExam);
  $("nextBtn").addEventListener("click", submitCurrentAnswer);
  $("retryTgBtn").addEventListener("click", () => sendToTelegram(state.lastTelegramHtml));
  $("copyBackupBtn").addEventListener("click", () => {
    navigator.clipboard.writeText(state.lastBackupCode).then(() => {
      $("copyBackupBtn").textContent = "✅ Скопировано!";
    }).catch(() => {
      prompt("Скопируйте этот код вручную:", state.lastBackupCode);
    });
  });
  $("restartDemoBtn").addEventListener("click", () => window.location.reload());

  // Re-render canvases smoothly on screen resize/orientation change (if exam active)
  let resizeTimer = null;
  window.addEventListener("resize", () => {
    if (state.finished || $("screenExam").classList.contains("hidden")) return;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const q = state.variant[state.currentIndex];
      if (!q) return;
      const wrapW = $("questionCanvasWrap").clientWidth || 720;
      window.CanvasRenderer.renderQuestionCanvas($("questionCanvas"), q, {
        width: wrapW,
        watermark: getWatermark(),
        seed: q.id * 31 + state.currentIndex * 7
      });
    }, 180);
  });

  initIntro();
})();
