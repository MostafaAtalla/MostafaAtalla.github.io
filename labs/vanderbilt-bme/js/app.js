/* Climbing with switchable adhesion — interactive virtual lab (Vanderbilt ME 4273/5273).
   Three levels, one control each; Explore mode exposes surface angle, voltage, gait and switching. */
(function () {
  'use strict';
  const M = window.CAGModel;
  const $ = (s) => document.querySelector(s);
  const MM = 1000, DT = 1e-3, PLAY = 3, GOAL = 0.045;
  const COL = { adh: '#2f6fb3', touch: '#8a8f96', slip: '#d07a12', det: '#b3261e', stuck: '#7b4f9e', ok: '#2e6b3a', ink: '#1c1d1f' };
  const Pn = (V) => M.ADH.Pn0 * Math.pow(V / M.ADH.V0, 2);      // pull-off per pad (N)
  const mN = (x) => (x * MM).toFixed(1);

  const LEVELS = [
    { title: 'Pads that cannot let go', step: '1 · Floor', cfg: { beta: 0, V: 150, gait: 'crawl', alwaysOn: true } },
    { title: 'Climb the wall', step: '2 · Wall', cfg: { beta: 90, V: 300, gait: 'trot', alwaysOn: false } },
    { title: 'Cross the ceiling', step: '3 · Ceiling', cfg: { beta: 180, V: 120, gait: 'crawl', alwaysOn: false } }
  ];
  const S = { mode: 'lab', level: 0, done: [false, false, false], seen: {}, cfg: null, ex: { beta: 90, V: 250, gait: 'crawl', alwaysOn: false }, outcome: null };
  let st = null, P = null, running = false, lastWall = 0, failWall = 0, mark = { t: 0, x: 0 };

  function params(c) {
    return { beta: c.beta * M.DEG, mu: 0.25, V: c.V, f: 1.5, D: 0.8, psi: M.GAITS[c.gait].psi, lead: 0.02, lag: 0.02, alwaysOn: c.alwaysOn, goal: GOAL };
  }
  function restart() {
    P = params(S.cfg); st = M.initState(P); mark = { t: 0, x: 0 }; S.outcome = null;
    if (st.failed) { failWall = performance.now(); finish('fail'); return; }
    running = true; lastWall = performance.now();
    renderTask();
  }
  function loop(now) {
    if (running && st) {
      const el = Math.min(0.06, (now - lastWall) / 1000); lastWall = now;
      let n = Math.round(el * PLAY / DT);
      while (n-- > 0 && !st.failed && !st.done) M.step(st, P, DT);
      if (st.x - mark.x > 2e-4) mark = { t: st.t, x: st.x };
      if (st.failed) { failWall = now; finish('fail'); }
      else if (st.done) finish('done');
      else if (st.t - mark.t > 2) finish('stuck');
    }
    draw(now);
    requestAnimationFrame(loop);
  }
  function finish(kind) {
    running = false; S.outcome = kind;
    if (S.mode === 'lab') {
      const L = S.level; S.seen[L + ':' + kind] = true;
      if (L === 0 && kind === 'stuck') S.done[0] = true;
      if (L === 1 && kind === 'done' && S.cfg.gait === 'crawl') S.done[1] = true;
      if (L === 2 && kind === 'done') S.done[2] = true;
      renderSteps();
    }
    renderTask();
  }

  /* ---------------- drawing ---------------- */
  const cv = $('#view');
  function fit() {
    const dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const g = cv.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); return [g, w, h];
  }
  const forceOf = (leg) => (st && st.statics && st.statics.forces ? st.statics.forces.find((f) => f.leg === leg && !f.skid) : null);
  function footState(i) {
    const f = st.feet[i];
    if (!f.stance) return 'swing';
    if (f.detached) return 'det';
    if (f.stuck) return 'stuck';
    const F = forceOf(M.LEGS[i].id);
    if (F && F.state === 'slip') return 'slip';
    return f.a > 0.5 && P.V > 0 ? 'adh' : 'touch';
  }
  function arrow(g, x0, y0, x1, y1, color, w) {
    const L = Math.hypot(x1 - x0, y1 - y0); if (L < 2) return;
    g.strokeStyle = color; g.fillStyle = color; g.lineWidth = w || 2.2;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    const a = Math.atan2(y1 - y0, x1 - x0), hL = Math.min(9, L * 0.45);
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - hL * Math.cos(a - 0.4), y1 - hL * Math.sin(a - 0.4)); g.lineTo(x1 - hL * Math.cos(a + 0.4), y1 - hL * Math.sin(a + 0.4)); g.closePath(); g.fill();
  }
  function draw(now) {
    const [g, W, H] = fit();
    g.clearRect(0, 0, W, H);
    if (!st) return;
    const split = Math.round(W * 0.6);
    g.save(); g.beginPath(); g.rect(0, 0, split, H); g.clip(); drawSide(g, split, H, now); g.restore();
    g.strokeStyle = '#E3E6EA'; g.lineWidth = 1; g.beginPath(); g.moveTo(split + 0.5, 12); g.lineTo(split + 0.5, H - 12); g.stroke();
    g.save(); g.translate(split, 0); g.beginPath(); g.rect(0, 0, W - split, H); g.clip(); drawFeet(g, W - split, H); g.restore();
    // progress
    const prog = Math.max(0, Math.min(1, st.x / GOAL));
    const bw = Math.min(150, split * 0.4), by = H - 18;
    g.fillStyle = '#E6E9EE'; g.fillRect(14, by, bw, 6); g.fillStyle = prog >= 1 ? COL.ok : '#1C1C1C'; g.fillRect(14, by, bw * prog, 6);
    g.fillStyle = '#4C5866'; g.font = '12px Roboto, system-ui, sans-serif'; g.textAlign = 'left';
    g.fillText(`${(st.x * MM).toFixed(1)} / ${GOAL * MM} mm`, 20 + bw, by + 7);
  }
  function drawSide(g, W, H, now) {
    const beta = P.beta, cb = Math.cos(beta), sb = Math.sin(beta);
    const k = Math.max(4, Math.min(9, W / 70));
    const cx = W * 0.5, cy = H * 0.55;
    const x0 = st.x * MM, h = M.ROBOT.h * MM;
    let fx = 0, fy = 0, rot = 0;
    if (st.failed && st.failed.mode !== 'breakdown') {
      const tf = Math.min(1.6, ((now || performance.now()) - failWall) / 1000);
      if (st.failed.mode === 'slide') { const d = 120 * tf * tf; fx = -d * cb; fy = d * sb; }
      else { fy = 260 * tf * tf; rot = 0.6 * tf; }
    }
    const Sx = (x, z) => [cx + ((x - x0) * cb - (z - h) * sb) * k, cy + (-(x - x0) * sb - (z - h) * cb) * k];
    const R = (x, z) => { const p = Sx(x0 + x, z); if (!rot && !fx && !fy) return p; const dx = p[0] - cx, dy = p[1] - cy, c = Math.cos(rot), s = Math.sin(rot); return [cx + dx * c - dy * s + fx, cy + dx * s + dy * c + fy]; };
    const span = 400;
    const poly = [Sx(x0 - span, 0), Sx(x0 + span, 0), Sx(x0 + span, -6), Sx(x0 - span, -6)];
    g.beginPath(); poly.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath();
    const grad = g.createLinearGradient(...Sx(x0, 0), ...Sx(x0, -6)); grad.addColorStop(0, '#c9ccd1'); grad.addColorStop(1, '#a3a8ae');
    g.fillStyle = grad; g.fill();
    g.strokeStyle = '#6d737a'; g.lineWidth = 2; g.beginPath(); g.moveTo(...Sx(x0 - span, 0)); g.lineTo(...Sx(x0 + span, 0)); g.stroke();
    for (const [xm, lab, col] of [[0, 'start', '#6d737a'], [GOAL * MM, 'goal', COL.ok]]) {
      const a = Sx(xm, 0), b = Sx(xm, 14);
      g.strokeStyle = col; g.lineWidth = 2; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); g.setLineDash([]);
      g.fillStyle = col; g.font = '500 12px Roboto, system-ui, sans-serif'; g.textAlign = 'center'; const c = Sx(xm, 17); g.fillText(lab, c[0], c[1]);
    }
    g.fillStyle = '#6d737a'; g.font = '13px Roboto, system-ui, sans-serif'; g.textAlign = 'center';
    const surf = Math.round(beta / M.DEG), lbl = Sx(x0 + 26, -12);
    g.fillText(surf === 0 ? 'floor' : surf === 90 ? 'wall' : surf === 180 ? 'ceiling' : surf + '° slope', lbl[0], lbl[1]);
    const pose = [0, 1, 2, 3].map((i) => M.footPose(st, P, i));
    const drawLeg = (i, alpha) => {
      const L = M.LEGS[i], hx = L.x * MM, fxm = (L.x + pose[i].rel) * MM, fz = pose[i].z * MM, kx = (hx + fxm) / 2 + (L.x > 0 ? 2.5 : -2.5);
      g.globalAlpha = alpha; g.strokeStyle = '#3b4048'; g.lineWidth = Math.max(2, k * 0.55); g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(...R(hx, 4)); g.lineTo(...R(kx, 9)); g.lineTo(...R(fxm, fz + 1.2)); g.stroke();
      const s = footState(i), pa = R(fxm - 4.5, fz), pb = R(fxm + 4.5, fz), pc = R(fxm + 4.5, fz + 1), pd = R(fxm - 4.5, fz + 1);
      g.beginPath(); g.moveTo(...pa); g.lineTo(...pb); g.lineTo(...pc); g.lineTo(...pd); g.closePath();
      g.fillStyle = s === 'swing' ? '#fff' : COL[s]; g.fill(); g.strokeStyle = s === 'swing' ? '#3b4048' : 'rgba(0,0,0,.35)'; g.lineWidth = 1.2; g.stroke();
      g.globalAlpha = 1; g.lineCap = 'butt';
    };
    drawLeg(1, 0.35); drawLeg(3, 0.35);
    const bl = M.ROBOT.bodyL * MM / 2, body = [R(-bl, 3.2), R(bl, 3.2), R(bl, 7.4), R(-bl, 7.4)];
    g.beginPath(); body.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fillStyle = '#2b3442'; g.fill();
    const hd = [R(bl - 3, 4.2), R(bl, 4.2), R(bl, 6.4), R(bl - 3, 6.4)]; g.beginPath(); hd.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fillStyle = '#CFAE70'; g.fill();
    drawLeg(0, 1); drawLeg(2, 1);
    if (!st.failed) {
      const c = R(0, h), Wl = M.ROBOT.W * MM * 4;
      arrow(g, c[0], c[1], c[0], c[1] + Wl, COL.ink, 2.4);
      g.fillStyle = COL.ink; g.font = '500 12px Roboto, system-ui, sans-serif'; g.textAlign = 'left'; g.fillText('mg', c[0] + 6, c[1] + Wl - 2);
      g.beginPath(); g.arc(c[0], c[1], 3.5, 0, 2 * Math.PI); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = COL.ink; g.lineWidth = 1.5; g.stroke();
    }
  }
  function hull(pts) {
    const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p;
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), lo = [], up = [];
    for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (const q of p.slice().reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
    return lo.slice(0, -1).concat(up.slice(0, -1));
  }
  function drawFeet(g, W, H) {
    const k = Math.min(W / 62, H / 66), cx = W / 2, cy = H / 2 + 8;
    const T = (x, y) => [cx - y * k, cy - x * k];
    g.fillStyle = '#6B7580'; g.font = '12px Roboto, system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText('feet, seen from the surface', cx, 22);
    const bl = M.ROBOT.bodyL * MM / 2, bw = M.ROBOT.bodyW * MM / 2, b0 = T(bl, bw), b1 = T(-bl, -bw);
    g.strokeStyle = '#d4d1c8'; g.lineWidth = 1.5; g.setLineDash([4, 3]); g.strokeRect(b0[0], b0[1], b1[0] - b0[0], b1[1] - b0[1]); g.setLineDash([]);
    g.fillStyle = '#9A7B3C'; g.font = '11px Roboto, system-ui, sans-serif'; g.fillText(P.beta > 0.1 ? 'up / front' : 'front', cx, b0[1] - 5);
    const pos = [0, 1, 2, 3].map((i) => [(M.LEGS[i].x + M.footPose(st, P, i).rel) * MM, M.LEGS[i].y * MM]);
    const att = pos.filter((_, i) => st.feet[i].stance && !st.feet[i].detached && st.feet[i].a > 0.5 && P.V > 0);
    const sup = pos.filter((_, i) => st.feet[i].stance && !st.feet[i].detached);
    const poly = (P.alwaysOn || P.V <= 0 || P.beta < 0.1) ? sup : att;
    if (poly.length >= 2) {
      const hp = hull(poly.map(([x, y]) => T(x, y)));
      g.beginPath(); hp.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath();
      g.fillStyle = 'rgba(47,111,179,.12)'; g.fill(); g.strokeStyle = 'rgba(47,111,179,.6)'; g.lineWidth = 1.6; g.stroke();
    }
    const c = T(0, 0);
    g.beginPath(); g.arc(c[0], c[1], 4.5, 0, 2 * Math.PI); g.fillStyle = '#fff'; g.fill(); g.strokeStyle = COL.ink; g.lineWidth = 1.6; g.stroke();
    g.beginPath(); g.arc(c[0], c[1], 1.6, 0, 2 * Math.PI); g.fillStyle = COL.ink; g.fill();
    pos.forEach(([x, y], i) => {
      const p = T(x, y), s = footState(i);
      g.beginPath(); g.arc(p[0], p[1], M.ROBOT.padR * MM * k, 0, 2 * Math.PI);
      g.fillStyle = s === 'swing' ? '#fff' : COL[s]; g.fill();
      g.strokeStyle = s === 'swing' ? '#3b4048' : 'rgba(0,0,0,.3)'; g.lineWidth = s === 'swing' ? 1.5 : 1; g.setLineDash(s === 'swing' ? [3, 3] : []); g.stroke(); g.setLineDash([]);
      g.fillStyle = s === 'swing' ? COL.ink : '#fff'; g.font = '500 11px Roboto, system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(M.LEGS[i].id, p[0], p[1]); g.textBaseline = 'alphabetic';
    });
    const nA = st.feet.filter((f) => f.stance && !f.detached && f.a > 0.5 && P.V > 0).length;
    g.fillStyle = '#4C5866'; g.font = '13px Roboto, system-ui, sans-serif'; g.textAlign = 'center';
    g.fillText(`pads attached: ${nA}`, cx, H - 16);
  }

  /* ---------------- levels and controls ---------------- */
  function setTask(html, fb, bad, next) {
    $('#task').innerHTML = `<span class="pill">${S.mode === 'lab' ? 'Level ' + (S.level + 1) + ' of 3' : 'Explore'}</span><div><p>${html}</p>${fb ? `<div class="fb${bad ? ' bad' : ''}">${fb}</div>` : ''}${next ? `<button class="next" id="next" type="button">${next}</button>` : ''}</div>`;
    const nb = $('#next'); if (nb) nb.onclick = () => goLevel(S.level + 1);
  }
  function renderSteps() {
    $('#steps').innerHTML = LEVELS.map((L, i) => `<button type="button" data-l="${i}" class="${S.done[i] ? 'done' : ''} ${i === S.level ? 'on' : ''}">${L.step}</button>`).join('');
    $('#steps').querySelectorAll('button').forEach((b) => (b.onclick = () => goLevel(+b.dataset.l)));
    $('#steps').hidden = S.mode !== 'lab';
  }
  function slider(id, label, min, max, step, val, unit) {
    return `<label>${label} <input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}"><output id="${id}o">${val} ${unit}</output></label>`;
  }
  function renderCtl() {
    const c = $('#ctl');
    if (S.mode === 'explore') {
      const e = S.ex;
      c.innerHTML = slider('xB', 'surface angle β', 0, 180, 5, e.beta, '°') + slider('xV', 'voltage', 0, 600, 10, e.V, 'V') +
        `<span class="seg" id="xG"><button type="button" data-g="crawl" aria-pressed="${e.gait === 'crawl'}">Crawl</button><button type="button" data-g="trot" aria-pressed="${e.gait === 'trot'}">Trot</button></span>
        <label><input type="checkbox" id="xA" ${e.alwaysOn ? 'checked' : ''}> pads always on</label><button type="button" id="rp">Replay</button>`;
      const upd = () => { e.beta = +$('#xB').value; e.V = +$('#xV').value; e.alwaysOn = $('#xA').checked; $('#xBo').textContent = e.beta + ' °'; $('#xVo').textContent = e.V + ' V'; S.cfg = Object.assign({}, e); restart(); };
      $('#xB').oninput = upd; $('#xV').oninput = upd; $('#xA').onchange = upd;
      c.querySelectorAll('#xG button').forEach((b) => (b.onclick = () => { e.gait = b.dataset.g; c.querySelectorAll('#xG button').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); upd(); }));
      $('#rp').onclick = restart;
      return;
    }
    const L = S.level;
    if (L === 0 || L === 2) {
      c.innerHTML = slider('V', 'pad voltage', 0, L === 0 ? 600 : 400, 10, S.cfg.V, 'V') + '<button type="button" id="rp">Replay</button>';
      $('#V').oninput = () => { S.cfg.V = +$('#V').value; $('#Vo').textContent = S.cfg.V + ' V'; restart(); };
    } else {
      c.innerHTML = `<span class="hint">gait</span><button type="button" data-g="trot" aria-pressed="${S.cfg.gait === 'trot'}">Trot: two feet at a time</button><button type="button" data-g="crawl" aria-pressed="${S.cfg.gait === 'crawl'}">Crawl: one foot at a time</button><button type="button" id="rp">Replay</button>`;
      c.querySelectorAll('button[data-g]').forEach((b) => (b.onclick = () => { S.cfg.gait = b.dataset.g; c.querySelectorAll('button[data-g]').forEach((x) => x.setAttribute('aria-pressed', String(x === b))); restart(); }));
    }
    $('#rp').onclick = restart;
  }
  function renderTask() {
    if (S.mode === 'explore') { setTask('Change the surface angle, voltage, gait or switching and watch where the robot fails. Each pad holds ' + mN(Pn(S.cfg.V)) + ' mN in pull-off at ' + S.cfg.V + ' V; a leg can lift ' + mN(M.ADH.Flift) + ' mN.'); return; }
    const L = S.level, o = S.outcome, V = S.cfg.V;
    if (L === 0) {
      const intro = 'The pads stay on all the time. Raise the voltage and watch whether the robot can still lift its feet.';
      if (o === 'stuck') setTask(intro, `Stuck at ${V} V: each pad now holds ${mN(Pn(V))} mN, more than the ${mN(M.ADH.Flift)} mN a leg can lift. Above about 354 V a pad that stays on cannot be peeled, so HAMR-E switches each pad off just before its foot lifts.`, false, 'Next: climb the wall');
      else if (o === 'done') setTask(intro, `It walks: at ${V} V each pad holds ${mN(Pn(V))} mN, less than the ${mN(M.ADH.Flift)} mN a leg can lift.`);
      else setTask(intro);
      return;
    }
    if (L === 1) {
      const intro = 'The wall is vertical and the pads switch off before each foot lifts (300 V). Choose the gait.';
      if (o === 'fail') setTask(intro, 'It fell: the trot lifts two feet at once, leaving two attached pads on one line. Nothing presses the robot onto a wall, so two contacts cannot resist the moment of its weight about that line.', true);
      else if (o === 'done' && S.cfg.gait === 'crawl') setTask(intro, 'The crawl lifts one foot at a time, so three pads stay attached and form a triangle that carries the weight and its moment.', false, 'Next: cross the ceiling');
      else setTask(intro);
      return;
    }
    const intro = 'Upside down, the weight pulls every foot off the surface. Set the lowest pad voltage that carries the robot across.';
    const need = 7.3e-3;
    if (o === 'fail') setTask(intro, `It fell: the most heavily loaded pad must hold ${mN(need)} mN, but at ${V} V a pad holds only ${mN(Pn(V))} mN.`, true);
    else if (o === 'done') setTask(intro, `At ${V} V each pad holds ${mN(Pn(V))} mN, more than the ${mN(need)} mN the most loaded foot needs. On the ceiling adhesion, not friction, carries the weight, and pull-off grows with V².`);
    else setTask(intro);
  }
  function goLevel(i) {
    if (S.mode !== 'lab') setMode('lab', true);
    S.level = Math.min(2, i); S.cfg = Object.assign({}, LEVELS[S.level].cfg);
    $('#lvlK').textContent = `Level ${S.level + 1} of 3`; $('#lab').textContent = LEVELS[S.level].title;
    renderSteps(); renderCtl(); restart();
  }
  function setMode(m, quiet) {
    S.mode = m;
    document.querySelectorAll('.modes .seg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === m)));
    if (quiet) return;
    if (m === 'lab') { goLevel(S.level); return; }
    S.cfg = Object.assign({}, S.ex);
    $('#lvlK').textContent = 'Explore the model'; $('#lab').textContent = 'Explore: surface, voltage, gait';
    renderSteps(); renderCtl(); restart();
  }
  document.querySelectorAll('.modes .seg button').forEach((b) => (b.onclick = () => setMode(b.dataset.m)));
  window.ClimbLab = { S, goLevel, setMode, state: () => st };
  goLevel(0);
  requestAnimationFrame(loop);
})();
