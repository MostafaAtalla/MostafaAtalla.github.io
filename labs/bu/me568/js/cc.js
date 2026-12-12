/*
 * Bend to Reach — planar constant-curvature (CC) model of a tendon-driven finger.
 *
 * Idealisation (docs/MODEL.md): an inextensible backbone of length L is bent into
 * a single circular arc by a tendon that is guided continuously at a constant
 * offset d on the concave side. Shortening the tendon by Δl gives
 *
 *     θ = Δl / d,   κ = θ / L,   R = 1/κ
 *
 * Backbone (base at the origin, initially along +x, bending towards +y):
 *     φ(s) = κ s
 *     x(s) = sin(κs)/κ = s·sinc(κs)
 *     y(s) = (1 − cos κs)/κ = s·(κs/2)·sinc²(κs/2)
 * evaluated through sinc() with a Taylor series near 0, so the straight
 * configuration (κ → 0) is exact and free of 0/0.
 *
 * Units: SI internally (m, rad). UMD: browser global CC or Node module.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CC = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /** sinc(u) = sin(u)/u, accurate for all u (sinc(0) = 1) */
  function sinc(u) {
    const a = Math.abs(u);
    if (a < 1e-4) { const u2 = u * u; return 1 - u2 / 6 + (u2 * u2) / 120; }
    return Math.sin(u) / u;
  }

  /** point on the backbone at arc length s for curvature kappa: {x, y, phi} */
  function backbone(kappa, s) {
    const u = kappa * s;
    const h = sinc(u / 2);
    return { x: s * sinc(u), y: s * (u / 2) * h * h, phi: u };
  }

  /** bending angle from tendon shortening (ideal, continuously guided tendon) */
  const bendAngle = (dl, d) => dl / d;

  /**
   * Full configuration of a finger.
   * design: { L, d, w } (backbone length, tendon offset, finger thickness, m)
   * dl: tendon shortening (m, ≥ 0)
   */
  function pose(design, dl) {
    const theta = bendAngle(dl, design.d);
    const kappa = theta / design.L;
    const tip = backbone(kappa, design.L);
    return { theta, kappa, R: kappa > 0 ? 1 / kappa : Infinity, tip: { x: tip.x, y: tip.y, phi: theta } };
  }

  /** sample the backbone and an offset curve (offset > 0 towards the concave side) */
  function curve(design, dl, offset, n) {
    n = n || 64;
    const kappa = bendAngle(dl, design.d) / design.L;
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const s = (design.L * i) / n;
      const b = backbone(kappa, s);
      // unit normal towards the centre of curvature: (−sin φ, cos φ)
      pts.push([b.x - offset * Math.sin(b.phi), b.y + offset * Math.cos(b.phi)]);
    }
    return pts;
  }

  /** tendon length along the backbone at offset d: L − dθ (inside the arc) */
  const tendonLength = (design, dl) => design.L - design.d * bendAngle(dl, design.d);

  /* ---------------- geometric limits ---------------- */
  const PALM = { x0: -0.025, x1: 0, y0: -0.012, y1: 0.012 }; // finger mount (palm) block

  function distToRect(px, py, r) {
    const dx = Math.max(r.x0 - px, 0, px - r.x1);
    const dy = Math.max(r.y0 - py, 0, py - r.y1);
    return Math.hypot(dx, dy);
  }

  /**
   * Constraint check for a configuration.
   * Returns { ok, reason, detail } with reason ∈
   *   'fold'  — the inner surface would close on itself (R < w/2): the CC body is no longer valid;
   *   'palm'  — the finger body would pass through its own mount;
   *   null    — admissible.
   */
  function check(design, dl) {
    const p = pose(design, dl);
    const half = design.w / 2;
    if (p.kappa * half > 1 + 1e-12) return { ok: false, reason: 'fold', detail: { R: p.R, half } };
    const n = 160;
    for (let i = 0; i <= n; i++) {
      const s = (design.L * i) / n;
      if (s < design.w) continue; // the root is attached to the palm face
      const b = backbone(p.kappa, s);
      if (distToRect(b.x, b.y, PALM) < half - 1e-9) return { ok: false, reason: 'palm', detail: { s, x: b.x, y: b.y } };
    }
    return { ok: true, reason: null };
  }

  /** largest admissible shortening in [0, dlMax] (bisection on the first violation) */
  function maxAdmissible(design, dlMax) {
    if (check(design, dlMax).ok) return dlMax;
    // the admissible set is an interval [0, dl*): find dl*
    let lo = 0, hi = dlMax;
    for (let i = 0; i < 60; i++) {
      const mid = 0.5 * (lo + hi);
      if (check(design, mid).ok) lo = mid; else hi = mid;
    }
    return lo;
  }

  /* ---------------- targets ---------------- */
  const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  /** does a tip pose satisfy a target {x, y, phi?, tolPos, tolAng?} */
  function hits(tip, target) {
    const e = Math.hypot(tip.x - target.x, tip.y - target.y);
    const okPos = e <= target.tolPos;
    let ea = 0, okAng = true;
    if (target.phi != null) { ea = Math.abs(wrapPi(tip.phi - target.phi)); okAng = ea <= target.tolAng; }
    return { ok: okPos && okAng, ePos: e, eAng: ea };
  }

  /** a target pose that lies exactly on the arc of a finger of length L bent by theta */
  function poseOnArc(L, theta) {
    const b = backbone(theta / L, L);
    return { x: b.x, y: b.y, phi: theta };
  }

  /**
   * Can a fixed design reach a target with an actuator of given stroke and step?
   * Enumerates every actuator step — used only to judge "impossible" declarations
   * and in the tests; it is never shown to the student as a solution.
   * Returns { feasible, k, dl, reasons:[...] } where reasons explain infeasibility.
   */
  function reachable(design, act, target) {
    const kmax = Math.floor(act.stroke / act.step + 1e-9);
    let best = null;
    const reasons = new Set();
    for (let k = 0; k <= kmax; k++) {
      const dl = k * act.step;
      const p = pose(design, dl);
      const h = hits(p.tip, target);
      if (!best || h.ePos + 0.01 * h.eAng < best.score) best = { score: h.ePos + 0.01 * h.eAng, k, dl, h };
      if (h.ok) {
        const c = check(design, dl);
        if (c.ok) return { feasible: true, k, dl, reasons: [] };
        reasons.add(c.reason);
      }
    }
    // diagnose: what would it take with an unlimited, continuous actuator?
    const diag = diagnose(design, target, act);
    diag.forEach((r) => reasons.add(r));
    return { feasible: false, best, reasons: Array.from(reasons) };
  }

  /** Why is a target out of reach for this design? (independent of the actuator resolution) */
  function diagnose(design, target, act) {
    const out = [];
    if (target.y < -1e-9) { out.push('direction'); return out; }
    // the unique arc through the target position: tan(θ/2) = y/x, L = |p| (θ/2)/sin(θ/2)
    const th = 2 * Math.atan2(target.y, target.x);
    const chord = Math.hypot(target.x, target.y);
    const Lneed = th > 0 ? (chord * (th / 2)) / Math.sin(th / 2) : chord;
    if (target.phi != null && Math.abs(wrapPi(th - target.phi)) > target.tolAng + 1e-9) out.push('orientation');
    if (Math.abs(Lneed - design.L) > target.tolPos) out.push('length');
    const dlNeed = th * design.d;
    if (act && dlNeed > act.stroke + act.step / 2) out.push('stroke');
    if (act && act.step / design.d > 2 * (target.tolAng || Infinity)) out.push('resolution');
    const c = check({ L: Lneed, d: design.d, w: design.w }, th * design.d);
    if (!c.ok) out.push(c.reason);
    return out;
  }

  return { sinc, backbone, bendAngle, pose, curve, tendonLength, check, maxAdmissible, hits, poseOnArc, reachable, diagnose, PALM, wrapPi };
});
