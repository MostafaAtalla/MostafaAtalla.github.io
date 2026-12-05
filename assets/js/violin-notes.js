/* Home page: notes rise from the cartoon violinist and drift, with some
   randomness, up into the PhD defense video above. Paused when off screen,
   with reduced motion, or with the calm accessibility option. */
(function () {
  const sec = document.getElementById("about"), layer = document.getElementById("notes-layer");
  const fig = sec && sec.querySelector(".violinist img"), video = document.getElementById("defense");
  if (!sec || !layer || !fig || !video) return;
  const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("a11y-calm");
  const GLYPHS = ["♪", "♫", "♩", "♬", "♪", "♫"];
  const COLORS = ["#FFC94D", "#F48FA8", "#B79CE0", "#7FB2F0", "#5ED1C8", "#E9C77B"];
  const EMIT = { x: 0.55, y: 0.35 };      // where the bow meets the strings, as a fraction of the image
  let notes = [], visible = false, raf = 0, next = 0, phrase = 0;
  const rel = (el) => { const a = el.getBoundingClientRect(), s = sec.getBoundingClientRect(); return { x: a.left - s.left, y: a.top - s.top, w: a.width, h: a.height }; };
  const rnd = (a, b) => a + Math.random() * (b - a);
  function spawn(now) {
    const f = rel(fig), v = rel(video);
    if (!f.w || !v.w) return;
    const p0 = { x: f.x + f.w * EMIT.x + rnd(-f.w * 0.08, f.w * 0.08), y: f.y + f.h * EMIT.y + rnd(-f.h * 0.06, f.h * 0.06) };
    const p3 = { x: v.x + v.w * rnd(0.12, 0.88), y: v.y + v.h * rnd(0.45, 0.95) };
    const p1 = { x: p0.x + rnd(-120, 120), y: p0.y - rnd(60, 180) };
    const p2 = { x: p3.x + rnd(-160, 160), y: p3.y + rnd(60, 200) };
    const el = document.createElement("span");
    el.className = "fly-note"; el.textContent = GLYPHS[(Math.random() * GLYPHS.length) | 0];
    el.style.color = COLORS[(Math.random() * COLORS.length) | 0];
    el.style.fontSize = `${rnd(16, 30) | 0}px`;
    layer.appendChild(el);
    notes.push({ el, p0, p1, p2, p3, t0: now, dur: rnd(3600, 6200), wob: rnd(6, 16), ph: rnd(0, 6.28), spin: rnd(-0.6, 0.6) });
    if (notes.length > 34) notes.shift().el.remove();
  }
  const bez = (a, b, c, d, t) => { const u = 1 - t; return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d; };
  function tick(now) {
    raf = 0;
    if (!visible || reduce()) return;
    if (now > next) {
      spawn(now);
      // phrases: quick runs of notes, then a breath
      if (--phrase > 0) next = now + rnd(160, 320);
      else { phrase = (rnd(3, 7)) | 0; next = now + rnd(700, 1500); }
    }
    notes = notes.filter((n) => {
      const t = (now - n.t0) / n.dur;
      if (t >= 1) { n.el.remove(); return false; }
      const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      const x = bez(n.p0.x, n.p1.x, n.p2.x, n.p3.x, e) + Math.sin(n.ph + t * 9) * n.wob;
      const y = bez(n.p0.y, n.p1.y, n.p2.y, n.p3.y, e);
      const o = t < 0.12 ? t / 0.12 : t > 0.72 ? Math.max(0, (1 - t) / 0.28) : 1;
      n.el.style.transform = `translate(${x}px, ${y}px) rotate(${Math.sin(n.ph + t * 5) * 18 + n.spin * t * 60}deg) scale(${0.7 + 0.5 * Math.sin(Math.PI * t)})`;
      n.el.style.opacity = o.toFixed(3);
      return true;
    });
    raf = requestAnimationFrame(tick);
  }
  const start = () => { if (!raf && visible && !reduce()) raf = requestAnimationFrame(tick); };
  if ("IntersectionObserver" in window) {
    new IntersectionObserver((en) => { visible = en[0].isIntersecting; if (visible) start(); }, { threshold: 0.15 }).observe(sec);
  } else { visible = true; start(); }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) start(); });
  new MutationObserver(() => { if (reduce()) { notes.forEach((n) => n.el.remove()); notes = []; } else start(); }).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
})();
