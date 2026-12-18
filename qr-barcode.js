/* V-Control Studio v1.0 — Offline QR Code (ISO/IEC 18004) & Code39 Barcode SVG Generator */
(function (global) {
  'use strict';

  // --- GF(256) arithmetic for Reed-Solomon (primitive poly 0x11d) ---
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
    if (a === 0 || b === 0) return 0;
    return EXP[LOG[a] + LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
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

  function rsComputeRemainder(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const rem = new Array(ecCount).fill(0);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ rem[0];
      rem.shift();
      rem.push(0);
      for (let j = 0; j < ecCount; j++) {
        rem[j] ^= gfMul(gen[j + 1], factor);
      }
    }
    return rem;
  }

  // QR Version specs for ECC Level L (single block for v1-2, 1-2 blocks for v3-5)
  // Using ECC Level L gives generous capacity for SKU + Serial + URL payloads
  const QR_VERSIONS = [
    null,
    { size: 21, totalCodewords: 26, ecPerBlock: 7, blocks: 1, align: [] },
    { size: 25, totalCodewords: 44, ecPerBlock: 10, blocks: 1, align: [6, 18] },
    { size: 29, totalCodewords: 70, ecPerBlock: 15, blocks: 1, align: [6, 22] },
    { size: 33, totalCodewords: 100, ecPerBlock: 20, blocks: 1, align: [6, 26] },
    { size: 37, totalCodewords: 134, ecPerBlock: 26, blocks: 1, align: [6, 30] },
    { size: 41, totalCodewords: 172, ecPerBlock: 18, blocks: 2, align: [6, 34] }
  ];

  // Format info strings for ECC Level L (01) and masks 0..7
  const FORMAT_BITS_L = [
    0x77c4, 0x72f3, 0x7daa, 0x789d,
    0x662f, 0x6318, 0x6c41, 0x6976
  ];

  function encodeUTF8(str) {
    const bytes = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) {
        bytes.push(c);
      } else if (c < 0x800) {
        bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      } else {
        bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      }
    }
    return bytes;
  }

  function makeQRMatrix(text) {
    const bytes = encodeUTF8(String(text || 'V-CONTROL'));
    let version = 1;
    while (version < QR_VERSIONS.length) {
      const spec = QR_VERSIONS[version];
      const dataCap = spec.totalCodewords - spec.ecPerBlock * spec.blocks;
      // 4 bits mode + 8 bits len + 8*bytes + 4 bits terminator
      if (bytes.length + 2 <= dataCap) break;
      version++;
    }
    if (version >= QR_VERSIONS.length) {
      version = QR_VERSIONS.length - 1;
    }

    const spec = QR_VERSIONS[version];
    const size = spec.size;
    const dataCodewordsCount = spec.totalCodewords - spec.ecPerBlock * spec.blocks;
    const maxBytes = Math.min(bytes.length, dataCodewordsCount - 2);

    // Build bit stream: Mode 0100 (Byte), 8-bit length, payload bytes
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };
    pushBits(0x4, 4);
    pushBits(maxBytes, 8);
    for (let i = 0; i < maxBytes; i++) pushBits(bytes[i], 8);
    // Terminator
    const totalDataBits = dataCodewordsCount * 8;
    for (let i = 0; i < 4 && bits.length < totalDataBits; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const dataCodewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      dataCodewords.push(b);
    }
    const padBytes = [0xec, 0x11];
    let padIdx = 0;
    while (dataCodewords.length < dataCodewordsCount) {
      dataCodewords.push(padBytes[padIdx++ % 2]);
    }

    // Split into blocks & compute Reed-Solomon EC
    const blockSize = Math.floor(dataCodewordsCount / spec.blocks);
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (let b = 0; b < spec.blocks; b++) {
      const chunk = dataCodewords.slice(offset, offset + blockSize);
      offset += blockSize;
      dataBlocks.push(chunk);
      ecBlocks.push(rsComputeRemainder(chunk, spec.ecPerBlock));
    }

    // Interleave data and EC codewords
    const finalBytes = [];
    for (let i = 0; i < blockSize; i++) {
      for (let b = 0; b < spec.blocks; b++) finalBytes.push(dataBlocks[b][i]);
    }
    for (let i = 0; i < spec.ecPerBlock; i++) {
      for (let b = 0; b < spec.blocks; b++) finalBytes.push(ecBlocks[b][i]);
    }

    // Initialize matrix: -1 = empty, 0 = white, 1 = black
    const mat = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
    const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

    const setFunc = (r, c, v) => {
      if (r >= 0 && r < size && c >= 0 && c < size) {
        mat[r][c] = v ? 1 : 0;
        isFunc[r][c] = 1;
      }
    };

    // Finder patterns + separators
    const drawFinder = (r0, c0) => {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const inOuter = r >= 0 && r <= 6 && c >= 0 && c <= 6;
          const border = r === 0 || r === 6 || c === 0 || c === 6;
          const inner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          setFunc(r0 + r, c0 + c, inOuter && (border || inner) ? 1 : 0);
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Alignment patterns
    if (spec.align.length >= 2) {
      const coords = spec.align;
      for (let i = 0; i < coords.length; i++) {
        for (let j = 0; j < coords.length; j++) {
          const r0 = coords[i];
          const c0 = coords[j];
          if (isFunc[r0][c0]) continue;
          for (let r = -2; r <= 2; r++) {
            for (let c = -2; c <= 2; c++) {
              const on = Math.max(Math.abs(r), Math.abs(c)) !== 1;
              setFunc(r0 + r, c0 + c, on ? 1 : 0);
            }
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setFunc(6, i, i % 2 === 0 ? 1 : 0);
      setFunc(i, 6, i % 2 === 0 ? 1 : 0);
    }

    // Dark module + reserve format areas
    setFunc(size - 8, 8, 1);
    for (let i = 0; i < 9; i++) {
      if (!isFunc[8][i]) setFunc(8, i, 0);
      if (!isFunc[i][8]) setFunc(i, 8, 0);
    }
    for (let i = 0; i < 8; i++) {
      if (!isFunc[8][size - 1 - i]) setFunc(8, size - 1 - i, 0);
      if (!isFunc[size - 1 - i][8]) setFunc(size - 1 - i, 8, 0);
    }

    // Place data bits in zigzag
    const allBits = [];
    for (let i = 0; i < finalBytes.length; i++) {
      for (let b = 7; b >= 0; b--) allBits.push((finalBytes[i] >> b) & 1);
    }

    let bitIdx = 0;
    let upward = true;
    for (let col = size - 1; col >= 1; col -= 2) {
      if (col === 6) col = 5;
      for (let step = 0; step < size; step++) {
        const row = upward ? size - 1 - step : step;
        for (let dx = 0; dx < 2; dx++) {
          const c = col - dx;
          if (!isFunc[row][c]) {
            mat[row][c] = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
          }
        }
      }
      upward = !upward;
    }

    // Apply Mask 0 ((r + c) % 2 === 0) and write format info
    const maskId = 0;
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        if (!isFunc[r][c] && ((r + c) % 2 === 0)) {
          mat[r][c] ^= 1;
        }
      }
    }

    const fmt = FORMAT_BITS_L[maskId];
    for (let i = 0; i <= 5; i++) mat[8][i] = (fmt >> (14 - i)) & 1;
    mat[8][7] = (fmt >> 8) & 1;
    mat[8][8] = (fmt >> 7) & 1;
    mat[7][8] = (fmt >> 6) & 1;
    for (let i = 0; i <= 5; i++) mat[5 - i][8] = (fmt >> i) & 1;
    for (let i = 0; i <= 7; i++) mat[8][size - 1 - i] = (fmt >> i) & 1;
    for (let i = 0; i <= 6; i++) mat[size - 7 + i][8] = (fmt >> (14 - i)) & 1;

    return mat;
  }

  function generateQRSvg(text, fgColor, bgColor) {
    const fg = fgColor || '#0A0D12';
    const bg = bgColor || '#FFFFFF';
    const mat = makeQRMatrix(text);
    const n = mat.length;
    const quiet = 2;
    const total = n + quiet * 2;
    let rects = '';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (mat[r][c] === 1) {
          rects += `<rect x="${c + quiet}" y="${r + quiet}" width="1" height="1" fill="${fg}"/>`;
        }
      }
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="${bg}"/>${rects}</svg>`;
  }

  // --- Code 39 Barcode SVG Generator ---
  const CODE39_MAP = {
    '0': 'nnnwwnwnn', '1': 'wnnwnnnnw', '2': 'nnwwnnnnw', '3': 'wnwwnnnnn',
    '4': 'nnnwwnnnw', '5': 'wnnwwnnnn', '6': 'nnwwwnnnn', '7': 'nnnwnnwnw',
    '8': 'wnnwnnwnn', '9': 'nnwwnnwnn', 'A': 'wnnnnwnnw', 'B': 'nnwnnwnnw',
    'C': 'wnwnnwnnn', 'D': 'nnnnwwnnw', 'E': 'wnnnwwnnn', 'F': 'nnwnwwnnn',
    'G': 'nnnnnwwnw', 'H': 'wnnnnwwnn', 'I': 'nnwnnwwnn', 'J': 'nnnnwwwnn',
    'K': 'wnnnnnnww', 'L': 'nnwnnnnww', 'M': 'wnwnnnnwn', 'N': 'nnnnwnnww',
    'O': 'wnnnwnnwn', 'P': 'nnwnwnnwn', 'Q': 'nnnnnnwww', 'R': 'wnnnnnwwn',
    'S': 'nnwnnnwwn', 'T': 'nnnnwnwwn', 'U': 'wwnnnnnnw', 'V': 'nwwnnnnnw',
    'W': 'wwwnnnnnn', 'X': 'nwnnwnnnw', 'Y': 'wwnnwnnnn', 'Z': 'nwwnwnnnn',
    '-': 'nwnnnnwnw', '.': 'wwnnnnwnn', ' ': 'nwwnnnwnn', '$': 'nwnwnwnnn',
    '/': 'nwnwnnnwn', '+': 'nwnnnwnwn', '%': 'nnnwnwnwn', '*': 'nwnnwnwnn'
  };

  function generateBarcodeSvg(value, fgColor, bgColor) {
    const fg = fgColor || '#0A0D12';
    const bg = bgColor || '#FFFFFF';
    const clean = String(value || 'VCONTROL')
      .toUpperCase()
      .replace(/[^0-9A-Z\-\. \$\/\+%]/g, '-');
    const encoded = `*${clean}*`;
    let x = 6;
    const h = 36;
    let bars = '';
    for (let i = 0; i < encoded.length; i++) {
      const pattern = CODE39_MAP[encoded[i]] || CODE39_MAP['-'];
      for (let j = 0; j < pattern.length; j++) {
        const w = pattern[j] === 'w' ? 3 : 1;
        if (j % 2 === 0) {
          bars += `<rect x="${x}" y="2" width="${w}" height="${h}" fill="${fg}"/>`;
        }
        x += w;
      }
      x += 1; // inter-character narrow gap
    }
    const totalW = x + 6;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalW} ${h + 4}" preserveAspectRatio="none" shape-rendering="crispEdges"><rect width="${totalW}" height="${h + 4}" fill="${bg}"/>${bars}</svg>`;
  }

  global.VControlCodes = {
    generateQRSvg,
    generateBarcodeSvg
  };
})(window);
