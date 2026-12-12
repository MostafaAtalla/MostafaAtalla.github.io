/* Lab 1: Motor spin-down — guided interactive virtual lab (Vanderbilt ME 3234).
   A sequence of focused pages; each page has one hands-on task. */
(function () {
  'use strict';
  const P = window.FDPhysics, MS = window.FDMeasure;
  const $ = (s) => document.querySelector(s);
  const NS = 'http://www.w3.org/2000/svg';
  const J = 2.16e-4;                                   // rotor inertia from the datasheet (illustrative), kg·m²
  const MA = { J, b: J / 1.6, Tc: 0 };                 // a motor with speed-proportional friction (τ = 1.6 s)
  const MB = { J, b: 8.4e-5, Tc: 8.2e-4 };             // the paddle motor: brushes add a constant torque
  const KV = (p) => (p.b * 24 + p.Tc) / 6;             // motor torque per volt: 6 V holds 24 rad/s
  const W_T = 24;                                       // target speed, rad/s
  const C = { grid: '#252B33', axis: '#3A424D', tick: '#8B95A2', label: '#AEB6C1', data: '#6DB3FF', model: '#CFAE70', exp: '#8B95A2', red: '#E0705A', green: '#5BC08A', ink: '#E8EBEF', sketch: '#E8EBEF' };

  /* ---------------- motor state ---------------- */
  const M = { p: MA, V: 0, power: true, w: 0, th: 0, hist: [], tLive: 0, run: null, steadyFor: 0 };
  function resetMotor(p, w, V) { M.p = p; M.w = w; M.V = V; M.power = true; M.hist = []; M.tLive = 0; M.run = null; M.steadyFor = 0; }
  function cutPower() {
    M.power = false;
    const sol = P.coast(M.p, M.w), rec = MS.record(sol, { tMax: 8 }, 7 + Math.round(M.w * 10));
    const i0 = rec.t.findIndex((x) => x >= 0);
    M.run = { sol, w0: M.w, th0: M.th, t: rec.t.slice(i0), w: rec.w.slice(i0), tEnd: Math.min(8, rec.t[rec.t.length - 1]), tStop: Number.isFinite(sol.tStop) ? sol.tStop : null, shown: 0, start: performance.now(), done: false };
  }
  function stepMotor(dt) {
    const r = M.run;
    if (r) {
      if (r.done) return;
      r.shown = Math.min(r.tEnd, (performance.now() - r.start) / 1000);
      const s = r.sol.state(r.shown); M.w = s.w; M.th = r.th0 + s.theta;
      if (r.shown >= r.tEnd) { r.done = true; page().onCoastDone && page().onCoastDone(); }
      return;
    }
    // powered: J dω/dt = kV − bω − Tc (rotor at rest stays at rest until the drive beats Tc)
    const p = M.p, drive = M.power ? KV(p) * M.V : 0;
    let acc;
    if (M.w <= 1e-6 && drive <= p.Tc) { M.w = 0; acc = 0; }
    else { acc = (drive - p.b * M.w - p.Tc) / p.J; M.w = Math.max(0, M.w + acc * dt); }
    M.th += M.w * dt; M.tLive += dt;
    M.hist.push([M.tLive, M.w]); if (M.hist.length > 900) M.hist.shift();
    M.steadyFor = Math.abs(M.w - W_T) < 0.5 && Math.abs(acc) < 0.6 ? M.steadyFor + dt : 0;
  }

  /* ---------------- svg drawing ---------------- */
  let svg = null;
  const el = (tag, a, parent) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); (parent || svg).appendChild(e); return e; };
  const txt = (x, y, s, a, parent) => { const e = el('text', Object.assign({ x, y, 'font-size': 15, fill: C.ink }, a || {}), parent); e.textContent = s; return e; };
  const PB = { x: 400, y: 26, w: 470, h: 330 };       // plot box
  const PX = (t) => PB.x + (t / 8) * PB.w, PY = (w) => PB.y + PB.h - (w / 26) * PB.h;
  const PXi = (x) => ((x - PB.x) / PB.w) * 8, PYi = (y) => ((PB.y + PB.h - y) / PB.h) * 26;
  function arcPath(cx, cy, r, a0, a1) { const p0 = [cx + r * Math.cos(a0), cy + r * Math.sin(a0)], p1 = [cx + r * Math.cos(a1), cy + r * Math.sin(a1)]; return `M${p0[0].toFixed(1)},${p0[1].toFixed(1)} A${r},${r} 0 ${Math.abs(a1 - a0) > Math.PI ? 1 : 0} ${a1 > a0 ? 1 : 0} ${p1[0].toFixed(1)},${p1[1].toFixed(1)}`; }
  function torqueArc(cx, cy, r, mid, torque, color, label, sign) {
    const span = Math.min(1.9, (torque / 3.3e-3) * 1.6); if (span < 0.05) return;
    const a0 = mid - (sign * span) / 2, a1 = mid + (sign * span) / 2;
    el('path', { d: arcPath(cx, cy, r, a0, a1), stroke: color, 'stroke-width': 5, fill: 'none', 'stroke-linecap': 'round' });
    const tip = [cx + r * Math.cos(a1), cy + r * Math.sin(a1)], dir = a1 + (sign * Math.PI) / 2, w = 9;
    el('path', { d: `M${(tip[0] + 12 * Math.cos(dir)).toFixed(1)},${(tip[1] + 12 * Math.sin(dir)).toFixed(1)} L${(tip[0] + w * Math.cos(dir + Math.PI / 2)).toFixed(1)},${(tip[1] + w * Math.sin(dir + Math.PI / 2)).toFixed(1)} L${(tip[0] - w * Math.cos(dir + Math.PI / 2)).toFixed(1)},${(tip[1] - w * Math.sin(dir + Math.PI / 2)).toFixed(1)}Z`, fill: color });
    const lp = [cx + (r + 22) * Math.cos(mid), cy + (r + 22) * Math.sin(mid)];
    txt(lp[0], lp[1] + 5, label, { 'text-anchor': 'middle', 'font-size': 14, fill: color });
  }
  function drawMotor(opts) {
    const cx = 175, cy = 168, R = 82, p = M.p;
    // housing and rotor
    el('circle', { cx, cy, r: R + 12, fill: '#20262E', stroke: '#3A424D', 'stroke-width': 2 });
    const g = el('g', { transform: `rotate(${((M.th * 180) / Math.PI) % 360} ${cx} ${cy})` });
    el('circle', { cx, cy, r: R, fill: '#2C333D' }, g);
    const blur = Math.min(1.2, M.w * 0.035);
    if (blur > 0.03) el('path', { d: `M${cx},${cy} L${cx},${cy - R} A${R},${R} 0 0 0 ${cx - R * Math.sin(blur)},${cy - R * Math.cos(blur)} Z`, fill: C.model, opacity: 0.22 }, g);
    el('rect', { x: cx - 5, y: cy - R + 4, width: 10, height: R - 10, rx: 5, fill: C.model }, g);
    el('circle', { cx, cy: cy + R * 0.55, r: 6, fill: '#4A5260' }, g);
    el('circle', { cx, cy, r: 13, fill: '#151A20', stroke: '#5A6370' });
    // torques: motor drive (clockwise, top) and friction (counter-clockwise, bottom)
    const drive = M.power ? KV(p) * M.V : 0, fric = M.w > 1e-3 ? p.b * M.w + p.Tc : 0;
    torqueArc(cx, cy, R + 26, -Math.PI / 2, drive, C.green, 'motor torque', 1);
    torqueArc(cx, cy, R + 26, Math.PI / 2, fric, C.red, 'friction', 1);
    txt(cx, cy + R + 96, `${M.w.toFixed(1)} rad/s`, { 'text-anchor': 'middle', 'font-size': 26, 'font-weight': 500, 'font-family': 'Roboto Mono, ui-monospace, monospace' });
    if (opts.knob) knob(70, 395);
    if (opts.switch) powerSwitch(250, 395, opts.switchEnabled);
  }
  function knob(cx, cy) {
    const a = (-135 + (M.V / 8) * 270) * (Math.PI / 180);
    const g = el('g', { style: 'cursor:grab' });
    el('circle', { cx, cy, r: 30, fill: '#262C35', stroke: '#4A5260', 'stroke-width': 2 }, g);
    for (let v = 0; v <= 8; v += 2) { const aa = (-135 + (v / 8) * 270 - 90) * (Math.PI / 180); txt(cx + 44 * Math.cos(aa), cy + 44 * Math.sin(aa) + 4, String(v), { 'text-anchor': 'middle', 'font-size': 11, fill: C.tick }, g); }
    el('line', { x1: cx, y1: cy, x2: cx + 24 * Math.sin(a), y2: cy - 24 * Math.cos(a), stroke: C.model, 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
    txt(cx + 64, cy - 4, `${M.V.toFixed(2)} V`, { 'font-size': 15, 'font-family': 'Roboto Mono, ui-monospace, monospace' });
    txt(cx + 64, cy + 15, 'drag the knob', { 'font-size': 12, fill: C.tick });
    g.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const move = (ev) => { const q = svgPt(ev); let ang = (Math.atan2(q.x - cx, cy - q.y) * 180) / Math.PI; ang = Math.max(-135, Math.min(135, ang)); M.V = Math.round(((ang + 135) / 270) * 8 * 40) / 40; };
      move(e); const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); };
      addEventListener('pointermove', move); addEventListener('pointerup', up);
    });
  }
  function powerSwitch(x, y, enabled) {
    const g = el('g', { style: M.power ? 'cursor:pointer' : '', opacity: enabled || !M.power ? 1 : 0.55, id: 'pwr' });
    el('rect', { x: x - 34, y: y - 17, width: 68, height: 34, rx: 17, fill: M.power ? '#2E6B4E' : '#2C333D', stroke: M.power ? C.green : '#4A5260', 'stroke-width': 2 }, g);
    el('circle', { cx: M.power ? x + 17 : x - 17, cy: y, r: 13, fill: '#E8EBEF' }, g);
    txt(x, y + 36, M.power ? 'power on' : 'power off', { 'text-anchor': 'middle', 'font-size': 13, fill: M.power ? C.green : C.tick }, g);
    if (M.power) g.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (enabled) { cutPower(); render(); return; }
      const fb = document.getElementById('fb'); if (fb) { fb.className = 'fb no'; fb.textContent = page().id === 'predict' ? 'First draw your prediction: press on the plot and drag from left to right.' : 'Use the voltage knob first.'; }
    });
  }
  function axes(xl) {
    for (let t = 0; t <= 8; t++) { el('line', { x1: PX(t), x2: PX(t), y1: PB.y, y2: PB.y + PB.h, stroke: C.grid }); txt(PX(t), PB.y + PB.h + 20, String(t), { 'text-anchor': 'middle', 'font-size': 13, fill: C.tick }); }
    for (let w = 0; w <= 25; w += 5) { el('line', { x1: PB.x, x2: PB.x + PB.w, y1: PY(w), y2: PY(w), stroke: C.grid }); txt(PB.x - 8, PY(w) + 4, String(w), { 'text-anchor': 'end', 'font-size': 13, fill: C.tick }); }
    el('rect', { x: PB.x, y: PB.y, width: PB.w, height: PB.h, fill: 'none', stroke: C.axis });
    txt(PB.x + PB.w / 2, PB.y + PB.h + 44, xl, { 'text-anchor': 'middle', 'font-size': 14, fill: C.label });
    txt(0, 0, 'speed ω (rad/s)', { 'text-anchor': 'middle', 'font-size': 14, fill: C.label, transform: `translate(${PB.x - 40},${PB.y + PB.h / 2}) rotate(-90)` });
    const cp = el('clipPath', { id: 'pc' }); el('rect', { x: PB.x, y: PB.y, width: PB.w, height: PB.h }, cp);
  }
  const poly = (pts, a) => { if (pts.length < 2) return null; return el('path', Object.assign({ d: 'M' + pts.map(([t, w]) => PX(t).toFixed(1) + ',' + PY(w).toFixed(1)).join('L'), fill: 'none', 'clip-path': 'url(#pc)' }, a)); };
  function fn(f, t1, a) { const pts = []; for (let t = 0; t <= (t1 || 8); t += 0.02) pts.push([t, f(t)]); return poly(pts, a); }
  function data() { const r = M.run; if (!r) return; const pts = []; for (let i = 0; i < r.t.length && r.t[i] <= r.shown; i += 2) pts.push([r.t[i], r.w[i]]); const g = el('g', { fill: C.data, 'clip-path': 'url(#pc)' }); for (const [t, w] of pts) el('circle', { cx: PX(t).toFixed(1), cy: PY(w).toFixed(1), r: 2.3 }, g); }
  function legend(items) { items.forEach(([c, s, dash], i) => { const y = PB.y + 26 + i * 22, x = PB.x + PB.w - 210; el('line', { x1: x, x2: x + 26, y1: y - 5, y2: y - 5, stroke: c, 'stroke-width': 3, 'stroke-dasharray': dash || '' }); txt(x + 34, y, s, { 'font-size': 14, fill: C.label }); }); }
  function svgPt(ev) { const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; return pt.matrixTransform(svg.getScreenCTM().inverse()); }

  /* ---------------- results gathered across pages ---------------- */
  const R = { sketch: [], tau: null, b: null, tStar: 5.5, choice: null };

  /* ---------------- pages ---------------- */
  const PAGES = [
    { id: 'intro', render() {
        return `<div class="k">Lab 1 · Motor spin-down</div><h1>How does friction slow a motor down?</h1>
        <p class="lead">The haptic paddle is driven by a small DC motor. In Lab 1 you spin it up, cut the power and record how its speed decays. That record is enough to measure the motor's friction.</p>
        <div class="k" style="margin-top:26px">By the end of this lab you will be able to</div>
        <ul class="obj"><li><span>1</span><div>explain why a motor slows down once its power is cut, in terms of the torques acting on its rotor;</div></li>
        <li><span>2</span><div>measure the time constant τ of a coast-down and compute the friction coefficient b = J/τ from the rotor inertia J;</div></li>
        <li><span>3</span><div>recognise friction that does not scale with speed, and measure the constant torque that the motor's brushes add.</div></li></ul>
        <p class="hint">Six short steps, about ten minutes. Each step has one task.</p>`;
      }, ready: () => true, next: 'Start' },
    { id: 'spin', stage: true, setup() { resetMotor(MA, 0, 0); },
      render() { return head(1, 'Spin the motor up', 'Turn the voltage knob until the motor runs steadily at 24 rad/s.'); },
      draw() { drawMotor({ knob: true, switch: true, switchEnabled: false }); axes('time (s)'); const t0 = Math.max(0, M.tLive - 8); poly(M.hist.filter(([t]) => t >= t0).map(([t, w]) => [t - t0, w]), { stroke: C.data, 'stroke-width': 3 }); el('line', { x1: PB.x, x2: PB.x + PB.w, y1: PY(W_T), y2: PY(W_T), stroke: C.model, 'stroke-dasharray': '6 6' }); txt(PB.x + 8, PY(W_T) - 8, 'target 24 rad/s', { 'font-size': 13, fill: C.model }); },
      ready: () => M.steadyFor > 1,
      fb: () => (M.steadyFor > 1 ? ['ok', 'Steady at 24 rad/s: the motor torque now exactly balances the friction torque, so the speed no longer changes.'] : M.V > 0 && M.w < 1 && M.p.Tc > 0 ? ['', 'Not turning yet: the motor torque must first exceed the static friction.'] : ['', ''])
    },
    { id: 'predict', stage: true, setup() { resetMotor(MA, W_T, 6); R.sketch = []; },
      render() { return head(2, 'Predict, then cut the power', M.run ? 'Compare your prediction with the measured speed.' : R.sketch.length > 1 ? 'Now cut the power with the switch under the motor and watch the rotor. (You can redraw your prediction first.)' : 'Once the power is cut, only friction acts on the rotor. Draw on the plot how you expect the speed to fall over 8 s.'); },
      draw() {
        drawMotor({ switch: true, switchEnabled: R.sketch.length > 1 && !M.run });
        axes('time after the power is cut (s)');
        poly(R.sketch, { stroke: C.sketch, 'stroke-width': 3, 'stroke-dasharray': '2 7', 'stroke-linecap': 'round' });
        data();
        const items = []; if (R.sketch.length) items.push([C.sketch, 'your prediction', '2 7']); if (M.run) items.push([C.data, 'measured']); legend(items);
        if (!M.run) { const hit = el('rect', { x: PB.x, y: PB.y, width: PB.w, height: PB.h, fill: 'transparent', style: 'cursor:crosshair' }); hit.addEventListener('pointerdown', sketchStart); }
      },
      onCoastDone() { render(); },
      ready: () => M.run && M.run.done,
      fb: () => {
        if (!(M.run && M.run.done)) return ['', ''];
        const at = (t) => { const s = R.sketch; for (let i = 1; i < s.length; i++) if (s[i][0] >= t) return s[i][1]; return s.length ? s[s.length - 1][1] : NaN; };
        const e1 = at(1.6) - 24 * Math.exp(-1), stops = R.sketch.some(([t, w]) => t < 5 && w < 0.6);
        const why = 'Friction is proportional to speed here, so it is strongest right after the cut and weakens as the motor slows: the speed falls fast at first and ever more slowly, losing the same fraction every second.';
        if (stops) return ['no', 'You expected the motor to come to a stop. It only creeps towards zero. ' + why];
        if (e1 > 4) return ['no', 'You expected the speed to hold up longer. ' + why];
        return ['ok', 'Close. ' + why];
      }
    },
    { id: 'measure', stage: true, setup() { if (!M.run || M.p !== MA) { resetMotor(MA, W_T, 6); cutPower(); M.run.start -= 9000; } this.cur = this.cur || 4; },
      render() { return head(3, 'Measure the time constant', R.tau == null ? 'Drag the cursor along the curve to the time when the speed has fallen to 37 % of its starting value (1/e). That time is the time constant τ.' : 'The datasheet gives J = 2.16 × 10<sup>−4</sup> kg·m². Compute the friction coefficient b = J/τ and enter it.'); },
      draw() {
        drawMotor({});
        axes('time after the power is cut (s)'); data();
        const r = M.run, t = this.cur, w = r.sol.state(t).w;
        el('line', { x1: PB.x, x2: PB.x + PB.w, y1: PY(24 / Math.E), y2: PY(24 / Math.E), stroke: C.model, 'stroke-dasharray': '6 6', opacity: 0.7 });
        txt(PB.x + PB.w - 6, PY(24 / Math.E) - 8, '37 % of ω₀', { 'text-anchor': 'end', 'font-size': 13, fill: C.model });
        if (R.tau != null) fn((tt) => 24 * Math.exp(-tt / R.tau), 8, { stroke: C.model, 'stroke-width': 2.5 });
        const g = el('g', { style: 'cursor:ew-resize' });
        el('line', { x1: PX(t), x2: PX(t), y1: PB.y, y2: PB.y + PB.h, stroke: '#E8EBEF', 'stroke-width': 2 }, g);
        el('rect', { x: PX(t) - 14, y: PB.y, width: 28, height: PB.h, fill: 'transparent' }, g);
        el('circle', { cx: PX(t), cy: PY(w), r: 8, fill: '#E8EBEF' }, g);
        const lx = t > 5.5 ? PX(t) - 10 : PX(t) + 10, an = t > 5.5 ? 'end' : 'start';
        txt(lx, PB.y + 24, `t = ${t.toFixed(2)} s`, { 'text-anchor': an, 'font-family': 'Roboto Mono, ui-monospace, monospace', 'font-size': 14 });
        txt(lx, PB.y + 44, `ω = ${w.toFixed(1)} rad/s (${((w / 24) * 100).toFixed(0)} %)`, { 'text-anchor': an, 'font-family': 'Roboto Mono, ui-monospace, monospace', 'font-size': 14 });
        g.addEventListener('pointerdown', (e) => { e.preventDefault(); const move = (ev) => { this.cur = Math.max(0.05, Math.min(7.9, PXi(svgPt(ev).x))); if (R.tau == null && Math.abs(M.run.sol.state(this.cur).w / 24 - 1 / Math.E) < 0.025) { R.tau = this.cur; render(); } }; const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); }; addEventListener('pointermove', move); addEventListener('pointerup', up); });
      },
      under() { return R.tau == null ? '' : `<span>τ = <b>${R.tau.toFixed(2)} s</b></span><label>b = <input type="number" id="bIn" step="0.01" placeholder="?"> × 10<sup>−4</sup> N·m·s/rad</label><button class="btn go" id="bChk" type="button">Check</button>`; },
      wire() { const b = $('#bChk'); if (b) b.onclick = () => { const v = +$('#bIn').value * 1e-4, want = J / R.tau; R.bTry = v; R.b = Math.abs(v / want - 1) < 0.04 ? want : null; render(); }; },
      ready: () => R.b != null,
      fb: () => (R.b != null ? ['ok', `Correct: b = J/τ = ${(R.b * 1e4).toFixed(2)} × 10<sup>−4</sup> N·m·s/rad. This is the number Lab 1 asks for. The curve now drawn is ω₀ e<sup>−t/τ</sup> with your τ.`] : R.bTry ? ['no', `Not quite: divide J = 2.16 × 10<sup>−4</sup> kg·m² by τ = ${R.tau.toFixed(2)} s.`] : ['', ''])
    },
    { id: 'brushes', stage: true, setup() { resetMotor(MB, W_T, 6); R.choice = null; },
      render() { return head(4, 'A motor with brushes', !M.run ? 'The paddle’s motor has carbon brushes that rub on its commutator. It runs at 24 rad/s. Cut the power.' : !M.run.done ? 'Watch the rotor.' : 'This motor stops completely after ' + M.run.tStop.toFixed(1) + ' s. Why?'); },
      draw() {
        drawMotor({ switch: true, switchEnabled: !M.run });
        axes('time after the power is cut (s)'); data();
        if (M.run && M.run.done) { const tau = bestTau(M.run); fn((t) => 24 * Math.exp(-t / tau), 8, { stroke: C.exp, 'stroke-width': 2.5, 'stroke-dasharray': '7 6' }); legend([[C.data, 'measured'], [C.exp, 'best exponential', '7 6']]); }
      },
      onCoastDone() { render(); },
      under() {
        if (!(M.run && M.run.done)) return '';
        const opts = [['a', 'Its friction is proportional to speed, only larger than before'], ['b', 'The brushes add a friction torque that does not depend on speed'], ['c', 'The sensor cannot measure slow speeds, so the motor only seems to stop']];
        return `<div class="choice">${opts.map(([k, s]) => `<button type="button" data-c="${k}" class="${R.choice === k ? (k === 'b' ? 'right' : 'wrong') : ''}">${s}</button>`).join('')}</div>`;
      },
      wire() { document.querySelectorAll('.choice button').forEach((b) => (b.onclick = () => { R.choice = b.dataset.c; render(); })); },
      ready: () => R.choice === 'b',
      fb: () => ({ a: ['no', 'A larger b only makes the decay faster; an exponential still never reaches zero.'], b: ['ok', 'Yes. A torque that does not shrink with speed keeps removing speed at the same rate even when the motor is slow, so the motor reaches zero in finite time.'], c: ['no', 'The rotor in the picture has stopped too: the motor really comes to rest.'] }[R.choice] || ['', ''])
    },
    { id: 'tc', stage: true, setup() { if (!M.run || M.p !== MB) { resetMotor(MB, W_T, 6); cutPower(); M.run.start -= 9000; } },
      render() { return head(5, 'Measure the brush torque', 'The model J dω/dt = −bω − T<sub>c</sub> stops at t* = (J/b) ln(1 + bω₀/T<sub>c</sub>). With b = 0.84 × 10<sup>−4</sup> N·m·s/rad known, drag the model’s stopping point to where the motor stops. The brush torque T<sub>c</sub> follows.'); },
      draw() {
        drawMotor({}); axes('time after the power is cut (s)'); data();
        const b = MB.b, ts = R.tStar, Tc = (b * 24) / (Math.exp((b * ts) / J) - 1);
        const sol = P.coast({ J, b, Tc }, 24); fn((t) => sol.state(t).w, 8, { stroke: C.model, 'stroke-width': 3 });
        legend([[C.data, 'measured'], [C.model, 'model']]);
        const g = el('g', { style: 'cursor:ew-resize' });
        el('circle', { cx: PX(ts), cy: PY(0), r: 11, fill: C.model, stroke: '#16130C', 'stroke-width': 2 }, g);
        el('rect', { x: PX(ts) - 20, y: PY(0) - 20, width: 40, height: 40, fill: 'transparent' }, g);
        txt(PX(ts) + 16, PY(0) - 16, `t* = ${ts.toFixed(2)} s`, { 'font-family': 'Roboto Mono, ui-monospace, monospace', 'font-size': 14, fill: C.model });
        const tl = txt(175, 410, '', { 'text-anchor': 'middle', 'font-size': 16, fill: C.model }); tl.innerHTML = `brush torque T<tspan baseline-shift="sub" font-size="11">c</tspan> = ${(Tc * 1e3).toFixed(2)} mN·m`;
        g.addEventListener('pointerdown', (e) => { e.preventDefault(); const move = (ev) => { R.tStar = Math.max(1.5, Math.min(7.8, PXi(svgPt(ev).x))); }; const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); render(); }; addEventListener('pointermove', move); addEventListener('pointerup', up); });
      },
      ready: () => Math.abs(R.tStar - M.run.tStop) < 0.12,
      fb: () => { const Tc = (MB.b * 24) / (Math.exp((MB.b * R.tStar) / J) - 1); return Math.abs(R.tStar - M.run.tStop) < 0.12 ? ['ok', `T<sub>c</sub> = ${(Tc * 1e3).toFixed(2)} mN·m. The model now follows the whole coast-down: the brushes contribute a constant torque on top of the viscous friction bω.`] : ['', '']; }
    },
    { id: 'summary', render() {
        const Tc = (MB.b * 24) / (Math.exp((MB.b * R.tStar) / J) - 1);
        return `<div class="k">Step 6 of 6</div><h2>What you measured</h2>
        <p class="eq">J dω/dt = −bω − T<sub>c</sub></p>
        <div class="res"><div>time constant τ<b>${R.tau ? R.tau.toFixed(2) + ' s' : '—'}</b></div><div>viscous friction b<b>${R.b ? (R.b * 1e4).toFixed(2) + '×10⁻⁴' : '—'}</b><span class="hint">N·m·s/rad</span></div><div>brush torque T<sub>c</sub><b>${(Tc * 1e3).toFixed(2)} mN·m</b></div></div>
        <p class="lead">An exponential fit captures speed-proportional friction alone. A motor with brushes also carries a constant torque, which stops it in finite time; fitting such data with an exponential would hide that torque inside a larger b. In the haptic-paddle lab, check whether your own coast-down reaches zero before you trust the exponential fit.</p>`;
      }, ready: () => true, next: 'Start again' }
  ];
  function head(n, title, task) { return `<div class="k">Step ${n} of 6</div><h2>${title}</h2><p class="lead">${task}</p>`; }
  function bestTau(r) { if (r.bt) return r.bt; let best = 1, bv = Infinity; for (let tau = 0.2; tau < 6; tau += 0.01) { let s = 0; for (let i = 0; i < r.t.length; i += 2) { const d = r.w[i] - r.w0 * Math.exp(-r.t[i] / tau); s += d * d; } if (s < bv) { bv = s; best = tau; } } return (r.bt = best); }

  /* sketching the prediction */
  function sketchStart(e) {
    e.preventDefault(); R.sketch = [];
    const add = (ev) => { const q = svgPt(ev), t = Math.max(0, Math.min(8, PXi(q.x))), w = Math.max(0, Math.min(26, PYi(q.y))); const s = R.sketch; if (!s.length || t > s[s.length - 1][0]) s.push([t, w]); };
    add(e); const up = () => { removeEventListener('pointermove', add); removeEventListener('pointerup', up); render(); };
    addEventListener('pointermove', add); addEventListener('pointerup', up);
  }

  /* ---------------- page machinery ---------------- */
  let idx = 0;
  const page = () => PAGES[idx];
  function go(i) {
    idx = (i + PAGES.length) % PAGES.length;
    if (idx === 0) Object.assign(R, { sketch: [], tau: null, b: null, bTry: null, tStar: 5.5, choice: null });
    if (page().setup) page().setup.call(page());
    render(); window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function render() {
    const pg = page();
    const fb = pg.fb ? pg.fb.call(pg) : ['', ''];
    $('#main').innerHTML = pg.render.call(pg) +
      (pg.stage ? `<div class="stage"><svg id="sv" viewBox="0 0 900 450" role="img" aria-label="Motor and speed plot"></svg>${pg.under ? `<div class="under">${pg.under.call(pg)}</div>` : ''}</div>` : '') +
      `<p class="fb ${fb[0]}" id="fb">${fb[1]}</p>
      <div class="nav"><button class="btn" id="back" type="button" ${idx === 0 ? 'hidden' : ''}>Back</button><button class="btn go" id="next" type="button" ${pg.ready.call(pg) ? '' : 'disabled'}>${pg.next || 'Next'}</button></div>`;
    svg = $('#sv');
    $('#back').onclick = () => go(idx - 1);
    $('#next').onclick = () => go(idx + 1);
    if (pg.wire) pg.wire.call(pg);
    $('#dots').innerHTML = PAGES.map((_, i) => `<i class="${i === idx ? 'on' : i < idx ? 'done' : ''}"></i>`).join('');
    $('#legal').hidden = !(idx === 0 || idx === PAGES.length - 1);
    frame();
  }
  function frame() {
    const pg = page(); if (!pg.stage || !svg) return;
    svg.innerHTML = ''; pg.draw.call(pg);
    const fb = pg.fb ? pg.fb.call(pg) : null, fbe = $('#fb');
    if (fb && fbe && fb[1] && fbe.innerHTML !== fb[1]) { fbe.className = 'fb ' + fb[0]; fbe.innerHTML = fb[1]; }
    const nx = $('#next'); if (nx) nx.disabled = !pg.ready.call(pg);
  }
  let last = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (page().stage) { stepMotor(dt); frame(); }
    requestAnimationFrame(loop);
  }
  window.SpinLab = { go, M, R, PAGES, idx: () => idx, cutPower };
  go(0); requestAnimationFrame(loop);
})();
