// Teacher Configurator & Telegram Helper (Protected by Salted SHA-256 Login)
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const AUTH_HASH = "c8843d68214baa4c56a3dc34410a900a282fb1cf4b965bdab37d0778f60addc8";
  const AUTH_SALT = "PH11_AUTH_V1";
  const AUTH_SESSION_KEY = "ph11_teacher_auth_ok";
  const AUTH_LOCK_KEY = "ph11_auth_lock_v1";
  const STORAGE_KEY = "ph11_teacher_prefs_v1";

  function checkBruteLock() {
    try {
      const info = JSON.parse(localStorage.getItem(AUTH_LOCK_KEY) || "{}");
      if (info.until && Date.now() < info.until) {
        return Math.ceil((info.until - Date.now()) / 1000);
      }
    } catch (_) {}
    return 0;
  }

  function recordFailedAuth() {
    try {
      const info = JSON.parse(localStorage.getItem(AUTH_LOCK_KEY) || "{}");
      const fails = (info.fails || 0) + 1;
      const until = fails >= 5 ? Date.now() + 5 * 60 * 1000 : 0;
      localStorage.setItem(AUTH_LOCK_KEY, JSON.stringify({ fails: fails >= 5 ? 0 : fails, until }));
      return until > 0;
    } catch (_) { return false; }
  }

  function clearFailedAuth() {
    try { localStorage.removeItem(AUTH_LOCK_KEY); } catch (_) {}
  }

  // Telegram OTP runtime state (strictly inside private closure — inaccessible from DevTools console!)
  const otpState = {
    hash: "",
    serverChallenge: "",
    expiresAt: 0,
    attemptsLeft: 0,
    cooldownUntil: 0
  };
  let isAuthenticated = false;

  function getStoredTgCreds() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      const token = (saved.tgToken || "").trim();
      const chatId = (saved.tgChatId || "").trim();
      const workerUrl = (saved.workerUrl || "").trim();
      if (workerUrl) return { workerUrl, token: "", chatId: "" };
      if (token && chatId && !chatId.startsWith("@")) return { workerUrl: "", token, chatId };
    } catch (_) {}
    return null;
  }

  // Support personal admin bookmark link (#adm=...) to bind OTP on a new device, wiping URL immediately!
  function consumeAdminBookmarkFromUrl() {
    const m = (window.location.hash || "").match(/adm=([^&]+)/);
    if (!m) return;
    try {
      const b64 = m[1].replace(/-/g, "+").replace(/_/g, "/");
      const pad = b64.length % 4 === 0 ? "" : "=".repeat(4 - (b64.length % 4));
      const bin = atob(b64 + pad);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const adm = JSON.parse(new TextDecoder("utf-8").decode(bytes));
      const prev = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      if (adm.tk) prev.tgToken = adm.tk;
      if (adm.ci) prev.tgChatId = adm.ci;
      if (adm.w) prev.workerUrl = adm.w;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prev));
    } catch (_) {}
    try {
      window.history.replaceState(null, "", window.location.pathname || "./desk-9x4k7m2q.html");
    } catch (_) {}
  }

  function randomString(len, alphabet) {
    const arr = new Uint32Array(len);
    window.crypto.getRandomValues(arr);
    let out = "";
    for (let i = 0; i < len; i++) out += alphabet[arr[i] % alphabet.length];
    return out;
  }

  function refreshAuthGateMode() {
    const creds = getStoredTgCreds();
    if (creds) {
      $("otpBox").classList.remove("hidden");
      $("authSubtitle").textContent = "Для защиты от перехвата каждый вход выполняется по новому одноразовому логину и паролю, отправленному в ваш Telegram.";
      $("authLoginLabel").textContent = "Одноразовый логин из Telegram";
      $("authPassLabel").textContent = "Одноразовый пароль из Telegram";
      $("authLogin").placeholder = "Придёт в Telegram";
      $("authPass").placeholder = "Придёт в Telegram";
    } else {
      $("otpBox").classList.add("hidden");
      $("authSubtitle").textContent = "Первичная настройка: введите стартовые логин и пароль, чтобы привязать Telegram. После привязки вход станет одноразовым через вашего бота.";
      $("authLoginLabel").textContent = "Стартовый логин";
      $("authPassLabel").textContent = "Стартовый пароль";
      $("authLogin").placeholder = "Введите логин";
      $("authPass").placeholder = "Введите пароль";
    }
  }

  // Pure-JS SHA-256 fallback (works even on non-HTTPS/file://) + WebCrypto when available
  async function sha256Hex(str) {
    const bytes = new TextEncoder().encode(str);
    if (window.crypto && window.crypto.subtle) {
      const buf = await window.crypto.subtle.digest("SHA-256", bytes);
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    }
    // Compact SHA-256 fallback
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
    const len = bytes.length;
    const bitLen = len * 8;
    const padLen = ((len + 9 + 63) & ~63);
    const msg = new Uint8Array(padLen);
    msg.set(bytes);
    msg[len] = 0x80;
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

  let dashboardInitialized = false;

  function unlockDashboard() {
    $("authGate").classList.add("hidden");
    $("teacherApp").classList.remove("hidden");
    if (!dashboardInitialized) {
      dashboardInitialized = true;
      initParagraphCheckboxes();
      loadSavedPrefs();
      generateStudentLink(true);
    }
    updateAdminBookmarkUI();
  }

  // Generate & send fresh random one-time login + password straight to teacher's Telegram
  $("sendOtpBtn").addEventListener("click", async () => {
    const creds = getStoredTgCreds();
    const status = $("otpStatus");
    if (!creds) {
      refreshAuthGateMode();
      return;
    }
    const now = Date.now();
    if (now < otpState.cooldownUntil) {
      const wait = Math.ceil((otpState.cooldownUntil - now) / 1000);
      status.textContent = `⏳ Подождите ${wait} сек перед повторным запросом.`;
      status.style.color = "#fde68a";
      return;
    }

    const letters = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
    const digits = "23456789";
    const allChars = letters + digits + "!@#$%";

    status.textContent = "⏳ Отправляем одноразовый логин и пароль в Telegram...";
    status.style.color = "#93c5fd";
    otpState.cooldownUntil = now + 15 * 1000;
    otpState.attemptsLeft = 3;

    try {
      if (creds.workerUrl) {
        // ZERO-TRUST SERVER OTP: password is generated ON Cloudflare Worker & sent straight to Telegram!
        // Browser NEVER sees the generated login or password in Network tab or RAM!
        const base = creds.workerUrl.replace(/\/+$/, "");
        const r = await fetch(`${base}/otp/request`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({})
        });
        const d = await r.json();
        if (!r.ok || !d.ok || !d.challenge) throw new Error(d.error || "Ошибка сервера OTP");
        otpState.serverChallenge = d.challenge;
        otpState.hash = "";
        otpState.expiresAt = now + 3 * 60 * 1000;
      } else {
        const randLogin = randomString(3, letters) + "-" + randomString(4, letters + digits);
        const randPass = randomString(10, allChars);
        otpState.serverChallenge = "";
        otpState.hash = await sha256Hex(`OTP::${randLogin.toLowerCase()}::${randPass}`);
        otpState.expiresAt = now + 3 * 60 * 1000;

        const timeStr = new Date().toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
        const otpHtml = [
          `🔐 <b>Одноразовый вход в панель преподавателя</b>`,
          `🕒 Время запроса: ${timeStr}`,
          ``,
          `👤 <b>Логин:</b> <code>${randLogin}</code>`,
          `🔑 <b>Пароль:</b> <code>${randPass}</code>`,
          ``,
          `⏳ Действует <b>3 минуты</b> (нажмите на логин или пароль, чтобы скопировать).`,
          `<i>Если вход запрашивали не вы — просто проигнорируйте это сообщение.</i>`
        ].join("\n");

        const form = new URLSearchParams();
        form.append("chat_id", creds.chatId);
        form.append("text", otpHtml);
        form.append("parse_mode", "HTML");
        const r = await fetch(`https://api.telegram.org/bot${creds.token}/sendMessage`, {
          method: "POST",
          body: form
        });
        const d = await r.json();
        if (!r.ok || !d || !d.ok) throw new Error("Telegram не принял запрос");
      }

      status.textContent = "✅ Новые логин и пароль отправлены вам в Telegram! Действуют 3 минуты.";
      status.style.color = "#6ee7b7";
      $("authLogin").value = "";
      $("authPass").value = "";
      $("authLogin").focus();
    } catch (err) {
      otpState.hash = "";
      otpState.serverChallenge = "";
      otpState.cooldownUntil = 0;
      status.textContent = "❌ Не удалось отправить код в Telegram (" + err.message + ").";
      status.style.color = "#fca5a5";
    }
  });

  $("authForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const login = $("authLogin").value.trim().toLowerCase();
    const pass = $("authPass").value;
    const creds = getStoredTgCreds();
    const errEl = $("authError");

    const lockLeft = checkBruteLock();
    if (lockLeft > 0) {
      errEl.textContent = `🔒 Слишком много неверных попыток. Повторите через ${lockLeft} сек.`;
      errEl.classList.remove("hidden");
      return;
    }

    if (creds) {
      const hasChallenge = Boolean(otpState.serverChallenge || otpState.hash);
      if (!hasChallenge || Date.now() > otpState.expiresAt) {
        errEl.textContent = "Сначала нажмите зелёную кнопку выше, чтобы получить свежий одноразовый логин и пароль в Telegram.";
        errEl.classList.remove("hidden");
        return;
      }
      if (otpState.attemptsLeft <= 0) {
        otpState.hash = "";
        otpState.serverChallenge = "";
        errEl.textContent = "Превышено число попыток. Запросите новый одноразовый код в Telegram.";
        errEl.classList.remove("hidden");
        return;
      }

      let verified = false;
      if (creds.workerUrl && otpState.serverChallenge) {
        try {
          const base = creds.workerUrl.replace(/\/+$/, "");
          const r = await fetch(`${base}/otp/verify`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ login, pass, challenge: otpState.serverChallenge })
          });
          const d = await r.json();
          verified = Boolean(r.ok && d && d.ok);
        } catch (_) { verified = false; }
      } else {
        const otpDigest = await sha256Hex(`OTP::${login}::${pass}`);
        verified = (otpDigest === otpState.hash);
      }

      if (verified) {
        otpState.hash = "";
        otpState.serverChallenge = "";
        otpState.expiresAt = 0;
        clearFailedAuth();
        errEl.classList.add("hidden");
        isAuthenticated = true;
        unlockDashboard();
      } else {
        otpState.attemptsLeft--;
        recordFailedAuth();
        errEl.textContent = `Неверный одноразовый логин или пароль (осталось попыток: ${otpState.attemptsLeft}).`;
        errEl.classList.remove("hidden");
        $("authPass").value = "";
        $("authPass").focus();
      }
      return;
    }

    // Initial first-time setup (before Telegram is linked on this device)
    const digest = await sha256Hex(`${AUTH_SALT}::${login}::${pass}`);
    if (digest === AUTH_HASH) {
      clearFailedAuth();
      errEl.classList.add("hidden");
      isAuthenticated = true;
      unlockDashboard();
    } else {
      const locked = recordFailedAuth();
      errEl.textContent = locked
        ? "🔒 Слишком много неверных попыток. Вход заблокирован на 5 минут."
        : "Неверный логин или пароль.";
      errEl.classList.remove("hidden");
      $("authPass").value = "";
      $("authPass").focus();
    }
  });

  $("logoutBtn").addEventListener("click", () => {
    isAuthenticated = false;
    otpState.hash = "";
    otpState.serverChallenge = "";
    $("teacherApp").classList.add("hidden");
    $("authGate").classList.remove("hidden");
    $("authLogin").value = "";
    $("authPass").value = "";
    $("otpStatus").textContent = "";
    refreshAuthGateMode();
  });

  const bank = window.PhysicsBank.getAll();

  let currentSessionId = "s" + Date.now().toString(36);
  let classStartTs = 0; // Unix seconds when waiting lobby opens the test
  let classEndTs = 0;   // Unix seconds when shared class window ends
  let syncTickId = null;

  function formatCountdown(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  }

  function updateSyncStatusDisplays() {
    const statusBox = $("syncWindowStatus");
    const modalCd = $("qrModalCountdown");
    const syncOn = $("cfgSyncWindow") && $("cfgSyncWindow").checked;

    if (!syncOn || !classEndTs) {
      if (statusBox) statusBox.classList.add("hidden");
      if (modalCd) modalCd.classList.add("hidden");
      return;
    }

    const nowSec = Math.floor(Date.now() / 1000);
    const waitSec = classStartTs ? classStartTs - nowSec : 0;
    const leftSec = classEndTs - nowSec;
    const startClock = classStartTs ? new Date(classStartTs * 1000).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "";
    const endClock = new Date(classEndTs * 1000).toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", second: "2-digit" });

    if (statusBox) {
      statusBox.classList.remove("hidden");
      if (waitSec > 0) {
        statusBox.className = "alert alert-warn";
        statusBox.innerHTML = `⏳ <strong>Зал ожидания (сбор класса):</strong> все сканируют QR сейчас, тест откроется ОДНОВРЕМЕННО в <strong>${startClock}</strong> (через <strong>${formatCountdown(waitSec)}</strong>) и продлится до ${endClock}.`;
      } else if (leftSec > 0) {
        statusBox.className = "alert alert-info";
        statusBox.innerHTML = `⏱ <strong>Тест идёт до ${endClock}</strong> — осталось <strong>${formatCountdown(leftSec)}</strong>. Кто зайдёт позже, получит меньше времени.`;
      } else {
        statusBox.className = "alert alert-danger";
        statusBox.innerHTML = `⌛ <strong>Окно урока завершилось в ${endClock}.</strong> Старый QR-код закрыт. Нажмите <strong>«🚀 ЗАПУСТИТЬ УРОК СЕЙЧАС»</strong> для новой группы.`;
      }
    }

    if (modalCd) {
      modalCd.classList.remove("hidden");
      if (waitSec > 0) {
        modalCd.style.color = "#d97706";
        modalCd.textContent = `⏳ Сбор класса — общий старт через ${formatCountdown(waitSec)} (в ${startClock})`;
      } else if (leftSec > 0) {
        modalCd.style.color = leftSec <= 120 ? "#dc2626" : "#0f172a";
        modalCd.textContent = `⏱ Тест идёт! До конца: ${formatCountdown(leftSec)} (до ${endClock})`;
      } else {
        modalCd.style.color = "#dc2626";
        modalCd.textContent = `⌛ Время вышло! Тест закрыт.`;
      }
    }
  }

  function loadSavedPrefs() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      if (saved.tgToken) $("tgToken").value = saved.tgToken;
      if (saved.tgChatId) $("tgChatId").value = saved.tgChatId;
      if (saved.workerUrl) $("workerUrl").value = saved.workerUrl;
      if (saved.title) $("cfgTitle").value = saved.title;
      if (saved.groups) $("cfgGroups").value = saved.groups;
    } catch (_) {}
  }

  function updateAdminBookmarkUI() {
    const creds = getStoredTgCreds();
    const wrap = $("adminLinkWrap");
    if (!wrap) return;
    if (!creds) {
      wrap.classList.add("hidden");
      return;
    }
    const payload = creds.workerUrl ? { w: creds.workerUrl } : { tk: creds.token, ci: creds.chatId };
    const encoded = encodeConfig(payload);
    const base = new URL("desk-9x4k7m2q.html", window.location.href).href;
    $("adminBookmarkBox").textContent = `${base}#adm=${encoded}`;
    wrap.classList.remove("hidden");
  }

  const copyAdminBtn = $("copyAdminLinkBtn");
  if (copyAdminBtn) {
    copyAdminBtn.addEventListener("click", () => {
      const u = $("adminBookmarkBox").textContent;
      navigator.clipboard.writeText(u).then(() => {
        copyAdminBtn.textContent = "✅ Скопировано!";
        setTimeout(() => { copyAdminBtn.textContent = "📋 Скопировать личную ссылку для входа"; }, 2200);
      }).catch(() => prompt("Скопируйте вашу личную ссылку:", u));
    });
  }

  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        tgToken: $("tgToken").value.trim(),
        tgChatId: $("tgChatId").value.trim(),
        workerUrl: $("workerUrl").value.trim(),
        title: $("cfgTitle").value.trim(),
        groups: $("cfgGroups").value.trim()
      }));
    } catch (_) {}
    updateAdminBookmarkUI();
  }

  function initParagraphCheckboxes() {
    const box = $("paraCheckboxes");
    box.innerHTML = "";
    for (let p = 1; p <= 15; p++) {
      const label = document.createElement("label");
      label.className = "check-item";
      label.innerHTML = `<input type="checkbox" class="para-cb" value="${p}" checked><span>${bank.paragraphs[p]}</span>`;
      box.appendChild(label);
    }

    document.querySelectorAll("[data-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const preset = btn.dataset.preset;
        document.querySelectorAll(".para-cb").forEach((cb) => {
          const p = Number(cb.value);
          if (preset === "all") cb.checked = true;
          else if (preset === "ch1") cb.checked = p >= 1 && p <= 6;
          else if (preset === "ch2") cb.checked = p >= 7 && p <= 13;
          else if (preset === "ch3") cb.checked = p >= 14 && p <= 15;
        });
      });
    });
  }

  // Auto-detect Telegram Chat ID via getUpdates
  $("detectChatBtn").addEventListener("click", async () => {
    const token = $("tgToken").value.trim();
    const status = $("tgTestStatus");
    if (!token) {
      status.textContent = "⚠️ Сначала вставьте Bot Token от @BotFather.";
      status.style.color = "#fde68a";
      return;
    }
    status.textContent = "⏳ Ищем ваш Chat ID...";
    status.style.color = "#93c5fd";

    try {
      const resp = await fetch(`https://api.telegram.org/bot${token}/getUpdates`);
      const data = await resp.json();
      if (!data.ok) {
        throw new Error(data.description || "Неверный токен бота");
      }
      const updates = data.result || [];
      let foundId = null;
      let foundName = "";
      for (let i = updates.length - 1; i >= 0; i--) {
        const msg = updates[i].message || updates[i].channel_post || updates[i].edited_message;
        if (msg && msg.chat && msg.chat.id) {
          foundId = String(msg.chat.id);
          foundName = msg.chat.first_name || msg.chat.title || msg.chat.username || "";
          break;
        }
      }
      if (!foundId) {
        status.textContent = "⚠️ Сообщений боту ещё нет! Откройте своего бота в Telegram, нажмите Start (/start) и повторите поиск.";
        status.style.color = "#fde68a";
        return;
      }
      $("tgChatId").value = foundId;
      savePrefs();
      status.textContent = `✅ Найден Chat ID: ${foundId}${foundName ? " (" + foundName + ")" : ""}! QR-код и ссылка уже обновлены ниже.`;
      status.style.color = "#6ee7b7";
      generateStudentLink(true);
    } catch (err) {
      status.textContent = "❌ Ошибка: " + err.message;
      status.style.color = "#fca5a5";
    }
  });

  // Test message to Telegram
  $("testTgBtn").addEventListener("click", async () => {
    const token = $("tgToken").value.trim();
    const chatId = $("tgChatId").value.trim();
    const workerUrl = $("workerUrl").value.trim();
    const status = $("tgTestStatus");

    if (!workerUrl && (!token || !chatId)) {
      status.textContent = "⚠️ Заполните Bot Token и Chat ID (или URL Cloudflare Worker).";
      status.style.color = "#fde68a";
      return;
    }

    savePrefs();
    status.textContent = "⏳ Отправляем проверку...";
    status.style.color = "#93c5fd";

    const testHtml = "<b>✅ Тест по физике (11 класс) подключён!</b>\nСюда будут мгновенно приходить оценки, статистика по § 1–§ 15 и отчёты анти-чита.";

    try {
      let ok = false;
      if (workerUrl) {
        const r = await fetch(workerUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text: testHtml, parse_mode: "HTML" })
        });
        ok = r.ok;
      } else {
        const form = new URLSearchParams();
        form.append("chat_id", chatId);
        form.append("text", testHtml);
        form.append("parse_mode", "HTML");
        const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
          method: "POST",
          body: form
        });
        const d = await r.json();
        ok = Boolean(r.ok && d && d.ok);
        if (!ok && d && d.description) throw new Error(d.description);
      }

      if (ok) {
        status.textContent = "✅ Тестовое сообщение пришло в Telegram! Проверьте телефон.";
        status.style.color = "#6ee7b7";
      } else {
        throw new Error("Не удалось доставить сообщение");
      }
    } catch (err) {
      status.textContent = "❌ Ошибка отправки: " + err.message;
      status.style.color = "#fca5a5";
    }
  });

  function encodeConfig(obj) {
    const bytes = new TextEncoder().encode(JSON.stringify(obj));
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function generateStudentLink(silent) {
    const paragraphs = Array.from(document.querySelectorAll(".para-cb:checked")).map((cb) => Number(cb.value));
    if (paragraphs.length === 0) {
      if (!silent) alert("Выберите хотя бы один параграф!");
      return;
    }

    const token = $("tgToken").value.trim();
    const chatId = $("tgChatId").value.trim();
    const workerUrl = $("workerUrl").value.trim();
    const hasTg = Boolean(workerUrl || (token && chatId && !chatId.startsWith("@")));

    savePrefs();

    // Compact keys keep the QR code small, clean, and fast to scan from classroom distance
    const defaultTitle = "Контрольный тест по физике (§ 1–§ 15)";
    const titleVal = $("cfgTitle").value.trim();
    const totalMin = Number($("cfgMinutes").value);
    const delayMin = Number($("cfgDelayMin").value) || 0;
    const syncOn = $("cfgSyncWindow") && $("cfgSyncWindow").checked;
    if (syncOn && !classEndTs) {
      const nowSec = Math.floor(Date.now() / 1000);
      classStartTs = delayMin > 0 ? nowSec + delayMin * 60 : 0;
      classEndTs = (classStartTs || nowSec) + totalMin * 60;
    }

    const cfgObj = {
      n: Number($("cfgQCount").value),
      m: totalMin,
      v: Number($("cfgMaxViol").value),
      p: Number($("cfgPenalty").value),
      s: Number($("cfgSpeedStep").value),
      b: $("cfgBurnOnCheat").checked ? 1 : 0,
      a: $("cfgSingleAttempt").checked ? 1 : 0,
      q: Number($("cfgPerQSec").value) || 0,
      pk: $("cfgPeekMode").checked ? 1 : 0,
      tc: $("cfgTapCheck").checked ? 1 : 0,
      cr: $("cfgCheatRoulette").checked ? 1 : 0,
      eq: Number($("cfgExtraQ").value) || 0,
      i: syncOn && classEndTs ? ("L" + classEndTs.toString(36)) : currentSessionId
    };
    if (syncOn && classStartTs) cfgObj.st = classStartTs;
    if (syncOn && classEndTs) cfgObj.e = classEndTs;
    if (titleVal && titleVal !== defaultTitle) cfgObj.t = titleVal;
    if (paragraphs.length < 15) cfgObj.r = paragraphs;

    const code = $("cfgAccessCode").value.trim();
    if (code) cfgObj.k = code;

    const groupsRaw = $("cfgGroups").value.trim();
    if (groupsRaw) {
      cfgObj.g = groupsRaw.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
    }

    if (workerUrl) {
      cfgObj.w = workerUrl;
    } else if (token && chatId && !chatId.startsWith("@")) {
      cfgObj.tk = token;
      cfgObj.ci = chatId;
    }

    const encoded = encodeConfig(cfgObj);
    const baseUrl = new URL("index.html", window.location.href).href;
    const fullUrl = `${baseUrl}#c=${encoded}`;

    $("generatedUrlBox").textContent = fullUrl;
    $("openTestLink").href = fullUrl;
    $("outputCard").classList.remove("hidden");

    const badge = $("qrModeBadge");
    if (hasTg) {
      badge.className = "alert alert-success";
      badge.innerHTML = "✅ <strong>Telegram подключён!</strong> Этот QR-код и ссылка уже готовы для класса — результаты прилетят прямо к вам в бота.";
    } else {
      badge.className = "alert alert-warn";
      badge.innerHTML = "⚠️ <strong>Демо-ссылка (Telegram не подключён):</strong> вставьте Bot Token и цифровой Chat ID в Шаге 1 — QR-код обновится автоматически.";
    }

    const svg = window.MiniQR ? window.MiniQR.toSvg(fullUrl, 4) : null;
    if (svg) {
      $("qrSvgHolder").innerHTML = svg;
      $("qrCaption").textContent = titleVal || defaultTitle;
      $("qrWrap").classList.remove("hidden");
    } else {
      $("qrSvgHolder").innerHTML = `<div style="color:#dc2626;font-size:13px;">Ссылка слишком длинная для QR — сократите название или список групп.</div>`;
    }

    updateSyncStatusDisplays();
    if (!syncTickId) {
      syncTickId = setInterval(updateSyncStatusDisplays, 1000);
    }

    if (!silent) {
      $("outputCard").scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function openFullscreenQrModal() {
    const url = $("generatedUrlBox").textContent;
    const svg = window.MiniQR ? window.MiniQR.toSvg(url, 4) : null;
    if (!svg) return;
    $("qrModalSvg").innerHTML = svg;
    $("qrModalTitle").textContent = $("cfgTitle").value.trim() || "Тест по физике (§ 1–§ 15)";
    const code = $("cfgAccessCode").value.trim();
    $("qrModalSub").textContent = code ? `Код доступа: ${code}` : "Отсканируйте камерой телефона одновременно — время идёт для всех сразу!";
    updateSyncStatusDisplays();
    $("qrModal").classList.remove("hidden");
  }

  $("startClassNowBtn").addEventListener("click", () => {
    const totalMin = Number($("cfgMinutes").value) || 20;
    const delayMin = Number($("cfgDelayMin").value) || 0;
    const nowSec = Math.floor(Date.now() / 1000);
    currentSessionId = "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 4);
    $("cfgSyncWindow").checked = true;
    classStartTs = delayMin > 0 ? nowSec + delayMin * 60 : 0;
    classEndTs = (classStartTs || nowSec) + totalMin * 60;
    generateStudentLink(true);
    openFullscreenQrModal();
  });

  $("randCodeBtn").addEventListener("click", () => {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    $("cfgAccessCode").value = String(1000 + (arr[0] % 9000));
    generateStudentLink(true);
  });

  $("generateBtn").addEventListener("click", () => {
    if ($("cfgSyncWindow").checked) {
      const totalMin = Number($("cfgMinutes").value) || 20;
      const delayMin = Number($("cfgDelayMin").value) || 0;
      const nowSec = Math.floor(Date.now() / 1000);
      if (!classEndTs || classEndTs <= nowSec) {
        classStartTs = delayMin > 0 ? nowSec + delayMin * 60 : 0;
        classEndTs = (classStartTs || nowSec) + totalMin * 60;
      }
    }
    generateStudentLink(false);
  });
  $("newSessionBtn").addEventListener("click", () => {
    currentSessionId = "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    if ($("cfgSyncWindow").checked) {
      const totalMin = Number($("cfgMinutes").value) || 20;
      const delayMin = Number($("cfgDelayMin").value) || 0;
      const nowSec = Math.floor(Date.now() / 1000);
      classStartTs = delayMin > 0 ? nowSec + delayMin * 60 : 0;
      classEndTs = (classStartTs || nowSec) + totalMin * 60;
    }
    generateStudentLink(true);
  });

  // Auto-update QR live whenever any setting or Telegram field changes
  ["tgToken", "tgChatId", "workerUrl", "cfgTitle", "cfgQCount", "cfgMinutes", "cfgDelayMin", "cfgPerQSec", "cfgExtraQ",
   "cfgMaxViol", "cfgPenalty", "cfgSpeedStep", "cfgAccessCode", "cfgGroups", "cfgSyncWindow", "cfgTapCheck", "cfgCheatRoulette", "cfgPeekMode", "cfgBurnOnCheat", "cfgSingleAttempt"]
    .forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener("input", () => generateStudentLink(true));
      el.addEventListener("change", () => {
        if ((id === "cfgMinutes" || id === "cfgDelayMin") && $("cfgSyncWindow").checked) {
          const totalMin = Number($("cfgMinutes").value) || 20;
          const delayMin = Number($("cfgDelayMin").value) || 0;
          const nowSec = Math.floor(Date.now() / 1000);
          classStartTs = delayMin > 0 ? nowSec + delayMin * 60 : 0;
          classEndTs = (classStartTs || nowSec) + totalMin * 60;
        }
        generateStudentLink(true);
      });
    });
  document.addEventListener("change", (e) => {
    if (e.target && e.target.classList && e.target.classList.contains("para-cb")) {
      generateStudentLink(true);
    }
  });
  document.querySelectorAll("[data-preset]").forEach((btn) => {
    btn.addEventListener("click", () => setTimeout(() => generateStudentLink(true), 10));
  });

  // Fullscreen QR Modal + PNG Download
  $("fullscreenQrBtn").addEventListener("click", openFullscreenQrModal);
  $("closeQrModalBtn").addEventListener("click", () => $("qrModal").classList.add("hidden"));
  $("qrModal").addEventListener("click", () => $("qrModal").classList.add("hidden"));

  $("downloadQrBtn").addEventListener("click", () => {
    const url = $("generatedUrlBox").textContent;
    const dataUrl = window.MiniQR ? window.MiniQR.toCanvasDataUrl(url, 700, 4) : null;
    if (!dataUrl) return;
    const a = document.createElement("a");
    a.href = dataUrl;
    a.download = "fizika11_test_qr.png";
    a.click();
  });

  $("copyUrlBtn").addEventListener("click", () => {
    const url = $("generatedUrlBox").textContent;
    navigator.clipboard.writeText(url).then(() => {
      $("copyUrlBtn").textContent = "✅ Ссылка скопирована!";
      setTimeout(() => { $("copyUrlBtn").textContent = "📋 Скопировать ссылку"; }, 2200);
    }).catch(() => {
      prompt("Скопируйте ссылку вручную:", url);
    });
  });

  // ==================== Journal Parser & Group Sorter ====================
  let parsedRows = [];

  function escapeHtml(str) {
    return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function parseJournalText() {
    const raw = $("journalRawInput").value || "";
    const regex = /DATA\|([^|\r\n]+)\|([^|\r\n]+)\|([^|\r\n]+)\|(\d+)\|(\d+)\|(\d+)\|(\d+)\|(\d+)\|([^|\r\n\s]+)(?:\|(\d+)\|([^|\r\n]+)(?:\|(\d+)\|([^\r\n]+))?)?/g;
    const rows = [];
    let m;
    while ((m = regex.exec(raw)) !== null) {
      const errors = Number(m[4]);
      const correct = Number(m[5]);
      const total = Number(m[6]);
      const grade = Number(m[7]);
      const cheats = Number(m[8]);
      const rating = m[10] !== undefined ? Number(m[10]) : Math.max(0, Math.round((correct / Math.max(1, total)) * 820) + (cheats === 0 ? 100 : 0));
      const league = m[11] ? m[11].trim() : (rating >= 900 ? "🏆 Элита" : rating >= 760 ? "🥇 Золото" : rating >= 620 ? "🥈 Серебро" : rating >= 460 ? "🥉 Бронза" : "📘 Базовый");
      const formulaPct = m[12] !== undefined ? Number(m[12]) : Math.round((correct / Math.max(1, total)) * 100);
      const penalty = m[13] ? m[13].trim() : "—";
      rows.push({
        group: m[1].trim(),
        lastName: m[2].trim(),
        firstName: m[3].trim(),
        errors,
        correct,
        total,
        grade,
        cheats,
        time: m[9].trim(),
        rating,
        league,
        formulaPct,
        penalty
      });
    }
    parsedRows = rows;

    if (rows.length === 0) {
      $("journalEmptyMsg").textContent = "Строки DATA|... не найдены. Скопируйте сообщения из чата с ботом целиком и вставьте выше.";
      $("journalTableWrap").classList.add("hidden");
      $("journalGroupFilter").classList.add("hidden");
      $("journalSortBy").classList.add("hidden");
      $("showBoardBtn").classList.add("hidden");
      $("exportCsvBtn").classList.add("hidden");
      return;
    }

    $("journalEmptyMsg").textContent = `Найдено записей: ${rows.length} (отметка видна только вам в этой таблице; классу показывайте только места кнопкой «📺 Показать места классу»)`;
    const groups = Array.from(new Set(rows.map((r) => r.group))).sort((a, b) => a.localeCompare(b, "ru"));
    const sel = $("journalGroupFilter");
    sel.innerHTML = `<option value="">Все классы / группы (${rows.length})</option>` +
      groups.map((g) => {
        const cnt = rows.filter((r) => r.group === g).length;
        return `<option value="${escapeHtml(g)}">${escapeHtml(g)} (${cnt})</option>`;
      }).join("");

    sel.classList.remove("hidden");
    $("journalSortBy").classList.remove("hidden");
    $("showBoardBtn").classList.remove("hidden");
    $("exportCsvBtn").classList.remove("hidden");
    $("journalTableWrap").classList.remove("hidden");
    renderJournalTable();
  }

  function getFilteredSortedRows() {
    const grp = $("journalGroupFilter").value;
    const sortBy = $("journalSortBy").value;
    let list = grp ? parsedRows.filter((r) => r.group === grp) : parsedRows.slice();

    list.sort((a, b) => {
      if (sortBy === "rating_desc") return b.rating - a.rating || a.errors - b.errors;
      if (sortBy === "errors_asc") return a.errors - b.errors || b.rating - a.rating;
      if (sortBy === "errors_desc") return b.errors - a.errors || a.rating - b.rating;
      if (sortBy === "grade_desc") return b.grade - a.grade || b.rating - a.rating;
      if (sortBy === "cheats_desc") return b.cheats - a.cheats || b.errors - a.errors;
      return a.group.localeCompare(b.group, "ru") || a.lastName.localeCompare(b.lastName, "ru");
    });
    return list;
  }

  function renderJournalTable() {
    const list = getFilteredSortedRows();
    const tbody = $("journalTbody");
    tbody.innerHTML = list.map((r, idx) => {
      const medal = idx === 0 ? "🥇 1" : idx === 1 ? "🥈 2" : idx === 2 ? "🥉 3" : String(idx + 1);
      const penCell = r.cheats > 0
        ? `⚠️ ${r.cheats}` + (r.penalty && r.penalty !== "—" ? `<div style="font-size:11px;color:#fde68a;margin-top:2px;">${escapeHtml(r.penalty)}</div>` : "")
        : "0";
      return `
      <tr>
        <td><strong>${medal}</strong></td>
        <td><strong>${escapeHtml(r.group)}</strong></td>
        <td>${escapeHtml(r.lastName)}</td>
        <td>${escapeHtml(r.firstName)}</td>
        <td><strong style="color:#38bdf8;">${r.rating}</strong> <span style="font-size:12px;color:#94a3b8;">${escapeHtml(r.league)}</span></td>
        <td style="color:#a7f3d0;font-weight:700;">${r.formulaPct}%</td>
        <td style="color:${r.errors > 0 ? "#fca5a5" : "#6ee7b7"};font-weight:700;">${r.errors}/${r.total}</td>
        <td><strong>${r.grade}</strong></td>
        <td style="color:${r.cheats > 0 ? "#fde68a" : "#6ee7b7"};">${penCell}</td>
        <td>${escapeHtml(r.time)}</td>
      </tr>
    `;
    }).join("");
  }

  function openClassroomLeaderboard() {
    const grp = $("journalGroupFilter").value;
    const list = (grp ? parsedRows.filter((r) => r.group === grp) : parsedRows.slice())
      .sort((a, b) => b.rating - a.rating || a.errors - b.errors);
    if (!list.length) return;

    $("boardModalTitle").textContent = grp ? `🏆 Рейтинг класса / группы ${grp}` : "🏆 Общий рейтинг";
    $("boardModalList").innerHTML = list.map((r, idx) => {
      const place = idx === 0 ? "🥇 1 место" : idx === 1 ? "🥈 2 место" : idx === 2 ? "🥉 3 место" : `${idx + 1} место`;
      const bg = idx === 0 ? "rgba(250, 204, 21, 0.14)" : idx === 1 ? "rgba(148, 163, 184, 0.14)" : idx === 2 ? "rgba(217, 119, 6, 0.14)" : "#0e1630";
      const border = idx === 0 ? "rgba(250, 204, 21, 0.55)" : idx === 1 ? "rgba(148, 163, 184, 0.45)" : idx === 2 ? "rgba(217, 119, 6, 0.45)" : "rgba(148, 163, 184, 0.18)";
      return `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 16px;border-radius:12px;background:${bg};border:1px solid ${border};">
          <div style="display:flex;align-items:center;gap:12px;">
            <strong style="min-width:92px;font-size:16px;">${place}</strong>
            <div>
              <div style="font-weight:700;font-size:16px;">${escapeHtml(r.lastName)} ${escapeHtml(r.firstName)}</div>
              <div style="font-size:12.5px;color:#94a3b8;">${escapeHtml(r.group)} • ${escapeHtml(r.league)}</div>
            </div>
          </div>
          <div style="text-align:right;">
            <div style="font-size:20px;font-weight:900;color:#38bdf8;">${r.rating}</div>
            <div style="font-size:11.5px;color:#94a3b8;">баллов</div>
          </div>
        </div>
      `;
    }).join("");
    $("boardModal").classList.remove("hidden");
  }

  $("showBoardBtn").addEventListener("click", openClassroomLeaderboard);
  $("closeBoardModalBtn").addEventListener("click", () => $("boardModal").classList.add("hidden"));
  $("boardModal").addEventListener("click", () => $("boardModal").classList.add("hidden"));

  function exportCsv() {
    const list = getFilteredSortedRows();
    if (!list.length) return;
    const header = ["Место", "Группа/Класс", "Фамилия", "Имя", "Рейтинг", "Лига", "Формулы %", "Ошибок", "Верно", "Всего", "Отметка (учителю)", "Нарушения", "Штраф-последствие", "Время"];
    const lines = [header.join(";")].concat(
      list.map((r, i) => [i + 1, r.group, r.lastName, r.firstName, r.rating, r.league, r.formulaPct + "%", r.errors, r.correct, r.total, r.grade, r.cheats, r.penalty, r.time].join(";"))
    );
    const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const grp = $("journalGroupFilter").value;
    a.download = grp ? `fizika11_gruppa_${grp}.csv` : "fizika11_vse_gruppy.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  $("parseJournalBtn").addEventListener("click", parseJournalText);
  $("journalGroupFilter").addEventListener("change", renderJournalTable);
  $("journalSortBy").addEventListener("change", renderJournalTable);
  $("exportCsvBtn").addEventListener("click", exportCsv);

  consumeAdminBookmarkFromUrl();
  refreshAuthGateMode();
})();
