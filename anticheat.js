// Multi-layer Anti-Cheat Engine — Hardened against Android Floating Windows, Split-Screen, Screenshots, Blur & DevTools
(function (global) {
  "use strict";

  function isFloatingOrSplitWindow() {
    const sw = window.screen ? window.screen.width : 0;
    const sh = window.screen ? window.screen.height : 0;
    const iw = window.innerWidth;
    const ih = window.innerHeight;
    const isTouch = (navigator.maxTouchPoints || 0) > 0;
    const activeTag = document.activeElement ? document.activeElement.tagName : "";
    const isTyping = activeTag === "INPUT" || activeTag === "TEXTAREA";

    // Only apply screen-ratio check on phones/tablets (min screen side <= 900px), not touchscreen Windows laptops!
    if (isTouch && sw > 0 && sh > 0 && Math.min(sw, sh) <= 900) {
      const expectedW = iw > ih ? Math.max(sw, sh) : Math.min(sw, sh);
      const expectedH = iw > ih ? Math.min(sw, sh) : Math.max(sw, sh);
      // Android Floating Window / Pop-up View shrinks width (<86% of screen) OR shrinks height (<58% when not typing)
      if (expectedW >= 300 && iw < expectedW * 0.86) {
        return "Плавающее окно / сжатие ширины экрана на телефоне";
      }
      if (!isTyping && expectedH >= 500 && ih < expectedH * 0.58) {
        return "Плавающее окно / разделение экрана по высоте";
      }
    }
    return null;
  }

  class AntiCheatEngine {
    constructor(opts) {
      this.active = false;
      this.maxViolations = opts.maxViolations || 3;
      this.onViolation = opts.onViolation || function () {};
      this.onForceFinish = opts.onForceFinish || function () {};
      this.getContext = opts.getContext || function () { return { qNum: 0 }; };

      this.violations = [];
      this.lastStrikeAt = 0;
      this.cooldownMs = 1500;
      this.initialWidth = window.innerWidth;
      this.initialHeight = window.innerHeight;
      this.initialChromeW = 0;
      this.initialChromeH = 0;
      this.fullscreenRequested = false;
      this.ignoreNextFullscreenExit = false;
      this._watchTimer = null;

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

      // Continuous 700ms watchdog: catches Android Floating Window, background ChatGPT tap (!hasFocus), and desktop DevTools jump!
      this._watchTimer = setInterval(() => {
        if (!this.active) return;
        // Don't stack rapid repeat strikes while blackout shield warning is already displayed
        const shieldEl = document.getElementById("shieldOverlay");
        if (shieldEl && !shieldEl.classList.contains("hidden")) return;

        // 1. Floating window / Pop-up view check (even if browser never minimized!)
        const floatReason = isFloatingOrSplitWindow();
        if (floatReason) {
          this._flashBlackout();
          this._recordStrike("floating_window", floatReason, "high");
          return;
        }

        // 2. Active focus watchdog (catches tapping ChatGPT/Google behind a floating window!)
        if (document.hidden || !document.hasFocus()) {
          this._flashBlackout();
          this._recordStrike("focus_lost", "Окно теста потеряло фокус (плавающее окно / другое приложение)", "high");
          return;
        }

        // 3. Desktop docked DevTools sudden jump (delta from baseline — zero false positives on sidebars)
        if (window.screen && window.screen.width >= 900 && (navigator.maxTouchPoints || 0) === 0) {
          const curW = Math.max(0, (window.outerWidth || window.innerWidth) - window.innerWidth);
          const curH = Math.max(0, (window.outerHeight || window.innerHeight) - window.innerHeight);
          if ((curW - this.initialChromeW) > 190 || (curH - this.initialChromeH) > 210) {
            this._recordStrike("devtools_open", "Открыта панель разработчика (DevTools)", "high");
          }
        }
      }, 700);

      this.tryEnterFullscreen();
    }

    stop() {
      this.active = false;
      if (this._watchTimer) {
        clearInterval(this._watchTimer);
        this._watchTimer = null;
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
      if (el && el.requestFullscreen && !document.fullscreenElement && window.innerWidth >= 768) {
        el.requestFullscreen().then(() => {
          this.fullscreenRequested = true;
        }).catch(() => {
          this.fullscreenRequested = false;
        });
      }
    }

    _flashBlackout() {
      const shield = document.getElementById("shieldOverlay");
      if (shield) shield.classList.remove("hidden");
    }

    // External strike hook (used by Attention Tap Check when student fails to tap in time)
    triggerExternalViolation(code, label) {
      if (!this.active) return;
      this.lastStrikeAt = 0; // allow immediate recording
      this._recordStrike(code, label, "high");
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
        this._flashBlackout();
        this._recordStrike("tab_switch", "Свернул браузер / переключился на другое приложение", "high");
      }
    }

    _handleBlur() {
      if (!this.active) return;
      setTimeout(() => {
        if (!this.active) return;
        if (!document.hasFocus()) {
          this._flashBlackout();
          this._recordStrike("window_blur", "Потеря фокуса (переход в другое окно / плавающее окно / нейросеть)", "high");
        }
      }, 100);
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
      if (e.touches && e.touches.length >= 3) {
        e.preventDefault();
        this._flashBlackout();
        this._recordStrike("mobile_screenshot_gesture", "Жест 3 пальцами (попытка скриншота)", "high");
      }
    }

    _handleResize() {
      if (!this.active) return;
      const floatReason = isFloatingOrSplitWindow();
      if (floatReason) {
        this._flashBlackout();
        this._recordStrike("floating_window", floatReason, "high");
        return;
      }
      const w = window.innerWidth;
      const h = window.innerHeight;
      const rotated = Math.abs(w - this.initialHeight) < 90 && Math.abs(h - this.initialWidth) < 90;
      if (rotated) {
        this.initialWidth = w;
        this.initialHeight = h;
        return;
      }
      if (h > this.initialHeight) this.initialHeight = h;
      if (w > this.initialWidth) this.initialWidth = w;

      if (this.initialWidth >= 500 && w < this.initialWidth * 0.78) {
        this._flashBlackout();
        this._recordStrike("split_screen", "Сжатие окна / плавающее окно или разделение экрана", "high");
        return;
      }
      const activeTag = document.activeElement ? document.activeElement.tagName : "";
      if (activeTag !== "INPUT" && activeTag !== "TEXTAREA" && this.initialHeight >= 520 && h < this.initialHeight * 0.70) {
        this._flashBlackout();
        this._recordStrike("mobile_split_screen", "Плавающее окно / разделение экрана на телефоне", "high");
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

      if (k === "printscreen" || (e.metaKey && e.shiftKey && ["s", "3", "4", "5"].includes(k)) || (e.ctrlKey && e.shiftKey && k === "s")) {
        e.preventDefault();
        this._flashBlackout();
        this._poisonClipboard();
        this._recordStrike("screenshot", "Попытка сделать скриншот экрана", "high");
        return;
      }
      if (
        k === "f12" ||
        (ctrl && e.shiftKey && ["i", "j", "c", "k"].includes(k)) ||
        (ctrl && ["u", "p", "s", "f", "g"].includes(k))
      ) {
        e.preventDefault();
        this._recordStrike("devtools_hotkey", "Попытка открыть консоль / печать / поиск", "high");
        return;
      }
      if (ctrl && ["c", "v", "x", "a"].includes(k)) {
        e.preventDefault();
        this._recordStrike("copy_hotkey", "Попытка копирования горячей клавишей", "medium");
      }
    }

    _handleKeyUp(e) {
      if (!this.active) return;
      if ((e.key || "").toLowerCase() === "printscreen") {
        this._flashBlackout();
        this._poisonClipboard();
        this._recordStrike("screenshot", "Нажата клавиша PrintScreen", "high");
      }
    }

    _poisonClipboard() {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText("Скриншоты теста запрещены. Нарушение зафиксировано.").catch(() => {});
        }
      } catch (_) {}
    }

    getViolations() {
      return this.violations.slice();
    }
  }

  AntiCheatEngine.checkFloatingWindow = isFloatingOrSplitWindow;
  Object.freeze(AntiCheatEngine.prototype);
  global.AntiCheatEngine = Object.freeze(AntiCheatEngine);
})(window);
