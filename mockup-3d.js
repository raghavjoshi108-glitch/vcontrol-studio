/* V-Control Studio v1.1 — Interactive 3D Retail Box & Metal Enclosure Mockup Engine */
(function (global) {
  'use strict';

  const FINISHES = {
    obsidian: {
      name: 'Deep Obsidian',
      front: 'linear-gradient(155deg, #161D29 0%, #0A0D12 100%)',
      side: 'linear-gradient(180deg, #0D121A 0%, #06080B 100%)',
      top: 'linear-gradient(135deg, #1F293A 0%, #10151F 100%)',
      back: 'linear-gradient(160deg, #111722 0%, #080B0F 100%)',
      border: '#2B394F',
      accent: '#F2A900',
      canvasFront: '#111722',
      canvasSide: '#0A0D12',
      canvasTop: '#1D2738'
    },
    amber: {
      name: 'Amber Retail Pack',
      front: 'linear-gradient(155deg, #F2A900 0%, #C97D00 100%)',
      side: 'linear-gradient(180deg, #B87100 0%, #875200 100%)',
      top: 'linear-gradient(135deg, #FFBE26 0%, #E59400 100%)',
      back: 'linear-gradient(160deg, #D98A00 0%, #9E6200 100%)',
      border: '#7A4B00',
      accent: '#0A0D12',
      canvasFront: '#E59400',
      canvasSide: '#B37000',
      canvasTop: '#F5B316'
    },
    steel: {
      name: 'Industrial Steel Grey',
      front: 'linear-gradient(145deg, #4B5666 0%, #2C3440 52%, #1E242D 100%)',
      side: 'linear-gradient(180deg, #272E39 0%, #171C24 100%)',
      top: 'linear-gradient(135deg, #5D6A7D 0%, #394352 100%)',
      back: 'linear-gradient(160deg, #323B48 0%, #1B2029 100%)',
      border: '#66758A',
      accent: '#F2A900',
      canvasFront: '#384252',
      canvasSide: '#232A35',
      canvasTop: '#526073'
    }
  };

  let state3d = {
    model: 'box',      // 'box' | 'enclosure'
    finish: 'obsidian', // 'obsidian' | 'amber' | 'steel'
    rotX: -16,
    rotY: -28,
    autoSpin: false,
    dragging: false,
    lastX: 0,
    lastY: 0,
    rafId: null,
    currentSku: null,
    currentSerial: '',
    currentTemplate: 'box',
    currentBatchDate: 'MFG: Dec 2026'
  };

  const $ = (id) => document.getElementById(id);

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function applyTransform() {
    const cube = $('vc3dCube');
    if (!cube) return;
    cube.style.transform = `rotateX(${state3d.rotX.toFixed(1)}deg) rotateY(${state3d.rotY.toFixed(1)}deg)`;
  }

  function startAutoSpinLoop() {
    if (state3d.rafId) cancelAnimationFrame(state3d.rafId);
    function tick() {
      if (state3d.autoSpin && !state3d.dragging) {
        state3d.rotY = (state3d.rotY + 0.45) % 360;
        applyTransform();
      }
      if (state3d.autoSpin) {
        state3d.rafId = requestAnimationFrame(tick);
      } else {
        state3d.rafId = null;
      }
    }
    if (state3d.autoSpin) {
      state3d.rafId = requestAnimationFrame(tick);
    }
  }

  function buildMiniLabelSticker(sku, serialStr, template, batchDate) {
    const qrPayload = `V-CONTROL|${sku.code}|SN:${serialStr}|MRP:${sku.mrp}`;
    const qrSvg = global.VControlCodes ? global.VControlCodes.generateQRSvg(qrPayload) : '';
    const isWarranty = template === 'warranty';
    const isBarcode = template === 'barcode';
    const barcodeSvg = global.VControlCodes ? global.VControlCodes.generateBarcodeSvg(serialStr) : '';

    return `
      <div class="m3d-sticker">
        <div class="m3d-sticker-head">
          <span class="m3d-sticker-brand"><span class="v-gold">V</span><span class="v-dash"></span>CONTROL</span>
          <span class="m3d-sticker-cat">${escapeHtml(isWarranty ? 'QC SEAL' : (sku.category || 'V-CONTROL'))}</span>
        </div>
        <div class="m3d-sticker-body">
          <div class="m3d-sticker-name">${escapeHtml(sku.name)}</div>
          <div class="m3d-sticker-meta">
            <span>SKU: ${escapeHtml(sku.code)}</span>
            <span>${escapeHtml(batchDate)}</span>
          </div>
          ${!isWarranty ? `<div class="m3d-sticker-specs">${escapeHtml(sku.specs)}</div>` : '<div class="m3d-sticker-void">QC PASSED &bull; VOID IF SEAL BROKEN</div>'}
          <div class="m3d-sticker-bottom">
            <div class="m3d-sticker-nums">
              <div class="m3d-sticker-mrp">MRP &#8377;${escapeHtml(sku.mrp)}</div>
              <div class="m3d-sticker-war">${escapeHtml(sku.warranty)} Warranty</div>
              <div class="m3d-sticker-sn">${escapeHtml(serialStr)}</div>
            </div>
            <div class="m3d-sticker-qr">${qrSvg}</div>
          </div>
          ${isBarcode ? `<div class="m3d-sticker-bar">${barcodeSvg}</div>` : ''}
        </div>
        <div class="m3d-sticker-foot">Nakshatra Marketing, Kalaburagi</div>
      </div>
    `;
  }

  function render3DScene(sku, serialStr, template, batchDate) {
    if (!sku) return;
    state3d.currentSku = sku;
    state3d.currentSerial = serialStr || 'VC-26-0001';
    state3d.currentTemplate = template || 'box';
    state3d.currentBatchDate = batchDate || 'MFG: Dec 2026';

    const cube = $('vc3dCube');
    if (!cube) return;

    const fin = FINISHES[state3d.finish] || FINISHES.obsidian;
    const isEnclosure = state3d.model === 'enclosure';
    const isAmber = state3d.finish === 'amber';
    const textOnBody = isAmber ? '#0A0D12' : '#FFFFFF';
    const subOnBody = isAmber ? '#3B2500' : '#F2A900';

    cube.classList.toggle('mode-enclosure', isEnclosure);
    cube.classList.toggle('mode-box', !isEnclosure);

    const fFront = cube.querySelector('.face-front');
    const fBack = cube.querySelector('.face-back');
    const fRight = cube.querySelector('.face-right');
    const fLeft = cube.querySelector('.face-left');
    const fTop = cube.querySelector('.face-top');
    const fBottom = cube.querySelector('.face-bottom');

    fFront.style.background = fin.front;
    fBack.style.background = fin.back;
    fRight.style.background = fin.side;
    fLeft.style.background = fin.side;
    fTop.style.background = fin.top;
    fBottom.style.background = '#05070A';

    [fFront, fBack, fRight, fLeft, fTop, fBottom].forEach((el) => {
      el.style.borderColor = fin.border;
    });

    const stickerHtml = buildMiniLabelSticker(sku, state3d.currentSerial, state3d.currentTemplate, state3d.currentBatchDate);

    if (isEnclosure) {
      fFront.innerHTML = `
        <div class="encl-bezel">
          <span class="encl-screw tl"></span>
          <span class="encl-screw tr"></span>
          <span class="encl-screw bl"></span>
          <span class="encl-screw br"></span>
          <div class="encl-top-bar">
            <div class="encl-brand-lockup" style="color:${textOnBody};">
              <div class="encl-wordmark"><span style="color:${isAmber ? '#0A0D12' : '#F2A900'};">V</span><span class="v-dash-lg"></span>CONTROL</div>
              <div class="encl-tagline" style="color:${subOnBody};">CONNECT TO CONTROL</div>
            </div>
            <div class="encl-leds">
              <span class="led-item"><i class="led-dot on"></i>PWR</span>
              <span class="led-item"><i class="led-dot run"></i>RUN</span>
              <span class="led-item"><i class="led-dot fault"></i>TRIP</span>
            </div>
          </div>
          <div class="encl-nameplate-slot">${stickerHtml}</div>
          <div class="encl-controls-row">
            <div class="encl-push-btn start">START</div>
            <div class="encl-push-btn stop">STOP</div>
            <div class="encl-key-latch"></div>
          </div>
        </div>
      `;

      fRight.innerHTML = `
        <div class="side-encl-detail">
          <div class="side-vent"></div>
          <div class="side-vent"></div>
          <div class="side-vent"></div>
          <div class="side-knockout"></div>
          <div class="side-knockout"></div>
          <div class="side-label-vert" style="color:${subOnBody};">IP54 METAL ENCLOSURE</div>
        </div>
      `;

      fLeft.innerHTML = `
        <div class="side-encl-detail">
          <div class="encl-hinge"></div>
          <div class="encl-hinge"></div>
          <div class="side-label-vert" style="color:${subOnBody};">V-CONTROL INDUSTRIAL</div>
        </div>
      `;

      fTop.innerHTML = `
        <div class="top-encl-detail" style="color:${textOnBody};">
          <span>HEAVY-DUTY POWDER COATED STEEL</span>
        </div>
      `;
    } else {
      // Retail Packaging Box
      fFront.innerHTML = `
        <div class="box-front-wrap">
          <div class="box-stripe-top"></div>
          <div class="box-brand-band" style="color:${textOnBody};">
            <div class="encl-wordmark"><span style="color:${isAmber ? '#0A0D12' : '#F2A900'};">V</span><span class="v-dash-lg"></span>CONTROL</div>
            <div class="encl-tagline" style="color:${subOnBody};">CONNECT TO CONTROL</div>
          </div>
          <div class="box-sticker-slot">${stickerHtml}</div>
          <div class="box-footer-band" style="color:${isAmber ? '#2B1B00' : '#B4C0D2'};">
            GENUINE QUALITY &bull; MADE IN INDIA
          </div>
        </div>
      `;

      fRight.innerHTML = `
        <div class="box-side-wrap" style="color:${textOnBody};">
          <div class="box-side-accent"></div>
          <div class="box-side-title">${escapeHtml(sku.code)}</div>
          <div class="box-side-sub" style="color:${subOnBody};">${escapeHtml(sku.category || 'MOTOR CONTROL')}</div>
          <div class="box-side-specs">${escapeHtml(sku.specs)}</div>
          <div class="box-side-icons">
            <span>&#9889; 100% TESTED</span>
            <span>&#128737; ${escapeHtml(sku.warranty)}</span>
          </div>
        </div>
      `;

      fLeft.innerHTML = `
        <div class="box-side-wrap" style="color:${textOnBody};">
          <div class="box-side-accent"></div>
          <div class="box-side-title">V-CONTROL</div>
          <div class="box-side-sub" style="color:${subOnBody};">CONNECT TO CONTROL</div>
          <div class="box-side-specs">Marketed by:<br/>Nakshatra Marketing<br/>Kalaburagi, Karnataka</div>
        </div>
      `;

      fTop.innerHTML = `
        <div class="box-top-wrap">
          <div class="box-flap-crease"></div>
          <div class="box-top-logo" style="color:${textOnBody};">
            <span style="color:${isAmber ? '#0A0D12' : '#F2A900'};">V</span>-CONTROL
          </div>
        </div>
      `;
    }

    fBack.innerHTML = `
      <div class="box-back-wrap" style="color:${textOnBody};">
        <div class="box-side-title">${escapeHtml(sku.name)}</div>
        <div class="box-side-sub" style="color:${subOnBody};">SKU: ${escapeHtml(sku.code)} &bull; S/N: ${escapeHtml(state3d.currentSerial)}</div>
        <div class="box-side-specs" style="margin-top:8px;">
          ${escapeHtml(sku.specs)}<br/><br/>
          <strong>Customer Care &amp; Sales:</strong><br/>
          Nakshatra Marketing, Kalaburagi<br/>
          vcontrol.in
        </div>
      </div>
    `;

    applyTransform();
  }

  // --- High-Res 1080x1080 3D Isometric/Perspective PNG Snapshot Renderer ---
  function renderSnapshotCanvas() {
    const sku = state3d.currentSku;
    if (!sku) return null;
    const fin = FINISHES[state3d.finish] || FINISHES.obsidian;
    const isEnclosure = state3d.model === 'enclosure';
    const isAmber = state3d.finish === 'amber';

    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1080;
    const ctx = canvas.getContext('2d');

    // Studio dark backdrop
    const bg = ctx.createRadialGradient(540, 460, 80, 540, 540, 720);
    bg.addColorStop(0, '#1C2536');
    bg.addColorStop(1, '#070A0E');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1080, 1080);

    // Subtle studio floor line & shadow
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.ellipse(540, 855, 310, 56, 0, 0, Math.PI * 2);
    ctx.fill();

    // Top bar branding
    ctx.fillStyle = '#F2A900';
    ctx.fillRect(0, 0, 1080, 16);
    ctx.fillStyle = '#00B87C';
    ctx.fillRect(0, 1064, 1080, 16);

    ctx.fillStyle = '#B4C0D2';
    ctx.font = '700 24px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(isEnclosure ? '3D METAL ENCLOSURE MOCKUP' : '3D RETAIL PACKAGING MOCKUP', 48, 66);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#F2A900';
    ctx.fillText('V-CONTROL STUDIO', 1032, 66);

    // 3D Isometric/3-Quarter Box Geometry
    // Front face quad: (270, 260) -> (670, 290) -> (670, 800) -> (270, 760)
    // Right side quad: (670, 290) -> (825, 225) -> (825, 715) -> (670, 800)
    // Top face quad:   (270, 260) -> (430, 198) -> (825, 225) -> (670, 290)
    const pFL = [260, 265], pFR = [665, 298], pBR = [820, 232], pBL = [420, 202];
    const bFL = [260, 765], bFR = [665, 815], bBR = [820, 728];

    // Draw Top Face
    ctx.beginPath();
    ctx.moveTo(pFL[0], pFL[1]);
    ctx.lineTo(pBL[0], pBL[1]);
    ctx.lineTo(pBR[0], pBR[1]);
    ctx.lineTo(pFR[0], pFR[1]);
    ctx.closePath();
    ctx.fillStyle = fin.canvasTop;
    ctx.fill();
    ctx.strokeStyle = fin.border;
    ctx.lineWidth = 3;
    ctx.stroke();

    // Draw Right Side Face
    ctx.beginPath();
    ctx.moveTo(pFR[0], pFR[1]);
    ctx.lineTo(pBR[0], pBR[1]);
    ctx.lineTo(bBR[0], bBR[1]);
    ctx.lineTo(bFR[0], bFR[1]);
    ctx.closePath();
    ctx.fillStyle = fin.canvasSide;
    ctx.fill();
    ctx.stroke();

    // Side details
    ctx.save();
    ctx.translate(742, 480);
    ctx.transform(1, -0.42, 0, 1, 0, 0);
    ctx.fillStyle = isAmber ? '#0A0D12' : '#F2A900';
    ctx.font = '800 22px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(isEnclosure ? 'IP54 STEEL' : sku.code, 0, -20);
    ctx.fillStyle = isAmber ? '#3B2500' : '#B4C0D2';
    ctx.font = '600 18px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(isEnclosure ? 'POWDER COATED' : (sku.category || 'V-CONTROL'), 0, 14);
    ctx.restore();

    // Draw Front Face
    ctx.beginPath();
    ctx.moveTo(pFL[0], pFL[1]);
    ctx.lineTo(pFR[0], pFR[1]);
    ctx.lineTo(bFR[0], bFR[1]);
    ctx.lineTo(bFL[0], bFL[1]);
    ctx.closePath();
    ctx.fillStyle = fin.canvasFront;
    ctx.fill();
    ctx.stroke();

    // Front Face Content with affine skew to match front plane
    ctx.save();
    ctx.translate(pFL[0], pFL[1]);
    // Skew Y slightly downward toward right edge: dy/dx = (298-265)/(665-260) = 33/405 = 0.0815
    ctx.transform(1, 0.0815, 0, 1, 0, 0);
    const fw = 405;
    const fh = 500;

    // Gold top accent stripe
    ctx.fillStyle = isAmber ? '#0A0D12' : '#F2A900';
    ctx.fillRect(0, 0, fw, 12);

    // Enclosure bolts & LEDs
    if (isEnclosure) {
      ctx.fillStyle = '#94A3B8';
      [[22, 26], [fw - 22, 26], [22, fh - 22], [fw - 22, fh - 22]].forEach(([bx, by]) => {
        ctx.beginPath(); ctx.arc(bx, by, 7, 0, Math.PI * 2); ctx.fill();
      });
      // Power-ON Emerald LED
      ctx.fillStyle = '#00B87C';
      ctx.beginPath(); ctx.arc(fw - 88, 56, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#F2A900';
      ctx.beginPath(); ctx.arc(fw - 58, 56, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#EF4444';
      ctx.beginPath(); ctx.arc(fw - 28, 56, 8, 0, Math.PI * 2); ctx.fill();
    }

    // V-CONTROL Wordmark on Front
    ctx.textAlign = 'left';
    ctx.fillStyle = isAmber ? '#0A0D12' : '#F2A900';
    ctx.font = '800 38px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('V', 28, 66);
    ctx.fillStyle = '#00B87C';
    ctx.fillRect(58, 50, 16, 6);
    ctx.fillStyle = isAmber ? '#0A0D12' : '#FFFFFF';
    ctx.fillText('CONTROL', 80, 66);

    ctx.fillStyle = isAmber ? '#3B2500' : '#F2A900';
    ctx.font = '700 13px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('CONNECT TO CONTROL', 28, 88);

    // White Live SKU Label Sticker mounted on Front
    const lx = 26, ly = 112, lw = fw - 52, lh = 285;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(lx, ly, lw, lh);
    ctx.strokeStyle = '#0A0D12';
    ctx.lineWidth = 2;
    ctx.strokeRect(lx, ly, lw, lh);

    // Sticker header
    ctx.fillStyle = '#0A0D12';
    ctx.fillRect(lx, ly, lw, 40);
    ctx.fillStyle = '#F2A900';
    ctx.font = '800 18px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('V-CONTROL', lx + 12, ly + 26);
    ctx.fillStyle = '#F2A900';
    ctx.fillRect(lx + lw - 120, ly + 10, 110, 20);
    ctx.fillStyle = '#0A0D12';
    ctx.font = '800 10px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText((sku.category || 'MOTOR STARTER').slice(0, 16), lx + lw - 65, ly + 24);

    // Sticker body text
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0A0D12';
    ctx.font = '800 19px "Plus Jakarta Sans", Arial, sans-serif';
    drawWrap(ctx, sku.name, lx + 12, ly + 66, lw - 24, 24, 2);

    ctx.fillStyle = '#334155';
    ctx.font = '700 13px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(`SKU: ${sku.code}   |   ${state3d.currentBatchDate}`, lx + 12, ly + 124);

    ctx.fillStyle = '#0F172A';
    ctx.font = '500 13px "Plus Jakarta Sans", Arial, sans-serif';
    drawWrap(ctx, sku.specs, lx + 12, ly + 148, lw - 24, 18, 3);

    ctx.fillStyle = '#0A0D12';
    ctx.font = '800 20px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(`MRP ₹${sku.mrp}`, lx + 12, ly + 225);

    ctx.fillStyle = '#007A52';
    ctx.font = '700 13px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(`Warranty: ${sku.warranty}`, lx + 12, ly + 246);

    ctx.fillStyle = '#0A0D12';
    ctx.font = '700 12px ui-monospace, Consolas, monospace';
    ctx.fillText(`S/N: ${state3d.currentSerial}`, lx + 12, ly + 266);

    // Sticker footer
    ctx.fillStyle = '#F1F5F9';
    ctx.fillRect(lx + 1, ly + lh - 22, lw - 2, 21);
    ctx.fillStyle = '#475569';
    ctx.font = '600 10px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('Nakshatra Marketing, Kalaburagi  •  vcontrol.in', lx + 12, ly + lh - 8);

    // Bottom buttons if enclosure
    if (isEnclosure) {
      ctx.fillStyle = '#00B87C';
      ctx.fillRect(65, 422, 90, 38);
      ctx.fillStyle = '#EF4444';
      ctx.fillRect(175, 422, 90, 38);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '800 14px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('START', 110, 446);
      ctx.fillText('STOP', 220, 446);
    }

    ctx.restore();

    // Bottom Caption Bar
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 32px "Lora", Georgia, serif';
    ctx.fillText(sku.name, 540, 940);
    ctx.fillStyle = '#00B87C';
    ctx.font = '700 22px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(`SKU: ${sku.code}  •  MRP ₹${sku.mrp}  •  Nakshatra Marketing, Kalaburagi`, 540, 982);
    ctx.fillStyle = '#7C8BA1';
    ctx.font = '600 18px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('CONNECT TO CONTROL  •  vcontrol.in', 540, 1020);

    return canvas;
  }

  function drawWrap(ctx, text, x, y, maxW, lineH, maxLines) {
    const words = String(text || '').split(/\s+/);
    let line = '';
    let lines = 0;
    for (let i = 0; i < words.length; i++) {
      const test = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > maxW && line) {
        ctx.fillText(line, x, y);
        y += lineH;
        lines++;
        if (lines >= maxLines) return;
        line = words[i];
      } else {
        line = test;
      }
    }
    if (line && lines < maxLines) ctx.fillText(line, x, y);
  }

  function bind3DControls(onNotify) {
    const stage = $('vc3dStage');
    if (!stage) return;

    const onDown = (clientX, clientY) => {
      state3d.dragging = true;
      state3d.lastX = clientX;
      state3d.lastY = clientY;
      stage.classList.add('dragging');
    };

    const onMove = (clientX, clientY) => {
      if (!state3d.dragging) return;
      const dx = clientX - state3d.lastX;
      const dy = clientY - state3d.lastY;
      state3d.lastX = clientX;
      state3d.lastY = clientY;
      state3d.rotY += dx * 0.65;
      state3d.rotX = Math.max(-65, Math.min(65, state3d.rotX - dy * 0.5));
      applyTransform();
    };

    const onUp = () => {
      state3d.dragging = false;
      stage.classList.remove('dragging');
    };

    stage.addEventListener('pointerdown', (e) => {
      stage.setPointerCapture(e.pointerId);
      onDown(e.clientX, e.clientY);
    });
    stage.addEventListener('pointermove', (e) => onMove(e.clientX, e.clientY));
    stage.addEventListener('pointerup', onUp);
    stage.addEventListener('pointercancel', onUp);

    // Model switch chips
    document.querySelectorAll('#m3dModelChips .chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('#m3dModelChips .chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        state3d.model = chip.dataset.model;
        render3DScene(state3d.currentSku, state3d.currentSerial, state3d.currentTemplate, state3d.currentBatchDate);
      });
    });

    // Finish switch chips
    document.querySelectorAll('#m3dFinishChips .chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('#m3dFinishChips .chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        state3d.finish = chip.dataset.finish;
        render3DScene(state3d.currentSku, state3d.currentSerial, state3d.currentTemplate, state3d.currentBatchDate);
      });
    });

    // Camera angle presets
    document.querySelectorAll('#m3dAngleChips .chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const ang = chip.dataset.angle;
        if (ang === 'hero') { state3d.rotX = -16; state3d.rotY = -28; }
        else if (ang === 'front') { state3d.rotX = 0; state3d.rotY = 0; }
        else if (ang === 'side') { state3d.rotX = -10; state3d.rotY = -72; }
        else if (ang === 'back') { state3d.rotX = -12; state3d.rotY = 180; }
        else if (ang === 'top') { state3d.rotX = -58; state3d.rotY = -22; }
        applyTransform();
      });
    });

    // Auto-spin toggle
    const spinToggle = $('m3dAutoSpin');
    if (spinToggle) {
      spinToggle.addEventListener('change', () => {
        state3d.autoSpin = spinToggle.checked;
        startAutoSpinLoop();
      });
    }

    // Download 3D PNG Snapshot
    const dlBtn = $('download3dBtn');
    if (dlBtn) {
      dlBtn.addEventListener('click', () => {
        const canvas = renderSnapshotCanvas();
        if (!canvas) return;
        canvas.toBlob((blob) => {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = `vcontrol-3d-${state3d.model}-${(state3d.currentSku.code || 'sku').toLowerCase()}.png`;
          document.body.appendChild(a);
          a.click();
          setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
          if (onNotify) onNotify('3D Mockup PNG downloaded');
        }, 'image/png');
      });
    }

    // 1-Tap WhatsApp Share 3D Snapshot
    const shareBtn = $('share3dBtn');
    if (shareBtn) {
      shareBtn.addEventListener('click', () => {
        const canvas = renderSnapshotCanvas();
        if (!canvas) return;
        const sku = state3d.currentSku;
        const txt = `V-CONTROL — ${sku.name} (${sku.code})\nMRP ₹${sku.mrp} | ${sku.warranty} Warranty\nCONNECT TO CONTROL`;
        canvas.toBlob(async (blob) => {
          const file = new File([blob], 'vcontrol-3d-mockup.png', { type: 'image/png' });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            try {
              await navigator.share({ title: sku.name, text: txt, files: [file] });
              return;
            } catch (e) {}
          }
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = 'vcontrol-3d-mockup.png';
          document.body.appendChild(a);
          a.click();
          setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
          window.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, '_blank', 'noopener');
          if (onNotify) onNotify('3D Snapshot saved! Attach it in WhatsApp.');
        }, 'image/png');
      });
    }
  }

  global.VControl3D = {
    bind3DControls,
    render3DScene
  };
})(window);
