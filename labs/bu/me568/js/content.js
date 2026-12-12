/* Bend to Reach — theory, About text and prompts. */
(function (root) {
  'use strict';
  const diagram =
    '<svg viewBox="0 0 300 170" aria-label="Constant-curvature geometry">' +
    '<rect x="6" y="104" width="22" height="44" fill="#3a4250"/>' +
    '<path d="M28 126 A90 90 0 0 0 118 36" fill="none" stroke="#d9b48f" stroke-width="18"/>' +
    '<path d="M28 118 A82 82 0 0 0 110 36" fill="none" stroke="#c00" stroke-width="1.6"/>' +
    '<path d="M28 126 A90 90 0 0 0 118 36" fill="none" stroke="#1b1e23" stroke-width="1" stroke-dasharray="3 2"/>' +
    '<circle cx="118" cy="126" r="2.5" fill="#1b1e23"/>' +
    '<line x1="118" y1="126" x2="28" y2="126" stroke="#737880" stroke-width=".8"/><line x1="118" y1="126" x2="118" y2="36" stroke="#737880" stroke-width=".8"/>' +
    '<path d="M100 126 A18 18 0 0 0 118 108" fill="none" stroke="#1b1e23"/>' +
    '<text x="92" y="116" font-size="11">θ</text><text x="66" y="140" font-size="11">R = 1/κ</text>' +
    '<text x="40" y="60" font-size="11">L (backbone)</text><text x="132" y="52" font-size="11" fill="#c00">tendon at offset d</text>' +
    '<text x="132" y="34" font-size="11">tip (x, y, φ = θ)</text><text x="150" y="100" font-size="11">Δl = L − (R − d)θ = dθ</text>' +
    '</svg>';

  const THEORY =
    '<h4>Idealisation</h4><p>The backbone is inextensible, with length L. A tendon is guided continuously at a constant offset d on the inner side and anchored at the tip. If every cross-section sees the same tendon geometry, the backbone bends into a single circular arc (constant curvature).</p>' +
    diagram +
    '<h4>From tendon pull to bend</h4><div class="eqb">tendon length = (R − d) θ = L − dθ&nbsp;&nbsp;⇒&nbsp;&nbsp;θ = Δl / d,&nbsp;&nbsp; κ = θ / L,&nbsp;&nbsp; R = L / θ</div>' +
    '<p>The bend angle depends only on the pull and the offset. The length decides where that bend puts the tip.</p>' +
    '<h4>Tip pose</h4><div class="eqb">x = L sin θ / θ,&nbsp;&nbsp; y = L (1 − cos θ) / θ,&nbsp;&nbsp; φ = θ</div>' +
    '<p>As θ → 0 these become x → L, y → 0; the code uses sinc(u) = sin u / u with a series near 0. The chord from base to tip points at θ/2, so for one arc the tip direction is always twice the chord angle: position and orientation are not independent.</p>' +
    '<h4>Limits</h4><ul><li><b>Stroke</b>: Δl ≤ actuator travel, so θ ≤ stroke / d.</li><li><b>Resolution</b>: one actuator step changes θ by step / d.</li><li><b>Fold</b>: the inner surface closes when R &lt; w/2.</li><li><b>Palm</b>: tight curls sweep the finger back into its own mount.</li><li><b>Direction</b>: a tendon can only pull, so a single tendon bends one way only.</li></ul>' +
    '<h4>What this model does not tell you</h4><p>It is pure kinematics. It does not predict tendon tension, contact or grip force, or the shape of a loaded finger. Your lab finger is built from stiff segments and soft joints, its tendon rubs in its channel, and gravity and payloads bend it further. Bending concentrates in the joints, so the real shape is piecewise rather than one arc.</p>';

  const REFLECT = {
    1: { title: 'Mission 1 complete', text: 'Every target you hit lies on one curve: the only path this finger’s tip can follow.', q: 'Look at your bend-versus-pull points. What happens to the bend when you double the pull?' },
    2: { title: 'Mission 2 complete', text: 'Rounds 2 and 4 had the same answer: half the offset with half the pull gives the same bend.', q: 'Which of your predictions was furthest off, and what did you misjudge?' },
    3: { title: 'Mission 3 complete', text: 'Length places the tip; offset trades bending range (stroke/d) against fine control (step/d); tight curls also need room to clear the palm.', q: 'Which round forced the tightest compromise, and what decided your choice of d?' },
    4: { title: 'Mission 4 complete', text: 'One fixed finger has only one path. Some requests lie off it, beyond its stroke, inside its palm, or need a bend the tendon cannot make.', q: 'Which request did you first try to force, and what told you it was impossible?' }
  };

  const ABOUT =
    '<h2>About Bend to Reach</h2>' +
    '<div class="disclaim"><b>Independent educational demonstrator.</b> Designed and built by Mostafa A. Atalla as part of a faculty application. It is proposed as a virtual preparatory activity for Lab 2 of ENG ME 568 Soft Robotic Technologies at Boston University, taught by Prof. Tommaso Ranzani. The course syllabus lists that lab as cable-driven actuation and constant-curvature modelling. The game is <b>not</b> Boston University courseware and adds no requirements to the lab, and the course has not endorsed it.</div>' +
    '<h3>Purpose</h3><p>Before building and testing a cable-actuated finger, students form intuition about how tendon pull, tendon offset and finger length shape the motion. They discover it (M1), predict it (M2), design with it under actuator limits (M3), and transfer it to unfamiliar requests, some of which are impossible (M4). Afterwards they compare the model with their own lab finger and explain the differences.</p>' +
    '<h3>Model</h3><p>Planar constant curvature: θ = Δl/d, κ = θ/L, tip (L sin θ/θ, L(1 − cos θ)/θ, θ). Limits: actuator stroke and step, the fold of the inner surface (R &lt; w/2), contact with the finger’s mount, and single-direction bending. The model is kinematic only: it predicts no forces. It is an idealisation of a continuously guided tendon in a uniform backbone, not of the segmented silicone fingers built in the lab. See <code>docs/MODEL.md</code>.</p>' +
    '<h3>Validation</h3><p>Automated tests (23 checks) compare the closed form with numerical integration of the curve. They check the straight limit, measure the shortening of the tendon path directly, and verify the fold and palm limits against hand calculations. An exhaustive search over the design space shows that every mission can be completed, and that the impossible requests are impossible for every design. A browser test plays all missions through the controls. See <code>docs/VALIDATION.md</code>.</p>' +
    '<h3>References</h3><ol class="refs">' +
    '<li>Boston University, ENG ME 568 Soft Robotic Technologies, syllabi (Spring 2024 and Fall 2024): Lab 2, cable-driven actuation and constant-curvature modelling. Lab 2 manual, Cable-Actuated Finger (course material, not public).</li>' +
    '<li>R. J. Webster III, B. A. Jones. Design and kinematic modeling of constant curvature continuum robots: a review. <i>Int. J. Robotics Research</i> 29(13), 1661–1683 (2010).</li>' +
    '<li>D. Rus, M. T. Tolley. Design, fabrication and control of soft robots. <i>Nature</i> 521, 467–475 (2015).</li>' +
    '<li>J. Gafford, Y. Ding, A. Harris, T. McKenna, P. Polygerinos, D. Holland, A. Moser, C. Walsh. Shape deposition manufacturing of a soft, atraumatic, deployable surgical grasper. <i>J. Mechanisms Robotics</i> 7(2), 021006 (2015); Soft Robotics Toolkit, SDM Fingers.</li>' +
    '</ol>';

  root.B2RContent = { THEORY, REFLECT, ABOUT };
})(typeof self !== 'undefined' ? self : this);
