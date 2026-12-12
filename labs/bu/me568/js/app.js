/* Cable-driven actuation — interactive virtual lab (BU ENG ME 568, Lab 2).
   Three levels, one control each; Explore mode exposes L, d and the pull, and compares with lab data. */
(function () {
  'use strict';
  const CC = window.CC;
  const $ = (s) => document.querySelector(s);
  const NS = 'http://www.w3.org/2000/svg';
  const mm = 1e-3, TOMM = 1000, WID = 16 * mm, DEG = Math.PI / 180;
  const SPOOL = { x: -18, y: -32, r: 7 };            // mm, world (y up)
  const view = $('#view');

  const LEVELS = [
    { title: 'Pull the tendon', step: '1 · Pull' },
    { title: 'Predict, then pull', step: '2 · Predict' },
    { title: 'Choose the tendon offset', step: '3 · Offset' }
  ];
  const L1 = { des: { L: 90 * mm, d: 5 * mm, w: WID }, angles: [45, 90, 150] };
  const ROUNDS = [
    { L: 90, d: 5, dl: 7.85, why: 'θ = Δl/d = 7.85/5 = 1.57 rad = 90°.' },
    { L: 90, d: 2.5, dl: 7.85, why: 'Halving the offset doubles the bend for the same pull: θ = 7.85/2.5 = 3.14 rad = 180°.' },
    { L: 60, d: 5, dl: 7.85, why: 'The shorter finger bends through the same 90°, because θ does not depend on L. Its curvature κ = θ/L is larger, so the tip ends closer to the mount.' }
  ];
  const L3 = { L: 100 * mm, stroke: 12 * mm, theta: 270 * DEG };
  const S = {
    mode: 'lab', level: 0, done: [false, false, false],
    dl: 0, caught: [], hold: null,
    round: 0, pred: null, pulled: false, anim: null, score: 0,
    d3: 5,
    ex: { L: 90, d: 5, dl: 8 }, vb: null
  };

  /* ---------- svg helpers ---------- */
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); (parent || view).appendChild(e); return e; };
  const X = (x) => (x * TOMM).toFixed(2), Y = (y) => (-y * TOMM).toFixed(2);
  const pathOf = (pts) => 'M' + pts.map((p) => X(p[0]) + ',' + Y(p[1])).join('L');

  function outline(des, dl) {
    const n = 48, h = des.w / 2;
    return CC.curve(des, dl, -h, n).concat(CC.curve(des, dl, h, n));
  }
  function fitView(poses, extra) {
    let x0 = SPOOL.x - SPOOL.r - 12, x1 = 10, y0 = SPOOL.y - SPOOL.r - 4, y1 = 14; // mm, world
    const add = (x, y) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
    for (const [des, dl] of poses) for (const [x, y] of outline(des, dl)) add(x * TOMM, y * TOMM);
    for (const [x, y] of extra || []) add(x * TOMM, y * TOMM);
    x0 -= 6; x1 += 8; y0 -= 6; y1 += 8;
    const ar = 760 / 430; let w = x1 - x0, h = y1 - y0;
    if (w / h < ar) { const nw = h * ar; x0 -= (nw - w) / 2; w = nw; } else { const nh = w / ar; y0 -= (nh - h) / 2; h = nh; }
    S.vb = { x: x0, y: -(y0 + h), w, h };
    view.setAttribute('viewBox', `${S.vb.x.toFixed(1)} ${S.vb.y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`);
  }
  function grid() {
    const g = el('g', { class: 'grid' }), v = S.vb;
    for (let x = Math.ceil(v.x / 10) * 10; x < v.x + v.w; x += 10) el('line', { x1: x, x2: x, y1: v.y, y2: v.y + v.h }, g);
    for (let y = Math.ceil(v.y / 10) * 10; y < v.y + v.h; y += 10) el('line', { x1: v.x, x2: v.x + v.w, y1: y, y2: y }, g);
  }
  function rig(des, dl, hit) {
    const pm = CC.PALM;
    el('rect', { x: X(pm.x0), y: Y(pm.y1), width: (pm.x1 - pm.x0) * TOMM, height: (pm.y1 - pm.y0) * TOMM, rx: 1, class: 'palm' + (hit ? ' hit' : '') });
    const yb = des.d * TOMM, sx = SPOOL.x + SPOOL.r;
    el('path', { d: `M0,${-yb}L${sx},${-yb}L${sx},${-SPOOL.y}`, class: 'tendon' });
    el('circle', { cx: sx, cy: -yb, r: 1.3, fill: '#fff', stroke: '#8B6A4F', 'stroke-width': 0.4 });
    el('rect', { x: SPOOL.x - 11, y: -SPOOL.y - 6, width: 9, height: 12, rx: 1.5, fill: '#2A303A' });
    el('circle', { cx: SPOOL.x, cy: -SPOOL.y, r: SPOOL.r, class: 'spool' });
    const ang = (dl * TOMM) / SPOOL.r;
    for (let k = 0; k < 3; k++) { const a = ang + (k * 2 * Math.PI) / 3; el('line', { x1: SPOOL.x, y1: -SPOOL.y, x2: SPOOL.x + SPOOL.r * 0.85 * Math.cos(a), y2: -SPOOL.y + SPOOL.r * 0.85 * Math.sin(a), class: 'mark' }); }
  }
  function finger(des, dl, bad) {
    const n = 72, h = des.w / 2, outer = CC.curve(des, dl, -h, n), inner = CC.curve(des, dl, h, n);
    el('path', { d: pathOf(outer.concat(inner.slice().reverse())) + 'Z', class: 'finger' + (bad ? ' bad' : '') });
    const nSeg = Math.max(3, Math.round(des.L / (10 * mm)));
    for (let i = 1; i < nSeg; i++) { const k = Math.round((n * i) / nSeg); el('line', { x1: X(outer[k][0]), y1: Y(outer[k][1]), x2: X(inner[k][0]), y2: Y(inner[k][1]), class: 'seg' }); }
    const tend = CC.curve(des, dl, des.d, n);
    el('path', { d: pathOf(tend), class: 'tendon' });
    for (let i = 1; i < nSeg; i++) { const k = Math.round((n * i) / nSeg); el('circle', { cx: X(tend[k][0]), cy: Y(tend[k][1]), r: 0.9, class: 'guide' }); }
    const tip = CC.pose(des, dl).tip;
    el('circle', { cx: X(tip.x), cy: Y(tip.y), r: 1.5, class: 'tip' });
    el('line', { x1: X(tip.x), y1: Y(tip.y), x2: X(tip.x + 7 * mm * Math.cos(tip.phi)), y2: Y(tip.y + 7 * mm * Math.sin(tip.phi)), stroke: '#1D2733', 'stroke-width': 0.8 });
    return tip;
  }
  function target(t, done) {
    el('circle', { cx: X(t.x), cy: Y(t.y), r: t.tolPos * TOMM, class: 'target' + (done ? ' done' : '') });
    if (t.phi != null) {
      const r = 12, cx = t.x * TOMM, cy = -t.y * TOMM, a0 = t.phi - t.tolAng, a1 = t.phi + t.tolAng;
      el('path', { d: `M${cx},${cy}L${cx + r * Math.cos(a0)},${cy - r * Math.sin(a0)}A${r},${r} 0 0 0 ${cx + r * Math.cos(a1)},${cy - r * Math.sin(a1)}Z`, class: 'wedge' });
      el('line', { x1: cx, y1: cy, x2: cx + 13 * Math.cos(t.phi), y2: cy - 13 * Math.sin(t.phi), class: 'tarrow' });
    }
  }

  /* ---------- level logic ---------- */
  const l1Targets = () => L1.angles.map((a) => Object.assign(CC.poseOnArc(L1.des.L, a * DEG), { phi: null, tolPos: 4 * mm, a }));
  const roundDes = (r) => ({ L: r.L * mm, d: r.d * mm, w: WID });
  const l3Des = () => ({ L: L3.L, d: S.d3 * mm, w: WID });
  const l3Target = () => Object.assign(CC.poseOnArc(L3.L, L3.theta), { tolPos: 4 * mm, tolAng: 8 * DEG });

  function draw() {
    view.innerHTML = '';
    if (S.mode === 'explore') {
      const des = { L: S.ex.L * mm, d: S.ex.d * mm, w: WID }, req = S.ex.dl * mm, dl = CC.maxAdmissible(des, req), chk = CC.check(des, req);
      grid(); rig(des, dl, chk.reason === 'palm'); finger(des, dl, !chk.ok); return;
    }
    grid();
    if (S.level === 0) {
      const ts = l1Targets(); ts.forEach((t, i) => target(t, S.caught.some((c) => c.i === i)));
      const dl1 = CC.maxAdmissible(L1.des, S.dl); rig(L1.des, dl1); finger(L1.des, dl1);
    } else if (S.level === 1) {
      const r = ROUNDS[S.round], des = roundDes(r), dl = S.anim != null ? S.anim : S.pulled ? r.dl * mm : 0;
      rig(des, dl); finger(des, dl);
      if (S.pred) {
        el('circle', { cx: X(S.pred.x), cy: Y(S.pred.y), r: 3, class: 'pred' });
        el('circle', { cx: X(S.pred.x), cy: Y(S.pred.y), r: 0.9, fill: '#2F6FB3' });
      }
    } else {
      const des = l3Des(), dl = CC.maxAdmissible(des, L3.stroke), chk = CC.check(des, L3.stroke);
      target(l3Target(), S.done[2]);
      rig(des, dl, chk.reason === 'palm'); finger(des, dl, chk.reason === 'fold');
    }
  }

  function setTask(html, fb, bad, next, extra) {
    $('#task').innerHTML = `<span class="pill">${S.mode === 'lab' ? 'Level ' + (S.level + 1) + ' of 3' : 'Explore'}</span><div><p>${html}</p>${fb ? `<div class="fb${bad ? ' bad' : ''}">${fb}</div>` : ''}${extra || ''}${next ? `<button class="next" id="next" type="button">${next}</button>` : ''}</div>`;
    const nb = $('#next'); if (nb) nb.onclick = next === 'Next round' ? nextRound : () => goLevel(S.level + 1);
  }
  function miniPlot(pts, d) {
    const W = 230, H = 120, x0 = 34, y0 = 10, w = W - 44, h = H - 36, dlMax = 15, thMax = 180;
    const X_ = (v) => x0 + (v / dlMax) * w, Y_ = (v) => y0 + h - (v / thMax) * h;
    let s = `<svg viewBox="0 0 ${W} ${H}" style="width:240px;height:auto;display:block;margin-top:8px;font:10px Roboto,sans-serif">`;
    s += `<rect x="${x0}" y="${y0}" width="${w}" height="${h}" fill="none" stroke="#C7CDD4"/>`;
    for (const v of [0, 5, 10, 15]) s += `<text x="${X_(v)}" y="${y0 + h + 12}" text-anchor="middle" fill="#6B7580">${v}</text>`;
    for (const v of [0, 90, 180]) s += `<text x="${x0 - 4}" y="${Y_(v) + 3}" text-anchor="end" fill="#6B7580">${v}°</text>`;
    s += `<text x="${x0 + w / 2}" y="${H - 2}" text-anchor="middle" fill="#4C5866">tendon pull Δl (mm)</text>`;
    if (d) s += `<line x1="${X_(0)}" y1="${Y_(0)}" x2="${X_(dlMax)}" y2="${Y_(Math.min(thMax, dlMax / d / DEG))}" stroke="#B8892F" stroke-width="1.5" stroke-dasharray="4 3"/>`;
    for (const p of pts) s += `<circle cx="${X_(p.dl)}" cy="${Y_(p.th)}" r="3.5" fill="#2F6FB3"/>`;
    return s + '</svg>';
  }
  function renderTask() {
    if (S.mode === 'explore') {
      const des = { L: S.ex.L * mm, d: S.ex.d * mm, w: WID }, chk = CC.check(des, S.ex.dl * mm), th = (S.ex.dl / S.ex.d) / DEG;
      const lim = chk.ok ? '' : chk.reason === 'palm' ? ' The finger has curled into its mount; it is drawn at the largest admissible pull.' : ' The inner surface folds onto itself (bend radius below half the thickness).';
      setTask(`Set the finger length, tendon offset and pull. θ = Δl/d = ${th.toFixed(0)}°, bend radius R = L/θ = ${(S.ex.L / (S.ex.dl / S.ex.d || 1e-9)).toFixed(0)} mm.${lim}`, null, false, null, compareHTML());
      wireCompare(); return;
    }
    if (S.level === 0) {
      const intro = 'Pull the tendon and bring the fingertip into each of the three circles.';
      const pts = S.caught.map((c) => ({ dl: c.dl * TOMM, th: c.th / DEG }));
      if (S.done[0]) setTask(intro, 'The bend angle grows in proportion to the pull: θ = Δl/d. With the tendon d = 5 mm from the neutral axis, every 5 mm of pull bends the finger by one radian (57°).', false, 'Next: predict, then pull', miniPlot(pts, 5 * mm / mm));
      else setTask(intro, null, false, null, pts.length ? miniPlot(pts) : '');
      return;
    }
    if (S.level === 1) {
      const r = ROUNDS[S.round];
      const intro = `Round ${S.round + 1} of 3. Finger length L = ${r.L} mm, tendon offset d = ${r.d} mm, pull Δl = ${r.dl} mm. Click where the tip will end up, then pull.`;
      if (!S.pulled || S.anim != null) { setTask(intro); return; }
      const tip = CC.pose(roundDes(r), r.dl * mm).tip, e = Math.hypot(tip.x - S.pred.x, tip.y - S.pred.y) * TOMM, ok = e <= 6;
      const last = S.round === ROUNDS.length - 1;
      setTask(intro, `${ok ? 'Good prediction' : 'Off'}: the tip landed ${e.toFixed(0)} mm from your mark. ${r.why}${last ? ` ${S.score} of 3 predictions within 6 mm.` : ''}`, !ok, last ? 'Next: choose the tendon offset' : 'Next round');
      return;
    }
    const des = l3Des(), chk = CC.check(des, L3.stroke), dl = CC.maxAdmissible(des, L3.stroke), tip = CC.pose(des, dl).tip, th = tip.phi / DEG;
    const intro = `The motor's stroke is 12 mm and the finger is 100 mm long. Choose the tendon offset d so that the full stroke curls the finger into the hook at 270°.`;
    if (!chk.ok) { setTask(intro, `At d = ${S.d3.toFixed(2)} mm the finger ${chk.reason === 'palm' ? 'curls into its mount' : 'folds onto itself'} before the motor reaches full stroke. Increase the offset.`, true); return; }
    const h = CC.hits(tip, l3Target());
    if (h.ok) setTask(intro, `d = ${S.d3.toFixed(2)} mm turns the 12 mm stroke into ${th.toFixed(0)}°. The offset is the transmission ratio between motor stroke and bending: d = Δl/θ = 12 mm / 4.71 rad = 2.55 mm.`);
    else setTask(intro, th < 270 ? `At d = ${S.d3.toFixed(2)} mm the full stroke bends the finger only ${th.toFixed(0)}°. A smaller offset gives more bend per millimetre of pull.` : `At d = ${S.d3.toFixed(2)} mm the full stroke bends the finger ${th.toFixed(0)}°, past the hook. Increase the offset.`, true);
  }
  function renderCtl() {
    const c = $('#ctl');
    if (S.mode === 'explore') {
      const e = S.ex;
      c.innerHTML = `<label>length L <input type="range" id="xL" min="40" max="130" step="1" value="${e.L}"><output id="xLo"></output></label>
        <label>offset d <input type="range" id="xd" min="2" max="7" step="0.1" value="${e.d}"><output id="xdo"></output></label>
        <label>pull Δl <input type="range" id="xl" min="0" max="22" step="0.1" value="${e.dl}"><output id="xlo"></output></label>`;
      const upd = () => { e.L = +$('#xL').value; e.d = +$('#xd').value; e.dl = +$('#xl').value; $('#xLo').textContent = e.L + ' mm'; $('#xdo').textContent = e.d.toFixed(1) + ' mm'; $('#xlo').textContent = e.dl.toFixed(1) + ' mm'; draw(); renderTask(); };
      ['#xL', '#xd', '#xl'].forEach((s) => ($(s).oninput = upd)); upd();
      return;
    }
    if (S.level === 0) {
      c.innerHTML = `<label>tendon pull Δl <input type="range" id="dl" min="0" max="15" step="0.1" value="${(S.dl * TOMM).toFixed(1)}"><output id="dlo"></output></label>`;
      const upd = () => { S.dl = +$('#dl').value * mm; $('#dlo').textContent = (S.dl * TOMM).toFixed(1) + ' mm'; draw(); checkHold(); };
      $('#dl').oninput = upd; upd();
    } else if (S.level === 1) {
      const r = ROUNDS[S.round];
      c.innerHTML = `<button class="go" id="pull" type="button" ${S.pred && !S.pulled ? '' : 'disabled'}>Pull Δl = ${r.dl} mm</button><span class="hint">${S.pred ? '' : 'Click on the drawing to mark the tip.'}</span>`;
      $('#pull').onclick = pull;
    } else {
      c.innerHTML = `<label>tendon offset d <input type="range" id="d3" min="2" max="7" step="0.01" value="${S.d3}"><output id="d3o"></output></label><span class="hint">stroke 12 mm</span>`;
      const upd = () => { S.d3 = +$('#d3').value; $('#d3o').textContent = S.d3.toFixed(2) + ' mm'; const des = l3Des(); if (CC.check(des, L3.stroke).ok && CC.hits(CC.pose(des, L3.stroke).tip, l3Target()).ok) { S.done[2] = true; renderSteps(); } draw(); renderTask(); };
      $('#d3').oninput = upd; upd();
    }
  }
  function checkHold() {
    const tip = CC.pose(L1.des, S.dl).tip, ts = l1Targets();
    const i = ts.findIndex((t, k) => !S.caught.some((c) => c.i === k) && CC.hits(tip, t).ok);
    clearTimeout(S.hold);
    if (i >= 0) S.hold = setTimeout(() => {
      S.caught.push({ i, dl: S.dl, th: S.dl / L1.des.d });
      if (S.caught.length === ts.length) { S.done[0] = true; renderSteps(); }
      draw(); renderTask();
    }, 350);
  }
  function svgPoint(evt) { const pt = view.createSVGPoint(); pt.x = evt.clientX; pt.y = evt.clientY; const q = pt.matrixTransform(view.getScreenCTM().inverse()); return { x: q.x * mm, y: -q.y * mm }; }
  view.addEventListener('pointerdown', (e) => {
    if (S.mode !== 'lab' || S.level !== 1 || S.pulled) return;
    S.pred = svgPoint(e); draw(); renderCtl();
    const move = (ev) => { S.pred = svgPoint(ev); draw(); };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  });
  function pull() {
    const r = ROUNDS[S.round], t0 = performance.now(); S.pulled = true; S.anim = 0; renderCtl();
    const step = (now) => {
      const u = Math.min(1, (now - t0) / 1100); S.anim = r.dl * mm * (u * u * (3 - 2 * u)); draw();
      if (u < 1) requestAnimationFrame(step);
      else {
        S.anim = null;
        const tip = CC.pose(roundDes(r), r.dl * mm).tip;
        if (Math.hypot(tip.x - S.pred.x, tip.y - S.pred.y) * TOMM <= 6) S.score++;
        if (S.round === ROUNDS.length - 1) { S.done[1] = true; renderSteps(); }
        draw(); renderTask();
      }
    };
    requestAnimationFrame(step);
  }
  function nextRound() { S.round++; S.pred = null; S.pulled = false; renderCtl(); draw(); renderTask(); }

  /* ---------- comparison with lab measurements (Explore) ---------- */
  let cmp = { L: 90, d: 5, data: '' };
  function compareHTML() {
    return `<details class="more" id="cmpBox"${cmp.data ? ' open' : ''}><summary>Compare with your lab finger</summary>
      <div class="cmpgrid" style="margin-top:8px"><span>tendon offset d (mm)</span><input id="cd" type="number" step="0.1" value="${cmp.d}">
      <span>pull Δl (mm), bend θ (°)<br><small style="color:var(--ink3)">one pair per line</small></span><textarea id="cdata" rows="4" placeholder="4, 40&#10;8, 85">${cmp.data}</textarea></div><div id="cmpOut"></div></details>`;
  }
  function wireCompare() {
    const upd = () => {
      cmp.d = +$('#cd').value || 5; cmp.data = $('#cdata').value;
      const pts = cmp.data.split(/\n/).map((s) => s.split(/[,;\s]+/).map(Number)).filter((p) => p.length >= 2 && p.every(Number.isFinite)).map(([dl, th]) => ({ dl, th }));
      if (!pts.length) { $('#cmpOut').innerHTML = ''; return; }
      const dev = pts.map((p) => p.th - (p.dl / cmp.d) / DEG), mean = dev.reduce((a, b) => a + b, 0) / dev.length;
      $('#cmpOut').innerHTML = miniPlot(pts, cmp.d) + `<p style="font-size:13.5px;margin:6px 0 0">Measured minus constant-curvature prediction: mean ${mean >= 0 ? '+' : '−'}${Math.abs(mean).toFixed(0)}°. Where and why does your finger depart from a single arc?</p>`;
    };
    $('#cd').oninput = upd; $('#cdata').oninput = upd; upd();
  }

  /* ---------- navigation ---------- */
  function renderSteps() {
    $('#steps').innerHTML = LEVELS.map((L, i) => `<button type="button" data-l="${i}" class="${S.done[i] ? 'done' : ''} ${i === S.level ? 'on' : ''}">${L.step}</button>`).join('');
    $('#steps').querySelectorAll('button').forEach((b) => (b.onclick = () => goLevel(+b.dataset.l)));
    $('#steps').hidden = S.mode !== 'lab';
  }
  function goLevel(i) {
    if (S.mode !== 'lab') setMode('lab', true);
    S.level = Math.min(2, i);
    if (S.level === 0) { S.dl = 0; S.caught = []; fitView([[L1.des, 0], [L1.des, 15 * mm]], l1Targets().map((t) => [t.x, t.y])); }
    if (S.level === 1) { S.round = 0; S.pred = null; S.pulled = false; S.score = 0; fitView(ROUNDS.flatMap((r) => [[roundDes(r), 0], [roundDes(r), r.dl * mm]])); }
    if (S.level === 2) { const t = l3Target(); fitView([[{ L: L3.L, d: 2.55 * mm, w: WID }, L3.stroke], [{ L: L3.L, d: 7 * mm, w: WID }, L3.stroke]], [[t.x, t.y]]); }
    $('#lvlK').textContent = `Level ${S.level + 1} of 3`; $('#lab').textContent = LEVELS[S.level].title;
    renderSteps(); renderCtl(); draw(); renderTask();
  }
  function setMode(m, quiet) {
    S.mode = m;
    document.querySelectorAll('.modes .seg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === m)));
    if (quiet) return;
    if (m === 'lab') { goLevel(S.level); return; }
    fitView([[{ L: 130 * mm, d: 7 * mm, w: WID }, 0], [{ L: 130 * mm, d: 7 * mm, w: WID }, 14 * mm], [{ L: 90 * mm, d: 3 * mm, w: WID }, 14 * mm]]);
    $('#lvlK').textContent = 'Explore the model'; $('#lab').textContent = 'Explore: θ = Δl/d, κ = θ/L';
    renderSteps(); renderCtl(); draw(); renderTask();
  }
  document.querySelectorAll('.modes .seg button').forEach((b) => (b.onclick = () => setMode(b.dataset.m)));
  window.BendLab = { S, goLevel, setMode, CC };
  goLevel(0);
})();
