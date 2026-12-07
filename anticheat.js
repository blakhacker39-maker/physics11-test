// Multi-layer Anti-Cheat Engine (Anti-AI, Anti-Google, Anti-Screenshot, Timer Acceleration)
(function (global) {
  "use strict";

  class AntiCheatEngine {
    constructor(opts) {
      this.active = false;
      this.maxViolations = opts.maxViolations || 3;
      this.onViolation = opts.onViolation || function () {};
      this.onForceFinish = opts.onForceFinish || function () {};
      this.getContext = opts.getContext || function () { return { qNum: 0 }; };

      this.violations = [];
      this.lastStrikeAt = 0;
      this.cooldownMs = 1400; // prevents blur + visibilitychange double-counting the same switch
      this.initialWidth = window.innerWidth;
      this.initialHeight = window.innerHeight;
      this.fullscreenRequested = false;
      this.ignoreNextFullscreenExit = false;
      this._devtoolsTimer = null;

      // Bound handlers
      this._onVisibility = this._handleVisibility.bind(this);
      this._onBlur = this._handleBlur.bind(this);
      this._onKeyDown = this._handleKeyDown.bind(this);
      this._onKeyUp = this._handleKeyUp.bind(this);
      this._onContext = (e) => { if (this.active) e.preventDefault(); };
      this._onCopyCutPaste = this._handleClipboard.bind(this);
      this._onSelectDrag = (e) => {
        if (!this.active) return;
        if (e.target && e.target.tagName === "INPUT") return;
        e.preventDefault();
      };
      this._onFullscreenChange = this._handleFullscreenChange.bind(this);
      this._onResize = this._handleResize.bind(this);
      this._onTouchStart = this._handleTouchStart.bind(this);
      this._onBeforeUnload = (e) => {
        if (!this.active) return;
        e.preventDefault();
        e.returnValue = "Тест ещё не завершён! Выход засчитается как нарушение.";
      };
    }

    start() {
      if (this.active) return;
      this.active = true;
      this.violations = [];
      this.lastStrikeAt = 0;
      this.initialWidth = window.innerWidth;
      this.initialHeight = window.innerHeight;
      this.initialChromeW = Math.max(0, (window.outerWidth || window.innerWidth) - window.innerWidth);
      this.initialChromeH = Math.max(0, (window.outerHeight || window.innerHeight) - window.innerHeight);
      document.body.classList.add("exam-active");

      document.addEventListener("visibilitychange", this._onVisibility, true);
      window.addEventListener("blur", this._onBlur, true);
      document.addEventListener("keydown", this._onKeyDown, true);
      document.addEventListener("keyup", this._onKeyUp, true);
      document.addEventListener("contextmenu", this._onContext, true);
      document.addEventListener("copy", this._onCopyCutPaste, true);
      document.addEventListener("cut", this._onCopyCutPaste, true);
      document.addEventListener("paste", this._onCopyCutPaste, true);
      document.addEventListener("selectstart", this._onSelectDrag, true);
      document.addEventListener("dragstart", this._onSelectDrag, true);
      document.addEventListener("fullscreenchange", this._onFullscreenChange, true);
      window.addEventListener("resize", this._onResize, true);
      document.addEventListener("touchstart", this._onTouchStart, { capture: true, passive: false });
      window.addEventListener("beforeunload", this._onBeforeUnload);

      // Periodic desktop DevTools open check (triggers only on sudden jump after exam start — zero false positives!)
      this._devtoolsTimer = setInterval(() => {
        if (!this.active) return;
        if (window.screen && window.screen.width >= 900) {
          const curW = Math.max(0, (window.outerWidth || window.innerWidth) - window.innerWidth);
          const curH = Math.max(0, (window.outerHeight || window.innerHeight) - window.innerHeight);
          if ((curW - this.initialChromeW) > 190 || (curH - this.initialChromeH) > 210) {
            this._recordStrike("devtools_open", "Открыта панель разработчика (DevTools)", "high");
          }
        }
      }, 1500);

      this.tryEnterFullscreen();
    }

    stop() {
      this.active = false;
      if (this._devtoolsTimer) {
        clearInterval(this._devtoolsTimer);
        this._devtoolsTimer = null;
      }
      document.body.classList.remove("exam-active");
      document.removeEventListener("visibilitychange", this._onVisibility, true);
      window.removeEventListener("blur", this._onBlur, true);
      document.removeEventListener("keydown", this._onKeyDown, true);
      document.removeEventListener("keyup", this._onKeyUp, true);
      document.removeEventListener("contextmenu", this._onContext, true);
      document.removeEventListener("copy", this._onCopyCutPaste, true);
      document.removeEventListener("cut", this._onCopyCutPaste, true);
      document.removeEventListener("paste", this._onCopyCutPaste, true);
      document.removeEventListener("selectstart", this._onSelectDrag, true);
      document.removeEventListener("dragstart", this._onSelectDrag, true);
      document.removeEventListener("fullscreenchange", this._onFullscreenChange, true);
      window.removeEventListener("resize", this._onResize, true);
      document.removeEventListener("touchstart", this._onTouchStart, { capture: true });
      window.removeEventListener("beforeunload", this._onBeforeUnload);

      if (document.fullscreenElement) {
        this.ignoreNextFullscreenExit = true;
        document.exitFullscreen().catch(() => {});
      }
    }

    tryEnterFullscreen() {
      const el = document.documentElement;
      // Only request fullscreen on devices that support it (desktop & Android Chrome; iOS Safari lacks API)
      if (el && el.requestFullscreen && !document.fullscreenElement && window.innerWidth >= 768) {
        el.requestFullscreen().then(() => {
          this.fullscreenRequested = true;
        }).catch(() => {
          this.fullscreenRequested = false;
        });
      }
    }

    _recordStrike(code, label, severity) {
      if (!this.active) return;
      const now = Date.now();
      if (now - this.lastStrikeAt < this.cooldownMs) return;
      this.lastStrikeAt = now;

      const ctx = this.getContext();
      const timeStr = new Date().toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
      const entry = {
        num: this.violations.length + 1,
        code,
        label,
        severity: severity || "high",
        qNum: ctx.qNum || 0,
        time: timeStr
      };
      this.violations.push(entry);

      if (this.violations.length >= this.maxViolations) {
        this.onViolation(entry, true);
        this.onForceFinish(entry);
      } else {
        this.onViolation(entry, false);
      }
    }

    _handleVisibility() {
      if (!this.active) return;
      if (document.hidden) {
        this._recordStrike("tab_switch", "Свернул браузер / переключился на другую вкладку или приложение", "high");
      }
    }

    _handleBlur() {
      if (!this.active) return;
      // Small delay so internal clicks don't misfire
      setTimeout(() => {
        if (!this.active) return;
        if (!document.hasFocus()) {
          this._recordStrike("window_blur", "Потеря фокуса окна (переход в другое окно / поиск / нейросеть)", "high");
        }
      }, 120);
    }

    _handleFullscreenChange() {
      if (!this.active) return;
      if (this.ignoreNextFullscreenExit) {
        this.ignoreNextFullscreenExit = false;
        return;
      }
      if (this.fullscreenRequested && !document.fullscreenElement) {
        this._recordStrike("exit_fullscreen", "Выход из полноэкранного режима", "high");
      }
    }

    _handleTouchStart(e) {
      if (!this.active) return;
      // Android 3-finger screenshot gesture (Xiaomi, Huawei, Realme, Oppo, OnePlus, Samsung)
      if (e.touches && e.touches.length >= 3) {
        e.preventDefault();
        // Instantly flash blackout shield BEFORE OS completes the screenshot capture!
        const shield = document.getElementById("shieldOverlay");
        if (shield) shield.classList.remove("hidden");
        this._recordStrike("mobile_screenshot_gesture", "Жест 3 пальцами на экране телефона (попытка скриншота)", "high");
      }
    }

    _handleResize() {
      if (!this.active) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      // Ignore simple portrait <-> landscape phone rotation
      const rotated = Math.abs(w - this.initialHeight) < 90 && Math.abs(h - this.initialWidth) < 90;
      if (rotated) {
        this.initialWidth = w;
        this.initialHeight = h;
        return;
      }
      // Update baseline if screen grows (e.g. mobile address bar hides)
      if (h > this.initialHeight) this.initialHeight = h;
      if (w > this.initialWidth) this.initialWidth = w;

      // Desktop/tablet horizontal shrink (split-screen or side-docked DevTools)
      if (this.initialWidth >= 500 && w < this.initialWidth * 0.76) {
        this._recordStrike("split_screen", "Сжатие окна / разделение экрана или панель разработчика", "high");
        return;
      }
      // Mobile vertical split-screen / floating AI window (ignore if numeric input is focused for virtual keyboard)
      const activeTag = document.activeElement ? document.activeElement.tagName : "";
      if (activeTag !== "INPUT" && activeTag !== "TEXTAREA" && this.initialHeight >= 520 && h < this.initialHeight * 0.70) {
        this._recordStrike("mobile_split_screen", "Разделение экрана / плавающее окно на телефоне", "high");
      }
    }

    _handleClipboard(e) {
      if (!this.active) return;
      e.preventDefault();
      this._recordStrike("clipboard", "Попытка копирования или вставки текста", "medium");
    }

    _handleKeyDown(e) {
      if (!this.active) return;
      const k = (e.key || "").toLowerCase();
      const ctrl = e.ctrlKey || e.metaKey;

      // PrintScreen / Snipping / macOS screenshots
      if (k === "printscreen" || (e.metaKey && e.shiftKey && ["s", "3", "4", "5"].includes(k)) || (e.ctrlKey && e.shiftKey && k === "s")) {
        e.preventDefault();
        this._poisonClipboard();
        this._recordStrike("screenshot", "Попытка сделать скриншот экрана", "high");
        return;
      }

      // DevTools & View Source & Print
      if (
        k === "f12" ||
        (ctrl && e.shiftKey && ["i", "j", "c", "k"].includes(k)) ||
        (ctrl && ["u", "p", "s", "f", "g"].includes(k))
      ) {
        e.preventDefault();
        this._recordStrike("devtools_hotkey", "Попытка открыть консоль разработчика / печать / поиск", "high");
        return;
      }

      // Copy/Cut/Paste/SelectAll
      if (ctrl && ["c", "v", "x", "a"].includes(k)) {
        e.preventDefault();
        this._recordStrike("copy_hotkey", "Попытка скопировать или вставить текст горячей клавишей", "medium");
      }
    }

    _handleKeyUp(e) {
      if (!this.active) return;
      if ((e.key || "").toLowerCase() === "printscreen") {
        this._poisonClipboard();
        this._recordStrike("screenshot", "Нажата клавиша PrintScreen (попытка скриншота)", "high");
      }
    }

    _poisonClipboard() {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText("Скриншоты теста запрещены. Нарушение зафиксировано и отправлено учителю.").catch(() => {});
        }
      } catch (_) {}
    }

    getViolations() {
      return this.violations.slice();
    }
  }

  Object.freeze(AntiCheatEngine.prototype);
  global.AntiCheatEngine = Object.freeze(AntiCheatEngine);
})(window);
