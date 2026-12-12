/* Bend to Reach — game logic and SVG rendering. */
(function () {
  'use strict';
  const CC = window.CC, MI = window.B2RMissions, TX = window.B2RContent;
  const $ = (id) => document.getElementById(id);
  const mm = 1e-3, deg = Math.PI / 180, TOMM = 1000;
  const [M1, M2, M3, M4] = MI.MISSIONS;
  const NS = 'http://www.w3.org/2000/svg';
  const SPOOL = { x: -18, y: -32, r: 7 }; // mm, drawing only
  const VIEW = { 1: [-40, -45, 150, 110], 2: [-40, -45, 160, 115], 3: [-40, -45, 175, 130], 4: [-40, -45, 175, 130] }; // world mm: x0, y0, x1, y1

  /* ---------------- persistence ---------------- */
  const KEY = 'b2r-v1';
  const load = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
  const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* storage unavailable */ } };
  function fresh() {
    return {
      v: 1, current: 1,
      m: {
        1: { done: false, caught: {}, note: '', maxDl: 0 },
        2: { done: false, round: 0, results: [], note: '' },
        3: { done: false, round: 0, designs: [{ L: 70, d: 5 }, { L: 70, d: 5 }, { L: 70, d: 5 }], note: '' },
        4: { done: false, design: { L: 70, d: 5 }, committed: false, status: {}, redesigns: 0, wrong: 0, note: '' }
      },
      cmp: { L: 80, d: 5, rows: [{ dl: 5, th: '' }, { dl: 10, th: '' }, { dl: 15, th: '' }], note: '' }
    };
  }
  let S = load();
  if (!S || S.v !== 1) S = fresh();
  const ms = () => S.m[S.current];

  /* ---------------- live state ---------------- */
  let dl = 0;              // current tendon shortening (m)
  let pred = null;         // M2 prediction {x, y, phi} in m
  let revealed = false;    // M2 round tested
  let anim = null;
  let selected = null;     // M4/M3 selected target id
  let flash = null;        // constraint message

  function W() { return MI.W; }
  function design() {
    if (S.current === 1) return M1.design;
    if (S.current === 2) return M2.rounds[Math.min(ms().round, 4)].design;
    if (S.current === 3) { const d = ms().designs[ms().round] || ms().designs[2]; return { L: d.L * mm, d: d.d * mm, w: W() }; }
    const d = S.m[4].design; return { L: d.L * mm, d: d.d * mm, w: W() };
  }
  function act() {
    if (S.current === 1) return M1.act;
    if (S.current === 2) return { stroke: 22 * mm, step: 0.05 * mm };
    if (S.current === 3) return M3.rounds[Math.min(ms().round, 2)].act;
    return M4.act;
  }
  function targets() {
    if (S.current === 1) return M1.targets;
    if (S.current === 3) return [Object.assign({ id: 'T' }, M3.rounds[Math.min(ms().round, 2)].target)];
    if (S.current === 4) return M4.targets;
    return [];
  }

  /* ---------------- SVG helpers ---------------- */
  const el = (tag, attrs, parent) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  };
  const P = (x, y) => (x * TOMM).toFixed(2) + ',' + (-y * TOMM).toFixed(2); // SI → svg (mm, y down)
  const pathOf = (pts) => 'M' + pts.map((p) => P(p[0], p[1])).join('L');

  function drawFinger(g, des, dlv, opts) {
    opts = opts || {};
    const n = 72, half = des.w / 2;
    const outer = CC.curve(des, dlv, -half, n), inner = CC.curve(des, dlv, half, n);
    const chk = CC.check(des, dlv);
    const body = outer.concat(inner.slice().reverse());
    el('path', { d: pathOf(body) + 'Z', class: 'finger' + (chk.reason === 'fold' ? ' fold' : '') }, g);
    // segments (the lab finger is segmented; this one bends as one arc)
    const nSeg = Math.max(3, Math.round(des.L / (10 * mm)));
    for (let i = 1; i < nSeg; i++) {
      const k = Math.round((n * i) / nSeg);
      el('line', { x1: outer[k][0] * TOMM, y1: -outer[k][1] * TOMM, x2: inner[k][0] * TOMM, y2: -inner[k][1] * TOMM, class: 'seg' }, g);
    }
    // tip cap
    const tip = CC.pose(des, dlv).tip;
    // tendon inside the finger
    const tend = CC.curve(des, dlv, des.d, n);
    el('path', { d: pathOf(tend), class: 'tendon' }, g);
    for (let i = 1; i < nSeg; i++) {
      const k = Math.round((n * i) / nSeg);
      el('circle', { cx: tend[k][0] * TOMM, cy: -tend[k][1] * TOMM, r: 0.9, class: 'guide' }, g);
    }
    el('circle', { cx: tend[n][0] * TOMM, cy: -tend[n][1] * TOMM, r: 1.2, fill: '#c00' }, g); // anchor at the tip
    if (!opts.noTip) {
      el('circle', { cx: tip.x * TOMM, cy: -tip.y * TOMM, r: 1.4, class: 'tip' }, g);
      const ax = tip.x + 7 * mm * Math.cos(tip.phi), ay = tip.y + 7 * mm * Math.sin(tip.phi);
      el('line', { x1: tip.x * TOMM, y1: -tip.y * TOMM, x2: ax * TOMM, y2: -ay * TOMM, stroke: '#1b1e23', 'stroke-width': 0.8 }, g);
    }
    return { tip, chk, tend };
  }

  function drawTarget(g, t, cls) {
    const c = el('g', { class: 'tg', 'data-id': t.id || '' }, g);
    el('circle', { cx: t.x * TOMM, cy: -t.y * TOMM, r: t.tolPos * TOMM, class: 'target ' + (cls || '') }, c);
    if (t.phi != null) {
      const r = 12;
      const a0 = t.phi - t.tolAng, a1 = t.phi + t.tolAng;
      const p0 = [t.x * TOMM + r * Math.cos(a0), -t.y * TOMM - r * Math.sin(a0)], p1 = [t.x * TOMM + r * Math.cos(a1), -t.y * TOMM - r * Math.sin(a1)];
      el('path', { d: `M${t.x * TOMM},${-t.y * TOMM}L${p0[0]},${p0[1]}A${r},${r} 0 0 0 ${p1[0]},${p1[1]}Z`, class: 'wedge' }, c);
      el('line', { x1: t.x * TOMM, y1: -t.y * TOMM, x2: t.x * TOMM + 13 * Math.cos(t.phi), y2: -t.y * TOMM - 13 * Math.sin(t.phi), class: 'tarrow ' + (cls || '') }, c);
    }
    if (t.id) {
      const lab = el('text', { x: t.x * TOMM + t.tolPos * TOMM + 1.5, y: -t.y * TOMM - t.tolPos * TOMM, class: 'lbl b' }, c);
      lab.textContent = t.id;
    }
    return c;
  }

  function drawRig(g, des, dlv, hit) {
    // palm (finger mount)
    const pm = CC.PALM;
    el('rect', { x: pm.x0 * TOMM, y: -pm.y1 * TOMM, width: (pm.x1 - pm.x0) * TOMM, height: (pm.y1 - pm.y0) * TOMM, class: 'palm' + (hit ? ' hit' : ''), rx: 1 }, g);
    for (let k = -3; k < 6; k++) el('line', { x1: pm.x0 * TOMM + k * 5, y1: -pm.y1 * TOMM, x2: pm.x0 * TOMM + k * 5 + 24, y2: -pm.y0 * TOMM, class: 'palm-hatch' }, g);
    // tendon from the finger base through the palm to the spool
    const yb = des.d * TOMM;
    const sx = SPOOL.x + SPOOL.r;
    el('path', { d: `M0,${-yb}L${sx},${-yb}L${sx},${-SPOOL.y}`, class: 'tendon' }, g);
    el('circle', { cx: sx, cy: -yb, r: 1.3, fill: '#fff', stroke: '#8b6a4f', 'stroke-width': 0.4 }, g); // pulley
    // motor and spool, rotated by Δl / r
    el('rect', { x: SPOOL.x - 11, y: -SPOOL.y - 6, width: 9, height: 12, rx: 1.5, fill: '#2a303a' }, g);
    el('circle', { cx: SPOOL.x, cy: -SPOOL.y, r: SPOOL.r, class: 'spool' }, g);
    const ang = (dlv * TOMM) / SPOOL.r;
    for (let k = 0; k < 3; k++) {
      const a = ang + (k * 2 * Math.PI) / 3;
      el('line', { x1: SPOOL.x, y1: -SPOOL.y, x2: SPOOL.x + SPOOL.r * 0.85 * Math.cos(a), y2: -SPOOL.y + SPOOL.r * 0.85 * Math.sin(a), class: 'spool-mark' }, g);
    }
    el('circle', { cx: SPOOL.x, cy: -SPOOL.y, r: SPOOL.r + 0.5 + Math.min(1.5, dlv * TOMM / 15), fill: 'none', stroke: '#c00', 'stroke-width': 0.8, opacity: 0.8 }, g); // wound tendon
    const t = el('text', { x: SPOOL.x + SPOOL.r + 4, y: -SPOOL.y + 2, class: 'lbl' }, g);
    t.textContent = 'motor + spool · Δl ' + (dlv * TOMM).toFixed(1) + ' mm';
  }

  /* ---------------- main stage ---------------- */
  const stage = $('stage');
  function render() {
    stage.innerHTML = '';
    const vb = VIEW[S.current];
    stage.setAttribute('viewBox', vb[0] + ' ' + (-vb[3]) + ' ' + (vb[2] - vb[0]) + ' ' + (vb[3] - vb[1]));
    const des = design();
    const g = el('g', {}, stage);
    // light grid
    for (let x = -40; x <= vb[2]; x += 20) el('line', { x1: x, y1: -vb[3], x2: x, y2: -vb[1], class: 'axis' }, g);
    for (let y = -40; y <= vb[3]; y += 20) el('line', { x1: vb[0], y1: -y, x2: vb[2], y2: -y, class: 'axis' }, g);
    const sc = el('text', { x: vb[2] - 22, y: -vb[1] - 3, class: 'lbl' }, g); sc.textContent = 'grid 20 mm';

    // M1 explored path
    if (S.current === 1 && S.m[1].maxDl > 0) {
      const pts = [];
      for (let i = 0; i <= 60; i++) { const tp = CC.pose(des, (S.m[1].maxDl * i) / 60).tip; pts.push([tp.x, tp.y]); }
      el('path', { d: pathOf(pts), class: 'trail' }, g);
    }
    // targets
    for (const t of targets()) {
      let cls = '';
      if (S.current === 1 && S.m[1].caught[t.id]) cls = 'done';
      if (S.current === 4) { const st = S.m[4].status[t.id]; if (st === 'served') cls = 'done'; else if (st === 'impossible') cls = 'no'; }
      if (S.current === 3 && ms().done) cls = 'done';
      if ((S.current === 4 || S.current === 3) && selected === t.id) cls += ' sel';
      const node = drawTarget(g, t, cls);
      node.style.cursor = S.current === 4 ? 'pointer' : 'default';
      node.addEventListener('click', (e) => { if (S.current === 4) { e.stopPropagation(); select(t.id); } });
    }
    const chk = CC.check(des, dl);
    drawRig(g, des, dl, chk.reason === 'palm' || (flash && flash.reason === 'palm'));
    // M2 prediction and its ghost
    if (S.current === 2 && pred) {
      el('circle', { cx: pred.x * TOMM, cy: -pred.y * TOMM, r: M2.tolPos * TOMM, class: 'pred' }, g);
      const hx = pred.x + 12 * mm * Math.cos(pred.phi), hy = pred.y + 12 * mm * Math.sin(pred.phi);
      el('line', { x1: pred.x * TOMM, y1: -pred.y * TOMM, x2: hx * TOMM, y2: -hy * TOMM, class: 'predarrow' }, g);
      const h = el('circle', { cx: hx * TOMM, cy: -hy * TOMM, r: 2.4, fill: '#2f5f9e', id: 'predHandle' }, g);
      h.style.cursor = 'grab';
      const lab = el('text', { x: pred.x * TOMM - 8, y: -pred.y * TOMM - M2.tolPos * TOMM - 2, class: 'lbl', fill: '#2f5f9e' }, g); lab.textContent = 'your prediction';
    }
    const res = drawFinger(g, des, dl);
    if (S.current === 2 && revealed && pred) {
      // connect prediction to the actual tip
      el('line', { x1: pred.x * TOMM, y1: -pred.y * TOMM, x2: res.tip.x * TOMM, y2: -res.tip.y * TOMM, stroke: '#2f5f9e', 'stroke-width': 0.5, 'stroke-dasharray': '1.5 1' }, g);
    }
    if (S.current === 2 && !revealed) {
      const b = el('text', { x: vb[0] + 3, y: -vb[3] + 7, class: 'lbl b', 'font-size': 6 }, g);
      b.textContent = 'Click where the tip will go · drag the blue knob to set its direction';
    }
    return res;
  }

  /* ---------------- actuator ---------------- */
  function setDl(req, source) {
    const a = act(), des = design();
    req = Math.max(0, Math.min(a.stroke, Math.round(req / a.step) * a.step));
    flash = null;
    if (!CC.check(des, req).ok) {
      const lim = CC.maxAdmissible(des, req);
      const k = Math.floor(lim / a.step + 1e-9);
      const reason = CC.check(des, req).reason;
      flash = { reason, at: k * a.step };
      req = k * a.step;
    }
    dl = req;
    if (source !== 'slider') $('inDl').value = (dl * TOMM).toFixed(2);
    update();
  }

  function update() {
    const res = render();
    const a = act(), des = design();
    $('oDl').textContent = (dl * TOMM).toFixed(1) + ' mm';
    const frac = dl / a.stroke;
    $('gaugeFill').style.width = (100 * frac).toFixed(1) + '%';
    $('gaugeTxt').textContent = 'stroke ' + (dl * TOMM).toFixed(1) + ' / ' + (a.stroke * TOMM).toFixed(0) + ' mm';
    const p = CC.pose(des, dl);
    const rows = [['tip x', (p.tip.x * TOMM).toFixed(1) + ' mm'], ['tip y', (p.tip.y * TOMM).toFixed(1) + ' mm'], ['tip direction', (p.theta / deg).toFixed(1) + '°']];
    if (S.current !== 1 || S.m[1].done) rows.push(['bend radius', Number.isFinite(p.R) ? (p.R * TOMM).toFixed(1) + ' mm' : '∞ (straight)']);
    $('readout').innerHTML = rows.map(([k, v]) => '<dt>' + k + '</dt><dd>' + v + '</dd>').join('');
    missionLogic(res);
    statusLine(res);
  }

  function statusLine(res) {
    const st = $('status');
    st.className = 'status';
    const a = act();
    if (flash) {
      st.className = 'status bad';
      st.textContent = flash.reason === 'palm' ? 'Stopped: pulling further would drive the finger into its own palm (limit at Δl = ' + (flash.at * TOMM).toFixed(1) + ' mm).'
        : 'Stopped: the inner surface would fold onto itself (R < w/2), so the constant-curvature body is no longer valid.';
      return;
    }
    if (statusMsg) { st.className = 'status ' + (statusMsg.cls || ''); st.textContent = statusMsg.text; return; }
    if (dl >= a.stroke - 1e-12) { st.className = 'status warn'; st.textContent = 'End of actuator stroke (' + (a.stroke * TOMM).toFixed(0) + ' mm): the finger cannot bend any further.'; return; }
    st.textContent = defaultStatus();
  }
  let statusMsg = null;
  function defaultStatus() {
    if (S.current === 1) return 'Drag the slider (or the spool) to pull the tendon. Equations are hidden: find out how the finger behaves.';
    if (S.current === 2) {
      const r = ms().results[ms().round];
      if (revealed && r) return (r.good ? 'Good prediction: ' : 'Off: ') + 'your tip was ' + (r.ePos * TOMM).toFixed(1) + ' mm and ' + (r.eAng / deg).toFixed(0) + '° from the simulated one. Compare the blue marker with the finger.';
      return 'Predict first. The actuator is locked until you test your prediction.';
    }
    if (S.current === 3) {
      const t = targets()[0], tip = CC.pose(design(), dl).tip, h = CC.hits(tip, t);
      return 'Tip is ' + (h.ePos * TOMM).toFixed(1) + ' mm from the target and points ' + (h.eAng / deg).toFixed(0) + '° off its direction (need ≤ ' + (t.tolPos * TOMM).toFixed(0) + ' mm, ≤ ' + (t.tolAng / deg).toFixed(0) + '°).';
    }
    if (S.current === 4) {
      if (!S.m[4].committed) return 'Design phase: shape your finger and test it against the requests, then commit.';
      if (!selected) return 'Select a request, then serve it with the actuator, or declare it impossible.';
      const t = M4.targets.find((x) => x.id === selected), h = CC.hits(CC.pose(design(), dl).tip, t);
      return selected + ': tip ' + (h.ePos * TOMM).toFixed(1) + ' mm away, ' + (h.eAng / deg).toFixed(0) + '° off.';
    }
    return '';
  }

  /* ---------------- mission logic ---------------- */
  let holdTimer = null;
  function missionLogic(res) {
    statusMsg = null;
    const des = design();
    if (S.current === 1) {
      const m = S.m[1];
      if (dl > m.maxDl) { m.maxDl = dl; persist(); }
      for (const t of M1.targets) {
        if (m.caught[t.id]) continue;
        if (CC.hits(res.tip, t).ok) {
          clearTimeout(holdTimer);
          const dlNow = dl;
          holdTimer = setTimeout(() => {
            if (Math.abs(dl - dlNow) > 0.25 * mm || m.caught[t.id]) return;
            m.caught[t.id] = { dl: dl, th: CC.pose(des, dl).theta };
            persist();
            toast('Target ' + t.id + ' reached at Δl = ' + (dl * TOMM).toFixed(1) + ' mm');
            if (Object.keys(m.caught).length === M1.targets.length) complete(1);
            renderMission(); update();
          }, 350);
        }
      }
    }
    if (S.current === 3 && !ms().done) {
      const t = targets()[0];
      if (CC.hits(res.tip, t).ok && res.chk.ok) {
        statusMsg = { cls: 'ok', text: 'On target: position and direction match.' };
        clearTimeout(holdTimer);
        const r0 = ms().round;
        holdTimer = setTimeout(() => {
          if (ms().round !== r0 || !CC.hits(CC.pose(design(), dl).tip, t).ok) return;
          if (r0 < 2) { ms().round++; persist(); toast('Round ' + (r0 + 1) + ' complete: ' + M3.rounds[r0].name); dl = 0; $('inDl').value = 0; renderAll(); }
          else complete(3);
        }, 500);
      }
    }
    if (S.current === 4 && S.m[4].committed && selected) {
      const t = M4.targets.find((x) => x.id === selected);
      const st = S.m[4].status[selected];
      if (!st && CC.hits(res.tip, t).ok && res.chk.ok) {
        clearTimeout(holdTimer);
        const sel0 = selected;
        holdTimer = setTimeout(() => {
          if (selected !== sel0 || !CC.hits(CC.pose(design(), dl).tip, t).ok) return;
          S.m[4].status[sel0] = 'served'; persist();
          toast('Request ' + sel0 + ' served.');
          nextOpen(); checkM4(); renderMission(); update();
        }, 450);
      }
    }
  }

  function complete(id) {
    if (!S.m[id].done) { S.m[id].done = true; persist(); }
    renderTabs(); renderReflect(); renderMission();
    $('compare').hidden = !S.m[1].done;
    $('theoryLock').textContent = S.m[1].done ? '' : '(unlocks after Mission 1)';
    setTimeout(() => $('reflect').scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 300);
  }

  /* ---------- M2 prediction ---------- */
  function svgPoint(evt) {
    const pt = stage.createSVGPoint();
    pt.x = evt.clientX; pt.y = evt.clientY;
    const p = pt.matrixTransform(stage.getScreenCTM().inverse());
    return { x: p.x * mm, y: -p.y * mm };
  }
  let dragHandle = false;
  stage.addEventListener('pointerdown', (e) => {
    if (S.current !== 2 || revealed) return;
    const p = svgPoint(e);
    if (e.target && e.target.id === 'predHandle') { dragHandle = true; stage.setPointerCapture(e.pointerId); return; }
    pred = { x: p.x, y: p.y, phi: pred ? pred.phi : 0 };
    syncPredInputs(); update(); renderMission();
  });
  stage.addEventListener('pointermove', (e) => {
    if (!dragHandle || !pred) return;
    const p = svgPoint(e);
    pred.phi = Math.atan2(p.y - pred.y, p.x - pred.x);
    if (pred.phi < -Math.PI / 2) pred.phi += 2 * Math.PI; // allow curls past 180°
    syncPredInputs(); update();
  });
  stage.addEventListener('pointerup', () => { dragHandle = false; });

  function syncPredInputs() {
    if (!$('pX')) return;
    $('pX').value = pred ? (pred.x * TOMM).toFixed(1) : '';
    $('pY').value = pred ? (pred.y * TOMM).toFixed(1) : '';
    $('pPhi').value = pred ? Math.round(pred.phi / deg) : '';
    $('btnTest').disabled = !pred || revealed;
  }
  function testPrediction() {
    if (!pred || revealed) return;
    const r = M2.rounds[ms().round];
    const t0 = performance.now(), D = 1100;
    revealed = true;
    cancelAnimationFrame(anim);
    const stepA = (now) => {
      const u = Math.min(1, (now - t0) / D), e = u * u * (3 - 2 * u);
      dl = r.dl * e; $('inDl').value = (dl * TOMM).toFixed(2);
      update();
      if (u < 1) anim = requestAnimationFrame(stepA);
      else {
        const tip = CC.pose(r.design, r.dl).tip;
        const ePos = Math.hypot(tip.x - pred.x, tip.y - pred.y), eAng = Math.abs(CC.wrapPi(tip.phi - pred.phi));
        const good = ePos <= M2.tolPos && eAng <= M2.tolAng;
        ms().results[ms().round] = { ePos, eAng, good };
        persist(); renderMission(); update();
      }
    };
    anim = requestAnimationFrame(stepA);
  }
  function nextRound() {
    const m = ms();
    if (m.round < 4) { m.round++; pred = null; revealed = false; dl = 0; persist(); renderAll(); return; }
    const good = m.results.filter((r) => r && r.good).length;
    if (good >= M2.pass) complete(2);
    else { m.round = 0; m.results = []; pred = null; revealed = false; dl = 0; persist(); toast(good + ' of 5 within tolerance: try the set again (need ' + M2.pass + ').'); renderAll(); }
  }

  /* ---------- M4 ---------- */
  function select(id) { selected = id; dl = 0; $('inDl').value = 0; renderMission(); update(); }
  function nextOpen() {
    const open = M4.targets.find((t) => !S.m[4].status[t.id]);
    selected = open ? open.id : null; dl = 0; $('inDl').value = 0;
  }
  function declare() {
    const m = S.m[4], t = M4.targets.find((x) => x.id === selected);
    if (!t || !m.committed) return;
    const reason = $('reasonSel').value;
    const res = CC.reachable(design(), M4.act, t);
    if (res.feasible) {
      m.wrong++; persist();
      statusMsg = null;
      toast('Not impossible: this finger can serve ' + t.id + '. Keep experimenting with the actuator.');
      renderMission(); return;
    }
    const why = res.reasons.map((r) => MI.REASONS[r]).filter(Boolean);
    const right = res.reasons.includes(reason);
    if (t.required) {
      m.status[t.id] = 'blocked'; persist();
      toast('Correct, ' + t.id + ' is out of reach for this finger (' + why.join('; ') + '). But it is required: redesign.');
    } else {
      m.status[t.id] = 'impossible'; m.why = m.why || {}; m.why[t.id] = { right, why }; persist();
      toast(right ? 'Correct: ' + t.id + ' ' + MI.REASONS[reason] + '.' : 'Yes, ' + t.id + ' is impossible, but the limiting factor is: ' + why.join('; ') + '.');
      nextOpen();
    }
    checkM4(); renderMission(); update();
  }
  function checkM4() {
    const m = S.m[4];
    const all = M4.targets.every((t) => m.status[t.id] === 'served' || m.status[t.id] === 'impossible');
    const req = M4.targets.filter((t) => t.required).every((t) => m.status[t.id] === 'served');
    if (all && req) complete(4);
  }
  function commit() {
    const m = S.m[4];
    m.committed = true; m.status = {}; persist(); nextOpen(); renderAll();
  }
  function redesign() {
    const m = S.m[4];
    m.committed = false; m.status = {}; m.redesigns++; m.why = {}; selected = null; dl = 0; persist(); renderAll();
  }

  /* ---------------- panels ---------------- */
  function renderTabs() {
    const nav = $('tabs'); nav.innerHTML = '';
    MI.MISSIONS.forEach((m) => {
      const b = document.createElement('button'); b.type = 'button';
      b.innerHTML = '<span class="dot"></span>' + m.code + ' ' + m.short;
      b.title = m.title;
      b.dataset.done = S.m[m.id].done ? '1' : '0';
      b.setAttribute('aria-current', S.current === m.id ? 'true' : 'false');
      b.addEventListener('click', () => { S.current = m.id; dl = 0; pred = null; revealed = false; selected = null; persist(); renderAll(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
      nav.appendChild(b);
    });
  }
  function renderBrief() {
    const m = MI.MISSIONS[S.current - 1];
    $('brief').innerHTML = '<span class="code">' + m.code + '</span><h2>' + m.title + '</h2><p>' + m.brief + '</p>';
  }
  function renderControls() {
    const a = act(), des = design();
    const sl = $('inDl');
    sl.max = (a.stroke * TOMM).toFixed(2); sl.step = (a.step * TOMM).toFixed(2); sl.value = (dl * TOMM).toFixed(2);
    const lockAct = S.current === 2;
    sl.disabled = lockAct; $('dlMinus').disabled = lockAct; $('dlPlus').disabled = lockAct;
    const editable = S.current === 3 || (S.current === 4 && !S.m[4].committed);
    $('inL').disabled = !editable; $('inD').disabled = !editable;
    $('inL').closest('.ctl').classList.toggle('locked', !editable); $('inD').closest('.ctl').classList.toggle('locked', !editable);
    $('inL').value = Math.round(des.L * TOMM); $('inD').value = (des.d * TOMM).toFixed(1);
    $('oL').textContent = (des.L * TOMM).toFixed(0) + ' mm'; $('oD').textContent = (des.d * TOMM).toFixed(1) + ' mm';
    $('designLock').textContent = editable ? '' : S.current === 4 ? '(committed)' : '(given)';
    $('theoryLock').textContent = S.m[1].done ? '' : '(unlocks after Mission 1)';
    $('theory').innerHTML = S.m[1].done ? TX.THEORY : '<p class="muted">Discover first: the model opens once you have finished Mission 1.</p>';
  }

  function renderMission() {
    const c = $('missionCard'); c.className = 'card mcard';
    const m = ms();
    if (S.current === 1) {
      const caught = M1.targets.filter((t) => m.caught[t.id]);
      c.innerHTML = '<h2>Targets ' + caught.length + ' / ' + M1.targets.length + '</h2>' +
        '<ul class="tlist">' + M1.targets.map((t) => '<li><span class="tag">' + t.id + '</span><span>' + (m.caught[t.id] ? 'reached at Δl = ' + (m.caught[t.id].dl * TOMM).toFixed(1) + ' mm' : 'not yet') + '</span><span class="st ' + (m.caught[t.id] ? 'ok' : '') + '">' + (m.caught[t.id] ? '✓' : '') + '</span></li>').join('') + '</ul>' +
        '<p class="note">Each target you reach adds a point to your bend-versus-pull plot.</p>' + miniPlot(caught.map((t) => m.caught[t.id]));
    } else if (S.current === 2) {
      const r = M2.rounds[m.round], res = m.results[m.round];
      const good = m.results.filter((x) => x && x.good).length;
      c.innerHTML = '<h2>Round ' + (m.round + 1) + ' of 5</h2>' +
        '<p>Finger L = <b>' + (r.design.L * TOMM).toFixed(0) + ' mm</b>, d = <b>' + (r.design.d * TOMM).toFixed(1) + ' mm</b>. Pull: <b>Δl = ' + (r.dl * TOMM).toFixed(2) + ' mm</b>.</p>' +
        '<div class="pinputs"><label>tip x (mm)<input id="pX" type="number" step="1"></label><label>tip y (mm)<input id="pY" type="number" step="1"></label><label>direction (°)<input id="pPhi" type="number" step="5"></label></div>' +
        '<div class="mrow"><button class="primary go" id="btnTest" type="button"' + (revealed || !pred ? ' disabled' : '') + '>Test it</button>' +
        (revealed && res ? '<button class="primary" id="btnRound" type="button">' + (m.round < 4 ? 'Next round' : 'Finish') + '</button>' : '') + '</div>' +
        (res ? '<p class="score">' + (res.good ? '✓ within tolerance' : '✗ outside tolerance') + ': position off by ' + (res.ePos * TOMM).toFixed(1) + ' mm, direction off by ' + (res.eAng / deg).toFixed(0) + '°</p>' : '') +
        '<p class="note">Good prediction: within ' + (M2.tolPos * TOMM) + ' mm and ' + (M2.tolAng / deg) + '°. ' + good + ' good so far; ' + M2.pass + ' of 5 needed.</p>';
      syncPredInputs();
      const upd = () => {
        const x = parseFloat($('pX').value), y = parseFloat($('pY').value), ph = parseFloat($('pPhi').value);
        if (Number.isFinite(x) && Number.isFinite(y)) { pred = { x: x * mm, y: y * mm, phi: Number.isFinite(ph) ? ph * deg : 0 }; $('btnTest').disabled = revealed; render(); }
      };
      ['pX', 'pY', 'pPhi'].forEach((id) => $(id).addEventListener('change', upd));
      $('btnTest').addEventListener('click', testPrediction);
      if ($('btnRound')) $('btnRound').addEventListener('click', nextRound);
    } else if (S.current === 3) {
      const r = M3.rounds[Math.min(m.round, 2)];
      c.innerHTML = '<h2>Round ' + (Math.min(m.round, 2) + 1) + ' of 3 · ' + r.name + '</h2>' +
        '<p>Match the red target: position within ' + (r.target.tolPos * TOMM) + ' mm and direction within ' + (r.target.tolAng / deg) + '°.</p>' +
        '<p>Actuator: stroke <b>' + (r.act.stroke * TOMM) + ' mm</b>, moves in steps of <b>' + (r.act.step * TOMM) + ' mm</b>.</p>' +
        '<p class="note">No solver here. Change L and d, pull, look, and think about what each change does.</p>' +
        (m.done ? '<p class="st ok">All three rounds complete.</p>' : '');
    } else {
      const st = m.status;
      c.innerHTML = '<h2>Requests</h2>' +
        (m.committed ? '<p class="note">Design committed: L = ' + m.design.L + ' mm, d = ' + m.design.d.toFixed(1) + ' mm. Stroke 22 mm in 0.5 mm steps.</p>' : '<p class="note">Design and test freely. When you commit, the geometry is frozen for every request.</p>') +
        '<ul class="tlist">' + M4.targets.map((t) => {
          const s = st[t.id];
          const lab = s === 'served' ? '<span class="st ok">served ✓</span>' : s === 'impossible' ? '<span class="st no">impossible ✓</span>' : s === 'blocked' ? '<span class="st bad">out of reach</span>' : '<span class="st"></span>';
          return '<li data-id="' + t.id + '" aria-selected="' + (selected === t.id) + '"><span class="tag">' + t.id + '</span><span>' + (t.required ? '<span class="req">required</span> ' : '') + (t.phi != null ? 'point ' + Math.round(t.phi / deg) + '°' : '') + '</span>' + lab + '</li>';
        }).join('') + '</ul>' +
        (m.committed
          ? '<div class="mrow"><select id="reasonSel" aria-label="Why is it impossible?">' + Object.entries(MI.REASONS).map(([k, v]) => '<option value="' + k + '">' + v + '</option>').join('') + '</select><button class="ghost" id="btnDeclare" type="button"' + (!selected || st[selected] ? ' disabled' : '') + '>Can’t be done</button></div>' +
            '<div class="mrow"><button class="ghost small" id="btnRedesign" type="button">Redesign</button><span class="score">redesigns ' + m.redesigns + ' · wrong "impossible" calls ' + m.wrong + '</span></div>'
          : '<div class="mrow"><button class="primary go" id="btnCommit" type="button">Commit design</button></div>');
      c.querySelectorAll('li[data-id]').forEach((li) => li.addEventListener('click', () => select(li.dataset.id)));
      if ($('btnCommit')) $('btnCommit').addEventListener('click', commit);
      if ($('btnDeclare')) $('btnDeclare').addEventListener('click', declare);
      if ($('btnRedesign')) $('btnRedesign').addEventListener('click', redesign);
    }
  }

  function miniPlot(points) {
    const w = 300, h = 150, L = 36, B = 26, xm = 22, ym = 260;
    const X = (v) => L + (v / xm) * (w - L - 8), Y = (v) => h - B - (v / ym) * (h - B - 8);
    let s = '<svg id="miniPlot" viewBox="0 0 ' + w + ' ' + h + '" aria-label="Bend angle against tendon pull">';
    s += '<line x1="' + L + '" y1="' + (h - B) + '" x2="' + (w - 8) + '" y2="' + (h - B) + '" stroke="#999"/><line x1="' + L + '" y1="8" x2="' + L + '" y2="' + (h - B) + '" stroke="#999"/>';
    for (let v = 0; v <= 20; v += 5) s += '<text x="' + X(v) + '" y="' + (h - B + 13) + '" font-size="10" text-anchor="middle" fill="#737880">' + v + '</text>';
    for (let v = 0; v <= 240; v += 60) s += '<text x="' + (L - 4) + '" y="' + (Y(v) + 3) + '" font-size="10" text-anchor="end" fill="#737880">' + v + '</text>';
    s += '<text x="' + (w / 2 + 10) + '" y="' + (h - 2) + '" font-size="10.5" text-anchor="middle" fill="#4a4f57">tendon pull Δl (mm)</text>';
    s += '<text x="10" y="' + (h / 2 - 10) + '" font-size="10.5" fill="#4a4f57" transform="rotate(-90 10 ' + (h / 2 - 10) + ')" text-anchor="middle">bend (°)</text>';
    for (const p of points) s += '<circle cx="' + X(p.dl * TOMM) + '" cy="' + Y(p.th / deg) + '" r="4" fill="#c00"/>';
    return s + '</svg>';
  }

  function renderReflect() {
    const m = S.m[S.current], r = TX.REFLECT[S.current];
    $('reflect').hidden = !m.done;
    if (!m.done) return;
    $('rfTitle').textContent = r.title; $('rfText').textContent = r.text; $('rfQ').textContent = r.q;
    if (document.activeElement !== $('rfNote')) $('rfNote').value = m.note || '';
    $('btnNext').textContent = S.current < 4 ? 'Next: ' + MI.MISSIONS[S.current].title : 'Compare with your lab finger';
  }

  function renderAll() {
    renderTabs(); renderBrief(); renderControls(); renderMission(); renderReflect();
    $('compare').hidden = !S.m[1].done;
    update();
  }

  /* ---------------- lab comparison ---------------- */
  function renderCompare() {
    const c = S.cmp;
    $('cL').value = c.L; $('cD').value = c.d;
    const tb = document.querySelector('#measTable tbody'); tb.innerHTML = '';
    c.rows.forEach((r, i) => {
      const model = (r.dl / c.d) / deg;
      const meas = parseFloat(r.th);
      const tr = document.createElement('tr');
      tr.innerHTML = '<td><input type="number" step="0.5" value="' + r.dl + '" data-i="' + i + '" data-k="dl" aria-label="pull, row ' + (i + 1) + '"></td>' +
        '<td><input type="number" step="1" value="' + (r.th === '' ? '' : r.th) + '" data-i="' + i + '" data-k="th" aria-label="measured angle, row ' + (i + 1) + '"></td>' +
        '<td>' + (Number.isFinite(model) ? model.toFixed(0) + '°' : '—') + '</td><td>' + (Number.isFinite(meas) && Number.isFinite(model) ? (meas - model >= 0 ? '+' : '') + (meas - model).toFixed(0) + '°' : '—') + '</td>';
      tb.appendChild(tr);
    });
    tb.querySelectorAll('input').forEach((inp) => inp.addEventListener('change', () => {
      const r = c.rows[+inp.dataset.i];
      r[inp.dataset.k] = inp.dataset.k === 'dl' ? (parseFloat(inp.value) || 0) : inp.value;
      persist(); renderCompare();
    }));
    // plot
    const svg = $('cmpPlot'), w = 320, h = 200, L = 40, B = 30;
    const xm = Math.max(20, ...c.rows.map((r) => r.dl)) * 1.1;
    const ym = Math.max(180, ...c.rows.map((r) => parseFloat(r.th) || 0), (xm / c.d) / deg) * 1.05;
    const X = (v) => L + (v / xm) * (w - L - 10), Y = (v) => h - B - (v / ym) * (h - B - 10);
    let s = '<line x1="' + L + '" y1="' + (h - B) + '" x2="' + (w - 10) + '" y2="' + (h - B) + '" stroke="#999"/><line x1="' + L + '" y1="10" x2="' + L + '" y2="' + (h - B) + '" stroke="#999"/>';
    s += '<line x1="' + X(0) + '" y1="' + Y(0) + '" x2="' + X(xm) + '" y2="' + Y((xm / c.d) / deg) + '" stroke="#2f5f9e" stroke-width="2" stroke-dasharray="5 3"/>';
    for (const r of c.rows) { const t = parseFloat(r.th); if (Number.isFinite(t)) s += '<circle cx="' + X(r.dl) + '" cy="' + Y(t) + '" r="4.5" fill="#c00"/>'; }
    s += '<text x="' + (w / 2) + '" y="' + (h - 6) + '" font-size="11" text-anchor="middle" fill="#4a4f57">Δl (mm)</text><text x="' + (L + 6) + '" y="22" font-size="11" fill="#2f5f9e">- - model θ = Δl/d</text><text x="' + (L + 6) + '" y="36" font-size="11" fill="#c00">● your measurements</text>';
    for (let v = 0; v <= xm; v += 5) s += '<text x="' + X(v) + '" y="' + (h - B + 13) + '" font-size="10" text-anchor="middle" fill="#737880">' + v + '</text>';
    for (let v = 0; v <= ym; v += 60) s += '<text x="' + (L - 4) + '" y="' + (Y(v) + 3) + '" font-size="10" text-anchor="end" fill="#737880">' + v + '°</text>';
    svg.innerHTML = s;
    if (document.activeElement !== $('cmpNote')) $('cmpNote').value = c.note || '';
    renderPhoto();
  }
  let photoURL = null;
  function renderPhoto() {
    const svg = $('photoStage'); svg.innerHTML = '';
    const g = el('g', {}, svg);
    if (photoURL) {
      const s = +$('pS').value, r = +$('pR').value, x = +$('pX').value, y = +$('pY').value;
      el('image', { href: photoURL, x: -90, y: -140, width: 240, height: 200, opacity: $('pO').value, preserveAspectRatio: 'xMidYMid meet', transform: `translate(${x},${-y}) rotate(${r} 30 -40) scale(${s})` }, g);
    } else {
      const t = el('text', { x: -36, y: -140, class: 'lbl' }, g); t.textContent = 'No photo loaded: the model outline is shown alone.';
    }
    const des = { L: S.cmp.L * mm, d: S.cmp.d * mm, w: MI.W };
    const dlv = (+$('pDl').value) * mm;
    $('opDl').textContent = (+$('pDl').value).toFixed(1) + ' mm';
    const n = 60, half = des.w / 2;
    const outer = CC.curve(des, dlv, -half, n), inner = CC.curve(des, dlv, half, n);
    el('path', { d: pathOf(outer.concat(inner.slice().reverse())) + 'Z', class: 'ghostfinger' }, g);
    el('path', { d: pathOf(CC.curve(des, dlv, des.d, n)), class: 'tendon', opacity: 0.7 }, g);
    const pm = CC.PALM;
    el('rect', { x: pm.x0 * TOMM, y: -pm.y1 * TOMM, width: (pm.x1 - pm.x0) * TOMM, height: (pm.y1 - pm.y0) * TOMM, fill: 'none', stroke: '#2f5f9e', 'stroke-dasharray': '2 1.5', 'stroke-width': 0.6 }, g);
  }

  function notesText() {
    const L = ['# Bend to Reach: notes', ''];
    const m1 = S.m[1];
    L.push('## M1 Discover bending', '', 'Targets reached: ' + Object.keys(m1.caught).length + '/4', ...Object.entries(m1.caught).map(([k, v]) => '- ' + k + ': Δl = ' + (v.dl * TOMM).toFixed(1) + ' mm, bend ' + (v.th / deg).toFixed(0) + '°'), '', m1.note || '_no note_', '');
    const m2 = S.m[2];
    L.push('## M2 Predict the motion', '', m2.results.map((r, i) => r ? '- round ' + (i + 1) + ': ' + (r.ePos * TOMM).toFixed(1) + ' mm, ' + (r.eAng / deg).toFixed(0) + '° ' + (r.good ? '(good)' : '') : '').filter(Boolean).join('\n'), '', m2.note || '_no note_', '');
    L.push('## M3 Design under constraints', '', S.m[3].designs.map((d, i) => '- round ' + (i + 1) + ': L = ' + d.L + ' mm, d = ' + d.d.toFixed(1) + ' mm').join('\n'), '', S.m[3].note || '_no note_', '');
    const m4 = S.m[4];
    L.push('## M4 One finger, many tasks', '', 'Design: L = ' + m4.design.L + ' mm, d = ' + m4.design.d.toFixed(1) + ' mm; redesigns ' + m4.redesigns + '; wrong impossible calls ' + m4.wrong, ...M4.targets.map((t) => '- ' + t.id + ': ' + (m4.status[t.id] || 'open')), '', m4.note || '_no note_', '');
    L.push('## Comparison with the lab finger', '', 'L = ' + S.cmp.L + ' mm, d = ' + S.cmp.d + ' mm', '', '| Δl (mm) | measured θ (°) | model θ (°) |', '|---|---|---|');
    for (const r of S.cmp.rows) L.push('| ' + r.dl + ' | ' + (r.th || '—') + ' | ' + ((r.dl / S.cmp.d) / deg).toFixed(0) + ' |');
    L.push('', S.cmp.note || '_explanation not written yet_', '', '---', 'Bend to Reach is an independent educational demonstrator (idealised constant-curvature kinematics), not Boston University courseware.');
    return L.join('\n');
  }

  /* ---------------- wiring ---------------- */
  $('inDl').addEventListener('input', (e) => setDl(parseFloat(e.target.value) * mm, 'slider'));
  $('dlMinus').addEventListener('click', () => setDl(dl - act().step));
  $('dlPlus').addEventListener('click', () => setDl(dl + act().step));
  // drag the spool to pull
  let spoolDrag = null;
  stage.addEventListener('pointerdown', (e) => {
    if (S.current === 2) return;
    const p = svgPoint(e);
    if (Math.hypot(p.x * TOMM - SPOOL.x, p.y * TOMM - SPOOL.y) < SPOOL.r + 6) { spoolDrag = { y0: p.y, dl0: dl }; stage.setPointerCapture(e.pointerId); }
  });
  stage.addEventListener('pointermove', (e) => { if (spoolDrag) { const p = svgPoint(e); setDl(spoolDrag.dl0 + (spoolDrag.y0 - p.y) * 0.5); } });
  stage.addEventListener('pointerup', () => { spoolDrag = null; });
  const bindDesign = (id, key, conv) => $(id).addEventListener('input', (e) => {
    const v = conv(e.target.value);
    if (S.current === 3) ms().designs[ms().round][key] = v;
    else if (S.current === 4 && !S.m[4].committed) S.m[4].design[key] = v;
    else return;
    persist(); renderControls(); setDl(dl);
  });
  bindDesign('inL', 'L', (v) => Math.round(+v));
  bindDesign('inD', 'd', (v) => Math.round(+v * 10) / 10);
  $('rfNote').addEventListener('input', (e) => { S.m[S.current].note = e.target.value; persist(); });
  $('btnNext').addEventListener('click', () => {
    if (S.current < 4) { S.current++; dl = 0; pred = null; revealed = false; selected = null; persist(); renderAll(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    else $('compare').scrollIntoView({ behavior: 'smooth' });
  });
  $('cL').addEventListener('change', (e) => { S.cmp.L = Math.max(10, +e.target.value || 80); persist(); renderCompare(); });
  $('cD').addEventListener('change', (e) => { S.cmp.d = Math.max(0.5, +e.target.value || 5); persist(); renderCompare(); });
  $('addRow').addEventListener('click', () => { S.cmp.rows.push({ dl: 0, th: '' }); persist(); renderCompare(); });
  $('cmpNote').addEventListener('input', (e) => { S.cmp.note = e.target.value; persist(); });
  ['pDl', 'pS', 'pR', 'pX', 'pY', 'pO'].forEach((id) => $(id).addEventListener('input', renderPhoto));
  $('photo').addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    if (photoURL) URL.revokeObjectURL(photoURL);
    photoURL = URL.createObjectURL(f); renderPhoto();
  });
  $('btnCopy').addEventListener('click', () => {
    const t = notesText(), ok = () => toast('Notes copied as Markdown.');
    const fb = () => { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); let r = false; try { r = document.execCommand('copy'); } catch (er) { r = false; } ta.remove(); r ? ok() : toast('Copying is blocked here.'); };
    try { navigator.clipboard.writeText(t).then(ok, fb); } catch (er) { fb(); }
  });
  const openAbout = () => { $('aboutBody').innerHTML = TX.ABOUT; $('dlgAbout').showModal(); };
  $('btnAbout').addEventListener('click', openAbout); $('btnAbout2').addEventListener('click', openAbout);
  let tt = null;
  function toast(msg) {
    let t = document.querySelector('.toast');
    if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, 4000);
  }

  if (S.current === 4 && S.m[4].committed) nextOpen();
  renderAll(); renderCompare();
  window.B2RApp = { get dl() { return dl; }, get state() { return S; } }; // read-only hook for automated tests
})();
