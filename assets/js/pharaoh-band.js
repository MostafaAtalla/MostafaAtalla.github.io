/* The pharaoh who plays the hero strings on the "4,500 years in academia"
   post. Cut-out layers of the cartoon (body, pointer arm, open-hand arm):
   he plucks a slow tune with his pointer; as soon as the visitor plays a
   string he lowers it, raises his open hand and listens, with a bubble.
   After a quiet spell he picks the tune up again.
   Enabled per post with  band: "pharaoh"  in data.js. */
(function () {
  if (document.body.dataset.page !== "post") return;
  const slug = new URLSearchParams(location.search).get("p") || document.body.dataset.slug;
  const S = window.SITE || {};
  const meta = (S.posts || []).find((p) => p.slug === slug);
  const HS = window.HeroStrings;
  if (!meta || meta.band !== "pharaoh" || !HS) return;

  const D = "assets/photos/pharaoh/";
  const wrap = document.createElement("div");
  wrap.className = "pharaoh-band playing";
  wrap.setAttribute("aria-hidden", "true");
  wrap.innerHTML = `<img class="pb-body" src="${D}body.png" alt=""><img class="pb-armR" src="${D}armR.png" alt=""><img class="pb-armL" src="${D}armL.png" alt="">
    <span class="pb-bubble">Beautiful! Keep playing ♪</span><span class="pb-notes"><i>♪</i><i>♫</i><i>♪</i></span>`;
  HS.hero.insertBefore(wrap, HS.canvas);
  const armL = wrap.querySelector(".pb-armL");

  // layer geometry, in the 812 × 434 image units
  const IH = 434, PIV = { x: 266, y: 428.4 }, LEN = 244.8, REST = -117.6;
  if (HS.reduce) { wrap.classList.add("still"); return; }

  function aim(li) {
    const r = wrap.getBoundingClientRect(), c = HS.canvas.getBoundingClientRect(), k = r.height / IH;
    const y = (HS.baseY(li) + c.top - r.top) / k;
    const s = Math.max(-0.97, Math.min(0.15, (y - PIV.y) / LEN));
    const ang = -180 - (Math.asin(s) * 180) / Math.PI;
    const tipX = (PIV.x + LEN * Math.cos((ang * Math.PI) / 180)) * k + r.left - c.left;
    return { rot: ang - REST, tipX };
  }
  const setArm = (deg) => { armL.style.transform = `rotate(${deg}deg)`; };

  // a slow D-major-pentatonic tune; string 0 is the highest
  const TUNE = [5, 3, 2, 3, 1, null, 2, 3, 4, null, 5, 4, 3, 2, 1, 0, null, null, 2, 1, 2, 3, 5, null, null, null];
  let step = 0, timer = null, idle = null, listening = false;
  function tick() {
    const li = TUNE[step++ % TUNE.length];
    if (li !== null && li !== undefined) {
      const a = aim(li);
      setArm(a.rot + 7);
      setTimeout(() => { if (listening) return; setArm(a.rot - 4); HS.pluck(li, a.tipX, 7); }, 160);
    } else {
      setArm(aim(0).rot + 14);
    }
    timer = setTimeout(tick, 440);
  }
  function startPlaying() {
    listening = false;
    wrap.classList.remove("listening"); wrap.classList.add("playing");
    clearTimeout(timer); timer = setTimeout(tick, 500);
  }
  function listen() {
    if (!listening) {
      listening = true; clearTimeout(timer);
      wrap.classList.remove("playing"); wrap.classList.add("listening");
      setArm(12);
    }
    clearTimeout(idle);
    idle = setTimeout(startPlaying, 9000);
  }
  HS.onUser(listen);
  setTimeout(startPlaying, 1400);
})();
