// Balkan Vice Roleplay — Prop Attachment Editor (dev alat) NUI
(() => {
  'use strict';

  const $ = (id) => document.getElementById(id);
  const RES = typeof GetParentResourceName === 'function' ? GetParentResourceName() : 'dev_propattacheditor';

  const fit = () => { document.documentElement.style.fontSize = `${(16 * window.innerHeight) / 1080}px`; };
  fit();
  window.addEventListener('resize', fit);

  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v, fallback = 0) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  };
  const rnd = (n, d = 4) => {
    const m = Math.pow(10, d);
    return Math.round(num(n) * m) / m;
  };
  const fmt = (n, d = 3) => {
    const v = num(n);
    return v.toFixed(d).replace(/\.?0+$/, '') || '0';
  };
  const tagHex = (tag) => {
    const n = Number(tag);
    if (!Number.isFinite(n) || n === 0) return '0x00000000';
    return '0x' + ((n >>> 0).toString(16).toUpperCase().padStart(8, '0'));
  };
  const parseTag = (raw) => {
    const s = String(raw || '').trim();
    if (!s) return null;
    const hex = s.match(/^0x([0-9a-f]+)$/i);
    if (hex) {
      const n = parseInt(hex[1], 16);
      return Number.isFinite(n) && n > 0 ? n >>> 0 : null;
    }
    const dec = Number(s);
    if (Number.isFinite(dec) && dec > 0) return (Math.floor(dec) >>> 0);
    return null;
  };

  let LANG = 'en';
  const tr = (en, sr) => (LANG === 'sr' ? sr : en);
  const boneLabel = (b) => (!b ? '' : (LANG === 'sr' ? (b.labelSr || b.label || b.name || '') : (b.label || b.labelSr || b.name || '')));
  const animCatLabel = (c) => (!c ? '' : (LANG === 'sr' ? (c.labelSr || c.label || c.id || '') : (c.label || c.labelSr || c.id || '')));

  let S = null;
  let localProps = [];
  let tab = 'props';
  let stepPos = 0.05;
  let stepRot = 5.0;
  let gizmoMode = 'pos';
  let exportFormat = 'lua';
  let toastTimer = 0;
  let transformSendTimer = 0;
  let gizmoDrag = null;
  let SCEN = { groups: [], list: [] };
  let scenFiltered = [];
  let scenGroupSel = 9;
  let scenSearchText = '';
  let animCategoryId = 'interaction_prop';
  let animSearchText = '';
  let animResults = [];
  let animLoadedKey = '';
  let animBusy = false;
  let animSearchTimer = 0;
  let propGroupId = '';
  let propSearchText = '';
  let propResults = [];
  let propTotal = 0;
  let propLoadedKey = '';
  let propBusy = false;
  let propSearchTimer = 0;
  let newModelDraft = null;

  // ---- Custom dropdown (nativni <select> popup se ne otvara pouzdano u NUI-ju) --------------------
  function ddButton(id, text, key, extra = '') {
    return `<button type="button" id="${id}" class="input dd-btn" data-dd-toggle="${esc(key)}" ${extra}><span class="dd-label">${esc(text)}</span><span class="dd-caret">▾</span></button>`;
  }

  function setDdButton(id, text) {
    const b = $(id);
    if (!b) return;
    const l = b.querySelector('.dd-label');
    if (l) l.textContent = String(text ?? '');
    else b.textContent = String(text ?? '');
  }

  function closeDd() {
    const pop = $('ddPopup');
    if (pop) pop.hidden = true;
    const open = document.querySelector('.dd-btn.dd-open');
    if (open) open.classList.remove('dd-open');
  }

  function openDd(btn, items, current, onPick) {
    if (!btn) return;
    let pop = $('ddPopup');
    if (!pop) {
      pop = document.createElement('div');
      pop.id = 'ddPopup';
      pop.className = 'dd-popup';
      pop.hidden = true;
      document.body.appendChild(pop);
      pop.addEventListener('click', (e) => {
        const opt = e.target.closest('.dd-opt');
        if (!opt) return;
        const idx = Number(opt.dataset.ddIndex);
        const pick = pop._onPick;
        const it = pop._items ? pop._items[idx] : null;
        closeDd();
        if (pick && it) pick(it);
      });
    }
    closeDd();
    if (!Array.isArray(items) || !items.length) {
      pop.innerHTML = `<div class="dd-empty">${esc(tr('No options', 'Nema opcija'))}</div>`;
      pop._items = [];
      pop._onPick = null;
    } else {
      pop.innerHTML = items.map((it, i) => {
        const active = String(it.value) === String(current);
        const sub = it.sub ? `<small>${esc(it.sub)}</small>` : '';
        return `<button type="button" class="dd-opt${active ? ' active' : ''}" data-dd-index="${i}"><span>${esc(it.label)}</span>${sub}</button>`;
      }).join('');
      pop._items = items;
      pop._onPick = onPick || null;
    }
    const r = btn.getBoundingClientRect();
    const panel = $('panel') ? $('panel').getBoundingClientRect() : null;
    const maxW = panel ? panel.width - 20 : window.innerWidth - 20;
    const width = Math.min(Math.max(r.width, 200), maxW);
    pop.style.width = `${Math.max(140, width)}px`;
    pop.style.left = `${Math.max(8, Math.min(r.left, window.innerWidth - width - 8))}px`;
    pop.style.top = `${Math.min(window.innerHeight - 12, r.bottom + 4)}px`;
    pop.hidden = false;
    btn.classList.add('dd-open');
    requestAnimationFrame(() => {
      const pr = pop.getBoundingClientRect();
      if (pr.bottom > window.innerHeight - 10) {
        pop.style.top = `${Math.max(8, r.top - Math.min(pr.height, 300) - 4)}px`;
      }
    });
  }

  document.addEventListener('mousedown', (e) => {
    const pop = $('ddPopup');
    if (!pop || pop.hidden) return;
    if (pop.contains(e.target)) return;
    if (e.target.closest('[data-dd-toggle]')) return;
    closeDd();
  });

  async function post(path, data = {}) {
    try {
      const res = await fetch(`https://${RES}/${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify(data),
      });
      return await res.json().catch(() => ({ ok: false }));
    } catch (_) {
      return { ok: false };
    }
  }

  function toast(text, ok = false) {
    const el = $('toast');
    if (!el) return;
    el.textContent = String(text || '');
    el.classList.toggle('ok', ok === true);
    el.classList.toggle('err', ok !== true);
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 3600);
  }

  function selectedProp() {
    if (!S || !localProps.length) return null;
    return localProps[Math.max(0, Math.min(localProps.length - 1, (Number(S.selected) || 1) - 1))] || null;
  }

  function selectedBone() {
    const p = selectedProp();
    if (!p || !S) return null;
    return (S.bones || []).find((b) => Number(b.tag) === Number(p.boneTag)) || null;
  }

  function copyText(text) {
    const s = String(text || '');
    if (!s) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(s).then(() => toast(tr('Copied to clipboard.', 'Kopirano u clipboard.'), true)).catch(() => {});
      }
    } catch (_) {}
    const ta = document.createElement('textarea');
    ta.value = s;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (_) {}
    document.body.removeChild(ta);
    post('copy', { text: s, format: exportFormat });
    toast(tr('Data copied and printed to console.', 'Podaci su kopirani i ispisani u konzolu.'), true);
  }

  // ---- Render: Propovi ----------------------------------------------------------------------------
  function renderPropsTab() {
    const p = selectedProp();
    const bones = Array.isArray(S.bones) ? S.bones : [];
    const maxProps = Number(S.maxProps) || 10;
    const pc = (S && S.propCatalog) || {};
    const pcGroups = Array.isArray(pc.groups) ? pc.groups : [];
    const pcTotal = Number(pc.total) || 0;
    const curPropGroup = pcGroups.find((g) => String(g.id) === String(propGroupId));
    const propGroupLabel = propGroupId
      ? `${propGroupId} (${curPropGroup ? Number(curPropGroup.count) || 0 : '?'})`
      : tr(`All groups (${pcTotal})`, `Sve grupe (${pcTotal})`);
    const newModelValue = newModelDraft != null ? newModelDraft : (S.defaultModel || 'prop_am_weedwacker_01a');
    const rows = localProps.map((pr, i) => `
      <button type="button" class="prop-row${i + 1 === Number(S.selected) ? ' active' : ''}" data-select-prop="${i + 1}">
        <span class="prop-idx">#${i + 1}</span>
        <span class="prop-copy">
          <strong>${esc(pr.model)}</strong>
          <small>${esc(pr.boneName || 'root')} (${tagHex(pr.boneTag)}) • x ${fmt(pr.x, 2)} y ${fmt(pr.y, 2)} z ${fmt(pr.z, 2)}</small>
        </span>
      </button>`).join('');

    const curBoneCfg = bones.find((b) => p && Number(b.tag) === Number(p.boneTag));
    const boneBtnText = curBoneCfg
      ? `${boneLabel(curBoneCfg)} — ${curBoneCfg.name} [${tagHex(curBoneCfg.tag)}]`
      : (p ? `CUSTOM — ${p.boneName || tr('bone', 'kost')} [${tagHex(p.boneTag)}]` : tr('Select bone', 'Izaberi kost'));
    const pBoneIndex = p ? (Number(p.boneIndex) || 0) : 0;

    $('tabBody').innerHTML = `
      <div class="card accent-top">
        <div class="card-head"><h3>${tr('ADD PROP', 'DODAJ PROP')}</h3><small>${localProps.length} / ${maxProps} ${tr('PROPS', 'PROPOVA')}</small></div>
        <div class="row">
          <input id="newModel" class="input mono" type="text" value="${esc(newModelValue)}" placeholder="prop_am_weedwacker_01a" autocomplete="off" spellcheck="false">
          <button class="btn sm" type="button" data-act="addProp" ${localProps.length >= maxProps ? 'disabled' : ''}>${tr('ADD', 'DODAJ')}</button>
        </div>
        <p class="note">${tr(`Model name (e.g. <b>prop_am_weedwacker_01a</b>) or 64-bit key <b>0x...</b>. New prop attaches to the default bone (<b>${esc(S.defaultBone || 'SKEL_R_Hand')}</b>).`, `Naziv modela (npr. <b>prop_am_weedwacker_01a</b>) ili 64-bit ključ <b>0x...</b>. Novi prop ide na podrazumevanu kost (<b>${esc(S.defaultBone || 'SKEL_R_Hand')}</b>).`)}</p>
        <div class="card-head" style="margin-top:0.72rem"><h3>${tr('PROP CATALOG', 'KATALOG PROPOVA')}</h3><small>${pcTotal ? tr(`${pcTotal} MODELS`, `${pcTotal} MODELA`) : tr('ALL PROPS', 'SVI PROPOVI')}</small></div>
        <div class="row prop-tools">
          ${ddButton('propGroupBtn', propGroupLabel, 'propGroup', `aria-label="${esc(tr('Prop group', 'Grupa propova'))}"`)}
          <input id="propSearch" class="input" type="text" value="${esc(propSearchText)}" placeholder="${esc(tr('Search props (e.g. weed, lawnmower, chair...)', 'Traži prop (npr. weed, lawnmower, chair...)'))}" autocomplete="off" spellcheck="false">
          <button class="btn sm ghost" type="button" data-act="propSearch">${tr('SEARCH', 'TRAŽI')}</button>
        </div>
        <select id="propList" class="input mono prop-search-list" size="5" aria-label="${esc(tr('Prop results', 'Rezultati propova'))}"></select>
        <p class="note prop-meta" id="propSearchInfo"></p>
      </div>

      <div class="card">
        <div class="card-head"><h3>${tr('PREPARED PROPS', 'PRIPREMLJENI PROPOVI')}</h3><small>${tr('SELECT TO EDIT', 'IZABERI ZA EDIT')}</small></div>
        <div class="prop-list">${rows || `<div class="empty">${esc(tr('No props. Add the first prop above.', 'Nema propova. Dodaj prvi prop gore.'))}</div>`}</div>
      </div>

      ${p ? `
      <div class="card accent-top">
        <div class="card-head"><h3>PROP #${Number(S.selected) || 1}</h3><small>${esc(p.boneName || 'CUSTOM')}</small></div>
        <div class="row" style="margin-bottom:0.45rem">
          <input id="propModel" class="input mono" type="text" value="${esc(p.model)}" placeholder="${esc(tr('model or 0x...', 'model ili 0x...'))}" autocomplete="off" spellcheck="false">
          <button class="btn sm" type="button" data-act="setModel">${tr('APPLY MODEL', 'PRIMENI MODEL')}</button>
        </div>
        <div class="row">
          ${ddButton('boneBtn', boneBtnText, 'bone', `aria-label="${esc(tr('Ped bone', 'Kost peda'))}"`)}
        </div>
        <div class="row" style="margin-top:0.42rem">
          <input id="boneTagInput" class="input mono" type="text" value="${esc(tagHex(p.boneTag))}" placeholder="${esc(tr('0xB35ABA83 or bone name', '0xB35ABA83 ili naziv'))}" autocomplete="off" spellcheck="false">
          <button class="btn sm ghost" type="button" data-act="setBoneTag">${tr('APPLY BONE', 'PRIMENI KOST')}</button>
        </div>
        <div class="bone-info">
          <span>${tr('Resolved bone index:', 'Resolved bone index:')} <b>${pBoneIndex > 0 ? pBoneIndex : tr('not found (root 0)', 'nije nađena (root 0)')}</b></span>
          <span>Tag: <b>${esc(tagHex(p.boneTag))}</b></span>
        </div>
        <div class="row" style="margin-top:0.55rem">
          <button class="btn sm ghost" type="button" data-act="duplicateProp">${tr('DUPLICATE', 'KLONIRAJ')}</button>
          <button class="btn sm danger" type="button" data-act="removeProp">${tr('REMOVE PROP', 'UKLONI PROP')}</button>
          <button class="btn sm ghost" type="button" data-nav="transform" style="margin-left:auto">TRANSFORM →</button>
        </div>
        <p class="note">${tr('Selecting a bone name from the list fills the tag automatically. You can also enter a custom joaat32 tag (hex) for any bone.', 'Ako izabereš naziv kosti iz liste, tag se automatski popunjava. Možeš upisati i svoj joaat32 tag (hex) za bilo koju kost.')}</p>
      </div>` : ''}
    `;
    fillPropList();
    const propKey = `${propGroupId}|${propSearchText}`;
    if (propLoadedKey !== propKey && !propBusy) runPropSearch();
    updatePropInfo();
  }

  // ---- Katalog svih propova (ragetools/vi-data objects.json → data/props.tsv) -----------------------
  function propGroupLabel(groupId) {
    const pc = (S && S.propCatalog) || {};
    const groups = Array.isArray(pc.groups) ? pc.groups : [];
    const total = Number(pc.total) || 0;
    if (!groupId) return tr(`All groups (${total})`, `Sve grupe (${total})`);
    const g = groups.find((x) => String(x.id) === String(groupId));
    return `${groupId} (${g ? Number(g.count) || 0 : '?'})`;
  }

  function updatePropInfo() {
    const el = $('propSearchInfo');
    if (!el) return;
    const pc = (S && S.propCatalog) || {};
    const catalogTotal = Number(pc.total) || 0;
    if (propBusy) {
      el.textContent = tr('Searching props...', 'Pretraga propova...');
      return;
    }
    if (!propResults.length) {
      const q = propSearchText.trim();
      el.textContent = LANG === 'sr'
        ? `Nema rezultata${q ? ` za „${q}“` : ''}. Ukupno u katalogu: ${catalogTotal} modela.`
        : `No results${q ? ` for "${q}"` : ''}. Catalog total: ${catalogTotal} models.`;
      return;
    }
    const shown = propResults.length;
    const matched = Number(propTotal) || shown;
    el.textContent = LANG === 'sr'
      ? `Prikazano ${shown} od ${matched} ${matched === 1 ? 'pronađenog modela' : 'pronađenih modela'}${matched > shown ? ` (suzi pretragu ili grupu)` : ''} • katalog: ${catalogTotal} modela.`
      : `Showing ${shown} of ${matched} matched ${matched === 1 ? 'model' : 'models'}${matched > shown ? ' (narrow the search or group)' : ''} • catalog: ${catalogTotal} models.`;
  }

  function fillPropList() {
    const sel = $('propList');
    if (!sel) return;
    if (!Array.isArray(propResults) || !propResults.length) {
      sel.innerHTML = `<option value="">${esc(tr('No results — change group or query', 'Nema rezultata — promeni grupu ili upit'))}</option>`;
      return;
    }
    const draft = String(newModelDraft != null ? newModelDraft : (($('newModel') || {}).value || '')).trim();
    sel.innerHTML = propResults.map((a, i) => {
      const selected = draft && draft === a.name;
      return `<option value="${i}"${selected ? ' selected' : ''}>${esc(a.name)} — ${esc(a.group)}</option>`;
    }).join('');
    const selectedOpt = sel.querySelector('option[selected]');
    if (selectedOpt && typeof selectedOpt.scrollIntoView === 'function') selectedOpt.scrollIntoView({ block: 'nearest' });
  }

  async function runPropSearch() {
    if (!S || propBusy) return;
    const group = propGroupId;
    const q = String(($('propSearch') ? $('propSearch').value : propSearchText) || '').trim();
    propSearchText = q;
    propBusy = true;
    updatePropInfo();
    let res = null;
    try {
      res = await post('searchProps', { group, query: q, limit: 150 });
    } finally {
      propBusy = false;
    }
    if (!S || group !== propGroupId || q !== propSearchText) return;
    propResults = (res && Array.isArray(res.items)) ? res.items : [];
    propTotal = Number(res && res.total) || propResults.length;
    propLoadedKey = `${group}|${q}`;
    if (tab === 'props') {
      fillPropList();
      updatePropInfo();
    }
  }

  // ---- Render: Transform + gizmo ------------------------------------------------------------------
  function renderTransformTab() {
    const p = selectedProp();
    if (!p) {
      $('tabBody').innerHTML = `<div class="card"><div class="empty">${esc(tr('No prop selected. Add a prop in the PROPS tab.', 'Nema izabranog propa. Dodaj prop u tabu PROPOVI.'))}</div></div>`;
      return;
    }
    const stepsPos = (S.steps && S.steps.pos) || [0.005, 0.01, 0.025, 0.05, 0.1, 0.25];
    const stepsRot = (S.steps && S.steps.rot) || [0.5, 1, 2.5, 5, 15, 45];
    const row = (axis, label, val, min, max, rangeStep, numStep) => `
      <div class="tf-row" data-row="${axis}">
        <label>${label}</label>
        <button class="mini" type="button" data-nudge="${axis}" data-dir="-1" title="−${axis}">−</button>
        <input class="input num" type="number" data-tf="${axis}" step="${numStep}" value="${fmt(val, 4)}">
        <input class="range" type="range" data-tf-range="${axis}" min="${min}" max="${max}" step="${rangeStep}" value="${Math.max(min, Math.min(max, num(val)))}">
        <button class="mini" type="button" data-nudge="${axis}" data-dir="1" title="+${axis}">+</button>
      </div>`;

    $('tabBody').innerHTML = `
      <div class="card accent-top">
        <div class="card-head"><h3>${tr('GIZMO & PRECISION POSITIONING', 'GIZMO & PRECIZNO POZICIONIRANJE')}</h3><small>${esc(p.boneName || 'CUSTOM')} • ${tagHex(p.boneTag)}</small></div>
        <div class="gizmo-card">
          <div class="gizmo-box">
            <svg id="gizmoSvg" viewBox="0 0 240 190" aria-label="Gizmo">
              <defs>
                <radialGradient id="gg" cx="50%" cy="50%" r="60%">
                  <stop offset="0%" stop-color="rgba(240,199,107,0.16)"/>
                  <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
                </radialGradient>
              </defs>
              <circle cx="120" cy="108" r="70" fill="url(#gg)" stroke="rgba(244,234,216,0.09)" stroke-dasharray="3 5"/>
              <line x1="120" y1="108" x2="196" y2="108" stroke="#ff6b7b" stroke-width="4" stroke-linecap="round" class="gizmo-axis" data-gizmo-axis="x"/>
              <line x1="120" y1="108" x2="72" y2="58" stroke="#77d777" stroke-width="4" stroke-linecap="round" class="gizmo-axis" data-gizmo-axis="y"/>
              <line x1="120" y1="108" x2="120" y2="28" stroke="#6bbdff" stroke-width="4" stroke-linecap="round" class="gizmo-axis" data-gizmo-axis="z"/>
              <circle cx="196" cy="108" r="10" fill="#ff6b7b" stroke="#090810" stroke-width="2" class="gizmo-axis" data-gizmo-axis="x"/>
              <circle cx="72" cy="58" r="10" fill="#77d777" stroke="#090810" stroke-width="2" class="gizmo-axis" data-gizmo-axis="y"/>
              <circle cx="120" cy="28" r="10" fill="#6bbdff" stroke="#090810" stroke-width="2" class="gizmo-axis" data-gizmo-axis="z"/>
              <text x="210" y="112" fill="#ff6b7b" font-size="13" font-family="Barlow Condensed" font-weight="700">X</text>
              <text x="54" y="58" fill="#77d777" font-size="13" font-family="Barlow Condensed" font-weight="700">Y</text>
              <text x="114" y="19" fill="#6bbdff" font-size="13" font-family="Barlow Condensed" font-weight="700">Z</text>
              <circle cx="120" cy="108" r="6" class="gizmo-origin"/>
            </svg>
          </div>
          <div class="gizmo-side">
            <div class="step-row">
              <label>${tr('Mode', 'Režim')}</label>
              <button class="btn sm ${gizmoMode === 'pos' ? 'active' : ''}" type="button" data-gizmo-mode="pos">${tr('POSITION', 'POZICIJA')}</button>
              <button class="btn sm ghost ${gizmoMode === 'rot' ? 'active' : ''}" type="button" data-gizmo-mode="rot">${tr('ROTATION', 'ROTACIJA')}</button>
            </div>
            <div class="step-row">
              <label>${tr('X/Y/Z step', 'Korak X/Y/Z')}</label>
              ${ddButton('stepPosBtn', String(stepPos), 'stepPos')}
            </div>
            <div class="step-row">
              <label>${tr('Rotation step', 'Korak rot')}</label>
              ${ddButton('stepRotBtn', String(stepRot), 'stepRot')}
            </div>
            <button class="btn sm ghost" type="button" data-act="resetTransform">${tr('RESET TRANSFORM (0)', 'RESET TRANSFORMA (0)')}</button>
            <p class="note" style="margin-top:0">${tr('Drag the colored gizmo axes for quick adjustments. <b>X</b> = red, <b>Y</b> = green, <b>Z</b> = blue. Rotation changes in degrees; if rotation looks inverted in game, use negative values.', 'Prevuci obojene ose na gizmu za brzu izmenu. <b>X</b> = crvena, <b>Y</b> = zelena, <b>Z</b> = plava. Rotacija se menja u stepenima; ako u igri rotacija deluje obrnuto, koristi negativne vrednosti.')}</p>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h3>${tr('POSITION (X / Y / Z)', 'POZICIJA (X / Y / Z)')}</h3><small>${tr('BONE-SPACE OFFSET', 'OFFSET U PROSTORU KOSTI')}</small></div>
        <div class="tf-table">
          ${row('x', 'X', p.x, -2, 2, 0.005, 0.001)}
          ${row('y', 'Y', p.y, -2, 2, 0.005, 0.001)}
          ${row('z', 'Z', p.z, -2, 2, 0.005, 0.001)}
        </div>
      </div>

      <div class="card">
        <div class="card-head"><h3>${tr('ROTATION (RX / RY / RZ)', 'ROTACIJA (RX / RY / RZ)')}</h3><small>${tr('DEGREES / RADIANS AS READ BY NATIVE', 'STEPENI / RADIJANI KAKO IH NATIVE ČITA')}</small></div>
        <div class="tf-table">
          ${row('rx', 'RX', p.rx, -180, 180, 0.5, 0.1)}
          ${row('ry', 'RY', p.ry, -180, 180, 0.5, 0.1)}
          ${row('rz', 'RZ', p.rz, -180, 180, 0.5, 0.1)}
        </div>
        <p class="note">${tr('Values are sent to Lua immediately and the prop is re-attached to the bone. If the prop does not move, check that the selected bone resolved (PROPS tab).', 'Vrednosti se odmah šalju u Lua i prop se ponovo kači na kost. Ako se prop ne pomera, proveri da li je izabrana kost razrešena (tab PROPOVI).')}</p>
      </div>
    `;
  }

  // ---- Render: Kamera + animacija -----------------------------------------------------------------
  function scenarioHex(h) {
    return '0x' + ((Number(h) >>> 0).toString(16).toUpperCase().padStart(8, '0'));
  }

  function fillScenarioSelect() {
    const sel = $('scenSelect');
    if (!sel) return;
    const q = String(($('scenSearch') ? $('scenSearch').value : scenSearchText) || '').trim().toLowerCase();
    const g = Number(scenGroupSel || 0);
    const curHash = parseTag(($('scenHash') || {}).value || '');
    const list = Array.isArray(SCEN.list) ? SCEN.list : [];
    scenFiltered = [];
    for (const s of list) {
      if (g && Number(s.g) !== g) continue;
      if (q && !String(s.n || '').toLowerCase().includes(q)) continue;
      scenFiltered.push(s);
    }
    if (!scenFiltered.length) {
      sel.innerHTML = `<option value="">${esc(tr('No scenarios for this filter', 'Nema scenarija za filter'))}</option>`;
      return;
    }
    sel.innerHTML = scenFiltered.map((s, i) => {
      const grp = (SCEN.groups || [])[Number(s.g) - 1] || '?';
      const selected = curHash && (Number(s.h) >>> 0) === (curHash >>> 0);
      return `<option value="${i}"${selected ? ' selected' : ''}>[${esc(grp)}] ${esc(s.n)} — ${scenarioHex(s.h)}</option>`;
    }).join('');
    if (curHash) {
      const selectedOpt = sel.querySelector('option[selected]');
      if (selectedOpt && typeof selectedOpt.scrollIntoView === 'function') selectedOpt.scrollIntoView({ block: 'nearest' });
    }
  }

  function fillAnimList() {
    const sel = $('animList');
    if (!sel) return;
    if (!Array.isArray(animResults) || !animResults.length) {
      sel.innerHTML = `<option value="">${esc(tr('No results — change category or query', 'Nema rezultata — promeni kategoriju ili upit'))}</option>`;
      return;
    }
    const curDict = ($('animDict') ? $('animDict').value : '').trim();
    const curClip = ($('animName') ? $('animName').value : '').trim();
    sel.innerHTML = animResults.map((a, i) => {
      const selected = curDict && curClip && curDict === a.dict && curClip === a.clip;
      const dur = Number(a.dur) > 0 ? `[${fmt(a.dur, 2)}s] ` : '';
      return `<option value="${i}"${selected ? ' selected' : ''}>${dur}${esc(a.clip)} — ${esc(a.dict)}</option>`;
    }).join('');
    const selectedOpt = sel.querySelector('option[selected]');
    if (selectedOpt && typeof selectedOpt.scrollIntoView === 'function') selectedOpt.scrollIntoView({ block: 'nearest' });
  }

  async function runAnimSearch() {
    if (!S || animBusy) return;
    const cat = animCategoryId;
    const q = String(($('animSearch') ? $('animSearch').value : animSearchText) || '').trim();
    animSearchText = q;
    animBusy = true;
    let res = null;
    try {
      res = await post('searchAnims', { category: cat, query: q, limit: 150 });
    } finally {
      animBusy = false;
    }
    if (!S || cat !== animCategoryId || q !== animSearchText) return;
    animResults = (res && Array.isArray(res.items)) ? res.items : [];
    animLoadedKey = `${cat}|${q}`;
    fillAnimList();
  }

  function renderCameraTab() {
    const cam = (S && S.cam) || {};
    const anim = (S && S.anim) || {};
    const animMode = anim.mode === 'scenario' ? 'scenario' : 'anim';
    const animStatus = anim.playing
      ? (animMode === 'scenario' ? tr('SCENARIO PLAYING', 'SCENARIO SVIRA') : tr('ANIMATION PLAYING', 'ANIMACIJA SVIRA'))
      : tr('STOPPED', 'ZAUSTAVLJENO');
    const defaultScen = (S && S.defaultScenario) || {};
    const scenHash = Number(anim.scenarioHash) || Number(defaultScen.hash) || 0x44A13EDA;
    const scenName = anim.scenarioName || defaultScen.name || 'Stand Weed Wacker Ground (Male)';
    const groups = Array.isArray(SCEN.groups) ? SCEN.groups : [];
    if (scenGroupSel == null) scenGroupSel = 9;
    if (groups.length && Number(scenGroupSel) > groups.length) scenGroupSel = 0;
    const curGroupLabel = Number(scenGroupSel) === 0
      ? tr(`All groups (${(SCEN.list || []).length})`, `Sve grupe (${(SCEN.list || []).length})`)
      : `${groups[Number(scenGroupSel) - 1] || tr('Group', 'Grupa')} (${(SCEN.list || []).filter((s) => Number(s.g) === Number(scenGroupSel)).length})`;
    const animCats = Array.isArray(S.animCategories) ? S.animCategories : [];
    if (!animCats.some((c) => c.id === animCategoryId)) animCategoryId = animCats.length ? animCats[0].id : '';
    const curAnimCat = animCats.find((c) => c.id === animCategoryId) || null;
    const animCatLabelText = curAnimCat ? `${animCatLabel(curAnimCat)} (${curAnimCat.clips})` : tr('No categories', 'Nema kategorija');
    const totalAnimClips = animCats.reduce((n, c) => n + (Number(c.clips) || 0), 0);
    $('tabBody').innerHTML = `
      <div class="card accent-top">
        <div class="card-head"><h3>${tr('CAMERA', 'KAMERA')}</h3><small>${tr('ORBIT AROUND PLAYER', 'ORBIT OKO IGRAČA')}</small></div>
        <div class="row" style="margin-bottom:0.55rem">
          <label class="tag gold" style="cursor:pointer"><input id="camEnabled" type="checkbox" ${cam.enabled !== false ? 'checked' : ''} style="margin-right:0.4rem"> ${tr('USE EDITOR CAMERA', 'KORISTI EDITOR KAMERU')}</label>
          <button class="btn sm ghost" type="button" data-act="resetCam" style="margin-left:auto">${tr('RESET CAMERA', 'RESET KAMERE')}</button>
        </div>
        <div class="cam-grid">
          <div class="cam-cell">
            <label>${tr('YAW (left/right)', 'YAW (levo/desno)')}</label>
            <div class="val"><input class="range" type="range" data-cam="yaw" min="-180" max="180" step="1" value="${num(cam.yaw, 180)}"><b id="camYawVal">${Math.round(num(cam.yaw, 180))}°</b></div>
          </div>
          <div class="cam-cell">
            <label>${tr('PITCH (up/down)', 'PITCH (gore/dole)')}</label>
            <div class="val"><input class="range" type="range" data-cam="pitch" min="-25" max="70" step="1" value="${num(cam.pitch, 12)}"><b id="camPitchVal">${Math.round(num(cam.pitch, 12))}°</b></div>
          </div>
          <div class="cam-cell">
            <label>${tr('DISTANCE', 'DISTANCA')}</label>
            <div class="val"><input class="range" type="range" data-cam="dist" min="0.8" max="8" step="0.1" value="${num(cam.dist, 2.6)}"><b id="camDistVal">${fmt(cam.dist, 1)} m</b></div>
          </div>
          <div class="cam-cell">
            <label>FOV</label>
            <div class="val"><input class="range" type="range" data-cam="fov" min="20" max="90" step="1" value="${num(cam.fov, 45)}"><b id="camFovVal">${Math.round(num(cam.fov, 45))}°</b></div>
          </div>
        </div>
        <p class="note">${tr('The camera follows the player during HIDE UI / TEST mode, so you can walk around and view the prop live. If disabled, the normal gameplay camera returns.', 'Kamera prati igrača i za vreme „SAKRIJ UI / TEST“ režima, pa možeš da šetaš i vidiš prop uživo. Ako je isključiš, vraća se normalna igračka kamera.')}</p>
      </div>

      <div class="card">
        <div class="card-head"><h3>${tr('ANIMATION / SCENARIO (PREVIEW)', 'ANIMACIJA / SCENARIO (PREVIEW)')}</h3><small>${animStatus}</small></div>
        <div class="step-row" style="margin-bottom:0.5rem">
          <label>${tr('Mode', 'Režim')}</label>
          <button class="btn sm ${animMode === 'anim' ? 'active' : ''}" type="button" data-anim-mode="anim">${tr('ANIMATION (TaskPlayAnim)', 'ANIMACIJA (TaskPlayAnim)')}</button>
          <button class="btn sm ${animMode === 'scenario' ? 'active' : ''}" type="button" data-anim-mode="scenario">SCENARIO</button>
        </div>
        ${animMode === 'anim' ? `
        <div class="row" style="margin-bottom:0.38rem">
          ${ddButton('animCategoryBtn', animCatLabelText, 'animCategory')}
        </div>
        <div class="row" style="margin-bottom:0.38rem">
          <input id="animSearch" class="input" type="text" value="${esc(animSearchText)}" placeholder="${esc(tr('Search animations (dict or clip: e.g. weed, carry, dance)...', 'Traži animaciju (dict ili clip: npr. weed, carry, dance)...'))}" autocomplete="off" spellcheck="false">
          <button class="btn sm ghost" type="button" data-act="animSearch">${tr('SEARCH', 'TRAŽI')}</button>
        </div>
        <select id="animList" class="input mono" size="6" aria-label="${esc(tr('Animation results', 'Rezultati animacija'))}" style="margin-bottom:0.42rem"></select>
        <div class="row" style="margin-bottom:0.42rem">
          <input id="animDict" class="input mono" type="text" value="${esc(anim.dict || '')}" placeholder="${esc(tr('anim dict (e.g. gameplay@...)', 'anim dict (npr. gameplay@...)'))}" autocomplete="off" spellcheck="false">
        </div>
        <div class="row" style="margin-bottom:0.42rem">
          <input id="animName" class="input mono" type="text" value="${esc(anim.name || '')}" placeholder="${esc(tr('clip name / clip (e.g. action_weed)', 'naziv klipa / clip (npr. action_weed)'))}" autocomplete="off" spellcheck="false">
        </div>
        <div class="cam-cell" style="margin-bottom:0.5rem">
          <label>${tr('SPEED (recorded for export)', 'BRZINA (beleži se za izvoz)')}</label>
          <div class="val"><input id="animSpeed" class="range" type="range" min="0.1" max="4" step="0.1" value="${num(anim.speed, 1)}"><b id="animSpeedVal">${fmt(anim.speed, 1)}x</b></div>
        </div>
        <div class="row">
          <button class="btn sm" type="button" data-act="animPlay">${tr('▶ PLAY ANIMATION', '▶ POKRENI ANIMACIJU')}</button>
          <button class="btn sm danger" type="button" data-act="animStop">${tr('■ STOP', '■ ZAUSTAVI')}</button>
        </div>
        <p class="note">${tr(`Animations come from the <b>ragetools/vi-data</b> catalog (${totalAnimClips} clips in ${animCats.length} categories). Pick a category, search and click a clip in the list — the <b>dict</b> and <b>clip</b> fields fill automatically. If the dict/clip is not found or fails to load, you get an error instead of T-pose. Speed is metadata only (VI:MP does not use rate).`, `Animacije su iz <b>ragetools/vi-data</b> kataloga (${totalAnimClips} klipova u ${animCats.length} kategorija). Izaberi kategoriju, pretraži i klikni na klip u listi — polja <b>dict</b> i <b>clip</b> se popune sama. Ako dict/klip nije nađen ili se ne učita, dobićeš grešku umesto T-pose-a. Brzina je samo meta podatak (VI:MP ne koristi rate).`)}</p>
        ` : `
        <div class="row" style="margin-bottom:0.38rem">
          <input id="scenSearch" class="input" type="text" value="${esc(scenSearchText)}" placeholder="${esc(tr('Search scenarios (e.g. weed, mow, workout, dance...)', 'Traži scenario (npr. weed, mow, workout, dance...)'))}" autocomplete="off" spellcheck="false">
        </div>
        <div class="row" style="margin-bottom:0.42rem">
          ${ddButton('scenGroupBtn', curGroupLabel, 'scenGroup', `aria-label="${esc(tr('Scenario group', 'Grupa scenarija'))}"`)}
        </div>
        <select id="scenSelect" class="input mono" size="6" aria-label="${esc(tr('Scenario list', 'Lista scenarija'))}" style="margin-bottom:0.42rem"></select>
        <div class="row" style="margin-bottom:0.42rem">
          <input id="scenHash" class="input mono" type="text" value="${esc(tagHex(scenHash))}" placeholder="0x44A13EDA" autocomplete="off" spellcheck="false">
          <button class="btn sm" type="button" data-act="scenarioPlay">${tr('▶ PLAY SCENARIO', '▶ POKRENI SCENARIO')}</button>
        </div>
        <div class="row" style="margin-bottom:0.42rem">
          <input id="scenName" class="input" type="text" value="${esc(scenName)}" placeholder="${esc(tr('scenario name (label)', 'naziv scenarija (label)'))}" autocomplete="off" spellcheck="false">
          <button class="btn sm danger" type="button" data-act="animStop">${tr('■ STOP', '■ ZAUSTAVI')}</button>
        </div>
        <p class="note">${tr(`All scenarios from the <b>vimp-trainer</b> list are loaded (${Number((SCEN.list || []).length) || 0} entries, grouped — including <b>Workout</b> and <b>Work &amp; Chores</b>). Pick a scenario from the list or type the hash manually, then click <b>PLAY SCENARIO</b> (<b>TaskStartScenarioInPlaceHash</b>). Default: <b>Stand Weed Wacker Ground (Male)</b> — <b>0x44A13EDA</b>.`, `Svi scenariji iz <b>vimp-trainer</b> liste su učitani (${Number((SCEN.list || []).length) || 0} komada, po grupama — uključujući <b>Workout</b> / vežbe i <b>Work &amp; Chores</b>). Izaberi scenario iz liste ili upiši hash ručno, pa klikni <b>POKRENI SCENARIO</b> (<b>TaskStartScenarioInPlaceHash</b>). Podrazumevano: <b>Stand Weed Wacker Ground (Male)</b> — <b>0x44A13EDA</b>.`)}</p>
        `}
      </div>
    `;
    if (animMode === 'scenario') {
      fillScenarioSelect();
    } else {
      fillAnimList();
      const key = `${animCategoryId}|${animSearchText}`;
      if (animLoadedKey !== key && !animBusy) runAnimSearch();
    }
  }

  // ---- Render: Izvoz + scena ----------------------------------------------------------------------
  function buildExport(format = exportFormat) {
    const props = localProps.map((p) => ({
      model: p.model, boneName: p.boneName || '', boneTag: p.boneTag, boneTagHex: tagHex(p.boneTag), boneIndex: p.boneIndex || 0,
      x: rnd(p.x, 4), y: rnd(p.y, 4), z: rnd(p.z, 4), rx: rnd(p.rx, 3), ry: rnd(p.ry, 3), rz: rnd(p.rz, 3),
    }));
    const anim = (S && S.anim) || {};
    const animMode = anim.mode === 'scenario' ? 'scenario' : 'anim';
    const scenHash = Number(anim.scenarioHash) || 0x44A13EDA;
    const scenName = anim.scenarioName || 'Stand Weed Wacker Ground (Male)';
    if (format === 'json') {
      return JSON.stringify({
        version: 1, props,
        anim: { mode: animMode, dict: anim.dict || '', name: anim.name || '', speed: round2(anim.speed), scenarioHash: tagHex(scenHash), scenarioName: scenName },
      }, null, 2);
    }
    if (format === 'native') {
      return props.map((p, i) => `-- prop #${i + 1}: ${p.model}\nlocal prop${i + 1} = CreateObject('${p.model}', c.x, c.y, c.z + 1.0, false, false, true)\nlocal bone${i + 1} = GetEntityBoneIndexByName(PlayerPedId(), ${p.boneTagHex}) -- ${p.boneName || 'bone'}\nAttachEntityToEntity(prop${i + 1}, PlayerPedId(), bone${i + 1}, vector3(${p.x}, ${p.y}, ${p.z}), vector3(${p.rx}, ${p.ry}, ${p.rz}), true, true, false, false, 0)`).join('\n\n');
    }
    if (format === 'values') {
      return props.map((p, i) => `#${i + 1} ${p.model} | bone=${p.boneName || '?'} (${p.boneTagHex}) idx=${p.boneIndex} | pos=(${p.x}, ${p.y}, ${p.z}) | rot=(${p.rx}, ${p.ry}, ${p.rz})`).join('\n');
    }
    if (format === 'emote') {
      const lines = [`-- Emote / scenario data`, `return {`, `  mode = '${animMode}',`, `  dict = '${anim.dict || ''}',`, `  anim = '${anim.name || ''}',`, `  speed = ${round2(anim.speed)},`, `  scenarioHash = ${tagHex(scenHash)},`, `  scenarioName = '${scenName}',`, `  props = {`];
      props.forEach((p) => {
        lines.push(`    { model = '${p.model}', boneName = '${p.boneName || ''}', boneTag = ${p.boneTagHex}, pos = vector3(${p.x}, ${p.y}, ${p.z}), rot = vector3(${p.rx}, ${p.ry}, ${p.rz}) },`);
      });
      lines.push(`  },`, `}`);
      return lines.join('\n');
    }
    // lua
    const lines = ['-- Prop Attachment Editor export', 'local ATTACHMENTS = {'];
    props.forEach((p) => {
      lines.push(`  { model = '${p.model}', boneName = '${p.boneName || ''}', boneTag = ${p.boneTagHex}, boneIndex = ${p.boneIndex}, pos = vector3(${p.x}, ${p.y}, ${p.z}), rot = vector3(${p.rx}, ${p.ry}, ${p.rz}) },`);
    });
    lines.push('}', '', `local anim = { mode = '${animMode}', dict = '${anim.dict || ''}', name = '${anim.name || ''}', speed = ${round2(anim.speed)}, scenarioHash = ${tagHex(scenHash)}, scenarioName = '${scenName}' }`);
    return lines.join('\n');
  }

  function round2(v) { return Math.round(num(v, 1) * 100) / 100; }

  function renderExportTab() {
    const formats = [
      ['lua', tr('Lua (table)', 'Lua (tabela)')], ['json', 'JSON'],
      ['native', tr('Native Attach code', 'Native Attach kod')], ['values', tr('Values only', 'Samo vrednosti')],
      ['emote', 'Emote data'],
    ];
    const curFmt = formats.find(([v]) => v === exportFormat) || formats[0];
    const cmd = String((S && S.command) || 'pattach').replace(/^\//, '');
    $('tabBody').innerHTML = `
      <div class="card accent-top">
        <div class="card-head"><h3>${tr('DATA EXPORT', 'IZVOZ PODATAKA')}</h3><small>${tr('ALL PROPS IN SCENE', 'SVI PROPOVI U SCENI')}</small></div>
        <div class="row" style="margin-bottom:0.5rem">
          ${ddButton('exportFormatBtn', curFmt[1], 'exportFormat')}
          <button class="btn sm" type="button" data-act="copyExport">${tr('COPY', 'KOPIRAJ')}</button>
        </div>
        <pre id="exportPreview" class="export-pre">${esc(buildExport())}</pre>
        <p class="note">${tr('Copy puts the text on the clipboard and prints it to the resource console (F8 / server log).', 'Kopiranje stavlja tekst u clipboard i ispisuje ga u konzolu resursa (F8 / server log).')}</p>
      </div>
      <div class="card">
        <div class="card-head"><h3>${tr('SCENE & HISTORY', 'SCENA & ISTORIJA')}</h3><small>KVP + UNDO/REDO</small></div>
        <div class="row">
          <button class="btn sm" type="button" data-act="saveScene">${tr('SAVE SCENE', 'SAČUVAJ SCENU')}</button>
          <button class="btn sm ghost" type="button" data-act="loadScene">${tr('LOAD SCENE', 'UČITAJ SCENU')}</button>
          <button class="btn sm ghost" type="button" data-act="resetScene">RESET SCENE</button>
        </div>
        <p class="note">${tr(`The scene is saved in resource KVP (<b>scene_v1</b>) and contains all props, transforms, bones, camera and animation. Undo/redo covers up to ${Number(S.history && S.history.count) || 0} steps in this session.`, `Scena se čuva u resource KVP (<b>scene_v1</b>) i sadrži sve propove, transforme, kost, kameru i animaciju. Undo/redo pokriva do ${Number(S.history && S.history.count) || 0} koraka u ovoj sesiji.`)}</p>
      </div>
      <div class="card">
        <div class="card-head"><h3>${tr('IN-GAME TEST', 'TEST U IGRI')}</h3><small>${tr('WITHOUT NUI PANEL', 'BEZ NUI PANELA')}</small></div>
        <p class="note" style="margin-top:0">${tr(`Click <b>HIDE UI / TEST</b> at the top to close the panel and keep the props, camera and animation active. While walking around, you cannot click the panel; type <b>/${esc(cmd)}</b> to bring the editor back or press <b>Esc</b> to close the session.`, `Klikni <b>SAKRIJ UI / TEST</b> na vrhu da zatvoriš panel i ostaviš propove, kameru i animaciju aktivnim. Dok šetaš i gledaš, ne možeš da klikaš panel; ukucaj <b>/${esc(cmd)}</b> da vratiš editor ili <b>Esc</b> da zatvoriš sesiju.`)}</p>
      </div>
    `;
  }

  function updateExportPreview() {
    const pre = $('exportPreview');
    if (pre) pre.textContent = buildExport();
  }

  function renderAll() {
    if (!S) return;
    const props = localProps;
    $('subtitle').textContent = props.length
      ? (LANG === 'sr'
        ? `${props.length} prop${props.length === 1 ? '' : 'a'} u sceni • izabran #${Number(S.selected) || 1}: ${selectedProp() ? selectedProp().model : '—'}`
        : `${props.length} prop${props.length === 1 ? '' : 's'} in scene • selected #${Number(S.selected) || 1}: ${selectedProp() ? selectedProp().model : '—'}`)
      : tr('No props in scene — add a prop in the PROPS tab.', 'Nema propova u sceni — dodaj prop u tabu PROPOVI.');
    const h = S.history || {};
    $('undoBtn').disabled = !h.canUndo;
    $('redoBtn').disabled = !h.canRedo;
    $('histInfo').textContent = h.count ? `${tr('HISTORY', 'ISTORIJA')} ${Number(h.index) || 0} / ${Number(h.count) || 0}` : '';
    ['testBtn', 'undoBtn', 'redoBtn'].forEach((id) => { const el = $(id); if (el) el.disabled = !S.sessionActive; });
    document.querySelectorAll('#tabs .tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
    if (tab === 'transform') renderTransformTab();
    else if (tab === 'camera') renderCameraTab();
    else if (tab === 'export') renderExportTab();
    else renderPropsTab();
    updateFootStatus();
  }

  function updateFootStatus() {
    const p = selectedProp();
    const el = $('footStatus');
    if (!el) return;
    if (!p) { el.textContent = tr('NO PROPS', 'NEMA PROPOVA'); return; }
    el.textContent = `#${Number(S.selected) || 1} ${p.model} • ${p.boneName || 'CUSTOM'} ${tagHex(p.boneTag)} • POS (${fmt(p.x)}, ${fmt(p.y)}, ${fmt(p.z)}) • ROT (${fmt(p.rx)}, ${fmt(p.ry)}, ${fmt(p.rz)})`;
  }

  function updateVisibility() {
    const show = !!(S && S.sessionActive && S.panelOpen);
    const ed = $('editor');
    if (!ed) return;
    ed.classList.toggle('hidden', !show);
    ed.setAttribute('aria-hidden', show ? 'false' : 'true');
  }

  // ---- Transform slajderi / gizmo -----------------------------------------------------------------
  function setPropField(axis, value, sendNow) {
    const p = selectedProp();
    if (!p) return;
    const v = rnd(value, 4);
    p[axis] = v;
    const numEl = document.querySelector(`[data-tf="${axis}"]`);
    const rangeEl = document.querySelector(`[data-tf-range="${axis}"]`);
    if (numEl && document.activeElement !== numEl) numEl.value = fmt(v, 4);
    if (rangeEl) rangeEl.value = String(Math.max(num(rangeEl.min), Math.min(num(rangeEl.max), v)));
    updateFootStatus();
    queueTransformSend(sendNow);
    if (tab === 'export') updateExportPreview();
  }

  function queueTransformSend(immediate) {
    if (!S || !selectedProp()) return;
    const send = () => {
      const p = selectedProp();
      if (!p) return;
      post('setTransform', { index: Number(S.selected) || 1, x: p.x, y: p.y, z: p.z, rx: p.rx, ry: p.ry, rz: p.rz });
    };
    if (immediate) {
      clearTimeout(transformSendTimer);
      transformSendTimer = 0;
      send();
      return;
    }
    if (!transformSendTimer) transformSendTimer = setTimeout(() => { transformSendTimer = 0; send(); }, 35);
  }

  function nudge(axis, dir) {
    const p = selectedProp();
    if (!p) return;
    const isRot = axis.startsWith('r');
    const step = isRot ? Number(stepRot) : Number(stepPos);
    setPropField(axis, num(p[axis]) + (Number(dir) >= 0 ? step : -step), true);
  }

  function sendCamera() {
    if (!S) return;
    post('setCamera', {
      enabled: S.cam.enabled !== false,
      yaw: num(S.cam.yaw, 180), pitch: num(S.cam.pitch, 12),
      dist: num(S.cam.dist, 2.6), fov: num(S.cam.fov, 45),
    });
  }

  // ---- Događaji -----------------------------------------------------------------------------------
  function onTabClick(e) {
    const t = e.target.closest('[data-tab]');
    if (!t) return;
    tab = t.dataset.tab || 'props';
    renderAll();
  }

  $('tabs').addEventListener('click', onTabClick);
  $('closeBtn').addEventListener('click', () => post('closeSession'));
  $('testBtn').addEventListener('click', () => post('testMode', { on: true }));
  $('undoBtn').addEventListener('click', () => post('undo'));
  $('redoBtn').addEventListener('click', () => post('redo'));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const pop = $('ddPopup');
      if (pop && !pop.hidden) { e.preventDefault(); closeDd(); return; }
      if (S && S.sessionActive && S.panelOpen) {
        e.preventDefault();
        post('closeSession');
      }
    }
  });

  let ddToggleBusy = false;
  $('tabBody').addEventListener('click', (e) => {
    if (!S) return;
    const dd = e.target.closest('[data-dd-toggle]');
    if (dd) {
      const key = dd.dataset.ddToggle;
      if (key === 'bone') {
        const p = selectedProp();
        const items = (S.bones || []).map((b) => ({
          value: String(b.tag), name: b.name, label: `${boneLabel(b)} — ${b.name}`, sub: tagHex(b.tag),
        }));
        openDd(dd, items, p ? String(p.boneTag) : '', (it) => {
          if (!it) return;
          post('setBone', { index: Number(S.selected) || 1, boneTag: Number(it.value), boneName: it.name || 'BONE' });
        });
      } else if (key === 'stepPos' || key === 'stepRot') {
        const isPos = key === 'stepPos';
        const vals = isPos ? ((S.steps && S.steps.pos) || []) : ((S.steps && S.steps.rot) || []);
        const items = vals.map((v) => ({ value: String(v), label: String(v), sub: isPos ? tr('meters', 'metara') : tr('degrees', 'stepeni') }));
        openDd(dd, items, String(isPos ? stepPos : stepRot), (it) => {
          const v = Number(it.value);
          if (!Number.isFinite(v)) return;
          if (isPos) { stepPos = v; setDdButton('stepPosBtn', String(v)); }
          else { stepRot = v; setDdButton('stepRotBtn', String(v)); }
        });
      } else if (key === 'scenGroup') {
        const groups = Array.isArray(SCEN.groups) ? SCEN.groups : [];
        const list = Array.isArray(SCEN.list) ? SCEN.list : [];
        const items = [{ value: '0', label: tr('All groups', 'Sve grupe'), sub: String(list.length) }].concat(groups.map((g, i) => ({
          value: String(i + 1), label: g, sub: String(list.filter((s) => Number(s.g) === i + 1).length),
        })));
        openDd(dd, items, String(scenGroupSel), (it) => {
          scenGroupSel = Number(it.value) || 0;
          const lbl = scenGroupSel === 0 ? tr(`All groups (${list.length})`, `Sve grupe (${list.length})`) : `${it.label} (${it.sub})`;
          setDdButton('scenGroupBtn', lbl);
          fillScenarioSelect();
        });
      } else if (key === 'animCategory') {
        const cats = Array.isArray(S.animCategories) ? S.animCategories : [];
        const items = cats.map((c) => ({
          value: c.id, label: animCatLabel(c), sub: tr(`${Number(c.clips) || 0} clips`, `${Number(c.clips) || 0} klipova`),
        }));
        openDd(dd, items, animCategoryId, (it) => {
          animCategoryId = String(it.value || '');
          setDdButton('animCategoryBtn', `${it.label} (${Number(it.clips) || 0})`);
          animLoadedKey = '';
          animResults = [];
          fillAnimList();
          runAnimSearch();
        });
      } else if (key === 'propGroup') {
        const pc = (S && S.propCatalog) || {};
        const groups = Array.isArray(pc.groups) ? pc.groups : [];
        const items = [{ value: '', label: tr('All groups', 'Sve grupe'), sub: String(Number(pc.total) || 0) }].concat(groups.map((g) => ({
          value: String(g.id), label: String(g.id), sub: String(Number(g.count) || 0),
        })));
        openDd(dd, items, propGroupId, (it) => {
          propGroupId = String(it.value || '');
          setDdButton('propGroupBtn', propGroupLabel(propGroupId));
          propResults = [];
          propTotal = 0;
          propLoadedKey = '';
          fillPropList();
          updatePropInfo();
          runPropSearch();
        });
      } else if (key === 'exportFormat') {
        const items = [
          { value: 'lua', label: tr('Lua (table)', 'Lua (tabela)') }, { value: 'json', label: 'JSON' },
          { value: 'native', label: tr('Native Attach code', 'Native Attach kod') }, { value: 'values', label: tr('Values only', 'Samo vrednosti') },
          { value: 'emote', label: 'Emote data' },
        ];
        openDd(dd, items, exportFormat, (it) => {
          exportFormat = String(it.value || 'lua');
          setDdButton('exportFormatBtn', it.label);
          updateExportPreview();
        });
      }
      return;
    }
    const sel = e.target.closest('[data-select-prop]');
    if (sel) { post('selectProp', { index: Number(sel.dataset.selectProp) }); return; }
    const nav = e.target.closest('[data-nav]');
    if (nav && nav.dataset.nav === 'transform') { tab = 'transform'; renderAll(); return; }
    const modeBtn = e.target.closest('[data-gizmo-mode]');
    if (modeBtn) { gizmoMode = modeBtn.dataset.gizmoMode === 'rot' ? 'rot' : 'pos'; renderTransformTab(); return; }
    const animModeBtn = e.target.closest('[data-anim-mode]');
    if (animModeBtn) { S.anim.mode = animModeBtn.dataset.animMode === 'scenario' ? 'scenario' : 'anim'; renderCameraTab(); return; }
    const nudgeBtn = e.target.closest('[data-nudge]');
    if (nudgeBtn) { nudge(nudgeBtn.dataset.nudge, Number(nudgeBtn.dataset.dir)); return; }
    const act = e.target.closest('[data-act]');
    if (!act || act.disabled) return;
    const action = act.dataset.act;
    const p = selectedProp();
    if (action === 'addProp') {
      const inp = $('newModel');
      newModelDraft = inp ? inp.value.trim() : '';
      post('addProp', { model: newModelDraft });
    } else if (action === 'propSearch') {
      clearTimeout(propSearchTimer);
      propLoadedKey = '';
      runPropSearch();
    } else if (action === 'setModel') {
      if (!p) return;
      const inp = $('propModel');
      post('setPropModel', { index: Number(S.selected) || 1, model: inp ? inp.value.trim() : '' });
    } else if (action === 'setBoneTag') {
      if (!p) return;
      const inp = $('boneTagInput');
      const tag = parseTag(inp ? inp.value : '');
      if (!tag) { toast(tr('Invalid bone tag (enter 0x... or a number).', 'Neispravan bone tag (unesi 0x... ili broj).'), false); return; }
      const known = (S.bones || []).find((b) => Number(b.tag) === Number(tag));
      post('setBone', { index: Number(S.selected) || 1, boneTag: tag, boneName: known ? known.name : 'CUSTOM' });
    } else if (action === 'duplicateProp') {
      post('duplicateProp');
    } else if (action === 'removeProp') {
      post('removeProp');
    } else if (action === 'resetTransform') {
      if (!p) return;
      ['x', 'y', 'z', 'rx', 'ry', 'rz'].forEach((a) => { p[a] = 0; });
      renderTransformTab();
      queueTransformSend(true);
    } else if (action === 'resetCam') {
      Object.assign(S.cam, { enabled: true, yaw: 180, pitch: 12, dist: 2.6, fov: 45 });
      sendCamera(); renderCameraTab();
    } else if (action === 'animSearch') {
      clearTimeout(animSearchTimer);
      animLoadedKey = '';
      runAnimSearch();
    } else if (action === 'animPlay') {
      const dict = $('animDict') ? $('animDict').value.trim() : '';
      const name = $('animName') ? $('animName').value.trim() : '';
      const speed = $('animSpeed') ? Number($('animSpeed').value) : 1;
      post('animPlay', { dict, name, speed });
    } else if (action === 'scenarioPlay') {
      const rawHash = $('scenHash') ? $('scenHash').value.trim() : '';
      const hash = parseTag(rawHash);
      if (!hash) { toast(tr('Invalid scenario hash (e.g. 0x44A13EDA).', 'Neispravan scenario hash (npr. 0x44A13EDA).'), false); return; }
      const name = $('scenName') ? $('scenName').value.trim() : '';
      S.anim.mode = 'scenario';
      S.anim.scenarioHash = hash;
      S.anim.scenarioName = name || 'Scenario';
      post('scenarioPlay', { hash, name });
    } else if (action === 'animStop') {
      post('animStop');
    } else if (action === 'copyExport') {
      copyText(buildExport());
    } else if (action === 'saveScene') {
      post('saveScene');
    } else if (action === 'loadScene') {
      post('loadScene');
    } else if (action === 'resetScene') {
      post('resetScene');
    }
  });

  $('tabBody').addEventListener('input', (e) => {
    if (!S) return;
    const tf = e.target.closest('[data-tf]');
    if (tf) {
      const axis = tf.dataset.tf;
      const v = Number(tf.value);
      if (Number.isFinite(v)) setPropField(axis, v, false);
      return;
    }
    const tfr = e.target.closest('[data-tf-range]');
    if (tfr) {
      const axis = tfr.dataset.tfRange;
      setPropField(axis, Number(tfr.value), false);
      const numEl = document.querySelector(`[data-tf="${axis}"]`);
      if (numEl) numEl.value = fmt(Number(tfr.value), 4);
      return;
    }
    const camEl = e.target.closest('[data-cam]');
    if (camEl) {
      const f = camEl.dataset.cam;
      S.cam[f] = Number(camEl.value);
      const label = { yaw: 'camYawVal', pitch: 'camPitchVal', dist: 'camDistVal', fov: 'camFovVal' }[f];
      const el = $(label);
      if (el) el.textContent = f === 'dist' ? `${fmt(S.cam[f], 1)} m` : `${Math.round(S.cam[f])}°`;
      sendCamera();
      return;
    }
    if (e.target.id === 'scenSearch') {
      scenSearchText = e.target.value;
      fillScenarioSelect();
      return;
    }
    if (e.target.id === 'newModel') {
      newModelDraft = e.target.value;
      return;
    }
    if (e.target.id === 'propSearch') {
      propSearchText = e.target.value;
      clearTimeout(propSearchTimer);
      propSearchTimer = setTimeout(() => { if (S && tab === 'props') { propLoadedKey = ''; runPropSearch(); } }, 300);
      return;
    }
    if (e.target.id === 'animSearch') {
      animSearchText = e.target.value;
      clearTimeout(animSearchTimer);
      animSearchTimer = setTimeout(() => { if (S && tab === 'camera') { animLoadedKey = ''; runAnimSearch(); } }, 350);
      return;
    }
    if (e.target.id === 'animSpeed') {
      const el = $('animSpeedVal');
      if (el) el.textContent = `${fmt(e.target.value, 1)}x`;
    }
  });

  $('tabBody').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.id === 'animSearch') {
      e.preventDefault();
      clearTimeout(animSearchTimer);
      animLoadedKey = '';
      runAnimSearch();
    }
    if (e.key === 'Enter' && e.target.id === 'propSearch') {
      e.preventDefault();
      clearTimeout(propSearchTimer);
      propLoadedKey = '';
      runPropSearch();
    }
  });

  $('tabBody').addEventListener('change', (e) => {
    if (!S) return;
    if (e.target.id === 'camEnabled') {
      S.cam.enabled = e.target.checked === true;
      sendCamera();
      return;
    }
    if (e.target.id === 'propList') {
      const idx = Number(e.target.value);
      const a = propResults[idx];
      if (a) {
        if ($('newModel')) $('newModel').value = a.name;
        newModelDraft = a.name;
      }
      return;
    }
    if (e.target.id === 'animList') {
      const idx = Number(e.target.value);
      const a = animResults[idx];
      if (a) {
        if ($('animDict')) $('animDict').value = a.dict;
        if ($('animName')) $('animName').value = a.clip;
        S.anim.dict = a.dict;
        S.anim.name = a.clip;
        S.anim.mode = 'anim';
      }
      return;
    }
    if (e.target.id === 'scenSelect') {
      const idx = Number(e.target.value);
      const s = scenFiltered[idx];
      if (s) {
        if ($('scenHash')) $('scenHash').value = scenarioHex(s.h);
        if ($('scenName')) $('scenName').value = s.n;
        S.anim.scenarioHash = Number(s.h) || 0;
        S.anim.scenarioName = s.n || 'Scenario';
      }
      return;
    }
    if (e.target.id === 'animSpeed') {
      S.anim.speed = Number(e.target.value) || 1;
    }
  });

  // ---- Gizmo drag ---------------------------------------------------------------------------------
  $('tabBody').addEventListener('pointerdown', (e) => {
    const handle = e.target.closest('[data-gizmo-axis]');
    if (!handle || !S || tab !== 'transform') return;
    const p = selectedProp();
    if (!p) return;
    const axis = handle.dataset.gizmoAxis;
    let field = axis;
    if (gizmoMode === 'rot') field = 'r' + axis;
    e.preventDefault();
    try { handle.setPointerCapture(e.pointerId); } catch (_) {}
    gizmoDrag = {
      pointerId: e.pointerId, axis, field,
      startX: e.clientX, startY: e.clientY,
      startVal: num(p[field]),
      perPx: (gizmoMode === 'pos' ? Math.max(0.001, num(stepPos, 0.05)) : Math.max(0.1, num(stepRot, 5))) / 12,
    };
  });

  window.addEventListener('pointermove', (e) => {
    if (!gizmoDrag || e.pointerId !== gizmoDrag.pointerId) return;
    const dx = e.clientX - gizmoDrag.startX;
    const dy = e.clientY - gizmoDrag.startY;
    const delta = (dx - dy * 0.55) * gizmoDrag.perPx;
    setPropField(gizmoDrag.field, gizmoDrag.startVal + delta, false);
  });

  window.addEventListener('pointerup', (e) => {
    if (!gizmoDrag || e.pointerId !== gizmoDrag.pointerId) return;
    gizmoDrag = null;
    queueTransformSend(true);
  });

  function applyBrand() {
    if (!S) return;
    LANG = String(S.lang || 'en').toLowerCase() === 'sr' ? 'sr' : 'en';
    const cmd = String(S.command || 'pattach').replace(/^\//, '');
    const brand = String(S.brand || 'Balkan Vice Roleplay');
    if ($('eyebrow')) $('eyebrow').textContent = String(S.eyebrow || tr('DEV TOOL · BALKAN VICE', 'DEV ALAT · BALKAN VICE'));
    if ($('cmdKey')) $('cmdKey').textContent = `/${cmd}`;
    if ($('closeLabel')) $('closeLabel').textContent = tr('close', 'zatvori');
    const closeBtn = $('closeBtn');
    if (closeBtn) {
      closeBtn.title = tr('Close (Esc)', 'Zatvori (Esc)');
      closeBtn.setAttribute('aria-label', tr('Close editor', 'Zatvori editor'));
    }
    const testBtn = $('testBtn');
    if (testBtn) {
      testBtn.title = tr(`Hide NUI panel and test the prop in game (return with /${cmd})`, `Sakrij NUI panel i testiraj prop u igri (vrati se sa /${cmd})`);
      testBtn.textContent = tr('HIDE UI / TEST', 'SAKRIJ UI / TEST');
    }
    const tabLabels = {
      props: tr('PROPS', 'PROPOVI'),
      transform: 'TRANSFORM',
      camera: tr('CAMERA / ANIM', 'KAMERA / ANIM'),
      export: tr('EXPORT', 'IZVOR'),
    };
    document.querySelectorAll('#tabs .tab').forEach((b) => {
      if (tabLabels[b.dataset.tab]) b.textContent = tabLabels[b.dataset.tab];
    });
    document.title = `${brand} — Prop Attachment Editor`;
  }

  // ---- Poruke iz Lua ------------------------------------------------------------------------------
  window.addEventListener('message', (e) => {
    const m = e.data;
    if (!m || typeof m !== 'object') return;
    if (m.type === 'state') {
      S = m;
      applyBrand();
      localProps = Array.isArray(m.props) ? m.props.map((p) => Object.assign({}, p)) : [];
      if (!stepPos || !((m.steps && m.steps.pos) || []).some((v) => Number(v) === Number(stepPos))) {
        stepPos = (m.steps && m.steps.pos && m.steps.pos[3]) || 0.05;
      }
      if (!stepRot || !((m.steps && m.steps.rot) || []).some((v) => Number(v) === Number(stepRot))) {
        stepRot = (m.steps && m.steps.rot && m.steps.rot[3]) || 5;
      }
      if (!m.cam) S.cam = {};
      if (!m.anim) S.anim = {};
      if (m.selected && localProps.length) S.selected = Math.max(1, Math.min(localProps.length, Number(m.selected) || 1));
      else S.selected = 0;
      updateVisibility();
      if (S.sessionActive && S.panelOpen) renderAll();
    } else if (m.type === 'scenarios') {
      SCEN = {
        groups: Array.isArray(m.groups) ? m.groups : [],
        list: Array.isArray(m.list) ? m.list : [],
      };
      if (scenGroupSel == null) scenGroupSel = 9;
      if (S && S.sessionActive && S.panelOpen && tab === 'camera') renderCameraTab();
    } else if (m.type === 'toast') {
      toast(m.text, m.ok === true);
    }
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => post('ready'));
  else post('ready');
})();
