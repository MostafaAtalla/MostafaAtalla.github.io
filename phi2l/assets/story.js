/* PHi²L faculty package · companion pages: section bar, publication filter, friction-ramp Lab */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- section bar: where you are ---------- */
(() => {
  const secs = $$('main .sec[data-s]'), here = $('#here'), links = $$('.sbar [data-s]');
  if (!secs.length || !here) return;
  let cur = null;
  function update() {
    const lim = innerHeight * .38; let s = null;
    for (const el of secs) if (el.getBoundingClientRect().top < lim) s = el;
    const id = s ? s.dataset.s : 'overview';
    if (id === cur) return; cur = id;
    links.forEach(a => { const on = a.dataset.s === id; a.classList.toggle('on', on); if (on && a.scrollIntoView && innerWidth < 560) a.parentElement.scrollTo({ left: a.offsetLeft - 16, behavior: RM ? 'auto' : 'smooth' }); });
    here.innerHTML = s ? `<span>${s.dataset.t}</span>${$('h2', s).textContent}` : here.dataset.home || here.innerHTML;
  }
  here.dataset.home = here.innerHTML;
  addEventListener('scroll', () => requestAnimationFrame(update), { passive: true });
  addEventListener('resize', update); update();
})();

/* ---------- publication filter ---------- */
(() => {
  const g = $('#pf'); if (!g) return;
  g.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    $$('button', g).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
    $$('#pl li').forEach(li => { li.hidden = !(b.dataset.f === 'all' || li.dataset.t === b.dataset.f); });
  });
})();

/* ---------- teaching Lab: friction ramp ---------- */
(() => {
  const svg = $('#ramp'); if (!svg) return;
  const MAT = [
    { n: 'wood on steel', mu: .40, top: '#D9B27C', bot: '#B98A50', grain: '#9C6E3A' },
    { n: 'rubber on steel', mu: .70, top: '#4A4F55', bot: '#2C3035', grain: '' },
    { n: 'PTFE on steel', mu: .05, top: '#F4F4F1', bot: '#D9DAD6', grain: '' },
    { n: 'wood on a vibrating plate', mu: .14, top: '#D9B27C', bot: '#B98A50', grain: '#9C6E3A', vib: true }];
  const SIZE = { 0.2: [44, 26], 1: [62, 36], 5: [92, 52] };
  let k = 0, m = 1, mode = 'game', th = 0, s = 330, phase = 'idle', v = 0, rounds = 0, best = null, masses = new Set();
  const H = [70, 318], L = 430, deg = Math.PI / 180;
  const thS = () => Math.atan(MAT[k].mu) / deg;
  svg.innerHTML = `<defs>
    <linearGradient id="rp-steel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#E9EDF0"/><stop offset=".5" stop-color="#B9C1C8"/><stop offset="1" stop-color="#8A939B"/></linearGradient>
    <linearGradient id="rp-post" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#7D868E"/><stop offset=".35" stop-color="#E3E7EA"/><stop offset="1" stop-color="#6C757D"/></linearGradient>
    <pattern id="rp-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="8" stroke="#A39C90"/></pattern>
    <marker id="rp-ac" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#C0532F"/></marker><marker id="rp-an" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#2B4A70"/></marker><marker id="rp-ag" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#2F8073"/></marker></defs>
    <rect x="0" y="328" width="520" height="18" fill="url(#rp-hatch)"/><line x1="0" y1="328" x2="520" y2="328" stroke="#7D776D" stroke-width="1.5"/>
    <g id="rp-scene"></g>
    <rect x="532" y="18" width="176" height="344" rx="8" fill="#fff" stroke="#D8D4CC"/>
    <g id="rp-panel"></g>`;
  const scene = $('#rp-scene', svg), panel = $('#rp-panel', svg);
  const P = (t, n = 0) => { const c = Math.cos(th * deg), sn = Math.sin(th * deg); return [H[0] + t * c - n * sn, H[1] - t * sn - n * c]; };
  const T = (x, y, t, cls = 's', ex = '') => `<text x="${x}" y="${y}" class="${cls}" ${ex}>${t}</text>`;
  function draw(t) {
    const mat = MAT[k], [bw, bh] = SIZE[m], c = Math.cos(th * deg), sn = Math.sin(th * deg);
    const E = P(L), u = [c, -sn], nd = [sn, c];
    let g = '';
    /* protractor */
    for (let a = 0; a <= 60; a += 5) { const r1 = a % 10 ? 104 : 98, x1 = H[0] + 110 * Math.cos(a * deg), y1 = H[1] - 110 * Math.sin(a * deg), x2 = H[0] + r1 * Math.cos(a * deg), y2 = H[1] - r1 * Math.sin(a * deg); g += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#8A939D"/>`; if (!(a % 10)) g += T(H[0] + 122 * Math.cos(a * deg), H[1] - 122 * Math.sin(a * deg) + 4, a + '°', 's c'); }
    g += `<path d="M${H[0] + 110} ${H[1]} A110 110 0 0 0 ${H[0] + 110 * Math.cos(60 * deg)} ${H[1] - 110 * Math.sin(60 * deg)}" fill="none" stroke="#8A939D"/>`;
    /* support post at the free end */
    g += `<rect x="${E[0] - 7}" y="${E[1] + 6}" width="14" height="${Math.max(0, 328 - E[1] - 6)}" fill="url(#rp-post)"/><rect x="${E[0] - 11}" y="${Math.min(300, E[1] + 50)}" width="22" height="${Math.max(0, 328 - Math.min(300, E[1] + 50))}" fill="url(#rp-post)"/><rect x="${E[0] - 22}" y="322" width="44" height="6" fill="#6C757D"/>`;
    /* ramp plate */
    const q = [P(0), E, [E[0] + 9 * nd[0], E[1] + 9 * nd[1]], [H[0] + 9 * nd[0], H[1] + 9 * nd[1]]];
    g += `<polygon points="${q.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}" fill="url(#rp-steel)" stroke="#6F7880" stroke-width=".8"/>`;
    if (mat.vib) { const pz = [P(180, -9), P(260, -9), P(260, -15), P(180, -15)]; g += `<polygon points="${pz.map(p => p.join(',')).join(' ')}" fill="#C8AC70" stroke="#94793F"/>`;
      const j = Math.sin(t * 60) * .8; for (let i = 0; i < 3; i++) { const a = P(150 + i * 70, 4 + j), b = P(175 + i * 70, 4 - j); g += `<path d="M${a[0]} ${a[1]} L${b[0]} ${b[1]}" stroke="#2F8073" stroke-opacity=".6"/>`; } }
    g += `<circle cx="${H[0]}" cy="${H[1]}" r="7" fill="#59626B"/><circle cx="${H[0]}" cy="${H[1]}" r="2.5" fill="#D9DEE2"/>`;
    const st = P(26, 0); g += `<g transform="translate(${st[0]} ${st[1]}) rotate(${-th})"><rect x="-6" y="-16" width="8" height="16" fill="#59626B"/></g>`;
    /* block */
    const bc = P(s, bh / 2);
    let blk = `<rect x="${-bw / 2}" y="${-bh / 2}" width="${bw}" height="${bh}" rx="2" fill="${mat.top}" stroke="${mat.bot}"/>`;
    if (mat.grain) for (let i = 1; i < 4; i++) blk += `<path d="M${-bw / 2 + 3} ${-bh / 2 + i * bh / 4} q ${bw / 3} ${i % 2 ? 2 : -2} ${bw - 6} 0" fill="none" stroke="${mat.grain}" stroke-opacity=".5"/>`;
    blk += `<text x="0" y="4" class="s c" ${k === 1 ? 'fill="#fff"' : ''}>${m} kg</text>`;
    g += `<g transform="translate(${bc[0].toFixed(1)} ${bc[1].toFixed(1)}) rotate(${-th})">${blk}</g>`;
    /* forces (explore) */
    if (mode === 'explore') {
      const sc = 26 * Math.cbrt(m), W = [bc[0], bc[1] + sc * 2.2], Nn = P(s, bh / 2 + sc * 2.2 * c), need = sn, avail = mat.mu * c, f = Math.min(need, avail) * sc * 2.2, F = [bc[0] + u[0] * f, bc[1] + u[1] * f];
      g += `<path d="M${bc[0]} ${bc[1]} L${W[0]} ${W[1]}" stroke="#C0532F" stroke-width="2.2" marker-end="url(#rp-ac)"/>${T(W[0] + 6, W[1], 'mg', 's')}`;
      g += `<path d="M${bc[0]} ${bc[1]} L${Nn[0]} ${Nn[1]}" stroke="#2B4A70" stroke-width="2.2" marker-end="url(#rp-an)"/>${T(Nn[0] + 6, Nn[1], 'N', 's')}`;
      if (f > 2) g += `<path d="M${bc[0]} ${bc[1]} L${F[0]} ${F[1]}" stroke="#2F8073" stroke-width="2.2" marker-end="url(#rp-ag)"/>${T(F[0] + 6, F[1] - 4, 'friction', 's')}`;
    }
    g += T(H[0] + 40, H[1] - 6, 'θ', 's');
    scene.innerHTML = g;
    /* panel */
    let p = T(546, 42, 'ramp angle', 's') + `<text x="546" y="66" class="h" style="font-size:22px">${th.toFixed(1)}°</text>`;
    p += T(546, 96, 'material', 's') + T(546, 114, mat.n, '');
    p += T(546, 144, 'block', 's') + T(546, 162, m + ' kg', '');
    const known = mode === 'explore' || phase === 'done' || rounds >= 2;
    p += T(546, 192, 'static friction coefficient', 's') + `<text x="546" y="212" class="h">${known ? 'μs = ' + mat.mu.toFixed(2) : 'μs = ?'}</text>`;
    if (mode === 'explore') {
      const need = Math.sin(th * deg), av = mat.mu * Math.cos(th * deg), mx = Math.max(need, av, .4);
      p += T(546, 244, 'friction needed / available', 's');
      p += `<rect x="546" y="252" width="${150 * need / mx}" height="12" fill="#C0532F" opacity=".8"/><rect x="546" y="270" width="${150 * av / mx}" height="12" fill="#2F8073" opacity=".8"/>`;
      p += T(546, 302, need > av ? 'needed > available: it slides' : 'available ≥ needed: it holds', 's');
      p += T(546, 330, 'tan θ = ' + Math.tan(th * deg).toFixed(2), '');
    } else {
      p += T(546, 244, 'your prediction', 's') + `<text x="546" y="264" class="h">${(+$('#rp-guess').value).toFixed(1)}°</text>`;
      if (phase === 'done') { const e = Math.abs(+$('#rp-guess').value - thS()); p += T(546, 296, 'slipped at ' + thS().toFixed(1) + '°', '') + T(546, 316, 'off by ' + e.toFixed(1) + '°', 's') + T(546, 340, 'tan ' + thS().toFixed(1) + '° = ' + mat.mu.toFixed(2), 's'); }
      else if (phase === 'tilting') p += T(546, 296, 'tilting…', 's');
      else if (phase === 'sliding') p += T(546, 296, 'it slips!', '');
      else p += T(546, 296, 'set a prediction,', 's') + T(546, 312, 'then tilt the ramp', 's');
    }
    panel.innerHTML = p;
  }
  let t0 = 0, raf = 0, last = 0;
  function loop(now) {
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now; t0 += dt;
    if (phase === 'tilting') { th = Math.min(60, th + 9 * dt); if (th >= thS()) { th = thS(); phase = 'sliding'; v = 0; } }
    if (phase === 'sliding' || (mode === 'explore' && th > thS() + 1e-6)) {
      const acc = 9.81 * (Math.sin(th * deg) - .8 * MAT[k].mu * Math.cos(th * deg)) * 140;
      v += Math.max(acc, 60) * dt; s = Math.max(30 + SIZE[m][0] / 2, s - v * dt);
      if (s <= 30 + SIZE[m][0] / 2 + .01 && phase === 'sliding') finish();
    }
    draw(t0);
    raf = (phase === 'tilting' || phase === 'sliding' || MAT[k].vib || (mode === 'explore' && th > thS())) ? requestAnimationFrame(loop) : 0;
  }
  const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } };
  function finish() {
    phase = 'done'; rounds++; masses.add(m);
    const e = Math.abs(+$('#rp-guess').value - thS()); best = best === null ? e : Math.min(best, e);
    $('#rp-n').textContent = rounds; $('#rp-err').textContent = e.toFixed(1) + '°'; $('#rp-best').textContent = best.toFixed(1) + '°';
    if (rounds >= 2 && masses.size >= 2) $('#rp-reveal').hidden = false;
  }
  function reset() { th = 0; s = 330; v = 0; phase = 'idle'; draw(t0); }
  $('#rp-go').addEventListener('click', () => { th = 0; s = 330; v = 0; phase = 'tilting'; if (RM) { th = thS(); s = 30 + SIZE[m][0] / 2; finish(); draw(t0); return; } kick(); });
  $('#rp-guess').addEventListener('input', e => { $('#rp-gout').textContent = (+e.target.value).toFixed(1) + '°'; if (phase === 'done') reset(); else draw(t0); });
  $('#rp-ang').addEventListener('input', e => { th = +e.target.value; $('#rp-aout').textContent = th.toFixed(1) + '°'; if (th <= thS()) { s = 330; v = 0; } draw(t0); kick(); });
  const group = (sel, fn) => $$(sel + ' button').forEach(b => b.addEventListener('click', () => { $$(sel + ' button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); fn(b); }));
  group('#rp-mat', b => { k = +b.dataset.k; mode === 'explore' ? (s = 330, v = 0, draw(t0), kick()) : reset(); if (MAT[k].vib) kick(); });
  group('#rp-mass', b => { m = +b.dataset.w; mode === 'explore' ? (s = 330, v = 0, draw(t0), kick()) : reset(); });
  group('#rp-mode', b => { mode = b.dataset.m; $('#rp-game').hidden = mode !== 'game'; $('#rp-exp').hidden = mode !== 'explore';
    if (mode === 'explore') { th = +$('#rp-ang').value; s = 330; v = 0; phase = 'idle'; draw(t0); kick(); } else reset(); });
  draw(0);
})();
})();
