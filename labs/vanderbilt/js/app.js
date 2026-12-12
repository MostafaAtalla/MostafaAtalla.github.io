/* Motor spin-down — interactive virtual lab (Vanderbilt ME 3234, Lab 1).
   One question per level, one control per level. */
(function () {
  'use strict';
  const P = window.FDPhysics, MS = window.FDMeasure;
  const $ = (s) => document.querySelector(s);
  const NS = 'http://www.w3.org/2000/svg';
  const J = 2.16e-4;                                  // rotor inertia from the datasheet (illustrative), kg m^2
  const W0 = 230 * P.RPM;                             // steady speed before the power is cut, rad/s
  const MOTOR_A = { J, b: J / 1.6, Tc: 0 };           // levels 1–2: speed-proportional friction only (τ = 1.6 s)
  const MOTOR_B = { J, b: 8.4e-5, Tc: 8.2e-4 };       // level 3: the brushes add a constant torque
  const PLAY = 1.5;                                   // playback speed
  const C = { data: '#2F6FB3', model: '#B8892F', exp: '#9AA3AD', ink: '#1D2733', grid: '#E6E9EE', axis: '#9AA3AD', on: '#2F7D63' };

  const S = { mode: 'lab', level: 0, done: [false, false, false], tau: 0.8, tc: 0.3e-3, ex: { b: 1.0e-4, Tc: 5e-4 }, run: null };

  /* ---------- a recorded coast-down, played back in time ---------- */
  function makeRun(p, seed) {
    const sol = P.coast(p, W0), rec = MS.record(sol, { tMax: 8 }, seed);
    const i0 = rec.t.findIndex((x) => x >= 0);
    return { p, sol, t: rec.t.slice(i0), w: rec.w.slice(i0), tEnd: Math.min(8, rec.t[rec.t.length - 1]), tStop: Number.isFinite(sol.tStop) ? sol.tStop : null, shown: 0, phase: 'steady', t0: 0 };
  }
  function cut(run) { run.phase = 'coast'; run.t0 = performance.now(); requestAnimationFrame(tick); }
  function tick(now) {
    const r = S.run; if (!r || r.phase !== 'coast') return;
    r.shown = Math.min(r.tEnd, ((now - r.t0) / 1000) * PLAY);
    if (r.shown >= r.tEnd) { r.phase = 'done'; onDone(); }
    draw();
    if (r.phase === 'coast') requestAnimationFrame(tick);
  }
  const speedNow = (r) => (!r || r.phase === 'steady' ? W0 : r.sol.state(r.shown).w);

  /* ---------- svg helpers ---------- */
  const view = $('#view');
  const el = (tag, a, parent) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); (parent || view).appendChild(e); return e; };
  const txt = (x, y, s, a) => { const e = el('text', Object.assign({ x, y, 'font-size': 14, fill: C.ink }, a || {})); e.textContent = s; return e; };
  function ticks(a, b, n) { const st0 = (b - a) / n, mag = Math.pow(10, Math.floor(Math.log10(st0))), st = [1, 2, 5, 10].map((k) => k * mag).find((k) => (b - a) / k <= n); const o = []; for (let v = Math.ceil(a / st) * st; v <= b + 1e-9; v += st) o.push(+v.toFixed(6)); return o; }
  function axes(box, xr, yr, xl, yl) {
    const X = (x) => box.x + ((x - xr[0]) / (xr[1] - xr[0])) * box.w, Y = (y) => box.y + box.h - ((y - yr[0]) / (yr[1] - yr[0])) * box.h;
    for (const v of ticks(xr[0], xr[1], 8)) { el('line', { x1: X(v), x2: X(v), y1: box.y, y2: box.y + box.h, stroke: C.grid }); txt(X(v), box.y + box.h + 20, String(v), { 'text-anchor': 'middle', fill: '#6B7580', 'font-size': 13 }); }
    for (const v of ticks(yr[0], yr[1], 5)) { el('line', { x1: box.x, x2: box.x + box.w, y1: Y(v), y2: Y(v), stroke: C.grid }); txt(box.x - 8, Y(v) + 4, String(v), { 'text-anchor': 'end', fill: '#6B7580', 'font-size': 13 }); }
    el('rect', { x: box.x, y: box.y, width: box.w, height: box.h, fill: 'none', stroke: C.axis });
    txt(box.x + box.w / 2, box.y + box.h + 42, xl, { 'text-anchor': 'middle', fill: '#4C5866' });
    txt(0, 0, yl, { 'text-anchor': 'middle', fill: '#4C5866', transform: `translate(${box.x - 42},${box.y + box.h / 2}) rotate(-90)` });
    const id = 'clip' + Math.random().toString(36).slice(2, 7), cp = el('clipPath', { id }); el('rect', { x: box.x, y: box.y, width: box.w, height: box.h }, cp);
    return { X, Y, clip: `url(#${id})` };
  }
  const line = (pts, ax, a) => { if (pts.length < 2) return; el('path', Object.assign({ d: 'M' + pts.map(([x, y]) => ax.X(x).toFixed(1) + ',' + ax.Y(y).toFixed(1)).join('L'), fill: 'none', 'clip-path': ax.clip }, a)); };
  const curve = (f, ax, a) => { const p = []; for (let t = 0; t <= 8; t += 0.02) p.push([t, f(t)]); line(p, ax, a); };
  function legend(x, y, items) { items.forEach(([c, s, dash], i) => { const yy = y + i * 21; el('line', { x1: x, x2: x + 26, y1: yy - 5, y2: yy - 5, stroke: c, 'stroke-width': 3, 'stroke-dasharray': dash || '' }); txt(x + 33, yy, s, { 'font-size': 13.5, fill: '#4C5866' }); }); }

  /* speed gauge with a power indicator (no spinning disc) */
  function gauge(cx, cy, R, w, powered) {
    const a0 = Math.PI * 1.15, a1 = -Math.PI * 0.15, ang = (v) => a0 + (a1 - a0) * Math.min(1, Math.max(0, v) / 25);
    const pt = (a, r) => [cx + r * Math.cos(a), cy - r * Math.sin(a)];
    const [sx, sy] = pt(a0, R), [ex, ey] = pt(a1, R);
    el('path', { d: `M${sx},${sy} A${R},${R} 0 1 1 ${ex},${ey}`, fill: 'none', stroke: '#E3E6EA', 'stroke-width': 12, 'stroke-linecap': 'round' });
    if (w > 0.05) { const [vx, vy] = pt(ang(w), R); el('path', { d: `M${sx},${sy} A${R},${R} 0 ${a0 - ang(w) > Math.PI ? 1 : 0} 1 ${vx},${vy}`, fill: 'none', stroke: C.data, 'stroke-width': 12, 'stroke-linecap': 'round' }); }
    for (const v of [0, 5, 10, 15, 20, 25]) { const [tx, ty] = pt(ang(v), R + 19); txt(tx, ty + 4, String(v), { 'text-anchor': 'middle', 'font-size': 12, fill: '#7A8592' }); }
    const [nx, ny] = pt(ang(w), R - 8);
    el('line', { x1: cx, y1: cy, x2: nx, y2: ny, stroke: C.ink, 'stroke-width': 3.5, 'stroke-linecap': 'round' });
    el('circle', { cx, cy, r: 7, fill: C.ink });
    txt(cx, cy + 42, w.toFixed(1), { 'text-anchor': 'middle', 'font-size': 26, 'font-weight': 500 });
    txt(cx, cy + 62, 'motor speed (rad/s)', { 'text-anchor': 'middle', 'font-size': 13, fill: '#4C5866' });
    const py = cy + 92;
    el('rect', { x: cx - 58, y: py, width: 116, height: 30, rx: 15, fill: powered ? C.on : '#EEF0F3', stroke: powered ? C.on : '#C7CDD4' });
    txt(cx, py + 20, powered ? 'power on' : 'power off', { 'text-anchor': 'middle', 'font-size': 14, 'font-weight': 500, fill: powered ? '#fff' : '#4C5866' });
  }

  /* ---------- drawing ---------- */
  function draw() {
    view.innerHTML = '';
    const r = S.run;
    gauge(120, 140, 86, speedNow(r), !r || r.phase === 'steady');
    const ax = axes({ x: 290, y: 22, w: 440, h: 300 }, [0, 8], [0, 26], 'time after the power is cut (s)', 'speed ω (rad/s)');
    const items = [];
    if (r && r.phase !== 'steady') {
      const k = r.t.findIndex((x) => x > r.shown), n = k < 0 ? r.t.length : k, g = el('g', { fill: C.data, 'clip-path': ax.clip });
      for (let i = 0; i < n; i += 2) el('circle', { cx: ax.X(r.t[i]).toFixed(1), cy: ax.Y(r.w[i]).toFixed(1), r: 2.1 }, g);
      items.push([C.data, 'measured']);
    }
    if (S.mode === 'lab' && r && r.phase === 'done') {
      if (S.level === 1) { curve((t) => W0 * Math.exp(-t / S.tau), ax, { stroke: C.model, 'stroke-width': 3, 'stroke-dasharray': '9 6' }); items.push([C.model, 'exponential with your τ', '9 6']); }
      if (S.level === 2) {
        const tauE = r.bestTau; curve((t) => W0 * Math.exp(-t / tauE), ax, { stroke: C.exp, 'stroke-width': 2.5, 'stroke-dasharray': '7 6' }); items.push([C.exp, 'best exponential', '7 6']);
        const sol = P.coast({ J, b: MOTOR_B.b, Tc: S.tc }, W0); curve((t) => sol.state(t).w, ax, { stroke: C.model, 'stroke-width': 3 }); items.push([C.model, 'model with your brush torque']);
      }
    }
    if (S.mode === 'explore' && r && r.phase === 'done') { const sol = r.sol; curve((t) => sol.state(t).w, ax, { stroke: C.model, 'stroke-width': 3 }); items.push([C.model, 'model']); }
    if (items.length) legend(500, 56, items);
  }

  /* ---------- levels ---------- */
  const LEVELS = [
    { title: 'Cut the power', step: '1 · Cut the power' },
    { title: 'Measure the friction', step: '2 · Measure b' },
    { title: 'Why the real motor stops', step: '3 · Brush friction' }
  ];
  const sci = (v) => { const e = Math.floor(Math.log10(Math.abs(v))); return `${(v / Math.pow(10, e)).toFixed(2)} × 10<sup>${String(e).replace('-', '−')}</sup>`; };
  function setTask(q, fb, bad, next) {
    $('#task').innerHTML = `<p class="q">${q}</p>${fb ? `<div class="fb${bad ? ' bad' : ''}">${fb}</div>` : ''}${next ? `<button class="next" id="next" type="button">${next}</button>` : ''}`;
    const nb = $('#next'); if (nb) nb.onclick = () => goLevel(S.level + 1);
  }
  function renderTask() {
    if (S.mode === 'explore') { setTask('Set the two friction terms, cut the power and compare the coast-downs: J dω/dt = −bω − T<sub>c</sub>.'); return; }
    const r = S.run, done = r && r.phase === 'done';
    if (S.level === 0) {
      setTask('The motor runs at a steady 24 rad/s. Cut the power and watch what friction alone does to its speed.',
        done ? 'The speed falls quickly at first and ever more slowly: each second the motor loses the same fraction of the speed it has left. That is an exponential decay, ω = ω₀ e<sup>−t/τ</sup>, with time constant τ = J/b.' : null, false, done ? 'Next: measure the friction' : null);
    } else if (S.level === 1) {
      const ok = Math.abs(S.tau / 1.6 - 1) < 0.04; if (ok && !S.done[1]) { S.done[1] = true; renderSteps(); }
      setTask('Move the slider until the dashed exponential follows the measured speed. The datasheet gives the rotor inertia J = 2.16 × 10<sup>−4</sup> kg·m²; with the time constant, it gives the friction coefficient b = J/τ.',
        ok ? `τ = ${S.tau.toFixed(2)} s, so b = J/τ = ${sci(J / S.tau)} N·m·s/rad. This is the number Lab 1 asks for.` : null, false, ok ? 'Next: why the real motor stops' : null);
    } else {
      if (!done) { setTask('The paddle’s motor also has brushes that rub on the commutator. Cut the power and compare its coast-down with the best exponential.'); return; }
      const ok = Math.abs(S.tc / MOTOR_B.Tc - 1) < 0.06; if (ok && !S.done[2]) { S.done[2] = true; renderSteps(); }
      setTask(`This motor stops after ${r.tStop.toFixed(1)} s, but an exponential never reaches zero. The brushes add a constant friction torque T<sub>c</sub> that does not depend on speed. With b = 0.84 × 10<sup>−4</sup> N·m·s/rad, move T<sub>c</sub> until the model stops when the motor does.`,
        ok ? `T<sub>c</sub> = ${(S.tc * 1e3).toFixed(2)} mN·m. A constant torque removes speed at a fixed rate, so the motor stops in finite time, t* = (J/b) ln(1 + bω₀/T<sub>c</sub>) = ${(Math.log(1 + MOTOR_B.b * W0 / S.tc) * J / MOTOR_B.b).toFixed(1)} s. An exponential fit would hide this torque inside a larger b.` : null);
    }
  }
  function renderCtl() {
    const c = $('#ctl'), r = S.run;
    if (S.mode === 'explore') {
      c.innerHTML = `<label>b <input type="range" id="exB" min="0" max="3e-4" step="1e-6" value="${S.ex.b}"><output id="exBo"></output></label><label>T<sub>c</sub> <input type="range" id="exT" min="0" max="1.6e-3" step="1e-5" value="${S.ex.Tc}"><output id="exTo"></output></label><button class="go" id="go" type="button">Cut the power</button>`;
      const upd = () => { S.ex.b = +$('#exB').value; S.ex.Tc = +$('#exT').value; $('#exBo').innerHTML = (S.ex.b * 1e4).toFixed(2) + ' ×10<sup>−4</sup>'; $('#exTo').textContent = (S.ex.Tc * 1e3).toFixed(2) + ' mN·m'; };
      $('#exB').oninput = upd; $('#exT').oninput = upd; upd();
      $('#go').onclick = () => { S.run = makeRun({ J, b: S.ex.b, Tc: S.ex.Tc }, (Math.random() * 1e6) | 0); cut(S.run); renderTask(); };
      return;
    }
    if (S.level === 1) {
      c.innerHTML = `<label>time constant τ <input type="range" id="tau" min="0.3" max="4" step="0.01" value="${S.tau}"><output id="tauo"></output></label>`;
      const upd = () => { S.tau = +$('#tau').value; $('#tauo').textContent = S.tau.toFixed(2) + ' s'; draw(); renderTask(); };
      $('#tau').oninput = upd; upd(); return;
    }
    if (S.level === 2 && r && r.phase === 'done') {
      c.innerHTML = `<label>brush torque T<sub>c</sub> <input type="range" id="tc" min="0" max="1.6e-3" step="1e-5" value="${S.tc}"><output id="tco"></output></label>`;
      const upd = () => { S.tc = +$('#tc').value; $('#tco').textContent = (S.tc * 1e3).toFixed(2) + ' mN·m'; draw(); renderTask(); };
      $('#tc').oninput = upd; upd(); return;
    }
    c.innerHTML = `<button class="go" id="go" type="button" ${r && r.phase !== 'steady' ? 'disabled' : ''}>Cut the power</button>`;
    $('#go').onclick = () => { cut(S.run); $('#go').disabled = true; renderTask(); };
  }
  function onDone() {
    if (S.mode === 'lab') {
      if (S.level === 0) S.done[0] = true;
      if (S.level === 2) S.run.bestTau = bestTau(S.run);
      renderSteps(); renderCtl();
    }
    renderTask(); draw();
  }
  function bestTau(r) { let best = 1, bv = Infinity; for (let tau = 0.2; tau < 6; tau += 0.005) { let s = 0; for (let i = 0; i < r.t.length; i += 2) { const d = r.w[i] - W0 * Math.exp(-r.t[i] / tau); s += d * d; } if (s < bv) { bv = s; best = tau; } } return best; }
  function renderSteps() {
    $('#steps').innerHTML = LEVELS.map((L, i) => `<button type="button" data-l="${i}" class="${S.done[i] ? 'done' : ''} ${i === S.level ? 'on' : ''}">${L.step}</button>`).join('');
    $('#steps').querySelectorAll('button').forEach((b) => (b.onclick = () => { setMode('lab', true); goLevel(+b.dataset.l); }));
    $('#steps').hidden = S.mode !== 'lab';
  }
  function goLevel(i) {
    S.level = Math.min(2, i);
    if (S.level === 0) S.run = makeRun(MOTOR_A, 11);
    if (S.level === 1) { S.run = makeRun(MOTOR_A, 11); S.run.phase = 'done'; S.run.shown = S.run.tEnd; }
    if (S.level === 2) { S.run = makeRun(MOTOR_B, 23); S.tc = 0.3e-3; }
    $('#lvlK').textContent = `Level ${S.level + 1} of 3`; $('#lab').textContent = LEVELS[S.level].title;
    renderSteps(); renderCtl(); renderTask(); draw();
  }
  function setMode(m, quiet) {
    S.mode = m;
    document.querySelectorAll('.modes .seg button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === m)));
    if (quiet) return;
    if (m === 'lab') { goLevel(S.level); return; }
    S.run = makeRun({ J, b: S.ex.b, Tc: S.ex.Tc }, 5);
    $('#lvlK').textContent = 'Explore'; $('#lab').textContent = 'Both friction terms';
    renderSteps(); renderCtl(); renderTask(); draw();
  }
  document.querySelectorAll('.modes .seg button').forEach((b) => (b.onclick = () => setMode(b.dataset.m)));
  window.SpinLab = { S, goLevel, setMode, draw, W0, MOTOR_B };
  goLevel(0);
})();
