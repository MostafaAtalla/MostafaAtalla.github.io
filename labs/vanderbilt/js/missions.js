/*
 * The Friction Detective — mission definitions and hidden rotor generation.
 * Unknown parameters are drawn from a per-student seed, so neighbouring
 * students hold different rotors; the UI never displays them.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./physics.js'), require('./measure.js'));
  else root.FDMissions = factory(root.FDPhysics, root.FDMeasure);
})(typeof self !== 'undefined' ? self : this, function (P, M) {
  'use strict';

  const DEG = Math.PI / 180;

  function diskInertia(rho, R, h) {
    const m = rho * Math.PI * R * R * h;
    return { m, J: 0.5 * m * R * R };
  }

  const HUB_J = 4.0e-6; // motor rotor + hub + encoder disc [kg m²], stated to students
  const AL = diskInertia(2700, 0.050, 0.008); // aluminium flywheel, Missions 1–3
  const ST = diskInertia(7850, 0.040, 0.012); // steel flywheel, Mission 4

  const SPEED_LIMITS = [30, 240]; // rpm, bench speed controller range

  const MISSIONS = [
    {
      id: 1,
      code: 'M1',
      title: 'The datasheet rotor',
      mechanism: 'viscous',
      tagline: 'Predict, then test, a purely viscous rotor.',
      brief:
        'This aluminium flywheel runs on an oil-damped bearing, so its friction torque is purely viscous: <i>T</i> = <i>b</i>ω. ' +
        'The supplier’s datasheet quotes <i>b</i>. Put the datasheet value into your model and <b>predict</b> before you spin. ' +
        'Then decide whether to trust the datasheet or your data.',
      goal: 'Stop the flywheel inside the target window with a single release.',
      J: AL.J + HUB_J,
      geometry: 'Aluminium disk, R = 50 mm, h = 8 mm (m = ' + AL.m.toFixed(3) + ' kg), plus hub 4.0×10⁻⁶ kg·m²',
      jGiven: true,
      sensors: { tach: true, encoder: true },
      tests: 3,
      shots: 3,
      windowDeg: 40,
      targetRpm: [80, 200],
      instruments: { semilog: true, accelSpeed: false },
      requirePrediction: true,
      structureLocked: 'viscous',
      hints: [
        'A purely viscous rotor obeys <i>J</i>ω̇ = −<i>b</i>ω. Which function changes at a rate proportional to its own value?',
        'Switch the ω axis to <b>log</b>. If the points fall on a straight line, its slope is −<i>b</i>/<i>J</i> = −1/τ. Use the two-point slope tool.',
        'Integrate once more: the total coast of a viscous rotor is θ<sub>∞</sub> = ω<sub>0</sub><i>J</i>/<i>b</i>. Coast grows in proportion to release speed.'
      ],
      explain: 'Why did the datasheet prediction miss, and what did the data say instead? How does the coast angle of this rotor scale with release speed, and why?',
      bench: 'On the haptic paddle (Lab 1), rotate the handle until the neoprene strip leaves the drive wheel, spin the wheel and record the spin-down. Plot ln ω against t: is it a straight line over the whole run, or only over part of it?',
      generate(seed) {
        const R = M.rng(seed ^ 0x1111);
        const tau = R.uniform(1.2, 2.0);
        const b = this.J / tau;
        const bias = R() < 0.5 ? R.uniform(0.72, 0.82) : R.uniform(1.2, 1.32);
        const datasheetB = +(b * bias).toPrecision(2);
        return { truth: { J: this.J, b, Tc: 0 }, datasheet: { b: datasheetB }, R };
      }
    },
    {
      id: 2,
      code: 'M2',
      title: 'The brake-pad rotor',
      mechanism: 'coulomb',
      tagline: 'Identify a friction law from how the rotor stops.',
      brief:
        'The oil bearing has been replaced and a felt pad now rubs on the rim. Nobody has told you what kind of friction that produces. ' +
        'Spin it, look at <b>how</b> it stops, and choose the model the evidence supports.',
      goal: 'Identify the friction law and its parameter, then stop the flywheel inside the target window.',
      J: AL.J + HUB_J,
      geometry: 'Aluminium disk, R = 50 mm, h = 8 mm (m = ' + AL.m.toFixed(3) + ' kg), plus hub 4.0×10⁻⁶ kg·m²',
      jGiven: true,
      sensors: { tach: true, encoder: true },
      tests: 3,
      shots: 3,
      windowDeg: 40,
      targetRpm: [70, 160],
      instruments: { semilog: true, accelSpeed: false },
      requirePrediction: false,
      structureLocked: null,
      hints: [
        'Compare with Mission 1. Is ln ω still a straight line? Does the rotor stop at a finite time, or does it creep towards rest?',
        'A constant friction torque gives <i>J</i>ω̇ = −<i>T</i><sub>c</sub>: ω falls along a straight line on the <b>linear</b> axis, with slope −<i>T</i><sub>c</sub>/<i>J</i>.',
        'Energy: ½<i>J</i>ω<sub>0</sub>² = <i>T</i><sub>c</sub>θ<sub>stop</sub>. What happens to the coast when the release speed doubles?'
      ],
      explain: 'Which feature of the data showed that this friction is not viscous? How does the coast scale with release speed, and why does linear scaling from a test run fail here?',
      bench: 'On the haptic paddle, a spin-down that ends abruptly rather than creeping to rest points to Coulomb friction (brushes, bearings, the drive contact). Find the last 20 % of your recorded spin-down: is ω(t) straight there?',
      generate(seed) {
        const R = M.rng(seed ^ 0x2222);
        const a = R.uniform(3.0, 5.5);
        return { truth: { J: this.J, b: 0, Tc: a * this.J }, R };
      }
    },
    {
      id: 3,
      code: 'M3',
      title: 'The motor rotor',
      mechanism: 'mixed',
      tagline: 'Separate two friction mechanisms acting at once.',
      brief:
        'This rotor has a greased bearing <b>and</b> brushes, like the DC motor on your paddle. ' +
        'Neither single-mechanism model will fit every run. A new instrument is on the bench: the <b>α–ω plot</b>, deceleration against speed, computed from the tachometer signal.',
      goal: 'Estimate both <i>b</i> and <i>T</i><sub>c</sub>, then stop the flywheel inside the target window.',
      J: AL.J + HUB_J,
      geometry: 'Aluminium disk, R = 50 mm, h = 8 mm (m = ' + AL.m.toFixed(3) + ' kg), plus hub 4.0×10⁻⁶ kg·m²',
      jGiven: true,
      sensors: { tach: true, encoder: true },
      tests: 4,
      shots: 3,
      windowDeg: 36,
      targetRpm: [90, 220],
      instruments: { semilog: true, accelSpeed: true },
      requirePrediction: false,
      structureLocked: null,
      hints: [
        'Straight on neither the linear nor the log plot? Then neither mechanism alone explains the data.',
        'The model <i>J</i>ω̇ = −<i>b</i>ω − <i>T</i><sub>c</sub> is a straight line on the α–ω plot: slope −<i>b</i>/<i>J</i>, intercept −<i>T</i><sub>c</sub>/<i>J</i>. Read both off the data.',
        'Check your model against runs at very different release speeds. Fast runs pin down <i>b</i>; the final second of every run pins down <i>T</i><sub>c</sub>.'
      ],
      explain: 'Which evidence separates b from Tc? In which part of a spin-down does each mechanism dominate, and how did that guide your choice of test speeds?',
      bench: 'This is the Lab 1 comparison in the original course: add Coulomb friction to the viscous-only model of your motor and compare both with the measured spin-down. Do the same on your paddle data, and report which fits the end of the run.',
      generate(seed) {
        const R = M.rng(seed ^ 0x3333);
        const k = R.uniform(0.30, 0.55);
        const ratio = R.uniform(0.7, 1.6); // b·ω_ref / Tc at ω_ref = 12 rad/s
        const a = (k * 12) / ratio;
        return { truth: { J: this.J, b: k * this.J, Tc: a * this.J }, R };
      }
    },
    {
      id: 4,
      code: 'M4',
      title: 'The unfamiliar rotor',
      mechanism: 'unknown',
      tagline: 'New flywheel, no tachometer, no hints about the friction.',
      brief:
        'A steel flywheel on an unknown bearing. The tachometer is broken: you only have the <b>encoder</b>. ' +
        'Work out the inertia from the geometry, choose your own experiments, and decide which friction model the evidence supports.',
      goal: 'Characterise the rotor with three spins, then stop it inside the target window.',
      J: ST.J + HUB_J,
      geometry: 'Steel disk (ρ = 7850 kg/m³), R = 40 mm, h = 12 mm, plus hub 4.0×10⁻⁶ kg·m²',
      jGiven: false,
      sensors: { tach: false, encoder: true },
      tests: 3,
      shots: 3,
      windowDeg: 36,
      targetRpm: [80, 220],
      instruments: { semilog: true, accelSpeed: true },
      requirePrediction: false,
      structureLocked: null,
      hints: [
        'Without a tachometer, the angle record is your primary measurement. The α–ω instrument differentiates it twice, so expect more scatter, especially at low speed.',
        'Compute <i>J</i> = ½<i>mR</i>² + <i>J</i><sub>hub</sub> with <i>m</i> = ρπ<i>R</i>²<i>h</i>.',
        'A spin-down only determines <i>b</i>/<i>J</i> and <i>T</i><sub>c</sub>/<i>J</i>. Your predictions depend only on these ratios, but the <i>b</i> and <i>T</i><sub>c</sub> you report also depend on <i>J</i>.'
      ],
      explain: 'State your model and its parameters with units, and the evidence for each. Which test speeds did you choose and why? What would you measure on the haptic paddle to check it?',
      bench: 'Lab 2 measures the paddle’s Coulomb friction and torque constant directly. Use your Lab 1 spin-down estimates as a prediction for those measurements before you make them.',
      generate(seed) {
        const R = M.rng(seed ^ 0x4444);
        const k = R.uniform(0.12, 0.35);
        const ratio = Math.exp(R.uniform(Math.log(0.35), Math.log(2.8)));
        const a = (k * 12) / ratio;
        return { truth: { J: this.J, b: k * this.J, Tc: a * this.J }, R };
      }
    }
  ];

  /**
   * Instantiate a mission for a seed: hidden truth, sensors and target window.
   * The window is placed around the coast of a randomly drawn release speed so it
   * is always reachable inside the speed controller's range.
   */
  function instantiate(id, seed) {
    const def = MISSIONS.find((m) => m.id === id);
    const g = def.generate(seed);
    const R = g.R;
    const rpmReq = R.uniform(def.targetRpm[0], def.targetRpm[1]);
    const centre = P.coastAngle(g.truth, rpmReq * P.RPM);
    const half = (def.windowDeg / 2) * DEG;
    const shift = R.uniform(-0.25, 0.25) * def.windowDeg * DEG;
    const target = { lo: centre - half + shift, hi: centre + half + shift };
    const sensors = Object.assign({}, M.DEFAULT_SENSORS, {
      tach: def.sensors.tach ? Object.assign({}, M.DEFAULT_SENSORS.tach) : null
    });
    return { def, seed, truth: g.truth, datasheet: g.datasheet || null, target, sensors, _rpmReq: rpmReq };
  }

  return { MISSIONS, instantiate, diskInertia, HUB_J, AL, ST, SPEED_LIMITS, DEG };
});
