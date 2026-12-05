/* The pharaoh who plays the hero strings on the "4,500 years in academia"
   essay. He stands behind the strings and plucks a slow tune; as soon as the
   visitor plays a string, he stops, puts a hand to his ear and listens with a
   smile. After a quiet spell he picks the tune up again. Enabled per post
   with  band: "pharaoh"  in data.js. */
(function () {
  if (document.body.dataset.page !== "post") return;
  const slug = new URLSearchParams(location.search).get("p");
  const S = window.SITE || {};
  const meta = (S.posts || []).find((p) => p.slug === slug);
  const HS = window.HeroStrings;
  if (!meta || meta.band !== "pharaoh" || !HS) return;

  const SKIN = "#C68A5E", HAIR = "#2B1E17", GOLD = "#E3B34A", BLUE = "#26408B", ROBE = "#1F3E7A";
  const wrap = document.createElement("div");
  wrap.className = "pharaoh-band playing";
  wrap.setAttribute("aria-hidden", "true");
  wrap.innerHTML = `
<svg viewBox="0 0 220 300" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <pattern id="pb-nem" width="12" height="12" patternUnits="userSpaceOnUse">
      <rect width="12" height="12" fill="${GOLD}"/><rect y="6" width="12" height="6" fill="${BLUE}"/>
    </pattern>
  </defs>
  <!-- robe -->
  <path d="M74 192 Q120 180 166 192 L196 300 L44 300 Z" fill="${ROBE}"/>
  <path d="M106 200 L134 200 L142 300 L98 300 Z" fill="#F3EBDD"/>
  <!-- idle right arm (his left) on the hip while playing -->
  <g class="pb-hip">
    <path d="M160 198 Q186 222 172 252" stroke="${ROBE}" stroke-width="20" stroke-linecap="round" fill="none"/>
    <rect x="160" y="238" width="22" height="7" rx="3" fill="${GOLD}" transform="rotate(-20 171 241)"/>
    <circle cx="166" cy="256" r="8" fill="${SKIN}"/>
  </g>
  <!-- nemes flaps behind the head -->
  <path d="M70 98 Q68 56 120 46 Q172 56 170 98 L180 192 L150 192 L146 126 L94 126 L90 192 L60 192 Z" fill="url(#pb-nem)" stroke="#8a6a1f" stroke-width="1.2"/>
  <!-- collar -->
  <path d="M74 190 Q120 246 166 190 L152 182 Q120 214 88 182 Z" fill="${GOLD}"/>
  <path d="M82 192 Q120 236 158 192" stroke="${BLUE}" stroke-width="4" fill="none"/>
  <path d="M86 198 Q120 228 154 198" stroke="#F6DA8E" stroke-width="2" fill="none"/>
  <!-- ankh -->
  <g fill="none" stroke="${GOLD}" stroke-width="3.5" stroke-linecap="round"><ellipse cx="120" cy="238" rx="5" ry="6.5"/><path d="M120 244 V264 M111 248 H129"/></g>
  <!-- head (tilts when listening) -->
  <g class="pb-head">
    <rect x="108" y="146" width="24" height="40" fill="${SKIN}"/>
    <ellipse cx="120" cy="120" rx="30" ry="36" fill="${SKIN}"/>
    <path d="M90 104 Q120 82 150 104 L151 94 Q120 70 89 94 Z" fill="${GOLD}"/>
    <path d="M90 104 Q120 86 150 104" stroke="${BLUE}" stroke-width="2.5" fill="none"/>
    <path d="M116 80 Q114 64 121 60 Q128 62 124 70 Q120 74 123 80 Z" fill="${GOLD}" stroke="#8a6a1f" stroke-width="1"/>
    <path d="M91 124 Q93 162 120 162 Q147 162 149 124 Q141 150 120 152 Q99 150 91 124 Z" fill="${HAIR}" opacity=".9"/>
    <path d="M105 137 Q120 130 135 137 Q120 141 105 137 Z" fill="${HAIR}"/>
    <path d="M99 104 Q106 100 113 103 M127 103 Q134 100 141 104" stroke="${HAIR}" stroke-width="2.6" stroke-linecap="round" fill="none" class="pb-brows"/>
    <g class="pb-eyes-play" fill="${HAIR}"><circle cx="105" cy="120" r="2.4"/><circle cx="131" cy="120" r="2.4"/></g>
    <g class="pb-eyes-listen" stroke="${HAIR}" stroke-width="2.2" stroke-linecap="round" fill="none"><path d="M102 120 Q107 115 112 120"/><path d="M128 120 Q133 115 138 120"/></g>
    <g fill="rgba(255,255,255,.18)" stroke="${HAIR}" stroke-width="2.6"><rect x="97" y="110" width="20" height="16" rx="6"/><rect x="123" y="110" width="20" height="16" rx="6"/></g>
    <path d="M117 116 H123" stroke="${HAIR}" stroke-width="2.4"/>
    <ellipse class="pb-mouth-play" cx="120" cy="144" rx="3.2" ry="2.4" fill="#6B2A26"/>
    <path class="pb-mouth-listen" d="M109 141 Q120 154 131 141 Q120 146 109 141 Z" fill="#7A2E2A" stroke="#7A2E2A" stroke-width="1.5" stroke-linejoin="round"/>
    <g class="pb-blush" fill="#E07A6A" opacity=".45"><ellipse cx="99" cy="134" rx="5" ry="3"/><ellipse cx="141" cy="134" rx="5" ry="3"/></g>
  </g>
  <!-- right arm (his left) cupped to the ear while listening -->
  <g class="pb-ear">
    <path d="M160 198 Q196 176 160 126" stroke="${ROBE}" stroke-width="18" stroke-linecap="round" fill="none"/>
    <rect x="166" y="150" width="20" height="7" rx="3" fill="${GOLD}" transform="rotate(-70 176 153)"/>
    <ellipse cx="157" cy="121" rx="8" ry="11" fill="${SKIN}"/>
  </g>
  <!-- plucking arm (his right), rotated about the shoulder -->
  <g class="pb-arm">
    <path d="M80 196 L14 196" stroke="${ROBE}" stroke-width="19" stroke-linecap="round"/>
    <rect x="18" y="189" width="7" height="14" rx="3" fill="${GOLD}"/>
    <circle cx="9" cy="196" r="8.5" fill="${SKIN}"/>
    <path d="M3 196 L-6 204 L4 202 Z" fill="${GOLD}"/>
  </g>
</svg>
<span class="pb-notes"><i>♪</i><i>♫</i><i>♪</i></span>`;
  HS.hero.insertBefore(wrap, HS.canvas);

  const svg = wrap.querySelector("svg"), arm = wrap.querySelector(".pb-arm");
  const SH = { x: 80, y: 196 }, L = 72;

  if (HS.reduce) { wrap.classList.add("still"); return; }

  // svg y of a string, and the canvas x of the hand for a given arm angle
  function geom() {
    const r = svg.getBoundingClientRect(), c = HS.canvas.getBoundingClientRect();
    return { r, c, k: r.height / 300 };
  }
  function aim(li) {
    const g = geom();
    const yCanvas = HS.baseY(li), ySvg = (yCanvas + g.c.top - g.r.top) / g.k;
    const s = Math.max(-0.6, Math.min(0.97, (ySvg - SH.y) / L));
    const th = Math.asin(s);
    const handX = (SH.x - L * Math.cos(th)) * g.k + g.r.left - g.c.left;
    return { deg: (th * 180) / Math.PI, handX };
  }
  const setArm = (deg) => { arm.style.transform = `rotate(${-deg}deg)`; };

  // a slow D-major-pentatonic tune; string 0 is the highest
  const TUNE = [5, 3, 2, 3, 1, null, 2, 3, 4, null, 5, 4, 3, 2, 1, 0, null, null, 2, 1, 2, 3, 5, null, null, null];
  let step = 0, timer = null, idle = null, listening = false;
  function tick() {
    const li = TUNE[step++ % TUNE.length];
    if (li !== null && li !== undefined) {
      const a = aim(li);
      setArm(a.deg - 6);
      setTimeout(() => {
        if (listening) return;
        setArm(a.deg + 4);
        HS.pluck(li, a.handX, 7);
      }, 150);
    } else {
      setArm(aim(2).deg - 14);
    }
    timer = setTimeout(tick, 430);
  }
  function startPlaying() {
    listening = false;
    wrap.classList.remove("listening"); wrap.classList.add("playing");
    clearTimeout(timer); timer = setTimeout(tick, 600);
  }
  function listen() {
    if (!listening) {
      listening = true;
      clearTimeout(timer);
      wrap.classList.remove("playing"); wrap.classList.add("listening");
      setArm(70);
    }
    clearTimeout(idle);
    idle = setTimeout(startPlaying, 9000);
  }
  HS.onUser(listen);
  setArm(10);
  setTimeout(startPlaying, 1600);
})();
