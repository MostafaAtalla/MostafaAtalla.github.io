/* Climb Against Gravity — game logic and rendering. */
(function () {
  'use strict';
  const M = window.CAGModel, MI = window.CAGMissions, C = window.CAGContent;
  const $ = (id) => document.getElementById(id);
  const MM = 1000;
  const COL = { adh: '#2f6fb3', touch: '#8a8f96', slip: '#d07a12', det: '#b3261e', stuck: '#7b4f9e', swing: '#ffffff', ok: '#2e6b3a', ink: '#1c1d1f', navy: '#22324a' };
  const ALL = MI.MISSIONS.concat([MI.SANDBOX]);

  /* ---------------- persistence ---------------- */
  const KEY = 'cag-v1';
  const lsGet = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
  const lsSet = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) { /* storage unavailable */ } };
  function freshCfg(m) { return Object.assign({ beta: Math.round(m.beta / M.DEG), psi: [0, 0.5, 0.75, 0.25] }, JSON.parse(JSON.stringify(m.start))); }
  function fresh() {
    const s = { v: 1, current: 1, missions: {}, qa: {} };
    for (const m of ALL) s.missions[m.id] = { cfg: freshCfg(m), attempts: 0, done: false, note: '', hints: 0 };
    return s;
  }
  let store = lsGet();
  if (!store || store.v !== 1) store = fresh();
  for (const m of ALL) if (!store.missions[m.id]) store.missions[m.id] = { cfg: freshCfg(m), attempts: 0, done: false, note: '', hints: 0 };
  const save = () => lsSet(store);
  const mission = () => ALL.find((m) => m.id === store.current);
  const ms = () => store.missions[store.current];
  const cfg = () => ms().cfg;

  function params() {
    const m = mission(), c = cfg();
    const p = MI.paramsFor(m, Object.assign({}, c, { beta: (m.id === 5 ? c.beta : m.beta / M.DEG) * M.DEG }));
    return p;
  }

  /* ---------------- simulation state ---------------- */
  const DT = 1e-3;
  let st = null, P = null, running = false, speed = 1, lastWall = 0, failWall = 0, progressMark = { t: 0, x: 0 }, outcomeShown = false;
  function resetSim() {
    P = params();
    st = M.initState(P);
    running = false; outcomeShown = false;
    progressMark = { t: 0, x: 0 };
    $('overlay').hidden = true;
    if (st.failed) { failWall = performance.now(); }
    renderAll();
  }
  function run() {
    if (!st || st.failed || st.done || outcomeShown) { resetSim(); }
    if (st.failed) { showOutcome(); return; }
    ms().attempts++; save();
    $('changed').hidden = true;
    running = true; lastWall = performance.now();
    renderRunBtn();
  }
  function pause() { running = false; renderRunBtn(); }

  function tick(now) {
    if (running && st) {
      const el = Math.min(0.1, (now - lastWall) / 1000);
      lastWall = now;
      let n = Math.round((el * speed) / DT);
      while (n-- > 0 && !st.failed && !st.done) M.step(st, P, DT);
      // stall detection: no progress for 3 s of simulated time
      if (st.x - progressMark.x > 2e-4) progressMark = { t: st.t, x: st.x };
      if (!st.failed && !st.done && st.t - progressMark.t > 3) { running = false; showStall(); }
      if (st.failed) { running = false; failWall = now; showOutcome(); }
      if (st.done) { running = false; showOutcome(); }
      renderLive();
    } else if (st && st.failed && now - failWall < 1600) {
      drawScene();
    }
    requestAnimationFrame(tick);
  }

  /* ---------------- outcome ---------------- */
  function showOutcome() {
    if (outcomeShown) return;
    outcomeShown = true;
    const ov = $('overlay');
    ov.className = 'overlay';
    if (st.done) {
      ov.classList.add('ok');
      $('ovTitle').textContent = 'Made it: ' + (mission().goal * MM).toFixed(0) + ' mm in ' + st.t.toFixed(1) + ' s';
      $('ovText').textContent = mission().lesson || 'Try a harder surface or a lower voltage.';
      $('ovRetry').textContent = 'Run again';
      if (!ms().done) { ms().done = true; save(); }
      renderTabs(); renderDebrief();
      setTimeout(() => $('debrief').scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 500);
    } else {
      $('ovTitle').textContent = st.failed.mode === 'slide' ? 'Slid off' : st.failed.mode === 'breakdown' ? 'Pads destroyed' : 'Fell off';
      $('ovText').textContent = st.failed.text;
      $('ovRetry').textContent = 'Try again';
    }
    ov.hidden = false;
    renderRunBtn(); renderEvents(); renderStatus();
  }
  function showStall() {
    outcomeShown = true;
    const ov = $('overlay');
    ov.className = 'overlay warn';
    const last = st.events.slice().reverse().find((e) => e.type === 'stuck');
    $('ovTitle').textContent = 'Stuck in place';
    $('ovText').textContent = last
      ? 'The robot has not moved for 3 s. ' + last.leg + '’s pad holds ' + (last.cap * MM).toFixed(1) + ' mN, but its leg can pull only ' + (M.ADH.Flift * MM).toFixed(1) + ' mN, so the foot cannot lift and the robot cannot step.'
      : 'The robot has not moved for 3 s. Check that every foot gets a swing phase.';
    $('ovRetry').textContent = 'Reset';
    ov.hidden = false;
    renderRunBtn(); renderEvents(); renderStatus();
  }

  /* ---------------- scene (side view) ---------------- */
  const sc = $('scene'), sg = sc.getContext('2d');
  function fit(cv) {
    const dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    return [w, h];
  }
  function footState(i) {
    if (!st) return 'touch';
    const f = st.feet[i];
    if (!f.stance) return 'swing';
    if (f.detached) return 'det';
    if (f.stuck) return 'stuck';
    const F = forceOf(M.LEGS[i].id);
    if (F && F.state === 'slip') return 'slip';
    return f.a > 0.5 && P.V > 0 ? 'adh' : 'touch';
  }
  const forceOf = (leg) => (st && st.statics && st.statics.forces ? st.statics.forces.find((f) => f.leg === leg && !f.skid) : null);

  function arrow(g, x0, y0, x1, y1, color, w) {
    const L = Math.hypot(x1 - x0, y1 - y0);
    if (L < 2) return;
    g.strokeStyle = color; g.fillStyle = color; g.lineWidth = w || 2.2;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    const a = Math.atan2(y1 - y0, x1 - x0), hL = Math.min(9, L * 0.45);
    g.beginPath(); g.moveTo(x1, y1);
    g.lineTo(x1 - hL * Math.cos(a - 0.4), y1 - hL * Math.sin(a - 0.4));
    g.lineTo(x1 - hL * Math.cos(a + 0.4), y1 - hL * Math.sin(a + 0.4));
    g.closePath(); g.fill();
  }

  function drawScene() {
    const [W, H] = fit(sc);
    const g = sg;
    g.clearRect(0, 0, W, H);
    if (!st) return;
    const beta = P.beta, cb = Math.cos(beta), sb = Math.sin(beta);
    const k = Math.max(4, Math.min(10, W / 120)); // px per mm
    let cx = W * 0.5, cy = H * 0.56;
    const x0 = st.x * MM, h = M.ROBOT.h * MM;
    // failure animation offsets (screen space)
    let fx = 0, fy = 0, rot = 0;
    if (st.failed && st.failed.mode !== 'breakdown') {
      const tf = Math.min(1.6, (performance.now() - failWall) / 1000);
      if (st.failed.mode === 'slide') { const d = 120 * tf * tf; fx = -d * cb; fy = d * sb; }
      else { fy = 260 * tf * tf; rot = 0.6 * tf; }
    }
    const S = (x, z) => [cx + ((x - x0) * cb - (z - h) * sb) * k, cy + (-(x - x0) * sb - (z - h) * cb) * k];
    const R = (x, z) => { // robot points (x relative to the COM) include the failure motion
      const p = S(x0 + x, z);
      if (!rot && !fx && !fy) return p;
      const dx = p[0] - cx, dy = p[1] - cy, c = Math.cos(rot), s = Math.sin(rot);
      return [cx + dx * c - dy * s + fx, cy + dx * s + dy * c + fy];
    };

    // surface slab
    g.save();
    const span = 400;
    const poly = [S(x0 - span, 0), S(x0 + span, 0), S(x0 + span, -6), S(x0 - span, -6)];
    g.beginPath(); poly.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath();
    const grad = g.createLinearGradient(...S(x0, 0), ...S(x0, -6));
    grad.addColorStop(0, '#c9ccd1'); grad.addColorStop(1, '#a3a8ae');
    g.fillStyle = grad; g.fill();
    g.clip();
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1;
    for (let xx = Math.floor((x0 - span) / 4) * 4; xx < x0 + span; xx += 4) { const a = S(xx, -0.5), b = S(xx + 3, -5.5); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
    g.restore();
    g.strokeStyle = '#6d737a'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(...S(x0 - span, 0)); g.lineTo(...S(x0 + span, 0)); g.stroke();
    // start and goal marks
    const goal = mission().goal * MM;
    for (const [xm, lab, col] of [[0, 'start', '#6d737a'], [goal, 'goal', COL.ok]]) {
      const a = S(xm, 0), b = S(xm, 14);
      g.strokeStyle = col; g.lineWidth = 2; g.setLineDash([5, 4]);
      g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); g.setLineDash([]);
      g.fillStyle = col; g.font = '600 12px system-ui, sans-serif'; g.textAlign = 'center';
      const c = S(xm, 16.5); g.fillText(lab, c[0], c[1]);
    }
    // up-slope direction cue
    g.fillStyle = '#74767b'; g.font = '12px system-ui, sans-serif'; g.textAlign = 'center';
    const lbl = S(x0 + 30, -10);
    g.fillText(mission().id === 5 ? 'β = ' + Math.round(beta / M.DEG) + '°' : mission().surface, lbl[0], lbl[1]);

    // legs: far side first (lighter), then body, then near side
    const pose = [0, 1, 2, 3].map((i) => M.footPose(st, P, i));
    const hipZ = 4, kneeZ = 9;
    const drawLeg = (i, alpha) => {
      const L = M.LEGS[i];
      const hx = L.x * MM, fxm = (L.x + pose[i].rel) * MM, fz = pose[i].z * MM;
      const kx = (hx + fxm) / 2 + (L.x > 0 ? 2.5 : -2.5);
      g.globalAlpha = alpha;
      g.strokeStyle = '#3b4048'; g.lineWidth = Math.max(2, k * 0.55); g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(...R(hx, hipZ)); g.lineTo(...R(kx, kneeZ)); g.lineTo(...R(fxm, fz + 1.2)); g.stroke();
      // ankle + pad
      const state = footState(i);
      const pa = R(fxm - 4.5, fz), pb = R(fxm + 4.5, fz), pc = R(fxm + 4.5, fz + 1.0), pd = R(fxm - 4.5, fz + 1.0);
      g.beginPath(); g.moveTo(...pa); g.lineTo(...pb); g.lineTo(...pc); g.lineTo(...pd); g.closePath();
      g.fillStyle = state === 'swing' ? '#ffffff' : COL[state]; g.fill();
      g.strokeStyle = state === 'swing' ? '#3b4048' : 'rgba(0,0,0,0.35)'; g.lineWidth = 1.2; g.stroke();
      if (state === 'adh') { // charge glow
        g.globalAlpha = alpha * 0.25 * st.feet[i].a;
        g.strokeStyle = COL.adh; g.lineWidth = 6; g.beginPath(); g.moveTo(...pa); g.lineTo(...pb); g.stroke();
      }
      g.globalAlpha = 1; g.lineCap = 'butt';
    };
    drawLeg(1, 0.35); drawLeg(3, 0.35);
    // body
    const bl = M.ROBOT.bodyL * MM / 2;
    const body = [R(-bl, 3.2), R(bl, 3.2), R(bl, 7.4), R(-bl, 7.4)];
    g.beginPath(); body.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath();
    g.fillStyle = '#2b3442'; g.fill();
    g.fillStyle = '#b8954a'; const hd = [R(bl - 3, 4.2), R(bl, 4.2), R(bl, 6.4), R(bl - 3, 6.4)];
    g.beginPath(); hd.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fill();
    drawLeg(0, 1); drawLeg(2, 1);

    // forces
    const showF = $('showForces').checked && !st.failed;
    if (showF && st.statics && st.statics.forces) {
      const fk = 4; // px per mN
      for (const F of st.statics.forces) {
        if (F.skid) continue;
        const i = M.LEGS.findIndex((l) => l.id === F.leg);
        const near = i === 0 || i === 2;
        const fxm = (M.LEGS[i].x + pose[i].rel) * MM;
        const base = R(fxm, near ? -0.2 : -0.2);
        const nmN = F.n * MM, tmN = F.tx * MM;
        g.globalAlpha = near ? 1 : 0.45;
        // force on the foot from the surface: normal along +z if pushed, towards the surface if pulled
        const tipN = [base[0] + (-sb) * nmN * fk, base[1] + (-cb) * nmN * fk];
        arrow(g, base[0], base[1], tipN[0], tipN[1], nmN >= 0 ? COL.adh : COL.det, 2.4);
        const tipT = [base[0] + cb * tmN * fk, base[1] - sb * tmN * fk];
        arrow(g, base[0], base[1], tipT[0], tipT[1], COL.slip, 2.4);
        g.globalAlpha = 1;
      }
      // gravity
      const c = R(0, h);
      const Wl = M.ROBOT.W * MM * 4;
      arrow(g, c[0], c[1], c[0], c[1] + Wl, COL.ink, 2.6);
      g.fillStyle = COL.ink; g.font = '600 12px system-ui, sans-serif'; g.textAlign = 'left';
      g.fillText('mg', c[0] + 6, c[1] + Wl - 2);
      g.beginPath(); g.arc(c[0], c[1], 3.5, 0, 2 * Math.PI); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = COL.ink; g.lineWidth = 1.5; g.stroke();
    }
    if (st.failed && st.failed.mode === 'breakdown') {
      g.fillStyle = 'rgba(179,38,30,0.12)'; g.fillRect(0, 0, W, H);
    }
    // legend for arrows
    if (showF) {
      g.font = '12px system-ui, sans-serif'; g.textAlign = 'left';
      const items = [[COL.adh, 'surface pushes foot'], [COL.det, 'surface pulls foot (adhesion)'], [COL.slip, 'shear (friction)']];
      // lay the legend out left to right, wrapping upwards on narrow screens
      const rows = [[]]; let used = 12;
      for (const it of items) {
        const w = 24 + g.measureText(it[1]).width + 16;
        if (used + w > W - 8 && rows[rows.length - 1].length) { rows.push([]); used = 12; }
        rows[rows.length - 1].push([it, used]); used += w;
      }
      rows.forEach((row, r) => {
        const yy = H - 10 - (rows.length - 1 - r) * 18;
        for (const [[c, t], xx] of row) { g.fillStyle = c; g.fillRect(xx, yy - 8, 14, 4); g.fillStyle = '#4a4c50'; g.fillText(t, xx + 19, yy - 3); }
      });
    }
  }

  /* ---------------- foot map (top view) ---------------- */
  const fm = $('feetMap');
  function drawFeet() {
    const [W, H] = fit(fm), g = fm.getContext('2d');
    g.clearRect(0, 0, W, H);
    if (!st) return;
    const k = Math.min(W / 74, H / 64);
    const cx = W / 2, cy = H / 2 + 2;
    const T = (x, y) => [cx - y * k, cy - x * k]; // forward = up, left = left
    // body outline
    const bl = M.ROBOT.bodyL * MM / 2, bw = M.ROBOT.bodyW * MM / 2;
    g.strokeStyle = '#c9c6bc'; g.lineWidth = 1.5; g.setLineDash([4, 3]);
    const b0 = T(bl, bw), b1 = T(-bl, -bw);
    g.strokeRect(b0[0], b0[1], b1[0] - b0[0], b1[1] - b0[1]); g.setLineDash([]);
    g.fillStyle = '#b8954a'; g.font = '11px system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText('front', cx, b0[1] - 4);
    // feet positions
    const pos = [0, 1, 2, 3].map((i) => [(M.LEGS[i].x + M.footPose(st, P, i).rel) * MM, M.LEGS[i].y * MM]);
    // support polygon of attached/touching feet
    const sup = pos.filter((_, i) => st.feet[i].stance && !st.feet[i].detached);
    if (sup.length >= 2) {
      const hull = convexHull(sup.map(([x, y]) => T(x, y)));
      g.beginPath(); hull.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath();
      g.fillStyle = 'rgba(47,111,179,0.10)'; g.fill(); g.strokeStyle = 'rgba(47,111,179,0.55)'; g.lineWidth = 1.5; g.stroke();
    }
    // COM and in-plane weight component
    const c = T(0, 0);
    const Wt = -M.ROBOT.W * Math.sin(P.beta) * MM; // along x
    if (Math.abs(Wt) > 0.2) arrow(g, c[0], c[1], c[0], c[1] - Wt * 2.2, COL.ink, 2.2);
    g.beginPath(); g.arc(c[0], c[1], 4.5, 0, 2 * Math.PI); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = COL.ink; g.lineWidth = 1.6; g.stroke();
    g.beginPath(); g.arc(c[0], c[1], 1.6, 0, 2 * Math.PI); g.fillStyle = COL.ink; g.fill();
    // feet with load bars
    pos.forEach(([x, y], i) => {
      const p = T(x, y), state = footState(i);
      g.beginPath(); g.arc(p[0], p[1], M.ROBOT.padR * MM * k, 0, 2 * Math.PI);
      g.fillStyle = state === 'swing' ? '#fff' : COL[state]; g.fill();
      g.strokeStyle = state === 'swing' ? '#3b4048' : 'rgba(0,0,0,0.3)'; g.lineWidth = state === 'swing' ? 1.5 : 1; g.setLineDash(state === 'swing' ? [3, 3] : []); g.stroke(); g.setLineDash([]);
      g.fillStyle = state === 'swing' ? COL.ink : '#fff'; g.font = '600 11px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(M.LEGS[i].id, p[0], p[1]); g.textBaseline = 'alphabetic';
      // bars
      const F = forceOf(M.LEGS[i].id);
      const left = M.LEGS[i].y > 0;
      const bx = left ? p[0] - 4.5 * k - 62 : p[0] + 4.5 * k + 8, by = p[1] - 13;
      const pull = F && F.n < 0 ? -F.n / Math.max(1e-9, F.Pn) : 0;
      const shear = F ? F.t / Math.max(1e-9, F.cap) : 0;
      bar(g, bx, by, 'pull', F ? (F.Pn > 1e-7 ? pull : (F.n < 0 ? 2 : 0)) : null, state);
      bar(g, bx, by + 14, 'shear', F ? shear : null, state);
    });
  }
  function bar(g, x, y, label, v, state) {
    const w = 54;
    g.fillStyle = '#74767b'; g.font = '10px system-ui, sans-serif'; g.textAlign = 'left'; g.fillText(label, x, y + 7);
    const bx = x + 26, bw = w - 26 + 8;
    g.fillStyle = '#ecebe6'; g.fillRect(bx, y, bw, 8);
    if (v == null) { g.fillStyle = '#c9c6bc'; g.fillText(state === 'swing' ? '' : '–', bx + 2, y + 7); return; }
    const f = Math.min(1.2, v) / 1.2;
    g.fillStyle = v >= 1 ? COL.det : v >= 0.7 ? COL.slip : COL.ok;
    g.fillRect(bx, y, bw * f, 8);
    g.fillStyle = '#4a4c50'; g.fillRect(bx + bw / 1.2, y - 1, 1.5, 10); // 100 % mark
  }
  function convexHull(pts) {
    const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    if (p.length < 3) return p;
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], up = [];
    for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (const q of p.slice().reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    return lo.slice(0, -1).concat(up.slice(0, -1));
  }

  /* ---------------- gait diagram ---------------- */
  const gc = $('gaitCv');
  function drawGait() {
    const [W, H] = fit(gc), g = gc.getContext('2d');
    g.clearRect(0, 0, W, H);
    if (!P) return;
    const L = 34, R = 10, top = 8, rowH = 26, x = (ph) => L + ph * (W - L - R);
    const rows = [0, 1, 2, 3];
    g.font = '600 11px system-ui, sans-serif'; g.textAlign = 'right'; g.textBaseline = 'middle';
    rows.forEach((i) => {
      const y = top + i * rowH;
      g.fillStyle = COL.ink; g.fillText(M.LEGS[i].id, L - 6, y + rowH / 2 - 2);
      g.fillStyle = '#f1f0ec'; g.fillRect(L, y + 3, W - L - R, rowH - 10);
      seg(g, P.psi[i], P.psi[i] + P.D, y + 3, rowH - 10, '#59606b', x);
      if (P.V > 0) {
        if (P.alwaysOn) seg(g, 0, 1, y + 9, rowH - 22, COL.adh, x);
        else seg(g, P.psi[i] + P.lag, P.psi[i] + P.D - P.lead, y + 9, rowH - 22, COL.adh, x);
      }
    });
    // feet down / attached across the cycle
    const yb = top + 4 * rowH + 6, n = 240;
    let minDown = 4, minAtt = 4;
    for (let k = 0; k < n; k++) {
      const ph = k / n;
      let down = 0, att = 0;
      for (let i = 0; i < 4; i++) {
        const p = ((ph - P.psi[i]) % 1 + 1) % 1;
        if (p < P.D) { down++; if (M.adhesionCommand(P, p)) att++; }
      }
      minDown = Math.min(minDown, down); minAtt = Math.min(minAtt, att);
      const need = Math.cos(P.beta) < 0.02;
      const v = need ? att : down;
      g.fillStyle = v >= 3 ? '#9cc3a2' : v === 2 ? '#e7c07a' : '#e09a92';
      g.fillRect(x(ph), yb, (W - L - R) / n + 0.5, 12);
    }
    g.fillStyle = '#4a4c50'; g.textAlign = 'right'; g.font = '10px system-ui, sans-serif';
    g.fillText(Math.cos(P.beta) < 0.02 ? 'held' : 'down', L - 6, yb + 6);
    g.textAlign = 'left';
    g.fillText('0', L, yb + 24); g.textAlign = 'right'; g.fillText('one cycle', W - R, yb + 24);
    // cursor
    if (st) {
      const ph = ((st.phase % 1) + 1) % 1;
      g.strokeStyle = COL.det; g.lineWidth = 1.5;
      g.beginPath(); g.moveTo(x(ph), top); g.lineTo(x(ph), yb + 12); g.stroke();
    }
    g.textBaseline = 'alphabetic';
    $('gaitInfo').textContent = 'fewest feet down ' + minDown + ' · fewest attached ' + (P.V > 0 ? minAtt : 0);
    $('gaitNote').innerHTML = '<span style="color:#59606b">■</span> stance &nbsp;<span style="color:' + COL.adh + '">■</span> pad on &nbsp;Bottom strip: ' +
      (Math.cos(P.beta) < 0.02 ? 'feet <b>attached</b> (what holds you on this surface)' : 'feet <b>down</b>') + '; green ≥ 3, amber 2, red ≤ 1.';
  }
  function seg(g, a, b, y, h, color, x) {
    g.fillStyle = color;
    let s = ((a % 1) + 1) % 1, len = b - a;
    if (len <= 0) return;
    if (len >= 1) { g.fillRect(x(0), y, x(1) - x(0), h); return; }
    const e = s + len;
    if (e <= 1) g.fillRect(x(s), y, x(e) - x(s), h);
    else { g.fillRect(x(s), y, x(1) - x(s), h); g.fillRect(x(0), y, x(e - 1) - x(0), h); }
  }

  /* ---------------- panels ---------------- */
  function renderTabs() {
    const nav = $('tabs'); nav.innerHTML = '';
    for (const m of ALL) {
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = '<span class="dot"></span>' + (m.id === 5 ? m.short : m.code + ' ' + m.short);
      b.title = m.title;
      b.dataset.done = store.missions[m.id].done ? '1' : '0';
      b.setAttribute('aria-current', m.id === store.current ? 'true' : 'false');
      b.addEventListener('click', () => { store.current = m.id; save(); resetSim(); renderStatic(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
      nav.appendChild(b);
    }
  }
  function renderBrief() {
    const m = mission();
    $('brief').innerHTML = '<span class="code">' + m.code + '</span><h2>' + m.title + '</h2><p>' + m.brief + '</p>';
  }
  const pct = (v) => (v >= 0 ? '' : '−') + Math.round(Math.abs(v) * 100) + ' %';
  function renderControls() {
    const m = mission(), c = cfg();
    const lockedBeta = m.id !== 5;
    $('inBeta').value = lockedBeta ? Math.round(m.beta / M.DEG) : c.beta; $('inBeta').disabled = lockedBeta;
    $('inBeta').closest('.ctl').classList.toggle('locked', lockedBeta);
    $('oBeta').textContent = $('inBeta').value + '°' + (lockedBeta ? ' (mission)' : '');
    $('inMu').value = c.mu; $('oMu').textContent = c.mu.toFixed(2);
    $('inV').value = c.V; $('oV').textContent = c.V + ' V';
    $('inAlways').checked = !!c.alwaysOn;
    $('inLead').value = c.lead; $('oLead').textContent = c.lead >= 0 ? pct(c.lead) + ' of cycle early' : pct(-c.lead) + ' late';
    $('inLag').value = c.lag; $('oLag').textContent = pct(c.lag) + ' of cycle';
    $('cLead').classList.toggle('off', !!c.alwaysOn); $('cLag').classList.toggle('off', !!c.alwaysOn);
    $('inD').value = c.D; $('oD').textContent = c.D.toFixed(2);
    $('inF').value = c.f; $('oF').textContent = c.f.toFixed(1) + ' Hz';
    const Pn = M.pullCap(c.V, 1) * MM, Fa = M.clampForce(c.V, 1) * MM;
    $('capLine').innerHTML = 'per pad: pull-off ' + Pn.toFixed(1) + ' mN · clamp ' + Fa.toFixed(1) + ' mN<br>weight ' + (M.ROBOT.W * MM).toFixed(1) + ' mN · leg lift ' + (M.ADH.Flift * MM).toFixed(1) + ' mN' +
      (c.V > M.ADH.Vbd ? '<br><b style="color:#b3261e">above breakdown (' + M.ADH.Vbd + ' V)</b>' : '');
    const gb = $('gaitBtns'); gb.innerHTML = '';
    for (const [key, gdef] of Object.entries(M.GAITS)) {
      const b = document.createElement('button'); b.type = 'button';
      b.textContent = gdef.name.replace(' (HAMR-E)', '');
      b.title = gdef.order;
      b.setAttribute('aria-pressed', c.gait === key ? 'true' : 'false');
      b.addEventListener('click', () => { c.gait = key; changed(); });
      gb.appendChild(b);
    }
    const cb = document.createElement('button'); cb.type = 'button';
    cb.textContent = picking ? (pick.length ? 'Order: ' + pick.map((i) => M.LEGS[i].id).join(' → ') + ' …' : 'Pick the first foot…') : 'Custom order';
    cb.setAttribute('aria-pressed', c.gait === 'custom' ? 'true' : 'false');
    cb.addEventListener('click', startCustom);
    gb.appendChild(cb);
    const order = c.gait === 'custom' ? orderText(c.psi) : M.GAITS[c.gait].order;
    $('orderLine').textContent = picking ? 'Click the feet in lift order (foot map or here): ' : 'Lift order: ' + order;
    if (picking) {
      for (let i = 0; i < 4; i++) {
        if (pick.includes(i)) continue;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'ghost small'; b.textContent = M.LEGS[i].id; b.style.marginLeft = '4px';
        b.addEventListener('click', () => pickLeg(i));
        $('orderLine').appendChild(b);
      }
    }
  }
  function orderText(psi) { return [0, 1, 2, 3].sort((a, b) => psi[a] - psi[b]).map((i) => M.LEGS[i].id).join(' → '); }
  let picking = false, pick = [];
  function startCustom() { picking = true; pick = []; renderControls(); }
  function pickLeg(i) {
    if (!picking || pick.includes(i)) return;
    pick.push(i);
    if (pick.length === 3) for (let j = 0; j < 4; j++) if (!pick.includes(j)) pick.push(j);
    if (pick.length === 4) {
      cfg().psi = M.psiFromOrder(pick.slice());
      cfg().gait = 'custom';
      picking = false; pick = [];
      changed();
      return;
    }
    renderControls();
  }
  function changed() { save(); resetSim(); $('changed').hidden = false; }

  function renderHints() {
    const m = mission(), s = ms();
    $('hintList').innerHTML = (m.hints || []).slice(0, s.hints).map((h) => '<li>' + h + '</li>').join('');
    $('hintCount').textContent = m.hints.length ? s.hints + ' of ' + m.hints.length : 'none in the free lab';
    $('btnHint').disabled = s.hints >= (m.hints || []).length;
  }
  function renderDebrief() {
    const m = mission(), s = ms();
    $('debrief').hidden = !s.done || m.id === 5;
    if ($('debrief').hidden) return;
    $('dbTitle').textContent = m.code + ' complete';
    $('dbLesson').textContent = m.lesson;
    if (document.activeElement !== $('dbNote')) $('dbNote').value = s.note || '';
    $('btnNext').textContent = m.id < 4 ? 'Next: ' + ALL[m.id].title : 'Free lab';
  }
  function renderQs() {
    $('qs').innerHTML = C.QUESTIONS.map((q) => '<div><label class="q" for="' + q.k + '">' + q.q + '</label><textarea id="' + q.k + '" rows="3"></textarea></div>').join('');
    for (const q of C.QUESTIONS) {
      const ta = $(q.k); ta.value = store.qa[q.k] || '';
      ta.addEventListener('input', () => { store.qa[q.k] = ta.value; save(); });
    }
  }
  const evText = (e) => {
    const f = (x) => (x * MM).toFixed(1) + ' mN';
    switch (e.type) {
      case 'detach': return e.cap < 5e-5 ? 'let go: its pad was off and the body pulled ' + f(e.pull) : 'pulled off: needed ' + f(e.pull) + ', pad held ' + f(e.cap);
      case 'slip': return 'slipped: shear ' + f(e.shear) + ' > μ(N + F_a) = ' + f(e.cap);
      case 'stuck': return 'cannot lift: pad holds ' + f(e.cap) + ' > leg ' + f(M.ADH.Flift);
      case 'released': return 'freed after its pad discharged';
      case 'short': return 'landed short: too little swing time left';
      default: return e.type;
    }
  };
  const evKind = { detach: 'detach', slip: 'slip', stuck: 'stuck', released: 'released', short: 'short step' };
  function renderEvents() {
    const ul = $('eventList');
    if (!st || !st.events.length) { ul.innerHTML = '<li class="muted">' + (st && st.t > 0 ? 'No contact events: every foot held and released cleanly.' : 'Run the robot to see contact events here.') + '</li>'; return; }
    // group repeated events
    const groups = [];
    for (const e of st.events) {
      if (e.type === 'detach' && e.cap < 5e-5 && e.pull < 2e-4) continue; // a switched-off foot unloading at lift-off
      const g = groups.find((x) => x.type === e.type && x.leg === e.leg);
      if (g) { g.n++; g.last = e; } else groups.push({ type: e.type, leg: e.leg, n: 1, first: e, last: e });
    }
    groups.sort((a, b) => b.last.t - a.last.t);
    ul.innerHTML = groups.slice(0, 12).map((g) => '<li><span class="t">' + g.first.t.toFixed(2) + ' s</span><span class="k ' + g.type + '">' + g.leg + ' ' + evKind[g.type] + '</span><span>' + evText(g.last) + (g.n > 1 ? ' <span class="muted">(×' + g.n + ')</span>' : '') + '</span></li>').join('') ||
      '<li class="muted">No contact events: every foot held and released cleanly.</li>';
  }
  function renderStatus() {
    const chip = $('statusChip');
    let cls = 'chip', txt = 'Ready';
    if (st.failed) { cls += ' bad'; txt = st.failed.mode === 'slide' ? 'Slid' : 'Fell'; }
    else if (st.done) { cls += ' ok'; txt = 'Goal reached'; }
    else if (outcomeShown) { cls += ' warn'; txt = 'Stuck'; }
    else if (running) { cls += ' run'; txt = st.rocking ? 'Climbing · rocking' : 'Climbing'; }
    else if (st.t > 0) txt = 'Paused';
    chip.className = cls; chip.textContent = txt;
    const goal = mission().goal * MM, x = Math.max(0, st.x * MM);
    $('progBar').style.width = Math.min(100, (x / goal) * 100) + '%';
    $('progTxt').textContent = x.toFixed(1) + ' / ' + goal.toFixed(0) + ' mm';
    $('clock').textContent = 't = ' + st.t.toFixed(2) + ' s · attempt ' + Math.max(1, ms().attempts);
  }
  function renderRunBtn() {
    $('btnRun').textContent = running ? '❚❚ Pause' : (st && (st.failed || st.done || outcomeShown)) ? '▶ Run again' : st && st.t > 0 ? '▶ Resume' : '▶ Run';
  }
  function renderLegend() {
    const items = [['adh', 'attached (pad on)'], ['touch', 'touching, pad off'], ['swing', 'swinging'], ['slip', 'slipping'], ['det', 'pulled off'], ['stuck', 'cannot lift']];
    $('legend').innerHTML = items.map(([k, t]) => '<span><i style="background:' + (k === 'swing' ? '#fff' : COL[k]) + ';border-color:' + (k === 'swing' ? '#3b4048' : 'transparent') + '"></i>' + t + '</span>').join('');
  }

  let lastPanel = 0;
  function renderLive() {
    drawScene(); drawFeet(); drawGait(); renderStatus();
    const now = performance.now();
    if (now - lastPanel > 250) { lastPanel = now; renderEvents(); }
  }
  function renderAll() { renderControls(); renderLive(); renderEvents(); renderRunBtn(); renderDebrief(); }
  function renderStatic() { renderTabs(); renderBrief(); renderHints(); $('theory').innerHTML = C.theoryFor(mission().id); renderAll(); }

  /* ---------------- wiring ---------------- */
  const bind = (id, key, conv) => $(id).addEventListener('input', (e) => { cfg()[key] = conv(e.target.value); changed(); });
  bind('inBeta', 'beta', (v) => +v);
  bind('inMu', 'mu', (v) => +v);
  bind('inV', 'V', (v) => +v);
  bind('inLead', 'lead', (v) => +v);
  bind('inLag', 'lag', (v) => +v);
  bind('inD', 'D', (v) => +v);
  bind('inF', 'f', (v) => +v);
  $('inAlways').addEventListener('change', (e) => { cfg().alwaysOn = e.target.checked; changed(); });
  $('btnRun').addEventListener('click', () => (running ? pause() : run()));
  $('btnReset').addEventListener('click', () => { resetSim(); });
  $('ovRetry').addEventListener('click', () => { resetSim(); });
  $('ovClose').addEventListener('click', () => { $('overlay').hidden = true; });
  document.querySelectorAll('#speedSeg button').forEach((b) => b.addEventListener('click', () => {
    speed = +b.dataset.v;
    document.querySelectorAll('#speedSeg button').forEach((x) => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
  }));
  $('showForces').addEventListener('change', () => drawScene());
  $('btnHint').addEventListener('click', () => { const s = ms(); if (s.hints < (mission().hints || []).length) { s.hints++; save(); renderHints(); } });
  $('dbNote').addEventListener('input', (e) => { ms().note = e.target.value; save(); });
  $('btnNext').addEventListener('click', () => { store.current = Math.min(5, store.current + 1); save(); resetSim(); renderStatic(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  fm.addEventListener('click', (e) => {
    if (!picking) return;
    const r = fm.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const W = fm.clientWidth, H = fm.clientHeight, k = Math.min(W / 74, H / 64), cx = W / 2, cy = H / 2 + 2;
    let best = -1, bd = 1e9;
    for (let i = 0; i < 4; i++) {
      if (pick.includes(i)) continue;
      const px = cx - M.LEGS[i].y * MM * k, py = cy - M.LEGS[i].x * MM * k, d = Math.hypot(px - x, py - y);
      if (d < bd) { bd = d; best = i; }
    }
    if (best >= 0 && bd < 40) pickLeg(best);
  });
  function notesText() {
    const L = ['# Climb Against Gravity: notes for the paper discussion', '', 'Paper: de Rivaz et al., Inverted and vertical climbing of a quadrupedal microrobot using electroadhesion, Science Robotics 3, eaau3038 (2018).', ''];
    for (const m of MI.MISSIONS) {
      const s = store.missions[m.id], c = s.cfg;
      L.push('## ' + m.code + ' ' + m.title + (s.done ? ' (complete)' : ''), '',
        'Set-up: ' + (c.gait === 'custom' ? 'custom ' + orderText(c.psi) : M.GAITS[c.gait].name) + ', D = ' + c.D.toFixed(2) + ', f = ' + c.f.toFixed(1) + ' Hz, V = ' + c.V + ' V, μ = ' + c.mu.toFixed(2) +
        (c.alwaysOn ? ', pads always on' : ', pads off ' + Math.round(c.lead * 100) + ' % before lift-off and on ' + Math.round(c.lag * 100) + ' % after touchdown') + '  ', '', s.note ? s.note : '_no note_', '');
    }
    L.push('## Discussion', '');
    for (const q of C.QUESTIONS) L.push('**' + q.q + '**', '', store.qa[q.k] || '_not answered yet_', '');
    L.push('---', 'Climb Against Gravity is an independent educational demonstrator (educational model, not a validated HAMR-E simulation).');
    return L.join('\n');
  }
  $('btnCopy').addEventListener('click', () => {
    const t = notesText();
    const ok = () => toast('Notes copied as Markdown.');
    const fallback = () => { const ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); let r = false; try { r = document.execCommand('copy'); } catch (e) { r = false; } ta.remove(); r ? ok() : toast('Copying is blocked here; select the text in the boxes instead.'); };
    try { navigator.clipboard.writeText(t).then(ok, fallback); } catch (e) { fallback(); }
  });
  function openAbout() { $('aboutBody').innerHTML = C.ABOUT; $('dlgAbout').showModal(); }
  $('btnAbout').addEventListener('click', openAbout); $('btnAbout2').addEventListener('click', openAbout);
  let tt = null;
  function toast(msg) {
    let el = document.querySelector('.toast');
    if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = msg; el.hidden = false; clearTimeout(tt); tt = setTimeout(() => { el.hidden = true; }, 3500);
  }
  window.addEventListener('resize', () => renderLive());

  renderLegend(); renderQs();
  resetSim(); renderStatic();
  requestAnimationFrame(tick);
  window.CAGApp = { get state() { return st; }, get params() { return P; } }; // read-only hook for automated tests
})();
