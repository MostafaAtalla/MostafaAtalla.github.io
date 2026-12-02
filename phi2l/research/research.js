/* Research companion v4 · figures drawn as section views on light plates.
   One rAF clock; a figure animates only while it is on screen. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
const f1 = v => (Math.round(v * 10) / 10).toFixed(1);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, u) => a + (b - a) * u;
const smooth = u => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };

/* ---------- shared materials (gradients are defined per svg, ids prefixed) ---------- */
const MAT = {
  metal: [[0,'#737C85'],[.16,'#E8ECEF'],[.42,'#C2C8CE'],[.78,'#8B949C'],[1,'#626A72']],
  steel: [[0,'#4C545C'],[.2,'#A7AFB6'],[.5,'#737C84'],[1,'#3E454B']],
  alu:   [[0,'#9AA2A9'],[.2,'#F1F3F5'],[.55,'#CDD2D7'],[1,'#9198A0']],
  pzt:   [[0,'#A88B52'],[.22,'#E7D5A6'],[.6,'#C8AC70'],[1,'#94793F']],
  poly:  [[0,'#7FB4CC'],[.22,'#E2F2F8'],[.55,'#A8D2E3'],[1,'#6FA6BF']],
  resin: [[0,'#B9BFC4'],[.25,'#F4F5F6'],[.6,'#D9DDE0'],[1,'#A9AFB5']],
  dark:  [[0,'#2E353C'],[.25,'#6A737C'],[.6,'#454D55'],[1,'#262C32']],
  blue:  [[0,'#3E6E9E'],[.25,'#9FC3E4'],[.6,'#5D8DBE'],[1,'#33608D']],
  water: [[0,'#E6F1F7'],[1,'#BAD5E4']],
  tissT: [[0,'#B8655D'],[.55,'#D2867B'],[.9,'#E8A99E'],[1,'#F3CFC7']],   /* lumen surface at bottom */
  tissB: [[0,'#F3CFC7'],[.1,'#E8A99E'],[.45,'#D2867B'],[1,'#B8655D']],   /* lumen surface at top */
  fat:   [[0,'#F4E3AE'],[1,'#EBD28A']],
  muscle:[[0,'#C46A60'],[1,'#AE5850']],
  skin:  [[0,'#EECBB0'],[1,'#DDB091']],
  memb:  [[0,'#CFE7EC'],[.5,'#A9D0DA'],[1,'#86B8C6']],
  sub:   [[0,'#EED3C9'],[1,'#D9B1A4']]
};
function defs(svg, list, extra = '') {
  const id = svg.id;
  let s = '<defs>';
  for (const [k, dir] of list) {
    const [x2, y2] = dir === 'h' ? [1, 0] : [0, 1];
    s += `<linearGradient id="${id}-${k}${dir === 'h' ? 'H' : ''}" x1="0" y1="0" x2="${x2}" y2="${y2}">` +
      MAT[k].map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('') + '</linearGradient>';
  }
  s += `<pattern id="${id}-hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#C9DCE6"/><line x1="0" y1="0" x2="0" y2="6" stroke="#7E9FB2" stroke-width="1"/></pattern>`;
  s += `<pattern id="${id}-ground" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="#A39C90" stroke-width="1"/></pattern>`;
  s += `<marker id="${id}-ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#4E5966"/></marker>`;
  s += `<marker id="${id}-arg" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#2F8073"/></marker>`;
  s += `<marker id="${id}-arc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6.5" markerHeight="6.5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#C0532F"/></marker>`;
  return s + extra + '</defs>';
}
const U = (svg, k) => `url(#${svg.id}-${k})`;
const C = { ink: '#26303B', ink2: '#5D6773', rule: '#D8D4CC', lub: '#2F8073', lubT: '#CFE9E2', grip: '#2B4A70', force: '#C0532F', forceT: '#F5D9CE', plate: '#FBFAF7' };
const label = (x, y, t, cls = 's', extra = '') => `<text x="${x}" y="${y}" class="${cls}" ${extra}>${t}</text>`;
const leader = (x1, y1, x2, y2) => `<path d="M${x1} ${y1} L${x2} ${y2}" class="ld"/><circle cx="${x1}" cy="${y1}" r="1.8" fill="#6B7580"/>`;
/* tissue texture: faint fibres following a band */
function fibres(x0, x1, y0, y1, n, seed = 1) {
  let s = '';
  for (let i = 0; i < n; i++) {
    const y = lerp(y0, y1, (i + .5) / n), a = 1.2 + ((i * 37 + seed * 11) % 5) * .4, ph = (i * 1.7 + seed) % 6;
    let d = `M${x0} ${y}`;
    for (let x = x0; x <= x1; x += 24) d += ` L${x} ${(y + a * Math.sin(x / 31 + ph)).toFixed(1)}`;
    s += `<path d="${d}" fill="none" stroke="#9E4E47" stroke-opacity=".16" stroke-width="1"/>`;
  }
  return s;
}

/* ---------- animation registry ---------- */
const demos = [];
function demo(svg, step, opts = {}) {
  const d = { svg, step, vis: false, t: 0, ...opts };
  demos.push(d);
  new IntersectionObserver(es => es.forEach(e => { d.vis = e.isIntersecting; if (d.vis && d.onShow) d.onShow(); }), { threshold: .15 }).observe(svg);
  step(0, 0);
  return d;
}
let last = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  for (const d of demos) if (d.vis && !d.paused && !RM) { d.t += dt; d.step(dt, d.t); }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
function pressGroup(ctl, sel, btn) { $$(sel, ctl).forEach(b => b.setAttribute('aria-pressed', String(b === btn))); }

/* ============ VISION: two loop architectures ============ */
(() => {
  const svg = $('#vis'); if (!svg) return;
  const box = (x, y, w, t, fill = '#fff', st = '#A5ADB6') => `<rect x="${x}" y="${y}" width="${w}" height="40" rx="5" fill="${fill}" stroke="${st}"/><text x="${x + w / 2}" y="${y + 25}" class="c">${t}</text>`;
  const A = (d, dash) => `<path d="${d}" fill="none" stroke="${dash ? '#A5ADB6' : '#4E5966'}" stroke-width="1.3" ${dash ? 'stroke-dasharray="4 4"' : ''} marker-end="url(#vis-ar)"/>`;
  const panel = (ox, title, right) => `<g transform="translate(${ox} 0)">
    <text x="20" y="28" class="h">${title}</text>
    ${box(20, 46, 120, 'Computation')}${box(20, 126, 120, 'Actuation')}${box(180, 126, 110, 'Sensing')}
    ${right ? box(20, 206, 300, 'Engineered interface and structure', '#E3F0EB', '#3D7A6B') : box(20, 206, 270, 'Contact with the environment')}
    ${A('M80 86 V122')}${A('M80 166 V202')}${A('M235 206 V170', right)}${A('M235 126 V66 H144', right)}
    ${right ? `<path d="M262 204 C262 176 306 176 306 200" fill="none" stroke="#2F8073" stroke-width="1.6" marker-end="url(#vis-arg)"/>` : ''}
    ${right ? label(170, 270, 'local loops closed in the mechanics: friction, force limit, motion sequence', 's c') + label(170, 288, 'computation reserved for task-level decisions', 's c')
            : label(155, 270, 'model, sense and react at every contact', 's c')}
  </g>`;
  svg.innerHTML = defs(svg, []) + panel(0, 'Computation closes every loop', false) + `<line x1="355" y1="20" x2="355" y2="290" stroke="${C.rule}"/>` + panel(370, 'Mechanics closes the local loops', true);
})();

/* ============ PILLAR I · squeeze-film levitation experiment ============ */
(() => {
  const svg = $('#sf'); if (!svg) return;
  const P = [7.6, 12.0, 24.0, 29.6], AL = [1.62, 1.83, 2.41, 2.65];
  let ai = 3, run = false, tr = 0;               /* tr: experiment time, s (0..1) */
  const h = (i, t) => P[i] * clamp((t - .06) / .29, 0, 1) ** 1 * (1 - .04 * Math.exp(-Math.max(0, t - .35) * 30));
  svg.innerHTML = defs(svg, [['metal', 'h'], ['steel', 'h'], ['alu', 'v'], ['pzt', 'h'], ['water', 'v']]) + `
  <rect x="24" y="44" width="334" height="326" fill="${U(svg, 'water')}"/>
  <path d="M24 58 Q 115 55 190 58 T 358 58" fill="none" stroke="#9DBBCC" stroke-width="1"/>
  <rect x="24" y="44" width="334" height="326" fill="none" stroke="#9FB2BF" stroke-width="3"/>
  <rect x="20" y="368" width="342" height="8" fill="#9AA4AD"/>
  <g transform="translate(-34 0)"><g id="sf-ripple"></g>
  <!-- nodal mount -->
  <rect x="118" y="266" width="144" height="6" fill="${U(svg, 'steelH')}"/><rect x="122" y="272" width="8" height="96" fill="#8A939B"/><rect x="250" y="272" width="8" height="96" fill="#8A939B"/>
  <!-- Langevin transducer: back mass, piezo stack, horn -->
  <rect x="142" y="322" width="96" height="40" rx="2" fill="${U(svg, 'steelH')}"/>
  <g>${[0, 1, 2, 3].map(k => `<rect x="146" y="${284 + k * 9.5}" width="88" height="7.5" fill="${U(svg, 'pztH')}"/><rect x="144" y="${291.5 + k * 9.5}" width="92" height="2" fill="#D9DEE2"/>`).join('')}</g>
  <path d="M134 284 H246 V252 L222 228 H158 L134 252 Z" fill="${U(svg, 'metalH')}" stroke="#6F7880" stroke-width=".6"/>
  <g id="sf-tip"><rect x="160" y="204" width="60" height="25" fill="${U(svg, 'metalH')}" stroke="#6F7880" stroke-width=".6"/></g>
  <path d="M190 362 C190 380 120 384 60 388" fill="none" stroke="#3D3D3D" stroke-width="3"/>
  <g id="sf-ref"><rect x="146" y="0" width="88" height="9" rx="1" fill="${U(svg, 'alu')}" stroke="#7D858C" stroke-width=".6"/></g>
  <!-- displacement sensor -->
  <rect x="172" y="12" width="36" height="26" rx="3" fill="${U(svg, 'steelH')}"/><circle cx="190" cy="38" r="4" fill="#20262B"/>
  <line id="sf-beam" x1="190" y1="40" x2="190" y2="190" stroke="#D83B2D" stroke-width="1.2" stroke-opacity=".75"/>
  ${leader(208, 25, 250, 25)}${label(254, 29, 'displacement sensor')}
  <g id="sf-reflab"></g>
  ${leader(220, 214, 268, 214)}${label(272, 218, 'vibrating piston')}
  ${leader(236, 300, 268, 300)}${label(272, 296, 'piezoelectric')}${label(272, 310, 'stack')}
  ${leader(238, 342, 268, 342)}${label(272, 346, 'back mass')}
  ${label(70, 82, 'water')}</g>
  <!-- magnified gap -->
  <rect x="392" y="22" width="306" height="166" rx="6" fill="#fff" stroke="${C.rule}"/>
  ${label(404, 40, 'magnified gap, to scale', 's')}<text x="686" y="40" class="h r" id="sf-hv"></text>
  <clipPath id="sf-clip"><rect x="393" y="46" width="304" height="141"/></clipPath>
  <g clip-path="url(#sf-clip)" id="sf-zoom"></g>
  <!-- plot -->
  <g id="sf-plot"></g>`;
  const tip = $('#sf-tip', svg), ref = $('#sf-ref', svg), beam = $('#sf-beam', svg), zoom = $('#sf-zoom', svg), rip = $('#sf-ripple', svg), plot = $('#sf-plot', svg), refLab = $('#sf-reflab', svg);
  /* plot frame */
  const ox = 430, oy = 362, pw = 250, ph = 130, X = t => ox + t * pw, Y = v => oy - v / 35 * ph;
  let frameS = `<g>${[0, 10, 20, 30].map(v => `<line x1="${ox}" y1="${Y(v)}" x2="${ox + pw}" y2="${Y(v)}" class="gr"/>${label(ox - 8, Y(v) + 4, v, 's r')}`).join('')}
    <path d="M${ox} ${oy - ph - 6} V${oy} H${ox + pw}" class="ax"/>${[0, .5, 1].map(t => label(X(t), oy + 16, t, 's c')).join('')}
    ${label(ox + pw / 2, oy + 32, 'time (s)', 's c')}${label(ox - 32, oy - ph / 2, 'h̄ (µm)', 's c', `transform="rotate(-90 ${ox - 32} ${oy - ph / 2})"`)}
    ${label(ox, 216, 'mean levitation gap', 'h')}</g>`;
  const curve = (i, t1) => { let d = ''; for (let k = 0; k <= 100; k++) { const t = k / 100 * t1; d += (k ? 'L' : 'M') + X(t).toFixed(1) + ' ' + Y(h(i, t)).toFixed(1); } return d; };
  function draw(tVis) {
    const hn = run || tr > 0 ? h(ai, tr) : 0, on = run && tr > .02;
    const w = 2 * Math.PI * 6 * tVis, a = on ? AL[ai] : 0;
    /* setup view: gap exaggerated, 1.1 px per µm */
    const tipY = 204 - (on ? Math.sin(w) * .8 : 0);
    tip.setAttribute('transform', `translate(0 ${tipY - 204})`);
    const ry = 204 - hn * 1.1 - 9;
    ref.setAttribute('transform', `translate(0 ${ry})`);
    beam.setAttribute('y2', ry);
    refLab.innerHTML = leader(234, ry + 4, 268, ry - 10) + label(272, ry - 6, 'free-floating reflector');
    let r = '';
    if (on) for (let k = 0; k < 3; k++) {
      const u = ((tVis * 1.2 + k / 3) % 1), rr = 30 + u * 70;
      r += `<path d="M${160 - rr * .2} ${204 - hn * 1.1 + 2} q ${-rr * .5} ${-rr * .15} ${-rr} 0" fill="none" stroke="#6E9CB6" stroke-opacity="${(1 - u) * .5}"/><path d="M${220 + rr * .2} ${204 - hn * 1.1 + 2} q ${rr * .5} ${-rr * .15} ${rr} 0" fill="none" stroke="#6E9CB6" stroke-opacity="${(1 - u) * .5}"/>`;
    }
    rip.innerHTML = r;
    /* magnified view: 3 px per µm, to scale */
    const s = 3, base = 172, yP = base - a * Math.cos(w) * s, yR = base - hn * s;
    $('#sf-hv', svg).textContent = 'h̄ = ' + f1(hn) + ' µm';
    zoom.innerHTML = `<rect x="393" y="46" width="304" height="${Math.max(0, yR - 46)}" fill="${U(svg, 'alu')}"/>
      <rect x="393" y="${yR}" width="304" height="${Math.max(0, yP - yR)}" fill="${on ? '#CFE8EF' : '#E3EFF5'}"/>
      ${on ? [0, 1, 2, 3].map(k => `<path d="M${(k < 2 ? 470 - k * 50 : 560 + (k - 2) * 50)} ${(yR + yP) / 2} h ${(k < 2 ? -1 : 1) * 18}" stroke="#5C93AE" stroke-width="1" marker-end="url(#sf-ar)" opacity=".7"/>`).join('') : ''}
      <rect x="393" y="${yP}" width="304" height="${200 - yP}" fill="${U(svg, 'metalH')}"/>
      <line x1="393" x2="697" y1="${yR}" y2="${yR}" stroke="#6F7880"/><line x1="393" x2="697" y1="${yP}" y2="${yP}" stroke="#6F7880"/>
      ${hn > 1 ? `<path d="M674 ${yR + 2} V${base - 2}" stroke="${C.ink}" marker-start="url(#sf-ar)" marker-end="url(#sf-ar)"/>` : label(684, 160, 'resting on the piston', 's r')}
      ${label(404, Math.max(60, yR - 8), 'reflector', 's')}${label(404, Math.min(184, yP + 14), on ? 'piston, ± α = ' + AL[ai] + ' µm (slowed)' : 'piston', 's')}`;
    /* plot */
    let pl = frameS;
    for (let i = 0; i < 4; i++) pl += `<path d="${curve(i, 1)}" fill="none" stroke="#C9CED3" stroke-width="1.2"/>${label(X(1) + 4, Y(P[i]) + 4, AL[i], 's')}`;
    pl += label(X(1) + 4, Y(35) + 2, 'α (µm)', 's');
    if (tr > 0) pl += `<path d="${curve(ai, tr)}" fill="none" stroke="${C.lub}" stroke-width="2.2"/><circle cx="${X(tr)}" cy="${Y(h(ai, tr))}" r="4" fill="${C.lub}"/>`;
    plot.innerHTML = pl;
  }
  const btn = $('#sf-run');
  const d = demo(svg, (dt, t) => { if (run) { tr = Math.min(1, tr + dt / 3.2); if (tr >= 1) btn.textContent = 'Run again'; } draw(t); },
    { onShow() { if (!run && tr === 0) start(); } });
  function start() { run = true; tr = 0; btn.textContent = 'Running'; btn.setAttribute('aria-pressed', 'true'); if (RM) { tr = 1; draw(0); btn.textContent = 'Run again'; } }
  btn.addEventListener('click', start);
  $$('#sf-ctl [data-a]').forEach(b => b.addEventListener('click', () => { ai = +b.dataset.a; pressGroup($('#sf-ctl'), '[data-a]', b); start(); draw(d.t); }));
})();

/* ============ PILLAR I · next: Helmholtz cavities along the shaft ============ */
(() => {
  const svg = $('#hc'); if (!svg) return;
  let mode = 1;
  const cav = [[70, 1], [190, 2], [310, 1], [430, 2], [550, 1], [670, 2]];   /* x centre, tuning */
  svg.innerHTML = defs(svg, [['tissT', 'v'], ['tissB', 'v'], ['poly', 'v']]) + `
  <rect x="0" y="0" width="720" height="64" fill="${U(svg, 'tissT')}"/>${fibres(0, 720, 6, 52, 6, 2)}
  <rect x="0" y="64" width="720" height="186" fill="#F7ECEA"/>
  <rect x="0" y="250" width="720" height="80" fill="${U(svg, 'tissB')}"/>${fibres(0, 720, 262, 326, 6, 5)}
  <!-- catheter shaft, longitudinal section -->
  <rect x="0" y="168" width="720" height="82" fill="url(#hc-hatch)"/>
  <rect x="0" y="168" width="720" height="82" fill="none" stroke="#5E8CA3" stroke-width="1"/>
  <rect x="0" y="182" width="720" height="24" fill="#D6EAF3"/>
  <g id="hc-wave"></g>
  <line x1="0" y1="182" x2="720" y2="182" stroke="#5E8CA3"/><line x1="0" y1="206" x2="720" y2="206" stroke="#5E8CA3"/>
  ${cav.map(([x, k]) => { const w = k === 1 ? 74 : 46; return `<rect x="${x - w / 2}" y="212" width="${w}" height="30" rx="3" fill="#D6EAF3" stroke="#5E8CA3"/><rect x="${x - 4}" y="205" width="8" height="8" fill="#D6EAF3"/><line x1="${x - 4}" y1="206" x2="${x - 4}" y2="212" stroke="#5E8CA3"/><line x1="${x + 4}" y1="206" x2="${x + 4}" y2="212" stroke="#5E8CA3"/>${label(x, 231, k === 1 ? 'f₁' : 'f₂', 's c')}`; }).join('')}
  <g id="hc-mem"></g>
  ${label(12, 22, 'vessel wall', 's w')}${label(12, 318, 'vessel wall (contact side)', 's w')}
  ${label(12, 178, 'catheter shaft, section', 's')}${label(12, 199, 'fluid line: pressure waves →', 's')}
  ${label(360, 100, 'f_H ≈ (c / 2π) · √( A / (V · L) ): cavity volume V and neck A, L set the tuning', 's c')}
  ${label(360, 120, 'target wall amplitude 1.6–2.7 µm, as in the levitation experiments', 's c')}
  <g id="hc-lab"></g>`;
  const wave = $('#hc-wave', svg), mem = $('#hc-mem', svg), lab = $('#hc-lab', svg);
  function draw(t) {
    const om = mode ? 2 * Math.PI * (mode === 1 ? 1.4 : 2.2) : 0, k = mode === 1 ? .022 : .036;
    let w = '';
    if (mode) for (let x = 0; x < 720; x += 6) { const v = Math.sin(k * x - om * t); w += `<rect x="${x}" y="183" width="6" height="22" fill="#2E6F95" fill-opacity="${(.06 + .22 * (v + 1) / 2).toFixed(3)}"/>`; }
    wave.innerHTML = w;
    let m = '', l = '';
    for (const [x, kk] of cav) {
      const wd = kk === 1 ? 74 : 46, res = mode === kk ? 1 : mode ? .12 : 0;
      const b = res * 4.5 * (.55 + .45 * Math.sin(om * t * 1.0 + x * .01));
      m += `<path d="M${x - wd / 2} 244 Q ${x} ${244 + b * 2} ${x + wd / 2} 244" fill="none" stroke="#3F6F87" stroke-width="2"/>`;
      if (res > .5) {
        m += `<path d="M${x - wd / 2 - 6} 250 Q ${x} ${250 + 7} ${x + wd / 2 + 6} 250 Z" fill="${C.lubT}" stroke="${C.lub}" stroke-width="1"/>`;
        l += `<path d="M${x} 256 V 276" class="ld"/>${label(x, 290, 'lubricated', 's c w')}`;
      }
    }
    mem.innerHTML = m; lab.innerHTML = l;
  }
  const d = demo(svg, (dt, t) => draw(t));
  $$('#hc-ctl [data-f]').forEach(b => b.addEventListener('click', () => { mode = +b.dataset.f; pressGroup($('#hc-ctl'), '[data-f]', b); draw(d.t); }));
})();

/* ============ PILLAR I · next: trocar seal ============ */
(() => {
  const svg = $('#seal'); if (!svg) return;
  let k = 0;
  const N = 46, parts = Array.from({ length: N }, (_, i) => ({ s: ((i * 0.618) % 1) * .9 + .05, y: (i * 37) % 240 }));
  const msg = ['No vibration: pressure-driven leakage from the abdomen to the room', 'Predicted for some conditions: the film opens the gap, leakage increases', 'Predicted for other conditions: squeeze-film pumping reverses the flow'];
  svg.innerHTML = defs(svg, [['metal', 'h'], ['steel', 'h'], ['skin', 'v'], ['fat', 'v'], ['muscle', 'v'], ['resin', 'h']]) + `
  <rect x="0" y="230" width="330" height="110" fill="#EDF0F3"/>
  ${label(10, 322, 'abdomen, insufflated CO₂: p₁', 's')}${label(10, 26, 'operating room: p₂ < p₁', 's')}
  <rect x="0" y="150" width="330" height="10" fill="${U(svg, 'skin')}"/>
  <rect x="0" y="160" width="330" height="44" fill="${U(svg, 'fat')}"/>
  ${Array.from({ length: 22 }, (_, i) => `<ellipse cx="${(i * 47) % 330}" cy="${168 + (i * 13) % 30}" rx="11" ry="7" fill="none" stroke="#D9BE6E" stroke-opacity=".7"/>`).join('')}
  <rect x="0" y="204" width="330" height="5" fill="#EDE5D8"/>
  <rect x="0" y="209" width="330" height="18" fill="${U(svg, 'muscle')}"/>${Array.from({ length: 30 }, (_, i) => `<line x1="${i * 11}" y1="210" x2="${i * 11 + 8}" y2="226" stroke="#9A4A43" stroke-opacity=".35"/>`).join('')}
  <rect x="0" y="227" width="330" height="4" fill="#E9CBC2"/>
  ${label(8, 158, 'skin', 's')}${label(8, 186, 'fat', 's')}${label(8, 222, 'muscle', 's w')}
  <!-- trocar cannula through the wall -->
  <rect x="146" y="118" width="44" height="190" fill="${U(svg, 'metalH')}"/>
  <rect x="152" y="118" width="32" height="190" fill="#E9EDF0" opacity=".5"/>
  <path d="M146 308 L168 322 L190 308 Z" fill="#9AA2AA"/>
  <!-- seal housing -->
  <rect x="112" y="68" width="112" height="54" rx="8" fill="${U(svg, 'resinH')}" stroke="#8E979F"/>
  <rect x="146" y="96" width="44" height="10" fill="#7FB8A8"/>
  <!-- instrument -->
  <rect x="160" y="0" width="16" height="318" fill="${U(svg, 'steelH')}"/>
  <circle cx="168" cy="101" r="16" fill="none" stroke="${C.ink}" stroke-width="1.2"/>
  <path d="M184 101 L362 60" class="ld"/><path d="M184 101 L362 300" class="ld"/>
  ${leader(224, 82, 250, 60)}${label(254, 58, 'seal housing')}${leader(190, 103, 250, 118)}${label(254, 122, 'vibrating seal ring')}${leader(176, 40, 210, 40)}${label(214, 44, 'instrument')}${leader(190, 280, 236, 276)}${label(240, 280, 'cannula')}
  <!-- magnified gap -->
  <rect x="362" y="20" width="340" height="300" rx="6" fill="#fff" stroke="${C.rule}"/>
  ${label(376, 40, 'magnified gap between instrument and seal', 's')}
  <clipPath id="seal-clip"><rect x="363" y="48" width="338" height="250"/></clipPath>
  <g clip-path="url(#seal-clip)">
    <rect x="363" y="48" width="78" height="250" fill="${U(svg, 'steelH')}"/>
    <g id="se-lip"></g>
    <g id="se-flow"></g>
  </g>
  ${label(376, 312, 'p₁, abdomen side', 's')}${label(690, 312, 'instrument  |  seal', 's r')}
  <text x="532" y="336" class="s c" id="se-msg"></text>`;
  const lip = $('#se-lip', svg), flow = $('#se-flow', svg), m = $('#se-msg', svg);
  function draw(t, dt) {
    const vib = k > 0, gap = k === 1 ? 118 : 84, xL = 441, xR = xL + gap;
    const j = vib ? 3 * Math.sin(2 * Math.PI * 7 * t) : 0;
    lip.innerHTML = `<rect x="${xR + j}" y="48" width="${700 - xR}" height="250" fill="#E2EAE6"/><rect x="${xR + j + 30}" y="48" width="${700 - xR}" height="250" fill="#7FB8A8" opacity=".55"/>
      <line x1="${xR + j}" y1="48" x2="${xR + j}" y2="298" stroke="#5B7E73" stroke-width="1.2"/>
      ${vib ? [0, 1, 2].map(q => `<path d="M${xR + j - 4 - q * 8} 120 q -6 50 0 100" fill="none" stroke="${C.lub}" stroke-opacity="${.5 - q * .14}"/>`).join('') : ''}
      ${label(xR + 40 + j, 70, vib ? 'seal, vibrating' : 'seal', 's')}`;
    const v0 = [55, 120, -70][k];
    let f = '';
    for (const p of parts) {
      const vel = v0 * 4 * p.s * (1 - p.s);
      p.y = ((p.y - vel * dt) % 250 + 250) % 250;
      f += `<circle cx="${(xL + 6 + p.s * (gap - 12)).toFixed(1)}" cy="${(48 + p.y).toFixed(1)}" r="2.4" fill="#6E8FA6" fill-opacity=".8"/>`;
    }
    const up = v0 > 0;
    f += `<path d="M${xL + gap / 2} ${up ? 270 : 76} V${up ? 76 : 270}" stroke="${k === 2 ? C.lub : C.force}" stroke-width="2.2" marker-end="url(#seal-${k === 2 ? 'arg' : 'arc'})" opacity=".85"/>`;
    f += label(372, 64, 'p₂, room side', 's w');
    flow.innerHTML = f; m.textContent = msg[k];
  }
  const d = demo(svg, (dt, t) => draw(t, dt));
  $$('#se-ctl [data-k]').forEach(b => b.addEventListener('click', () => { k = +b.dataset.k; pressGroup($('#se-ctl'), '[data-k]', b); draw(d.t, 0); }));
})();

/* ============ PILLAR II · capsule in the colon, cam-driven sliders ============ */
(() => {
  const svg = $('#cam'); if (!svg) return;
  const S = 14, ph = [0, 120, 240], name = ['upper slider', 'side slider', 'lower slider'];
  const u = th => { th = ((th % 360) + 360) % 360; return th < 240 ? S - 2 * S * th / 240 : -S + 2 * S * (th - 240) / 120; };
  const sliding = th => (((th % 360) + 360) % 360) >= 240;
  let th = 0, play = true;
  svg.innerHTML = defs(svg, [['tissT', 'v'], ['tissB', 'v'], ['dark', 'v'], ['resin', 'v'], ['metal', 'v']]) + `
  <clipPath id="cam-clip"><rect x="0" y="0" width="720" height="236"/></clipPath>
  <g clip-path="url(#cam-clip)"><rect x="0" y="0" width="720" height="236" fill="#F3E3DF"/><g id="cam-wall"></g><g id="cam-cap"></g></g>
  <line x1="0" y1="236" x2="720" y2="236" stroke="${C.rule}"/>
  <g id="cam-plot"></g>`;
  const wall = $('#cam-wall', svg), cap = $('#cam-cap', svg), plot = $('#cam-plot', svg), ang = $('#cam-ang'), out = $('#cam-out');
  const X0 = 210, L = 290, yT = 74, yB = 166;
  /* wall surface: conforms over the capsule, haustral folds elsewhere */
  function surf(xs, off, top) {
    const xw = xs + off, inCap = smooth(Math.min((xs - X0 + 40) / 50, (X0 + L + 30 - xs) / 50));
    const q = ((xw % 150) + 150) % 150, pouch = Math.sin(Math.PI * q / 150) ** 1.3;
    const dev = lerp(5 + 28 * pouch, 2 + 3 * pouch, inCap);
    return top ? yT - dev : yB + dev;
  }
  function draw() {
    const off = 2 * S * th / 240;                      /* body advance in px, camera follows body */
    let top = 'M0 0', bot = 'M0 236', vt = '';
    for (let x = 0; x <= 720; x += 6) { top += ` L${x} ${surf(x, off, 1).toFixed(1)}`; bot += ` L${x} ${surf(x, off, 0).toFixed(1)}`; }
    top += ' L720 0 Z'; bot += ' L720 236 Z';
    for (let i = 0; i < 9; i++) { const x = ((i * 97 - off) % 760 + 760) % 760 - 20; vt += `<path d="M${x} ${10 + (i % 3) * 9} q 12 6 22 -2 t 20 4" fill="none" stroke="#A3443C" stroke-opacity=".28"/><path d="M${x + 30} ${222 - (i % 3) * 8} q 12 -6 22 2 t 20 -4" fill="none" stroke="#A3443C" stroke-opacity=".28"/>`; }
    wall.innerHTML = `<path d="${top}" fill="${U(svg, 'tissT')}"/><path d="${bot}" fill="${U(svg, 'tissB')}"/>${vt}
      <path d="${top.replace(/ L720 0 Z$/, '').replace(/^M0 0 L/, 'M')}" fill="none" stroke="#F6D3CB" stroke-width="2"/>
      <path d="${bot.replace(/ L720 236 Z$/, '').replace(/^M0 236 L/, 'M')}" fill="none" stroke="#F6D3CB" stroke-width="2"/>`;
    /* capsule */
    let c = `<path d="M${X0} ${yT + 6} H${X0 + L - 40} A46 46 0 0 1 ${X0 + L - 40} ${yB - 6} H${X0} Z" fill="${U(svg, 'resin')}" fill-opacity=".72" stroke="#7E8890"/>`;
    /* cam drum seen through the shell, groove phase follows the cam angle */
    let g = '';
    for (let x = X0 + 60; x <= X0 + 200; x += 3) { const yy = 120 + 13 * Math.sin((x - X0) / 140 * 2 * Math.PI * 1.5 - th * Math.PI / 180); g += (x === X0 + 60 ? 'M' : 'L') + x + ' ' + yy.toFixed(1); }
    c += `<rect x="${X0 + 56}" y="98" width="150" height="44" rx="4" fill="${U(svg, 'dark')}"/><path d="${g}" fill="none" stroke="#C8CDD2" stroke-width="2"/>`;
    c += `<rect x="${X0 + 14}" y="104" width="40" height="32" rx="3" fill="${U(svg, 'metal')}"/><path d="M${X0} 120 C ${X0 - 30} 118 ${X0 - 50} 128 ${X0 - 90} 124" fill="none" stroke="#3B3B3B" stroke-width="3"/>`;
    /* sliders: upper and lower touch the mucosa; side slider is on the near face */
    const sl = (i, y, hgt, dir) => {
      const thi = th + ph[i], x = X0 + 30 + u(thi), sld = sliding(thi);
      let s = `<rect x="${x}" y="${y}" width="200" height="${hgt}" rx="2" fill="${U(svg, 'resin')}" stroke="#86909A" stroke-width=".8"/>`;
      if (dir) { for (let q = 0; q < 20; q++) s += `<rect x="${x + 4 + q * 10}" y="${dir < 0 ? y - 3 : y + hgt}" width="5" height="3" fill="#A9B0B6"/>`;
        s += `<rect x="${x}" y="${dir < 0 ? y - 5 : y + hgt + 3}" width="200" height="2" fill="${sld ? C.force : C.grip}" opacity=".9"/>`; }
      if (sld) s += `<path d="M${x + 70} ${y + hgt / 2} h 60" stroke="${C.force}" stroke-width="1.6" marker-end="url(#cam-arc)"/>`;
      return s;
    };
    c += sl(0, yT + 1, 9, -1) + sl(2, yB - 10, 9, 1) + `<g opacity=".8">${sl(1, 146, 8, 0)}</g>`;
    c += label(X0 + L + 16, 106, 'front', 's') + label(X0 - 4, 96, 'motor', 's r');
    cap.innerHTML = c;
    /* plot */
    const ox = 90, oy = 400, pw = 590, hh = 26;
    let p = label(24, 262, 'slider displacement relative to the body, over one cam revolution', 'h');
    for (let i = 0; i < 3; i++) {
      const y0 = 300 + i * 38; let d = '';
      for (let a = 0; a <= 360; a += 4) d += (a ? 'L' : 'M') + (ox + a / 360 * pw).toFixed(1) + ' ' + (y0 - u(a + ph[i]) / S * hh * .5).toFixed(1);
      const a0 = ((240 - ph[i]) % 360 + 360) % 360, a1 = a0 + 120;
      const band = (s, e) => `<rect x="${ox + s / 360 * pw}" y="${y0 - 16}" width="${(e - s) / 360 * pw}" height="32" fill="${C.forceT}"/>`;
      p += a1 <= 360 ? band(a0, a1) : band(a0, 360) + band(0, a1 - 360);
      p += `<line x1="${ox}" y1="${y0}" x2="${ox + pw}" y2="${y0}" class="gr"/><path d="${d}" fill="none" stroke="${C.grip}" stroke-width="1.6"/>${label(ox - 8, y0 + 4, name[i], 's r')}`;
    }
    p += `<line x1="${ox + th % 360 / 360 * pw}" y1="276" x2="${ox + th % 360 / 360 * pw}" y2="392" stroke="${C.ink}" stroke-width="1"/>`;
    p += [0, 120, 240, 360].map(a => label(ox + a / 360 * pw, 410, a + '°', 's c')).join('');
    p += `<rect x="${ox + pw - 150}" y="252" width="12" height="10" fill="${C.forceT}"/>${label(ox + pw - 132, 261, 'returning (sliding)', 's')}`;
    plot.innerHTML = p;
    ang.value = Math.round(th % 360); out.textContent = Math.round(th % 360) + '°';
  }
  const d = demo(svg, dt => { if (play) th = (th + dt * 60) % 1440; draw(); });
  const pb = $('#cam-play');
  pb.addEventListener('click', () => { play = !play; pb.textContent = play ? 'Pause' : 'Play'; pb.setAttribute('aria-pressed', String(play)); });
  ang.addEventListener('input', () => { play = false; pb.textContent = 'Play'; pb.setAttribute('aria-pressed', 'false'); th = +ang.value; draw(); });
})();

/* ============ PILLAR II · everting toroid in a narrowing ============ */
function toroid(svg, opts) {
  const W = +svg.viewBox.baseVal.width, H = +svg.viewBox.baseVal.height, cy = H / 2, R0 = opts.R0, R1 = opts.R1, xa = opts.xa, xb = opts.xb;
  const Rx = x => { const u = x < xa ? 0 : x > xb ? 0 : Math.sin(Math.PI * (x - xa) / (xb - xa)); return R0 - (R0 - R1) * smooth(u * 1.3); };
  let wt = 'M0 0', wb = `M0 ${H}`;
  for (let x = 0; x <= W; x += 5) { wt += ` L${x} ${(cy - Rx(x)).toFixed(1)}`; wb += ` L${x} ${(cy + Rx(x)).toFixed(1)}`; }
  const base = defs(svg, [['tissT', 'v'], ['tissB', 'v']], `<radialGradient id="${svg.id}-lobe" cx=".4" cy=".35" r=".75"><stop offset="0" stop-color="#E4F3F5"/><stop offset=".6" stop-color="#AFD5DD"/><stop offset="1" stop-color="#7FB2C0"/></radialGradient>`) +
    `<rect width="${W}" height="${H}" fill="#F7ECEA"/><path d="${wt} L${W} 0 Z" fill="${U(svg, 'tissT')}"/><path d="${wb} L${W} ${H} Z" fill="${U(svg, 'tissB')}"/>` +
    `<path d="${wt.replace(/^M0 0 L/, 'M')}" fill="none" stroke="#F6D3CB" stroke-width="2"/><path d="${wb.replace(new RegExp('^M0 ' + H + ' L'), 'M')}" fill="none" stroke="#F6D3CB" stroke-width="2"/>`;
  const rin = opts.rin, A = opts.area;
  return { base, frame(X, s) {
    const R = Rx(X), b = (R - rin) / 2, a = Math.min(A / b, opts.amax), yc = (R + rin) / 2, reff = Math.sqrt((a * a + b * b) / 2);
    let g = '';
    for (const sgn of [-1, 1]) {
      const y0 = cy + sgn * yc;
      g += `<ellipse cx="${X}" cy="${y0}" rx="${a}" ry="${b}" fill="url(#${svg.id}-lobe)" stroke="#5F8E9B" stroke-width="1.4"/>`;
      for (let k = 0; k < 10; k++) {
        const phi = k / 10 * 2 * Math.PI + (sgn > 0 ? 1 : -1) * s / reff;
        g += `<circle cx="${(X + a * Math.cos(phi)).toFixed(1)}" cy="${(y0 + b * Math.sin(phi)).toFixed(1)}" r="${opts.mr}" fill="#2E5966"/>`;
      }
    }
    return { g, a, b, R };
  } };
}
(() => {
  const svg = $('#rv'); if (!svg) return;
  const T = toroid(svg, { R0: 78, R1: 44, xa: 330, xb: 560, rin: 6, area: 3300, amax: 175, mr: 2.6 });
  svg.innerHTML = T.base + `<g id="rv-g"></g>`;
  const g = $('#rv-g', svg);
  function draw(t) {
    const s = (t * 46) % 900, X = s - 120;
    const f = T.frame(X, s);
    g.innerHTML = f.g + `<path d="M${X - 18} 120 h 40" stroke="${C.lub}" stroke-width="1.8" marker-end="url(#rv-arg)"/>` +
      label(16, 20, 'lumen wall', 's w') + label(445, 20, 'narrowing', 's c w') +
      label(16, 232, 'membrane markers: still on the wall, fast on the inside', 's w');
  }
  demo(svg, (dt, t) => draw(t));
  const th = $('#rv-thumb');
  if (th) { const T2 = toroid(th, { R0: 70, R1: 40, xa: 200, xb: 330, rin: 5, area: 2400, amax: 110, mr: 2.2 }); th.innerHTML = T2.base + T2.frame(120, 0).g; }
})();

/* ============ PILLAR II · next: force-limiting shaft in a vessel bend ============ */
(() => {
  const svg = $('#fl'); if (!svg) return;
  let mode = 1, a = +$('#fl-x').value;
  const DL = 8, PX = 46, N = 6, CL = 10, CS = 5;          /* indentation at the limit, feed range, cells */
  const dem = a => Math.max(0, 300 + PX * a + 8 - 330);   /* advance demanded at the wall */
  const Fc = a => dem(a) / DL, Fl = a => { const d = dem(a); return d <= DL ? d / DL : 1 + .06 * (d - DL) / DL; };
  svg.innerHTML = defs(svg, [['tissT', 'v'], ['poly', 'v']], `<radialGradient id="fl-hot"><stop offset="0" stop-color="#B3261E" stop-opacity=".75"/><stop offset="1" stop-color="#B3261E" stop-opacity="0"/></radialGradient>`) + `
  <rect x="0" y="0" width="410" height="300" fill="${U(svg, 'tissT')}"/>${fibres(0, 410, 10, 290, 14, 3)}
  <g id="fl-scene"></g>
  <g id="fl-plot"></g>`;
  const scene = $('#fl-scene', svg), plot = $('#fl-plot', svg);
  const ox = 470, oy = 300, pw = 220, ph = 220, Xp = v => ox + v * pw, Yp = F => oy - F / 3 * ph;
  function draw() {
    const d = dem(a), del = mode ? (d <= DL ? d : DL + .06 * (d - DL)) : d, c = d - del;   /* wall indentation, segment compression */
    const F = mode ? Fl(a) : Fc(a), tipX = 330 + del - 8;
    /* lumen with the dented outer wall */
    let wallR = '';
    for (let y = 0; y <= 230; y += 4) wallR += ` L${(330 + del * Math.exp(-(((y - 190) / 24) ** 2))).toFixed(1)} ${y}`;
    let s = `<path d="M0 150 H220 Q250 150 250 120 V0 L330 0${wallR} L330 230 H0 Z" fill="#F7ECEA"/>`;
    s += `<path d="M330 0${wallR}" fill="none" stroke="#F6D3CB" stroke-width="2"/>`;
    if (F > .05) s += `<ellipse cx="${336 + del}" cy="190" rx="${16 + 10 * Math.min(F, 3)}" ry="${22 + 12 * Math.min(F, 3)}" fill="url(#fl-hot)" opacity="${Math.min(1, F / 2.2)}"/>`;
    /* shaft: proximal tube, responsive segment, tip */
    const segE = tipX - 26, segL = N * CL - c, segS = segE - segL;
    s += `<rect x="-4" y="182" width="${segS + 4}" height="16" fill="${U(svg, 'poly')}" stroke="#5E8CA3" stroke-width=".8"/>`;
    if (mode) {
      let cells = '', x = segS;
      for (let i = 0; i < N; i++) {
        const snapped = clamp(c / (CL - CS) - (N - 1 - i), 0, 1), len = CL - (CL - CS) * snapped, hgt = 8 + 3 * snapped;
        cells += `<path d="M${x} ${190 - hgt} L${x + len / 2} ${190 - hgt + (snapped > .5 ? 6 : -1)} L${x + len} ${190 - hgt} M${x} ${190 + hgt} L${x + len / 2} ${190 + hgt - (snapped > .5 ? 6 : -1)} L${x + len} ${190 + hgt} M${x} ${190 - hgt} V${190 + hgt}" fill="none" stroke="${snapped > .5 ? C.force : '#3F6F87'}" stroke-width="1.4"/>`;
        x += len;
      }
      s += `<rect x="${segS}" y="180" width="${segL}" height="20" fill="#E6F1F6" stroke="#5E8CA3" stroke-width=".8"/>${cells}`;
    } else s += `<rect x="${segS}" y="182" width="${segL}" height="16" fill="${U(svg, 'poly')}" stroke="#5E8CA3" stroke-width=".8"/>`;
    s += `<rect x="${segE}" y="182" width="${tipX - segE}" height="16" fill="${U(svg, 'poly')}" stroke="#5E8CA3" stroke-width=".8"/><circle cx="${tipX}" cy="190" r="8" fill="${U(svg, 'poly')}" stroke="#5E8CA3" stroke-width=".8"/>`;
    s += `<path d="M30 214 h 40" stroke="${C.ink}" stroke-width="1.4" marker-end="url(#fl-ar)"/>${label(30, 230, 'advance', 's')}`;
    s += label(12, 22, 'vessel wall', 's w') + label(262, 22, 'branch', 's');
    if (mode) s += `${leader(segS + segL / 2, 178, segS + segL / 2 - 20, 128)}${label(segS + segL / 2 - 24, 124, 'responsive segment', 's r')}`;
    s += `<rect x="16" y="252" width="196" height="38" rx="5" fill="#fff" fill-opacity=".9"/>${label(26, 268, 'force on the vessel wall', 's')}<text x="26" y="284" class="h" fill="${F > 1.05 ? C.force : C.ink}">${f1(F)} × F_lim</text>`;
    scene.innerHTML = s;
    /* plot */
    let p = `<rect x="430" y="40" width="280" height="300" fill="none"/>${label(ox, 52, 'tip force against advance', 'h')}`;
    p += [0, 1, 2, 3].map(F => `<line x1="${ox}" y1="${Yp(F)}" x2="${ox + pw}" y2="${Yp(F)}" class="gr"/>${label(ox - 8, Yp(F) + 4, F, 's r')}`).join('');
    p += `<path d="M${ox} ${oy - ph - 6} V${oy} H${ox + pw}" class="ax"/>${label(ox + pw / 2, oy + 20, 'advance', 's c')}${label(ox - 30, oy - ph / 2, 'F / F_lim', 's c', `transform="rotate(-90 ${ox - 30} ${oy - ph / 2})"`)}`;
    p += `<line x1="${ox}" y1="${Yp(1)}" x2="${ox + pw}" y2="${Yp(1)}" stroke="${C.force}" stroke-dasharray="5 4"/>${label(ox + 6, Yp(1) - 6, 'F_lim', 's')}`;
    const crv = fn => { let q = ''; for (let k = 0; k <= 100; k++) { const v = k / 100; q += (k ? 'L' : 'M') + Xp(v).toFixed(1) + ' ' + Yp(Math.min(3, fn(v))).toFixed(1); } return q; };
    p += `<path d="${crv(Fc)}" fill="none" stroke="${mode ? '#B6BDC4' : C.ink}" stroke-width="${mode ? 1.4 : 2.2}"/><path d="${crv(Fl)}" fill="none" stroke="${mode ? C.lub : '#B6BDC4'}" stroke-width="${mode ? 2.2 : 1.4}"/>`;
    p += label(Xp(.9), Yp(Math.min(3, Fc(.9))) - 8, 'conventional', 's r') + label(Xp(1), Yp(1) + 24, 'force-limiting', 's r');
    p += `<circle cx="${Xp(a)}" cy="${Yp(Math.min(3, F))}" r="5" fill="${mode ? C.lub : C.ink}"/>`;
    plot.innerHTML = p;
  }
  draw();
  $('#fl-x').addEventListener('input', e => { a = +e.target.value; draw(); });
  $$('#fl-ctl [data-m]').forEach(b => b.addEventListener('click', () => { mode = +b.dataset.m; pressGroup($('#fl-ctl'), '[data-m]', b); draw(); }));
})();

/* ============ PILLAR III · two friction-control modules walking ============ */
(() => {
  const svg = $('#iw'); if (!svg) return;
  let g = 1, play = true, xr = 0, xf = 140, cyc = 0; const cam0 = (0 + 140 + 92) / 2 - 330;
  const L0 = 140, ST = 36, T = 4, ML = 92;
  const len = u => L0 + ST * (u < .5 ? u * 2 : 2 - u * 2);
  const sched = (gg, u) => { const ext = u < .5; if (gg === 1) return ext ? 'f' : 'r'; if (gg === -1) return ext ? 'r' : 'f'; return ''; };
  svg.innerHTML = defs(svg, [['metal', 'v'], ['steel', 'v'], ['blue', 'v'], ['sub', 'v']]) + `
  <clipPath id="iw-clip"><rect x="0" y="0" width="720" height="196"/></clipPath>
  <g clip-path="url(#iw-clip)"><g id="iw-world"></g><g id="iw-sys"></g></g>
  <line x1="0" y1="196" x2="720" y2="196" stroke="${C.rule}"/>
  <g id="iw-chart"></g>`;
  const world = $('#iw-world', svg), sys = $('#iw-sys', svg), chart = $('#iw-chart', svg);
  function module(x, on, t, lab) {
    const y = 100, h = 46;
    let s = `<rect x="${x}" y="${y}" width="${ML}" height="${h}" rx="5" fill="${U(svg, 'metal')}" stroke="#6E7780" stroke-width=".7"/>`;
    s += `<rect x="${x + ML / 2 - 14}" y="${y - 1}" width="28" height="${h + 2}" rx="2" fill="${U(svg, 'blue')}"/>`;
    s += `<rect x="${x}" y="${y}" width="8" height="${h}" rx="3" fill="${U(svg, 'steel')}"/><rect x="${x + ML - 8}" y="${y}" width="8" height="${h}" rx="3" fill="${U(svg, 'steel')}"/>`;
    if (on) {
      const p = .5 + .5 * Math.sin(t * 40);
      s += `<rect x="${x - 3}" y="${y - 3}" width="${ML + 6}" height="${h + 6}" rx="7" fill="none" stroke="${C.lub}" stroke-opacity="${.35 + .4 * p}" stroke-width="1.5"/>`;
      s += `<rect x="${x + 4}" y="${y + h}" width="${ML - 8}" height="3" fill="${C.lub}" opacity=".85"/>`;
      for (let k = 0; k < 3; k++) s += `<path d="M${x + 20 + k * 26} ${y - 8} q 4 -4 8 0 t 8 0" fill="none" stroke="${C.lub}" stroke-opacity="${.3 + .5 * p}"/>`;
    } else s += `<rect x="${x + 4}" y="${y + h}" width="${ML - 8}" height="3" fill="${C.grip}" opacity=".8"/>`;
    return s + label(x + ML / 2, 92 - (on ? 6 : 0), lab + (on ? ': glides' : ': grips'), 's c');
  }
  function draw(t) {
    const u = (cyc % 1), l = xf - xr, cam = (xr + xf + ML) / 2 - 330;
    let w = `<rect x="0" y="149" width="720" height="47" fill="${U(svg, 'sub')}"/><line x1="0" y1="149" x2="720" y2="149" stroke="#C59A8C"/>`;
    for (let k = -2; k < 40; k++) { const x = k * 24 - ((cam % 24) + 24) % 24; const big = ((k + Math.floor(cam / 24)) % 5 + 5) % 5 === 0; w += `<line x1="${x}" y1="196" x2="${x}" y2="${big ? 180 : 188}" stroke="#8E6A5F"/>`; }
    w += label(12, 176, 'substrate · reference marks fixed to it', 's');
    world.innerHTML = w;
    const on = sched(g, u), X = v => v - cam;
    let s = `<path d="M${X(xr) + 4} 123 C ${X(xr) - 60} 120 ${X(xr) - 120} 132 ${X(xr) - 260} 126" fill="none" stroke="#6B4A32" stroke-width="3"/>`;
    s += `<rect x="${X(xr) + ML}" y="114" width="${Math.min(l - ML, 78)}" height="18" fill="${U(svg, 'steel')}"/><rect x="${X(xr) + ML + 4}" y="118" width="${l - ML}" height="10" fill="${U(svg, 'metal')}"/>`;
    s += module(X(xr), on === 'r', t, 'rear') + module(X(xf), on === 'f', t, 'front');
    s += leader(X(xr) + ML + (l - ML) / 2, 114, X(xr) + ML + (l - ML) / 2, 62) + label(X(xr) + ML + (l - ML) / 2, 56, 'linear actuator', 's c');
    s += `<rect x="560" y="12" width="148" height="40" rx="5" fill="#fff" stroke="${C.rule}"/>${label(570, 28, 'net travel of the centre', 's')}<text x="570" y="45" class="h">${((cam - cam0) / 92 * 1).toFixed(2)} module lengths</text>`;
    sys.innerHTML = s;
    /* schedule chart */
    const ox = 150, pw = 540, rows = [['actuator', 'ext'], ['front module', 'f'], ['rear module', 'r']];
    let c = label(24, 222, 'one gait cycle', 'h');
    rows.forEach(([n, k], i) => {
      const y = 246 + i * 40;
      c += label(ox - 10, y + 14, n, 's r') + `<line x1="${ox}" y1="${y + 20}" x2="${ox + pw}" y2="${y + 20}" class="gr"/>`;
      if (k === 'ext') c += `<path d="M${ox} ${y + 20} L${ox + pw / 2} ${y} L${ox + pw} ${y + 20}" fill="none" stroke="${C.ink2}" stroke-width="1.5"/>${label(ox + pw / 4, y + 34, 'extend', 's c')}${label(ox + pw * .75, y + 34, 'contract', 's c')}`;
      else for (const [a0, a1] of [[0, .5], [.5, 1]]) {
        if (sched(g, (a0 + a1) / 2) === k) c += `<rect x="${ox + a0 * pw}" y="${y + 4}" width="${(a1 - a0) * pw}" height="16" rx="2" fill="${C.lub}"/>${label(ox + (a0 + a1) / 2 * pw, y + 16, 'vibration on: glides', 's c w')}`;
        else c += `<rect x="${ox + a0 * pw}" y="${y + 14}" width="${(a1 - a0) * pw}" height="6" rx="1" fill="${C.grip}" opacity=".55"/>`;
      }
    });
    c += `<line x1="${ox + u * pw}" y1="240" x2="${ox + u * pw}" y2="372" stroke="${C.ink}"/>`;
    c += label(ox + pw, 392, g === 0 ? 'equal friction: the modules share the stroke and the centre stays put' : g === 1 ? 'forward: the vibrating module is always the one that moves' : 'backward: same hardware, the schedule is reversed', 's r');
    chart.innerHTML = c;
  }
  function step(dt) {
    const u0 = cyc % 1; cyc += dt / T; const u1 = cyc % 1;
    const dl = (u1 < u0 ? len(1) - len(u0) + len(u1) - len(0) : len(u1) - len(u0));
    const on = sched(g, u1);
    if (on === 'f') xf += dl; else if (on === 'r') xr -= dl; else { xr -= dl / 2; xf += dl / 2; }
  }
  const d = demo(svg, (dt, t) => { if (play) step(dt); draw(t); });
  const pb = $('#iw-play');
  pb.addEventListener('click', () => { play = !play; pb.textContent = play ? 'Pause' : 'Play'; pb.setAttribute('aria-pressed', String(play)); });
  $$('#iw-ctl [data-g]').forEach(b => b.addEventListener('click', () => { g = +b.dataset.g; pressGroup($('#iw-ctl'), '[data-g]', b); draw(d.t); }));
})();

/* ============ PILLAR III · next: quadruped with a friction channel ============ */
(() => {
  const svg = $('#ff'); if (!svg) return;
  let use = 1;
  const T = 1.6, beta = .6, LS = 64, L1 = 58, L2 = 58, GY = 176;
  const legs = [ // name, offset, hip x, front?, near?
    ['LF', 0, 418, true, true], ['RF', .5, 418, true, false], ['LH', .5, 262, false, true], ['RH', 0, 262, false, false]];
  const lub = (name, s) => use && (name === 'LF' || name === 'RH') && s > .3 && s < .75;   /* s: stance fraction */
  svg.innerHTML = defs(svg, [['dark', 'v'], ['steel', 'v'], ['metal', 'v']]) + `
  <clipPath id="ff-clip"><rect x="0" y="0" width="720" height="206"/></clipPath>
  <g clip-path="url(#ff-clip)"><g id="ff-world"></g><g id="ff-bot"></g></g>
  <line x1="0" y1="206" x2="720" y2="206" stroke="${C.rule}"/><g id="ff-chart"></g>`;
  const world = $('#ff-world', svg), bot = $('#ff-bot', svg), chart = $('#ff-chart', svg);
  function ik(hx, hy, fx, fy, front) {
    const dx = fx - hx, dy = fy - hy, D = Math.min(Math.hypot(dx, dy), L1 + L2 - .5), th = Math.atan2(dy, dx), al = Math.acos((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D));
    const k1 = [hx + L1 * Math.cos(th + al), hy + L1 * Math.sin(th + al)], k2 = [hx + L1 * Math.cos(th - al), hy + L1 * Math.sin(th - al)];
    return front ? (k1[0] < k2[0] ? k1 : k2) : (k1[0] > k2[0] ? k1 : k2);
  }
  function draw(t) {
    const v = LS / (beta * T), cam = v * t;
    let w = `<rect x="0" y="${GY + 6}" width="720" height="24" fill="url(#ff-ground)"/><line x1="0" y1="${GY + 6}" x2="720" y2="${GY + 6}" stroke="#7D776D" stroke-width="1.5"/>`;
    for (let k = -1; k < 32; k++) { const x = k * 30 - (cam % 30); w += `<line x1="${x}" y1="${GY + 6}" x2="${x}" y2="${GY + 12}" stroke="#7D776D"/>`; }
    world.innerHTML = w;
    let far = '', near = '';
    for (const [n, off, hx0, front, nr] of legs) {
      const ph = ((t / T + off) % 1 + 1) % 1, hx = hx0 + (nr ? 0 : 10), hy = 112 - (nr ? 0 : 6);
      let fx, fy, st = ph < beta, s = ph / beta;
      if (st) { fx = hx + LS / 2 - s * LS; fy = GY - (nr ? 0 : 3); }
      else { const q = (ph - beta) / (1 - beta); fx = hx - LS / 2 + q * LS; fy = GY - (nr ? 0 : 3) - 24 * Math.sin(Math.PI * q); }
      const [kx, ky] = ik(hx, hy, fx, fy, front);
      const col = nr ? '#3B434B' : '#8D959D', lb = st && lub(n, s);
      let g = `<path d="M${hx} ${hy} L${kx} ${ky}" stroke="${col}" stroke-width="${nr ? 11 : 9}" stroke-linecap="round"/><path d="M${kx} ${ky} L${fx} ${fy}" stroke="${col}" stroke-width="${nr ? 7 : 6}" stroke-linecap="round"/>`;
      g += `<circle cx="${hx}" cy="${hy}" r="${nr ? 9 : 7}" fill="${nr ? '#59626B' : '#A3AAB1'}"/><circle cx="${kx}" cy="${ky}" r="${nr ? 6 : 5}" fill="${nr ? '#6A737C' : '#B0B6BC'}"/>`;
      g += `<circle cx="${fx}" cy="${fy}" r="${nr ? 6 : 5}" fill="${nr ? '#22282D' : '#7C848C'}"/>`;
      if (st) g += `<rect x="${fx - 10}" y="${GY + 5}" width="20" height="3" rx="1" fill="${lb ? C.lub : C.grip}" opacity="${nr ? .95 : .55}"/>`;
      if (lb && nr) g += `<ellipse cx="${fx}" cy="${fy + 2}" rx="13" ry="5" fill="none" stroke="${C.lub}" stroke-width="1.4"/>${label(fx, GY + 26, 'lubricated', 's c')}`;
      if (nr) near += g; else far += g;
    }
    const body = `<rect x="236" y="84" width="210" height="44" rx="12" fill="${U(svg, 'dark')}"/><rect x="250" y="80" width="182" height="10" rx="4" fill="${U(svg, 'steel')}"/>
      <rect x="440" y="92" width="26" height="26" rx="6" fill="#30363C"/><circle cx="458" cy="105" r="6" fill="#0F1316" stroke="#6E7A85"/>${label(340, 70, 'quadruped, side view', 's c')}`;
    bot.innerHTML = far + body + near;
    /* footfall diagram */
    const ox = 130, pw = 560, rows = ['LF', 'RF', 'LH', 'RH'];
    let c = label(24, 226, 'footfall diagram, two strides', 'h');
    rows.forEach((n, i) => {
      const off = legs.find(l => l[0] === n)[1], y = 242 + i * 28;
      c += label(ox - 10, y + 13, n, 's r') + `<line x1="${ox}" y1="${y + 9}" x2="${ox + pw}" y2="${y + 9}" class="gr"/>`;
      for (let cy = -1; cy < 3; cy++) {
        const a0 = cy - off, a1 = a0 + beta;
        const seg = (s0, s1, col) => { const x0 = clamp(s0 / 2, 0, 1), x1 = clamp(s1 / 2, 0, 1); if (x1 > x0) c += `<rect x="${ox + x0 * pw}" y="${y}" width="${(x1 - x0) * pw}" height="18" fill="${col}"/>`; };
        seg(a0, a1, '#5A6878');
        if (use && (n === 'LF' || n === 'RH')) seg(a0 + .3 * beta, a0 + .75 * beta, C.lub);
      }
    });
    const cu = (t / T) % 2;
    c += `<line x1="${ox + cu / 2 * pw}" y1="236" x2="${ox + cu / 2 * pw}" y2="${242 + 4 * 28}" stroke="${C.ink}"/>`;
    c += `<rect x="${ox}" y="360" width="14" height="10" fill="#5A6878"/>${label(ox + 20, 369, 'stance', 's')}<rect x="${ox + 90}" y="360" width="14" height="10" fill="${C.lub}"/>${label(ox + 110, 369, 'stance, friction reduced', 's')}`;
    chart.innerHTML = c;
  }
  const d = demo(svg, (dt, t) => draw(t));
  $$('#ff-ctl [data-u]').forEach(b => b.addEventListener('click', () => { use = +b.dataset.u; pressGroup($('#ff-ctl'), '[data-u]', b); draw(d.t); }));
})();

/* ============ vision bar: where you are ============ */
(() => {
  const secs = $$('main .sec[data-s]'), here = $('#here'), top = $('#top');
  const links = $$('.vbar [data-s]'), blocks = $$('.vbar .vb-p');
  let cur = null;
  function update() {
    const lim = innerHeight * .38;
    let s = null;
    for (const el of secs) if (el.getBoundingClientRect().top < lim) s = el;
    const id = s ? s.dataset.s : 'overview';
    if (id === cur) return; cur = id;
    links.forEach(a => a.classList.toggle('on', a.dataset.s === id));
    blocks.forEach(b => b.classList.toggle('on', !!b.querySelector(`[data-s="${id}"]`)));
    if (s) {
      const pc = getComputedStyle(s).getPropertyValue('--pc').trim();
      here.style.setProperty('--hc', pc || 'var(--navy)');
      here.innerHTML = `<span>${s.dataset.t}</span>${$('h2', s).textContent}`;
    } else { here.style.removeProperty('--hc'); here.innerHTML = '<span>Overview</span>The program on one page'; }
  }
  addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
  addEventListener('resize', update); update();
})();
})();
