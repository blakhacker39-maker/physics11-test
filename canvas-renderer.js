// HiDPI Canvas renderer for anti-copy/anti-OCR question prompts, options, and 12 physics diagrams
(function (global) {
  "use strict";

  function wrapLines(ctx, text, maxWidth) {
    const words = String(text).split(/\s+/);
    const lines = [];
    let current = "";
    for (const w of words) {
      const test = current ? current + " " + w : w;
      if (ctx.measureText(test).width > maxWidth && current) {
        lines.push(current);
        current = w;
      } else {
        current = test;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function drawAntiOcrLayer(ctx, w, h, watermarkText, seed) {
    // Subtle wave lines + sparse micro-dots (easy for human eye, disrupts naive OCR/screenshot bots)
    let s = seed || 1337;
    function rnd() {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    }

    ctx.save();
    ctx.strokeStyle = "rgba(129, 140, 248, 0.08)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      const yBase = (h / 5) * (i + 1);
      for (let x = 0; x <= w; x += 24) {
        const y = yBase + Math.sin(x * 0.025 + i * 1.7 + rnd() * 0.4) * 5;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    ctx.fillStyle = "rgba(148, 163, 184, 0.09)";
    const dots = Math.min(70, Math.floor((w * h) / 1400));
    for (let i = 0; i < dots; i++) {
      ctx.fillRect(rnd() * w, rnd() * h, 1.5, 1.5);
    }

    // Diagonal personalized watermark (ФИО + Класс + Время)
    if (watermarkText) {
      ctx.translate(w / 2, h / 2);
      ctx.rotate(-0.24);
      ctx.font = '600 13px system-ui, -apple-system, "Segoe UI", sans-serif';
      ctx.fillStyle = "rgba(148, 163, 184, 0.11)";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      const stepX = 240;
      const stepY = 58;
      for (let y = -h; y <= h; y += stepY) {
        for (let x = -w; x <= w; x += stepX) {
          ctx.fillText(watermarkText, x + ((y / stepY) % 2 ? 90 : 0), y);
        }
      }
    }
    ctx.restore();
  }

  function renderTextCanvas(canvas, text, opts) {
    const o = Object.assign({
      width: 720,
      fontSize: 16,
      fontWeight: "600",
      lineHeight: 1.45,
      padX: 14,
      padY: 12,
      color: "#f1f5f9",
      bg: null,
      watermark: "",
      seed: 42
    }, opts || {});

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const cssW = Math.max(220, Math.round(o.width));
    const tmpCtx = canvas.getContext("2d");
    const fontStr = `${o.fontWeight} ${o.fontSize}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
    tmpCtx.font = fontStr;
    const lines = wrapLines(tmpCtx, text, cssW - o.padX * 2);
    const lh = Math.round(o.fontSize * o.lineHeight);
    const cssH = Math.max(36, lines.length * lh + o.padY * 2);

    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.width = cssW + "px";
    canvas.style.height = cssH + "px";

    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);

    if (o.bg) {
      ctx.fillStyle = o.bg;
      ctx.fillRect(0, 0, cssW, cssH);
    } else {
      ctx.clearRect(0, 0, cssW, cssH);
    }

    drawAntiOcrLayer(ctx, cssW, cssH, o.watermark, o.seed);

    ctx.font = fontStr;
    ctx.fillStyle = o.color;
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    lines.forEach((line, idx) => {
      // Micro vertical jitter (±0.4px) imperceptible to humans, disrupts exact-grid OCR
      const dy = ((idx * 7 + o.seed) % 3 - 1) * 0.35;
      ctx.fillText(line, o.padX, o.padY + idx * lh + dy);
    });
  }

  // ==================== 12 Physics Diagrams ====================
  function drawAxes(ctx, ox, oy, w, h, xLabel, yLabel) {
    ctx.strokeStyle = "#94a3b8";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    // X axis
    ctx.moveTo(ox - 10, oy);
    ctx.lineTo(ox + w, oy);
    // Y axis
    ctx.moveTo(ox, oy + h / 2);
    ctx.lineTo(ox, oy - h / 2 - 8);
    ctx.stroke();

    // Arrows
    ctx.fillStyle = "#94a3b8";
    ctx.beginPath();
    ctx.moveTo(ox + w + 6, oy);
    ctx.lineTo(ox + w - 3, oy - 4);
    ctx.lineTo(ox + w - 3, oy + 4);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(ox, oy - h / 2 - 14);
    ctx.lineTo(ox - 4, oy - h / 2 - 5);
    ctx.lineTo(ox + 4, oy - h / 2 - 5);
    ctx.fill();

    ctx.font = "700 13px system-ui, sans-serif";
    ctx.fillStyle = "#cbd5e1";
    ctx.fillText(xLabel, ox + w - 22, oy + 16);
    ctx.fillText(yLabel, ox + 8, oy - h / 2 - 10);
  }

  function drawDiagram(ctx, diagId, x0, y0, w, h) {
    ctx.save();
    ctx.translate(x0, y0);

    // Subtle panel box
    ctx.fillStyle = "#080f24";
    ctx.strokeStyle = "rgba(129, 140, 248, 0.3)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(0, 0, w, h, 10);
    ctx.fill();
    ctx.stroke();

    if (diagId === "osc_graph_1") {
      // x(t) cosine with A = 6 см, T = 0.4 с
      const ox = 56, oy = h / 2 + 4, gw = w - 90, gh = h - 54;
      // Grid
      ctx.strokeStyle = "rgba(148, 163, 184, 0.14)";
      ctx.lineWidth = 1;
      for (let i = 1; i <= 8; i++) {
        const gx = ox + (gw * i) / 8;
        ctx.beginPath(); ctx.moveTo(gx, oy - gh / 2); ctx.lineTo(gx, oy + gh / 2); ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(ox, oy - gh * 0.42); ctx.lineTo(ox + gw, oy - gh * 0.42);
      ctx.moveTo(ox, oy + gh * 0.42); ctx.lineTo(ox + gw, oy + gh * 0.42);
      ctx.stroke();

      drawAxes(ctx, ox, oy, gw, gh, "t, с", "x, см");

      // Cosine curve: 2 full periods across gw (0 to 0.8 s, T = 0.4 s)
      ctx.strokeStyle = "#22d3ee";
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      const amp = gh * 0.42;
      for (let px = 0; px <= gw; px++) {
        const t = (px / gw) * 0.8;
        const y = oy - amp * Math.cos((2 * Math.PI * t) / 0.4);
        if (px === 0) ctx.moveTo(ox + px, y);
        else ctx.lineTo(ox + px, y);
      }
      ctx.stroke();

      // Ticks
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "600 12px system-ui, sans-serif";
      ctx.fillText("6", ox - 18, oy - amp + 4);
      ctx.fillText("−6", ox - 24, oy + amp + 4);
      ctx.fillText("0", ox - 14, oy + 14);
      [["0,2", 2], ["0,4", 4], ["0,6", 6], ["0,8", 8]].forEach(([lbl, step]) => {
        ctx.fillText(lbl, ox + (gw * step) / 8 - 10, oy + 16);
      });
    } else if (diagId === "pendulum_compare") {
      // Two pendulums: (l, 2m) and (4l, m)
      const topY = 24;
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(40, topY); ctx.lineTo(w - 40, topY); ctx.stroke();

      const x1 = w * 0.32, x2 = w * 0.68;
      const len1 = 44, len2 = 122;

      // Pendulum 1
      ctx.strokeStyle = "#cbd5e1"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x1, topY); ctx.lineTo(x1 + 12, topY + len1); ctx.stroke();
      ctx.fillStyle = "#38bdf8";
      ctx.beginPath(); ctx.arc(x1 + 12, topY + len1 + 14, 15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#061326"; ctx.font = "800 12px system-ui"; ctx.textAlign = "center";
      ctx.fillText("2m", x1 + 12, topY + len1 + 18);

      // Pendulum 2
      ctx.strokeStyle = "#cbd5e1"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x2, topY); ctx.lineTo(x2 + 22, topY + len2); ctx.stroke();
      ctx.fillStyle = "#a78bfa";
      ctx.beginPath(); ctx.arc(x2 + 22, topY + len2 + 11, 11, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#0f0726"; ctx.font = "800 12px system-ui";
      ctx.fillText("m", x2 + 22, topY + len2 + 15);

      // Labels
      ctx.fillStyle = "#e2e8f0"; ctx.font = "700 13px system-ui"; ctx.textAlign = "left";
      ctx.fillText("Маятник 1: длина l", x1 - 44, topY + len1 + 48);
      ctx.fillText("Маятник 2: длина 4l", x2 - 48, topY + len2 + 38);
    } else if (diagId === "energy_graph") {
      // Wп(t) oscillating between 0 and 0.8 Дж (sin² / cos² shape)
      const ox = 56, baseY = h - 32, gw = w - 90, gh = h - 56;
      ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ox, baseY); ctx.lineTo(ox + gw, baseY);
      ctx.moveTo(ox, baseY); ctx.lineTo(ox, baseY - gh);
      ctx.stroke();

      // Dashed max line 0.8 Дж and 0.2 Дж
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = "rgba(251, 191, 36, 0.5)";
      const yMax = baseY - gh * 0.82;
      const y02 = baseY - gh * 0.205;
      ctx.beginPath();
      ctx.moveTo(ox, yMax); ctx.lineTo(ox + gw, yMax);
      ctx.moveTo(ox, y02); ctx.lineTo(ox + gw, y02);
      ctx.stroke();
      ctx.setLineDash([]);

      // Curve Wп = 0.8 * cos²(ωt)
      ctx.strokeStyle = "#34d399"; ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let px = 0; px <= gw; px++) {
        const theta = (px / gw) * Math.PI * 2.5;
        const val = Math.pow(Math.cos(theta), 2);
        const y = baseY - val * gh * 0.82;
        if (px === 0) ctx.moveTo(ox + px, y);
        else ctx.lineTo(ox + px, y);
      }
      ctx.stroke();

      ctx.fillStyle = "#e2e8f0"; ctx.font = "700 12px system-ui";
      ctx.fillText("Wп, Дж", ox + 6, baseY - gh + 10);
      ctx.fillText("t", ox + gw - 6, baseY + 16);
      ctx.fillText("0,8", ox - 28, yMax + 4);
      ctx.fillText("0,2", ox - 28, y02 + 4);
      ctx.fillText("0", ox - 14, baseY + 4);
    } else if (diagId === "resonance_curves") {
      // 3 resonance curves peaking at ω0
      const ox = 48, baseY = h - 30, gw = w - 80, gh = h - 52;
      ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ox, baseY); ctx.lineTo(ox + gw, baseY);
      ctx.moveTo(ox, baseY); ctx.lineTo(ox, baseY - gh);
      ctx.stroke();

      const peakX = ox + gw * 0.48;
      ctx.setLineDash([4, 4]);
      ctx.strokeStyle = "rgba(148, 163, 184, 0.4)";
      ctx.beginPath(); ctx.moveTo(peakX, baseY); ctx.lineTo(peakX, baseY - gh * 0.92); ctx.stroke();
      ctx.setLineDash([]);

      const curves = [
        { damp: 0.14, scale: 0.90, color: "#22d3ee", label: "1" },
        { damp: 0.28, scale: 0.56, color: "#a78bfa", label: "2" },
        { damp: 0.50, scale: 0.30, color: "#fbbf24", label: "3" }
      ];
      curves.forEach((c) => {
        ctx.strokeStyle = c.color; ctx.lineWidth = 2.5;
        ctx.beginPath();
        for (let px = 4; px <= gw; px++) {
          const r = px / (gw * 0.48); // ω / ω0
          const denom = Math.sqrt(Math.pow(1 - r * r, 2) + Math.pow(2 * c.damp * r, 2));
          const val = (2 * c.damp) / denom;
          const y = baseY - Math.min(val, 1.05) * gh * c.scale;
          if (px === 4) ctx.moveTo(ox + px, y);
          else ctx.lineTo(ox + px, y);
        }
        ctx.stroke();
        ctx.fillStyle = c.color; ctx.font = "800 13px system-ui";
        ctx.fillText(c.label, peakX + 8, baseY - gh * c.scale + 4);
      });

      ctx.fillStyle = "#e2e8f0"; ctx.font = "700 12px system-ui";
      ctx.fillText("A", ox + 8, baseY - gh + 10);
      ctx.fillText("ω", ox + gw - 10, baseY + 16);
      ctx.fillText("ω₀", peakX - 6, baseY + 16);
    } else if (diagId === "wave_snapshot") {
      // Wave snapshot y(x), wavelength λ = 4 м
      const ox = 52, oy = h / 2 + 4, gw = w - 84, gh = h - 54;
      ctx.strokeStyle = "rgba(148, 163, 184, 0.14)"; ctx.lineWidth = 1;
      for (let i = 1; i <= 8; i++) {
        const gx = ox + (gw * i) / 8;
        ctx.beginPath(); ctx.moveTo(gx, oy - gh / 2); ctx.lineTo(gx, oy + gh / 2); ctx.stroke();
      }
      drawAxes(ctx, ox, oy, gw, gh, "x, м", "y");

      // 2 wavelengths across 8 m (λ = 4 m)
      ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2.6;
      const amp = gh * 0.38;
      ctx.beginPath();
      for (let px = 0; px <= gw; px++) {
        const xVal = (px / gw) * 8;
        const y = oy - amp * Math.sin((2 * Math.PI * xVal) / 4);
        if (px === 0) ctx.moveTo(ox + px, y);
        else ctx.lineTo(ox + px, y);
      }
      ctx.stroke();

      ctx.fillStyle = "#e2e8f0"; ctx.font = "600 12px system-ui";
      [2, 4, 6, 8].forEach((m) => {
        ctx.fillText(String(m), ox + (gw * m) / 8 - 4, oy + 16);
      });
      ctx.fillStyle = "#fde68a"; ctx.font = "700 12px system-ui";
      ctx.fillText("v = 12 м/с →", ox + gw - 88, oy - gh / 2 + 6);
    } else if (diagId === "lc_circuit") {
      // LC circuit schematic with charged capacitor (+q0 / -q0) and coil L
      const cx = w / 2, cy = h / 2;
      const bw = Math.min(240, w - 100), bh = 88;
      const left = cx - bw / 2, right = cx + bw / 2, top = cy - bh / 2, bot = cy + bh / 2;

      ctx.strokeStyle = "#cbd5e1"; ctx.lineWidth = 2.4;
      // Top & bottom wires
      ctx.beginPath();
      ctx.moveTo(left, top); ctx.lineTo(right, top);
      ctx.moveTo(left, bot); ctx.lineTo(right, bot);
      // Left capacitor leads
      ctx.moveTo(left, top); ctx.lineTo(left, cy - 10);
      ctx.moveTo(left, cy + 10); ctx.lineTo(left, bot);
      ctx.stroke();

      // Capacitor plates
      ctx.strokeStyle = "#22d3ee"; ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(left - 22, cy - 10); ctx.lineTo(left + 22, cy - 10);
      ctx.moveTo(left - 22, cy + 10); ctx.lineTo(left + 22, cy + 10);
      ctx.stroke();

      // Coil L on right
      ctx.strokeStyle = "#a78bfa"; ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(right, top); ctx.lineTo(right, top + 14);
      for (let i = 0; i < 4; i++) {
        ctx.arc(right, top + 21 + i * 14, 7, -Math.PI / 2, Math.PI / 2, false);
      }
      ctx.lineTo(right, bot);
      ctx.stroke();

      // Labels
      ctx.fillStyle = "#f87171"; ctx.font = "800 14px system-ui";
      ctx.fillText("+ + +", left - 18, cy - 18);
      ctx.fillStyle = "#60a5fa";
      ctx.fillText("− − −", left - 18, cy + 28);
      ctx.fillStyle = "#e2e8f0"; ctx.font = "700 14px system-ui";
      ctx.fillText("C (q = q₀)", left - 82, cy + 5);
      ctx.fillText("L (I = ?)", right + 18, cy + 5);
    } else if (diagId === "ac_wave") {
      // u(t) sine wave with U0 = 100 В on R = 50 Ом
      const ox = 56, oy = h / 2 + 4, gw = w - 90, gh = h - 54;
      drawAxes(ctx, ox, oy, gw, gh, "t, мс", "u, В");
      const amp = gh * 0.42;

      ctx.setLineDash([4, 4]); ctx.strokeStyle = "rgba(148,163,184,0.35)";
      ctx.beginPath();
      ctx.moveTo(ox, oy - amp); ctx.lineTo(ox + gw, oy - amp);
      ctx.moveTo(ox, oy + amp); ctx.lineTo(ox + gw, oy + amp);
      ctx.stroke(); ctx.setLineDash([]);

      ctx.strokeStyle = "#fbbf24"; ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let px = 0; px <= gw; px++) {
        const y = oy - amp * Math.sin((px / gw) * Math.PI * 4);
        if (px === 0) ctx.moveTo(ox + px, y);
        else ctx.lineTo(ox + px, y);
      }
      ctx.stroke();

      ctx.fillStyle = "#fde68a"; ctx.font = "700 12px system-ui";
      ctx.fillText("100", ox - 32, oy - amp + 4);
      ctx.fillText("−100", ox - 38, oy + amp + 4);
      ctx.fillText("R = 50 Ом", ox + gw - 74, oy - gh / 2 + 6);
    } else if (diagId === "transformer_diag") {
      // Core + N1=600, U1=220В -> N2=150, U2=?
      const cx = w / 2, cy = h / 2;
      const cw = 120, ch = 96;
      ctx.strokeStyle = "#64748b"; ctx.lineWidth = 10;
      ctx.strokeRect(cx - cw / 2, cy - ch / 2, cw, ch);

      // Left coils (more turns)
      ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2.6;
      for (let i = 0; i < 6; i++) {
        const y = cy - 34 + i * 13;
        ctx.beginPath(); ctx.moveTo(cx - cw / 2 - 10, y); ctx.lineTo(cx - cw / 2 + 10, y + 4); ctx.stroke();
      }
      // Right coils (fewer turns)
      ctx.strokeStyle = "#34d399"; ctx.lineWidth = 2.6;
      for (let i = 0; i < 3; i++) {
        const y = cy - 22 + i * 20;
        ctx.beginPath(); ctx.moveTo(cx + cw / 2 - 10, y); ctx.lineTo(cx + cw / 2 + 10, y + 4); ctx.stroke();
      }

      ctx.fillStyle = "#e2e8f0"; ctx.font = "700 13px system-ui";
      ctx.fillText("U₁ = 220 В", cx - cw / 2 - 96, cy - 8);
      ctx.fillText("N₁ = 600", cx - cw / 2 - 96, cy + 14);
      ctx.fillStyle = "#a7f3d0";
      ctx.fillText("U₂ = ?", cx + cw / 2 + 20, cy - 8);
      ctx.fillText("N₂ = 150", cx + cw / 2 + 20, cy + 14);
    } else if (diagId === "power_grid") {
      // Generator -> [ X ] -> ЛЭП -> Пониж. тр-р -> Дом
      const cy = h / 2;
      const boxes = [
        { txt: "Генератор\n10–20 кВ", col: "#38bdf8" },
        { txt: "Узел X\n( ? )", col: "#f59e0b" },
        { txt: "ЛЭП\n110–1150 кВ", col: "#a78bfa" },
        { txt: "Потребитель\n220/380 В", col: "#34d399" }
      ];
      const pad = 16, gap = 22;
      const bw = Math.floor((w - pad * 2 - gap * 3) / 4);
      const bh = 62;
      boxes.forEach((b, i) => {
        const bx = pad + i * (bw + gap);
        ctx.fillStyle = "rgba(30, 41, 59, 0.9)";
        ctx.strokeStyle = b.col; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.roundRect(bx, cy - bh / 2, bw, bh, 9); ctx.fill(); ctx.stroke();

        ctx.fillStyle = b.col; ctx.font = "700 11.5px system-ui"; ctx.textAlign = "center";
        const parts = b.txt.split("\n");
        ctx.fillText(parts[0], bx + bw / 2, cy - 6);
        ctx.fillStyle = "#e2e8f0"; ctx.font = "600 11px system-ui";
        ctx.fillText(parts[1], bx + bw / 2, cy + 14);

        if (i < boxes.length - 1) {
          ctx.strokeStyle = "#94a3b8"; ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(bx + bw + 3, cy); ctx.lineTo(bx + bw + gap - 4, cy);
          ctx.stroke();
          ctx.fillStyle = "#94a3b8";
          ctx.beginPath();
          ctx.moveTo(bx + bw + gap - 2, cy);
          ctx.lineTo(bx + bw + gap - 9, cy - 4);
          ctx.lineTo(bx + bw + gap - 9, cy + 4);
          ctx.fill();
        }
      });
      ctx.textAlign = "left";
    } else if (diagId === "em_scale") {
      // EM spectrum bands increasing frequency left -> right
      const bands = [
        { name: "Радио", col: "#475569" },
        { name: "ИК", col: "#ef4444" },
        { name: "Видимый", col: "#10b981" },
        { name: " ? ", col: "#f59e0b" },
        { name: "Рентген", col: "#6366f1" },
        { name: "Гамма", col: "#a855f7" }
      ];
      const pad = 16, bw = (w - pad * 2) / bands.length, bh = 54, by = h / 2 - 24;
      bands.forEach((b, i) => {
        const bx = pad + i * bw;
        ctx.fillStyle = b.col;
        ctx.fillRect(bx, by, bw - 2, bh);
        ctx.fillStyle = "#ffffff";
        ctx.font = b.name === " ? " ? "800 18px system-ui" : "700 11.5px system-ui";
        ctx.textAlign = "center";
        ctx.fillText(b.name, bx + (bw - 2) / 2, by + bh / 2 + 5);
      });
      ctx.fillStyle = "#cbd5e1"; ctx.font = "700 12px system-ui"; ctx.textAlign = "center";
      ctx.fillText("Рост частоты ν  ⟶    (уменьшение длины волны λ)", w / 2, by + bh + 26);
      ctx.textAlign = "left";
    } else if (diagId === "refraction_wave") {
      // Vacuum (λ=600 нм, n=1) -> Glass (n=1.5, λn=?)
      const midX = w * 0.46;
      ctx.fillStyle = "rgba(56, 189, 248, 0.14)";
      ctx.fillRect(midX, 8, w - midX - 8, h - 16);
      ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(midX, 8); ctx.lineTo(midX, h - 8); ctx.stroke();

      // Wave left (longer λ)
      const cy = h / 2 + 8;
      ctx.strokeStyle = "#fb923c"; ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let x = 20; x <= midX; x++) {
        const y = cy - 22 * Math.sin((x - 20) * 0.11);
        if (x === 20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      // Wave right (shorter λn = λ/1.5)
      ctx.beginPath();
      const phaseEnd = (midX - 20) * 0.11;
      for (let x = midX; x <= w - 20; x++) {
        const y = cy - 22 * Math.sin(phaseEnd + (x - midX) * 0.165);
        if (x === midX) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.fillStyle = "#e2e8f0"; ctx.font = "700 13px system-ui";
      ctx.fillText("Вакуум (n = 1)", 24, 28);
      ctx.fillStyle = "#fdba74";
      ctx.fillText("λ = 600 нм", 24, 48);

      ctx.fillStyle = "#bae6fd";
      ctx.fillText("Стекло (n = 1,5)", midX + 16, 28);
      ctx.fillStyle = "#fde68a";
      ctx.fillText("λₙ = ?", midX + 16, 48);
    } else if (diagId === "interference_paths") {
      // S1 and S2 coherent sources converging at M
      const s1 = { x: 64, y: 42 }, s2 = { x: 64, y: h - 42 }, m = { x: w - 84, y: h / 2 - 14 };
      ctx.strokeStyle = "#38bdf8"; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(s1.x, s1.y); ctx.lineTo(m.x, m.y); ctx.stroke();
      ctx.strokeStyle = "#a78bfa"; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(s2.x, s2.y); ctx.lineTo(m.x, m.y); ctx.stroke();

      [s1, s2].forEach((pt, idx) => {
        ctx.fillStyle = idx === 0 ? "#38bdf8" : "#a78bfa";
        ctx.beginPath(); ctx.arc(pt.x, pt.y, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "#e2e8f0"; ctx.font = "700 13px system-ui";
        ctx.fillText("S" + (idx + 1), pt.x - 28, pt.y + 5);
      });

      ctx.fillStyle = "#fbbf24";
      ctx.beginPath(); ctx.arc(m.x, m.y, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fde68a"; ctx.font = "800 14px system-ui";
      ctx.fillText("M", m.x + 12, m.y + 5);

      ctx.fillStyle = "#cbd5e1"; ctx.font = "700 12.5px system-ui";
      ctx.fillText("λ = 600 нм", w / 2 - 36, 26);
      ctx.fillStyle = "#67e8f9";
      ctx.fillText("δ = d₂ − d₁ = 1500 нм", w / 2 - 64, h - 18);
    }

    ctx.restore();
  }

  function renderQuestionCanvas(canvas, questionObj, opts) {
    const o = Object.assign({
      width: 740,
      watermark: "",
      seed: 101
    }, opts || {});

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const cssW = Math.max(280, Math.round(o.width));
    const padX = 18, padY = 16;
    const fontSize = cssW < 420 ? 15.5 : 17.5;
    const lineHeight = 1.48;
    const fontStr = `700 ${fontSize}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;

    const tmpCtx = canvas.getContext("2d");
    tmpCtx.font = fontStr;
    const lines = wrapLines(tmpCtx, questionObj.q, cssW - padX * 2);
    const lh = Math.round(fontSize * lineHeight);
    const textH = lines.length * lh;

    const hasDiag = Boolean(questionObj.diag);
    const diagH = hasDiag ? (cssW < 420 ? 168 : 196) : 0;
    const diagGap = hasDiag ? 14 : 0;
    const cssH = padY * 2 + textH + diagGap + diagH;

    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.width = cssW + "px";
    canvas.style.height = cssH + "px";

    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);

    // Background gradient
    const grad = ctx.createLinearGradient(0, 0, cssW, cssH);
    grad.addColorStop(0, "#101936");
    grad.addColorStop(1, "#0b1228");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cssW, cssH);

    // Draw diagram first if present
    if (hasDiag) {
      drawDiagram(ctx, questionObj.diag, padX, padY + textH + diagGap, cssW - padX * 2, diagH);
    }

    // Draw anti-OCR layer + personalized watermark over BOTH text & diagram!
    drawAntiOcrLayer(ctx, cssW, cssH, o.watermark, o.seed);

    // Render question text
    ctx.font = fontStr;
    ctx.fillStyle = "#f8fafc";
    ctx.textBaseline = "top";
    ctx.textAlign = "left";
    lines.forEach((line, idx) => {
      const dy = ((idx * 5 + o.seed) % 3 - 1) * 0.35;
      ctx.fillText(line, padX, padY + idx * lh + dy);
    });
  }

  global.CanvasRenderer = {
    renderTextCanvas,
    renderQuestionCanvas
  };
})(window);
