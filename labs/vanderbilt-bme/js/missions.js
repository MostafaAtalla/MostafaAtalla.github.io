/* Climb Against Gravity — missions. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./model.js'));
  else root.CAGMissions = factory(root.CAGModel);
})(typeof self !== 'undefined' ? self : this, function (M) {
  'use strict';
  const D = M.DEG;
  const base = { mu: 0.25, f: 1, D: 0.8, gait: 'crawl', lead: 0.02, lag: 0.02, alwaysOn: false, V: 250 };
  const MISSIONS = [
    {
      id: 1, code: 'M1', title: 'Walk the floor', short: 'Floor', beta: 0, surface: 'floor',
      goal: 0.045,
      brief: 'The robot is clamped to the floor by its sticky feet at 400 V. Make it walk one body length.',
      start: Object.assign({}, base, { V: 400, alwaysOn: true }),
      lesson: 'Attachment alone does not move a robot: a foot that cannot let go cannot step.',
      hints: [
        'Press Run and watch the feet. Which colour means a pad is holding on? Does any foot ever lift?',
        'A leg can lift its foot only if it can pull harder than the pad holds (about 30 mN here). Compare that with the pull-off capacity shown in the foot map.',
        'Either release the pads on a schedule (turn off "Always on") or ask whether the floor needs adhesion at all.'
      ],
      reference: { V: 0, alwaysOn: false }
    },
    {
      id: 2, code: 'M2', title: 'Up the ramp', short: 'Ramp', beta: 60 * D, surface: '60° ramp',
      goal: 0.045,
      brief: 'A 60° aluminium ramp. With μ = 0.25, friction alone cannot hold the robot. Climb one body length.',
      start: Object.assign({}, base, { V: 0, gait: 'trot', D: 0.6 }),
      lesson: 'Adhesion acts as a clamping force: shear capacity becomes μ(N + F_a), so voltage buys grip on slopes.',
      hints: [
        'Watch the shear bars on the foot map. A foot slips when its bar passes 100 %.',
        'Shear capacity is μ(N + F_a). On a 60° ramp the weight presses the feet down only weakly (N ∝ cos 60°) while the shear load grows with sin 60°.',
        'More feet on the surface share the shear. Try a higher duty factor or a gait that keeps three feet down, and find the lowest voltage that works.'
      ],
      reference: { V: 160, gait: 'crawl', D: 0.8 }
    },
    {
      id: 3, code: 'M3', title: 'Scale the wall', short: 'Wall', beta: 90 * D, surface: 'vertical wall',
      goal: 0.045,
      brief: 'A vertical wall. The pads are set to 600 V, released late, and the robot trots. Climb one body length.',
      start: Object.assign({}, base, { V: 600, gait: 'trot', D: 0.6, lead: -0.1, f: 1.5 }),
      lesson: 'On a wall the weight is pure shear plus a moment that peels the upper feet: three attached feet are needed at all times.',
      hints: [
        'Two feet touch the wall along a line. Can two point contacts resist a moment about that line when nothing presses the robot onto the wall?',
        'Choose a leg sequence and duty factor that always keep three feet attached (the gait diagram shows how many feet are down).',
        'At 600 V a pad still on at lift-off cannot be pulled free. Switch pads off before lift-off, or lower the voltage until the leg can peel them.'
      ],
      reference: { gait: 'crawl', D: 0.8, lead: 0.02, V: 300 }
    },
    {
      id: 4, code: 'M4', title: 'Cross the ceiling', short: 'Ceiling', beta: 180 * D, surface: 'ceiling',
      goal: 0.045,
      brief: 'Upside down. Weight now pulls every foot straight off the surface. Cross one body length.',
      start: Object.assign({}, base, { V: 150, lead: 0.08, lag: 0.05 }),
      lesson: 'Inverted, the pads must carry the full weight in pull-off, and the switching windows of neighbouring feet must never leave fewer than three feet attached.',
      hints: [
        'The foot map shows pull on each foot against its pull-off capacity. Which foot fails first, and at what voltage would it hold?',
        'A pad switched off early, or switched on late after touchdown, is a foot that cannot pull. How long is each pad off around its swing?',
        'With the crawl, the gap between one foot touching down and the next lifting is (D − 0.75) of a cycle. Fit both switching delays inside it, or raise the duty factor.'
      ],
      reference: { V: 250, lead: 0.02, lag: 0.02 }
    }
  ];
  const SANDBOX = { id: 5, code: 'Lab', title: 'Free lab', short: 'Free lab', beta: 0, surface: 'any', goal: 0.09, brief: 'Every control is free. Test a hypothesis before your paper presentation.', start: Object.assign({}, base), hints: [], lesson: '' };

  function paramsFor(mission, s) {
    const beta = s.beta != null ? s.beta : mission.beta;
    const psi = s.gait === 'custom' ? s.psi : M.GAITS[s.gait].psi;
    return { beta, mu: s.mu, V: s.V, f: s.f, D: s.D, psi, lead: s.lead, lag: s.lag, alwaysOn: s.alwaysOn, goal: mission.goal };
  }
  return { MISSIONS, SANDBOX, paramsFor };
});
