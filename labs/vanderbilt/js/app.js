/* Motor spin-down — interactive virtual lab (Vanderbilt ME 3234, Lab 1).
   Three levels, one control each; Explore mode exposes the model. */
(function () {
  'use strict';
  const P = window.FDPhysics, MS = window.FDMeasure;
  const $ = (s) => document.querySelector(s);
  const NS = 'http://www.w3.org/2000/svg';
  const J = 2.16e-4;                       // kg m^2 (datasheet value, illustrative)
  const W0 = 230 * P.RPM;                  // release speed, rad/s
  const MOTOR_A = { J, b: J / 1.6, Tc: 0 };          // level 1–2: viscous only (τ = 1.6 s)
  const MOTOR_B = { J, b: 8.4e-5, Tc: 8.2e-4 };      // level 3: brushes add a constant torque
  const SENS_A = { tMax: 8 }, SENS_B = { tMax: 8 };
  const PLAY = 2;                          // playback speed (× real time)
  const C = { data: '#2F6FB3', model: '#B8892F', exp: '#9AA3AD', ok: '#2F7D63', bad: '#C0532F', ink: '#1D2733', grid: '#E6E9EE', axis: '#9AA3AD' };

  const S = {
    mode: 'lab', level: 0, done: [false, false, false],
    tau: 0.8,                              // level 2 slider
    line: null,                            // level 3: [[w1, a1], [w2, a2]] handles
    ex: { b: 1.0e-4, Tc: 5e-4, rpm: 230 },
    run: null                              // current recording + playback
  };

  /* ---------- recording and playback ---------- */
  function makeRun(p, w0, sens, seed) {
    const sol = P.coast(p, w0);
    const rec = MS.record(sol, sens, seed);
    const i0 = rec.t.findIndex((x) => x >= 0);
    const t = rec.t.slice(i0), w = rec.w.slice(i0);
    let iStop = rec.theta.length - 1;
    while (iStop > 0 && rec.theta[iStop] === rec.theta[iStop - 1]) iStop--;
    const tStop = Number.isFinite(sol.tStop) ? sol.tStop : null;
    return { p, w0, sol, rec, t, w, tStop, tEnd: t[t.length - 1], pts: MS.accelSpeedPoints(rec), shown: 0, phase: 'idle', t0: 0 };
  }
  function release(run) {
    run.phase = 'spin'; run.t0 = performance.now(); run.shown = 0;
    requestAnimationFrame(tick);
  }
  function tick(now) {
    const r = S.run; if (!r) return;
    const el = (now - r.t0) / 1000;
    if (r.phase === 'spin') { if (el > 0.9) { r.phase = 'coast'; r.t0 = now; } }
    else if (r.phase === 'coast') {
      const tt = el * PLAY;
      r.shown = tt;
      if (tt >= r.tEnd) { r.shown = r.tEnd; r.phase = 'done'; onRunDone(); }
    }
    draw();
    if (r.phase === 'spin' || r.phase === 'coast') requestAnimationFrame(tick);
  }
  function wheelAngle(r) {
    if (!r || r.phase === 'idle') return 0;
    if (r.phase === 'spin') { const el = (performance.now() - r.t0) / 1000; return 0.5 * r.w0 * el * el / 0.9; }
    return 0.5 * r.w0 * 0.9 + r.sol.state(Math.min(r.shown, r.tEnd)).theta;
  }
  function wheelSpeed(r) {
    if (!r || r.phase === 'idle') return 0;
    if (r.phase === 'spin') return r.w0 * Math.min(1, (performance.now() - r.t0) / 900);
    return r.sol.state(Math.min(r.shown, r.tEnd)).w;
  }

  /* ---------- fits used for feedback ---------- */
  function bestTau(run) {
    let best = 1, bv = Infinity;
    for (let tau = 0.2; tau < 6; tau += 0.005) {
      let s = 0; for (let i = 0; i < run.t.length; i += 2) { const d = run.w[i] - run.w0 * Math.exp(-run.t[i] / tau); s += d * d; }
      if (s < bv) { bv = s; best = tau; }
    }
    return best;
  }
  function lsLine(pts) { // α = m ω + c
    let n = 0, sx = 0, sy = 0, sxx = 0, sxy = 0;
    for (const [x, y] of pts) { n++; sx += x; sy += y; sxx += x * x; sxy += x * y; }
    const m = (n * sxy - sx * sy) / (n * sxx - sx * sx); return { m, c: (sy - m * sx) / n };
  }

  /* ---------- SVG helpers ---------- */
  const view = $('#view');
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); (parent || view).appendChild(e); return e; };
  const txt = (x, y, s, attrs, parent) => { const e = el('text', Object.assign({ x, y, 'font-size': 13, fill: C.ink }, attrs || {}), parent); e.textContent = s; return e; };
  function ticks(a, b, n) { const span = b - a, step0 = span / n, mag = Math.pow(10, Math.floor(Math.log10(step0))); const st = [1, 2, 5, 10].map((k) => k * mag).find((k) => span / k <= n) || 10 * mag; const out = []; for (let v = Math.ceil(a / st - 1e-9) * st; v <= b + 1e-9; v += st) out.push(+v.toFixed(10)); return out; }
  function axes(box, xr, yr, xl, yl) {
    const X = (x) => box.x + (x - xr[0]) / (xr[1] - xr[0]) * box.w, Y = (y) => box.y + box.h - (y - yr[0]) / (yr[1] - yr[0]) * box.h;
    for (const v of ticks(xr[0], xr[1], 6)) { el('line', { x1: X(v), x2: X(v), y1: box.y, y2: box.y + box.h, stroke: C.grid }); txt(X(v), box.y + box.h + 17, String(v), { 'text-anchor': 'middle', fill: '#6B7580', 'font-size': 12 }); }
    for (const v of ticks(yr[0], yr[1], 5)) { el('line', { x1: box.x, x2: box.x + box.w, y1: Y(v), y2: Y(v), stroke: C.grid }); txt(box.x - 7, Y(v) + 4, String(v), { 'text-anchor': 'end', fill: '#6B7580', 'font-size': 12 }); }
    el('rect', { x: box.x, y: box.y, width: box.w, height: box.h, fill: 'none', stroke: C.axis });
    txt(box.x + box.w / 2, box.y + box.h + 36, xl, { 'text-anchor': 'middle', fill: '#4C5866' });
    const yt = txt(0, 0, yl, { 'text-anchor': 'middle', fill: '#4C5866', transform: `translate(${box.x - 44},${box.y + box.h / 2}) rotate(-90)` });
    return { X, Y, clip: clipFor(box) };
  }
  let clipN = 0;
  function clipFor(box) { const id = 'cp' + (clipN++); const cp = el('clipPath', { id }); el('rect', { x: box.x, y: box.y, width: box.w, height: box.h }, cp); return `url(#${id})`; }
  function path(pts, ax, attrs) { if (pts.length < 2) return; let d = ''; pts.forEach(([x, y], i) => { d += (i ? 'L' : 'M') + ax.X(x).toFixed(1) + ',' + ax.Y(y).toFixed(1); }); el('path', Object.assign({ d, fill: 'none', 'clip-path': ax.clip }, attrs)); }
  function dots(pts, ax, color, r, every) { const g = el('g', { fill: color, 'clip-path': ax.clip, opacity: 0.75 }); for (let i = 0; i < pts.length; i += every || 1) el('circle', { cx: ax.X(pts[i][0]).toFixed(1), cy: ax.Y(pts[i][1]).toFixed(1), r }, g); }
  function legend(x, y, items) { items.forEach(([c, s, dash], i) => { const yy = y + i * 18; el('line', { x1: x, x2: x + 22, y1: yy - 4, y2: yy - 4, stroke: c, 'stroke-width': 2.5, 'stroke-dasharray': dash || '' }); txt(x + 28, yy, s, { 'font-size': 12.5, fill: '#4C5866' }); }); }
  function flywheel(cx, cy, r, ang, w) {
    el('circle', { cx, cy, r: r + 6, fill: '#EEF0F3', stroke: '#C7CDD4' });
    const g = el('g', { transform: `rotate(${(ang * 180 / Math.PI) % 360} ${cx} ${cy})` });
    el('circle', { cx, cy, r, fill: '#D5DAE0', stroke: '#8E98A3', 'stroke-width': 2 }, g);
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; el('circle', { cx: cx + 0.6 * r * Math.cos(a), cy: cy + 0.6 * r * Math.sin(a), r: r * 0.13, fill: '#F7F8FA', stroke: '#8E98A3' }, g); }
    el('line', { x1: cx, y1: cy, x2: cx, y2: cy - r * 0.92, stroke: '#1C1C1C', 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
    el('circle', { cx, cy, r: r * 0.12, fill: '#1C1C1C' });
    txt(cx, cy + r + 34, `${(w / P.RPM).toFixed(0)} rpm`, { 'text-anchor': 'middle', 'font-family': 'var(--mono)', 'font-size': 14 });
  }

  /* ---------- drawing ---------- */
  function draw() {
    view.innerHTML = ''; clipN = 0;
    const r = S.run;
    if (S.mode === 'lab' && S.level < 2) {
      flywheel(110, 165, 78, wheelAngle(r), wheelSpeed(r));
      const ax = axes({ x: 270, y: 24, w: 460, h: 290 }, [0, 8], [0, 26], 'time after release t (s)', 'speed ω (rad/s)');
      if (r && r.shown > 0) {
        const n = r.t.findIndex((x) => x > r.shown); const k = n < 0 ? r.t.length : n;
        dots(r.t.slice(0, k).map((t, i) => [t, r.w[i]]), ax, C.data, 1.8, 2);
      }
      if (S.level === 1 && r && r.phase === 'done') {
        const tau = S.tau, pts = []; for (let t = 0; t <= 8; t += 0.04) pts.push([t, r.w0 * Math.exp(-t / tau)]);
        path(pts, ax, { stroke: C.model, 'stroke-width': 3, 'stroke-dasharray': '8 5' });
        legend(560, 56, [[C.data, 'measured'], [C.model, 'ω₀ e^(−t/τ)', '8 5']]);
      } else if (r && r.shown > 0) legend(600, 56, [[C.data, 'measured']]);
      return;
    }
    // level 3 and explore: ω(t) and α–ω side by side
    const tmax = 6;
    const a1 = axes({ x: 64, y: 24, w: 290, h: 290 }, [0, tmax], [0, 26], 't (s)', 'ω (rad/s)');
    const a2 = axes({ x: 452, y: 24, w: 290, h: 290 }, [0, 26], [-16, 0], 'ω (rad/s)', 'α = dω/dt (rad/s²)');
    if (!r || r.shown <= 0) return;
    const n = r.t.findIndex((x) => x > r.shown); const k = n < 0 ? r.t.length : n;
    dots(r.t.slice(0, k).map((t, i) => [t, r.w[i]]), a1, C.data, 1.8, 2);
    if (r.phase !== 'done') return;
    dots(r.pts, a2, C.data, 1.8, 2);
    if (S.mode === 'lab') {
      // the best exponential (what Lab 1's method would report)
      const tau = r.bestTau, pe = []; for (let t = 0; t <= tmax; t += 0.03) pe.push([t, r.w0 * Math.exp(-t / tau)]);
      path(pe, a1, { stroke: C.exp, 'stroke-width': 2.5, 'stroke-dasharray': '6 5' });
      // student's line → model coast
      const [[x1, y1], [x2, y2]] = S.line, m = (y2 - y1) / (x2 - x1), c = y1 - m * x1;
      const b = Math.max(0, -m * J), Tc = Math.max(0, -c * J);
      const sol = P.coast({ J, b, Tc }, r.w0), pm = []; for (let t = 0; t <= tmax; t += 0.02) pm.push([t, sol.state(t).w]);
      path(pm, a1, { stroke: C.model, 'stroke-width': 3 });
      path([[0, c], [26, c + 26 * m]], a2, { stroke: C.model, 'stroke-width': 3 });
      for (const [i, [hx, hy]] of S.line.entries()) {
        const h = el('circle', { cx: a2.X(hx), cy: a2.Y(hy), r: 9, fill: '#fff', stroke: C.model, 'stroke-width': 3, style: 'cursor:grab', 'data-h': i });
        h.addEventListener('pointerdown', (e) => startDrag(e, i, a2));
      }
      legend(186, 52, [[C.data, 'measured'], [C.exp, 'best exponential', '6 5'], [C.model, 'your line']]);
    } else {
      const sol = r.sol, pm = []; for (let t = 0; t <= tmax; t += 0.02) pm.push([t, sol.state(t).w]);
      path(pm, a1, { stroke: C.model, 'stroke-width': 2.5 });
      path([[0, -r.p.Tc / J], [26, -r.p.Tc / J - 26 * r.p.b / J]], a2, { stroke: C.model, 'stroke-width': 2.5 });
      legend(230, 52, [[C.data, 'measured'], [C.model, 'model']]);
    }
  }
  function startDrag(e, i, ax) {
    e.preventDefault();
    const pt = view.createSVGPoint();
    const move = (ev) => {
      pt.x = ev.clientX; pt.y = ev.clientY; const q = pt.matrixTransform(view.getScreenCTM().inverse());
      const w = (q.x - ax.X(0)) / (ax.X(26) - ax.X(0)) * 26, a = -16 * (q.y - ax.Y(0)) / (ax.Y(-16) - ax.Y(0));
      S.line[i] = [Math.max(0, Math.min(26, w)), Math.max(-16, Math.min(0, a))];
      if (Math.abs(S.line[0][0] - S.line[1][0]) < 2) S.line[i][0] = S.line[1 - i][0] + (i ? 2 : -2);
      draw(); checkLine(false);
    };
    const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); S.touched = true; checkLine(true); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);
  }

  /* ---------- levels ---------- */
  const LEVELS = [
    { title: 'Coast-down', step: '1 · Coast-down' },
    { title: 'Fit the time constant', step: '2 · Fit τ' },
    { title: 'A motor with brushes', step: '3 · Brush friction' }
  ];
  const fmt = (v, d) => v.toFixed(d).replace('-', '−');
  const sci = (v) => { const e = Math.floor(Math.log10(Math.abs(v))); return `${(v / Math.pow(10, e)).toFixed(2)} × 10<sup>${String(e).replace('-', '−')}</sup>`; };

  function setTask(html, fb, fbBad, next) {
    $('#task').innerHTML = `<span class="pill">${S.mode === 'lab' ? 'Level ' + (S.level + 1) + ' of 3' : 'Explore'}</span><div><p>${html}</p>${fb ? `<div class="fb${fbBad ? ' bad' : ''}">${fb}</div>` : ''}${next ? `<button class="next" id="next" type="button">${next}</button>` : ''}</div>`;
    const nb = $('#next'); if (nb) nb.onclick = () => goLevel(S.level + 1);
  }
  function renderSteps() {
    $('#steps').innerHTML = LEVELS.map((L, i) => `<button type="button" data-l="${i}" class="${S.done[i] ? 'done' : ''} ${i === S.level && S.mode === 'lab' ? 'on' : ''}">${L.step}</button>`).join('');
    $('#steps').querySelectorAll('button').forEach((b) => (b.onclick = () => { setMode('lab'); goLevel(+b.dataset.l); }));
    $('#steps').hidden = S.mode !== 'lab';
  }
  function goLevel(i) {
    if (i > 2) { S.level = 2; render(); return; }
    S.level = i; S.run = null;
    if (i === 1) { S.run = makeRun(MOTOR_A, W0, SENS_A, 11); S.run.phase = 'done'; S.run.shown = S.run.tEnd; }
    if (i === 2) { S.run = makeRun(MOTOR_B, W0, SENS_B, 23); S.run.bestTau = bestTau(S.run); S.line = [[4, -3.0], [22, -5.5]]; S.touched = false; }
    render();
  }
  function render() {
    $('#lvlK').textContent = S.mode === 'lab' ? `Level ${S.level + 1} of 3` : 'Explore the model';
    $('#lab').textContent = S.mode === 'lab' ? LEVELS[S.level].title : 'Explore: J dω/dt = −bω − Tc';
    renderSteps(); renderCtl(); renderTask(); draw();
  }
  function renderCtl() {
    const c = $('#ctl');
    if (S.mode === 'explore') {
      c.innerHTML = `<label>b <input type="range" id="exB" min="0" max="3e-4" step="1e-6" value="${S.ex.b}"><output id="exBo"></output></label>
        <label>T<sub>c</sub> <input type="range" id="exT" min="0" max="1.6e-3" step="1e-5" value="${S.ex.Tc}"><output id="exTo"></output></label>
        <label>release <input type="range" id="exR" min="60" max="300" step="5" value="${S.ex.rpm}"><output id="exRo"></output></label>
        <button class="go" id="exGo" type="button">Release</button>`;
      const upd = () => { S.ex.b = +$('#exB').value; S.ex.Tc = +$('#exT').value; S.ex.rpm = +$('#exR').value;
        $('#exBo').textContent = (S.ex.b * 1e6).toFixed(0) + ' µN·m·s'; $('#exTo').textContent = (S.ex.Tc * 1e3).toFixed(2) + ' mN·m'; $('#exRo').textContent = S.ex.rpm + ' rpm'; };
      ['#exB', '#exT', '#exR'].forEach((s) => ($(s).oninput = upd)); upd();
      $('#exGo').onclick = () => { S.run = makeRun({ J, b: S.ex.b, Tc: S.ex.Tc }, S.ex.rpm * P.RPM, { tMax: 6 }, (Math.random() * 1e6) | 0); release(S.run); };
      return;
    }
    if (S.level === 0) {
      c.innerHTML = `<button class="go" id="go" type="button">Spin up and release</button>`;
      $('#go').onclick = () => { S.run = makeRun(MOTOR_A, W0, SENS_A, 11); release(S.run); renderTask(); };
    } else if (S.level === 1) {
      c.innerHTML = `<label>time constant τ <input type="range" id="tau" min="0.3" max="4" step="0.01" value="${S.tau}"><output id="tauo"></output></label><span class="hint" id="bOut"></span>`;
      const upd = (final) => { S.tau = +$('#tau').value; $('#tauo').textContent = fmt(S.tau, 2) + ' s'; $('#bOut').innerHTML = `b = J/τ = ${sci(J / S.tau)} N·m·s/rad`; draw(); renderTask(); };
      $('#tau').oninput = () => upd(); upd();
    } else {
      c.innerHTML = `<button class="go" id="go" type="button">Release the motor</button><span class="hint" id="h3"></span>`;
      $('#go').onclick = () => { S.run.phase = 'idle'; release(S.run); $('#go').disabled = true; renderTask(); };
      if (S.run && S.run.phase !== 'idle') $('#go').disabled = true;
    }
  }
  function onRunDone() {
    if (S.mode === 'lab' && S.level === 0) S.done[0] = true;
    if (S.mode === 'lab' && S.level === 2) { const h = $('#h3'); if (h) h.textContent = 'Drag the two handles of the line on the right-hand plot.'; }
    renderSteps(); renderTask();
  }
  function renderTask() {
    if (S.mode === 'explore') { setTask('Set the viscous coefficient b and the constant friction torque T<sub>c</sub>, release, and compare the two plots. J = 2.16 × 10<sup>−4</sup> kg·m².'); return; }
    const r = S.run;
    if (S.level === 0) {
      if (!r || r.phase !== 'done') setTask('Spin the motor up to 230 rpm, release it, and watch its speed decay.');
      else setTask('Release the motor and watch its speed decay.', 'In equal time intervals the motor loses the same fraction of its remaining speed: the free response of a first-order system, ω(t) = ω₀ e<sup>−t/τ</sup>.', false, 'Next: fit the time constant');
      return;
    }
    if (S.level === 1) {
      const ok = Math.abs(S.tau / 1.6 - 1) < 0.04;
      if (ok) S.done[1] = true;
      setTask('Move τ until the dashed exponential follows the measured speed. With J from the datasheet, τ gives the damping coefficient b = J/τ.',
        ok ? `τ = ${fmt(S.tau, 2)} s and J = 2.16 × 10<sup>−4</sup> kg·m² give b = ${sci(J / S.tau)} N·m·s/rad. This is the result Lab 1 asks for.` : null, false, ok ? 'Next: a motor with brushes' : null);
      renderSteps();
      return;
    }
    if (!r || r.phase === 'idle') { setTask('The paddle motor also has brushes. Release it and compare its coast-down with the best exponential fit.'); return; }
    if (r.phase !== 'done') { setTask('Recording the coast-down…'); return; }
    checkLine(!!S.touched);
  }
  function checkLine(final) {
    if (S.mode !== 'lab' || S.level !== 2 || !S.run || S.run.phase !== 'done') return;
    const ls = lsLine(S.run.pts);
    const [[x1, y1], [x2, y2]] = S.line, m = (y2 - y1) / (x2 - x1), c = y1 - m * x1;
    const ok = Math.abs(m / ls.m - 1) < 0.15 && Math.abs(c / ls.c - 1) < 0.08;
    const base = `The motor stops after ${fmt(S.run.tStop, 1)} s, but the best exponential (τ = ${fmt(S.run.bestTau, 2)} s) never reaches zero. On the deceleration–speed plot, draw a straight line through the data: α = −(b/J)ω − T<sub>c</sub>/J.`;
    if (ok) {
      S.done[2] = true;
      const b = -m * J, Tc = -c * J, ts = Math.log(1 + b * S.run.w0 / Tc) * J / b;
      setTask(base, `Slope −b/J = ${fmt(m, 2)} s<sup>−1</sup> and intercept −T<sub>c</sub>/J = ${fmt(c, 2)} rad/s² give b = ${sci(b)} N·m·s/rad and T<sub>c</sub> = ${fmt(Tc * 1e3, 2)} mN·m. The intercept is the brushes' constant torque, which stops the rotor at t* = (J/b) ln(1 + bω₀/T<sub>c</sub>) = ${fmt(ts, 1)} s.`);
      renderSteps();
    } else setTask(base, final ? 'Not yet: move the handles until the line runs through the middle of the data.' : null, true);
  }
  function setMode(m) {
    if (S.mode === m) return;
    S.mode = m; S.run = null;
    document.querySelectorAll('.seg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === m)));
    if (m === 'lab') goLevel(S.level); else render();
  }
  document.querySelectorAll('.seg button').forEach((b) => (b.onclick = () => setMode(b.dataset.m)));
  window.SpinLab = { S, goLevel, setMode, lsLine, draw };
  goLevel(0);
})();
