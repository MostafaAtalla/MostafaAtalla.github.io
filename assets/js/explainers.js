/* Animated explainers:
   - .mg-anim  : mentoring as cultivation (support tapers as independence grows)
   - .pm-anim  : how the research pillars relate (contact, system, both together)
   Each runs only while visible and honours prefers-reduced-motion. */
(function () {
  const NS = "http://www.w3.org/2000/svg";
  const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  const lerp = (a, b, t) => a + (b - a) * t;

  function runWhileVisible(el, frame) {
    let raf = 0, on = false, t0 = 0, acc = 0;
    const loop = (now) => { if (!on) return; frame((acc + now - t0) / 1000); raf = requestAnimationFrame(loop); };
    const start = () => { if (on) return; on = true; t0 = performance.now(); raf = requestAnimationFrame(loop); };
    const stop = () => { if (!on) return; on = false; acc += performance.now() - t0; cancelAnimationFrame(raf); };
    if (reduce) { frame(null); return { reset() { acc = 0; frame(null); } }; }
    frame(0);
    if ("IntersectionObserver" in window) new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting ? start() : stop()), { threshold: 0.15 }).observe(el);
    else start();
    return { reset() { acc = 0; t0 = performance.now(); } };
  }

  /* ---------------- Mentoring: cultivation ---------------- */
  const PLANT = {
    seed: '<ellipse cx="40" cy="62" rx="7" ry="4.5" class="pl-seed"/>',
    sprout: '<path d="M40 66V48" class="pl-stem"/><path d="M40 52c-8 0-12-5-12-10 7 0 12 4 12 10zM40 50c7-1 11-6 11-11-7 0-11 5-11 11z" class="pl-leaf"/>',
    plant: '<path d="M40 66V30" class="pl-stem"/><path d="M40 56c-10 0-15-6-15-12 9 0 15 5 15 12zM40 48c9-1 14-7 14-13-9 0-14 6-14 13zM40 38c-8 0-12-5-12-10 7 0 12 4 12 10zM40 34c7-1 11-5 11-10-7 0-11 4-11 10z" class="pl-leaf"/>',
    tree: '<path d="M40 66V40M40 50l-8-7M40 46l8-8" class="pl-trunk"/><circle cx="40" cy="28" r="17" class="pl-crown"/><circle cx="27" cy="36" r="10" class="pl-crown"/><circle cx="53" cy="35" r="11" class="pl-crown"/>'
  };
  const STAGES = ["seed", "sprout", "plant", "tree"];
  const sup = (p) => 1 - Math.pow(p, 1.25) * 0.92;        // mentor support tapers
  const ind = (p) => 0.06 + 0.94 * Math.pow(p, 0.85);     // independence grows
  const CH = { x0: 404, x1: 584, y0: 150, y1: 46 };
  const cx = (p) => CH.x0 + (CH.x1 - CH.x0) * p, cy = (v) => CH.y0 - (CH.y0 - CH.y1) * v;
  const curve = (f) => Array.from({ length: 41 }, (_, i) => { const p = i / 40; return `${i ? "L" : "M"}${cx(p).toFixed(1)} ${cy(f(p)).toFixed(1)}`; }).join("");

  function mountMentoring(el) {
    const labels = (el.dataset.labels || "Patience|The right dose|Ownership|Independence").split("|");
    const S = 1.35, PX = 236, tx = PX - 40 * S, ty = 158 - 66 * S;
    el.innerHTML = `<svg viewBox="0 0 600 196" class="mg-svg" role="img" aria-label="A watering can waters a seed generously at first and less as it grows into a sprout, a plant and a tree. A chart beside it shows mentor support falling while independence rises. The grown tree drops a seed of its own.">
      <rect x="20" y="158" width="350" height="12" rx="3" class="mg-soil"/><path d="M20 158H370" class="mg-ground"/>
      <g class="mg-sun"><circle cx="352" cy="38" r="13"/><path d="M352 15v-6M352 67v-6M329 38h-6M381 38h-6M336 22l-4-4M368 54l4 4M368 22l4-4M336 54l-4 4"/></g>
      <g class="mg-can"><g class="mg-can-r"><rect x="0" y="12" width="54" height="34" rx="7" class="mg-can-b"/><path d="M54 22L86 8" class="mg-can-s"/><path d="M8 12c2-14 36-14 38 0" class="mg-can-h"/></g></g>
      <g class="mg-drops">${Array.from({ length: 9 }, () => '<circle r="2.6"/>').join("")}</g>
      ${STAGES.map((s) => `<g class="mg-st" data-s="${s}" transform="translate(${tx} ${ty}) scale(${S})">${PLANT[s]}</g>`).join("")}
      <ellipse class="mg-newseed" rx="5" ry="3.4" cx="0" cy="0"/>
      <g class="mg-kid" transform="translate(${318 - 40 * 0.7} ${158 - 66 * 0.7}) scale(0.7)">${PLANT.sprout}</g>
      <g class="mg-chart"><path d="M${CH.x0} ${CH.y1 - 6}V${CH.y0}H${CH.x1 + 6}" class="mg-axis"/>
        <path d="${curve(sup)}" class="mg-sup"/><path d="${curve(ind)}" class="mg-ind"/>
        <line class="mg-cur" y1="${CH.y1 - 4}" y2="${CH.y0}"/><circle r="4" class="mg-dsup"/><circle r="4" class="mg-dind"/>
        <text x="${CH.x0 + 6}" y="${CH.y1 - 10}" class="mg-tl mg-tl-sup">support</text><text x="${CH.x1}" y="${CH.y1 - 10}" class="mg-tl mg-tl-ind" text-anchor="end">independence</text>
        <text x="${(CH.x0 + CH.x1) / 2}" y="${CH.y0 + 16}" class="mg-tx" text-anchor="middle">time →</text></g>
    </svg>
    <ol class="mg-steps">${labels.map((l, i) => `<li data-i="${i}"><span>${i + 1}</span>${l}</li>`).join("")}</ol>`;
    const q = (s) => el.querySelector(s), qa = (s) => [...el.querySelectorAll(s)];
    const can = q(".mg-can"), canR = q(".mg-can-r"), drops = qa(".mg-drops circle"), st = qa(".mg-st"), steps = qa(".mg-steps li");
    const seed = q(".mg-newseed"), kid = q(".mg-kid"), cur = q(".mg-cur"), dS = q(".mg-dsup"), dI = q(".mg-dind");
    can.setAttribute("transform", "translate(66 40)");
    const T = 15, GROW = 12;
    const frame = (t) => {
      const tt = t == null ? GROW - 0.01 : t % T;
      const p = clamp(tt / GROW, 0, 1), k = p < 0.22 ? 0 : p < 0.5 ? 1 : p < 0.78 ? 2 : 3;
      const bounds = [0, 0.22, 0.5, 0.78, 1.0001];
      st.forEach((g, i) => { g.style.opacity = clamp((p - bounds[i]) / 0.04 + (i ? 0 : 1), 0, 1) * (i === 3 ? 1 : clamp((bounds[i + 1] + 0.04 - p) / 0.04, 0, 1)); });
      steps.forEach((s, i) => s.classList.toggle("on", i === k));
      const pour = t == null || k === 3 ? 0 : sup(p);
      canR.setAttribute("transform", `rotate(${(pour * 32).toFixed(1)} 27 29)`);
      const tip = { x: 66 + 82, y: 40 + 10 + pour * 26 }, base = { x: PX - 6, y: 156 };
      drops.forEach((d, i) => {
        const ph = ((tt * 1.6) + i / drops.length) % 1, live = (i / drops.length) < pour * 1.15;
        d.style.opacity = live && t != null ? 0.9 : 0;
        d.setAttribute("cx", lerp(tip.x, base.x + (i % 3 - 1) * 5, ph).toFixed(1));
        d.setAttribute("cy", (lerp(tip.y, base.y, ph * ph)).toFixed(1));
      });
      cur.setAttribute("x1", cx(p)); cur.setAttribute("x2", cx(p));
      dS.setAttribute("cx", cx(p)); dS.setAttribute("cy", cy(sup(p))); dI.setAttribute("cx", cx(p)); dI.setAttribute("cy", cy(ind(p)));
      // the grown tree drops a seed of its own, which starts to sprout
      const s1 = clamp((tt - GROW) / 1.2, 0, 1), s2 = clamp((tt - GROW - 1.2) / 1.2, 0, 1);
      seed.style.opacity = t == null ? 0 : (s1 > 0 && s2 < 1 ? 1 : 0);
      seed.setAttribute("cx", lerp(PX + 14, 318, s1).toFixed(1)); seed.setAttribute("cy", lerp(118, 155, s1 * s1).toFixed(1));
      kid.style.opacity = t == null ? 1 : s2;
      el.style.setProperty("--fade", t == null ? 1 : clamp((T - tt) / 0.6, 0, 1));
    };
    runWhileVisible(el, frame);
  }

  /* ---------------- Research pillars: contact, system, both ---------------- */
  const STEPS = [
    { k: "I", t: "The contact", c: "Ultrasonic vibration switches a contact between grip and glide, on demand." },
    { k: "II", t: "The system", c: "The body extends and contracts. With two identical contacts, the motion alone only rocks it back and forth." },
    { k: "III", t: "Both together", c: "Timing each contact's friction with the motion turns the same stroke into crawling, with only two contacts." }
  ];
  const DUR = [5.2, 5.2, 9];
  const W = 76, H = 32, GY = 150;
  function mountPillars(el) {
    const compact = el.hasAttribute("data-compact");
    const pad = (id) => `<g class="pm-pad" id="${id}"><path class="pm-film" d="M-30 4q5-3 10 0t10 0t10 0t10 0t10 0t10 0"/><rect x="-32" y="-6" width="64" height="6" rx="2" class="pm-padr"/><g class="pm-anchor" transform="translate(0 -34)"><circle cx="0" cy="-26" r="3"/><path d="M0 -23v12M-6 -16h12M-8 -14c2 5 14 5 16 0"/></g></g>`;
    el.innerHTML = `<div class="pm-tabs" role="tablist">${STEPS.map((s, i) => `<button type="button" role="tab" data-i="${i}"><b>${s.k}</b>${s.t}</button>`).join("")}</div>
      <svg viewBox="0 48 640 124" class="pm-svg" aria-hidden="true">
        <path d="M14 ${GY}H626" class="pm-ground"/><path d="${Array.from({ length: 50 }, (_, i) => `M${18 + i * 12.4} ${GY + 3}l-5 7`).join("")}" class="pm-hatch"/>
        <path d="M60 ${GY - 64}V${GY + 14}" class="pm-start"/>
        <path class="pm-link"/>
        <g class="pm-mod" id="pmR"><rect x="${-W / 2}" y="${-H}" width="${W}" height="${H}" rx="9" class="pm-body"/><rect x="-9" y="${-H}" width="18" height="${H}" class="pm-ring"/></g>
        <g class="pm-mod" id="pmF"><rect x="${-W / 2}" y="${-H}" width="${W}" height="${H}" rx="9" class="pm-body"/><rect x="-9" y="${-H}" width="18" height="${H}" class="pm-ring"/></g>
        ${pad("pmPR")}${pad("pmPF")}
        <g class="pm-gauge" transform="translate(560 66)"><rect x="0" y="0" width="22" height="80" rx="5" class="pm-gbg"/><rect x="3" width="16" rx="3" class="pm-gfill"/><text x="11" y="-6" text-anchor="middle" class="pm-gt">friction</text></g>
        <g class="pm-legend" transform="translate(${compact ? 400 : 420} 62)"><rect width="12" height="5" rx="1" class="pm-lg-grip"/><text x="18" y="6">grip</text><rect x="64" width="12" height="5" rx="1" class="pm-lg-glide"/><text x="82" y="6">glide</text></g>
      </svg><p class="pm-cap" aria-live="polite"></p>`;
    const q = (s) => el.querySelector(s);
    const R = q("#pmR"), F = q("#pmF"), PR = q("#pmPR"), PF = q("#pmPF"), link = q(".pm-link"), gauge = q(".pm-gauge"), gf = q(".pm-gfill"), cap = q(".pm-cap"), legend = q(".pm-legend");
    const tabs = [...el.querySelectorAll(".pm-tabs button")];
    let step = 0, stepT0 = 0, last = 0, mu = 0.8;
    const setPad = (g, state, dim) => { g.dataset.s = state; g.style.opacity = dim ? 0.35 : 1; };
    const place = (xr, xf, rs, fs, dimR, dimF, dimLink) => {
      R.setAttribute("transform", `translate(${xr} ${GY - (rs === "glide" ? 3 : 0) - 6})`); F.setAttribute("transform", `translate(${xf} ${GY - (fs === "glide" ? 3 : 0) - 6})`);
      PR.setAttribute("transform", `translate(${xr} ${GY - (rs === "glide" ? 3 : 0)})`); PF.setAttribute("transform", `translate(${xf} ${GY - (fs === "glide" ? 3 : 0)})`);
      setPad(PR, rs, dimR); setPad(PF, fs, dimF); R.style.opacity = dimR ? 0.35 : 1; F.style.opacity = dimF ? 0.35 : 1;
      const a = xr + W / 2, b = xf - W / 2, n = 8, y = GY - 6 - H / 2;
      link.setAttribute("d", `M${a} ${y}` + Array.from({ length: n }, (_, i) => `L${(a + (b - a) * (i + 0.5) / n).toFixed(1)} ${y + (i % 2 ? 7 : -7)}`).join("") + `L${b} ${y}`);
      link.style.opacity = dimLink ? 0.3 : 1;
    };
    const show = (i, t) => { step = i; stepT0 = t; tabs.forEach((b, j) => b.setAttribute("aria-selected", j === i)); cap.innerHTML = `<b>${STEPS[i].k} · ${STEPS[i].t}.</b> ${STEPS[i].c}`; el.dataset.step = i; };
    let manualUntil = 0;
    tabs.forEach((b) => b.addEventListener("click", () => { show(+b.dataset.i, last); manualUntil = last + 14; if (reduce) frame(null); }));
    const frame = (t) => {
      if (t == null) { // reduced motion: a still of the selected step
        if (!el.dataset.step) show(2, 0);
        drawStep(+el.dataset.step, 0.6, true); return;
      }
      last = t; if (el.dataset.step == null) show(0, t);
      let lt = t - stepT0;
      if (lt > DUR[step] && t > manualUntil) { show((step + 1) % 3, t); lt = 0; }
      else if (lt > DUR[step]) { stepT0 = t; lt = 0; }
      drawStep(step, lt, false);
    };
    const drawStep = (s, lt, still) => {
      gauge.style.opacity = s === 0 ? 1 : 0; legend.style.opacity = s === 1 ? 0.25 : 1;
      if (s === 0) {
        const glide = Math.floor(lt / 1.3) % 2 === 1, x = 300;
        place(x - 120, x, "neutral", glide ? "glide" : "grip", true, false, true);
        mu = lerp(mu, glide ? 0.3 : 0.85, still ? 1 : 0.08);
      } else if (s === 1) {
        const L = 60 + 34 * Math.sin(2 * Math.PI * lt / 2.2), c = 320, span = W + L;
        place(c - span / 2, c + span / 2, "neutral", "neutral", false, false, false);
      } else {
        const P = 2.4, cyc = Math.floor(lt / P), ph = (lt % P) / P, adv = 56, L0 = 34;
        let xr0 = 98 + cyc * adv; const lap = Math.floor((xr0 - 98) / (adv * 6)); xr0 -= lap * adv * 6;
        if (ph < 0.5) { const e = ease(ph / 0.5); place(xr0, xr0 + W + L0 + adv * e, "grip", "glide"); }
        else { const e = ease((ph - 0.5) / 0.5), xf = xr0 + W + L0 + adv; place(xr0 + adv * e, xf, "glide", "grip"); }
      }
      gf.setAttribute("height", (74 * mu).toFixed(1)); gf.setAttribute("y", (77 - 74 * mu).toFixed(1));
    };
    runWhileVisible(el, frame);
  }

  const boot = () => { document.querySelectorAll(".mg-anim:not([data-ok])").forEach((e) => { e.dataset.ok = 1; mountMentoring(e); }); document.querySelectorAll(".pm-anim:not([data-ok])").forEach((e) => { e.dataset.ok = 1; mountPillars(e); }); };
  window.Explainers = { boot };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
