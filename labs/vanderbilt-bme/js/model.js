/*
 * Climb Against Gravity — educational mechanical model of a quadrupedal climber
 * with switchable adhesive feet.
 *
 * NOT a simulation of HAMR-E. Scale, mass and adhesion levels are taken from
 * de Rivaz et al. (2018) so the numbers are realistic; the mechanics are a
 * deliberately simplified quasi-static model (see docs/MODEL.md):
 *
 *   • rigid body, mass m, centre of mass (COM) at height h above the surface;
 *   • four point feet on linear leg springs (normal kn, tangential kt);
 *   • surface frame: x = forward/up-slope, y = left, z = away from the surface;
 *     gravity  W = mg(−sin β, 0, −cos β), β = 0 floor, 90° wall, 180° ceiling;
 *   • contact force on foot i: f = (t_x, t_y, n), n > 0 compressive;
 *       normal detachment   if  n < −P_n          (peel-limited pull-off capacity)
 *       tangential slip     if |t| > μ (n + F_a)   (adhesion acts as a clamping preload)
 *     with P_n, F_a ∝ a·V² (a = charge level 0…1 of the pad, V = voltage);
 *   • force AND moment equilibrium of the body are solved with the leg-spring
 *     stiffness method, then unilateral/friction limits are enforced iteratively;
 *   • a foot can only lift when the leg's lift force exceeds the pad's remaining
 *     pull-off capacity (switch-off decays with the measured electrical τ);
 *   • the gait is kinematic and quasi-static (no inertia).
 *
 * UMD: browser global CAGModel or Node module.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CAGModel = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const G = 9.81;
  const DEG = Math.PI / 180;

  /* Robot geometry (SI). Mass, body size and pad radius follow HAMR-E (1.48 g,
   * 45 × 40 mm body, 4.5 mm pads); leg positions, COM height and stride are
   * educational choices consistent with that scale. */
  const ROBOT = {
    m: 1.48e-3,
    h: 0.005,          // COM height above the surface
    xF: 0.014, xR: -0.014, y: 0.017, // nominal foot positions relative to COM
    s: 0.003,          // foot sweep per stance (relative to body)
    lift: 0.0012,      // swing-foot lift height (drawing only)
    reachMargin: 0.0002, // leg workspace beyond the rear end of its sweep
    vSwing: 0.06,      // max swing speed of a foot relative to the body (m/s)
    kn: 300, kt: 300,  // leg compliance (N/m) — only ratios affect load sharing
    padR: 0.0045,
    bodyL: 0.045, bodyW: 0.040
  };
  ROBOT.W = ROBOT.m * G;

  /* Adhesion calibration from the robot-level static tests in de Rivaz et al.:
   * max normal load 6.20 g and max shear load 5.56 g at 250 V on four pads,
   * with μ = 0.25 for the polyimide pad. Per pad:
   *   P_n(250 V) = 6.20 g / 4                = 15.2 mN (peel-limited pull-off)
   *   F_a(250 V) = (5.56 g / 4) / 0.25       = 54.5 mN (clamping force behind friction)
   * Both scale with V² (parallel-plate electrostatics, Eq. 1 of the paper). */
  const ADH = {
    V0: 250,
    Pn0: (6.20e-3 * G) / 4,
    Fa0: (5.56e-3 * G) / 4 / 0.25,
    tau: 2.6e-3,       // measured electrical time constant of the system
    Vbd: 1500,         // dielectric breakdown: 12.5 µm polyimide × ~120 V/µm
    Flift: 3.1e-3 * G  // max leg push/lift force (3.1 g)
  };

  const LEGS = [
    { id: 'FL', x: ROBOT.xF, y: ROBOT.y },
    { id: 'FR', x: ROBOT.xF, y: -ROBOT.y },
    { id: 'RL', x: ROBOT.xR, y: ROBOT.y },
    { id: 'RR', x: ROBOT.xR, y: -ROBOT.y }
  ];

  /* Leg-sequence presets: phase offsets (fraction of cycle) of FL, FR, RL, RR. */
  const GAITS = {
    crawl: { name: 'Tripedal crawl (HAMR-E)', order: 'FL → RR → FR → RL', psi: [0, 0.5, 0.75, 0.25] },
    lsw:   { name: 'Lateral-sequence walk', order: 'RL → FL → RR → FR', psi: [0.25, 0.75, 0, 0.5] },
    trot:  { name: 'Trot', order: 'FL+RR ↔ FR+RL', psi: [0, 0.5, 0.5, 0] },
    pace:  { name: 'Pace', order: 'FL+RL ↔ FR+RR', psi: [0, 0.5, 0, 0.5] },
    bound: { name: 'Bound', order: 'FL+FR ↔ RL+RR', psi: [0, 0, 0.5, 0.5] },
    pronk: { name: 'All together', order: 'all four at once', psi: [0, 0, 0, 0] }
  };
  function psiFromOrder(order) { // order: array of leg indices in lift order
    const psi = [0, 0, 0, 0];
    order.forEach((leg, k) => { psi[leg] = k / 4; });
    return psi;
  }

  /* ---------------- adhesion ---------------- */
  const vScale = (V) => (V / ADH.V0) * (V / ADH.V0);
  const pullCap = (V, a) => a * ADH.Pn0 * vScale(V);
  const clampForce = (V, a) => a * ADH.Fa0 * vScale(V);
  /** time after switch-off until the pad can be lifted (a from 1) */
  function releaseDelay(V) {
    const P = ADH.Pn0 * vScale(V);
    return P <= ADH.Flift ? 0 : ADH.tau * Math.log(P / ADH.Flift);
  }

  function gravity(beta) {
    const W = ROBOT.W;
    return [-W * Math.sin(beta), 0, -W * Math.cos(beta)];
  }

  /* ---------------- small linear algebra ---------------- */
  function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
  function crossMat(r) { return [[0, -r[2], r[1]], [r[2], 0, -r[0]], [-r[1], r[0], 0]]; }
  function solveLinear(A, b) { // Gaussian elimination with partial pivoting; returns null if singular
    const n = b.length, M = A.map((row, i) => row.concat([b[i]]));
    let scale = 0;
    for (const row of A) for (const v of row) scale = Math.max(scale, Math.abs(v));
    for (let c = 0; c < n; c++) {
      let p = c;
      for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      if (Math.abs(M[p][c]) < 1e-9 * scale) return null;
      [M[c], M[p]] = [M[p], M[c]];
      for (let r = c + 1; r < n; r++) {
        const f = M[r][c] / M[c][c];
        for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k];
      }
    }
    const x = new Array(n).fill(0);
    for (let r = n - 1; r >= 0; r--) {
      let s = M[r][n];
      for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k];
      x[r] = s / M[r][r];
    }
    return x;
  }

  /**
   * Stiffness-method equilibrium for a set of contacts.
   * contacts: [{ r:[x,y,z] (from COM), kx, ky, kz, q:[qx,qy,qz] (imposed force) }]
   * Solves Σ f_i + W = 0 and Σ r_i × f_i = 0 with f_i = −K_i δ_i + q_i,
   * δ_i = d + θ × r_i. Returns forces or null when the support is a mechanism.
   */
  function equilibrium(contacts, W) {
    const A = Array.from({ length: 6 }, () => new Array(6).fill(0));
    const rhs = [W[0], W[1], W[2], 0, 0, 0];
    for (const c of contacts) {
      const K = [c.kx, c.ky, c.kz];
      const R = crossMat(c.r);
      // δ = d − R θ   (θ × r = −r × θ)
      for (let i = 0; i < 3; i++) {
        A[i][i] += K[i];
        for (let j = 0; j < 3; j++) A[i][3 + j] += -K[i] * R[i][j];
      }
      // moment rows: R K δ
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
          A[3 + i][j] += R[i][j] * K[j];
          let s = 0;
          for (let k = 0; k < 3; k++) s += R[i][k] * K[k] * R[k][j];
          A[3 + i][3 + j] += -s;
        }
      }
      A[5][5] += c.kr || 0; // pad twist stiffness about the surface normal
      for (let i = 0; i < 3; i++) rhs[i] += c.q[i];
      const Rq = cross(c.r, c.q);
      for (let i = 0; i < 3; i++) rhs[3 + i] += Rq[i];
    }
    const u = solveLinear(A, rhs);
    if (!u) return null;
    const d = u.slice(0, 3), th = u.slice(3);
    return contacts.map((c) => {
      const tr = cross(th, c.r);
      const del = [d[0] + tr[0], d[1] + tr[1], d[2] + tr[2]];
      const f = [-c.kx * del[0] + c.q[0], -c.ky * del[1] + c.q[1], -c.kz * del[2] + c.q[2]];
      f.mz = -(c.kr || 0) * th[2]; // twisting moment carried by the pad
      return f;
    });
  }

  /**
   * Contact statics with adhesion, detachment and slip.
   * feet: [{ leg, x, y, a }] — stance feet (x, y relative to the COM projection), a = pad charge 0…1
   * env:  { beta (rad), mu, V }
   * returns { ok, mode, forces:[{leg,n,t,tx,ty,Pn,Fa,cap,state}], events:[], rocking }
   */
  function contactStatics(feet, env, spares) {
    spares = spares || [];
    let sparesAdded = false;
    const W = gravity(env.beta);
    const tol = 1e-9;
    const cosb = Math.cos(env.beta);
    let active = feet.map((f) => ({
      leg: f.leg, x: f.x, y: f.y, Pn: pullCap(env.V, f.a), Fa: clampForce(env.V, f.a),
      slip: false, q: [0, 0, 0], skid: false
    }));
    const events = [];
    let rocking = false;
    let lastViolation = null;
    let refresh = 0;

    for (let iter = 0; iter < 64; iter++) {
      // sticking pads also resist twist about the surface normal (finite pad area, kt·r_pad²),
      // so a single sticking foot still fixes the yaw; slipping feet carry exactly μ(n + F_a)
      const contacts = active.map((c) => ({
        r: [c.x, c.y, -ROBOT.h], kx: c.slip ? 0 : ROBOT.kt, ky: c.slip ? 0 : ROBOT.kt, kz: ROBOT.kn,
        kr: c.slip ? 0 : ROBOT.kt * ROBOT.padR * ROBOT.padR, q: c.q
      }));
      const F = active.length ? equilibrium(contacts, W) : null;
      if (!F) {
        // A mechanism: fewer than three non-collinear supports, or no tangential stiffness left.
        if (cosb > 0.02 && !sparesAdded && spares.length) {
          // gravity presses the robot onto the surface: it rocks onto its raised feet,
          // which touch down as passive (non-adhesive, push-only) contacts
          sparesAdded = true;
          for (const sp of spares) active.push({ leg: sp.leg, x: sp.x, y: sp.y, Pn: 0, Fa: 0, slip: false, q: [0, 0, 0], skid: true });
          rocking = true;
          continue;
        }
        const mode = lastViolation && lastViolation.type === 'slip' ? 'slide' : 'fall';
        return { ok: false, mode, cause: lastViolation, events, forces: [], rocking };
      }
      // check limits: detachment first (the worst one), then slip
      let worst = null;
      active.forEach((c, i) => {
        const n = F[i][2];
        if (n < -c.Pn - tol) {
          const excess = (-n - c.Pn);
          if (!worst || excess > worst.excess) worst = { i, type: 'detach', excess, n, cap: c.Pn };
        }
      });
      if (worst) {
        const c = active[worst.i];
        const ev = { type: 'detach', leg: c.leg, pull: -worst.n, cap: worst.cap, skid: c.skid };
        if (!c.skid) { events.push(ev); lastViolation = ev; }
        active.splice(worst.i, 1);
        continue;
      }
      let slipWorst = null;
      active.forEach((c, i) => {
        if (c.slip) return;
        const n = F[i][2], t = Math.hypot(F[i][0], F[i][1]);
        const cap = env.mu * Math.max(0, n + c.Fa);
        if (t > cap + tol) {
          const excess = t - cap;
          if (!slipWorst || excess > slipWorst.excess) slipWorst = { i, excess, t, cap, n, dir: [F[i][0] / t, F[i][1] / t] };
        }
      });
      if (slipWorst) {
        const c = active[slipWorst.i];
        const ev = { type: 'slip', leg: c.leg, shear: slipWorst.t, cap: slipWorst.cap, n: slipWorst.n, Fa: c.Fa, skid: c.skid };
        events.push(ev); lastViolation = ev;
        c.slip = true;
        c.dir = slipWorst.dir;
        // kinetic friction at the limit, along the previous shear direction; its magnitude
        // depends on n, so it is refreshed below until consistent
        c.q = [slipWorst.cap * slipWorst.dir[0], slipWorst.cap * slipWorst.dir[1], 0];
        continue;
      }
      // refresh slipping feet so their friction matches μ(n + F_a) for the current n
      let changed = false;
      active.forEach((c, i) => {
        if (!c.slip) return;
        const cap = env.mu * Math.max(0, F[i][2] + c.Fa);
        const qn = [cap * c.dir[0], cap * c.dir[1], 0];
        if (Math.abs(qn[0] - c.q[0]) + Math.abs(qn[1] - c.q[1]) > 1e-12) { c.q = qn; changed = true; }
      });
      if (changed) { if (++refresh < 400) { iter--; continue; } }
      // every foot slipping: the friction available is used up and the robot slides
      const real = active.filter((c) => !c.skid);
      if (real.length && real.every((c) => c.slip)) {
        return { ok: false, mode: 'slide', cause: lastViolation, events, forces: [], rocking };
      }
      if (active.filter((c) => !c.skid).length === 0) {
        // no foot of the stance set holds on any more
        return { ok: false, mode: lastViolation && lastViolation.type === 'slip' ? 'slide' : 'fall', cause: lastViolation, events, forces: [], rocking };
      }
      const forces = active.map((c, i) => {
        const n = F[i][2], tx = F[i][0], ty = F[i][1], t = Math.hypot(tx, ty);
        return {
          leg: c.leg, skid: c.skid, n, tx, ty, t, mz: F[i].mz, Pn: c.Pn, Fa: c.Fa,
          cap: env.mu * Math.max(0, n + c.Fa), state: c.slip ? 'slip' : 'stick'
        };
      });
      return { ok: true, forces, events, rocking };
    }
    return { ok: false, mode: 'fall', cause: lastViolation, events, forces: [], rocking };
  }

  /* ---------------- gait & simulation ---------------- */

  function cyclicIn(p, a, b) { // is phase p within [a, b) on the unit circle (b may exceed 1 or a be negative)
    const L = b - a;
    if (L <= 0) return false;
    if (L >= 1) return true;
    const q = ((p - a) % 1 + 1) % 1;
    return q < L;
  }

  /**
   * params: { beta(rad), mu, V, f (Hz), D (duty factor), psi[4], lead (fraction, >0 = switch off
   *           before lift-off), lag (fraction after touchdown), alwaysOn (bool), goal (m) }
   */
  function initState(params) {
    const st = { t: 0, phase: 0, x: 0, failed: null, done: false, rocking: false, events: [], stalled: 0, feet: [] };
    for (let i = 0; i < 4; i++) {
      const p = ((0 - params.psi[i]) % 1 + 1) % 1;
      const rel = p < params.D ? ROBOT.s / 2 - (ROBOT.s * p) / params.D : -ROBOT.s / 2;
      const cmd = adhesionCommand(params, p);
      st.feet.push({
        stance: true, stuck: false, detached: false, worldX: LEGS[i].x + rel,
        a: params.V > 0 ? 1 : 0, cmd, swingFrom: 0, swingT0: 0, lastP: p, liftT: null
      });
    }
    st.statics = contactStatics(stanceList(st), envOf(params), spareList(st, params));
    if (!st.statics.ok) st.failed = describeFailure(st.statics, params, st);
    return st;
  }
  function adhesionCommand(params, p) {
    if (params.V <= 0) return false;
    if (params.alwaysOn) return true;
    return cyclicIn(p, params.lag, params.D - params.lead);
  }
  const envOf = (params) => ({ beta: params.beta, mu: params.mu, V: params.V });
  function stanceList(st) {
    const out = [];
    st.feet.forEach((f, i) => {
      if (f.stance && !f.detached) out.push({ leg: LEGS[i].id, x: f.worldX - st.x, y: LEGS[i].y, a: f.a });
    });
    return out;
  }
  function spareList(st, params) {
    const out = [];
    st.feet.forEach((f, i) => {
      if (!f.stance || f.detached) out.push({ leg: LEGS[i].id, x: LEGS[i].x + footPose(st, params, i).rel, y: LEGS[i].y });
    });
    return out;
  }

  /** Advance the simulation by dt (s). Mutates and returns st. */
  function step(st, params, dt) {
    if (st.failed || st.done) return st;
    if (params.V > ADH.Vbd) {
      st.failed = { mode: 'breakdown', text: 'Dielectric breakdown: ' + Math.round(params.V) + ' V exceeds the ~' + ADH.Vbd + ' V a 12.5 µm polyimide film can hold. The pads are destroyed.' };
      return st;
    }
    const T = 1 / params.f;
    const t1 = st.t + dt;
    const phase1 = st.phase + dt / T;
    const decay = Math.exp(-dt / ADH.tau);
    const vCmd = ROBOT.s / (params.D * T);

    // 1. adhesion dynamics and leg state machine
    st.feet.forEach((f, i) => {
      const p = ((phase1 - params.psi[i]) % 1 + 1) % 1;
      const wrapped = p < f.lastP; // passed touchdown (phase 0)
      const schedStance = p < params.D;
      f.cmd = adhesionCommand(params, p);
      f.a = (f.cmd ? 1 : 0) + (f.a - (f.cmd ? 1 : 0)) * decay;

      if (f.stance) {
        if (!schedStance || (f.stuck)) {
          // time to lift: possible only if the leg can overcome the remaining pull-off capacity
          if (pullCap(params.V, f.a) < ADH.Flift || f.detached) {
            if (f.stuck) st.events.push({ t: t1, type: 'released', leg: LEGS[i].id });
            f.stance = false; f.stuck = false; f.detached = false;
            f.swingFrom = f.worldX - st.x - LEGS[i].x; f.swingT0 = t1; f.swingP0 = p;
          } else if (!f.stuck) {
            f.stuck = true;
            st.events.push({ t: t1, type: 'stuck', leg: LEGS[i].id, cap: pullCap(params.V, f.a) });
          }
        }
        if (f.stuck && wrapped) {
          // still stuck when its next stance begins: the step is lost
          f.stuck = false;
        }
      } else if (wrapped || schedStance) {
        // touchdown wherever the swing has carried the foot (front of the sweep if there was time)
        const rel = footPose(st, params, i).rel;
        if (rel < ROBOT.s / 2 - 1e-6) st.events.push({ t: t1, type: 'short', leg: LEGS[i].id, rel });
        f.stance = true; f.detached = false; f.stuck = false;
        f.worldX = st.x + LEGS[i].x + rel;
      }
      f.lastP = p;
    });

    // 2. body advance, limited by the leg workspace of every planted foot
    // the stance legs propel the body; with no planted foot there is nothing to push against
    const planted = st.feet.some((f) => f.stance && !f.detached);
    let dx = planted ? vCmd * dt : 0;
    let limited = false;
    st.feet.forEach((f, i) => {
      if (!f.stance || f.detached) return;
      const room = f.worldX - st.x - LEGS[i].x + ROBOT.s / 2 + ROBOT.reachMargin;
      if (room < dx) { dx = Math.max(0, room); limited = true; }
    });
    if (limited) st.stalled += dt;
    st.x += dx;

    // 3. statics with the new configuration
    // a detached foot that is still scheduled for stance re-engages when its pad is charged
    // again (electrostatic re-attachment) or when gravity presses the robot onto the surface
    st.feet.forEach((f) => { if (f.stance && f.detached && (f.a >= 0.9 || Math.cos(params.beta) > 0.02)) f.detached = false; });
    const res = contactStatics(stanceList(st), envOf(params), spareList(st, params));
    for (const ev of res.events) {
      if (ev.type === 'detach' && !ev.skid) {
        const idx = LEGS.findIndex((l) => l.id === ev.leg);
        if (idx >= 0) st.feet[idx].detached = true;
      }
    }
    st.statics = res;
    st.rocking = res.rocking;
    if (res.events.length) {
      for (const ev of res.events) {
        const last = st.events[st.events.length - 1];
        if (!last || last.type !== ev.type || last.leg !== ev.leg || t1 - last.t > 0.05) st.events.push(Object.assign({ t: t1 }, ev));
      }
    }
    if (st.events.length > 400) st.events.splice(0, st.events.length - 400);
    st.t = t1; st.phase = phase1;
    if (!res.ok) { st.failed = describeFailure(res, params, st); return st; }
    if (params.goal && st.x >= params.goal) st.done = true;
    return st;
  }

  const mN = (F) => (F * 1e3).toFixed(1) + ' mN';
  function describeFailure(res, params, st) {
    const c = res.cause;
    let text;
    if (res.mode === 'slide') {
      text = 'The robot slid down the surface. ' + (c && c.type === 'slip'
        ? c.leg + ' needed ' + mN(c.shear) + ' of shear but friction could supply only μ(N + F_a) = ' + params.mu.toFixed(2) + ' × (' + mN(c.n) + ' + ' + mN(c.Fa) + ') = ' + mN(c.cap) + ', and the other feet could not take up the load.'
        : 'The feet could not provide enough tangential force.');
    } else if (c && c.type === 'detach' && c.cap < 5e-5) {
      text = 'The robot fell off. ' + c.leg + '\u2019s pad was switched off at that moment, so it could not pull at all, and the remaining attached feet could not balance the body\u2019s weight and moments. Check when each pad switches off and on relative to its swing.';
    } else if (c && c.type === 'detach') {
      text = 'The robot fell off. ' + c.leg + ' was pulled off the surface: the load needed ' + mN(c.pull) + ' of pull, but its pad could hold only ' + mN(c.cap) + ' at the current charge and ' + Math.round(params.V) + ' V. The remaining feet could not balance the body’s weight and moments.';
    } else if (c && c.type === 'slip') {
      text = 'The robot fell. ' + c.leg + ' slipped (shear ' + mN(c.shear) + ' > capacity ' + mN(c.cap) + ') and the remaining support could not balance the moments.';
    } else if (c && c.type === 'tip') {
      text = 'The robot tipped over: its weight acted outside the support of the feet on the surface.';
    } else {
      const n = st ? st.feet.filter((f) => f.stance && !f.detached).length : 0;
      text = 'The robot fell: only ' + n + (n === 1 ? ' foot was' : ' feet were') + ' holding on. Two point contacts cannot resist a moment about the line through them, and nothing presses the robot onto this surface.';
    }
    return { mode: res.mode, cause: c, text };
  }

  /** foot pose relative to its nominal hip position, for drawing: {rel (m, along x), z (m, lift)} */
  function footPose(st, params, i) {
    const f = st.feet[i];
    if (f.stance) return { rel: f.worldX - st.x - LEGS[i].x, z: 0 };
    const p = ((st.phase - params.psi[i]) % 1 + 1) % 1;
    const p0 = f.swingP0 == null ? params.D : f.swingP0;
    const span = (1 - p0 + 1) % 1 || 1;
    const u = Math.min(1, Math.max(0, (((p - p0) % 1 + 1) % 1) / span));
    // the foot travels forward at most at the leg's swing speed
    const rel = Math.min(ROBOT.s / 2, f.swingFrom + ROBOT.vSwing * Math.max(0, st.t - f.swingT0));
    return { rel, z: ROBOT.lift * Math.sin(Math.PI * u) };
  }

  /** stance count over one cycle for a gait (diagnostic) */
  function minStance(psi, D, samples) {
    samples = samples || 400;
    let m = 4;
    for (let k = 0; k < samples; k++) {
      const ph = k / samples;
      let n = 0;
      for (let i = 0; i < 4; i++) { const p = ((ph - psi[i]) % 1 + 1) % 1; if (p < D) n++; }
      m = Math.min(m, n);
    }
    return m;
  }

  return {
    G, DEG, ROBOT, ADH, LEGS, GAITS, psiFromOrder, pullCap, clampForce, releaseDelay, gravity,
    equilibrium, contactStatics, cyclicIn, footPose, adhesionCommand, initState, step, minStance, describeFailure, solveLinear, cross
  };
});
