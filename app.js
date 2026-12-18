/* V-Control Studio v1.1 — Core Studio Engine */
(function () {
  'use strict';

  const APP_VERSION = 'v1.1';
  const STORAGE_KEY = 'vcontrol_studio_state_v1';
  const CLOUD_CFG_KEY = 'vcontrol_studio_cloud_v1';

  const DEFAULT_STATE = {
    pin: '2026',
    updatedAt: new Date().toISOString(),
    skus: [
      {
        id: 'sku-dol-3p',
        code: 'VC-DOL-3P',
        category: 'MOTOR STARTER',
        name: '3-Phase DOL Motor Starter (10 HP)',
        specs: '415V AC | 3-Phase | 50Hz | Heavy-Duty Contactor | Overload Relay',
        mrp: '3,450',
        warranty: '12 Months',
        serialPrefix: 'VC-DOL-26-',
        nextSerial: 1
      },
      {
        id: 'sku-auto-1p',
        code: 'VC-AUTO-1P',
        category: 'PUMP AUTOMATION',
        name: 'Automatic Water Level Controller Pro',
        specs: '230V AC | 1-Phase | Dry-Run & Overflow Protection | Auto/Manual',
        mrp: '2,150',
        warranty: '12 Months',
        serialPrefix: 'VC-AUT-26-',
        nextSerial: 1
      },
      {
        id: 'sku-sub-1p',
        code: 'VC-SUB-1P',
        category: 'CONTROL PANEL',
        name: 'Single-Phase Submersible Control Panel',
        specs: '230V AC | 1-2 HP | Digital Volt/Amp Meter | Start/Run Capacitor',
        mrp: '2,890',
        warranty: '12 Months',
        serialPrefix: 'VC-SUB-26-',
        nextSerial: 1
      },
      {
        id: 'sku-dry-pro',
        code: 'VC-DRY-PRO',
        category: 'PROTECTION UNIT',
        name: 'Smart Dry-Run & Voltage Protector',
        specs: '180V-440V | Auto-Restart Timer | High/Low Voltage Cutoff',
        mrp: '1,650',
        warranty: '12 Months',
        serialPrefix: 'VC-DRY-26-',
        nextSerial: 1
      }
    ],
    presets: [
      {
        id: 'preset-hp1020-a4-6',
        name: 'HP LaserJet 1020 Plus — A4 6-Label (99.1 x 93.1 mm)',
        pageW: 210,
        pageH: 297,
        labelW: 99.1,
        labelH: 93.1,
        cols: 2,
        rows: 3,
        marginTop: 8.85,
        marginLeft: 5.9,
        colGap: 0,
        rowGap: 0,
        locked: true
      },
      {
        id: 'preset-a4-12',
        name: 'A4 12-Label Box Sticker (99.1 x 46.5 mm)',
        pageW: 210,
        pageH: 297,
        labelW: 99.1,
        labelH: 46.5,
        cols: 2,
        rows: 6,
        marginTop: 9.0,
        marginLeft: 5.9,
        colGap: 0,
        rowGap: 0,
        locked: false
      },
      {
        id: 'preset-a4-24',
        name: 'A4 24-Label Warranty Seal (64 x 33.9 mm — <70mm)',
        pageW: 210,
        pageH: 297,
        labelW: 64.0,
        labelH: 33.9,
        cols: 3,
        rows: 8,
        marginTop: 12.9,
        marginLeft: 7.0,
        colGap: 2.0,
        rowGap: 0,
        locked: false
      },
      {
        id: 'preset-thermal-50x25',
        name: 'Thermal Roll Barcode Tag (50 x 25 mm — <70mm)',
        pageW: 50,
        pageH: 25,
        labelW: 50,
        labelH: 25,
        cols: 1,
        rows: 1,
        marginTop: 0,
        marginLeft: 0,
        colGap: 0,
        rowGap: 0,
        locked: false
      }
    ]
  };

  let state = loadState();
  let cloudCfg = loadCloudCfg();
  let currentTemplate = 'box';
  let currentPromoFormat = 'status';
  let current3dTemplate = 'box';
  let ownerUnlocked = false;
  let deferredInstallPrompt = null;

  const $ = (id) => document.getElementById(id);

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredCloneCompat(DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed.skus) || !parsed.skus.length) parsed.skus = DEFAULT_STATE.skus;
      if (!Array.isArray(parsed.presets) || !parsed.presets.length) parsed.presets = DEFAULT_STATE.presets;
      if (!parsed.pin) parsed.pin = '2026';
      return parsed;
    } catch (e) {
      return structuredCloneCompat(DEFAULT_STATE);
    }
  }

  function structuredCloneCompat(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function saveState(pushCloud) {
    state.updatedAt = new Date().toISOString();
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      showToast('Local storage full — please export JSON backup');
    }
    if (pushCloud !== false && cloudCfg.url && cloudCfg.key) {
      syncPushCloud();
    }
  }

  function loadCloudCfg() {
    try {
      const raw = localStorage.getItem(CLOUD_CFG_KEY);
      if (!raw) return { url: '', key: '', workspace: 'vcontrol-kalaburagi-main' };
      return JSON.parse(raw);
    } catch (e) {
      return { url: '', key: '', workspace: 'vcontrol-kalaburagi-main' };
    }
  }

  function saveCloudCfg() {
    localStorage.setItem(CLOUD_CFG_KEY, JSON.stringify(cloudCfg));
  }

  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove('show'), 2800);
  }

  function padSerial(num) {
    return String(Math.max(1, parseInt(num, 10) || 1)).padStart(4, '0');
  }

  function formatSerial(sku, offset) {
    const n = (parseInt(sku.nextSerial, 10) || 1) + (offset || 0);
    return `${sku.serialPrefix || 'VC-'}${padSerial(n)}`;
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // --- Supabase REST Cloud Sync (Zero External SDK) ---
  function updateSyncPill(synced, label) {
    const pill = $('syncPill');
    const txt = $('syncPillText');
    if (synced) pill.classList.add('synced');
    else pill.classList.remove('synced');
    txt.textContent = label;
  }

  async function syncPushCloud() {
    if (!cloudCfg.url || !cloudCfg.key) {
      updateSyncPill(false, 'Local Mode');
      return false;
    }
    const base = cloudCfg.url.replace(/\/+$/, '');
    const ws = (cloudCfg.workspace || 'vcontrol-kalaburagi-main').trim();
    updateSyncPill(false, 'Syncing...');
    try {
      const res = await fetch(`${base}/rest/v1/vcontrol_studio_state?on_conflict=id`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': cloudCfg.key,
          'Authorization': `Bearer ${cloudCfg.key}`,
          'Prefer': 'resolution=merge-duplicates'
        },
        body: JSON.stringify({
          id: ws,
          payload: state,
          updated_at: state.updatedAt
        })
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      updateSyncPill(true, 'Cloud Synced');
      if ($('cloudStatusMsg')) $('cloudStatusMsg').textContent = `Synced to cloud at ${new Date().toLocaleTimeString()}`;
      return true;
    } catch (err) {
      updateSyncPill(false, 'Offline Mirror');
      if ($('cloudStatusMsg')) $('cloudStatusMsg').textContent = `Cloud push failed (${err.message}). Saved locally.`;
      return false;
    }
  }

  async function syncPullCloud(silent) {
    if (!cloudCfg.url || !cloudCfg.key) {
      updateSyncPill(false, 'Local Mode');
      return false;
    }
    const base = cloudCfg.url.replace(/\/+$/, '');
    const ws = encodeURIComponent((cloudCfg.workspace || 'vcontrol-kalaburagi-main').trim());
    try {
      const res = await fetch(`${base}/rest/v1/vcontrol_studio_state?id=eq.${ws}&select=payload,updated_at`, {
        headers: {
          'apikey': cloudCfg.key,
          'Authorization': `Bearer ${cloudCfg.key}`
        }
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const rows = await res.json();
      if (Array.isArray(rows) && rows.length && rows[0].payload) {
        const remote = rows[0].payload;
        if (!silent || !state.updatedAt || (remote.updatedAt && remote.updatedAt >= state.updatedAt)) {
          state = remote;
          localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
          populateSelectors();
          renderLabelPreview();
          renderOwnerLists();
          renderPromoCanvas();
        }
        updateSyncPill(true, 'Cloud Synced');
        if (!silent) showToast('Pulled latest SKUs & presets from cloud');
        return true;
      } else {
        updateSyncPill(true, 'Cloud Ready');
        if (!silent) showToast('Connected to Supabase — tap Save & Sync Now to upload initial data');
        return true;
      }
    } catch (err) {
      updateSyncPill(false, 'Offline Mirror');
      if (!silent) showToast(`Cloud pull failed: ${err.message}`);
      return false;
    }
  }

  // --- Selectors & Label Rendering ---
  function getSelectedSku() {
    const id = $('skuSelect').value;
    return state.skus.find((s) => s.id === id) || state.skus[0];
  }

  function getSelectedPreset() {
    const id = $('presetSelect').value;
    return state.presets.find((p) => p.id === id) || state.presets[0];
  }

  function populateSelectors() {
    const curSku = $('skuSelect').value;
    const curPreset = $('presetSelect').value;
    const curPromoSku = $('promoSkuPull').value;
    const cur3dSku = $('m3dSkuSelect') ? $('m3dSkuSelect').value : '';

    $('skuSelect').innerHTML = state.skus
      .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.code)} — ${escapeHtml(s.name)}</option>`)
      .join('');
    if (state.skus.some((s) => s.id === curSku)) $('skuSelect').value = curSku;

    $('promoSkuPull').innerHTML = state.skus
      .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.code)} — ${escapeHtml(s.name)}</option>`)
      .join('');
    if (state.skus.some((s) => s.id === curPromoSku)) $('promoSkuPull').value = curPromoSku;

    if ($('m3dSkuSelect')) {
      $('m3dSkuSelect').innerHTML = state.skus
        .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.code)} — ${escapeHtml(s.name)}</option>`)
        .join('');
      if (state.skus.some((s) => s.id === cur3dSku)) $('m3dSkuSelect').value = cur3dSku;
    }

    $('presetSelect').innerHTML = state.presets
      .map((p) => `<option value="${escapeHtml(p.id)}">${escapeHtml(p.name)}</option>`)
      .join('');
    if (state.presets.some((p) => p.id === curPreset)) $('presetSelect').value = curPreset;

    $('skuCountHint').textContent = `${state.skus.length} SKUs`;
  }

  function buildLabelHtml(sku, preset, template, serialStr, opts) {
    const showTagline = preset.labelW >= 70;
    const isCompact = preset.labelW < 70 || preset.labelH < 52;
    const borderStyle = opts.cutLines ? 'border: 0.3mm dashed #94A3B8;' : 'border: 0.35mm solid #0A0D12;';
    const qrPayload = `V-CONTROL|${sku.code}|SN:${serialStr}|MRP:${sku.mrp}`;
    const qrSvg = opts.showQR ? window.VControlCodes.generateQRSvg(qrPayload) : '';
    const barcodeSvg = opts.showBarcode ? window.VControlCodes.generateBarcodeSvg(serialStr) : '';
    const mfgText = opts.batchDate || 'MFG: Dec 2026';

    const headerHtml = `
      <div class="vc-label-header">
        <div class="vc-label-brand">
          <div class="vc-label-wordmark">
            <span class="v-char">V</span><span class="v-dash"></span><span>CONTROL</span>
          </div>
          ${showTagline ? '<div class="vc-label-tagline">CONNECT TO CONTROL</div>' : ''}
        </div>
        ${!isCompact ? `<div class="vc-label-cat">${escapeHtml(sku.category || 'V-CONTROL')}</div>` : ''}
      </div>
    `;

    let bodyHtml = '';
    if (template === 'warranty') {
      bodyHtml = `
        <div class="vc-label-body">
          <div class="vc-label-sku-row">
            <span>QC PASSED &bull; WARRANTY SEAL</span>
            <span>${escapeHtml(sku.warranty || '12 Months')}</span>
          </div>
          <div class="vc-label-model">${escapeHtml(sku.name)}</div>
          <div class="vc-label-bottom">
            <div class="vc-label-meta">
              <div class="vc-label-warranty">VOID IF SEAL BROKEN</div>
              <div class="vc-label-sn">SKU: ${escapeHtml(sku.code)}</div>
              <div class="vc-label-sn">S/N: ${escapeHtml(serialStr)}</div>
              <div class="vc-label-specs">${escapeHtml(mfgText)}</div>
            </div>
            ${opts.showQR ? `<div class="vc-label-qr">${qrSvg}</div>` : ''}
          </div>
        </div>
      `;
    } else if (template === 'barcode') {
      bodyHtml = `
        <div class="vc-label-body">
          <div class="vc-label-sku-row">
            <span>${escapeHtml(sku.code)}</span>
            <span>${escapeHtml(mfgText)}</span>
          </div>
          <div class="vc-label-model">${escapeHtml(sku.name)}</div>
          ${opts.showBarcode ? `<div class="vc-label-barcode">${barcodeSvg}</div>` : ''}
          <div class="vc-label-bottom">
            <div class="vc-label-meta">
              <div class="vc-label-sn">S/N: ${escapeHtml(serialStr)}</div>
              <div class="vc-label-mrp">MRP &#8377;${escapeHtml(sku.mrp)} (Incl. all taxes)</div>
            </div>
            ${opts.showQR ? `<div class="vc-label-qr">${qrSvg}</div>` : ''}
          </div>
        </div>
      `;
    } else {
      // Box Spec Label (Default)
      bodyHtml = `
        <div class="vc-label-body">
          <div class="vc-label-model">${escapeHtml(sku.name)}</div>
          <div class="vc-label-sku-row">
            <span>SKU: ${escapeHtml(sku.code)}</span>
            <span>${escapeHtml(mfgText)}</span>
          </div>
          <div class="vc-label-specs">${escapeHtml(sku.specs)}</div>
          <div class="vc-label-bottom">
            <div class="vc-label-meta">
              <div class="vc-label-mrp">MRP &#8377;${escapeHtml(sku.mrp)} <span style="font-weight:600;font-size:5.8pt;">(Incl. taxes)</span></div>
              <div class="vc-label-warranty">Warranty: ${escapeHtml(sku.warranty)}</div>
              <div class="vc-label-sn">S/N: ${escapeHtml(serialStr)}</div>
            </div>
            ${opts.showQR ? `<div class="vc-label-qr">${qrSvg}</div>` : ''}
          </div>
          ${opts.showBarcode && !isCompact ? `<div class="vc-label-barcode">${barcodeSvg}</div>` : ''}
        </div>
      `;
    }

    const footerHtml = isCompact
      ? ''
      : `<div class="vc-label-footer"><span>Nakshatra Marketing, Kalaburagi</span><span>vcontrol.in</span></div>`;

    return `
      <div class="vc-label ${isCompact ? 'compact' : ''}" style="width:${preset.labelW}mm;height:${preset.labelH}mm;${borderStyle}">
        ${headerHtml}
        ${bodyHtml}
        ${footerHtml}
      </div>
    `;
  }

  function renderLabelPreview() {
    const sku = getSelectedSku();
    const preset = getSelectedPreset();
    if (!sku || !preset) return;

    const qty = Math.max(1, Math.min(120, parseInt($('qtyInput').value, 10) || 1));
    const perSheet = Math.max(1, preset.cols * preset.rows);
    const totalSheets = Math.ceil(qty / perSheet);
    const opts = {
      showQR: $('toggleQR').checked,
      showBarcode: $('toggleBarcode').checked,
      cutLines: $('toggleCutLines').checked,
      batchDate: $('batchDateInput').value.trim() || 'MFG: Dec 2026'
    };

    // Auto 70mm tagline rule indicator
    const badge = $('taglineRuleBadge');
    if (preset.labelW < 70) {
      badge.textContent = 'Auto-Rule: <70mm (Tagline Dropped)';
      badge.classList.add('warn');
    } else {
      badge.textContent = 'Tagline Active (>=70mm)';
      badge.classList.remove('warn');
    }

    const firstSn = formatSerial(sku, 0);
    const lastSn = formatSerial(sku, qty - 1);
    $('serialRangePreview').textContent = qty === 1 ? firstSn : `${firstSn}  ->  ${lastSn}`;
    $('sheetsSummaryText').textContent = `${totalSheets} ${totalSheets === 1 ? 'sheet' : 'sheets'} (${perSheet}/sheet)`;
    $('previewDimsSubtitle').textContent = `${preset.labelW} x ${preset.labelH} mm · ${preset.cols} cols x ${preset.rows} rows · Gap ${preset.colGap}/${preset.rowGap} mm`;

    $('liveLabelPreview').innerHTML = buildLabelHtml(sku, preset, currentTemplate, firstSn, opts);

    $('sheetMiniInfo').innerHTML = `
      <strong>Page:</strong> ${preset.pageW} &times; ${preset.pageH} mm &nbsp;|&nbsp;
      <strong>Grid:</strong> ${preset.cols} &times; ${preset.rows} (${perSheet} labels/sheet) &nbsp;|&nbsp;
      <strong>Batch:</strong> ${qty} labels (${totalSheets} ${totalSheets === 1 ? 'page' : 'pages'})
    `;
  }

  function printLabelSheet() {
    const sku = getSelectedSku();
    const preset = getSelectedPreset();
    if (!sku || !preset) return;

    const qty = Math.max(1, Math.min(120, parseInt($('qtyInput').value, 10) || 1));
    const perSheet = Math.max(1, preset.cols * preset.rows);
    const totalSheets = Math.ceil(qty / perSheet);
    const opts = {
      showQR: $('toggleQR').checked,
      showBarcode: $('toggleBarcode').checked,
      cutLines: $('toggleCutLines').checked,
      batchDate: $('batchDateInput').value.trim() || 'MFG: Dec 2026'
    };

    // Inject exact @page millimeter size
    $('dynamic-print-page-style').textContent = `@page { size: ${preset.pageW}mm ${preset.pageH}mm; margin: 0; }`;

    let pagesHtml = '';
    let idx = 0;
    for (let s = 0; s < totalSheets; s++) {
      let cellsHtml = '';
      for (let c = 0; c < perSheet; c++) {
        if (idx < qty) {
          const sn = formatSerial(sku, idx);
          cellsHtml += buildLabelHtml(sku, preset, currentTemplate, sn, opts);
          idx++;
        } else {
          cellsHtml += `<div style="width:${preset.labelW}mm;height:${preset.labelH}mm;"></div>`;
        }
      }
      pagesHtml += `
        <div class="print-page" style="width:${preset.pageW}mm;height:${preset.pageH}mm;padding-top:${preset.marginTop}mm;padding-left:${preset.marginLeft}mm;">
          <div class="print-grid" style="grid-template-columns:repeat(${preset.cols}, ${preset.labelW}mm);grid-auto-rows:${preset.labelH}mm;column-gap:${preset.colGap}mm;row-gap:${preset.rowGap}mm;">
            ${cellsHtml}
          </div>
        </div>
      `;
    }

    $('print-sheet-container').innerHTML = pagesHtml;
    setTimeout(() => window.print(), 120);
  }

  function advanceSerialCounter() {
    const sku = getSelectedSku();
    if (!sku) return;
    const qty = Math.max(1, Math.min(120, parseInt($('qtyInput').value, 10) || 1));
    sku.nextSerial = (parseInt(sku.nextSerial, 10) || 1) + qty;
    saveState(true);
    renderLabelPreview();
    renderOwnerLists();
    refresh3DMockup();
    showToast(`Serial advanced by ${qty}. Next: ${formatSerial(sku, 0)}`);
  }

  // --- 3-Slot Brand Assets SVG & PNG Exporter ---
  function getBrandSvg(slot) {
    if (slot === 'slot1') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
        <rect width="512" height="512" rx="108" fill="#0A0D12"/>
        <rect x="24" y="24" width="464" height="464" rx="92" fill="#121720" stroke="#243044" stroke-width="6"/>
        <polygon points="104,114 184,114 260,334 220,414" fill="#E59400"/>
        <polygon points="220,414 292,414 408,114 328,114" fill="#F2A900"/>
      </svg>`;
    }
    if (slot === 'slot2-dark' || slot === 'slot2-light') {
      const txtFill = slot === 'slot2-light' ? '#0A0D12' : '#FFFFFF';
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 120" width="640" height="120">
        <polygon points="16,16 46,16 74,88 58,106" fill="#E59400"/>
        <polygon points="58,106 82,106 120,16 90,16" fill="#F2A900"/>
        <rect x="132" y="54" width="38" height="14" rx="5" fill="#00B87C"/>
        <text x="188" y="92" fill="${txtFill}" font-family="'Plus Jakarta Sans', Arial, sans-serif" font-weight="800" font-size="76" letter-spacing="3">CONTROL</text>
      </svg>`;
    }
    if (slot === 'slot3-invoice') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 220" width="1200" height="220">
        <rect width="1200" height="220" fill="#FFFFFF"/>
        <rect x="0" y="208" width="1200" height="12" fill="#F2A900"/>
        <polygon points="36,28 68,28 98,104 80,124" fill="#E59400"/>
        <polygon points="80,124 106,124 148,28 116,28" fill="#F2A900"/>
        <rect x="160" y="68" width="38" height="14" rx="5" fill="#00B87C"/>
        <text x="216" y="108" fill="#0A0D12" font-family="'Plus Jakarta Sans', Arial, sans-serif" font-weight="800" font-size="78" letter-spacing="3">CONTROL</text>
        <text x="218" y="148" fill="#E59400" font-family="'Plus Jakarta Sans', Arial, sans-serif" font-weight="800" font-size="24" letter-spacing="8">CONNECT TO CONTROL</text>
        <text x="1160" y="88" text-anchor="end" fill="#0A0D12" font-family="'Plus Jakarta Sans', Arial, sans-serif" font-weight="700" font-size="28">NAKSHATRA MARKETING</text>
        <text x="1160" y="128" text-anchor="end" fill="#475569" font-family="'Plus Jakarta Sans', Arial, sans-serif" font-weight="600" font-size="22">Kalaburagi, Karnataka  |  vcontrol.in</text>
      </svg>`;
    }
    if (slot === 'slot3-board') {
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" width="1600" height="900">
        <rect width="1600" height="900" fill="#0A0D12"/>
        <rect x="0" y="0" width="1600" height="22" fill="#F2A900"/>
        <rect x="0" y="878" width="1600" height="22" fill="#00B87C"/>
        <polygon points="220,250 300,250 375,450 330,505" fill="#E59400"/>
        <polygon points="330,505 398,505 505,250 425,250" fill="#F2A900"/>
        <rect x="530" y="362" width="76" height="26" rx="10" fill="#00B87C"/>
        <text x="636" y="445" fill="#FFFFFF" font-family="'Plus Jakarta Sans', Arial, sans-serif" font-weight="800" font-size="162" letter-spacing="6">CONTROL</text>
        <text x="800" y="555" text-anchor="middle" fill="#F2A900" font-family="'Plus Jakarta Sans', Arial, sans-serif" font-weight="800" font-size="48" letter-spacing="16">CONNECT TO CONTROL</text>
        <text x="800" y="665" text-anchor="middle" fill="#B4C0D2" font-family="'Plus Jakarta Sans', Arial, sans-serif" font-weight="600" font-size="34">MOTOR STARTERS  •  CONTROL PANELS  •  PUMP AUTOMATION</text>
        <text x="800" y="760" text-anchor="middle" fill="#00B87C" font-family="'Plus Jakarta Sans', Arial, sans-serif" font-weight="700" font-size="30">AUTHORIZED DEALER  |  NAKSHATRA MARKETING, KALABURAGI</text>
      </svg>`;
    }
    // Default slot3-dark (Splash / Packaging lockup)
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 820 260" width="820" height="260">
      <rect width="820" height="260" rx="24" fill="#0A0D12"/>
      <polygon points="56,48 94,48 130,142 108,168" fill="#E59400"/>
      <polygon points="108,168 140,168 190,48 152,48" fill="#F2A900"/>
      <rect x="206" y="100" width="46" height="16" rx="6" fill="#00B87C"/>
      <text x="272" y="148" fill="#FFFFFF" font-family="'Plus Jakarta Sans', Arial, sans-serif" font-weight="800" font-size="96" letter-spacing="4">CONTROL</text>
      <text x="410" y="216" text-anchor="middle" fill="#F2A900" font-family="'Plus Jakarta Sans', Arial, sans-serif" font-weight="800" font-size="28" letter-spacing="12">CONNECT TO CONTROL</text>
    </svg>`;
  }

  function renderBrandAssetPreviews() {
    $('slot1Preview').innerHTML = `<div style="width:110px;height:110px;">${getBrandSvg('slot1').replace('width="512" height="512"', 'width="110" height="110"')}</div>`;
    $('slot2Preview').innerHTML = `<div style="width:100%;max-width:260px;">${getBrandSvg('slot2-dark').replace('width="640" height="120"', 'width="100%" height="auto"')}</div>`;
    $('slot3Preview').innerHTML = `<div style="width:100%;max-width:280px;">${getBrandSvg('slot3-dark').replace('width="820" height="260"', 'width="100%" height="auto"')}</div>`;
  }

  function downloadBrandAsset(slot, format, customSize) {
    const svgStr = getBrandSvg(slot);
    if (format === 'svg') {
      const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
      triggerDownload(blob, `vcontrol-${slot}.svg`);
      showToast(`Downloaded vcontrol-${slot}.svg`);
      return;
    }

    const img = new Image();
    const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    img.onload = () => {
      const w = customSize ? parseInt(customSize, 10) : img.naturalWidth || 1024;
      const h = customSize ? parseInt(customSize, 10) : img.naturalHeight || 512;
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      canvas.toBlob((blob) => {
        const suffix = customSize ? `-${customSize}px` : '';
        triggerDownload(blob, `vcontrol-${slot}${suffix}.png`);
        showToast(`Downloaded vcontrol-${slot}${suffix}.png`);
      }, 'image/png');
    };
    img.src = url;
  }

  function triggerDownload(blob, filename) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 500);
  }

  // --- Promo & Dealer Card Maker (HTML5 Canvas) ---
  function renderPromoCanvas() {
    const canvas = $('promoCanvas');
    if (!canvas) return;
    const dims = {
      status: { w: 1080, h: 1920 },
      square: { w: 1080, h: 1080 },
      portrait: { w: 1080, h: 1350 }
    }[currentPromoFormat] || { w: 1080, h: 1920 };

    canvas.width = dims.w;
    canvas.height = dims.h;
    const ctx = canvas.getContext('2d');
    const W = dims.w;
    const H = dims.h;

    // Deep Obsidian background
    ctx.fillStyle = '#0A0D12';
    ctx.fillRect(0, 0, W, H);

    // Subtle industrial grid
    ctx.strokeStyle = 'rgba(36, 48, 68, 0.45)';
    ctx.lineWidth = 2;
    for (let x = 0; x < W; x += 90) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
    }
    for (let y = 0; y < H; y += 90) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
    }

    // Top Gold Bar & Bottom Emerald Bar
    ctx.fillStyle = '#F2A900';
    ctx.fillRect(0, 0, W, 24);
    ctx.fillStyle = '#00B87C';
    ctx.fillRect(0, H - 24, W, 24);

    // Brand Header Lockup
    const topY = currentPromoFormat === 'status' ? 150 : 95;
    ctx.fillStyle = '#F2A900';
    ctx.font = '800 84px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('V - CONTROL', W / 2, topY);

    ctx.fillStyle = '#00B87C';
    ctx.font = '700 28px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('CONNECT TO CONTROL', W / 2, topY + 48);

    // Offer Badge Pill
    const badge = ($('promoBadgeInput').value || 'DEALER SPECIAL').toUpperCase();
    const badgeY = topY + (currentPromoFormat === 'status' ? 160 : 110);
    ctx.fillStyle = 'rgba(242, 169, 0, 0.16)';
    ctx.strokeStyle = '#F2A900';
    ctx.lineWidth = 3;
    roundRect(ctx, W * 0.12, badgeY, W * 0.76, 74, 37);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#F2A900';
    ctx.font = '800 30px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText(badge, W / 2, badgeY + 48);

    // Main Card Panel
    const cardY = badgeY + 125;
    const cardH = currentPromoFormat === 'status' ? 920 : (currentPromoFormat === 'portrait' ? 620 : 460);
    ctx.fillStyle = '#121720';
    ctx.strokeStyle = '#33435E';
    ctx.lineWidth = 3;
    roundRect(ctx, 72, cardY, W - 144, cardH, 32);
    ctx.fill();
    ctx.stroke();

    // Headline (wrapped)
    const headline = $('promoHeadlineInput').value || 'V-CONTROL Motor Starter';
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 66px "Lora", Georgia, serif';
    const nextY = drawWrappedText(ctx, headline, W / 2, cardY + 120, W - 220, 82);

    // Divider
    ctx.fillStyle = '#00B87C';
    ctx.fillRect(W / 2 - 90, nextY + 20, 180, 6);

    // Specs / Features
    const specs = $('promoSpecsInput').value || '';
    ctx.fillStyle = '#B4C0D2';
    ctx.font = '600 38px "Plus Jakarta Sans", Arial, sans-serif';
    drawWrappedText(ctx, specs, W / 2, nextY + 95, W - 240, 56);

    // Footer
    const footer = $('promoFooterInput').value.trim();
    if (footer) {
      ctx.fillStyle = '#F2A900';
      ctx.font = '700 34px "Plus Jakarta Sans", Arial, sans-serif';
      ctx.fillText(footer, W / 2, H - 105);
    }
    ctx.fillStyle = '#7C8BA1';
    ctx.font = '600 24px "Plus Jakarta Sans", Arial, sans-serif';
    ctx.fillText('vcontrol.in  •  Industrial Grade Reliability', W / 2, H - 56);
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawWrappedText(ctx, text, cx, startY, maxWidth, lineHeight) {
    const words = String(text).split(/\s+/);
    let line = '';
    let y = startY;
    for (let i = 0; i < words.length; i++) {
      const test = line ? `${line} ${words[i]}` : words[i];
      if (ctx.measureText(test).width > maxWidth && line) {
        ctx.fillText(line, cx, y);
        line = words[i];
        y += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) {
      ctx.fillText(line, cx, y);
      y += lineHeight;
    }
    return y;
  }

  function sharePromoWhatsApp() {
    const canvas = $('promoCanvas');
    const headline = $('promoHeadlineInput').value || 'V-CONTROL';
    const specs = $('promoSpecsInput').value || '';
    const shareText = `V-CONTROL — ${headline}\n${specs}\nCONNECT TO CONTROL`;

    canvas.toBlob(async (blob) => {
      const file = new File([blob], 'vcontrol-promo.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try {
          await navigator.share({ title: headline, text: shareText, files: [file] });
          return;
        } catch (e) {
          // User cancelled or unsupported
        }
      }
      triggerDownload(blob, 'vcontrol-promo.png');
      window.open(`https://wa.me/?text=${encodeURIComponent(shareText)}`, '_blank', 'noopener');
      showToast('Image saved! Attach it in the opened WhatsApp chat.');
    }, 'image/png');
  }

  // --- Owner Panel (PIN Lock, SKU CRUD, Preset CRUD, Cloud & Backup) ---
  function openOwnerModal() {
    $('ownerModal').classList.add('open');
    if (ownerUnlocked) {
      $('ownerPinGate').style.display = 'none';
      $('ownerUnlockedView').style.display = 'block';
      renderOwnerLists();
      populateCloudInputs();
    } else {
      $('ownerPinGate').style.display = 'block';
      $('ownerUnlockedView').style.display = 'none';
      $('pinInput').value = '';
      $('pinErrorMsg').style.display = 'none';
      setTimeout(() => $('pinInput').focus(), 80);
    }
  }

  function closeOwnerModal() {
    $('ownerModal').classList.remove('open');
  }

  function updateOwnerLockBadge() {
    const btn = $('ownerLockBtn');
    if (ownerUnlocked) {
      btn.classList.add('unlocked');
      $('ownerLockIcon').innerHTML = '&#128275;';
      $('ownerLockLabel').textContent = 'Unlocked';
    } else {
      btn.classList.remove('unlocked');
      $('ownerLockIcon').innerHTML = '&#128274;';
      $('ownerLockLabel').textContent = 'Owner';
    }
  }

  function renderOwnerLists() {
    // SKU list
    $('skuListContainer').innerHTML = state.skus.map((s) => `
      <div class="list-item">
        <div>
          <div class="list-item-title">${escapeHtml(s.code)} — ${escapeHtml(s.name)}</div>
          <div class="list-item-sub">MRP &#8377;${escapeHtml(s.mrp)} &middot; Next S/N: ${escapeHtml(formatSerial(s, 0))}</div>
        </div>
        <div class="chip-row">
          <button class="btn btn-secondary btn-sm sku-edit-btn" data-id="${escapeHtml(s.id)}" type="button">Edit</button>
          <button class="btn btn-secondary btn-sm sku-dup-btn" data-id="${escapeHtml(s.id)}" type="button">Duplicate</button>
          ${state.skus.length > 1 ? `<button class="btn btn-danger btn-sm sku-del-btn" data-id="${escapeHtml(s.id)}" type="button">Delete</button>` : ''}
        </div>
      </div>
    `).join('');

    // Preset list
    $('presetListContainer').innerHTML = state.presets.map((p) => `
      <div class="list-item">
        <div>
          <div class="list-item-title">${escapeHtml(p.name)} ${p.locked ? '<span class="studio-badge">Default</span>' : ''}</div>
          <div class="list-item-sub">Page ${p.pageW}&times;${p.pageH}mm &middot; Label ${p.labelW}&times;${p.labelH}mm &middot; ${p.cols}&times;${p.rows} &middot; Gap ${p.colGap}/${p.rowGap}mm</div>
        </div>
        <div>
          ${!p.locked ? `<button class="btn btn-danger btn-sm preset-del-btn" data-id="${escapeHtml(p.id)}" type="button">Delete</button>` : ''}
        </div>
      </div>
    `).join('');
  }

  function populateCloudInputs() {
    $('sbUrlInput').value = cloudCfg.url || '';
    $('sbKeyInput').value = cloudCfg.key || '';
    $('sbWorkspaceInput').value = cloudCfg.workspace || 'vcontrol-kalaburagi-main';
  }

  function resetSkuForm() {
    $('editSkuId').value = '';
    $('skuFormTitle').textContent = 'Add New SKU';
    $('fSkuCode').value = '';
    $('fSkuCategory').value = 'MOTOR STARTER';
    $('fSkuName').value = '';
    $('fSkuSpecs').value = '';
    $('fSkuMrp').value = '';
    $('fSkuWarranty').value = '12 Months';
    $('fSkuPrefix').value = 'VC-26-';
    $('fSkuNextSerial').value = '1';
  }

  function saveSkuFromForm() {
    const code = $('fSkuCode').value.trim();
    const name = $('fSkuName').value.trim();
    if (!code || !name) {
      showToast('Please enter both SKU Code and Model Name');
      return;
    }
    const editId = $('editSkuId').value;
    const obj = {
      id: editId || `sku-${Date.now()}`,
      code,
      category: $('fSkuCategory').value.trim() || 'V-CONTROL',
      name,
      specs: $('fSkuSpecs').value.trim() || 'Industrial Grade',
      mrp: $('fSkuMrp').value.trim() || '0',
      warranty: $('fSkuWarranty').value.trim() || '12 Months',
      serialPrefix: $('fSkuPrefix').value.trim() || `${code}-`,
      nextSerial: Math.max(1, parseInt($('fSkuNextSerial').value, 10) || 1)
    };
    const idx = state.skus.findIndex((s) => s.id === obj.id);
    if (idx >= 0) state.skus[idx] = obj;
    else state.skus.push(obj);

    saveState(true);
    populateSelectors();
    $('skuSelect').value = obj.id;
    renderLabelPreview();
    renderOwnerLists();
    refresh3DMockup();
    resetSkuForm();
    showToast(`Saved SKU ${obj.code}`);
  }

  function savePresetFromForm() {
    const name = $('fPresetName').value.trim();
    if (!name) {
      showToast('Please enter a name for the label size preset');
      return;
    }
    const preset = {
      id: `preset-${Date.now()}`,
      name,
      pageW: parseFloat($('fPageW').value) || 210,
      pageH: parseFloat($('fPageH').value) || 297,
      labelW: parseFloat($('fLabelW').value) || 99.1,
      labelH: parseFloat($('fLabelH').value) || 68,
      cols: Math.max(1, parseInt($('fCols').value, 10) || 2),
      rows: Math.max(1, parseInt($('fRows').value, 10) || 4),
      marginTop: Math.max(0, parseFloat($('fMarginTop').value) || 0),
      marginLeft: Math.max(0, parseFloat($('fMarginLeft').value) || 0),
      colGap: Math.max(0, parseFloat($('fColGap').value) || 0),
      rowGap: Math.max(0, parseFloat($('fRowGap').value) || 0),
      locked: false
    };
    state.presets.push(preset);
    saveState(true);
    populateSelectors();
    $('presetSelect').value = preset.id;
    renderLabelPreview();
    renderOwnerLists();
    $('fPresetName').value = '';
    showToast(`Added label preset: ${preset.name}`);
  }

  function refresh3DMockup() {
    if (!window.VControl3D || !$('m3dSkuSelect')) return;
    const id = $('m3dSkuSelect').value;
    const sku = state.skus.find((s) => s.id === id) || state.skus[0];
    if (!sku) return;
    const sn = formatSerial(sku, 0);
    const batchDate = ($('batchDateInput') && $('batchDateInput').value.trim()) || 'MFG: Dec 2026';
    window.VControl3D.render3DScene(sku, sn, current3dTemplate, batchDate);
  }

  // --- Event Binding & Init ---
  function bindEvents() {
    // Main tabs
    document.querySelectorAll('.nav-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.nav-tab').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        $(`tab-${btn.dataset.tab}`).classList.add('active');
        if (btn.dataset.tab === 'promo') renderPromoCanvas();
        if (btn.dataset.tab === 'mockup3d') refresh3DMockup();
      });
    });

    // Label controls
    $('skuSelect').addEventListener('change', () => {
      renderLabelPreview();
      if ($('m3dSkuSelect')) {
        $('m3dSkuSelect').value = $('skuSelect').value;
        refresh3DMockup();
      }
    });
    if ($('m3dSkuSelect')) {
      $('m3dSkuSelect').addEventListener('change', refresh3DMockup);
    }
    document.querySelectorAll('#m3dTemplateChips .chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('#m3dTemplateChips .chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        current3dTemplate = chip.dataset.template;
        refresh3DMockup();
      });
    });
    $('presetSelect').addEventListener('change', renderLabelPreview);
    $('qtyInput').addEventListener('input', () => {
      document.querySelectorAll('.qty-chip').forEach((c) => c.classList.toggle('active', c.dataset.qty === $('qtyInput').value));
      renderLabelPreview();
    });
    $('batchDateInput').addEventListener('input', renderLabelPreview);
    $('toggleQR').addEventListener('change', renderLabelPreview);
    $('toggleBarcode').addEventListener('change', renderLabelPreview);
    $('toggleCutLines').addEventListener('change', renderLabelPreview);

    document.querySelectorAll('#templateChips .chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('#templateChips .chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        currentTemplate = chip.dataset.template;
        renderLabelPreview();
      });
    });

    document.querySelectorAll('.qty-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('.qty-chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        $('qtyInput').value = chip.dataset.qty;
        renderLabelPreview();
      });
    });

    $('printSheetBtn').addEventListener('click', printLabelSheet);
    $('advanceSerialBtn').addEventListener('click', advanceSerialCounter);

    // Brand Asset downloads
    document.querySelectorAll('.asset-dl').forEach((btn) => {
      btn.addEventListener('click', () => {
        downloadBrandAsset(btn.dataset.slot, btn.dataset.format, btn.dataset.size);
      });
    });

    // Promo Maker controls
    document.querySelectorAll('#promoFormatChips .chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        document.querySelectorAll('#promoFormatChips .chip').forEach((c) => c.classList.remove('active'));
        chip.classList.add('active');
        currentPromoFormat = chip.dataset.format;
        renderPromoCanvas();
      });
    });

    $('promoSkuPull').addEventListener('change', () => {
      const sku = state.skus.find((s) => s.id === $('promoSkuPull').value);
      if (!sku) return;
      $('promoHeadlineInput').value = sku.name;
      $('promoSpecsInput').value = `${sku.specs} · MRP ₹${sku.mrp} · ${sku.warranty} Warranty`;
      renderPromoCanvas();
    });

    ['promoBadgeInput', 'promoHeadlineInput', 'promoSpecsInput', 'promoFooterInput'].forEach((id) => {
      $(id).addEventListener('input', renderPromoCanvas);
    });

    $('downloadPromoBtn').addEventListener('click', () => {
      $('promoCanvas').toBlob((blob) => {
        triggerDownload(blob, `vcontrol-promo-${currentPromoFormat}.png`);
        showToast('Promo card PNG downloaded');
      }, 'image/png');
    });
    $('sharePromoBtn').addEventListener('click', sharePromoWhatsApp);

    // Owner Modal
    $('ownerLockBtn').addEventListener('click', openOwnerModal);
    $('openOwnerFromLabel').addEventListener('click', openOwnerModal);
    $('closeOwnerModal').addEventListener('click', closeOwnerModal);
    $('ownerModal').addEventListener('click', (e) => {
      if (e.target === $('ownerModal')) closeOwnerModal();
    });

    $('unlockOwnerBtn').addEventListener('click', () => {
      if ($('pinInput').value.trim() === String(state.pin)) {
        ownerUnlocked = true;
        updateOwnerLockBadge();
        $('ownerPinGate').style.display = 'none';
        $('ownerUnlockedView').style.display = 'block';
        renderOwnerLists();
        populateCloudInputs();
        showToast('Owner Panel unlocked');
      } else {
        $('pinErrorMsg').style.display = 'block';
      }
    });

    $('pinInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') $('unlockOwnerBtn').click();
    });

    document.querySelectorAll('.owner-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.owner-tab').forEach((b) => b.classList.remove('active'));
        document.querySelectorAll('.owner-subpanel').forEach((p) => (p.style.display = 'none'));
        btn.classList.add('active');
        $(`otab-${btn.dataset.otab}`).style.display = 'block';
      });
    });

    // SKU List delegated actions
    $('skuListContainer').addEventListener('click', (e) => {
      const btn = e.target.closest('button');
      if (!btn) return;
      const id = btn.dataset.id;
      const sku = state.skus.find((s) => s.id === id);
      if (!sku) return;

      if (btn.classList.contains('sku-edit-btn')) {
        $('editSkuId').value = sku.id;
        $('skuFormTitle').textContent = `Editing: ${sku.code}`;
        $('fSkuCode').value = sku.code;
        $('fSkuCategory').value = sku.category || '';
        $('fSkuName').value = sku.name;
        $('fSkuSpecs').value = sku.specs || '';
        $('fSkuMrp').value = sku.mrp || '';
        $('fSkuWarranty').value = sku.warranty || '';
        $('fSkuPrefix').value = sku.serialPrefix || '';
        $('fSkuNextSerial').value = sku.nextSerial || 1;
      } else if (btn.classList.contains('sku-dup-btn')) {
        const copy = structuredCloneCompat(sku);
        copy.id = `sku-${Date.now()}`;
        copy.code = `${sku.code}-COPY`;
        copy.name = `${sku.name} (Copy)`;
        copy.nextSerial = 1;
        state.skus.push(copy);
        saveState(true);
        populateSelectors();
        renderOwnerLists();
        showToast(`Duplicated ${sku.code}`);
      } else if (btn.classList.contains('sku-del-btn')) {
        state.skus = state.skus.filter((s) => s.id !== id);
        saveState(true);
        populateSelectors();
        renderLabelPreview();
        renderOwnerLists();
        showToast('SKU deleted');
      }
    });

    $('saveSkuBtn').addEventListener('click', saveSkuFromForm);
    $('resetSkuFormBtn').addEventListener('click', resetSkuForm);

    // Preset List delegated delete
    $('presetListContainer').addEventListener('click', (e) => {
      const btn = e.target.closest('.preset-del-btn');
      if (!btn) return;
      state.presets = state.presets.filter((p) => p.id !== btn.dataset.id);
      saveState(true);
      populateSelectors();
      renderLabelPreview();
      renderOwnerLists();
      showToast('Label size preset deleted');
    });

    $('savePresetBtn').addEventListener('click', savePresetFromForm);

    // Cloud Sync controls
    $('saveCloudBtn').addEventListener('click', async () => {
      cloudCfg.url = $('sbUrlInput').value.trim();
      cloudCfg.key = $('sbKeyInput').value.trim();
      cloudCfg.workspace = $('sbWorkspaceInput').value.trim() || 'vcontrol-kalaburagi-main';
      saveCloudCfg();
      const ok = await syncPushCloud();
      if (ok) showToast('Cloud Sync connected & data uploaded!');
    });

    $('pullCloudBtn').addEventListener('click', () => {
      cloudCfg.url = $('sbUrlInput').value.trim();
      cloudCfg.key = $('sbKeyInput').value.trim();
      cloudCfg.workspace = $('sbWorkspaceInput').value.trim() || 'vcontrol-kalaburagi-main';
      saveCloudCfg();
      syncPullCloud(false);
    });

    // Security & Backup
    $('updatePinBtn').addEventListener('click', () => {
      const p = $('newPinInput').value.trim();
      if (p.length < 4) {
        showToast('PIN must be at least 4 digits');
        return;
      }
      state.pin = p;
      saveState(true);
      $('newPinInput').value = '';
      showToast('Owner PIN updated');
    });

    $('lockOwnerNowBtn').addEventListener('click', () => {
      ownerUnlocked = false;
      updateOwnerLockBadge();
      closeOwnerModal();
      showToast('Owner Panel locked');
    });

    $('exportJsonBtn').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      triggerDownload(blob, `vcontrol-studio-backup-${new Date().toISOString().slice(0, 10)}.json`);
      showToast('JSON backup downloaded');
    });

    $('importJsonInput').addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const imported = JSON.parse(reader.result);
          if (!Array.isArray(imported.skus) || !Array.isArray(imported.presets)) {
            throw new Error('Invalid backup structure');
          }
          state = imported;
          saveState(true);
          populateSelectors();
          renderLabelPreview();
          renderOwnerLists();
          renderPromoCanvas();
          showToast('Backup restored successfully');
        } catch (err) {
          showToast('Invalid JSON backup file');
        }
      };
      reader.readAsText(file);
    });

    // PWA Install Prompt
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      $('installBtn').style.display = 'inline-flex';
    });

    $('installBtn').addEventListener('click', async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      $('installBtn').style.display = 'none';
    });
  }

  function init() {
    const now = new Date();
    const monthYear = now.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
    $('batchDateInput').value = `MFG: ${monthYear}`;

    populateSelectors();
    renderLabelPreview();
    renderBrandAssetPreviews();
    renderPromoCanvas();
    refresh3DMockup();
    if (window.VControl3D) window.VControl3D.bind3DControls(showToast);
    bindEvents();
    updateOwnerLockBadge();

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }

    if (cloudCfg.url && cloudCfg.key) {
      syncPullCloud(true);
    } else {
      updateSyncPill(false, 'Local Mode');
    }

    console.info(`V-Control Studio ${APP_VERSION} initialized.`);
  }

  document.addEventListener('DOMContentLoaded', init);
})();
