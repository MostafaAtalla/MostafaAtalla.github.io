/* The Friction Detective — game logic and user interface. */
(function () {
  'use strict';
  const P = window.FDPhysics, Ms = window.FDMeasure, MI = window.FDMissions, C = window.FDContent;
  const $ = (id) => document.getElementById(id);
  const DEG = 180 / Math.PI;
  const RAMP_T = 0.9; // s, spin-up ramp of the bench speed controller
  const RUN_COLORS = ['#2f6f8f', '#b5651d', '#5b7f3a', '#7b4f9e', '#2a8c82', '#9b3d3d', '#5d6b7a'];

  /* ======================= persistence ======================= */
  const KEY = 'fd-v1';
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable: progress lives in memory */ } }
  function lsDel(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }

  function randomCode() {
    const a = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
    let s = '';
    for (let i = 0; i < 5; i++) s += a[Math.floor(Math.random() * a.length)];
    return 'GRP-' + s;
  }
  function freshMission(id) {
    const def = MI.MISSIONS.find((m) => m.id === id);
    return {
      attempt: 0, phase: 'test', runs: [], hints: 0, notes: '',
      model: { structure: def.structureLocked || null, J: def.jGiven ? def.J : null, b: null, Tc: null },
      view: { tab: def.sensors.tach ? 'w' : 'th', log: false, hidden: {} }
    };
  }
  function freshStore(code) {
    const s = { v: 1, code, current: 1, missions: {} };
    for (const m of MI.MISSIONS) s.missions[m.id] = freshMission(m.id);
    return s;
  }
  let store;
  function save() { lsSet(KEY + ':' + store.code, JSON.stringify(store)); lsSet(KEY + ':last', store.code); }
  function loadStore(code) {
    const raw = lsGet(KEY + ':' + code);
    if (raw) { try { const s = JSON.parse(raw); if (s && s.v === 1) return s; } catch (e) { /* corrupt: start fresh */ } }
    return freshStore(code);
  }

  /* ======================= mission instance & data ======================= */
  let inst = null; // current mission instance (holds hidden truth; never rendered)
  const recCache = new Map();
  const awCache = new Map();
  const def = () => MI.MISSIONS.find((m) => m.id === store.current);
  const ms = () => store.missions[store.current];
  function instantiate() {
    inst = MI.instantiate(store.current, Ms.hashSeed(store.code + '|' + store.current + '|' + ms().attempt));
    recCache.clear(); awCache.clear();
  }
  function runRecord(run) {
    const key = run.id;
    if (!recCache.has(key)) {
      const sol = P.coast(inst.truth, run.rpm * P.RPM);
      recCache.set(key, { sol, rec: Ms.record(sol, inst.sensors, run.seed) });
    }
    return recCache.get(key);
  }
  function awPoints(run) {
    if (!awCache.has(run.id)) awCache.set(run.id, Ms.accelSpeedPoints(runRecord(run).rec));
    return awCache.get(run.id);
  }

  /* ======================= student model ======================= */
  function modelParams(m) {
    m = m || ms().model;
    const s = m.structure;
    if (!s || !(m.J > 0)) return null;
    const b = s === 'coulomb' ? 0 : m.b, Tc = s === 'viscous' ? 0 : m.Tc;
    if (s !== 'coulomb' && !(b > 0)) return null;
    if (s !== 'viscous' && !(Tc > 0)) return null;
    return { J: m.J, b, Tc, structure: s };
  }
  function modelSummary(p) {
    if (!p) return '—';
    const parts = [];
    if (p.structure !== 'coulomb') parts.push('b = ' + (p.b * 1e3).toPrecision(3) + ' mN·m·s/rad');
    if (p.structure !== 'viscous') parts.push('Tc = ' + (p.Tc * 1e3).toPrecision(3) + ' mN·m');
    const name = { viscous: 'viscous', coulomb: 'Coulomb', mixed: 'viscous + Coulomb' }[p.structure];
    return name + ': ' + parts.join(', ') + (def().jGiven ? '' : ', J = ' + (p.J * 1e4).toPrecision(3) + '×10⁻⁴ kg·m²');
  }
  const fmtDeg = (d) => Math.round(d).toLocaleString('en-US') + '°';
  function turnsText(d) {
    const n = Math.floor(d / 360 + 1e-9), r = d - 360 * n;
    return n + (n === 1 ? ' turn + ' : ' turns + ') + Math.round(r) + '°';
  }

  /* ======================= bench state (not persisted) ======================= */
  const bench = { mode: 'idle', angle: 0, w0: 0, tStart: 0, tRel: 0, nRel: 0, run: null, sol: null, rec: null, restMarks: [] };
  const now = () => performance.now() / 1000;
  const busy = () => bench.mode !== 'idle' && bench.mode !== 'rest';

  function canRun() {
    const m = ms(), d = def();
    if (busy()) return false;
    if (m.phase === 'test') return testsLeft() > 0 && !(d.requirePrediction && !modelParams());
    if (m.phase === 'shot') return shotsLeft() > 0;
    return false;
  }
  const testsLeft = () => def().tests - ms().runs.filter((r) => r.kind === 'test').length;
  const shotsLeft = () => def().shots - ms().runs.filter((r) => r.kind === 'shot').length;

  function speedValue() {
    const v = parseFloat($('speedNum').value);
    const [lo, hi] = MI.SPEED_LIMITS;
    return Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v * 10) / 10)) : 120;
  }

  function spinUp() {
    if (!canRun()) return;
    bench.w0 = speedValue() * P.RPM;
    bench.rpm = speedValue();
    bench.mode = 'spinup';
    bench.tStart = now();
    bench.theta0 = bench.angle;
    renderBench();
  }
  function driveTheta(t) { return bench.theta0 + P.driveAngle(t - bench.tStart, bench.w0, RAMP_T); }

  function armRelease() {
    if (bench.mode !== 'hold') return;
    const t = now();
    const th = driveTheta(t);
    let n = Math.ceil(th / (2 * Math.PI) + 1e-9);
    if ((2 * Math.PI * n - th) / bench.w0 < 0.06) n += 1;
    bench.nRel = n;
    // drive angle after the ramp: θ0 + ω0 (t − tStart − T/2) = 2πn
    bench.tRel = bench.tStart + RAMP_T / 2 + (2 * Math.PI * n - bench.theta0) / bench.w0;
    bench.mode = 'armed';
    // the prediction is committed now, before anything is observed
    const m = ms(), kind = m.phase === 'shot' ? 'shot' : 'test';
    const idx = m.runs.filter((r) => r.kind === kind).length + 1;
    const id = (kind === 'shot' ? 'S' : 'T') + idx;
    const mp = modelParams();
    let pred = null;
    if (mp) {
      const c = P.coast(mp, bench.w0);
      pred = { coastDeg: c.thetaStop * DEG, tStop: c.tStop, model: Object.assign({}, mp), summary: modelSummary(mp) };
    }
    const run = {
      id, kind, rpm: bench.rpm,
      seed: Ms.hashSeed(store.code + '|' + store.current + '|' + m.attempt + '|' + id),
      pred, pending: true
    };
    bench.run = run;
    const rr = runRecord(run);
    bench.sol = rr.sol; bench.rec = rr.rec;
    m.runs.push(run);
    m.view.hidden[id] = false;
    save();
    renderAll();
  }

  function finishRun() {
    const run = bench.run, m = ms();
    const rec = bench.rec, sol = bench.sol;
    run.pending = false;
    run.measDeg = Ms.measuredCoast(rec) * DEG;
    run.lastCount = (function () { let i = rec.theta.length - 1; while (i > 0 && rec.theta[i] === rec.theta[i - 1]) i--; return rec.t[i]; })();
    if (run.kind === 'shot') {
      const th = sol.thetaStop; // the referee uses the true rest angle
      run.hit = th >= inst.target.lo && th <= inst.target.hi;
      run.missDeg = run.hit ? 0 : (th < inst.target.lo ? (th - inst.target.lo) * DEG : (th - inst.target.hi) * DEG);
      if (run.hit) m.phase = 'done';
      else if (shotsLeft() === 0) m.phase = 'out';
    }
    bench.mode = 'rest';
    bench.angle = 2 * Math.PI * bench.nRel + sol.thetaStop;
    bench.restMarks.push({ angle: bench.angle, color: runColor(run), kind: run.kind, hit: run.hit });
    save();
    renderAll();
    announceRun(run);
    if (m.phase === 'done' || m.phase === 'out') setTimeout(() => $('debrief').scrollIntoView({ behavior: 'smooth', block: 'start' }), 600);
  }

  function announceRun(run) {
    const p = run.pred;
    let msg = run.id + ': coast ' + fmtDeg(run.measDeg) + ' (' + turnsText(run.measDeg) + ')';
    if (p) {
      const e = (run.measDeg - p.coastDeg) / p.coastDeg * 100;
      msg += ' · your model predicted ' + fmtDeg(p.coastDeg) + ' (' + (e >= 0 ? '+' : '') + e.toFixed(1) + ' % off)';
    } else msg += ' · no prediction was made';
    if (run.kind === 'shot') {
      if (run.hit) msg = 'In the window. ' + msg;
      else msg = (run.missDeg < 0 ? 'Short by ' + fmtDeg(-run.missDeg) : 'Past the window by ' + fmtDeg(run.missDeg)) + '. ' + msg + (shotsLeft() ? '. The shot is now data: use it.' : '');
    }
    toast(msg, run.kind === 'shot' ? 7000 : 5000);
  }

  function skip() {
    if (bench.mode === 'coast' || bench.mode === 'armed') {
      bench.tRel = now() - bench.rec.tEnd - 0.01;
      bench.mode = 'coast';
    }
  }

  /* ======================= rotor drawing ======================= */
  const rc = $('rotor'), rg = rc.getContext('2d');
  function drawRotor() {
    const dpr = window.devicePixelRatio || 1;
    const W = rc.clientWidth || 320;
    if (rc.width !== Math.round(W * dpr)) { rc.width = Math.round(W * dpr); rc.height = Math.round(W * dpr); }
    const g = rg, s = W / 340;
    g.setTransform(dpr * s, 0, 0, dpr * s, 0, 0);
    g.clearRect(0, 0, 340, 340);
    const cx = 170, cy = 172, d = def();
    const th = bench.angle;
    const pol = (r, a) => [cx + r * Math.sin(a), cy - r * Math.cos(a)];

    // frame ring with degree ticks
    g.strokeStyle = '#d6d2c6'; g.lineWidth = 10;
    g.beginPath(); g.arc(cx, cy, 150, 0, 2 * Math.PI); g.stroke();
    g.strokeStyle = '#a9a597'; g.lineWidth = 1;
    for (let i = 0; i < 72; i++) {
      const a = (i / 72) * 2 * Math.PI, r1 = i % 6 === 0 ? 141 : 145;
      const [x1, y1] = pol(r1, a), [x2, y2] = pol(155, a);
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    }
    // target window (shown once the envelope is open)
    const m = ms();
    if (m.phase !== 'test' && inst) {
      const lo = inst.target.lo, hi = inst.target.hi;
      g.strokeStyle = 'rgba(46,107,58,0.85)'; g.lineWidth = 10;
      g.beginPath(); g.arc(cx, cy, 150, lo - Math.PI / 2, hi - Math.PI / 2); g.stroke();
    }
    // rest marks of previous runs in this view
    for (const r of bench.restMarks.slice(-6)) {
      const [x1, y1] = pol(133, r.angle), [x2, y2] = pol(158, r.angle);
      g.strokeStyle = r.kind === 'shot' ? (r.hit ? '#2e6b3a' : '#9a3324') : r.color; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
    }
    // index mark (release point)
    g.fillStyle = '#22324a';
    g.beginPath(); g.moveTo(cx, cy - 158); g.lineTo(cx - 7, cy - 170); g.lineTo(cx + 7, cy - 170); g.closePath(); g.fill();

    // flywheel
    const steel = d.id === 4;
    const grad = g.createRadialGradient(cx - 30, cy - 40, 10, cx, cy, 130);
    grad.addColorStop(0, steel ? '#b7bbc0' : '#e9ecef');
    grad.addColorStop(1, steel ? '#7f868d' : '#b9c0c7');
    g.fillStyle = grad;
    g.beginPath(); g.arc(cx, cy, 128, 0, 2 * Math.PI); g.fill();
    g.strokeStyle = steel ? '#5d636a' : '#98a0a8'; g.lineWidth = 1.5; g.stroke();
    // lightening holes rotate with the disk
    g.fillStyle = '#f6f5f1';
    const holes = steel ? 0 : 6;
    for (let i = 0; i < holes; i++) {
      const [x, y] = pol(78, th + (i / holes) * 2 * Math.PI + Math.PI / holes);
      g.beginPath(); g.arc(x, y, 19, 0, 2 * Math.PI); g.fill();
      g.strokeStyle = '#98a0a8'; g.lineWidth = 1; g.stroke();
    }
    if (steel) { // machined rings so rotation stays readable
      g.strokeStyle = 'rgba(40,44,50,0.25)'; g.lineWidth = 1;
      for (const r of [50, 90, 112]) { g.beginPath(); g.arc(cx, cy, r, 0, 2 * Math.PI); g.stroke(); }
      for (let i = 0; i < 3; i++) {
        const [x, y] = pol(100, th + i * 2.1 + 0.5);
        g.fillStyle = 'rgba(30,34,40,0.55)'; g.beginPath(); g.arc(x, y, 4, 0, 2 * Math.PI); g.fill();
      }
    }
    // pointer stripe
    const [px, py] = pol(124, th);
    g.strokeStyle = '#1c1d1f'; g.lineWidth = 5; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(px, py); g.stroke();
    g.lineCap = 'butt';
    g.fillStyle = '#b8954a';
    g.beginPath(); g.arc(px, py, 5.5, 0, 2 * Math.PI); g.fill();
    // hub
    g.fillStyle = '#2b2f36'; g.beginPath(); g.arc(cx, cy, 17, 0, 2 * Math.PI); g.fill();
    g.fillStyle = '#c9ccd1'; g.beginPath(); g.arc(cx, cy, 4, 0, 2 * Math.PI); g.fill();

    // friction hardware cue
    if (d.id === 2) { // felt pad at the rim, 3 o'clock
      g.fillStyle = '#7a5a3c'; g.fillRect(cx + 126, cy - 16, 16, 32);
      g.fillStyle = '#4a4c50'; g.fillRect(cx + 142, cy - 6, 12, 12);
    }
    if (d.id === 3) { // brush blocks on the hub
      g.fillStyle = '#3d3f44';
      g.fillRect(cx - 32, cy - 6, 12, 12); g.fillRect(cx + 20, cy - 6, 12, 12);
    }
  }

  /* ======================= animation loop ======================= */
  let lastPlot = 0;
  function frame() {
    const t = now();
    if (bench.mode === 'spinup' || bench.mode === 'hold') {
      bench.angle = driveTheta(t);
      if (bench.mode === 'spinup' && t - bench.tStart >= RAMP_T) { bench.mode = 'hold'; renderBench(); }
      setReadout('Holding ' + bench.rpm.toFixed(1) + ' rpm' + (bench.mode === 'spinup' ? ' (spinning up)' : ' · ready to release'));
    } else if (bench.mode === 'armed') {
      if (t >= bench.tRel) { bench.mode = 'coast'; renderBench(); }
      else { bench.angle = driveTheta(t); setReadout('Armed: releasing at the index…'); }
    }
    if (bench.mode === 'coast') {
      const tc = t - bench.tRel;
      const st = bench.sol.state(Math.max(0, tc));
      bench.angle = 2 * Math.PI * bench.nRel + st.theta;
      const deg = st.theta * DEG;
      setReadout('Coasting · ' + turnsText(Math.max(0, deg)) + ' since release · t = ' + Math.max(0, tc).toFixed(2) + ' s');
      if (t - lastPlot > 0.06) { lastPlot = t; renderPlot(true); }
      if (tc >= bench.rec.tEnd) finishRun();
    }
    drawRotor();
    requestAnimationFrame(frame);
  }
  function setReadout(s) { const el = $('benchReadout'); if (el.textContent !== s) el.textContent = s; }

  /* ======================= rendering: header & brief ======================= */
  function renderTabs() {
    const nav = $('missionTabs');
    nav.innerHTML = '';
    for (const d of MI.MISSIONS) {
      const m = store.missions[d.id];
      const b = document.createElement('button');
      b.type = 'button';
      b.innerHTML = '<span class="dot"></span>' + d.code + ' · ' + d.title.replace(/^The /, '');
      b.dataset.status = m.phase === 'done' ? 'done' : m.runs.length ? 'active' : 'new';
      b.setAttribute('aria-current', d.id === store.current ? 'true' : 'false');
      b.title = d.tagline;
      b.addEventListener('click', () => switchMission(d.id));
      nav.appendChild(b);
    }
  }
  function renderBrief() {
    const d = def(), m = ms();
    const phaseTxt = { test: 'Characterising', shot: 'Envelope open', done: 'Complete', out: 'Out of shots' }[m.phase];
    $('brief').innerHTML =
      '<div><div class="m-code">Mission ' + d.id + ' of 4 · ' + d.tagline + '</div>' +
      '<h2>' + d.title + '</h2><p class="txt">' + d.brief + '</p><p class="goal">' + d.goal + '</p></div>' +
      '<div class="state">Rotor set <b>' + store.code + '</b>' + (m.attempt ? ' · rotor #' + (m.attempt + 1) : '') + '<br>' + phaseTxt + '</div>';
  }

  /* ======================= rendering: bench ======================= */
  function renderBench() {
    const d = def(), m = ms();
    const chip = $('phaseChip');
    chip.className = 'chip' + (m.phase === 'shot' ? ' shot' : m.phase === 'done' ? ' ok' : m.phase === 'out' ? ' bad' : '');
    chip.textContent = { test: 'Characterise', shot: 'Mission shot', done: 'Complete', out: 'Out of shots' }[m.phase];

    const tl = testsLeft(), sl = shotsLeft();
    $('budget').innerHTML =
      '<span class="pill' + (m.phase !== 'test' || tl === 0 ? ' zero' : '') + '">Test spins <b>' + Math.max(0, m.phase === 'test' ? tl : 0) + '/' + d.tests + '</b></span>' +
      '<span class="pill' + (sl === 0 ? ' zero' : '') + '">Mission shots <b>' + sl + '/' + d.shots + '</b></span>' +
      '<span class="pill">Sensors <b>' + (d.sensors.tach ? 'tach + encoder' : 'encoder only') + '</b></span>';

    const spin = $('btnSpin'), rel = $('btnRelease'), sk = $('btnSkip');
    spin.textContent = m.phase === 'shot' ? 'Spin up for the shot' : 'Spin up';
    spin.disabled = !canRun();
    rel.disabled = bench.mode !== 'hold';
    sk.disabled = !(bench.mode === 'coast' || bench.mode === 'armed');
    $('speedNum').disabled = $('speedRange').disabled = busy();

    if (!busy()) {
      if (m.phase === 'test' && d.requirePrediction && !modelParams()) setReadout('Predict first: enter a value for b in Your model.');
      else if (m.phase === 'test' && tl === 0) setReadout('Test budget used. Open the envelope when your model is ready.');
      else if (bench.mode === 'idle') setReadout(m.phase === 'shot' ? 'Bench sealed. Choose the release speed from your model.' : 'Idle. Choose a release speed and spin up.');
      else if (bench.mode === 'rest') {
        const last = m.runs[m.runs.length - 1];
        if (last) setReadout(last.id + ' at rest · coast ' + fmtDeg(last.measDeg) + ' (' + turnsText(last.measDeg) + ') · last encoder count at t = ' + last.lastCount.toFixed(2) + ' s');
      }
    }

    // envelope box
    const env = $('envelopeBox');
    if (m.phase === 'test') {
      env.innerHTML = '<div class="seal"><b>Mission envelope: sealed.</b> Opening it reveals the target window and seals the test bench.' +
        '<div class="btnrow"><button class="ghost" id="btnEnvelope" type="button"' + (busy() ? ' disabled' : '') + '>Open the envelope</button></div></div>';
      $('btnEnvelope').addEventListener('click', openEnvelope);
    } else {
      const lo = inst.target.lo * DEG, hi = inst.target.hi * DEG;
      env.innerHTML = '<div class="target">Stop the pointer inside the green arc after release: coast between <b>' + fmtDeg(lo) + '</b> and <b>' + fmtDeg(hi) + '</b><br><span class="muted">' +
        turnsText(lo) + ' to ' + turnsText(hi) + ' · window ' + d.windowDeg + '°</span></div>';
    }
    renderKnown();
  }
  function renderKnown() {
    const d = def();
    const rows = [
      ['Flywheel', d.geometry],
      ['Inertia J', d.jGiven ? (d.J * 1e4).toFixed(3) + '×10⁻⁴ kg·m²' : 'compute it from the geometry'],
      ['Friction', { viscous: 'oil-damped bearing (viscous)', coulomb: 'unknown: felt pad on the rim', mixed: 'unknown: greased bearing + brushes', unknown: 'unknown' }[d.mechanism]],
      ['Tachometer', d.sensors.tach ? '100 Hz, noise σ ≈ 0.06 rad/s, 10-bit ADC (0.05 rad/s LSB)' : 'not available'],
      ['Encoder', '100 Hz, 2000 counts/rev (0.18°)'],
      ['Drive', 'speed controller 30–240 rpm; releases the rotor as the pointer passes the index mark']
    ];
    $('knownList').innerHTML = rows.map(([k, v]) => '<dt>' + k + '</dt><dd>' + v + '</dd>').join('');
  }

  /* ======================= envelope ======================= */
  function openEnvelope() {
    if (busy()) return;
    const tl = testsLeft();
    $('envNote').textContent = tl > 0 ? 'You still have ' + tl + ' test spin' + (tl > 1 ? 's' : '') + '.' : 'Your test budget is used up.';
    const dlg = $('dlgEnvelope');
    dlg.returnValue = '';
    dlg.showModal();
    dlg.addEventListener('close', function once() {
      dlg.removeEventListener('close', once);
      if (dlg.returnValue === 'open') {
        ms().phase = 'shot';
        save(); renderAll();
        toast('Envelope open: the target window is on the dial and on the θ(t) plot. The test bench is sealed.', 6000);
      }
    });
  }

  /* ======================= rendering: model ======================= */
  const B_RANGE = [0.005, 1.0], T_RANGE = [0.02, 10]; // display units (milli)
  const toSlider = (v, [lo, hi]) => (v > 0 ? Math.round((Math.log(v / lo) / Math.log(hi / lo)) * 1000) : 0);
  const fromSlider = (x, [lo, hi]) => lo * Math.pow(hi / lo, x / 1000);

  function renderModel() {
    const d = def(), m = ms(), mo = m.model;
    document.querySelectorAll('#structSeg button').forEach((b) => {
      b.setAttribute('aria-pressed', b.dataset.s === mo.structure ? 'true' : 'false');
      b.disabled = !!d.structureLocked && b.dataset.s !== d.structureLocked;
    });
    const lock = $('structLock');
    lock.hidden = !d.structureLocked;
    lock.textContent = d.structureLocked ? 'This mission states the friction is viscous.' : '';
    const eq = { viscous: 'J ω̇ = −b ω', coulomb: 'J ω̇ = −T<sub>c</sub> sgn ω', mixed: 'J ω̇ = −b ω − T<sub>c</sub> sgn ω' };
    $('modelEq').innerHTML = mo.structure ? eq[mo.structure] : 'J ω̇ = −T<sub>f</sub>(ω) &nbsp;<span class="muted">choose a law</span>';

    const inJ = $('inJ');
    if (document.activeElement !== inJ) inJ.value = mo.J ? +(mo.J * 1e4).toPrecision(4) : '';
    inJ.readOnly = d.jGiven;
    $('pJ').title = d.jGiven ? 'Given for this rotor' : 'Compute from the flywheel geometry';

    const needB = mo.structure === 'viscous' || mo.structure === 'mixed';
    const needT = mo.structure === 'coulomb' || mo.structure === 'mixed';
    $('pB').classList.toggle('off', !needB);
    $('pT').classList.toggle('off', !needT);
    const inB = $('inB'), inT = $('inT');
    if (document.activeElement !== inB) inB.value = mo.b != null ? +(mo.b * 1e3).toPrecision(4) : '';
    if (document.activeElement !== inT) inT.value = mo.Tc != null ? +(mo.Tc * 1e3).toPrecision(4) : '';
    if (document.activeElement !== $('rgB')) $('rgB').value = toSlider(mo.b * 1e3, B_RANGE);
    if (document.activeElement !== $('rgT')) $('rgT').value = toSlider(mo.Tc * 1e3, T_RANGE);

    const ds = $('datasheet');
    if (inst && inst.datasheet) {
      ds.hidden = false;
      ds.innerHTML = 'Bearing datasheet: <b>b = ' + inst.datasheet.b * 1e3 + ' mN·m·s/rad</b> (nominal). <button class="linklike" id="useDs" type="button">Use this value</button>';
      $('useDs').addEventListener('click', () => { m.model.b = inst.datasheet.b; save(); renderModel(); renderBench(); renderPlot(); renderFit(); });
    } else ds.hidden = true;

    const mp = modelParams();
    const der = [];
    if (mp && mp.b > 0) der.push('τ = J/b = ' + (mp.J / mp.b).toFixed(3) + ' s');
    if (mp && mp.Tc > 0) der.push('T<sub>c</sub>/J = ' + (mp.Tc / mp.J).toFixed(3) + ' rad/s²');
    $('derived').innerHTML = der.join('<br>');
    renderPred();
    $('theory').innerHTML = C.theoryFor(d.id);
  }

  function renderPred() {
    if (!store) return;
    const mp = modelParams(), m = ms();
    const box = $('predBox');
    if (!mp) { box.innerHTML = '<span class="none">Choose a friction law and its parameters to get predictions.</span>'; return; }
    const rpm = speedValue(), w0 = rpm * P.RPM;
    const c = P.coast(mp, w0), deg = c.thetaStop * DEG;
    let h = 'At <b>' + rpm.toFixed(1) + ' rpm</b> your model predicts<br><span class="big">' + fmtDeg(deg) + '</span> <span class="muted">(' + turnsText(deg) + ')</span><br>';
    h += Number.isFinite(c.tStop) ? 'stopping at t = ' + c.tStop.toFixed(2) + ' s' : 'creeping to rest (99 % of the coast within ' + (4.6 * mp.J / mp.b).toFixed(1) + ' s)';
    if (m.phase !== 'test' && inst) {
      const lo = inst.target.lo * DEG, hi = inst.target.hi * DEG;
      const rel = deg < lo ? fmtDeg(lo - deg) + ' short of the window' : deg > hi ? fmtDeg(deg - hi) + ' past the window' : 'inside the window';
      h += '<br><b>' + rel + '</b> <span class="muted">(according to your model)</span>';
    }
    box.innerHTML = h;
  }

  /* ======================= plots ======================= */
  let tool = { on: false, pts: [] };
  let hover = null;
  const plot = new window.FDPlot($('plot'), {
    onHover: (h, pos) => { hover = h; renderCursor(h, pos); renderPlot(true); },
    onClick: (h, dpt) => {
      if (!tool.on || !dpt || !dpt.inside) return;
      const p = h ? { x: h.x, y: h.y } : { x: dpt.x, y: dpt.y };
      tool.pts = tool.pts.length >= 2 ? [p] : tool.pts.concat([p]);
      renderSlope(); renderPlot(true);
    }
  });
  function runColor(run) {
    const all = ms().runs;
    const i = all.indexOf(run);
    return RUN_COLORS[(i < 0 ? all.length : i) % RUN_COLORS.length];
  }
  function visibleRuns() { const m = ms(); return m.runs.filter((r) => !m.view.hidden[r.id]); }

  function renderPlot(quick) {
    if (!store || !inst) return;
    const m = ms(), d = def(), tab = m.view.tab;
    // tab and option state
    document.querySelectorAll('#plotTabs button').forEach((b) => {
      const locked = b.dataset.tab === 'aw' && !d.instruments.accelSpeed;
      b.setAttribute('aria-selected', b.dataset.tab === tab ? 'true' : 'false');
      b.disabled = locked;
      b.innerHTML = { w: 'ω(t)', th: 'θ(t)', aw: 'α–ω' }[b.dataset.tab] + (locked ? '<span class="lockico" title="Unlocks in Mission 3">🔒</span>' : '');
    });
    const seg = $('scaleSeg');
    seg.style.visibility = tab === 'w' ? 'visible' : 'hidden';
    seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', (b.dataset.scale === 'log') === m.view.log ? 'true' : 'false'));

    const runs = visibleRuns();
    const mp = modelParams();
    const series = [];
    let xr = [0, 1], yr = [0, 1], xLabel = 't (s)', yLabel = '', bands = [], empty = '';
    const tc = bench.mode === 'coast' ? now() - bench.tRel : Infinity;
    const shown = (run) => (run.pending ? tc : Infinity);

    if (tab === 'w' && !d.sensors.tach) empty = 'No tachometer on this rotor. Use θ(t), or the α–ω instrument, which differentiates the encoder signal.';
    if (!ms().runs.length) empty = 'No runs yet. Set a release speed and spin the rotor.';

    if (!empty && (tab === 'w' || tab === 'th')) {
      let tMax = 1, yMax = 1, yMin = 0;
      for (const run of runs) {
        const { rec } = runRecord(run), col = runColor(run), lim = shown(run);
        const xs = [], ys = [];
        for (let i = 0; i < rec.t.length && rec.t[i] <= lim; i++) {
          xs.push(rec.t[i]);
          ys.push(tab === 'w' ? rec.w[i] : rec.theta[i] * DEG);
        }
        series.push({ type: 'points', x: xs, y: ys, color: col, label: run.id, r: tab === 'w' ? 1.6 : 1.4 });
        tMax = Math.max(tMax, run.pending ? Math.max(1, Math.min(rec.tEnd, tc + 1)) : rec.tEnd);
        if (tab === 'w') yMax = Math.max(yMax, run.rpm * P.RPM);
        else { yMax = Math.max(yMax, (run.pending ? (xs.length ? ys[ys.length - 1] : 0) : rec.theta[rec.theta.length - 1] * DEG)); yMin = Math.min(yMin, -0.5 * run.rpm * P.RPM * DEG); }
        if (mp) {
          const c = P.coast(mp, run.rpm * P.RPM);
          const mx = [], my = [];
          const tEndM = Math.max(rec.tEnd, 0);
          for (let k = 0; k <= 400; k++) {
            const t = -0.5 + (k / 400) * (tEndM + 0.5);
            mx.push(t);
            if (t < 0) my.push(tab === 'w' ? run.rpm * P.RPM : run.rpm * P.RPM * t * DEG);
            else { const st = c.state(t); my.push(tab === 'w' ? st.w : st.theta * DEG); }
          }
          series.push({ type: 'line', x: mx, y: my, color: shade(col), dash: [6, 4], width: 1.8 });
          if (tab === 'th') yMax = Math.max(yMax, Math.min(c.thetaStop * DEG, yMax * 1.6));
        }
      }
      if (tab === 'th' && m.phase !== 'test' && inst) {
        bands.push({ y0: inst.target.lo * DEG, y1: inst.target.hi * DEG });
        yMax = Math.max(yMax, inst.target.hi * DEG);
      }
      xr = [-0.5, tMax * 1.02];
      if (tab === 'w') {
        yLabel = 'ω, tachometer (rad/s)';
        yr = m.view.log ? [0.05, yMax * 1.25] : [-0.3, yMax * 1.08];
      } else {
        yLabel = 'θ, encoder (degrees from release)';
        yr = [yMin * 1.1, yMax * 1.08];
      }
    }
    if (!empty && tab === 'aw') {
      xLabel = 'ω (rad/s)'; yLabel = 'α = dω/dt (rad/s²)';
      let wMax = 1, aMin = -1;
      for (const run of runs) {
        if (run.pending) continue;
        const pts = awPoints(run), col = runColor(run);
        series.push({ type: 'points', x: pts.map((p) => p[0]), y: pts.map((p) => p[1]), color: col, label: run.id, r: 1.5, alpha: 0.55 });
        for (const [w, a] of pts) { wMax = Math.max(wMax, w); aMin = Math.min(aMin, a); }
      }
      if (mp) {
        const xs = [0, wMax * 1.05], ys = xs.map((w) => -(mp.b * w + mp.Tc) / mp.J);
        series.push({ type: 'line', x: xs, y: ys, color: '#1c1d1f', dash: [6, 4], width: 1.8 });
        aMin = Math.min(aMin, ys[1]);
      }
      xr = [0, wMax * 1.05]; yr = [Math.max(aMin * 1.15, -60), Math.max(0.5, -aMin * 0.08)];
      if (!series.length) empty = 'The α–ω instrument shows completed runs.';
    }
    $('plotEmpty').hidden = !empty;
    $('plotEmpty').textContent = empty;

    let crosshair = null;
    if (hover && quick) crosshair = { x: hover.x, y: hover.y, color: hover.color };
    plot.draw({ xRange: xr, yRange: yr, yLog: tab === 'w' && m.view.log, xLabel: empty ? '' : xLabel, yLabel: empty ? '' : yLabel, series: empty ? [] : series, bands, tool: tool.on ? tool.pts : [], crosshair });
    if (!quick) { renderRunChips(); renderFit(); }
  }
  function shade(hex) { // darker variant of a run colour for its model line
    const n = parseInt(hex.slice(1), 16);
    const f = (v) => Math.round(v * 0.62).toString(16).padStart(2, '0');
    return '#' + f(n >> 16) + f((n >> 8) & 255) + f(n & 255);
  }
  function renderCursor(h, pos) {
    const box = $('cursorBox');
    if (!h || !pos) { box.hidden = true; return; }
    const tab = ms().view.tab;
    const v = tab === 'w' ? 't = ' + h.x.toFixed(2) + ' s · ω = ' + h.y.toFixed(2) + ' rad/s'
      : tab === 'th' ? 't = ' + h.x.toFixed(2) + ' s · θ = ' + h.y.toFixed(1) + '°'
        : 'ω = ' + h.x.toFixed(2) + ' rad/s · α = ' + h.y.toFixed(2) + ' rad/s²';
    box.textContent = h.label + ' · ' + v;
    box.hidden = false;
    const wrap = $('plot').getBoundingClientRect();
    box.style.left = Math.min(pos[0] + 12, wrap.width - box.offsetWidth - 4) + 'px';
    box.style.top = Math.max(0, pos[1] - 30) + 'px';
  }
  function renderSlope() {
    const box = $('slopeBox'), m = ms();
    if (!tool.on) { box.hidden = true; return; }
    box.hidden = false;
    if (tool.pts.length < 2) { box.textContent = tool.pts.length ? 'Now click a second point.' : 'Click two points on the plot (measured points snap).'; return; }
    const [a, b] = tool.pts, dx = b.x - a.x;
    const tab = m.view.tab;
    let s;
    if (tab === 'w' && m.view.log) {
      const sl = (Math.log(b.y) - Math.log(a.y)) / dx;
      s = 'slope of ln ω = ' + sl.toFixed(4) + ' 1/s  →  −1/slope = ' + (-1 / sl).toFixed(3) + ' s';
    } else if (tab === 'w') {
      s = 'Δt = ' + dx.toFixed(3) + ' s, Δω = ' + (b.y - a.y).toFixed(3) + ' rad/s  →  slope = ' + ((b.y - a.y) / dx).toFixed(3) + ' rad/s²';
    } else if (tab === 'th') {
      const sl = (b.y - a.y) / dx;
      s = 'Δt = ' + dx.toFixed(3) + ' s, Δθ = ' + (b.y - a.y).toFixed(1) + '°  →  mean speed = ' + sl.toFixed(1) + ' °/s = ' + (sl / DEG).toFixed(3) + ' rad/s';
    } else {
      const sl = (b.y - a.y) / dx, ic = a.y - sl * a.x;
      s = 'slope = ' + sl.toFixed(4) + ' 1/s, line meets ω = 0 at α = ' + ic.toFixed(3) + ' rad/s²';
    }
    box.textContent = s;
  }
  function renderRunChips() {
    const m = ms(), box = $('runChips');
    box.innerHTML = '';
    for (const run of m.runs) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = run.kind === 'shot' ? 'shotrun' : '';
      b.setAttribute('aria-pressed', m.view.hidden[run.id] ? 'false' : 'true');
      b.innerHTML = '<span class="sw" style="background:' + runColor(run) + '"></span>' + run.id + ' · ' + run.rpm.toFixed(1) + ' rpm';
      b.addEventListener('click', () => { m.view.hidden[run.id] = !m.view.hidden[run.id]; save(); renderPlot(); });
      box.appendChild(b);
    }
  }

  /* residuals of the student's current model against each visible completed run */
  function renderFit() {
    const m = ms(), d = def(), mp = modelParams();
    const runs = visibleRuns().filter((r) => !r.pending);
    const box = $('fitBox');
    if (!runs.length) { box.innerHTML = ''; return; }
    if (!mp) { box.innerHTML = '<p class="note">Set up a model to compare it with these runs.</p>'; return; }
    let rows = '';
    for (const run of runs) {
      const { rec } = runRecord(run);
      const c = P.coast(mp, run.rpm * P.RPM);
      let sw = 0, st = 0, n = 0;
      for (let i = 0; i < rec.t.length; i++) {
        if (rec.t[i] < 0) continue;
        const s = c.state(rec.t[i]);
        if (rec.w) sw += (rec.w[i] - s.w) ** 2;
        st += (rec.theta[i] * DEG - s.theta * DEG) ** 2; n++;
      }
      const pred = c.thetaStop * DEG, meas = run.measDeg;
      const e = ((pred - meas) / meas) * 100;
      rows += '<tr><td><span style="color:' + runColor(run) + '">●</span> ' + run.id + '</td>' +
        (d.sensors.tach ? '<td class="n">' + Math.sqrt(sw / n).toFixed(3) + '</td>' : '') +
        '<td class="n">' + Math.sqrt(st / n).toFixed(1) + '</td>' +
        '<td class="n">' + (Number.isFinite(pred) ? fmtDeg(pred) : '∞') + '</td><td class="n">' + fmtDeg(meas) + '</td>' +
        '<td class="n">' + (Number.isFinite(e) ? (e >= 0 ? '+' : '') + e.toFixed(1) + ' %' : '—') + '</td></tr>';
    }
    box.innerHTML = '<table><thead><tr><th>Your current model vs</th>' + (d.sensors.tach ? '<th>RMS ω error (rad/s)</th>' : '') +
      '<th>RMS θ error (°)</th><th>model coast</th><th>measured coast</th><th>model − measured</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<p class="note">Sensor floor: ' + (d.sensors.tach ? 'a correct model leaves about 0.06 rad/s of tachometer noise; ' : '') + 'encoder quantisation ≈ 0.1°. A residual far above the floor means the model is missing something.</p>';
  }

  /* ======================= notebook & hints ======================= */
  function renderLog() {
    const m = ms(), tb = document.querySelector('#logTable tbody');
    tb.innerHTML = '';
    $('logEmpty').hidden = m.runs.length > 0;
    for (const run of m.runs) {
      const tr = document.createElement('tr');
      if (run.kind === 'shot') tr.className = 'shot';
      const p = run.pred;
      const err = !run.pending && p ? ((run.measDeg - p.coastDeg) / p.coastDeg) * 100 : null;
      let meas = run.pending ? '…' : fmtDeg(run.measDeg);
      if (run.kind === 'shot' && !run.pending) meas += run.hit ? ' <span class="hit">in window</span>' : ' <span class="miss">' + (run.missDeg < 0 ? 'short ' : 'past ') + fmtDeg(Math.abs(run.missDeg)) + '</span>';
      tr.innerHTML = '<td>' + run.id + '</td><td class="n">' + run.rpm.toFixed(1) + ' rpm</td>' +
        '<td class="n">' + (p ? fmtDeg(p.coastDeg) : '<span class="muted">none</span>') + '</td>' +
        '<td class="n">' + meas + '</td>' +
        '<td class="n">' + (err == null ? '—' : (err >= 0 ? '+' : '') + err.toFixed(1) + ' %') + '</td>' +
        '<td>' + (p ? p.summary : '<span class="muted">no model</span>') + '</td>';
      tb.appendChild(tr);
    }
  }
  function renderHints() {
    const d = def(), m = ms();
    $('hintList').innerHTML = d.hints.slice(0, m.hints).map((h) => '<li>' + h + '</li>').join('');
    $('hintCount').textContent = m.hints + ' of ' + d.hints.length + ' used';
    $('btnHint').disabled = m.hints >= d.hints.length;
    $('btnHint').textContent = m.hints >= d.hints.length ? 'No more nudges' : 'Show a nudge';
  }

  /* ======================= debrief ======================= */
  function renderDebrief() {
    const d = def(), m = ms(), box = $('debrief');
    const over = m.phase === 'done' || m.phase === 'out';
    box.hidden = !over;
    if (!over) return;
    const tests = m.runs.filter((r) => r.kind === 'test').length, shots = m.runs.filter((r) => r.kind === 'shot');
    const last = shots[shots.length - 1];
    const chip = $('dbChip');
    chip.className = 'chip ' + (m.phase === 'done' ? 'ok' : 'bad');
    chip.textContent = m.phase === 'done' ? 'Mission complete' : 'Out of shots';
    let s = m.phase === 'done'
      ? 'You stopped the rotor in the window with shot ' + shots.length + ' after ' + tests + ' test spin' + (tests === 1 ? '' : 's') + (m.hints ? ', using ' + m.hints + ' nudge' + (m.hints > 1 ? 's' : '') : ', with no nudges') + '.'
      : 'All three shots missed. The shots are data too: compare your model with them before trying a new rotor.';
    const lastModel = last && last.pred ? last.pred.summary : null;
    if (lastModel) s += ' Model used for the last shot: <b>' + lastModel + '</b>.';
    if (last && last.pred) {
      const e = ((last.measDeg - last.pred.coastDeg) / last.pred.coastDeg) * 100;
      s += ' Its coast prediction was off by ' + (e >= 0 ? '+' : '') + e.toFixed(1) + ' %.';
    }
    $('dbSummary').innerHTML = s;
    $('explainLabel').textContent = 'Explain: ' + d.explain;
    const ta = $('explain');
    if (document.activeElement !== ta) ta.value = m.notes || '';
    $('bridgeText').textContent = d.bench;
    $('btnNext').hidden = d.id >= 4;
    $('btnNext').textContent = 'Next: Mission ' + (d.id + 1);
    const allDone = MI.MISSIONS.every((x) => store.missions[x.id].phase === 'done');
    if (allDone) $('dbSummary').innerHTML += '<br><b>All four missions are complete.</b> Download your notebook and bring it to the haptic-paddle session.';
  }

  /* ======================= orchestration ======================= */
  function renderAll() {
    renderTabs(); renderBrief(); renderBench(); renderModel(); renderPlot(); renderSlope(); renderLog(); renderHints(); renderDebrief();
  }
  function switchMission(id) {
    if (busy()) { if (bench.mode === 'coast' || bench.mode === 'armed') { skip(); finishRun(); } else { bench.mode = 'idle'; } }
    store.current = id;
    bench.mode = 'idle'; bench.restMarks = []; bench.angle = 0;
    tool = { on: false, pts: [] };
    $('btnSlope').setAttribute('aria-pressed', 'false');
    instantiate();
    // restore rest marks from completed runs
    for (const run of ms().runs) {
      if (run.pending) { run.pending = false; }
      if (run.measDeg != null) bench.restMarks.push({ angle: run.measDeg / DEG, color: runColor(run), kind: run.kind, hit: run.hit });
    }
    ms().runs = ms().runs.filter((r) => r.measDeg != null);
    save(); renderAll();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function ask(msg, okLabel) {
    return new Promise((resolve) => {
      const dlg = $('dlgConfirm');
      $('confirmMsg').textContent = msg;
      $('confirmOk').textContent = okLabel || 'OK';
      dlg.returnValue = '';
      dlg.addEventListener('close', () => resolve(dlg.returnValue === 'yes'), { once: true });
      dlg.showModal();
    });
  }

  let toastTimer = null;
  function toast(msg, ms_) {
    let el = document.querySelector('.toast');
    if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, ms_ || 4000);
  }

  function notebookText() {
    const lines = ['# Friction Detective lab notebook', '', 'Rotor set: `' + store.code + '`  ', 'Exported: ' + new Date().toISOString().slice(0, 16).replace('T', ' '), ''];
    for (const d of MI.MISSIONS) {
      const m = store.missions[d.id];
      if (!m.runs.length && !m.notes) continue;
      lines.push('## Mission ' + d.id + ': ' + d.title + ' (rotor #' + (m.attempt + 1) + ')', '');
      lines.push('Status: ' + { test: 'characterising', shot: 'envelope open', done: 'complete', out: 'out of shots' }[m.phase] + ' · nudges used: ' + m.hints, '');
      lines.push('| Run | Release (rpm) | Predicted coast | Measured coast | Error | Model at the time |', '|---|---|---|---|---|---|');
      for (const r of m.runs) {
        const e = r.pred ? (((r.measDeg - r.pred.coastDeg) / r.pred.coastDeg) * 100).toFixed(1) + ' %' : '—';
        const meas = fmtDeg(r.measDeg) + (r.kind === 'shot' ? (r.hit ? ' (in window)' : ' (' + (r.missDeg < 0 ? 'short ' : 'past ') + fmtDeg(Math.abs(r.missDeg)) + ')') : '');
        lines.push('| ' + r.id + ' | ' + r.rpm.toFixed(1) + ' | ' + (r.pred ? fmtDeg(r.pred.coastDeg) : 'none') + ' | ' + meas + ' | ' + e + ' | ' + (r.pred ? r.pred.summary : '—') + ' |');
      }
      lines.push('', '**Final model:** ' + modelSummary(modelParams(m.model)), '');
      lines.push('**Explanation** (' + d.explain + ')', '', m.notes ? m.notes : '_not written yet_', '');
    }
    lines.push('---', 'The Friction Detective: an independent educational demonstrator built on Lab 1 (motor spin-down) of the Vanderbilt haptic-paddle laboratories. Not official Vanderbilt courseware.');
    return lines.join('\n');
  }
  function exportNotebook() {
    const blob = new Blob([notebookText()], { type: 'text/markdown' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'friction-detective-' + store.code + '.md';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  /* ======================= wiring ======================= */
  function setSpeed(v, from) {
    const [lo, hi] = MI.SPEED_LIMITS;
    v = Math.min(hi, Math.max(lo, v));
    if (from !== 'num') $('speedNum').value = v.toFixed(1);
    if (from !== 'range') $('speedRange').value = v;
    $('speedConv').textContent = '= ' + (v * P.RPM).toFixed(3) + ' rad/s';
    renderPred();
  }
  $('speedRange').addEventListener('input', (e) => setSpeed(parseFloat(e.target.value), 'range'));
  $('speedNum').addEventListener('input', (e) => { const v = parseFloat(e.target.value); if (Number.isFinite(v)) setSpeed(v, 'num'); });
  $('speedNum').addEventListener('change', () => setSpeed(speedValue()));
  $('btnSpin').addEventListener('click', spinUp);
  $('btnRelease').addEventListener('click', armRelease);
  $('btnSkip').addEventListener('click', skip);

  document.querySelectorAll('#structSeg button').forEach((b) => b.addEventListener('click', () => {
    ms().model.structure = b.dataset.s; save(); renderModel(); renderBench(); renderPlot();
  }));
  function onParam() { save(); renderModel(); renderBench(); renderPlot(); }
  $('inJ').addEventListener('input', (e) => { const v = parseFloat(e.target.value); ms().model.J = v > 0 ? v * 1e-4 : null; onParam(); });
  $('inB').addEventListener('input', (e) => { const v = parseFloat(e.target.value); ms().model.b = v >= 0 ? v * 1e-3 : null; onParam(); });
  $('inT').addEventListener('input', (e) => { const v = parseFloat(e.target.value); ms().model.Tc = v >= 0 ? v * 1e-3 : null; onParam(); });
  $('rgB').addEventListener('input', (e) => { ms().model.b = +fromSlider(+e.target.value, B_RANGE).toPrecision(4) * 1e-3; onParam(); });
  $('rgT').addEventListener('input', (e) => { ms().model.Tc = +fromSlider(+e.target.value, T_RANGE).toPrecision(4) * 1e-3; onParam(); });

  document.querySelectorAll('#plotTabs button').forEach((b) => b.addEventListener('click', () => {
    if (b.disabled) return;
    ms().view.tab = b.dataset.tab; tool.pts = []; save(); renderPlot(); renderSlope();
  }));
  document.querySelectorAll('#scaleSeg button').forEach((b) => b.addEventListener('click', () => {
    ms().view.log = b.dataset.scale === 'log'; tool.pts = []; save(); renderPlot(); renderSlope();
  }));
  $('btnSlope').addEventListener('click', () => {
    tool.on = !tool.on; tool.pts = [];
    $('btnSlope').setAttribute('aria-pressed', tool.on ? 'true' : 'false');
    $('plot').style.cursor = tool.on ? 'crosshair' : 'default';
    renderSlope(); renderPlot(true);
  });
  $('btnHint').addEventListener('click', () => { const m = ms(); if (m.hints < def().hints.length) { m.hints++; save(); renderHints(); } });
  $('explain').addEventListener('input', (e) => { ms().notes = e.target.value; save(); });
  $('btnExport').addEventListener('click', exportNotebook);
  $('btnCopyNb').addEventListener('click', () => {
    const txt = notebookText();
    const done = () => toast('Notebook copied as Markdown. Paste it into your lab report.');
    try {
      navigator.clipboard.writeText(txt).then(done, () => fallbackCopy(txt, done));
    } catch (e) { fallbackCopy(txt, done); }
  });
  function fallbackCopy(txt, done) {
    const ta = document.createElement('textarea');
    ta.value = txt; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    if (ok) done(); else toast('Copying is blocked here. Use Download notebook instead.');
  }
  $('btnNext').addEventListener('click', () => switchMission(Math.min(4, store.current + 1)));
  $('btnRetry').addEventListener('click', async () => {
    if (!(await ask('Start this mission again with a different hidden rotor? Your runs for the current rotor are cleared; your notes are kept.', 'New rotor'))) return;
    const m = ms(), notes = m.notes, attempt = m.attempt + 1;
    store.missions[store.current] = Object.assign(freshMission(store.current), { attempt, notes });
    switchMission(store.current);
  });
  function openAbout() {
    $('aboutBody').innerHTML = C.ABOUT + '<p><button class="ghost small" id="btnReset" type="button">Reset progress or change lab-group code</button></p>';
    $('btnReset').addEventListener('click', async () => {
      $('dlgAbout').close();
      if (!(await ask('Clear all progress for rotor set ' + store.code + ' in this browser?', 'Clear progress'))) return;
      lsDel(KEY + ':' + store.code); lsDel(KEY + ':last');
      location.href = location.pathname;
    });
    $('dlgAbout').showModal();
  }
  $('btnAbout').addEventListener('click', openAbout);
  $('btnAbout2').addEventListener('click', openAbout);
  window.addEventListener('resize', () => renderPlot());
  if (window.ResizeObserver) new ResizeObserver(() => renderPlot()).observe($('plot'));

  /* ======================= start ======================= */
  function start(code) {
    store = loadStore(code);
    save();
    switchMission(store.current || 1);
    setSpeed(120);
    requestAnimationFrame(frame);
  }
  const params = new URLSearchParams(location.search);
  const urlCode = (params.get('code') || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);
  const last = lsGet(KEY + ':last');
  if (urlCode) start(urlCode);
  else if (last) start(last);
  else {
    const dlg = $('dlgWelcome');
    $('codeIn').value = randomCode();
    dlg.addEventListener('close', () => {
      const c = ($('codeIn').value || '').trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24) || randomCode();
      start(c);
    }, { once: true });
    dlg.showModal();
  }
})();
