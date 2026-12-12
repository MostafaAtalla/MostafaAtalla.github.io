/* Bend to Reach — missions (SI units). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./cc.js'));
  else root.B2RMissions = factory(root.CC);
})(typeof self !== 'undefined' ? self : this, function (CC) {
  'use strict';
  const mm = 1e-3, deg = Math.PI / 180;
  const W = 16 * mm;                       // finger thickness (fixed)
  const LIM = { L: [40 * mm, 130 * mm], d: [2 * mm, 7 * mm] }; // design bounds (d ≤ w/2 − 1 mm)
  const on = (Lmm, thDeg, extra) => Object.assign(CC.poseOnArc(Lmm * mm, thDeg * deg), extra || {});

  const M1 = {
    id: 1, code: 'M1', title: 'Discover bending', short: 'Discover',
    brief: 'Pull the tendon and watch the finger. Bring the fingertip into each glowing target.',
    design: { L: 90 * mm, d: 5 * mm, w: W },
    act: { stroke: 22 * mm, step: 0.1 * mm },
    targets: [35, 90, 150, 215].map((t, i) => on(90, t, { id: 'T' + (i + 1), tolPos: 4 * mm, phi: null }))
  };

  const M2 = {
    id: 2, code: 'M2', title: 'Predict the motion', short: 'Predict',
    brief: 'You are told the finger and the pull. Mark where the tip will end up and which way it will point, then test it.',
    tolPos: 6 * mm, tolAng: 12 * deg, pass: 4,
    rounds: [
      { L: 90, d: 5, dl: 7.85 },
      { L: 90, d: 5, dl: 15.7 },
      { L: 60, d: 5, dl: 7.85 },
      { L: 90, d: 2.5, dl: 7.85 },
      { L: 120, d: 6, dl: 6.3 }
    ].map((r) => ({ design: { L: r.L * mm, d: r.d * mm, w: W }, dl: r.dl * mm }))
  };

  const tol3 = { tolPos: 3 * mm, tolAng: 5 * deg };
  const M3 = {
    id: 3, code: 'M3', title: 'Design under constraints', short: 'Design',
    brief: 'Choose the finger length and tendon offset, then actuate. The tip must match position and direction, with a limited actuator.',
    rounds: [
      { name: 'Long reach', target: on(110, 60, tol3), act: { stroke: 12 * mm, step: 0.5 * mm } },
      { name: 'Hook', target: on(70, 180, tol3), act: { stroke: 10 * mm, step: 0.5 * mm } },
      { name: 'Curl past the palm', target: on(100, 270, tol3), act: { stroke: 20 * mm, step: 0.5 * mm } }
    ]
  };

  const M4 = {
    id: 4, code: 'M4', title: 'One finger, many tasks', short: 'Transfer',
    brief: 'Design one finger, commit to it, then serve every request without changing its geometry. Some requests cannot be met: say so, and say why.',
    act: { stroke: 22 * mm, step: 0.5 * mm },
    targets: [
      on(90, 45, Object.assign({ id: 'A', required: true }, tol3)),
      Object.assign({ id: 'D', x: 70 * mm, y: -25 * mm, phi: -40 * deg }, tol3),
      on(90, 120, Object.assign({ id: 'B', required: true }, tol3)),
      on(90, 160, Object.assign({ id: 'G' }, tol3)),
      Object.assign({ id: 'F', x: CC.poseOnArc(90 * mm, 90 * deg).x, y: CC.poseOnArc(90 * mm, 90 * deg).y, phi: 30 * deg }, tol3),
      on(90, 200, Object.assign({ id: 'C', required: true }, tol3)),
      on(90, 250, Object.assign({ id: 'H' }, tol3)),
      on(90, 300, Object.assign({ id: 'E' }, tol3))
    ]
  };

  const REASONS = {
    direction: 'needs bending away from the tendon',
    orientation: 'its direction does not match its position for a single arc',
    length: 'the finger is the wrong length for that point',
    stroke: 'not enough actuator stroke',
    resolution: 'the actuator steps are too coarse',
    palm: 'the finger would hit its own palm',
    fold: 'the inner surface would fold onto itself'
  };

  return { MISSIONS: [M1, M2, M3, M4], W, LIM, REASONS, mm, deg };
});
