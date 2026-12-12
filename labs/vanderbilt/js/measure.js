/*
 * The Friction Detective — synthetic instruments.
 *
 * Three kinds of quantity are kept strictly apart in this program:
 *   1. exact simulated state   — FDPhysics.coast(...).state(t); drives the animation only;
 *   2. synthetic measurement   — produced here from the exact state by explicit sensor models;
 *   3. student model prediction — FDPhysics evaluated with the student's own parameters.
 * Plots show only (2) and (3).
 *
 * Sensor models (stated in docs/MODEL.md):
 *   tachometer : ω_m = Q_q( ω + n ),  n ~ N(0, σ²), Q_q = uniform quantiser (ADC LSB q)
 *   encoder    : θ_m = r·⌊(θ + φ)/r⌋ − r·⌊φ/r⌋, r = 2π/CPR, φ = unknown mount phase
 * Sampling is synchronous at fs. Recording starts tPre before release and stops
 * when the encoder has not changed for `quiet` seconds, or at tMax.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FDMeasure = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* Deterministic PRNG (mulberry32) so a run is reproducible from its seed. */
  function rng(seed) {
    let s = seed >>> 0;
    const next = function () {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    let spare = null;
    next.gauss = function () {
      if (spare !== null) { const v = spare; spare = null; return v; }
      let u = 0, v = 0;
      while (u <= 1e-300) u = next();
      v = next();
      const r = Math.sqrt(-2 * Math.log(u));
      spare = r * Math.sin(2 * Math.PI * v);
      return r * Math.cos(2 * Math.PI * v);
    };
    next.uniform = function (lo, hi) { return lo + (hi - lo) * next(); };
    return next;
  }

  /* string → 32-bit seed */
  function hashSeed(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return h >>> 0;
  }

  const DEFAULT_SENSORS = {
    fs: 100,          // Hz, synchronous sampling
    tPre: 0.5,        // s recorded before release (rotor held at commanded speed)
    tMax: 16,         // s recording limit after release
    quiet: 0.6,       // s without an encoder count ⇒ "at rest", stop recording
    tach: { sigma: 0.06, lsb: 0.05 }, // rad/s
    encoderCPR: 2000  // counts per revolution
  };

  /**
   * Record one spin-down.
   * @param {object} sol   FDPhysics.coast(...) solution (exact state source)
   * @param {object} sens  sensor configuration (DEFAULT_SENSORS shape; tach may be null)
   * @param {number} seed  noise seed
   * @returns {{t:number[], w:(number[]|null), theta:number[], tEnd:number, sensors:object}}
   */
  function record(sol, sens, seed) {
    sens = Object.assign({}, DEFAULT_SENSORS, sens || {});
    const R = rng(seed);
    const dt = 1 / sens.fs;
    const r = (2 * Math.PI) / sens.encoderCPR;
    const phase = R.uniform(0, r);
    const offset = r * Math.floor(phase / r);
    const enc = (th) => r * Math.floor((th + phase) / r) - offset;

    const t = [], w = sens.tach ? [] : null, theta = [];
    const nPre = Math.round(sens.tPre * sens.fs);
    // before release the speed loop holds ω0; θ is negative (angle measured from release)
    for (let i = -nPre; ; i++) {
      const ti = i * dt;
      let wi, thi;
      if (ti < 0) { wi = sol.w0; thi = sol.w0 * ti; }
      else { const st = sol.state(ti); wi = st.w; thi = st.theta; }
      t.push(+ti.toFixed(6));
      theta.push(enc(thi));
      if (w) {
        const noisy = wi + sens.tach.sigma * R.gauss();
        w.push(sens.tach.lsb * Math.round(noisy / sens.tach.lsb));
      }
      if (ti >= 0) {
        // stop when the encoder has been silent for `quiet` seconds, or at tMax
        const nq = Math.round(sens.quiet * sens.fs);
        const L = theta.length;
        if (L > nq + nPre && theta[L - 1] === theta[L - 1 - nq] && ti > sens.quiet) break;
        if (ti >= sens.tMax) break;
      }
    }
    return { t, w, theta, tEnd: t[t.length - 1], sensors: sens };
  }

  /* Savitzky–Golay (quadratic) derivative estimates on uniformly sampled data.
   * Returns first derivative (and second if requested) at every sample; ends use
   * shrinking symmetric windows. Used only to build the deceleration–speed
   * instrument plot from measured data. */
  function sgDerivatives(y, dt, half) {
    const n = y.length, d1 = new Array(n).fill(NaN), d2 = new Array(n).fill(NaN);
    for (let i = 0; i < n; i++) {
      const m = Math.min(half, i, n - 1 - i);
      if (m < 2) continue;
      // least-squares quadratic on j = −m..m: y ≈ c0 + c1 j + c2 j²
      let S2 = 0, S4 = 0, Sy = 0, Sjy = 0, Sj2y = 0;
      const N = 2 * m + 1;
      for (let j = -m; j <= m; j++) {
        const v = y[i + j], j2 = j * j;
        S2 += j2; S4 += j2 * j2; Sy += v; Sjy += j * v; Sj2y += j2 * v;
      }
      const c1 = Sjy / S2;
      const c2 = (N * Sj2y - S2 * Sy) / (N * S4 - S2 * S2);
      d1[i] = c1 / dt;
      d2[i] = (2 * c2) / (dt * dt);
    }
    return { d1, d2 };
  }

  /**
   * Deceleration–speed points from a recording (the "α–ω instrument").
   * Uses the tachometer if present, otherwise differentiates the encoder twice.
   * Only samples after release while the rotor is clearly moving are returned.
   */
  function accelSpeedPoints(rec) {
    const dt = 1 / rec.sensors.fs;
    const i0 = rec.t.findIndex((x) => x >= 0);
    let wEst, aEst;
    if (rec.w) {
      const sg = sgDerivatives(rec.w, dt, 12);
      const sm = smooth(rec.w, 6);
      wEst = sm; aEst = sg.d1;
    } else {
      const sg = sgDerivatives(rec.theta, dt, 15);
      wEst = sg.d1; aEst = sg.d2;
    }
    // last moving sample: last encoder change
    let iLast = rec.theta.length - 1;
    while (iLast > 0 && rec.theta[iLast] === rec.theta[iLast - 1]) iLast--;
    const pts = [];
    const margin = rec.w ? 12 : 15;
    for (let i = i0 + margin; i < iLast - margin; i++) {
      if (Number.isFinite(aEst[i]) && Number.isFinite(wEst[i])) pts.push([wEst[i], aEst[i]]);
    }
    return pts;
  }

  function smooth(y, half) {
    const n = y.length, out = new Array(n);
    for (let i = 0; i < n; i++) {
      const m = Math.min(half, i, n - 1 - i);
      let s = 0;
      for (let j = -m; j <= m; j++) s += y[i + j];
      out[i] = s / (2 * m + 1);
    }
    return out;
  }

  /** Final resting coast angle as the encoder reports it (last sample). */
  function measuredCoast(rec) { return rec.theta[rec.theta.length - 1]; }

  return { rng, hashSeed, DEFAULT_SENSORS, record, sgDerivatives, accelSpeedPoints, smooth, measuredCoast };
});
