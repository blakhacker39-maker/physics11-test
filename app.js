// Student Test Controller — Physics 11 (§ 1–§ 15), Mobile-Hardened, Telegram #group Hashtags
(function () {
  "use strict";

  const CHEAT_ROULETTE_POOL = [
    "🚫 Без бонусных +баллов до конца недели",
    "🎤 Устный разбор 2 формул у доски на следующем уроке",
    "📝 Доп. расчётная задача из учебника на следующем занятии",
    "🧊 Заморозка места в Топ-3 рейтинга класса на эту неделю",
    "🔒 Устная проверка 3 формул по теме после урока",
    "⚡ На следующем тесте — жёсткий режим (лимит нарушений = 1)",
    "📉 Списание всех бонусов честности и темпа (−180 к рейтингу)",
    "📚 Конспект и разбор ошибок по проваленным параграфам к следующему уроку"
  ];

  const DEFAULT_CONFIG = {
    title: "Контрольный тест по физике (§ 1–§ 15)",
    gradeLevel: "11",      // class/course bank ("11", "10", "9", etc.)
    qCount: 30,
    totalMinutes: 20,
    perQSec: 45,           // per-question countdown cap (0 = disabled)
    peekMode: false,       // Hold-to-Read anti-photo curtain (optional)
    tapCheck: true,        // random "👆 Я ЗДЕСЬ! (4с)" attention button
    cheatRoulette: true,   // random educational consequence penalty on cheating
    extraQPerCheat: 2,     // penalty extra questions added to exam per violation
    startTs: 0,            // synchronized lobby start time (Unix seconds; 0 = start immediately)
    endTs: 0,              // shared class deadline (Unix seconds; 0 = individual timer)
    maxViolations: 3,
    penaltySec: 60,        // seconds deducted per violation
    speedStep: 0.5,        // timer speed multiplier boost per violation (1.0 -> 1.5 -> 2.0)
    burnOnCheat: true,     // burn current question (0 pts) & advance on violation
    singleAttempt: true,   // lock device after completion for this sessionId
    paragraphs: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15],
    groups: [],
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
        gradeLevel: parsed.gl !== undefined ? String(parsed.gl) : parsed.gradeLevel,
        qCount: parsed.n !== undefined ? parsed.n : parsed.qCount,
        totalMinutes: parsed.m !== undefined ? parsed.m : parsed.totalMinutes,
        perQSec: parsed.q !== undefined ? Number(parsed.q) : parsed.perQSec,
        peekMode: parsed.pk !== undefined ? Boolean(parsed.pk) : parsed.peekMode,
        tapCheck: parsed.tc !== undefined ? Boolean(parsed.tc) : parsed.tapCheck,
        cheatRoulette: parsed.cr !== undefined ? Boolean(parsed.cr) : parsed.cheatRoulette,
        extraQPerCheat: parsed.eq !== undefined ? Number(parsed.eq) : parsed.extraQPerCheat,
        startTs: parsed.st !== undefined ? Number(parsed.st) : parsed.startTs,
        endTs: parsed.e !== undefined ? Number(parsed.e) : parsed.endTs,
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

  const ANSWER_SALT = "PH11_HASH_2026_V2";

  async function sha256Hex(str) {
    const bytes = new TextEncoder().encode(str);
    if (window.crypto && window.crypto.subtle) {
      const buf = await window.crypto.subtle.digest("SHA-256", bytes);
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    }
    const K = [
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ];
    let H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    const len = bytes.length, bitLen = len * 8, padLen = ((len + 9 + 63) & ~63);
    const msg = new Uint8Array(padLen); msg.set(bytes); msg[len] = 0x80;
    const dv = new DataView(msg.buffer);
    dv.setUint32(padLen - 4, bitLen >>> 0, false);
    dv.setUint32(padLen - 8, Math.floor(bitLen / 0x100000000), false);
    const W = new Uint32Array(64);
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    for (let i = 0; i < padLen; i += 64) {
      for (let j = 0; j < 16; j++) W[j] = dv.getUint32(i + j * 4, false);
      for (let j = 16; j < 64; j++) {
        const s0 = rotr(W[j-15], 7) ^ rotr(W[j-15], 18) ^ (W[j-15] >>> 3);
        const s1 = rotr(W[j-2], 17) ^ rotr(W[j-2], 19) ^ (W[j-2] >>> 10);
        W[j] = (W[j-16] + s0 + W[j-7] + s1) >>> 0;
      }
      let [a,b,c,d,e,f,g,h] = H;
      for (let j = 0; j < 64; j++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[j] + W[j]) >>> 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H = [H[0]+a,H[1]+b,H[2]+c,H[3]+d,H[4]+e,H[5]+f,H[6]+g,H[7]+h].map((v) => v >>> 0);
    }
    return H.map((v) => v.toString(16).padStart(8, "0")).join("");
  }

  function normNumStr(val) {
    const f = Number(String(val).replace(",", ".").replace(/\s+/g, ""));
    if (Number.isNaN(f) || !Number.isFinite(f)) return null;
    if (Math.abs(f - Math.round(f)) < 1e-9) return String(Math.round(f));
    return f.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
  }

  function prepareQuestionInstance(q) {
    const inst = Object.assign({}, q);
    if (q.t === "single" || q.t === "multi") {
      inst.shuffledOptions = shuffle(q.o.map((text) => ({ text })));
    } else if (q.t === "match") {
      inst.leftShuffled = shuffle(q.left.map((text) => ({ text })));
      inst.rightShuffled = shuffle(q.right.map((text) => ({ text })));
    } else if (q.t === "order") {
      inst.initialOrder = shuffle(q.items.map((text, idx) => ({ seedIdx: idx, text })));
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
    qRemainingSec: cfg.perQSec || 0,
    speedMultiplier: 1.0,
    startedAtMs: 0,
    qStartedAtMs: 0,
    timerId: null,
    introSyncId: null,
    lobbyTimerId: null,
    tapDelayTimer: null,
    tapExpireTimer: null,
    tapCountdownTimer: null,
    tapCheckActive: false,
    nextTapAtIndex: 3,
    tapChecksPassed: 0,
    tapChecksFailed: 0,
    extraQuestionsAdded: 0,
    roulettePenalties: [],
    lastTickMs: 0,
    serverOffsetMs: 0,
    clockSpoofed: false,
    lateJoinSec: 0,
    pausedByShield: false,
    finished: false,
    forceFinishedByCheat: false,
    timerTampered: false,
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

  function realNowMs() {
    return Date.now() + state.serverOffsetMs;
  }

  // Verify phone clock against GitHub Pages HTTP Date header so students cannot rewind phone clock!
  async function syncServerClock() {
    try {
      const resp = await fetch(window.location.pathname + "?_t=" + Date.now(), {
        method: "HEAD",
        cache: "no-store"
      });
      const dateHdr = resp.headers.get("Date");
      if (dateHdr) {
        const srvMs = Date.parse(dateHdr);
        if (!Number.isNaN(srvMs)) {
          const diff = srvMs - Date.now();
          // Only correct/flag if device clock is off by more than 75 seconds
          if (Math.abs(diff) > 75000) {
            state.serverOffsetMs = diff;
            if (diff > 75000) state.clockSpoofed = true;
          }
        }
      }
    } catch (_) {}
  }

  const $ = (id) => document.getElementById(id);

  function refreshIntroDeadline() {
    // Live floating-window pre-check on intro screen
    const floatMsg = window.AntiCheatEngine && window.AntiCheatEngine.checkFloatingWindow
      ? window.AntiCheatEngine.checkFloatingWindow()
      : null;
    const fWarn = $("floatWarnBanner");
    if (fWarn) fWarn.classList.toggle("hidden", !floatMsg);

    if (!cfg.endTs && !cfg.startTs) return;
    const nowMs = realNowMs();
    const pill = $("syncDeadlinePill");

    if (cfg.startTs && nowMs < cfg.startTs * 1000) {
      const waitSec = Math.ceil((cfg.startTs * 1000 - nowMs) / 1000);
      const startClock = new Date(cfg.startTs * 1000).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
      if (pill) {
        pill.className = "pill";
        pill.textContent = `⏳ Старт в ${startClock} (через ${formatTime(waitSec)})`;
      }
      if (!$("startBtn").dataset.locked) {
        $("startBtn").textContent = "Войти в зал ожидания";
      }
      return;
    }

    if (!$("startBtn").dataset.locked) {
      $("startBtn").textContent = "Начать тест";
    }

    if (!cfg.endTs) return;
    const leftSec = Math.floor((cfg.endTs * 1000 - nowMs) / 1000);
    const endClock = new Date(cfg.endTs * 1000).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
    if (leftSec <= 0) {
      if (pill) {
        pill.className = "pill danger";
        pill.textContent = `⌛ Время вышло (завершён в ${endClock})`;
      }
      $("lockBanner").innerHTML = `⌛ <strong>Время проведения теста истекло (завершён в ${endClock}).</strong> Вход по этому QR-коду закрыт.`;
      $("lockBanner").classList.remove("hidden");
      $("startBtn").disabled = true;
      $("startBtn").dataset.locked = "1";
      $("startBtn").textContent = "Время теста вышло";
    } else if (pill) {
      pill.className = leftSec <= 300 ? "pill danger" : "pill warn";
      pill.textContent = `⏱ Общий финиш в ${endClock} (осталось ${formatTime(leftSec)})`;
    }
  }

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
      ${(cfg.endTs || cfg.startTs) ? `<span class="pill warn" id="syncDeadlinePill">⏱ Общее окно: ${cfg.totalMinutes} мин</span>` : `<span class="pill">⏱ ${cfg.totalMinutes} мин</span>`}
      ${cfg.perQSec > 0 ? `<span class="pill warn">⏳ ${cfg.perQSec} с / вопрос</span>` : ""}
      ${cfg.extraQPerCheat > 0 ? `<span class="pill danger">➕ +${cfg.extraQPerCheat} вопр. за нарушение</span>` : ""}
      ${cfg.tapCheck ? `<span class="pill">🎯 Проверка внимания</span>` : ""}
    `;

    // Check single-attempt device lock first
    const lockKey = "ph11_done_" + cfg.sessionId;
    let prevDone = localStorage.getItem(lockKey);
    // Lock auto-expires after 3 hours and never carries over to a new lesson (new sessionId / new endTs)
    if (prevDone) {
      try {
        const chk = JSON.parse(prevDone);
        const tooOld = !chk.ts || (Date.now() - chk.ts) > 3 * 3600 * 1000;
        const otherLesson = (chk.end || 0) !== (cfg.endTs || 0);
        if (tooOld || otherLesson) {
          localStorage.removeItem(lockKey);
          prevDone = null;
        }
      } catch (_) {
        localStorage.removeItem(lockKey);
        prevDone = null;
      }
    }
    // Housekeeping: drop all stale locks from previous lessons so old phones never see "already passed"
    try {
      Object.keys(localStorage).forEach((k) => {
        if (k.indexOf("ph11_done_") === 0 && k !== lockKey) localStorage.removeItem(k);
      });
    } catch (_) {}
    if (cfg.singleAttempt && !cfg.isDemo && prevDone) {
      try {
        const info = JSON.parse(prevDone);
        $("lockBanner").innerHTML = `🔒 <strong>Повторная попытка заблокирована.</strong> Тест уже пройден с этого устройства (${escapeHtml(info.name)}, гр. ${escapeHtml(info.grp)} — ошибок: ${escapeHtml(info.errors)}, ${escapeHtml(info.time)}).`;
        $("lockBanner").classList.remove("hidden");
        $("startBtn").disabled = true;
        $("startBtn").dataset.locked = "1";
        $("startBtn").textContent = "Попытка уже использована";
      } catch (_) {}
    }

    if (cfg.endTs || cfg.startTs) {
      syncServerClock().then(() => refreshIntroDeadline());
    }
    refreshIntroDeadline();
    state.introSyncId = setInterval(refreshIntroDeadline, 1000);
  }

  function getWatermark() {
    const now = new Date().toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    return `Гр.${state.studentGroup} • ${state.studentLastName} ${state.studentFirstName} • ${now}`;
  }

  // ==================== Start Exam (with Floating-Window Block & Synchronized Lobby) ====================
  function startExam(e) {
    e.preventDefault();
    const errEl = $("startError");
    errEl.classList.add("hidden");

    // Block starting inside an Android Floating Window / Split-Screen!
    const floatMsg = window.AntiCheatEngine && window.AntiCheatEngine.checkFloatingWindow
      ? window.AntiCheatEngine.checkFloatingWindow()
      : null;
    if (floatMsg) {
      errEl.textContent = "🚫 Закройте плавающее окно и разверните браузер на весь экран, чтобы начать тест!";
      errEl.classList.remove("hidden");
      return;
    }

    const grp = (cfg.groups && cfg.groups.length > 0
      ? $("studentGroupSelect").value
      : $("studentGroup").value
    ).trim().replace(/\s+/g, " ");
    const last = $("studentLastName").value.trim().replace(/\s+/g, " ");
    const first = $("studentFirstName").value.trim().replace(/\s+/g, " ");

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

    if (state.introSyncId) {
      clearInterval(state.introSyncId);
      state.introSyncId = null;
    }

    // If synchronized start time is in the future, enter Waiting Lobby until everyone starts together!
    if (cfg.startTs && realNowMs() < cfg.startTs * 1000) {
      $("screenStart").classList.add("hidden");
      $("screenLobby").classList.remove("hidden");
      $("lobbyStudentInfo").textContent = `Группа ${state.studentGroup} • ${state.studentFullName}`;
      const updateLobby = () => {
        const waitSec = Math.ceil((cfg.startTs * 1000 - realNowMs()) / 1000);
        if (waitSec <= 0) {
          clearInterval(state.lobbyTimerId);
          state.lobbyTimerId = null;
          $("screenLobby").classList.add("hidden");
          launchExamNow();
        } else {
          $("lobbyCountdown").textContent = formatTime(waitSec);
        }
      };
      updateLobby();
      state.lobbyTimerId = setInterval(updateLobby, 250);
      return;
    }

    launchExamNow();
  }

  function launchExamNow() {
    let startSec = cfg.totalMinutes * 60;
    state.lateJoinSec = 0;
    if (cfg.endTs) {
      const windowLeft = Math.floor((cfg.endTs * 1000 - realNowMs()) / 1000);
      if (windowLeft <= 5) {
        $("screenStart").classList.remove("hidden");
        $("startError").textContent = "Время проведения теста уже вышло!";
        $("startError").classList.remove("hidden");
        refreshIntroDeadline();
        return;
      }
      if (windowLeft < startSec) {
        state.lateJoinSec = startSec - windowLeft;
        startSec = windowLeft;
      }
    }

    state.variant = buildStudentVariant(bank.questions, cfg.paragraphs, cfg.qCount);
    state.currentIndex = 0;
    state.answers = [];
    state.remainingSec = startSec;
    state.qRemainingSec = cfg.perQSec || 0;
    state.speedMultiplier = 1.0;
    state.startedAtMs = realNowMs();
    state.lastTickMs = Date.now();
    state.finished = false;
    state.forceFinishedByCheat = false;
    state.pausedByShield = false;
    state.extraQuestionsAdded = 0;
    state.roulettePenalties = [];
    state.tapChecksPassed = 0;
    state.tapChecksFailed = 0;
    state.nextTapAtIndex = 2 + cryptoRandInt(3); // first tap check around Q3..Q5

    $("screenStart").classList.add("hidden");
    $("screenLobby").classList.add("hidden");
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

    // Hard sync ceiling: never allow remainingSec to exceed the shared class end time
    if (cfg.endTs) {
      const hardLeft = (cfg.endTs * 1000 - realNowMs()) / 1000;
      if (hardLeft < state.remainingSec) state.remainingSec = hardLeft;
    }

    // Optional per-question countdown cap (also accelerates on violations!)
    if (cfg.perQSec > 0 && !state.pausedByShield) {
      state.qRemainingSec -= dt * state.speedMultiplier;
      const qEl = $("qPerTimer");
      if (qEl) {
        const qs = Math.max(0, Math.ceil(state.qRemainingSec));
        qEl.textContent = `⏳ ${qs}с`;
        qEl.classList.toggle("danger", qs <= 10);
      }
      if (state.qRemainingSec <= 0) {
        const q = state.variant[state.currentIndex];
        if (q) {
          state.answers.push({
            q,
            isCorrect: false,
            score: 0,
            timeSpentSec: cfg.perQSec,
            burned: false,
            timedOut: true
          });
          state.currentIndex++;
          renderCurrentQuestion();
        }
      }
    }

    updateHud();

    if (state.remainingSec <= 0) {
      state.remainingSec = 0;
      finishExam(cfg.endTs ? "Общее время урока вышло!" : "Время вышло!");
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

  // ==================== Penalty Extra Questions & Random Tap-Check ====================
  function appendPenaltyQuestions(count) {
    if (!count || count <= 0) return 0;
    const usedIds = new Set(state.variant.map((q) => q.id));
    const allowed = new Set(cfg.paragraphs.map(Number));
    const unused = shuffle(bank.questions.filter((q) => allowed.has(q.p) && !usedIds.has(q.id)));
    let added = 0;
    for (let i = 0; i < Math.min(count, unused.length); i++) {
      state.variant.push(prepareQuestionInstance(unused[i]));
      added++;
    }
    state.extraQuestionsAdded += added;
    return added;
  }

  function clearTapCheckTimers() {
    if (state.tapDelayTimer) { clearTimeout(state.tapDelayTimer); state.tapDelayTimer = null; }
    if (state.tapExpireTimer) { clearTimeout(state.tapExpireTimer); state.tapExpireTimer = null; }
    if (state.tapCountdownTimer) { clearInterval(state.tapCountdownTimer); state.tapCountdownTimer = null; }
    state.tapCheckActive = false;
    const ov = $("tapCheckOverlay");
    if (ov) ov.classList.add("hidden");
  }

  function scheduleTapCheckIfNeeded() {
    clearTapCheckTimers();
    if (!cfg.tapCheck || state.finished) return;
    if (state.currentIndex !== state.nextTapAtIndex) return;

    // Schedule next check 4–6 questions later
    state.nextTapAtIndex = state.currentIndex + 4 + cryptoRandInt(3);
    const delayMs = 3500 + cryptoRandInt(4500);
    state.tapDelayTimer = setTimeout(() => {
      if (state.finished || state.pausedByShield) return;
      triggerTapCheckNow();
    }, delayMs);
  }

  function triggerTapCheckNow() {
    const ov = $("tapCheckOverlay");
    const btn = $("tapCheckBtn");
    if (!ov || !btn) return;
    state.tapCheckActive = true;

    // Place button at a random safe position inside viewport so macros/auto-clickers can't predict it
    const leftPct = 10 + cryptoRandInt(44);
    const topPct = 20 + cryptoRandInt(52);
    btn.style.left = leftPct + "%";
    btn.style.top = topPct + "%";

    let secLeft = 4;
    btn.textContent = `👆 Я ЗДЕСЬ! (${secLeft}с)`;
    ov.classList.remove("hidden");

    state.tapCountdownTimer = setInterval(() => {
      secLeft--;
      if (secLeft > 0) btn.textContent = `👆 Я ЗДЕСЬ! (${secLeft}с)`;
    }, 1000);

    state.tapExpireTimer = setTimeout(() => {
      if (!state.tapCheckActive || state.finished) return;
      clearTapCheckTimers();
      state.tapChecksFailed++;
      if (state.antiCheat) {
        state.antiCheat.triggerExternalViolation("tap_check_missed", "Не нажал кнопку внимания за 4с (отвлёкся / фото экрана)");
      }
    }, 4200);
  }

  $("tapCheckBtn").addEventListener("click", () => {
    if (!state.tapCheckActive) return;
    state.tapChecksPassed++;
    clearTapCheckTimers();
  });

  function spinCheatRoulette() {
    if (!cfg.cheatRoulette) return "";
    const remaining = CHEAT_ROULETTE_POOL.filter((p) => !state.roulettePenalties.includes(p));
    const pool = remaining.length ? remaining : CHEAT_ROULETTE_POOL;
    const picked = pool[cryptoRandInt(pool.length)];
    if (!state.roulettePenalties.includes(picked)) state.roulettePenalties.push(picked);
    return picked;
  }

  // ==================== Violation Handler ====================
  function handleViolation(entry, isFatal) {
    if (state.finished) return;
    clearTapCheckTimers();

    state.remainingSec = Math.max(0, state.remainingSec - cfg.penaltySec);
    state.speedMultiplier = Math.min(3.0, Number((state.speedMultiplier + cfg.speedStep).toFixed(2)));
    const addedQ = !isFatal ? appendPenaltyQuestions(cfg.extraQPerCheat) : 0;
    const rouletteHit = spinCheatRoulette();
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
      burnNote = " • Вопрос аннулирован (0 б.)";
    }

    if (isFatal) {
      $("shieldOverlay").classList.add("hidden");
      return;
    }

    const extraNote = addedQ > 0 ? ` • <strong>+${addedQ} доп. вопр.</strong>` : "";
    const rouletteHtml = rouletteHit ? `<div style="margin-top:8px;padding:7px 10px;border-radius:8px;background:rgba(245,158,11,0.16);border:1px solid rgba(245,158,11,0.45);color:#fde68a;">🎰 <strong>Штраф-последствие:</strong> ${escapeHtml(rouletteHit)}</div>` : "";
    state.pausedByShield = true;
    $("shieldTitle").textContent = `Нарушение ${entry.num} из ${cfg.maxViolations}!`;
    $("shieldReason").textContent = entry.label;
    $("shieldStats").innerHTML =
      `Штраф: <strong>−${cfg.penaltySec} сек</strong> • Таймер: <strong>×${state.speedMultiplier.toFixed(1)}</strong>${extraNote}${burnNote}${rouletteHtml}<br>` +
      `<span style="font-size:12.5px;opacity:0.85;">При ${cfg.maxViolations} нарушениях тест автоматически завершится.</span>`;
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
    state.qRemainingSec = cfg.perQSec || 0;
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

    const qPerEl = $("qPerTimer");
    if (qPerEl) {
      if (cfg.perQSec > 0) {
        qPerEl.classList.remove("hidden", "danger");
        qPerEl.textContent = `⏳ ${cfg.perQSec}с`;
      } else {
        qPerEl.classList.add("hidden");
      }
    }

    // Reset Anti-Photo Hold-to-Read Curtain for this question
    const curtain = $("peekCurtain");
    if (curtain) {
      curtain.classList.remove("peeking");
      curtain.classList.toggle("hidden", !cfg.peekMode);
    }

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
    scheduleTapCheckIfNeeded();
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
          width: optW, fontSize: 14, fontWeight: "600", padX: 5, padY: 5, seed: q.id * 29 + item.seedIdx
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

  // ==================== Evaluate Answer (Salted SHA-256 — Zero Plaintext Keys) ====================
  async function submitCurrentAnswer() {
    if (state.finished) return;
    $("nextBtn").disabled = true;

    // Anti-tamper wall-clock check: catches anyone who froze setInterval in Console!
    const wallElapsedSec = (realNowMs() - state.startedAtMs) / 1000;
    const allowedSec = cfg.endTs
      ? Math.max(0, (cfg.endTs * 1000 - state.startedAtMs) / 1000)
      : cfg.totalMinutes * 60;
    if (wallElapsedSec > allowedSec + 5) {
      state.timerTampered = true;
      finishExam("Превышено реальное время теста!");
      return;
    }

    const q = state.variant[state.currentIndex];
    const spent = Math.round(((Date.now() - state.qStartedAtMs) / 1000) * 10) / 10;
    let isCorrect = false;

    if (q.t === "single") {
      const chosen = q.shuffledOptions[state.uiSingle];
      if (chosen) {
        const h = await sha256Hex(`${ANSWER_SALT}::${q.id}::single::${chosen.text}`);
        isCorrect = (h === q.h);
      }
    } else if (q.t === "multi") {
      const pickedTexts = Array.from(state.uiMulti)
        .map((i) => q.shuffledOptions[i] && q.shuffledOptions[i].text)
        .filter(Boolean)
        .sort();
      const h = await sha256Hex(`${ANSWER_SALT}::${q.id}::multi::${pickedTexts.join("||")}`);
      isCorrect = (h === q.h);
    } else if (q.t === "match") {
      const pairs = [];
      for (let l = 0; l < q.leftShuffled.length; l++) {
        const r = state.uiMatchPairs[l];
        if (r !== undefined) {
          pairs.push(`${q.leftShuffled[l].text}==>${q.rightShuffled[r].text}`);
        }
      }
      pairs.sort();
      const h = await sha256Hex(`${ANSWER_SALT}::${q.id}::match::${pairs.join("||")}`);
      isCorrect = (h === q.h);
    } else if (q.t === "number") {
      const norm = normNumStr(state.uiNumberVal);
      if (norm !== null) {
        const h = await sha256Hex(`${ANSWER_SALT}::${q.id}::number::${norm}`);
        isCorrect = (h === q.h);
      }
    } else if (q.t === "order") {
      const seq = state.uiOrderList.map((it) => it.text).join("||");
      const h = await sha256Hex(`${ANSWER_SALT}::${q.id}::order::${seq}`);
      isCorrect = (h === q.h);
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

  // ==================== 1000-Point Rating System (82% Accuracy & Formula Mastery, 10% Honesty, 8% Pace) ====================
  function isFormulaTask(q) {
    return q.t === "number" || q.t === "match" || q.t === "multi" || Boolean(q.diag);
  }

  function calcRating(answers, variant, correctCount, total, pct, violationsCount, elapsedSec, maxSec, forceCheat) {
    // Weighted mastery: formula/problem/graph/match/multi tasks carry 1.35x weight vs 1.0x basic theory!
    let weightedEarned = 0;
    let weightedMax = 0;
    let formulaCorrect = 0;
    let formulaTotal = 0;

    const ansById = new Map();
    answers.forEach((a) => ansById.set(a.q.id, a));

    variant.forEach((q) => {
      const fTask = isFormulaTask(q);
      const w = fTask ? 1.35 : 1.0;
      weightedMax += w;
      if (fTask) formulaTotal++;
      const a = ansById.get(q.id);
      if (a && a.isCorrect) {
        weightedEarned += w;
        if (fTask) formulaCorrect++;
      }
    });

    const formulaPct = formulaTotal > 0 ? Math.round((formulaCorrect / formulaTotal) * 100) : pct;
    const masteryRatio = weightedMax > 0 ? (weightedEarned / weightedMax) : 0;
    const accPts = Math.round(masteryRatio * 820); // 82% of rating = accuracy & formula mastery!
    const honestyPts = forceCheat ? 0 : (violationsCount === 0 ? 100 : 0); // 10% honesty bonus
    let pacePts = 0; // 8% pace bonus (only when accuracy >= 55% and no cheating)
    if (pct >= 55 && violationsCount === 0 && !forceCheat) {
      const budgetSec = cfg.totalMinutes * 60;
      const ratio = Math.max(0, Math.min(1, 1 - elapsedSec / Math.max(60, budgetSec)));
      pacePts = Math.round(30 + ratio * 50);
      if (maxSec >= 55) pacePts = Math.max(0, pacePts - 25);
    }

    let points = Math.max(0, Math.min(1000, accPts + honestyPts + pacePts - (violationsCount > 1 ? (violationsCount - 1) * 70 : 0)));
    if (forceCheat) points = Math.round(points * 0.5);

    let league = "📘 Базовый";
    if (forceCheat) league = "🚫 Дисквалификация";
    else if (points >= 900) league = "🏆 Элита";
    else if (points >= 760) league = "🥇 Золото";
    else if (points >= 620) league = "🥈 Серебро";
    else if (points >= 460) league = "🥉 Бронза";

    return { points, league, accPts, honestyPts, pacePts, formulaPct };
  }

  // ==================== Finish & Telegram Delivery ====================
  function finishExam(reasonText) {
    if (state.finished) return;
    state.finished = true;

    clearTapCheckTimers();
    if (state.timerId) clearInterval(state.timerId);
    if (state.lobbyTimerId) clearInterval(state.lobbyTimerId);
    const violations = state.antiCheat ? state.antiCheat.getViolations() : [];
    if (state.antiCheat) state.antiCheat.stop();
    $("shieldOverlay").classList.add("hidden");

    const total = state.variant.length;
    const correctCount = state.answers.filter((a) => a.isCorrect).length;
    const errorCount = total - correctCount;
    const burnedCount = state.answers.filter((a) => a.burned).length;
    const pct = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    const grade = calcBelarusGrade(pct);
    const elapsedSec = Math.max(0, Math.round((realNowMs() - state.startedAtMs) / 1000));

    const times = state.answers.filter((a) => !a.burned).map((a) => a.timeSpentSec);
    const avgSec = times.length ? (times.reduce((s, x) => s + x, 0) / times.length).toFixed(1) : "0";
    const maxSec = times.length ? Math.max(...times).toFixed(1) : "0";
    const slowCorrectCount = state.answers.filter((a) => !a.burned && a.isCorrect && a.timeSpentSec >= 55).length;

    const rating = calcRating(state.answers, state.variant, correctCount, total, pct, violations.length, elapsedSec, Number(maxSec), state.forceFinishedByCheat);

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
        time: new Date().toLocaleString("ru-RU"),
        ts: Date.now(),
        end: cfg.endTs || 0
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
    $("resFormulaPct").textContent = `${rating.formulaPct}%`;
    $("resRatingLeague").textContent = rating.league;
    $("resRatingPoints").textContent = `${rating.points} / 1000`;
    $("resRatingBreakdown").textContent = `Формулы и точность ${rating.accPts}/820 • Честность ${rating.honestyPts}/100 • Темп ${rating.pacePts}/80`;

    const penBox = $("resPenaltyBox");
    if (penBox) {
      if (state.roulettePenalties.length > 0) {
        penBox.classList.remove("hidden");
        penBox.innerHTML = `<strong>🎰 Выпавшие учебные штрафы за нарушения:</strong><ul style="margin:6px 0 0;padding-left:18px;">` +
          state.roulettePenalties.map((p) => `<li>${escapeHtml(p)}</li>`).join("") + `</ul>`;
      } else {
        penBox.classList.add("hidden");
      }
    }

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
    const penSummary = state.roulettePenalties.length ? state.roulettePenalties.join("; ") : "—";
    const totalPenaltySec = violations.length * (cfg.penaltySec || 0);
    const dataLine = `DATA|${state.studentGroup}|${state.studentLastName}|${state.studentFirstName}|${errorCount}|${correctCount}|${total}|${grade}|${violations.length}|${formatTime(elapsedSec)}|${rating.points}|${rating.league}|${rating.formulaPct}|${penSummary.replace(/\|/g, "/")}`;

    const penaltyBreakdown = violations.length > 0
      ? [
          `📌 <b>Применённые штрафы:</b> −${totalPenaltySec} сек` +
          ` • таймер ×${state.speedMultiplier.toFixed(1)}` +
          (state.extraQuestionsAdded ? ` • +${state.extraQuestionsAdded} доп. вопр.` : "") +
          (burnedCount ? ` • 🔥 сожжено вопр.: ${burnedCount}` : ""),
          state.roulettePenalties.length
            ? `🎰 <b>Учебные штрафы (рулетка):</b>\n` + state.roulettePenalties.map((p) => `  • ${escapeHtml(p)}`).join("\n")
            : ""
        ].filter(Boolean).join("\n")
      : "";

    const tgMsg = [
      `${grpTag}`,
      `👤 <b>${escapeHtml(state.studentLastName)} ${escapeHtml(state.studentFirstName)}</b>`,
      `🏫 <b>Группа / Класс:</b> ${escapeHtml(state.studentGroup)}`,
      `❌ <b>Ошибок:</b> <b>${errorCount}</b> из ${total}` + (state.extraQuestionsAdded ? ` (включая +${state.extraQuestionsAdded} штрафных вопр.)` : ""),
      `✅ <b>Точность:</b> ${correctCount}/${total} (${pct}%) • <b>Формулы/задачи:</b> ${rating.formulaPct}%`,
      `🏆 <b>Рейтинг:</b> <b>${rating.points}/1000</b> (${rating.league}) • <i>Рек. отметка для учителя: ${grade}</i>`,
      `⏱ <b>Время:</b> ${formatTime(elapsedSec)} (ср. ${avgSec} с, макс. ${maxSec} с)` + (state.lateJoinSec >= 60 ? ` • Опоздание входа: +${Math.round(state.lateJoinSec / 60)} мин` : ""),
      `🛡️ <b>Анти-чит (${violations.length}/${cfg.maxViolations}):</b> ${state.forceFinishedByCheat ? "🔴 ПРЕРВАН" : violations.length ? "🟡 НАРУШЕНИЯ" : "🟢 ЧИСТО"} • Риск ИИ: ${aiRisk}`,
      penaltyBreakdown,
      (cfg.tapCheck && (state.tapChecksPassed || state.tapChecksFailed)) ? `🎯 Проверки внимания: пройдено ${state.tapChecksPassed}, провалено ${state.tapChecksFailed}` : "",
      state.clockSpoofed ? `🚨 <b>ВНИМАНИЕ: на телефоне скручены часы (синхронизировано по серверу)!</b>` : "",
      state.timerTampered ? `🚨 <b>ВНИМАНИЕ: обнаружена попытка заморозить таймер через консоль!</b>` : "",
      violations.length ? `📋 <b>Лог нарушений:</b>\n${violText}` : "",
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

  // Anti-flood: one result per finished exam, retries only after a failure and with a cooldown
  let tgSentOk = false;
  let tgSending = false;
  let tgLastTryAt = 0;

  async function sendToTelegram(htmlText) {
    if (tgSentOk || tgSending) return;
    if (Date.now() - tgLastTryAt < 4000) return;
    tgSending = true;
    tgLastTryAt = Date.now();
    try {
      await sendToTelegramInner(htmlText);
    } finally {
      tgSending = false;
    }
  }

  async function sendToTelegramInner(htmlText) {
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
        tgSentOk = true;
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

  // Anti-Photo Hold-to-Read Curtain listeners (question visible ONLY while holding finger/mouse!)
  (function bindPeekCurtain() {
    const curtain = $("peekCurtain");
    if (!curtain) return;
    const showQ = (e) => {
      if (!cfg.peekMode) return;
      if (e.touches && e.touches.length >= 2) {
        curtain.classList.remove("peeking");
        return;
      }
      curtain.classList.add("peeking");
    };
    const hideQ = () => {
      curtain.classList.remove("peeking");
    };
    curtain.addEventListener("pointerdown", showQ);
    curtain.addEventListener("pointerup", hideQ);
    curtain.addEventListener("pointercancel", hideQ);
    curtain.addEventListener("pointerleave", hideQ);
    curtain.addEventListener("touchstart", showQ, { passive: true });
    curtain.addEventListener("touchend", hideQ);
    curtain.addEventListener("touchcancel", hideQ);
    window.addEventListener("blur", hideQ);
    document.addEventListener("visibilitychange", hideQ);
  })();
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
