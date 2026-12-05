/* Home page: a stream of music flows from the violin's strings up into the
   PhD defense video. Five coloured strands (the hero strings' colours) wave
   along one curved path that leaves the violin to the right of the player
   and rises to the video; the canvas sits behind the figure, so the stream
   never crosses the character. A few notes ride the strands. The strands
   swell with each bow stroke. Paused off screen and with reduced motion or
   the calm option (then one still frame is drawn). */
(function () {
  const sec = document.getElementById("about"), layer = document.getElementById("notes-layer");
  const fig = sec && sec.querySelector(".violinist"), video = document.getElementById("defense");
  if (!sec || !layer || !fig || !video) return;
  const cv = document.createElement("canvas"); layer.appendChild(cv);
  const ctx = cv.getContext("2d");
  const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("a11y-calm");
  const COLORS = ["#FFC94D", "#FF8A65", "#F48FA8", "#B79CE0", "#7FB2F0", "#5ED1C8"];
  const EMIT = { x: 0.55, y: 0.36 };            // bow on the strings, as a fraction of the figure
  const GLY = ["♪", "♫", "♪", "♬", "♩", "♫"];
  let W = 0, H = 0, dpr = 1, visible = false, raf = 0;
  function size() {
    const r = layer.getBoundingClientRect(); dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + "px"; cv.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  const rel = (el) => { const a = el.getBoundingClientRect(), s = layer.getBoundingClientRect(); return { x: a.left - s.left, y: a.top - s.top, w: a.width, h: a.height }; };
  const bez = (p, t) => { const u = 1 - t; return { x: u*u*u*p[0].x + 3*u*u*t*p[1].x + 3*u*t*t*p[2].x + t*t*t*p[3].x, y: u*u*u*p[0].y + 3*u*u*t*p[1].y + 3*u*t*t*p[2].y + t*t*t*p[3].y }; };
  function path() {
    const f = rel(fig), v = rel(video);
    if (!f.w || !v.w) return null;
    const p0 = { x: f.x + f.w * EMIT.x, y: f.y + f.h * EMIT.y };
    const p3 = { x: v.x + v.w * 0.6, y: v.y + v.h * 0.8 };
    const p1 = { x: f.x + f.w * 0.92, y: f.y - f.h * 0.08 };       // out to the right, clear of the head
    const p2 = { x: p3.x + (p0.x - p3.x) * 0.25 + v.w * 0.12, y: Math.max(v.y + v.h + 40, (p3.y + p1.y) / 2) };
    return [p0, p1, p2, p3];
  }
  function frame(now) {
    ctx.clearRect(0, 0, W, H);
    const P = path(); if (!P) return;
    const N = 140, pts = [], nor = [];
    for (let i = 0; i <= N; i++) pts.push(bez(P, i / N));
    for (let i = 0; i <= N; i++) { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N, i + 1)], dx = b.x - a.x, dy = b.y - a.y, L = Math.hypot(dx, dy) || 1; nor.push({ x: -dy / L, y: dx / L }); }
    const sc = Math.max(0.45, Math.min(1, rel(fig).w / 560));   // scale the stream with the figure
    const t = now / 1000, bow = 0.75 + 0.25 * Math.sin(t * Math.PI / 1.2);   // swells with the bow stroke
    const fade = (s) => Math.min(1, s / 0.1) * Math.min(1, (1 - s) / 0.25);
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    for (let k = 0; k < 5; k++) {
      ctx.beginPath();
      for (let i = 0; i <= N; i++) {
        const s = i / N, spread = (2 + 26 * s) * (k - 2) / 2 * sc, amp = (2 + 12 * Math.sin(Math.PI * Math.min(1, s * 1.15))) * bow * sc;
        const off = spread + amp * Math.sin(s * 22 - t * 3.2 + k * 0.9);
        const x = pts[i].x + nor[i].x * off, y = pts[i].y + nor[i].y * off;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      const g = ctx.createLinearGradient(P[0].x, P[0].y, P[3].x, P[3].y), c = COLORS[k];
      g.addColorStop(0, c + "00"); g.addColorStop(0.1, c + "E6"); g.addColorStop(0.72, c + "CC"); g.addColorStop(1, c + "00");
      ctx.strokeStyle = g; ctx.lineWidth = 2.2 * Math.max(0.7, sc); ctx.shadowColor = c; ctx.shadowBlur = 8; ctx.stroke();
    }
    ctx.shadowBlur = 0;
    // notes sit on the strands, like notes on a staff, and travel with the music
    ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    const NN = 16;
    for (let n = 0; n < NN; n++) {
      const s = ((t / 9 + n / NN) % 1), i = Math.min(N, Math.round(s * N)), k = (n * 3) % 5;
      const spread = (2 + 26 * s) * (k - 2) / 2 * sc, amp = (2 + 12 * Math.sin(Math.PI * Math.min(1, s * 1.15))) * bow * sc;
      const off = spread + amp * Math.sin(s * 22 - t * 3.2 + k * 0.9);
      const x = pts[i].x + nor[i].x * off, y = pts[i].y + nor[i].y * off, sz = (15 + 9 * Math.sin(Math.PI * s)) * Math.max(0.7, sc);
      ctx.globalAlpha = fade(s); ctx.fillStyle = COLORS[k];
      ctx.font = `${sz}px "Segoe UI Symbol","Apple Symbols","Noto Music","DejaVu Sans",serif`;
      ctx.fillText(GLY[n % GLY.length], x - sz * 0.22, y + sz * 0.16);
    }
    ctx.globalAlpha = 1;
  }
  function loop(now) { raf = 0; if (!visible) return; frame(now); if (!calm()) raf = requestAnimationFrame(loop); }
  const start = () => { if (!raf && visible) raf = requestAnimationFrame(loop); };
  size();
  window.addEventListener("resize", () => { size(); start(); });
  if ("IntersectionObserver" in window) new IntersectionObserver((en) => { visible = en[0].isIntersecting; if (visible) start(); }, { threshold: 0.05 }).observe(sec);
  else { visible = true; start(); }
  const img = fig.querySelector("img"); if (img && !img.complete) img.addEventListener("load", () => { size(); start(); });
  new MutationObserver(start).observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
})();
