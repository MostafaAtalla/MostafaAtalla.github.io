/* Climb Against Gravity — theory, About and paper-discussion content. */
(function (root) {
  'use strict';

  const T = {
    eq: '<h4>Equilibrium (quasi-static)</h4><div class="eqb">Σ f<sub>i</sub> + m g = 0,&nbsp;&nbsp; Σ r<sub>i</sub> × f<sub>i</sub> = 0</div>' +
      '<p>Every attached foot i carries a force f<sub>i</sub> = (t<sub>i</sub>, n<sub>i</sub>): shear t along the surface and normal n (positive = pushed, negative = pulled). Six equations, up to twelve unknowns: the leg springs decide how the load is shared.</p>',
    limits: '<h4>Two different ways to lose a foot</h4><div class="eqb">detachment: n<sub>i</sub> &lt; −P<sub>n</sub>(V)&nbsp;&nbsp;&nbsp;&nbsp; slip: |t<sub>i</sub>| &gt; μ (n<sub>i</sub> + F<sub>a</sub>(V))</div>' +
      '<p>P<sub>n</sub> is the pull-off capacity (limited by peeling). F<sub>a</sub> is the electrostatic clamping force: it adds to the normal load, so friction can hold even when nothing presses the foot down. Both grow as V².</p>',
    release: '<h4>Letting go</h4><div class="eqb">lift possible when&nbsp; a(t)·P<sub>n</sub>(V) &lt; F<sub>lift</sub>,&nbsp;&nbsp; a(t) = e<sup>−t/τ</sup> after switch-off</div>' +
      '<p>F<sub>lift</sub> ≈ 30 mN is the most a leg can pull. Above V<sub>s</sub> ≈ 354 V a pad that is still on cannot be peeled by its leg; it must be switched off first, and the higher the voltage the earlier.</p>',
    gait: '<h4>Coordination</h4><div class="eqb">feet down on average = 4 D;&nbsp; crawl keeps ≥ 3 feet down iff D ≥ 0.75</div>' +
      '<p>Two point contacts lie on a line and cannot resist a moment about it. On a floor or ramp the robot rocks onto a raised foot; on a wall or ceiling nothing presses it back, so it needs three attached feet at every instant.</p>',
    ramp: '<h4>Ramp</h4><div class="eqb">hold if&nbsp; m g sin β ≤ μ (m g cos β + Σ F<sub>a</sub>)</div><p>Without adhesion this is tan β ≤ μ: with μ = 0.25 a polyimide pad slides above 14°.</p>',
    wall: '<h4>Wall</h4><div class="eqb">Σ t = m g,&nbsp;&nbsp; Σ x<sub>i</sub> n<sub>i</sub> = −h m g</div><p>The weight acts at height h above the wall, so it pitches the robot away: the upper feet are pulled (n &lt; 0) and the lower feet pushed. All the shear must come from μF<sub>a</sub>.</p>',
    ceiling: '<h4>Ceiling</h4><div class="eqb">Σ n = −m g&nbsp; (every gram is pull-off)</div><p>When one foot lifts, the robot hangs from a tripod whose edge passes near the centre of mass. The diagonal foot may need to push or pull depending on which side of that edge the centre of mass lies; HAMR-E’s diagonal leg pushes to supply this restoring torque.</p>'
  };
  function theoryFor(id) {
    let h = T.eq + T.limits;
    if (id === 1 || id === 5) h += T.release + T.gait;
    if (id === 2) h += T.ramp + T.gait;
    if (id === 3) h += T.wall + T.gait + T.release;
    if (id === 4) h += T.ceiling + T.gait + T.release;
    if (id === 5) h += T.ramp + T.wall + T.ceiling;
    return h;
  }

  const QUESTIONS = [
    { k: 'q1', q: 'Why does the robot need adhesion it can switch, rather than permanent stickiness?' },
    { k: 'q2', q: 'Why does gait coordination matter? Which sequence, duty factor and switching windows worked, and why?' },
    { k: 'q3', q: 'How do the mechanical requirements change from floor to ramp to wall to ceiling?' },
    { k: 'q4', q: 'Which design features of HAMR-E address these challenges (pads, voltage, ankles, gait, diagonal push)?' },
    { k: 'q5', q: 'Which limitations of this simplified model stop it from reproducing the real experiments?' }
  ];

  const ABOUT =
    '<h2>About Climb Against Gravity</h2>' +
    '<div class="disclaim"><b>Independent educational demonstrator.</b> Designed and built by Mostafa A. Atalla as part of a faculty application. ' +
    'It is a proposal for an interactive companion to the paper-presentation activity of ME 4273/5273 Bio-inspired Robotics at Vanderbilt. That course includes current-literature case studies, discussions and an oral presentation, and its Chapter 6 (Bio-inspired Locomotion: Terrestrial) lists de Rivaz et al. (2018). ' +
    'The game is <b>not</b> an existing Vanderbilt assignment, and it is not endorsed by Vanderbilt, the course or the paper’s authors.</div>' +

    '<h3>Purpose</h3><p>Before presenting the paper, students investigate the mechanics it depends on by trying to make a robot climb. Doing so, they find out for themselves why attachment alone is not locomotion, why the gait must keep enough attached feet at every instant, why the pads must be switchable, and why the ceiling is the hardest surface. The game prepares the discussion. It does not replace reading the paper.</p>' +

    '<h3>What the model is, and is not</h3>' +
    '<p>This is a quasi-static mechanical model of a generic four-legged climber at HAMR-E’s scale: mass 1.48 g, 45 mm body, 4.5 mm pads. It is <b>not</b> a validated simulation of HAMR-E. It solves force and moment equilibrium of a rigid body on four compliant point feet. Each foot can detach (normal) or slip (tangential), each pad’s adhesion scales with V² and switches with the measured 2.6 ms electrical time constant, and a leg can lift a foot only if it can out-pull the pad.</p>' +
    '<table><tr><th>Quantity</th><th>Value in the model</th><th>Source</th></tr>' +
    '<tr><td>Mass, body size, pad radius</td><td>1.48 g; 45 × 40 mm; 4.5 mm</td><td>de Rivaz et al. 2018</td></tr>' +
    '<tr><td>Pull-off capacity per pad at 250 V</td><td>15.2 mN (= 6.20 g / 4)</td><td>robot-level max normal load, 250 V</td></tr>' +
    '<tr><td>Clamping force per pad at 250 V</td><td>54.5 mN (= 5.56 g / 4 / 0.25)</td><td>robot-level max shear load and μ = 0.25 (polyimide)</td></tr>' +
    '<tr><td>Voltage scaling</td><td>∝ V²</td><td>parallel-plate model, Eq. 1 of the paper</td></tr>' +
    '<tr><td>Switching time constant</td><td>2.6 ms</td><td>measured system time constant</td></tr>' +
    '<tr><td>Leg lift force</td><td>30 mN (3.1 g)</td><td>maximum leg push force</td></tr>' +
    '<tr><td>Breakdown</td><td>1500 V</td><td>12.5 µm polyimide at ~120 V/µm</td></tr>' +
    '<tr><td>Leg layout, COM height, stride, leg stiffness, swing speed</td><td>±14 mm, ±17 mm, 5 mm, 3 mm, 300 N/m, 60 mm/s</td><td>educational choices at this scale</td></tr></table>' +
    '<p>Left out on purpose: dynamics and inertia (so no fast trotting), peeling mechanics and pad area (beyond a twist stiffness), the passive ankles, leg flexure creep, the tether, humidity, curved surfaces, and closed-loop control. Each of these is a discussion point when comparing the model with the paper’s experiments.</p>' +

    '<h3>Validation</h3><p>An automated suite (37 checks) tests the model. It confirms force and moment equilibrium to machine precision and that no accepted solution violates a contact limit. It reproduces hand-derived tripod and wall loads, the friction threshold tan β = μ, the adhesion-assisted ramp limit and the ceiling pull-off voltage. It recovers the paper’s robot-level loads and the analytic release delay τ ln(P<sub>n</sub>/F<sub>lift</sub>), and it shows that each mission’s starting set-up fails in its designed mode while a reference set-up succeeds. See <code>docs/MODEL.md</code> and <code>docs/VALIDATION.md</code>.</p>' +

    '<h3>References</h3><ol class="refs">' +
    '<li>S. D. de Rivaz, B. Goldberg, N. Doshi, K. Jayaram, J. Zhou, R. J. Wood. Inverted and vertical climbing of a quadrupedal microrobot using electroadhesion. <i>Science Robotics</i> 3, eaau3038 (2018). doi:10.1126/scirobotics.aau3038</li>' +
    '<li>ME 4273/5273 Bio-inspired Robotics (Bio-Inspired Robotics for Healthcare), Vanderbilt University: course description, DongLab teaching page; chapter reading list as provided by the applicant.</li>' +
    '<li>K. Autumn et al. Adhesive force of a single gecko foot-hair. <i>Nature</i> 405, 681–685 (2000).</li>' +
    '<li>K. Autumn, A. Dittmore, D. Santos, M. Spenko, M. Cutkosky. Frictional adhesion: a new angle on gecko attachment. <i>J. Exp. Biol.</i> 209, 3569–3579 (2006). doi:10.1242/jeb.02486</li>' +
    '<li>D. Labonte, W. Federle. Scaling and biomechanics of surface attachment in climbing animals. <i>Phil. Trans. R. Soc. B</i> 370, 20140027 (2015). doi:10.1098/rstb.2014.0027</li>' +
    '<li>W. Federle, D. Labonte. Dynamic biological adhesion: mechanisms for controlling attachment during locomotion. <i>Phil. Trans. R. Soc. B</i> 374, 20190199 (2019).</li>' +
    '<li>H. Prahlad, R. Pelrine, S. Stanford, J. Marlow, R. Kornbluh. Electroadhesive robots: wall climbing robots enabled by a novel, robust, and electrically controllable adhesion technology. IEEE ICRA, 3028–3033 (2008).</li>' +
    '</ol>';

  root.CAGContent = { theoryFor, QUESTIONS, ABOUT };
})(typeof self !== 'undefined' ? self : this);
