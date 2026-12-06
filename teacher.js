// Teacher Configurator & Telegram Helper
(function () {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const bank = window.PhysicsBank.getAll();
  const STORAGE_KEY = "ph11_teacher_prefs_v1";

  let currentSessionId = "s" + Date.now().toString(36);

  function loadSavedPrefs() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      if (saved.tgToken) $("tgToken").value = saved.tgToken;
      if (saved.tgChatId) $("tgChatId").value = saved.tgChatId;
      if (saved.workerUrl) $("workerUrl").value = saved.workerUrl;
      if (saved.title) $("cfgTitle").value = saved.title;
    } catch (_) {}
  }

  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        tgToken: $("tgToken").value.trim(),
        tgChatId: $("tgChatId").value.trim(),
        workerUrl: $("workerUrl").value.trim(),
        title: $("cfgTitle").value.trim()
      }));
    } catch (_) {}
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
      status.textContent = `✅ Найден Chat ID: ${foundId}${foundName ? " (" + foundName + ")" : ""}!`;
      status.style.color = "#6ee7b7";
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

  function generateStudentLink() {
    const paragraphs = Array.from(document.querySelectorAll(".para-cb:checked")).map((cb) => Number(cb.value));
    if (paragraphs.length === 0) {
      alert("Выберите хотя бы один параграф!");
      return;
    }

    const token = $("tgToken").value.trim();
    const chatId = $("tgChatId").value.trim();
    const workerUrl = $("workerUrl").value.trim();

    if (!workerUrl && (!token || !chatId)) {
      const proceed = confirm("Telegram Bot Token или Chat ID не указаны — ссылка откроется в демо-режиме (без отправки в Telegram). Всё равно создать?");
      if (!proceed) return;
    }

    savePrefs();

    const cfgObj = {
      title: $("cfgTitle").value.trim() || "Контрольный тест по физике (11 класс)",
      qCount: Number($("cfgQCount").value),
      totalMinutes: Number($("cfgMinutes").value),
      maxViolations: Number($("cfgMaxViol").value),
      penaltySec: Number($("cfgPenalty").value),
      speedStep: Number($("cfgSpeedStep").value),
      burnOnCheat: $("cfgBurnOnCheat").checked,
      singleAttempt: $("cfgSingleAttempt").checked,
      paragraphs,
      sessionId: currentSessionId
    };

    const code = $("cfgAccessCode").value.trim();
    if (code) cfgObj.accessCode = code;

    if (workerUrl) {
      cfgObj.workerUrl = workerUrl;
    } else if (token && chatId) {
      cfgObj.tgToken = token;
      cfgObj.tgChatId = chatId;
    }

    const encoded = encodeConfig(cfgObj);
    // Build clean URL to index.html in the same folder
    const baseUrl = new URL("index.html", window.location.href).href;
    const fullUrl = `${baseUrl}#c=${encoded}`;

    $("generatedUrlBox").textContent = fullUrl;
    $("openTestLink").href = fullUrl;
    $("outputCard").classList.remove("hidden");

    // Generate offline SVG QR code
    const svg = window.MiniQR ? window.MiniQR.toSvg(fullUrl, 4) : null;
    if (svg) {
      $("qrSvgHolder").innerHTML = svg;
      $("qrCaption").textContent = cfgObj.title;
      $("qrWrap").classList.remove("hidden");
    } else {
      $("qrWrap").classList.add("hidden");
    }

    $("outputCard").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  $("generateBtn").addEventListener("click", generateStudentLink);
  $("newSessionBtn").addEventListener("click", () => {
    currentSessionId = "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    generateStudentLink();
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

  initParagraphCheckboxes();
  loadSavedPrefs();
})();
