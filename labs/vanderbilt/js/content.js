/* The Friction Detective — explanatory content (theory drawer and About dialog). */
(function (root) {
  'use strict';

  const THEORY = {
    common:
      '<p>After release the drive applies no torque. Newton’s second law for rotation about the shaft:</p>' +
      '<div class="eqb">J ω̇ = −T<sub>f</sub>(ω),&nbsp;&nbsp; θ̇ = ω</div>' +
      '<p>The friction torque <i>T</i><sub>f</sub> is the unknown. The test bench measures ω (tachometer) and θ (encoder) at 100 Hz.</p>',
    viscous:
      '<h4>Viscous friction, T<sub>f</sub> = bω</h4>' +
      '<div class="eqb">ω(t) = ω<sub>0</sub> e<sup>−t/τ</sup>,&nbsp; τ = J/b<br>θ(t) = ω<sub>0</sub>τ (1 − e<sup>−t/τ</sup>) → θ<sub>∞</sub> = ω<sub>0</sub>τ</div>' +
      '<p>A first-order system: ln ω falls linearly with slope −1/τ. In theory the rotor never quite stops, but it approaches a definite final angle.</p>',
    coulomb:
      '<h4>Coulomb friction, T<sub>f</sub> = T<sub>c</sub> sgn ω</h4>' +
      '<div class="eqb">ω(t) = ω<sub>0</sub> − (T<sub>c</sub>/J) t,&nbsp; stops at t* = Jω<sub>0</sub>/T<sub>c</sub><br>θ* = Jω<sub>0</sub>² / (2T<sub>c</sub>)</div>' +
      '<p>Constant deceleration and a definite stop. Once ω = 0, friction can supply whatever torque is needed (up to its static limit) to hold the rotor, so it stays at rest and does not reverse.</p>',
    mixed:
      '<h4>Both mechanisms, T<sub>f</sub> = bω + T<sub>c</sub> sgn ω</h4>' +
      '<div class="eqb">ω(t) = (ω<sub>0</sub> + T<sub>c</sub>/b) e<sup>−t/τ</sup> − T<sub>c</sub>/b<br>t* = τ ln(1 + bω<sub>0</sub>/T<sub>c</sub>)</div>' +
      '<p>Viscous torque dominates at high speed and Coulomb torque near the stop. On a plot of deceleration α = ω̇ against ω the model is a straight line: α = −(b/J) ω − T<sub>c</sub>/J.</p>',
    ident:
      '<h4>What a spin-down can and cannot tell you</h4>' +
      '<p>Every equation above depends only on b/J and T<sub>c</sub>/J. A spin-down therefore identifies these ratios; to report b and T<sub>c</sub> themselves you need J from elsewhere (geometry, a datasheet, or Lab 2’s bifilar pendulum).</p>'
  };

  function theoryFor(id) {
    let h = THEORY.common + THEORY.viscous;
    if (id >= 2) h += THEORY.coulomb;
    if (id >= 3) h += THEORY.mixed;
    if (id >= 3) h += THEORY.ident;
    if (id === 1) h += '<p class="muted">More theory unlocks as the missions need it.</p>';
    return h;
  }

  const ABOUT =
    '<h2>About The Friction Detective</h2>' +
    '<div class="disclaim"><b>Independent educational demonstrator.</b> Designed and built by Mostafa A. Atalla as part of a faculty application. ' +
    'It is built on Lab 1 (motor spin-down) of the haptic-paddle laboratories for Vanderbilt University’s System Dynamics course, published by Gorlewicz, Kratchman and Webster (2014) and released as MathWorks courseware by Webster and Gorlewicz. ' +
    'It is <b>not</b> official Vanderbilt courseware, and its authors have not endorsed it.</div>' +

    '<h3>Why Lab 1</h3>' +
    '<p>In the original Lab 1 students meet first-order systems: they run a motor spin-down on the paddle, compare it with a Simulink model, add Coulomb friction to a viscous-only model, and compare a simulation-based damping estimate with a best-fit analytical one. ' +
    'The published assessment found that Lab 1 was the one laboratory without consistent significant learning gains, and the authors identified it as the hardest content and the first they planned to revise (Gorlewicz et al., 2014, pp. 18, 23–25, 29).</p>' +

    '<h3>The design principle</h3>' +
    '<p>Remove the friction that does not teach, and keep the effort that does. The game takes away wiring, software setup, waiting and data wrangling, because these use up a first lab session without building understanding of dynamics. ' +
    'It keeps, and makes unavoidable, the work that does build it: choosing experiments, choosing between friction laws, estimating parameters, committing to predictions before observing, and explaining the result.</p>' +
    '<table><tr><th>Lab 1 objective</th><th>Where the game makes the student do it</th></tr>' +
    '<tr><td>First-order dynamic systems</td><td>Mission 1: predict a viscous spin-down from a datasheet, observe the exponential on a log axis, and correct τ = J/b from data.</td></tr>' +
    '<tr><td>Viscous vs Coulomb friction</td><td>Mission 2: the stop at a finite time and the straight line on a linear axis contradict the Mission 1 model; coast now grows with ω<sub>0</sub>², so proportional scaling fails.</td></tr>' +
    '<tr><td>Prediction vs observation</td><td>Every run is logged against the prediction the student’s model made before release; overlays and residuals show where the model fails.</td></tr>' +
    '<tr><td>Estimating damping parameters</td><td>Missions 3–4: separate b from T<sub>c</sub> using runs at different speeds and the deceleration–speed plot; in Mission 4, J comes from geometry and velocity from the encoder alone.</td></tr></table>' +

    '<h3>Why the objective forces the physics</h3>' +
    '<p>The target window is revealed only when the student opens the mission envelope, which also seals the test bench. Trial and error is therefore impossible: the release speed has to come from the student’s model. ' +
    'In the validation over 120 hidden rotors per mission, scaling the coast of one test run in proportion to speed hit the window for only 3–8 of the Coulomb and mixed rotors, and fitting the wrong friction law never did, whereas the correct law fitted to the test budget always did.</p>' +

    '<h3>Complementing the paddle</h3>' +
    '<p>The game is designed as the pre-lab and the reflection, not as a replacement. Before the session, students arrive with a working mental model of spin-down physics and a method for testing it. ' +
    'After each mission, a short “Back on the haptic paddle” prompt sends them to a specific measurement on their own paddle. The real device remains where they feel damping and meet real friction, noise and the limits of their models.</p>' +

    '<h3>What you see is labelled by origin</h3>' +
    '<ul><li><b>Animation</b>: the exact simulated state of the rotor.</li>' +
    '<li><b>Dots</b>: synthetic measurements: a tachometer with Gaussian noise (σ = 0.06 rad/s) and 10-bit quantisation (0.05 rad/s), and a 2000-count encoder, both sampled at 100 Hz.</li>' +
    '<li><b>Dashed lines</b>: the student’s own model. The hidden parameters are never displayed, and nothing is fitted automatically.</li></ul>' +

    '<h3>Physics and validation</h3>' +
    '<p>After release the rotor obeys J ω̇ = −bω − T<sub>c</sub> sgn ω and stays at rest once ω = 0. The solution is evaluated in closed form, including the exact stop time t* = (J/b) ln(1 + bω<sub>0</sub>/T<sub>c</sub>), so the stop involves no time-stepping, chatter or reversal. ' +
    'Both pure-mechanism limits are evaluated through numerically stable functions rather than special cases. The test suite (49 checks) compares the solution with an independent RK4 integrator with exact event location, checks both limits against textbook formulas and confirms the energy balance. ' +
    'It also verifies the sensor models and tests that every mission is solvable and discriminating. See <code>docs/MODEL.md</code> and <code>docs/VALIDATION.md</code>.</p>' +

    '<h3>For instructors</h3>' +
    '<ul><li>Each lab-group code generates its own hidden rotors, so groups cannot copy each other’s numbers. The code can be changed in the welcome dialog (reset progress from the browser to see it again).</li>' +
    '<li>The notebook export (Markdown) contains every run, every prediction, the hints used and the student’s explanations, and is suitable for submission with the lab report.</li>' +
    '<li>The parameters live in the browser, so this is a learning tool, not a secure assessment.</li></ul>' +

    '<h3>References</h3>' +
    '<ol class="refs">' +
    '<li>J. L. Gorlewicz, L. B. Kratchman, R. J. Webster III. Haptic paddle enhancements and a formal assessment of student learning in system dynamics. <i>Advances in Engineering Education</i> 4(2), Summer 2014 (ERIC EJ1076134).</li>' +
    '<li>R. J. Webster III, J. L. Gorlewicz. <i>Teaching System Dynamics with Arduino, MATLAB, and Simulink</i>. MathWorks courseware (syllabus updated 2013): Lab 01, Motor Spin Down Test.</li>' +
    '<li>A. M. Okamura, C. Richard, M. R. Cutkosky. Feeling is believing: using a force-feedback joystick to teach dynamic systems. <i>Journal of Engineering Education</i> 91(3): 345–349, 2002. doi:10.1002/j.2168-9830.2002.tb00713.x</li>' +
    '<li>C. Richard, A. M. Okamura, M. R. Cutkosky. Feeling is believing: using a force-feedback joystick to teach dynamic systems. ASEE Annual Conference, St. Louis, 2000. doi:10.18260/1-2--8381</li>' +
    '<li>W. J. Palm III. <i>System Dynamics</i>, 3rd ed. McGraw-Hill, 2013 (rotational systems, Coulomb friction).</li>' +
    '<li>B. Armstrong-Hélouvry, P. Dupont, C. Canudas de Wit. A survey of models, analysis tools and compensation methods for the control of machines with friction. <i>Automatica</i> 30(7), 1994.</li>' +
    '</ol>' +
    '<p class="muted small">Source code, model derivation, validation tests and deployment notes are in the project repository (README.md).</p>';

  root.FDContent = { theoryFor, ABOUT };
})(typeof self !== 'undefined' ? self : this);
