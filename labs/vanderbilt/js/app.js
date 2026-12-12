/* Stop on the mark — game-based virtual lab for Vanderbilt ME 3234, Lab 1 (motor spin-down).
   Goal: make the rotor coast to rest on a mark after the power is cut.
   The tool does the computation (fitting); the student decides which tests to run,
   which friction model to trust, and the release speed. */
(function () {
  'use strict';
  const P = window.FDPhysics, MS = window.FDMeasure;
  const $ = (s) => document.querySelector(s);
  const NS = 'http://www.w3.org/2000/svg';
  const PLAY = 2;
  const J = 2.16e-4, TWO_PI = 2 * Math.PI, MONO = 'Roboto Mono, ui-monospace, monospace';
  const C = { grid: '#252B33', axis: '#3A424D', tick: '#8B95A2', label: '#AEB6C1', model: '#CFAE70', shot: '#F2F4F7', red: '#E0705A', green: '#5BC08A', ink: '#E8EBEF', tests: ['#6DB3FF', '#4F8FDB', '#8DC6FF', '#3A6FB0'] };

  const DIFF = {
    guided:    { name: 'Guided',    tests: 4, tol: 25, assist: true,  hints: true,  text: '4 test spins, a wide mark (±25°) and hints after a miss.' },
    standard:  { name: 'Standard',  tests: 3, tol: 12, assist: true,  hints: false, text: '3 test spins and a ±12° mark.' },
    challenge: { name: 'Challenge', tests: 2, tol: 6,  assist: false, hints: false, text: '2 test spins, a ±6° mark and no assistant.' }
  };
  const LEVELS = [
    { title: 'The calibration motor', motor: { J, b: J / 1.6, Tc: 0 }, targets: [3.75, 3, 2.5], assist: true,
      brief: 'A motor whose only friction is viscous, as Lab 1 assumes. Use test spins to learn its friction, then make it coast to rest on the mark.' },
    { title: 'The paddle motor', motor: { J, b: 8.4e-5, Tc: 8.2e-4 }, targets: [2, 2.5, 2.25], assist: true,
      brief: 'The haptic paddle’s own motor, with carbon brushes rubbing on its commutator. Same goal, new motor.' },
    { title: 'An unknown rotor', motor: { J, b: 6.0e-5, Tc: 1.0e-3 }, targets: [2.5, 2, 3], assist: false,
      brief: 'A rotor you have not seen, and no assistant. Decide what to test and which model to trust.' }
  ];
  const ST = { diff: 'standard', page: 0, levelStars: [0, 0, 0], fits: [null, null, null] };
  let G = null;                          // state of the level being played

  function newLevel(i) {
    G = { i, L: LEVELS[i], tests: [], structure: null, fit: null, w: 15, src: 'knob', target: 0, shots: 0, testsLeft: DIFF[ST.diff].tests,
      anim: null, result: null, hit: false, assistFit: null };
  }
  const targetTurns = () => G.L.targets[G.target % G.L.targets.length];
  const tolDeg = () => DIFF[ST.diff].tol;
  const assistOn = () => DIFF[ST.diff].assist && G.L.assist;

  /* ---------------- experiments ---------------- */
  function launch(kind) {
    const w0 = G.w, p = G.L.motor, sol = P.coast(p, w0), rec = MS.record(sol, { tMax: 12 }, 1000 * (G.i + 1) + 37 * G.tests.length + G.shots * 5 + Math.round(w0 * 10));
    const i0 = rec.t.findIndex((x) => x >= 0);
    const t = rec.t.slice(i0), wv = rec.w.slice(i0);
    let tEnd = Number.isFinite(sol.tStop) ? sol.tStop + 0.3 : Math.log(w0 / 0.05) * J / p.b; tEnd = Math.min(tEnd, t[t.length - 1]);
    G.anim = { kind, w0, sol, rec, t, w: wv, tEnd, theta: MS.measuredCoast(rec), spin: 0.8, start: performance.now(), phase: 'spin', shown: 0, src: G.src };
    G.result = null; render();
  }
  function animate() {
    const a = G && G.anim; if (!a || a.phase === 'done') return;
    const el = (performance.now() - a.start) / 1000;
    if (a.phase === 'spin' && el >= a.spin) { a.phase = 'coast'; a.start = performance.now(); }
    if (a.phase === 'coast') { a.shown = el * PLAY; if (a.shown >= a.tEnd) finish(); }
  }
  function rotorAngle() {
    const a = G && G.anim; if (!a) return 0;
    if (a.phase === 'spin') { const t = (performance.now() - a.start) / 1000, acc = a.w0 / a.spin; return 0.5 * acc * t * t - 0.5 * a.w0 * a.spin; }
    return a.sol.state(Math.min(a.shown, a.tEnd)).theta;
  }
  function rotorSpeed() {
    const a = G && G.anim; if (!a) return 0;
    if (a.phase === 'spin') return (a.w0 * Math.min(1, (performance.now() - a.start) / 1000 / a.spin));
    return a.sol.state(Math.min(a.shown, a.tEnd)).w;
  }
  function finish() {
    const a = G.anim; a.phase = 'done'; a.shown = a.tEnd;
    if (a.kind === 'test') {
      const k = a.t.findIndex((x) => x > a.tEnd), n = k < 0 ? a.t.length : k;
      G.tests.push({ w0: a.w0, t: a.t.slice(0, n), w: a.w.slice(0, n), theta: a.theta, color: C.tests[G.tests.length % 4] });
      G.testsLeft--; refit();
      G.result = { kind: 'test', theta: a.theta };
    } else {
      G.shots++;
      const err = (a.theta - targetTurns() * TWO_PI) * 180 / Math.PI, hit = Math.abs(err) <= tolDeg();
      G.result = { kind: 'shot', theta: a.theta, err, hit, src: a.src, structure: G.structure };
      if (hit) { G.hit = true; ST.levelStars[G.i] = Math.max(ST.levelStars[G.i], G.shots === 1 ? 3 : G.shots === 2 ? 2 : 1); ST.fits[G.i] = G.fit ? { structure: G.structure, b: G.fit.k * J, Tc: G.fit.a * J } : null; }
    }
    render();
  }

  /* ---------------- fitting (the tool does the arithmetic) ---------------- */
  function sse(k, a) {
    let s = 0;
    for (const T of G.tests) { const sol = P.coast({ J, b: k * J, Tc: a * J }, T.w0); for (let i = 0; i < T.t.length; i += 5) { const d = T.w[i] - sol.state(T.t[i]).w; s += d * d; } }
    return s;
  }
  function fitStructure(structure) {
    if (!G.tests.length) return null;
    const ks = Array.from({ length: 30 }, (_, i) => 0.03 * Math.pow(1.17, i));
    const as = structure === 'visc' ? [0] : Array.from({ length: 30 }, (_, i) => 0.15 * Math.pow(1.17, i));
    let best = [0.5, 0], bv = Infinity;
    for (const k of ks) for (const a of as) { const v = sse(k, a); if (v < bv) { bv = v; best = [k, a]; } }
    let step = 0.12;
    for (let it = 0; it < 60 && step > 1e-4; it++) {
      let imp = false;
      for (const [dk, da] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (structure === 'visc' && da) continue;
        const k = best[0] * Math.exp(dk * step), a = structure === 'visc' ? 0 : best[1] * Math.exp(da * step), v = sse(k, a);
        if (v < bv) { bv = v; best = [k, a]; imp = true; }
      }
      if (!imp) step /= 2;
    }
    return { k: best[0], a: best[1], rms: Math.sqrt(bv / Math.max(1, G.tests.reduce((n, T) => n + Math.ceil(T.t.length / 5), 0))) };
  }
  function refit() {
    G.fit = G.structure ? fitStructure(G.structure) : null;
    G.assistFit = assistOn() ? fitStructure('visc') : null;
  }
  const coastOf = (fit, w0) => P.coastAngle({ J, b: fit.k * J, Tc: fit.a * J }, w0);
  function speedFor(fit, theta) { let lo = 0.5, hi = 60; for (let i = 0; i < 70; i++) { const m = (lo + hi) / 2; if (coastOf(fit, m) < theta) lo = m; else hi = m; } return (lo + hi) / 2; }
  const turnsTxt = (th) => (th / TWO_PI).toFixed(2);
  const fracTxt = (x) => { const w = Math.floor(x), f = Math.round((x - w) * 4); return (f === 4 ? w + 1 : w) + (f === 1 ? ' ¼' : f === 2 ? ' ½' : f === 3 ? ' ¾' : ''); };

  /* ---------------- svg ---------------- */
  let svg = null;
  const el = (tag, a, parent) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); (parent || svg).appendChild(e); return e; };
  const txt = (x, y, s, a, parent) => { const e = el('text', Object.assign({ x, y, 'font-size': 15, fill: C.ink }, a || {}), parent); e.textContent = s; return e; };
  const PB = { x: 400, y: 26, w: 470, h: 320 };
  const TMAX = 8, WMAX = 32;
  const PX = (t) => PB.x + (t / TMAX) * PB.w, PY = (w) => PB.y + PB.h - (w / WMAX) * PB.h;
  function svgPt(ev) { const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; return pt.matrixTransform(svg.getScreenCTM().inverse()); }

  function drawRotor() {
    const cx = 175, cy = 165, R = 86, th = rotorAngle(), w = rotorSpeed();
    el('circle', { cx, cy, r: R + 16, fill: '#20262E', stroke: '#3A424D', 'stroke-width': 2 });
    // the mark: where the marker must come to rest, measured from the top at the moment the power is cut
    const tgt = targetTurns() * TWO_PI, tol = (tolDeg() * Math.PI) / 180, rr = R + 9;
    const pa = (a) => [cx + rr * Math.sin(a), cy - rr * Math.cos(a)];
    const [x0, y0] = pa(tgt - tol), [x1, y1] = pa(tgt + tol);
    el('path', { d: `M${x0.toFixed(1)},${y0.toFixed(1)} A${rr},${rr} 0 0 1 ${x1.toFixed(1)},${y1.toFixed(1)}`, stroke: C.model, 'stroke-width': 12, fill: 'none' });
    const [mx, my] = [cx + (R + 30) * Math.sin(tgt), cy - (R + 30) * Math.cos(tgt)];
    txt(mx, my + 5, 'mark', { 'text-anchor': 'middle', 'font-size': 13, fill: C.model });
    const g = el('g', { transform: `rotate(${((th * 180) / Math.PI) % 360} ${cx} ${cy})` });
    el('circle', { cx, cy, r: R, fill: '#2C333D' }, g);
    const blur = Math.min(1.1, w * 0.03);
    if (blur > 0.03) el('path', { d: `M${cx},${cy} L${cx},${cy - R} A${R},${R} 0 0 0 ${cx - R * Math.sin(blur)},${cy - R * Math.cos(blur)} Z`, fill: C.shot, opacity: 0.16 }, g);
    el('rect', { x: cx - 5, y: cy - R + 2, width: 10, height: R - 12, rx: 5, fill: C.shot }, g);
    el('circle', { cx, cy, r: 13, fill: '#151A20', stroke: '#5A6370' });
    const a = G.anim, coasting = a && a.phase !== 'spin';
    if (a && a.phase === 'coast') { // friction torque arrow (counter to rotation), size ∝ bω + Tc
      const p = G.L.motor, f = p.b * w + p.Tc, span = Math.min(1.8, (f / 3e-3) * 1.6), a0 = Math.PI / 2 + span / 2, a1 = Math.PI / 2 - span / 2, r2 = R + 40;
      if (w > 0.05 && span > 0.05) {
        el('path', { d: `M${cx + r2 * Math.cos(a0)},${cy + r2 * Math.sin(a0)} A${r2},${r2} 0 0 0 ${cx + r2 * Math.cos(a1)},${cy + r2 * Math.sin(a1)}`, stroke: C.red, 'stroke-width': 4, fill: 'none', 'stroke-linecap': 'round' });
        txt(cx, cy + r2 + 22, 'friction', { 'text-anchor': 'middle', 'font-size': 13, fill: C.red });
      }
    }
    const turns = coasting ? th / TWO_PI : 0;
    txt(cx, cy + R + 92, `${turns.toFixed(2)} / ${fracTxt(targetTurns())} turns`, { 'text-anchor': 'middle', 'font-size': 20, 'font-family': MONO });
    txt(cx, cy + R + 114, a && a.phase !== 'done' ? `${w.toFixed(1)} rad/s · ${a.phase === 'spin' ? 'spinning up' : 'power off'}` : 'turns after the power is cut', { 'text-anchor': 'middle', 'font-size': 13, fill: C.tick });
    knob(70, 412);
  }
  function knob(cx, cy) {
    const busy = G.anim && G.anim.phase !== 'done';
    const a = ((-135 + ((G.w - 5) / 25) * 270) * Math.PI) / 180;
    const g = el('g', { style: busy || G.hit ? '' : 'cursor:grab', opacity: busy ? 0.5 : 1 });
    el('circle', { cx, cy, r: 26, fill: '#262C35', stroke: '#4A5260', 'stroke-width': 2 }, g);
    el('line', { x1: cx, y1: cy, x2: cx + 21 * Math.sin(a), y2: cy - 21 * Math.cos(a), stroke: C.model, 'stroke-width': 4, 'stroke-linecap': 'round' }, g);
    txt(cx + 40, cy - 3, `release at ${G.w.toFixed(1)} rad/s`, { 'font-size': 15, 'font-family': MONO }, g);
    txt(cx + 40, cy + 16, 'drag the knob (5–30 rad/s)', { 'font-size': 12, fill: C.tick }, g);
    if (busy || G.hit) return;
    g.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const move = (ev) => { const q = svgPt(ev); let ang = (Math.atan2(q.x - cx, cy - q.y) * 180) / Math.PI; ang = Math.max(-135, Math.min(135, ang)); G.w = Math.round((5 + ((ang + 135) / 270) * 25) * 10) / 10; G.src = 'knob'; };
      move(e); const up = () => { removeEventListener('pointermove', move); removeEventListener('pointerup', up); render(); };
      addEventListener('pointermove', move); addEventListener('pointerup', up);
    });
  }
  function drawPlot() {
    for (let t = 0; t <= TMAX; t++) { el('line', { x1: PX(t), x2: PX(t), y1: PB.y, y2: PB.y + PB.h, stroke: C.grid }); txt(PX(t), PB.y + PB.h + 20, String(t), { 'text-anchor': 'middle', 'font-size': 13, fill: C.tick }); }
    for (let w = 0; w <= 30; w += 10) { el('line', { x1: PB.x, x2: PB.x + PB.w, y1: PY(w), y2: PY(w), stroke: C.grid }); txt(PB.x - 8, PY(w) + 4, String(w), { 'text-anchor': 'end', 'font-size': 13, fill: C.tick }); }
    el('rect', { x: PB.x, y: PB.y, width: PB.w, height: PB.h, fill: 'none', stroke: C.axis });
    txt(PB.x + PB.w / 2, PB.y + PB.h + 44, 'time after the power is cut (s)', { 'text-anchor': 'middle', 'font-size': 14, fill: C.label });
    txt(0, 0, 'speed ω (rad/s)', { 'text-anchor': 'middle', 'font-size': 14, fill: C.label, transform: `translate(${PB.x - 38},${PB.y + PB.h / 2}) rotate(-90)` });
    const cp = el('clipPath', { id: 'pc' }); el('rect', { x: PB.x, y: PB.y, width: PB.w, height: PB.h }, cp);
    const dots = (t, w, upto, color, r) => { const g = el('g', { fill: color, 'clip-path': 'url(#pc)' }); for (let i = 0; i < t.length && t[i] <= upto; i += 3) el('circle', { cx: PX(t[i]).toFixed(1), cy: PY(w[i]).toFixed(1), r }, g); };
    const curve = (f, a) => { let d = ''; for (let t = 0; t <= TMAX; t += 0.04) d += (d ? 'L' : 'M') + PX(t).toFixed(1) + ',' + PY(f(t)).toFixed(1); el('path', Object.assign({ d, fill: 'none', 'clip-path': 'url(#pc)' }, a)); };
    G.tests.forEach((T) => dots(T.t, T.w, 99, T.color, 2));
    if (G.fit) G.tests.forEach((T) => { const sol = P.coast({ J, b: G.fit.k * J, Tc: G.fit.a * J }, T.w0); curve((t) => sol.state(t).w, { stroke: C.model, 'stroke-width': 2.2, 'stroke-dasharray': '7 5' }); });
    const a = G.anim; if (a && a.phase !== 'spin') dots(a.t, a.w, a.shown, a.kind === 'shot' ? C.shot : C.tests[G.tests.length % 4], 2.4);
    if (!G.tests.length && !a) txt(PB.x + PB.w / 2, PB.y + PB.h / 2, 'Your test spins will appear here', { 'text-anchor': 'middle', 'font-size': 15, fill: C.tick });
    const items = []; if (G.tests.length) items.push([C.tests[0], 'test spins', '']); if (G.fit) items.push([C.model, 'your model', '7 5']); if (a && a.kind === 'shot') items.push([C.shot, 'your shot', '']);
    items.forEach(([c, s, d], i) => { const y = PB.y + 24 + i * 21, x = PB.x + PB.w - 170; el('line', { x1: x, x2: x + 24, y1: y - 5, y2: y - 5, stroke: c, 'stroke-width': 3, 'stroke-dasharray': d }); txt(x + 32, y, s, { 'font-size': 13.5, fill: C.label }); });
  }

  /* ---------------- pages ---------------- */
  function intro() {
    return `<div class="k">Lab 1 · Motor spin-down</div><h1>Stop on the mark</h1>
      <p class="lead">Spin a motor up, cut the power, and make it coast to rest exactly on a mark. Where it stops depends only on the friction acting on its rotor, so to win you have to measure that friction and get its model right.</p>
      <div class="k" style="margin-top:24px">By the end of this lab you will be able to</div>
      <ul class="obj"><li><span>1</span><div>explain a coast-down in terms of the friction torques acting on the rotor;</div></li>
      <li><span>2</span><div>identify a motor's friction from coast-down tests and use the model to predict where it stops;</div></li>
      <li><span>3</span><div>question a model's assumptions, including an assistant's, when the data contradict them.</div></li></ul>
      <div class="k" style="margin-top:22px">Choose the difficulty</div>
      <div class="diff">${Object.entries(DIFF).map(([k, d]) => `<button type="button" data-d="${k}" aria-pressed="${ST.diff === k}"><b>${d.name}</b>${d.text}</button>`).join('')}</div>`;
  }
  function levelHTML() {
    const L = G.L, d = DIFF[ST.diff], busy = G.anim && G.anim.phase !== 'done';
    let fb = '', cls = '';
    const r = G.result;
    if (r && r.kind === 'test') fb = `Test spin at ${G.tests[G.tests.length - 1].w0.toFixed(1)} rad/s: the rotor coasted <b>${turnsTxt(r.theta)} turns</b>.${G.testsLeft ? '' : ' No test spins left.'}`;
    if (r && r.kind === 'shot') { cls = r.hit ? 'ok' : 'no'; fb = r.hit ? hitText() : missText(r); }
    const pred = G.fit ? `your model: ${turnsTxt(coastOf(G.fit, G.w))} turns at ${G.w.toFixed(1)} rad/s` : G.tests.length ? 'choose a friction model to get a prediction' : '';
    const assist = G.assistFit && G.tests.length && !G.hit ? (() => { const tau = 1 / G.assistFit.k, ws = speedFor(G.assistFit, targetTurns() * TWO_PI); return `<div class="asst"><span class="who">Assistant</span><p>I fitted an exponential decay, ω = ω₀e<sup>−t/τ</sup>, to your test spins: τ = ${tau.toFixed(2)} s. To coast ${fracTxt(targetTurns())} turns, release at <b>${ws.toFixed(1)} rad/s</b>.</p><button class="btn sm" id="useA" type="button" ${busy ? 'disabled' : ''}>Use this speed</button></div>`; })() : '';
    return `<div class="k">Level ${G.i + 1} of 3 · ${d.name}</div><h2>${L.title}</h2><p class="lead">${L.brief}</p>
      <div class="score"><span>mark <b>${fracTxt(targetTurns())} turns ± ${d.tol}°</b></span><span>test spins left <b>${G.testsLeft}</b></span><span>shots <b>${G.shots}</b></span></div>
      <div class="stage" style="margin-top:12px"><svg id="sv" viewBox="0 0 900 450" role="img" aria-label="Rotor with its target mark, and the measured speed"></svg>
      <div class="row"><span class="lab">friction model</span>
        <button class="tog" type="button" data-s="visc" aria-pressed="${G.structure === 'visc'}">bω only</button>
        <button class="tog" type="button" data-s="mixed" aria-pressed="${G.structure === 'mixed'}">bω + constant torque T<sub>c</sub></button>
        <span class="pred" id="pred">${pred}</span></div>
      ${assist}
      <div class="row"><button class="btn" id="test" type="button" ${busy || !G.testsLeft || G.hit ? 'disabled' : ''}>Test spin (${G.testsLeft} left)</button>
        <button class="btn go" id="shoot" type="button" ${busy || !G.tests.length || G.hit ? 'disabled' : ''}>Take the shot</button>
        ${G.result && G.result.kind === 'shot' && !G.result.hit ? '<button class="btn" id="retry" type="button">New mark, try again</button>' : ''}
        <span class="hint">${!G.tests.length ? 'Start with a test spin: set the speed with the knob.' : ''}</span></div></div>
      <p class="fb ${cls}" id="fb">${fb}</p>`;
  }
  function hitText() {
    const L = G.i, stars = '★'.repeat(ST.levelStars[G.i]) + '☆'.repeat(3 - ST.levelStars[G.i]);
    const base = `<span class="stars">${stars}</span><br>On the mark: ${turnsTxt(G.result.theta)} turns. `;
    if (L === 0) return base + 'This motor’s friction is proportional to speed, so the exponential model is exact: it coasts ω₀τ radians, and doubling the release speed doubles the coast.';
    if (L === 1) { const af = fitStructure('visc'), ws = speedFor(af, targetTurns() * TWO_PI), th = P.coastAngle(G.L.motor, ws); return base + `The brushes add a constant torque that the exponential model leaves out. That torque keeps braking at low speed and stops the motor in finite time, so the motor coasts less than an exponential predicts. Releasing at the assistant’s ${ws.toFixed(1)} rad/s would have stopped ${Math.round((targetTurns() * TWO_PI - th) * 180 / Math.PI)}° short.`; }
    return base + `You identified an unknown motor from ${G.tests.length} test spin${G.tests.length > 1 ? 's' : ''}. Its true friction is revealed on the next page.`;
  }
  function missText(r) {
    const dir = r.err > 0 ? 'past' : 'short of', amt = Math.abs(Math.round(r.err));
    let why;
    const brushes = G.L.motor.Tc > 0;
    if (r.src === 'assistant' && brushes) why = 'The assistant assumed friction proportional to speed. Look at your test spins: do they creep towards zero, or reach it in finite time?';
    else if (r.structure === 'visc' && brushes) why = 'Your model has friction proportional to speed only. Compare its dashed curves with your test spins near the end of each coast-down.';
    else if (!r.structure && r.src !== 'assistant') why = 'You released without a model prediction. Choose a friction model: the tool fits it to your test spins and predicts the coast for any speed.';
    else why = G.tests.length < 2 ? 'One test spin cannot separate two friction terms. Spin at a different speed if you have tests left.' : 'Check how closely the dashed model curves follow your test spins.';
    return `${amt}° ${dir} the mark (${turnsTxt(r.theta)} turns). ` + (DIFF[ST.diff].hints || r.src === 'assistant' || r.structure === 'visc' ? why : 'Rethink your model, then try a new mark.');
  }
  function summary() {
    const rows = LEVELS.map((L, i) => { const f = ST.fits[i], s = ST.levelStars[i]; return `<div><span class="hint">Level ${i + 1}: ${L.title}</span><b>${'★'.repeat(s)}${'☆'.repeat(3 - s)}</b><span class="hint">true b = ${(L.motor.b * 1e5).toFixed(1)}×10⁻⁵ N·m·s/rad, T<sub>c</sub> = ${(L.motor.Tc * 1e3).toFixed(2)} mN·m${f ? `<br>your fit: b = ${(f.b * 1e5).toFixed(1)}×10⁻⁵ N·m·s/rad, T<sub>c</sub> = ${(f.Tc * 1e3).toFixed(2)} mN·m` : ''}</span></div>`; }).join('');
    return `<div class="k">Debrief</div><h2>From the screen to the bench</h2>
      <p class="eq">J dω/dt = −bω − T<sub>c</sub></p>
      <div class="res">${rows}</div>
      <div class="k" style="margin-top:20px">At the haptic paddle</div>
      <p class="lead">Record your own motor’s coast-down in Lab 1. Before fitting the exponential the handout asks for, check whether the speed reaches zero in finite time. If it does, fit both terms and report T<sub>c</sub> alongside b.</p>
      <div class="k" style="margin-top:8px">In class</div>
      <p class="lead">Two teams defend opposite claims with their bench data: “the paddle motor’s friction is viscous” and “a constant brush torque dominates at low speed”.</p>`;
  }

  /* ---------------- machinery ---------------- */
  const NPAGES = 5; // intro, 3 levels, summary
  function go(p) {
    ST.page = Math.max(0, Math.min(NPAGES - 1, p));
    if (ST.page >= 1 && ST.page <= 3) newLevel(ST.page - 1); else G = null;
    render(); window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  function render() {
    const p = ST.page, level = p >= 1 && p <= 3;
    const ready = p === 0 || p === 4 || (G && G.hit);
    $('#main').innerHTML = (p === 0 ? intro() : p === 4 ? summary() : levelHTML()) +
      `<div class="nav"><button class="btn" id="back" type="button" ${p === 0 ? 'hidden' : ''}>Back</button><button class="btn go" id="next" type="button" ${ready ? '' : 'disabled'}>${p === 0 ? 'Start' : p === 4 ? 'Play again' : p === 3 ? 'Debrief' : 'Next level'}</button></div>`;
    $('#back').onclick = () => go(p - 1);
    $('#next').onclick = () => go(p === 4 ? 0 : p + 1);
    document.querySelectorAll('.diff button').forEach((b) => (b.onclick = () => { ST.diff = b.dataset.d; render(); }));
    if (level) {
      svg = $('#sv');
      document.querySelectorAll('.tog').forEach((b) => (b.onclick = () => { G.structure = G.structure === b.dataset.s ? null : b.dataset.s; G.fit = G.structure ? fitStructure(G.structure) : null; render(); }));
      const t = $('#test'); if (t) t.onclick = () => launch('test');
      const s = $('#shoot'); if (s) s.onclick = () => launch('shot');
      const ua = $('#useA'); if (ua) ua.onclick = () => { G.w = Math.round(speedFor(G.assistFit, targetTurns() * TWO_PI) * 10) / 10; G.src = 'assistant'; render(); };
      const rt = $('#retry'); if (rt) rt.onclick = () => { G.target++; G.result = null; G.anim = null; if (DIFF[ST.diff].hints) G.testsLeft++; render(); };
    } else svg = null;
    $('#dots').innerHTML = Array.from({ length: NPAGES }, (_, i) => `<i class="${i === p ? 'on' : i < p ? 'done' : ''}"></i>`).join('');
    $('#legal').hidden = !(p === 0 || p === 4);
    frame();
  }
  function frame() {
    if (!svg || !G) return;
    svg.innerHTML = ''; drawRotor(); drawPlot();
    const pr = $('#pred'); if (pr && G.fit) pr.textContent = `your model: ${turnsTxt(coastOf(G.fit, G.w))} turns at ${G.w.toFixed(1)} rad/s`;
  }
  function loop() { if (G) { animate(); frame(); } requestAnimationFrame(loop); }
  window.SpinGame = { ST, go, get G() { return G; }, LEVELS, DIFF, fitStructure, speedFor, launch };
  go(0); requestAnimationFrame(loop);
})();
