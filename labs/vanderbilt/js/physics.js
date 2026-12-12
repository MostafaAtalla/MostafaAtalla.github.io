/*
 * The Friction Detective — exact rotor spin-down physics.
 *
 * Model (after the drive is disconnected, no applied torque):
 *
 *     J dω/dt = −b ω − T_c sgn(ω)        for ω ≠ 0
 *     ω ≡ 0                              once ω reaches 0 (friction holds the rotor)
 *
 * With k = b/J [1/s] and a = T_c/J [rad/s²] and ω(0) = ω0 > 0, θ(0) = 0:
 *
 *     ω(t) = ω0 e^{−kt} − a (1 − e^{−kt})/k
 *     θ(t) = ω0 (1 − e^{−kt})/k − a (kt − 1 + e^{−kt})/k²
 *     t*   = ln(1 + k ω0 / a) / k                 (time at which ω reaches 0)
 *
 * Every expression is evaluated through φ1(x) = (1 − e^{−x})/x and
 * φ2(x) = (x − 1 + e^{−x})/x², with series near x = 0, so the pure-Coulomb
 * limit (k → 0) and the pure-viscous limit (a → 0) are exact rather than
 * special-cased approximations, and there is no catastrophic cancellation.
 *
 * No time stepping is used, so the stop event at t* is located exactly and the
 * velocity can neither chatter around zero nor change sign.
 *
 * UMD wrapper: works as a browser global (FDPhysics) and as a Node module.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.FDPhysics = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const TWO_PI = 2 * Math.PI;
  const RPM = TWO_PI / 60; // rad/s per rpm

  /* φ1(x) = (1 − e^{−x})/x, accurate for all x ≥ 0 (φ1(0) = 1). */
  function phi1(x) {
    if (x < 1e-4) return 1 - x / 2 + (x * x) / 6 - (x * x * x) / 24;
    return -Math.expm1(-x) / x;
  }

  /* φ2(x) = (x − 1 + e^{−x})/x², accurate for all x ≥ 0 (φ2(0) = 1/2). */
  function phi2(x) {
    if (x < 1e-2) {
      // Taylor series: Σ (−x)^n / (n+2)!
      let term = 0.5, sum = 0.5;
      for (let n = 1; n < 9; n++) {
        term *= -x / (n + 2);
        sum += term;
      }
      return sum;
    }
    return (x + Math.expm1(-x)) / (x * x);
  }

  /* ln(1 + y)/y, accurate near y = 0. */
  function log1pOverY(y) {
    if (y < 1e-8) return 1 - y / 2;
    return Math.log1p(y) / y;
  }

  /**
   * Build a coast-down solution.
   * @param {{J:number,b:number,Tc:number}} p  inertia [kg m²], viscous coefficient
   *        [N m s/rad], Coulomb torque [N m]; b, Tc ≥ 0, J > 0.
   * @param {number} w0  angular velocity at release [rad/s] (either sign).
   */
  function coast(p, w0) {
    if (!(p.J > 0)) throw new Error('inertia J must be positive');
    if (p.b < 0 || p.Tc < 0) throw new Error('b and Tc must be non-negative');
    const k = p.b / p.J;
    const a = p.Tc / p.J;
    const s = w0 < 0 ? -1 : 1; // the solution is odd in ω0
    const W = Math.abs(w0);

    let tStop;
    if (W === 0) tStop = 0;
    else if (a > 0) tStop = (W / a) * log1pOverY((k * W) / a);
    else tStop = Infinity; // pure viscous (or frictionless): ω → 0 only asymptotically

    // magnitude solution for t in [0, tStop]
    function wMag(t) {
      const x = k * t;
      return W * Math.exp(-x) - a * t * phi1(x);
    }
    function thMag(t) {
      const x = k * t;
      return W * t * phi1(x) - a * t * t * phi2(x);
    }

    const thetaStop = Number.isFinite(tStop)
      ? thMag(tStop)
      : (k > 0 ? W / k : Infinity); // viscous limit: θ∞ = ω0 J / b

    /** exact state at time t ≥ 0 after release */
    function state(t) {
      if (t <= 0) return { w: w0, theta: 0, alpha: -(s) * (k * W + (W > 0 ? a : 0)), stopped: W === 0 };
      if (t >= tStop) return { w: 0, theta: s * thetaStop, alpha: 0, stopped: true };
      const w = Math.max(0, wMag(t)); // guard against −0-level rounding just before t*
      return { w: s * w, theta: s * thMag(t), alpha: -s * (k * w + a), stopped: false };
    }

    /** time after which the remaining travel is below tolRad (for animation/recording) */
    function timeToWithin(tolRad) {
      if (Number.isFinite(tStop)) return tStop;
      if (!(k > 0)) return Infinity;
      // pure viscous: remaining travel = ω(t)/k = (W/k) e^{−kt}
      const r = W / k;
      return r <= tolRad ? 0 : Math.log(r / tolRad) / k;
    }

    return { k, a, w0, tStop, thetaStop: s * thetaStop, state, timeToWithin };
  }

  /** Coast angle [rad] for release speed w0 — the quantity a mission controls. */
  function coastAngle(p, w0) {
    return coast(p, w0).thetaStop;
  }

  /**
   * Energy audit for a released rotor (used by validation): kinetic energy at
   * release versus work dissipated by viscous and Coulomb friction.
   */
  function energyAudit(p, w0, n) {
    const c = coast(p, w0);
    const T = Number.isFinite(c.tStop) ? c.tStop : c.timeToWithin(1e-12);
    n = n || 20000;
    // composite Simpson on ∫ b ω² dt
    const h = T / n;
    let sum = 0;
    for (let i = 0; i <= n; i++) {
      const w = c.state(i * h).w;
      const f = p.b * w * w;
      sum += (i === 0 || i === n) ? f : (i % 2 ? 4 * f : 2 * f);
    }
    const viscous = (sum * h) / 3;
    const coulomb = p.Tc * Math.abs(c.state(T).theta);
    return { kinetic: 0.5 * p.J * w0 * w0, viscous, coulomb };
  }

  /* Drive (spin-up) phase: the bench speed controller ramps the rotor to the
   * commanded speed along a smoothstep profile, ω = ω0(3u² − 2u³), u = t/T, and then
   * holds ω0 exactly. Only used to animate the bench before release; it carries no
   * information about the friction parameters (the controller supplies whatever
   * torque the friction demands). */
  function driveSpeed(t, w0, T) {
    if (t <= 0) return 0;
    if (t >= T) return w0;
    const u = t / T;
    return w0 * u * u * (3 - 2 * u);
  }
  function driveAngle(t, w0, T) {
    if (t <= 0) return 0;
    if (t >= T) return w0 * (t - T / 2);
    const u = t / T;
    return w0 * T * (u * u * u - 0.5 * u * u * u * u);
  }

  return { TWO_PI, RPM, phi1, phi2, log1pOverY, coast, coastAngle, energyAudit, driveSpeed, driveAngle };
});
