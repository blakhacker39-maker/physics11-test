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
      if (saved.groups) $("cfgGroups").value = saved.groups;
    } catch (_) {}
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
    const cfgObj = {
      n: Number($("cfgQCount").value),
      m: Number($("cfgMinutes").value),
      v: Number($("cfgMaxViol").value),
      p: Number($("cfgPenalty").value),
      s: Number($("cfgSpeedStep").value),
      b: $("cfgBurnOnCheat").checked ? 1 : 0,
      a: $("cfgSingleAttempt").checked ? 1 : 0,
      i: currentSessionId
    };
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

    if (!silent) {
      $("outputCard").scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  $("generateBtn").addEventListener("click", () => generateStudentLink(false));
  $("newSessionBtn").addEventListener("click", () => {
    currentSessionId = "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
    generateStudentLink(true);
  });

  // Auto-update QR live whenever any setting or Telegram field changes
  ["tgToken", "tgChatId", "workerUrl", "cfgTitle", "cfgQCount", "cfgMinutes", "cfgMaxViol",
   "cfgPenalty", "cfgSpeedStep", "cfgAccessCode", "cfgGroups", "cfgBurnOnCheat", "cfgSingleAttempt"]
    .forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener("input", () => generateStudentLink(true));
      el.addEventListener("change", () => generateStudentLink(true));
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
  $("fullscreenQrBtn").addEventListener("click", () => {
    const url = $("generatedUrlBox").textContent;
    const svg = window.MiniQR ? window.MiniQR.toSvg(url, 4) : null;
    if (!svg) return;
    $("qrModalSvg").innerHTML = svg;
    $("qrModalTitle").textContent = $("cfgTitle").value.trim() || "Тест по физике (§ 1–§ 15)";
    const code = $("cfgAccessCode").value.trim();
    $("qrModalSub").textContent = code ? `Код доступа: ${code}` : "Отсканируйте камерой телефона и введите группу, фамилию и имя";
    $("qrModal").classList.remove("hidden");
  });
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
    const regex = /DATA\|([^|\r\n]+)\|([^|\r\n]+)\|([^|\r\n]+)\|(\d+)\|(\d+)\|(\d+)\|(\d+)\|(\d+)\|([^\r\n\s]+)/g;
    const rows = [];
    let m;
    while ((m = regex.exec(raw)) !== null) {
      rows.push({
        group: m[1].trim(),
        lastName: m[2].trim(),
        firstName: m[3].trim(),
        errors: Number(m[4]),
        correct: Number(m[5]),
        total: Number(m[6]),
        grade: Number(m[7]),
        cheats: Number(m[8]),
        time: m[9].trim()
      });
    }
    parsedRows = rows;

    if (rows.length === 0) {
      $("journalEmptyMsg").textContent = "Строки DATA|... не найдены. Скопируйте сообщения из чата с ботом целиком и вставьте выше.";
      $("journalTableWrap").classList.add("hidden");
      $("journalGroupFilter").classList.add("hidden");
      $("journalSortBy").classList.add("hidden");
      $("exportCsvBtn").classList.add("hidden");
      return;
    }

    $("journalEmptyMsg").textContent = `Найдено записей: ${rows.length}`;
    const groups = Array.from(new Set(rows.map((r) => r.group))).sort((a, b) => a.localeCompare(b, "ru"));
    const sel = $("journalGroupFilter");
    sel.innerHTML = `<option value="">Все группы (${rows.length})</option>` +
      groups.map((g) => {
        const cnt = rows.filter((r) => r.group === g).length;
        return `<option value="${escapeHtml(g)}">Группа ${escapeHtml(g)} (${cnt})</option>`;
      }).join("");

    sel.classList.remove("hidden");
    $("journalSortBy").classList.remove("hidden");
    $("exportCsvBtn").classList.remove("hidden");
    $("journalTableWrap").classList.remove("hidden");
    renderJournalTable();
  }

  function getFilteredSortedRows() {
    const grp = $("journalGroupFilter").value;
    const sortBy = $("journalSortBy").value;
    let list = grp ? parsedRows.filter((r) => r.group === grp) : parsedRows.slice();

    list.sort((a, b) => {
      if (sortBy === "errors_asc") return a.errors - b.errors || a.lastName.localeCompare(b.lastName, "ru");
      if (sortBy === "errors_desc") return b.errors - a.errors || a.lastName.localeCompare(b.lastName, "ru");
      if (sortBy === "grade_desc") return b.grade - a.grade || a.errors - b.errors;
      if (sortBy === "cheats_desc") return b.cheats - a.cheats || b.errors - a.errors;
      return a.group.localeCompare(b.group, "ru") || a.lastName.localeCompare(b.lastName, "ru");
    });
    return list;
  }

  function renderJournalTable() {
    const list = getFilteredSortedRows();
    const tbody = $("journalTbody");
    tbody.innerHTML = list.map((r) => `
      <tr>
        <td><strong>${escapeHtml(r.group)}</strong></td>
        <td>${escapeHtml(r.lastName)}</td>
        <td>${escapeHtml(r.firstName)}</td>
        <td style="color:${r.errors > 0 ? "#fca5a5" : "#6ee7b7"};font-weight:700;">${r.errors}</td>
        <td>${r.correct}/${r.total}</td>
        <td><strong>${r.grade}</strong></td>
        <td style="color:${r.cheats > 0 ? "#fde68a" : "#6ee7b7"};">${r.cheats > 0 ? "⚠️ " + r.cheats : "0"}</td>
        <td>${escapeHtml(r.time)}</td>
      </tr>
    `).join("");
  }

  function exportCsv() {
    const list = getFilteredSortedRows();
    if (!list.length) return;
    const header = ["Группа", "Фамилия", "Имя", "Ошибок", "Верно", "Всего", "Отметка", "Нарушения", "Время"];
    const lines = [header.join(";")].concat(
      list.map((r) => [r.group, r.lastName, r.firstName, r.errors, r.correct, r.total, r.grade, r.cheats, r.time].join(";"))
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

  initParagraphCheckboxes();
  loadSavedPrefs();
  generateStudentLink(true);
})();
