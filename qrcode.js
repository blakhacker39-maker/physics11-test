// ISO/IEC 18004 QR Code SVG & Canvas Generator (Byte mode, EC Level L, Versions 1..25, up to 1273 UTF-8 bytes)
(function (global) {
  "use strict";

  // [version]: [totalCodewords, ecPerBlock, g1Blocks, g1Data, g2Blocks, g2Data, alignPositions]
  const VINFO = {
    1:  [26,   7,  1, 19,  0, 0,   []],
    2:  [44,  10,  1, 34,  0, 0,   [6, 18]],
    3:  [70,  15,  1, 55,  0, 0,   [6, 22]],
    4:  [100, 20,  1, 80,  0, 0,   [6, 26]],
    5:  [134, 26,  1, 108, 0, 0,   [6, 30]],
    6:  [172, 18,  2, 68,  0, 0,   [6, 34]],
    7:  [196, 20,  2, 78,  0, 0,   [6, 22, 38]],
    8:  [242, 24,  2, 97,  0, 0,   [6, 24, 42]],
    9:  [292, 30,  2, 116, 0, 0,   [6, 26, 46]],
    10: [346, 18,  2, 68,  2, 69,  [6, 28, 50]],
    11: [404, 20,  4, 81,  0, 0,   [6, 30, 54]],
    12: [466, 24,  2, 92,  2, 93,  [6, 32, 58]],
    13: [532, 26,  4, 107, 0, 0,   [6, 34, 62]],
    14: [581, 30,  3, 115, 1, 116, [6, 26, 46, 66]],
    15: [655, 22,  5, 87,  1, 88,  [6, 26, 48, 70]],
    16: [733, 24,  5, 98,  1, 99,  [6, 26, 50, 74]],
    17: [815, 28,  1, 107, 5, 108, [6, 30, 54, 78]],
    18: [901, 30,  5, 120, 1, 121, [6, 30, 56, 82]],
    19: [991, 28,  3, 113, 4, 114, [6, 30, 58, 86]],
    20: [1085, 28, 3, 107, 5, 108, [6, 34, 62, 90]],
    21: [1156, 28, 4, 116, 4, 117, [6, 28, 50, 72, 94]],
    22: [1258, 28, 2, 111, 7, 112, [6, 26, 50, 74, 98]],
    23: [1364, 30, 4, 121, 5, 122, [6, 30, 54, 78, 102]],
    24: [1474, 30, 6, 117, 4, 118, [6, 28, 54, 80, 106]],
    25: [1588, 26, 8, 106, 4, 107, [6, 32, 58, 84, 110]]
  };

  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      EXP[i] = x;
      LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
  })();

  function gfMul(a, b) {
    return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]];
  }

  function rsGenerator(deg) {
    let poly = [1];
    for (let i = 0; i < deg; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsRemainder(data, ecLen) {
    const gen = rsGenerator(ecLen);
    const res = new Uint8Array(ecLen);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ res[0];
      for (let j = 0; j < ecLen - 1; j++) res[j] = res[j + 1];
      res[ecLen - 1] = 0;
      for (let j = 0; j < ecLen; j++) res[j] ^= gfMul(gen[j + 1], factor);
    }
    return res;
  }

  function pickVersion(byteLen) {
    for (let v = 1; v <= 25; v++) {
      const info = VINFO[v];
      const dataCap = info[2] * info[3] + info[4] * info[5];
      const countBits = v <= 9 ? 8 : 16;
      if (4 + countBits + byteLen * 8 <= dataCap * 8) return v;
    }
    return -1;
  }

  function encodeData(bytes, version) {
    const info = VINFO[version];
    const dataCap = info[2] * info[3] + info[4] * info[5];
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
    };

    pushBits(0b0100, 4);
    pushBits(bytes.length, version <= 9 ? 8 : 16);
    for (let i = 0; i < bytes.length; i++) pushBits(bytes[i], 8);

    const maxBits = dataCap * 8;
    const term = Math.min(4, maxBits - bits.length);
    for (let i = 0; i < term; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const cw = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      cw.push(b);
    }
    const padBytes = [0xec, 0x11];
    let pIdx = 0;
    while (cw.length < dataCap) {
      cw.push(padBytes[pIdx % 2]);
      pIdx++;
    }

    const ecPer = info[1];
    const blocks = [];
    const ecs = [];
    let offset = 0;
    for (let i = 0; i < info[2]; i++) {
      const blk = cw.slice(offset, offset + info[3]);
      offset += info[3];
      blocks.push(blk);
      ecs.push(rsRemainder(blk, ecPer));
    }
    for (let i = 0; i < info[4]; i++) {
      const blk = cw.slice(offset, offset + info[5]);
      offset += info[5];
      blocks.push(blk);
      ecs.push(rsRemainder(blk, ecPer));
    }

    const finalCw = [];
    const maxDataLen = Math.max(info[3], info[5]);
    for (let i = 0; i < maxDataLen; i++) {
      for (let b = 0; b < blocks.length; b++) {
        if (i < blocks[b].length) finalCw.push(blocks[b][i]);
      }
    }
    for (let i = 0; i < ecPer; i++) {
      for (let b = 0; b < ecs.length; b++) finalCw.push(ecs[b][i]);
    }
    return finalCw;
  }

  function calcFormatBits(mask) {
    const data = (0b01 << 3) | mask;
    let rem = data;
    for (let i = 0; i < 10; i++) rem = (rem << 1) ^ (((rem >>> 9) & 1) * 0x537);
    return ((data << 10) | rem) ^ 0x5412;
  }

  function calcVersionBits(version) {
    let rem = version;
    for (let i = 0; i < 12; i++) rem = (rem << 1) ^ (((rem >>> 11) & 1) * 0x1f25);
    return (version << 12) | rem;
  }

  function buildMatrix(text) {
    const bytes = new TextEncoder().encode(text);
    const version = pickVersion(bytes.length);
    if (version < 0) return null;

    const size = version * 4 + 17;
    const mod = Array.from({ length: size }, () => new Int8Array(size));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    const setFunc = (r, c, val) => {
      if (r >= 0 && r < size && c >= 0 && c < size) {
        mod[r][c] = val ? 1 : 0;
        isFunc[r][c] = 1;
      }
    };

    const drawFinder = (r0, c0) => {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr, c = c0 + dc;
          if (r < 0 || r >= size || c < 0 || c >= size) continue;
          const dist = Math.max(Math.abs(dr - 3), Math.abs(dc - 3));
          setFunc(r, c, dist !== 2 && dist !== 4);
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    for (let i = 8; i < size - 8; i++) {
      setFunc(6, i, i % 2 === 0);
      setFunc(i, 6, i % 2 === 0);
    }

    const aligns = VINFO[version][6];
    for (let i = 0; i < aligns.length; i++) {
      for (let j = 0; j < aligns.length; j++) {
        const r0 = aligns[i], c0 = aligns[j];
        if ((i === 0 && j === 0) || (i === 0 && j === aligns.length - 1) || (i === aligns.length - 1 && j === 0)) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            setFunc(r0 + dr, c0 + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
          }
        }
      }
    }

    setFunc(size - 8, 8, 1);
    for (let i = 0; i <= 8; i++) {
      if (i !== 6) { setFunc(8, i, 0); setFunc(i, 8, 0); }
    }
    for (let i = 0; i < 8; i++) {
      setFunc(8, size - 1 - i, 0);
      if (i < 7) setFunc(size - 1 - i, 8, 0);
    }

    if (version >= 7) {
      const vbits = calcVersionBits(version);
      for (let i = 0; i < 18; i++) {
        const bit = (vbits >>> i) & 1;
        const a = Math.floor(i / 3), b = (i % 3) + size - 11;
        setFunc(a, b, bit);
        setFunc(b, a, bit);
      }
    }

    const codewords = encodeData(bytes, version);
    let bitIdx = 0;
    const totalBits = codewords.length * 8;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      const upward = (((right + 1) & 2) === 0);
      for (let vert = 0; vert < size; vert++) {
        const r = upward ? size - 1 - vert : vert;
        for (let j = 0; j < 2; j++) {
          const c = right - j;
          if (!isFunc[r][c]) {
            let bit = 0;
            if (bitIdx < totalBits) {
              bit = (codewords[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1;
            }
            mod[r][c] = bit;
            bitIdx++;
          }
        }
      }
    }

    const mask = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!isFunc[r][c] && ((r + c) % 2 === 0)) {
          mod[r][c] ^= 1;
        }
      }
    }

    const fbits = calcFormatBits(mask);
    for (let i = 0; i <= 5; i++) mod[8][i] = (fbits >>> (14 - i)) & 1;
    mod[8][7] = (fbits >>> 8) & 1;
    mod[8][8] = (fbits >>> 7) & 1;
    mod[7][8] = (fbits >>> 6) & 1;
    for (let i = 9; i < 15; i++) mod[14 - i][8] = (fbits >>> (14 - i)) & 1;
    for (let i = 0; i < 8; i++) mod[8][size - 1 - i] = (fbits >>> i) & 1;
    for (let i = 0; i < 7; i++) mod[size - 1 - i][8] = (fbits >>> (14 - i)) & 1;

    return mod;
  }

  function toSvg(text, quietZone) {
    const qz = quietZone === undefined ? 4 : quietZone;
    const m = buildMatrix(text);
    if (!m) return null;
    const size = m.length;
    const total = size + qz * 2;
    let d = "";
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (m[r][c]) d += `M${c + qz},${r + qz}h1v1h-1z`;
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#ffffff"/><path d="${d}" fill="#0f172a"/></svg>`;
  }

  function toCanvasDataUrl(text, pxSize, quietZone) {
    const qz = quietZone === undefined ? 4 : quietZone;
    const m = buildMatrix(text);
    if (!m) return null;
    const size = m.length;
    const total = size + qz * 2;
    const scale = Math.max(4, Math.floor((pxSize || 512) / total));
    const dim = total * scale;
    const cvs = document.createElement("canvas");
    cvs.width = dim;
    cvs.height = dim;
    const ctx = cvs.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, dim, dim);
    ctx.fillStyle = "#000000";
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (m[r][c]) ctx.fillRect((c + qz) * scale, (r + qz) * scale, scale, scale);
      }
    }
    return cvs.toDataURL("image/png");
  }

  global.MiniQR = { toSvg, toCanvasDataUrl, buildMatrix };
})(window);
