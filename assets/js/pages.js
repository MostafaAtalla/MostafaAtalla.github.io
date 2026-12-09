/* Page renderers: each page has <body data-page="…"> and empty mount points. */
(function () {
  const S = window.SITE, U = window.UI, { esc, coverSVG, ICON, copy, fmtDate } = U;
  const page = document.body.dataset.page;
  const $ = (sel, root = document) => root.querySelector(sel);
  const sample = (x) => (x && x.placeholder ? '<span class="sample">Sample</span>' : "");
  const pubById = Object.fromEntries(S.publications.map((p) => [p.id, p]));
  const meName = (s) => esc(s).replace(/M\. A\. Atalla/g, "<b>M. A. Atalla</b>");
  const TYPE_LABEL = { journal: "Journal", conference: "Conference", abstract: "Abstract", patent: "Patent", thesis: "Dissertation" };

  /* Sharp local posters for videos whose YouTube thumbnail is too soft */
  const YT_POSTER = { pBPTiyE4l84: "assets/img/video/defense" };
  function ytThumb(v, label) {
    if (v.id && YT_POSTER[v.id]) { const b = YT_POSTER[v.id]; return `<img src="${b}-1600.webp" srcset="${b}-1600.webp 1600w, ${b}-2560.webp 2560w" sizes="(max-width: 900px) 100vw, 1280px" alt="" loading="lazy">`; }
    return v.id
      ? `<img src="https://i.ytimg.com/vi/${esc(v.id)}/maxresdefault.jpg" alt="" loading="lazy">`
      : coverSVG(v.title, { cls: "bg", label: "", alt: "" });
  }
  function bindYT(root) {
    root.querySelectorAll(".yt[data-id]").forEach((b) => b.addEventListener("click", () => {
      const id = b.dataset.id;
      if (!id) { U.toast("Add the YouTube ID for this video in assets/js/data.js"); return; }
      // swap the button for a plain frame: an iframe inside a <button> misbehaves on iPad Safari
      const f = document.createElement("div"); f.className = "yt yt-playing";
      f.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${esc(id)}?autoplay=1&rel=0&playsinline=1" title="${esc(b.dataset.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
      b.replaceWith(f);
    }));
  }
  function videoCard(v) {
    return `<div class="card">
      <button class="yt" data-id="${esc(v.id)}" data-title="${esc(v.title)}" aria-label="Play ${esc(v.title)}">${ytThumb(v)}<span class="play-disc">${ICON.play}</span></button>
      <div class="body"><div class="meta">${v.length ? `<span>${esc(v.length)}</span>` : ""}${sample(v)}</div><h3>${esc(v.title)}</h3>${v.link ? `<a class="vc-link" href="${esc(v.link)}">${esc(v.linkLabel || "More")} →</a>` : ""}</div></div>`;
  }
  function postHref(p) { return p.type === "essay" ? (p.placeholder ? `post.html?p=${encodeURIComponent(p.slug)}` : `post-${p.slug}.html`) : (p.url || ""); }
  function postRow(p) {
    const href = postHref(p), ext = p.type !== "essay";
    const kind = p.type === "essay" ? "Essay" : p.type === "press" ? (p.source || "Press") : p.cat === "perspective" ? "Perspective" : "News";
    const tagCls = p.type === "essay" ? "brass" : p.cat === "perspective" ? "brass" : p.type === "linkedin" ? "tide" : "";
    if (p.type === "linkedin") {
      return `<div class="post-row li-row"><span class="d">${fmtDate(p.date)}</span><div><h3>${esc(p.title)}</h3><p>${esc(p.summary)}</p>
        <div class="li-actions"><button type="button" class="li-read" data-urn="${esc(p.urn)}" data-urntype="${esc(p.urnType || "activity")}" aria-expanded="false">Read here</button><a href="${esc(p.url)}" target="_blank" rel="noopener">On LinkedIn ↗</a></div>
        <div class="li-embed" hidden></div></div><span class="side"><span class="tag ${tagCls}">${kind}</span></span></div>`;
    }
    const inner = `<span class="d">${fmtDate(p.date)}</span><div><h3>${esc(p.title)}</h3><p>${esc(p.summary)}</p></div><span class="side">${sample(p)}<span class="tag ${tagCls}">${esc(kind)}${ext && href ? " ↗" : ""}</span></span>`;
    return href ? `<a class="post-row" href="${esc(href)}" ${ext ? 'target="_blank" rel="noopener"' : ""}>${inner}</a>` : `<div class="post-row">${inner}</div>`;
  }
  // LinkedIn posts open inline as the official LinkedIn embed
  document.addEventListener("click", (e) => {
    const b = e.target.closest(".li-read"); if (!b) return;
    const box = b.closest(".li-row").querySelector(".li-embed");
    const open = box.hidden;
    if (open && !box.firstChild) box.innerHTML = `<iframe src="https://www.linkedin.com/embed/feed/update/urn:li:${b.dataset.urntype || "activity"}:${encodeURIComponent(b.dataset.urn)}" title="LinkedIn post" loading="lazy" allowfullscreen></iframe>`;
    box.hidden = !open; b.setAttribute("aria-expanded", String(open)); b.textContent = open ? "Close" : "Read here";
  });

  const glyph = {
    Glide: '<svg class="glyph" viewBox="0 0 240 64" fill="none" stroke="currentColor" aria-hidden="true"><path d="M10 50h220" stroke-width="1.4"/><path d="M10 44c6-3 12 3 18 0s12-3 18 0 12 3 18 0 12-3 18 0 12 3 18 0 12-3 18 0 12 3 18 0 12-3 18 0 12 3 18 0 12-3 18 0 12 3 18 0" stroke="var(--tide)" stroke-width="1.2"/><rect x="70" y="18" width="90" height="22" rx="4" stroke-width="1.4"/><path d="M168 29h40m-8-6 8 6-8 6" stroke="var(--m)" stroke-width="1.4"/></svg>',
    Grip: '<svg class="glyph" viewBox="0 0 240 64" fill="none" stroke="currentColor" aria-hidden="true"><path d="M10 50h220" stroke-width="1.4"/><rect x="70" y="20" width="90" height="26" rx="4" stroke-width="1.4"/><path d="M76 46v4M86 46v4M96 46v4M106 46v4M116 46v4M126 46v4M136 46v4M146 46v4M156 46v4" stroke="var(--m)" stroke-width="1.6"/><path d="M40 33h22M178 33h22" stroke-width="1.2" stroke-dasharray="3 3"/></svg>',
    Propel: '<svg class="glyph" viewBox="0 0 240 64" fill="none" stroke="currentColor" aria-hidden="true"><path d="M10 50h220" stroke-width="1.4"/><rect x="30" y="26" width="40" height="20" rx="4" stroke-width="1.2" opacity=".35"/><rect x="90" y="26" width="40" height="20" rx="4" stroke-width="1.2" opacity=".6"/><rect x="150" y="26" width="40" height="20" rx="4" stroke-width="1.6"/><path d="M60 18c20-10 40-10 60 0m0 0c20-10 40-10 60 0" stroke="var(--m)" stroke-width="1.3"/></svg>'
  };


  const photoArt = (p, a, i) => p.src ? `<img src="${esc(p.src)}" alt="${esc(p.caption || a.title)}" loading="lazy">` : coverSVG(a.id + i, { w: 600, h: 420, alt: p.caption || "Photo placeholder" });
  const NEWS_KIND = { paper: "Paper", award: "Award", talk: "Talk", workshop: "Workshop", community: "Community", outreach: "Outreach", press: "Press", career: "Career" };
  const ICONS = {
    paper: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5M10 13h6M10 17h6"/></svg>',
    award: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="9" r="6"/><path d="m8.5 14-1.5 7 5-3 5 3-1.5-7"/></svg>',
    perspective: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/></svg>',
    news: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 5h13v14H6a2 2 0 0 1-2-2z"/><path d="M17 9h3v8a2 2 0 0 1-2 2M8 9h5M8 13h5"/></svg>',
    video: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m10 9 5 3-5 3z" fill="currentColor"/></svg>'
  };
  function liModal(p) {
    const m = document.createElement("div");
    m.className = "modal"; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); m.setAttribute("aria-label", p.title);
    m.innerHTML = `<div class="modal-card"><button class="modal-x" aria-label="Close">${ICON.close}</button>
      <iframe src="https://www.linkedin.com/embed/feed/update/urn:li:${p.urnType || "activity"}:${encodeURIComponent(p.urn)}" title="LinkedIn post" loading="lazy" allowfullscreen></iframe>
      <p class="modal-foot"><a href="${esc(p.url)}" target="_blank" rel="noopener">Open on LinkedIn ↗</a></p></div>`;
    document.body.appendChild(m); document.body.style.overflow = "hidden";
    const close = () => { m.remove(); document.body.style.overflow = ""; document.removeEventListener("keydown", key); };
    const key = (e) => { if (e.key === "Escape") close(); };
    m.addEventListener("click", (e) => { if (e.target === m || e.target.closest(".modal-x")) close(); });
    document.addEventListener("keydown", key);
  }
  const postById = Object.fromEntries(S.posts.filter((p) => p.urn).map((p) => [p.urn, p]));
  document.addEventListener("click", (e) => { const b = e.target.closest("[data-li]"); if (b) { e.preventDefault(); liModal(postById[b.dataset.li]); } });

  function statement() {
    const R = S.researchStatement;
    if ($("#rs-title")) { $("#rs-title").textContent = R.title; $("#rs-lead").textContent = R.lead; const body = [].concat(R.body), q = R.quote ? `<blockquote class="rs-quote"><p>${esc(R.quote)}</p>${R.quoteBy ? `<footer class="rs-cite"><span class="rs-by">— ${esc(R.quoteBy)}</span>${R.quoteSource ? `<span class="rs-src">${esc(R.quoteSource)}</span>` : ""}</footer>` : ""}</blockquote>` : "";
      if ($("#rs-more")) $("#rs-more").innerHTML = `<div class="rs-paras">${body.map((t) => `<p class="sec-body">${esc(t)}</p>`).join("")}</div>${q}`;
      else if ($("#rs-body")) { $("#rs-body").textContent = body[0]; $("#rs-body").insertAdjacentHTML("afterend", body.slice(1).map((t) => `<p class="sec-body">${esc(t)}</p>`).join("") + q); } }
    if ($("#rs-principles")) { const PI = [
      '<svg viewBox="0 0 48 48"><path d="M8 34c5-6 9 6 14 0s9-6 14 0 6 3 6 3"/><path d="M8 24h32" stroke-dasharray="2 4"/><circle cx="24" cy="13" r="5"/></svg>',
      '<svg viewBox="0 0 48 48"><path d="M10 38l4-12 18-18 8 8-18 18z"/><path d="M28 12l8 8M14 26l8 8"/></svg>',
      '<svg viewBox="0 0 48 48"><rect x="8" y="16" width="32" height="16" rx="3"/><path d="M14 16v16M20 16v16M26 16v16M32 16v16"/><path d="M8 40h32"/></svg>',
      '<svg viewBox="0 0 48 48"><path d="M10 26l9 9 19-21"/><circle cx="24" cy="24" r="19"/></svg>'];
    $("#rs-principles").classList.add("flow");
    $("#rs-principles").innerHTML = R.principles.map((p, i) => `<li><span class="fl-ico">${PI[i] || ""}</span><span class="fl-n">Step ${i + 1}</span><h3>${esc(p.title)}</h3><p>${esc(p.text)}</p></li>`).join(""); }
  }
  // even rows for card grids: 4 or 3 across on wide screens, 2 on tablets, 1 on phones
  function cols(el, n) { if (el) el.style.setProperty("--cols", n % 4 === 0 ? 4 : n % 3 === 0 ? 3 : 2); el && el.classList.add("even-grid"); }
  // ---- teaching & mentoring visuals ----
  const PLANT = {
    seed: '<ellipse cx="40" cy="62" rx="7" ry="4.5" class="pl-seed"/>',
    sprout: '<path d="M40 66V48" class="pl-stem"/><path d="M40 52c-8 0-12-5-12-10 7 0 12 4 12 10zM40 50c7-1 11-6 11-11-7 0-11 5-11 11z" class="pl-leaf"/>',
    plant: '<path d="M40 66V30" class="pl-stem"/><path d="M40 56c-10 0-15-6-15-12 9 0 15 5 15 12zM40 48c9-1 14-7 14-13-9 0-14 6-14 13zM40 38c-8 0-12-5-12-10 7 0 12 4 12 10zM40 34c7-1 11-5 11-10-7 0-11 4-11 10z" class="pl-leaf"/>',
    tree: '<path d="M40 66V40M40 50l-8-7M40 46l8-8" class="pl-trunk"/><circle cx="40" cy="28" r="17" class="pl-crown"/><circle cx="27" cy="36" r="10" class="pl-crown"/><circle cx="53" cy="35" r="11" class="pl-crown"/>'
  };

  /* Friction in learning, told with a wheel: the hub is repetitive work, the tread is the learner's own reasoning.
     Rolling without slip: the wheel turns by distance / radius, so the picture is physically honest. */
  function wheelScene(kind) {
    const R = 24, spokes = Array.from({ length: 6 }, (_, i) => { const a = i * Math.PI / 3; return `M${(8 * Math.cos(a)).toFixed(1)} ${(8 * Math.sin(a)).toFixed(1)}L${(20 * Math.cos(a)).toFixed(1)} ${(20 * Math.sin(a)).toFixed(1)}`; }).join("");
    const grip = kind !== "ice";
    const road = grip
      ? `<path d="M6 96H194" class="ws-road"/><path d="${Array.from({ length: 24 }, (_, i) => `M${10 + i * 8} 99l-4 5`).join("")}" class="ws-hatch"/>`
      : `<rect x="6" y="96" width="188" height="9" rx="2" class="ws-ice"/><path d="M30 99h18M92 101h26M150 99h20" class="ws-gloss"/>`;
    const hub = kind === "grind"
      ? `<path d="M-13 -9l-5 -3M-14 0h-6M-13 9l-5 3M13 -9l5 -3M14 0h6M13 9l5 3" class="ws-spark"/>`
      : `<circle r="11" class="ws-oil"/>`;
    const spin = kind === "ice" ? `<path d="M-30 -14a33 33 0 0 1 22 -20" class="ws-spin"/><path d="M-12 -37l4 3-5 2" class="ws-spin"/><path d="M30 14a33 33 0 0 1 -22 20" class="ws-spin"/><path d="M12 37l-4 -3 5 -2" class="ws-spin"/>` : "";
    const flag = kind === "glide" ? `<path d="M178 96V70" class="ws-pole"/><path d="M178 70l12 5-12 5z" class="ws-flag"/>` : "";
    return `<svg viewBox="0 28 200 90" class="ws ws-${kind}" aria-hidden="true">
      ${road}${flag}
      <rect x="40" y="111" width="140" height="4" rx="2" class="ws-track"/><rect x="40" y="111" width="140" height="4" rx="2" class="ws-dist"/>
      <g transform="translate(40 69)"><g class="ws-move"><g class="ws-rot"><circle r="${R}" class="ws-tire"/><path d="${spokes}" class="ws-spoke"/><circle r="8" class="ws-hub"/></g>${hub}${spin}</g></g>
    </svg>`;
  }
  const FRICTION_SCENES = [
    { kind: "grind", t: "Without AI", c: "Effort is lost to repetitive work, so progress is slow.", s: "Effort lost to repetitive work" },
    { kind: "ice", t: "AI does the thinking", c: "Answers come effortlessly, but without traction the learner does not move.", s: "Effortless, but no traction" },
    { kind: "glide", t: "AI by design", c: "AI frees the hub; the learner's own reasoning grips and drives progress.", s: "Free hub, reasoning grips" }
  ];
  function frictionStory(compact) {
    const TP = S.teachingPhilosophy;
    return `<div class="fs${compact ? " fs-compact" : ""}">
      <div class="fs-row">${FRICTION_SCENES.map((x, i) => `<figure class="fs-sc"><div class="fs-pic">${wheelScene(x.kind)}</div><figcaption><b><span class="fs-n">${i + 1}</span>${esc(x.t)}</b><span>${esc(compact ? x.s : x.c)}</span></figcaption></figure>`).join("")}</div>
      <div class="fs-key">
        <div class="fs-k fs-k-hub"><span class="fs-sw"></span><div><b>The hub: friction to remove</b><span>${compact ? "Repetitive work, development barriers, access to experiments" : esc(TP.friction.remove.join(" · "))}</span></div></div>
        <div class="fs-k fs-k-tread"><span class="fs-sw"></span><div><b>The tread: friction to keep</b><span>${compact ? "Formulating problems, reasoning, discovery, judgment" : esc(TP.friction.keep.join(" · "))}</span></div></div>
      </div></div>`;
  }
  const ICO_T = {
    Teaching: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M8 20h8M12 16v4M7 9h6M7 12h4"/></svg>',
    Learning: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"/><path d="M7.5 15h9"/></svg>',
    Assessment: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4h8v3H8z"/><path d="M6 6H5v15h14V6h-1"/><path d="M9 14l2 2 4-5"/></svg>'
  };
  function teachingVisuals() {
    const TP = S.teachingPhilosophy, T = S.teachingStatement;
    const tv = $("#tp-visual");
    if (tv && TP.friction) {
      const wave = Array.from({ length: 22 }, (_, i) => `${i ? "L" : "M"}${20 + i * 12} ${96 + (i % 2 ? -4 : 4)}`).join(" ");
      const teeth = Array.from({ length: 22 }, (_, i) => `${i ? "L" : "M"}${20 + i * 12} ${i % 2 ? 98 : 108}`).join(" ");
      tv.innerHTML = `
        <div class="tv-vm"><div><span class="tv-k">Vision</span><p>${esc(TP.vision)}</p></div><div><span class="tv-k">Mission</span><p>${esc(TP.mission)}</p></div></div>
        <h3 class="tv-h">Friction in learning</h3>
        <p class="tv-sub">A wheel needs two kinds of friction treated in opposite ways: low friction in the hub, so effort is not wasted, and high friction at the tread, so the wheel can push against the road. Learning is the same. AI should remove the friction of repetitive work, not the intellectual friction that moves a learner forward.</p>
        ${frictionStory(false)}
        <h3 class="tv-h">Rethinking three things at once</h3>
        <div class="rethink">${TP.rethink.map((r) => `<div class="rt"><span class="rt-ico">${ICO_T[r.title] || ""}</span><h4>Rethink ${esc(r.title.toLowerCase())}</h4><ul>${r.items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`).join("")}</div>`;
    }
    const mv = $("#ts-visual");
    if (mv && T.growth) {
      const sup = (S.mission && S.mission.supervision) || [], withPaper = sup.filter((x) => x.paper.length).length;
      mv.innerHTML = `
        <div class="mg-anim" data-labels="${esc(T.growth.map((g) => g.title).join("|"))}"></div>
        <div class="grow">${T.growth.map((g, i) => `<div class="gr"><svg viewBox="0 0 80 80" aria-hidden="true"><path d="M8 68H72" class="pl-soil"/>${PLANT[g.stage] || ""}</svg><span class="gr-n">${i + 1}</span><h4>${esc(g.title)}</h4><p>${esc(g.text)}</p></div>`).join('<span class="gr-arrow" aria-hidden="true">→</span>')}</div>
        <div class="mstats">
          <a class="ms" href="#orchestra"><span class="ms-n">${sup.length}</span><span class="ms-l">MSc theses supervised</span></a>
          <a class="ms" href="#orchestra"><span class="ms-n">${withPaper}</span><span class="ms-l">led to papers, abstracts or a patent</span></a>
          <div class="ms"><span class="ms-n">${T.designTeams || 0}</span><span class="ms-l">student design teams coached</span></div>
        </div>`;
    }
  }
  const PICO = {
    "Understanding before application": '<svg viewBox="0 0 24 24"><path d="M4 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H4z"/><path d="M20 5h-4a2 2 0 0 0-2 2"/><path d="M20 5v13h-6"/></svg>',
    "Questions before answers": '<svg viewBox="0 0 24 24"><path d="M9 9a3 3 0 1 1 4 2.8c-.7.3-1 .9-1 1.6V15"/><circle cx="12" cy="18.5" r=".8"/><circle cx="12" cy="12" r="10"/></svg>',
    "Responsibility": '<svg viewBox="0 0 24 24"><path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z"/><path d="m9 12 2 2 4-4"/></svg>',
    "Experience the physics": '<svg viewBox="0 0 24 24"><path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3"/><path d="M7.5 15h9"/></svg>',
    "Assessing understanding": '<svg viewBox="0 0 24 24"><path d="M8 4h8v3H8z"/><path d="M6 6H5v15h14V6h-1"/><path d="M9 14l2 2 4-5"/></svg>',
    "Connected to practice": '<svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.6 0l3-3a4 4 0 0 0-5.6-5.6l-1 1"/><path d="M14 10a4 4 0 0 0-5.6 0l-3 3a4 4 0 0 0 5.6 5.6l1-1"/></svg>',
    "Scientific independence": '<svg viewBox="0 0 24 24"><path d="M12 22V12"/><path d="M12 12C12 7 8 5 4 5c0 4 3 7 8 7zM12 12c0-4 3-7 8-7 0 4-3 7-8 7z"/></svg>',
    "No one size fits all": '<svg viewBox="0 0 24 24"><circle cx="7" cy="7" r="3"/><circle cx="17" cy="7" r="2"/><circle cx="12" cy="17" r="4"/></svg>',
    "Scientific responsibility": '<svg viewBox="0 0 24 24"><path d="M12 3v18M5 7h14M5 7l-3 7h6zM19 7l-3 7h6z"/></svg>',
    "Trust and an inclusive culture": '<svg viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>'
  };
  function teachingBits() {
    const TP = S.teachingPhilosophy;
    if (TP && $("#tp-title")) { $("#tp-title").textContent = TP.title; $("#tp-lead").textContent = TP.lead;
      const PSYM = {
        "Understanding before application": '<svg viewBox="0 0 80 64"><path class="ps-l" d="M4 46V16q10-5 20 0v30q-10-5-20 0zM24 16q10-5 20 0v30q-10-5-20 0"/><g transform="translate(66 32)"><g class="ps-gear"><circle r="9"/><path d="M0-15v5M0 10v5M-15 0h5M10 0h5M-10.6-10.6l3.5 3.5M7.1 7.1l3.5 3.5M10.6-10.6l-3.5 3.5M-7.1 7.1l-3.5 3.5"/></g></g><path class="ps-arrow" d="M47 32h5m-3-3 3 3-3 3"/></svg>',
        "Questions before answers": '<svg viewBox="0 0 80 64"><g class="ps-q"><path d="M16 22a10 10 0 1 1 15 8c-4 3-5 5-5 9"/><circle cx="26" cy="47" r="2.4"/></g><path class="ps-arrow" d="M38 32h8m-3-3 3 3-3 3"/><g class="ps-ex"><path d="M60 14v24"/><circle cx="60" cy="47" r="2.4"/></g></svg>',
        "Responsibility": '<svg viewBox="0 0 80 64"><path d="M40 8v48M28 58h24"/><circle cx="40" cy="8" r="3"/><g class="ps-beam"><path d="M14 18h52"/><path d="M14 18l-8 18h16zM66 18l-8 18h16z"/></g></svg>',
        "Experience the physics": '<svg viewBox="0 0 80 64"><path d="M18 56V34l-6-10a4 4 0 0 1 7-4l5 8V12a4 4 0 0 1 8 0v14l2-14a4 4 0 0 1 8 1l-1 15 3-11a4 4 0 0 1 7 2l-3 17v20"/><g class="ps-wave"><path d="M54 18q4-4 8 0t8 0"/><path d="M56 28q4-4 8 0t8 0"/></g></svg>',
        "Assessing understanding": '<svg viewBox="0 0 80 64"><g class="ps-b1"><path d="M6 10h34a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H20l-8 7v-7H6a4 4 0 0 1-4-4V14a4 4 0 0 1 4-4z"/><path d="M12 19h22M12 24h14"/></g><g class="ps-b2"><path d="M74 28H44a4 4 0 0 0-4 4v14a4 4 0 0 0 4 4h4v7l8-7h18a4 4 0 0 0 4-4V32a4 4 0 0 0-4-4z"/><path class="ps-tick" d="M50 40l5 5 10-10"/></g></svg>',
        "Connected to practice": '<svg viewBox="0 0 80 64"><path d="M4 44h72M10 44V26M70 44V26M10 26q30-22 60 0"/><path d="M22 44V30M34 44V24M46 44V24M58 44V30" opacity=".5"/><circle class="ps-dot" r="3.5"><animateMotion dur="4.5s" repeatCount="indefinite" keyPoints="0;1;0" keyTimes="0;0.5;1" calcMode="linear" path="M10 26q30-22 60 0"/></circle><path d="M4 56h12M64 56h12" opacity=".5"/></svg>'
      };
      $("#tp-practices").className = "pp-grid";
      $("#tp-practices").innerHTML = TP.practices.map((p, i) => `<div class="pp" style="--d:${i * 120}ms"><span class="pp-sym" aria-hidden="true">${PSYM[p.title] || ""}</span><span class="pp-n">${i + 1}</span><h3>${esc(p.title)}</h3><p>${esc(p.short || p.text)}</p></div>`).join("");
      if ("IntersectionObserver" in window) { const g = $("#tp-practices"); new IntersectionObserver((es, o) => es.forEach((e) => { if (e.isIntersecting) { g.classList.add("in"); o.disconnect(); } }), { threshold: 0 }).observe(g); } else $("#tp-practices").classList.add("in");
    }
    const T = S.teachingStatement;
    if ($("#ts-title")) $("#ts-title").textContent = T.title;
    if ($("#ts-lead")) $("#ts-lead").textContent = T.lead;
    if ($("#ts-practices")) cols($("#ts-practices"), T.practices.length), $("#ts-practices").innerHTML = T.practices.map((p) => `<div class="practice">${PICO[p.title] ? `<span class="pr-ico">${PICO[p.title]}</span>` : ""}<h3>${esc(p.title)}</h3><p>${esc(p.text)}</p></div>`).join("");
  }
  function vm() {
    const V = S.vision, el = $("#vm"); if (!el) return;
    const G = {
      Research: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 40h32"/><path d="M14 40V28l8-8 6 6 8-10"/><circle cx="22" cy="20" r="2.5"/><circle cx="28" cy="26" r="2.5"/><circle cx="36" cy="16" r="2.5"/><path d="M6 44c4-2.5 8 2.5 12 0s8-2.5 12 0 8 2.5 12 0"/></svg>',
      Education: '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 4a12 12 0 0 1 7 21.7V31H17v-5.3A12 12 0 0 1 24 4z"/><path d="M19 36h10M21 41h6"/><path d="M24 12v8m-4-4h8"/></svg>',
      Community: '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="12" r="5"/><circle cx="10" cy="32" r="5"/><circle cx="38" cy="32" r="5"/><path d="M20 16l-7 11M28 16l7 11M15 32h18"/></svg>'
    };
    el.innerHTML = `
      <article class="vm vm-vision"><div><span class="vm-k">Vision</span><h3 class="vm-short">${esc(V.short)}</h3><p>${esc(V.text)}</p></div>
        <svg class="vm-venn" viewBox="0 0 420 260" aria-hidden="true">
          <circle cx="150" cy="130" r="105"/><circle class="b" cx="270" cy="130" r="105"/>
          <g class="ic" transform="translate(78 72)"><rect x="4" y="18" width="40" height="14" rx="7"/><path d="M0 40c5-4 10 4 15 0s10-4 15 0 10 4 15 0"/><path d="M24 0v10m-5-5 5 5 5-5"/></g>
          <text x="102" y="146">Intelligent</text><text x="102" y="166">machines</text><text class="s" x="102" y="188">in the body</text>
          <g class="ic" transform="translate(300 70)"><path d="M18 2a14 14 0 0 0-8 25v7h16v-7A14 14 0 0 0 18 2z"/><path d="M12 40h12"/><path d="M18 10v8m-4-4h8"/></g>
          <text x="318" y="146">Independent</text><text x="318" y="166">minds</text><text class="s" x="318" y="188">with AI</text>
          <g transform="translate(198 112)"><ellipse class="note" cx="6" cy="24" rx="7" ry="5" transform="rotate(-20 6 24)"/><path d="M12 22V0c6 3 10 4 12 9" stroke="#E9C77B" stroke-width="3" fill="none" stroke-linecap="round"/></g>
          <text class="s" x="210" y="168">the art of</text><text class="s" x="210" y="182">science</text>
        </svg></article>
      <div class="vm-mission"><span class="vm-k">Mission</span><p class="vm-mline">${esc(V.mission)}</p>
        <div class="vm-strands">${V.strands.map((x) => `<a class="vm-s" href="${esc(x.href)}"><span class="vm-ico">${G[x.k] || ""}</span><span class="vm-sk">${esc(x.k)}</span><h4>${esc(x.title)}</h4><p>${esc(x.text)}</p></a>`).join("")}</div></div>`;
  }
  function orchestraBlock() {
    const M = S.mission;
    // Orchestra: supervised students as seats in a semicircle
    const st = M.supervision, withPaper = st.filter((s) => s.paper.length).length;
    $("#orchestra-stat").textContent = `${withPaper} of ${st.length} supervised MSc theses led to co-authored papers, manuscripts, abstracts or a patent.`;
    const W = 600, H = 300, cx = W / 2, cy = H - 30;
    const seats = st.map((s, i) => { const row = i % 2, a = Math.PI * (0.12 + 0.76 * (i / (st.length - 1))), R = row ? 175 : 230; return { s, x: cx - R * Math.cos(a), y: cy - R * Math.sin(a) }; });
    $("#orchestra-svg").innerHTML = `<svg viewBox="0 0 ${W} ${H}" role="group" aria-label="Supervised students">
      <path d="M ${cx - 250} ${cy} A 250 250 0 0 1 ${cx + 250} ${cy}" fill="none" stroke="var(--rule)"/>
      <path d="M ${cx - 150} ${cy} A 150 150 0 0 1 ${cx + 150} ${cy}" fill="none" stroke="var(--rule)"/>
      <g transform="translate(${cx} ${cy - 22})"><rect x="-26" y="-6" width="52" height="28" rx="3" fill="var(--paper-2)" stroke="var(--ink-3)"/><text y="44" text-anchor="middle" font-family="Roboto Mono, monospace" font-size="11" fill="var(--ink-2)">PODIUM</text></g>
      ${seats.map((p, i) => `<g class="seat" data-i="${i}" tabindex="0" role="button" aria-label="${esc(p.s.name)}"><circle cx="${p.x}" cy="${p.y}" r="${p.s.paper.length ? 15 : 11}" fill="${p.s.paper.length ? "var(--tide)" : "var(--paper-2)"}" stroke="var(--ink-3)"/><text x="${p.x}" y="${p.y + 32}" text-anchor="middle" font-family="Roboto, sans-serif" font-size="12" fill="var(--ink-2)">${esc(p.s.name.split(" ")[0])}</text></g>`).join("")}
    </svg>`;
    const detail = $("#orchestra-detail");
    const show = (i) => {
      const s = st[i];
      document.querySelectorAll(".seat").forEach((g) => g.classList.toggle("active", +g.dataset.i === i));
      detail.innerHTML = `<span class="eyebrow">MSc thesis · ${s.year}</span><h3 style="margin-top:8px">${esc(s.name)}: ${esc(s.thesis)}</h3><p>Co-supervised with ${esc(s.co)}.${s.paper.length ? ` Led to ${s.paper.map((id) => `<a href="publications.html#${id}">${id}</a>`).join(", ")}.` : ""}</p>`;
    };
    $("#orchestra-svg").addEventListener("click", (e) => { const g = e.target.closest(".seat"); if (g) show(+g.dataset.i); });
    $("#orchestra-svg").addEventListener("keydown", (e) => { const g = e.target.closest(".seat"); if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); show(+g.dataset.i); } });
    show(st.findIndex((s) => s.paper.length > 2));

  }

  /* ================= HOME ================= */
  function homeMap() {
    const M = window.JOURNEY_MAP, C = S.chapters, MV = S.moves, el = $("#home-map"), side = $("#home-jr-side");
    if (!M || !el) return;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.classList.contains("a11y-calm");
    el.innerHTML = `<svg viewBox="70 150 930 370" role="img" aria-label="Map of the journey: Cairo to Worcester, Massachusetts in 2018, then to Delft in 2020">
      <rect x="0" y="0" width="${M.W}" height="${M.H}" fill="var(--map-sea-1)"/><path d="${M.grat}" class="grat"/><path d="${M.land}" class="land"/>
      ${MV.map((m, i) => `<path d="${M.arcs[m.arc]}" class="arc-bg"/><path d="${M.arcs[m.arc]}" class="arc on" id="harc-${i}"/>`).join("")}
      ${C.map((c, i) => { const [x, y] = M.pts[c.pin]; return `<a href="journey.html#${esc(c.id)}" class="city" data-i="${i}" transform="translate(${x} ${y})" aria-label="${esc(c.city)}"><circle r="20" class="pulse"/><circle r="7" class="dot"/>
        <g class="pin-logo" transform="translate(0 -40)"><circle r="21"/><image href="assets/img/logos/${c.logos[0][0]}.png" x="-15" y="-15" width="30" height="30" preserveAspectRatio="xMidYMid meet"/></g>
        <text y="27" class="city-name">${esc(c.city.split(",")[0].split(" & ")[0])}</text><text y="42" class="city-yrs">${esc(c.years)}</text></a>`; }).join("")}
      <g id="hplane" class="plane" opacity="0"><circle r="14" class="plane-halo"/><path d="M-11 0 L9 -2 L13 0 L9 2 Z M-2 -1 L-6 -9 L-3 -9 L4 -1 Z M-2 1 L-6 9 L-3 9 L4 1 Z M-10 -1 L-13 -5 L-11 -5 L-7 -1 Z M-10 1 L-13 5 L-11 5 L-7 1 Z"/></g></svg>`;
    side.innerHTML = C.map((c, i) => `<a class="hj" href="journey.html#${esc(c.id)}" data-i="${i}"><span class="hj-img">${c.photos && c.photos[0] ? `<img src="${esc(c.photos[0].src)}" alt="" loading="lazy">` : ""}</span><span class="hj-t"><span class="hj-y">${esc(c.years)}</span><b>${esc(c.title)}</b><span>${esc(c.city)}</span></span></a>`).join("");
    const cities = [...el.querySelectorAll(".city")], cards = [...side.querySelectorAll(".hj")];
    const mark = (i) => { cities.forEach((g, k) => g.classList.toggle("active", k === i)); cards.forEach((g, k) => g.classList.toggle("on", k === i)); };
    [...cities, ...cards].forEach((n) => { n.addEventListener("mouseenter", () => { stop = true; mark(+n.dataset.i); }); n.addEventListener("focus", () => { stop = true; mark(+n.dataset.i); }); });
    let stop = false, started = false;
    mark(C.length - 1);
    if (reduce) return;
    const plane = el.querySelector("#hplane");
    const fly = (mi, done) => {
      const path = el.querySelector("#harc-" + mi), L = path.getTotalLength(), t0 = performance.now(), dur = 2600;
      path.style.strokeDasharray = L; path.style.strokeDashoffset = L; plane.setAttribute("opacity", "1");
      const step = (now) => { const k = Math.min((now - t0) / dur, 1), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2, d = e * L;
        const p = path.getPointAtLength(d), q = path.getPointAtLength(Math.min(L, d + 1)), a = Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI;
        plane.setAttribute("transform", `translate(${p.x} ${p.y}) rotate(${a})`); path.style.strokeDashoffset = L - d;
        if (k < 1) requestAnimationFrame(step); else { plane.setAttribute("opacity", "0"); done(); } };
      requestAnimationFrame(step);
    };
    const tour = () => { if (stop) return; mark(0); setTimeout(() => fly(0, () => { mark(1); setTimeout(() => fly(1, () => { mark(2); setTimeout(() => { if (!stop) tour(); }, 5000); }), 1400); }), 900); };
    if ("IntersectionObserver" in window) { const io = new IntersectionObserver((en) => { if (en[0].isIntersecting && !started) { started = true; io.disconnect(); tour(); } }, { threshold: 0.4 }); io.observe(el); } else tour();
  }
  function home() {
    pharaohPeek();
    const d = S.defense;
    const vf = $("#defense");
    if (d.youtubeId && String(d.youtubeId).trim()) {
      vf.innerHTML = `<button class="yt" data-id="${esc(String(d.youtubeId).trim())}" data-title="PhD defense" aria-label="Play the full defense">${ytThumb({ id: String(d.youtubeId).trim() })}<span class="play-disc">${ICON.play}</span></button>`;
      bindYT(vf);
      $("#watch-defense")?.addEventListener("click", (e) => { e.preventDefault(); vf.querySelector(".yt")?.click(); });
    } else $("#watch-defense")?.remove();
    $("#about-lead").textContent = S.bio[0];
    const [t1, t2] = String(d.thesis).split(":");
    $("#thesis-title").innerHTML = `${t2 ? `<em>${esc(t1)}:</em>${esc(t2)}` : esc(d.thesis)}`;
    vm(); labPromo();

    /* --- latest: one carousel of news and perspectives --- */
    const byDate = (a, b) => String(b.date || b.year).localeCompare(String(a.date || a.year));
    const latest = S.posts.filter((p) => !p.placeholder && (p.cat === "news" || p.cat === "perspective")).sort(byDate).slice(0, 10);
    $("#latest-car").innerHTML = latest.map((p) => {
      const href = p.type === "essay" ? `post-${p.slug}.html` : (p.url || "#");
      const kind = p.cat === "perspective" ? "Perspective" : (NEWS_KIND[p.kind] || "News");
      return `<a class="car-card" href="${esc(href)}" ${p.urn ? `data-li="${p.urn}"` : ""}>
        <span class="cc-img">${p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy">` : coverSVG(p.title, { alt: "" })}</span>
        <span class="cc-body"><span class="cc-m"><span class="kpill k-${p.cat === "perspective" ? "perspective" : p.kind || "community"}">${esc(kind)}</span>${fmtDate(p.date)}</span><span class="cc-t">${esc(p.title)}</span></span></a>`;
    }).join("");

    /* --- research snapshot --- */
    $("#snap-research").textContent = "Machines act on the world through physical interaction. I study the physics of that interaction and build intelligence into the mechanics of the machine itself, so it interacts safely and efficiently while relying less on computation.";
    $("#pillars3").innerHTML = [S.themes[0], S.themes[2], S.themes[1]].map((t) => `<a class="p3" href="research.html#themes"><span class="p3-img${t.fig ? " p3-fig" : ""}">${t.fig ? `<img src="${esc(t.fig)}" alt="${esc(t.figAlt || "")}" loading="lazy">` : t.img ? `<img src="${esc(t.img)}" alt="" loading="lazy" style="object-position:${esc(t.imgPos || "center")}">` : ""}<span class="verb">${esc(t.verb)}</span></span><span class="p3-body"><h3>${esc(t.title)}</h3><p>${esc(t.short || "")}</p></span></a>`).join("");
    { const grid = $("#pillars3"); grid.insertAdjacentHTML("beforeend", '<div class="p3-fork" aria-hidden="true"><svg viewBox="0 0 200 70"><path class="pl-flow" d="M40 4C40 40 100 30 100 64"/><path class="pl-flow" d="M160 4C160 40 100 30 100 64"/><path class="pl-head" d="M93 56l7 9 7-9"/></svg></div>'); grid.insertAdjacentHTML("afterbegin", '<svg class="p3-arrows" aria-hidden="true"><defs><marker id="p3Head" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M1 1l8 4-8 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></marker></defs></svg>');
      const lay = () => { const svg = grid.querySelector(".p3-arrows"), cards = [...grid.querySelectorAll(".p3")]; svg.querySelectorAll("path.pl-arc").forEach((x) => x.remove());
        if (cards.length !== 3 || innerWidth <= 860) return; const R = grid.getBoundingClientRect(), L = (e) => { const b = e.getBoundingClientRect(); return { l: b.left - R.left, r: b.right - R.left, t: b.top - R.top, b: b.bottom - R.top }; };
        const [A, C, B] = cards.map(L), k = 30; svg.setAttribute("viewBox", `0 0 ${R.width} ${R.height}`); svg.setAttribute("width", R.width); svg.setAttribute("height", R.height);
        const d = [`M${A.r} ${A.t + k}Q${C.l + k} ${A.t + k} ${C.l + k} ${C.t - 3}`, `M${A.r - k} ${A.b}Q${A.r - k} ${C.b - k} ${C.l - 3} ${C.b - k}`, `M${B.l} ${B.t + k}Q${C.r - k} ${B.t + k} ${C.r - k} ${C.t - 3}`, `M${B.l + k} ${B.b}Q${B.l + k} ${C.b - k} ${C.r + 3} ${C.b - k}`];
        svg.insertAdjacentHTML("beforeend", d.map((x) => `<path class="pl-arc" d="${x}" marker-end="url(#p3Head)"/>`).join("")); };
      lay(); addEventListener("resize", lay); addEventListener("load", lay); document.fonts?.ready.then(lay); grid.querySelectorAll("img").forEach((im) => im.addEventListener("load", lay)); }

    /* --- teaching & mentoring snapshot --- */
    const TP = S.teachingPhilosophy, TS = S.teachingStatement;
    const sup = S.mission.supervision, withPaper = sup.filter((x) => x.paper.length).length;
    $("#snap-tp-title").textContent = TP.title;
    $("#snap-tp-vis").innerHTML = `<p class="fs-lead">Lubricate the hub, keep the grip: AI should remove the friction of repetitive work, not the intellectual friction that moves a learner forward.</p>${frictionStory(true)}`;
    $("#snap-tp-icons").innerHTML = (TP.rethink || []).map((r) => `<li><span class="rt-ico">${ICO_T[r.title] || ""}</span>Rethink ${esc(r.title.toLowerCase())}</li>`).join("");
    $("#snap-ts-title").textContent = TS.title;
    $("#snap-ts-vis").innerHTML = `<p class="fs-lead">Like a farmer: water and nutrients when they are needed, in the right amount, then room and time to grow. Support tapers as independence grows.</p><div class="mg-anim" data-compact data-labels="${esc((TS.growth || []).map((g) => g.title).join("|"))}"></div>`;
    $("#snap-ts-stats").innerHTML = [[sup.length, "MSc theses supervised"], [withPaper, "led to co-authored work"], [TS.designTeams || 0, "design teams coached"]].map(([n, l]) => `<span class="mst"><b>${n}</b>${esc(l)}</span>`).join("");

    /* --- journey snapshot: a compact, playable version of the journey map --- */
    homeMap();

    /* --- science heroes carousel --- */
    $("#heroes-car").innerHTML = S.heroes.slice(0, 14).map((h) => `<a class="hero-card" href="studio.html#gallery"><span class="hc-img"><img src="${esc(h.src)}" alt="${esc(h.name || "")}" loading="lazy"></span><span class="hc-n">${esc(h.name || "")}</span><span class="hc-p">${esc(h.note || "")}</span></a>`).join("");

    /* --- carousel arrows --- */
    document.querySelectorAll(".hs .car-nav").forEach((nav) => {
      const car = nav.closest(".wrap").querySelector(".carousel");
      nav.addEventListener("click", (e) => { const b = e.target.closest(".car-btn"); if (!b || !car) return; car.scrollBy({ left: +b.dataset.dir * car.clientWidth * 0.85, behavior: "smooth" }); });
    });

    /* --- dials: animated gauges with a breakdown on hover --- */
    const P = S.publications, cnt = (t) => P.filter((p) => p.type === t && p.status !== "under review").length, rev = P.filter((p) => p.status === "under review").length;
    const awardsN = S.awards.filter((a) => a.kind === "award").length, grantsN = S.awards.filter((a) => a.kind === "grant").length;
    const dials = [
      { n: cnt("journal") + cnt("conference"), l: "Papers", sub: `${cnt("journal")} journal · ${cnt("conference")} conference · ${rev} under review`, href: "publications.html", c: "#7FB2F0", max: 20 },
      { n: cnt("patent"), l: "Patents", sub: "granted in NL, US and China", href: "publications.html#patent", c: "#45B7AD", max: 4 },
      { n: awardsN, l: "Awards", sub: grantsN ? `plus ${grantsN} grants and scholarships` : "conference and academic awards", href: "awards.html", c: "#F48FA8", max: 10 },
      { n: sup.length, l: "MSc theses", sub: `${withPaper} led to co-authored work`, href: "teaching.html#orchestra", c: "#FFC94D", max: 10 }
    ];
    const R = 52, C = 2 * Math.PI * R;
    $("#dials").innerHTML = dials.map((x) => `<a class="dial" href="${x.href}" style="--c:${x.c}">
      <svg viewBox="0 0 128 128" aria-hidden="true"><circle cx="64" cy="64" r="${R}" class="track"/><circle cx="64" cy="64" r="${R}" class="arc" style="stroke-dasharray:${C};stroke-dashoffset:${C * (1 - Math.min(x.n / x.max, 1))}" data-off="${C * (1 - Math.min(x.n / x.max, 1))}" data-c="${C}"/>
        ${Array.from({ length: 24 }, (_, i) => { const a = (i / 24) * 2 * Math.PI; return `<line x1="${64 + 60 * Math.cos(a)}" y1="${64 + 60 * Math.sin(a)}" x2="${64 + 63 * Math.cos(a)}" y2="${64 + 63 * Math.sin(a)}" class="tick"/>`; }).join("")}</svg>
      <span class="dial-n" data-to="${x.n}">${x.n}</span><span class="dial-l">${esc(x.l)}</span><span class="dial-sub">${esc(x.sub)}</span></a>`).join("");
    if (!matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window) {
      document.querySelectorAll(".dial").forEach((d) => { const arc = d.querySelector(".arc"); arc.style.strokeDashoffset = arc.dataset.c; d.querySelector(".dial-n").textContent = "0"; });
      const io = new IntersectionObserver((en) => en.forEach((e) => {
        if (!e.isIntersecting) return; io.unobserve(e.target);
        const arc = e.target.querySelector(".arc"), num = e.target.querySelector(".dial-n"), to = +num.dataset.to, t0 = performance.now();
        requestAnimationFrame(() => { arc.style.strokeDashoffset = arc.dataset.off; });
        const tick = (now) => { const k = Math.min((now - t0) / 1200, 1); num.textContent = Math.round(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(tick); };
        requestAnimationFrame(tick);
      }), { threshold: 0.5 });
      document.querySelectorAll(".dial").forEach((d) => io.observe(d));
    }

    /* --- affiliation badges: flip to reveal the role --- */
    const AFF = [
      ["tudelft", "TU Delft", "PhD 2020–2026 · Postdoc"],
      ["utwente", "University of Twente", "Postdoc, RaM group, 2024–2026"],
      ["philips", "Philips Research", "Research intern, Cambridge MA, 2019 and 2020"],
      ["wpi", "Worcester Polytechnic Institute", "MSc Robotics Engineering, COMET Lab"],
      ["fulbright", "Fulbright", "Fulbright Scholar, 2018–2020"],
      ["ubiros", "UbiRos", "Product development intern, 2018–2019"],
      ["advansys", "Advansys ESC", "Mechanical, then research & innovation engineer, 2016–2018"],
      ["cairo-university", "Cairo University", "BSc Mechanical Design and Production, 2014"]
    ];
    $("#badges").innerHTML = AFF.map(([f, n, r], i) => `<button class="badge" type="button" style="--i:${i}" aria-label="${esc(n)}: ${esc(r)}"><span class="b-in"><span class="b-front"><img src="assets/img/logos/${f}.png" alt="${esc(n)}" loading="lazy"></span><span class="b-back"><b>${esc(n)}</b>${esc(r)}</span></span></button>`).join("");
    $("#badges").addEventListener("click", (e) => { const b = e.target.closest(".badge"); if (b) b.classList.toggle("flipped"); });
  }

  /* ================= RESEARCH ================= */
  function researchLines() {
    const L = S.researchLines, el = $("#rl"); if (!L || !el) return;
    $("#rl-title").textContent = L.title; $("#rl-lead").textContent = L.lead;
    const pillar = (p) => `<div class="pillar pillar-${p.key.toLowerCase()}"><span class="pillar-k">${esc(p.key)}</span><h3>${esc(p.title)}</h3><p>${esc(p.text)}</p>
      ${el.classList.contains("compact") ? "" : p.groups.map((g) => `<div class="pg"><span class="pg-l">${esc(g.label)}</span><ul>${g.items.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`).join("")}${el.classList.contains("compact") ? `<span class="pg-more">${esc(p.groups.map((g) => g.label).join(" · "))}</span>` : ""}</div>`;
    const arrow = (dir, txt) => `<div class="rl-arrow ${dir}"><svg viewBox="0 0 120 16" aria-hidden="true"><path d="${dir === "to-f" ? "M2 8H112M104 2l10 6-10 6" : "M118 8H8M16 2L6 8l10 6"}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg><span>${esc(txt)}</span></div>`;
    const loop = `<div class="rl-loop" aria-hidden="true"><svg viewBox="0 0 160 200"><defs><marker id="rlh" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L10 5L0 10z" fill="currentColor"/></marker></defs>
        <path class="rl-a1" d="M20 70 C 40 18, 120 18, 140 70" marker-end="url(#rlh)"/><path class="rl-a2" d="M140 130 C 120 182, 40 182, 20 130" marker-end="url(#rlh)"/>
        <circle cx="80" cy="100" r="22" class="rl-core"/><path d="M68 104c4-5 7 5 11 0s7-5 11 0" class="rl-wave"/></svg>
        <span class="rl-t1">${esc(L.toFundamental)}</span><span class="rl-t2">${esc(L.toApplied)}</span></div>`;
    el.innerHTML = pillar(L.pillars[0]) + (el.classList.contains("compact") ? `<div class="rl-cycle">${arrow("to-f", L.toFundamental)}${arrow("to-a", L.toApplied)}</div>` : loop) + pillar(L.pillars[1]);
  }

  // ---------- the Lab promo band (home + research): live mini versions of every game ----------
  function labPromo() {
    const el = $("#lab-promo"), L = S.lab; if (!el || !L) return;
    const cite = (i) => { const p = pubById[i]; return p ? `${(p.venue || "").split(",")[0].replace(/^Proceedings of /, "").replace(/^\d{4} /, "")} ${p.year}` : ""; };
    el.innerHTML = `<div class="lp-grid">${L.games.filter((g) => g.kind !== "tutorial").map((g) => `<article class="lp-card">
        <div class="lp-stage"><canvas class="lp-canvas" data-game="${g.id}" aria-label="Live preview: ${esc(g.title)}"></canvas><span class="lp-state"></span><button class="lp-toggle" type="button" data-for="${g.id}">⇄ Switch</button></div>
        <div class="lp-body"><span class="lp-k">Game ${g.n} · ${esc(g.verb)}</span><h3>${esc(g.title)}</h3><p>${esc(g.hook)}</p>
          <span class="lp-paper">Built on: ${g.papers.slice(0, 2).map(cite).join(" · ")}</span>
          <details class="lp-fn"><summary>What's modelled, what's illustrative</summary><p><b>Modelled:</b> ${esc((g.model || []).join("; "))}.</p><p><b>Illustrative:</b> ${esc((g.illus || []).join("; "))}.</p></details>
          <a class="lp-play" href="lab.html#${g.id}">${g.status === "live" ? "Play ▶" : "Preview ▶"}</a></div></article>`).join("")}</div>`;
  }


  /* How the pillars relate: I and II are two domains, III is their overlap */
  function pillarVenn(compact) {
    return `<figure class="pv${compact ? " pv-compact" : ""}"><svg viewBox="0 0 460 214" role="img" aria-label="Two overlapping circles: Pillar I, intelligent interfaces, and Pillar II, intelligent system mechanics. Pillar III, co-engineered interaction, is their overlap.">
      <circle cx="175" cy="107" r="102" class="pv-a"/><circle cx="285" cy="107" r="102" class="pv-b"/>
      <text x="124" y="92" class="pv-n">I</text><text x="124" y="116" class="pv-t">Intelligent</text><text x="124" y="133" class="pv-t">interfaces</text>
      <text x="336" y="84" class="pv-n">II</text><text x="336" y="108" class="pv-t">Intelligent</text><text x="336" y="125" class="pv-t">system</text><text x="336" y="142" class="pv-t">mechanics</text>
      <text x="230" y="92" class="pv-n pv-n3">III</text><text x="230" y="116" class="pv-t pv-t3">Co-</text><text x="230" y="133" class="pv-t pv-t3">engineered</text>
    </svg>${compact ? "" : `<figcaption>Pillar I engineers the contact. Pillar II engineers the system that carries it. Pillar III works where the two overlap, engineering both together.</figcaption>`}</figure>`;
  }
  function research() {
    statement(); labPromo();
    researchLines();
    $("#rs-lead")?.insertAdjacentHTML("beforebegin", `<div class="interests">${(S.researchInterests || []).map((x) => `<span class="int">${esc(x)}</span>`).join("")}</div>`);
    const themeCard = (t, wide) => { const ps = t.pubs.map((id) => pubById[id]).filter(Boolean); const src = t.fig || t.img; return `<article class="theme pl-card${wide ? " pl-wide" : ""}">
      <div class="pl-media"><div class="pl-top"><span class="verb">${esc(t.verb)}</span>${t.role ? `<span class="pl-role">${esc(t.role)}</span>` : ""}</div>
        ${src ? `<figure class="pl-fig"><span class="pl-win"><img src="${esc(src)}" alt="${esc(t.figAlt || "")}" loading="lazy"></span>${t.figCap ? `<figcaption>${esc(t.figCap)}</figcaption>` : ""}</figure>` : ""}</div>
      <div class="pl-body"><h3>${esc(t.title)}</h3><p>${esc(t.text)}</p>${t.next ? `<p class="theme-next"><b>Next</b> ${esc(t.next)}</p>` : ""}
      <details class="th-pubs"><summary>${ps.length} papers and patents</summary><ul>${ps.map((p) => `<li><a href="publications.html#${p.id}">${esc(p.title)}</a></li>`).join("")}</ul></details></div></article>`; };
    const [T1, T2, T3] = S.themes;
    $("#themes").classList.add("pl-linked");
    $("#themes").innerHTML = `<p class="pl-intro">Pillar I engineers the contact. Pillar II engineers the system that carries it. Pillar III is where the two meet: both engineered together.</p><div class="pl-row3"><svg class="pl-arrows" aria-hidden="true"><defs><marker id="plHead" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M1 1l8 4-8 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></marker></defs></svg>${themeCard(T1)}${themeCard(T3)}${themeCard(T2)}<div class="pl-fork" aria-hidden="true"><svg viewBox="0 0 200 70"><path class="pl-flow" d="M40 4C40 40 100 30 100 64"/><path class="pl-flow" d="M160 4C160 40 100 30 100 64"/><path class="pl-head" d="M93 56l7 9 7-9"/></svg></div></div>`;
    const plLayout = () => {
      const row = $("#themes .pl-row3"); if (!row) return;
      const cards = [...row.querySelectorAll(".pl-card")], parts = [".pl-top", "figcaption", ".pl-body > h3", ".pl-body > p:not(.theme-next)", ".theme-next"];
      parts.forEach((q) => cards.forEach((c) => { const e = c.querySelector(q); if (e) e.style.minHeight = ""; }));
      const svg = row.querySelector(".pl-arrows"); svg.querySelectorAll("path.pl-arc").forEach((x) => x.remove());
      if (innerWidth <= 1000) return;
      parts.forEach((q) => { const els = cards.map((c) => c.querySelector(q)).filter(Boolean), h = Math.max(...els.map((e) => e.getBoundingClientRect().height)); els.forEach((e) => { e.style.minHeight = h + "px"; }); });
      const R = row.getBoundingClientRect(), [c1, c3, c2] = cards, b1 = c1.getBoundingClientRect(), b3 = c3.getBoundingClientRect(), b2 = c2.getBoundingClientRect();
      svg.setAttribute("viewBox", `0 0 ${R.width} ${R.height}`); svg.setAttribute("width", R.width); svg.setAttribute("height", R.height);
      const L = (b) => ({ l: b.left - R.left, r: b.right - R.left, t: b.top - R.top, b: b.bottom - R.top });
      const A = L(b1), C = L(b3), B = L(b2), arcs = [], k = 34;
      const ym = (Math.max(A.t, C.t) + Math.min(A.b, C.b)) / 2;
      // from Pillar I: over the top, straight across the middle, under the bottom
      arcs.push(`M${A.r} ${A.t + k}Q${C.l + k} ${A.t + k} ${C.l + k} ${C.t - 3}`);
      arcs.push(`M${A.r} ${ym}L${C.l - 3} ${ym}`);
      arcs.push(`M${A.r - k} ${A.b}Q${A.r - k} ${C.b - k} ${C.l - 3} ${C.b - k}`);
      // from Pillar II, mirrored
      arcs.push(`M${B.l} ${B.t + k}Q${C.r - k} ${B.t + k} ${C.r - k} ${C.t - 3}`);
      arcs.push(`M${B.l} ${ym}L${C.r + 3} ${ym}`);
      arcs.push(`M${B.l + k} ${B.b}Q${B.l + k} ${C.b - k} ${C.r + 3} ${C.b - k}`);
      svg.insertAdjacentHTML("beforeend", arcs.map((d, k) => `<path class="pl-arc" style="animation-delay:${-k * 0.4}s" d="${d}" marker-end="url(#plHead)"/>`).join(""));
    };
    plLayout(); addEventListener("resize", plLayout); setTimeout(plLayout, 300); window.addEventListener("load", plLayout); document.fonts?.ready.then(plLayout);
    $("#themes").querySelectorAll("img").forEach((im) => im.addEventListener("load", plLayout));
    if ($("#media-list")) $("#media-list").innerHTML = S.posts.filter((p) => p.type === "press").sort((a, b) => b.date.localeCompare(a.date)).map((p) => `<a class="media-card" href="${esc(p.url)}" target="_blank" rel="noopener">${p.img ? `<span class="media-img"><img src="${esc(p.img)}" alt="" loading="lazy"></span>` : ""}<span class="media-txt"><span class="media-src">${esc(p.source || "Press")} · ${esc(p.date.slice(0, 4))}</span><span class="media-t">${esc(p.title)}</span><span class="media-d">${esc(p.summary)}</span><span class="media-go">Read the article ↗</span></span></a>`).join("");
  }

  /* ================= TEACHING ================= */
  function teaching() {
    teachingBits(); teachingVisuals();
    $("#courses").innerHTML = S.teaching.map((t) => `<li><span class="y">${esc(t.year)}</span><div>${esc(t.title)}<div class="sub">${esc(t.sub)}</div></div></li>`).join("");
    $("#course-videos").innerHTML = S.series.filter((s) => s.group === "courses").flatMap((s) => s.videos).map(videoCard).join("");
    bindYT($("#course-videos"));
    orchestraBlock();
  }

  /* ================= CONTACT ================= */
  function contact() {
    const P = S.person;
    $("#contact-cards").innerHTML = U.socialLinks(true);
    $("#c-name").textContent = P.name; $("#c-role").textContent = `${P.role}, ${P.affiliation}`;
    $("#c-loc").innerHTML = `${ICON.pin || ""} ${esc(P.location)}`;
    if (P.email && $("#c-email")) {
      $("#c-email").textContent = P.email;
      $("#c-copy").addEventListener("click", () => copy(P.email, "Email copied"));
    }
    $("#refs").innerHTML = (P.references || []).map((r) => `<article class="ref"><h3>${esc(r.name)}</h3><p>${esc(r.title)}</p><p class="ref-mail"><a href="mailto:${esc(r.email)}">${esc(r.email)}</a><button type="button" data-copy="${esc(r.email)}">Copy</button></p></article>`).join("");
    $("#refs").addEventListener("click", (e) => { const b = e.target.closest("[data-copy]"); if (b) copy(b.dataset.copy, "Email copied"); });
  }

  /* ================= MISSION ================= */
  /* Cover art shared by workshop albums and image-less cards (palette of the site) */
  const ART = [
    "radial-gradient(circle at 80% 20%, #E9C77B 0 16%, transparent 16.5%), repeating-radial-gradient(circle at 80% 20%, transparent 0 22px, rgba(255,255,255,.12) 22px 24px), linear-gradient(135deg, #0F2330, #0B6662)",
    "repeating-linear-gradient(45deg, rgba(255,255,255,.10) 0 2px, transparent 2px 18px), linear-gradient(160deg, #2F5D3A, #5E9E3F)",
    "radial-gradient(circle at 18% 82%, #E9C77B 0 26%, transparent 26.5%), linear-gradient(135deg, #3B2A1A, #A9711F)",
    "radial-gradient(circle at 85% 15%, #7FB2F0 0 20%, transparent 20.5%), linear-gradient(135deg, #1B2A55, #3E6A9E)",
    "repeating-radial-gradient(ellipse at 50% 120%, rgba(255,255,255,.14) 0 3px, transparent 3px 26px), linear-gradient(180deg, #0B6662, #2A8C84)",
    "linear-gradient(90deg, rgba(255,255,255,.09) 1px, transparent 1px) 0 0/26px 26px, linear-gradient(rgba(255,255,255,.09) 1px, transparent 1px) 0 0/26px 26px, linear-gradient(135deg, #4A2F5E, #B05A7A)"
  ];
  const IM_ICO = {
    grant: '<svg viewBox="0 0 48 48"><path d="M10 6h20l8 8v28H10z"/><path d="M30 6v8h8M16 22h16M16 28h16M16 34h10"/><circle cx="36" cy="38" r="7"/><path d="M33 38l2 2 4-4"/></svg>',
    cafe: '<svg viewBox="0 0 48 48"><path d="M8 18h26v12a10 10 0 0 1-10 10h-6A10 10 0 0 1 8 30z"/><path d="M34 22h4a5 5 0 0 1 0 10h-4"/><path d="M16 6c-2 3 2 5 0 8M24 6c-2 3 2 5 0 8"/></svg>',
    earth: '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="17"/><path d="M7 24h34M24 7c6 6 6 28 0 34M24 7c-6 6-6 28 0 34"/></svg>'
  };
  const hostOf = (u) => { try { const x = new URL(u); return (x.hostname.replace(/^www\./, "") + x.pathname.replace(/\/home\/?$/, "").replace(/\/$/, "")).slice(0, 46); } catch (e) { return "workshop page"; } };
  const SHOT = (u) => `https://s.wordpress.com/mshots/v1/${encodeURIComponent(u)}?w=1000&h=750`;
  const shotFrame = (o) => `<span class="ws-shot"><span class="ws-bar"><i></i><i></i><i></i><em>${o.url ? esc(hostOf(o.url)) : esc(o.venue || "")}</em></span><span class="ws-body">
      <span class="ws-mock"><b>${esc(o.venue || "")}</b><strong>${esc(o.title)}</strong><span class="ws-lines"><i></i><i></i><i></i></span></span>
      ${o.img ? `<img class="on" src="${esc(o.img)}" alt="" loading="lazy">` : o.url ? `<img alt="" loading="lazy" data-remote="${esc(SHOT(o.url))}">` : ""}</span></span>`;
  const liveShots = (root) => root.querySelectorAll(".ws-shot img[data-remote]").forEach((img) => {
    let tries = 0; const go = () => { img.src = img.dataset.remote + (tries ? "&t=" + tries : ""); };
    img.addEventListener("load", () => { if (img.naturalWidth >= 500) img.classList.add("on"); else if (tries < 3) { tries++; setTimeout(go, 6000); } });
    img.addEventListener("error", () => { if (tries < 3) { tries++; setTimeout(go, 6000); } }); go(); });
  const imCard = (j) => { const tag = j.url ? `a href="${esc(j.url)}" ${/^https?:/.test(j.url) ? 'target="_blank" rel="noopener"' : ""}` : "div";
    return `<${tag} class="im-card">${j.img ? `<span class="im-img"><img src="${esc(j.img)}" alt="" loading="lazy"></span>` : `<span class="im-img im-art im-cover" style="background:${ART[j.art || 0]}">${shotFrame({ url: j.url, title: j.title, venue: j.venue || j.when })}</span>`}
      <span class="im-txt"><span class="im-when">${esc(j.when)}</span><span class="im-t">${esc(j.title)}</span><span class="im-d">${esc(j.text)}</span>${j.url ? `<span class="im-go">${/linkedin/.test(j.url) ? "Read the post ↗" : /^https?:/.test(j.url) ? "Open ↗" : "Open →"}</span>` : ""}</span></${j.url ? "a" : "div"}>`; };

  function mission() {
    const M = S.mission, I = S.impact; if (!I) return;
    const AIM_ICO = [
      '<svg viewBox="0 0 48 48"><path d="M12 42V8h20v34"/><path d="M32 8l8 4v26l-8 4"/><circle cx="27" cy="26" r="1.8"/><path d="M4 42h40"/></svg>',
      '<svg viewBox="0 0 48 48"><circle cx="20" cy="20" r="12"/><path d="M29 29l12 12"/><path d="M16 16a5 5 0 1 1 6 5c-2 1-2 2-2 4"/><circle cx="20" cy="29" r="1"/></svg>',
      '<svg viewBox="0 0 48 48"><circle cx="24" cy="24" r="17"/><path d="M7 24h34M24 7c6 6 6 28 0 34M24 7c-6 6-6 28 0 34"/><path d="M30 36l6 6 8-10" stroke-width="2.6"/></svg>'
    ];
    $("#im-map").innerHTML = `<div class="im-mission"><span class="im-k">Broader impact vision</span><p>${esc(I.mission)}</p></div>
      <svg class="im-arrows" aria-hidden="true"><defs><marker id="imHead" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M1 1l8 4-8 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></marker></defs></svg>
      <div class="im-aims">${I.aims.map((a, k) => `<a class="im-aim" href="#${a.id}"><span class="im-aim-ico">${AIM_ICO[k]}</span><span class="im-aim-n">Aim ${a.n}</span><h3>${esc(a.title)}</h3><p>${esc(a.text)}</p></a>`).join("")}</div>
      <p class="im-note">The aims serve the vision, and the vision shapes the aims.</p>`;
    const imLayout = () => {
      const map = $("#im-map"), svg = map.querySelector(".im-arrows"), ban = map.querySelector(".im-mission").getBoundingClientRect(), R = map.getBoundingClientRect();
      svg.querySelectorAll("path.im-arc").forEach((x) => x.remove());
      svg.setAttribute("viewBox", `0 0 ${R.width} ${R.height}`); svg.setAttribute("width", R.width); svg.setAttribute("height", R.height);
      const aims = [...map.querySelectorAll(".im-aim")].map((a) => a.getBoundingClientRect()), stacked = aims.length > 1 && Math.abs(aims[0].top - aims[1].top) > 20;
      const yb = ban.bottom - R.top + 4, out = [];
      (stacked ? aims.slice(0, 1) : aims).forEach((a, k, arr) => {
        const ya = a.top - R.top - 4, cx = a.left - R.left + a.width / 2, n = arr.length, bx = ban.left - R.left + ban.width * (n === 1 ? .5 : .3 + .2 * k), m = (yb + ya) / 2;
        const xl = a.left - R.left + a.width * .24, xr = a.right - R.left - a.width * .24, bow = 16;
        out.push(`<path class="im-arc im-down" d="M${xl + 6} ${yb}Q${xl - bow} ${m} ${xl} ${ya}" marker-end="url(#imHead)"/>`);
        out.push(`<path class="im-arc im-up" d="M${xr} ${ya}Q${xr + bow} ${m} ${xr - 6} ${yb}" marker-end="url(#imHead)"/>`);
      });
      svg.insertAdjacentHTML("beforeend", out.join(""));
    };
    imLayout(); addEventListener("resize", imLayout); document.fonts?.ready.then(imLayout); setTimeout(imLayout, 300);
    const F = I.featured;
    if (F && $("#doors-feature")) $("#doors-feature").innerHTML = `<a class="bf" href="${esc(F.url)}" target="_blank" rel="noopener"><span class="bf-imgs bf-one"><img src="${esc(F.img)}" alt="Illustration: a young researcher standing alone at a conference, then being welcomed by a senior colleague" loading="lazy"></span>
      <span class="bf-txt"><span class="bf-main"><span class="im-k">${esc(F.lead)}</span><span class="bf-q">“${esc(F.quote)}”</span><span class="im-when">${esc(F.when)}</span><span class="bf-d">${esc(F.text)}</span></span>
      <span class="li-bar"><span class="li-react"><span class="li-ico li-like"><svg viewBox="0 0 16 16"><path d="M5 7v6H3V7zm1 6V7l3-4c.8 0 1.3.6 1.1 1.4L9.6 6H13a1 1 0 0 1 1 1.2l-1 4.8a1.3 1.3 0 0 1-1.3 1z"/></svg></span><span class="li-ico li-clap"><svg viewBox="0 0 16 16"><path d="M6 13.5 3.2 10a1 1 0 0 1 1.5-1.3L6 10V4.5a.9.9 0 0 1 1.8 0V8l.2-4.3a.9.9 0 0 1 1.8 0V8l.3-3a.9.9 0 0 1 1.7.2L10.7 11a3 3 0 0 1-3 2.5z"/></svg></span><span class="li-ico li-love"><svg viewBox="0 0 16 16"><path d="M8 13.4 3.3 8.9A2.8 2.8 0 0 1 8 5a2.8 2.8 0 0 1 4.7 3.9z"/></svg></span><span class="li-n">${esc(F.reactions)}</span></span><span class="li-meta">${esc(F.comments)} comments · ${esc(F.reposts)} reposts</span></span>
      <span class="li-impr"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2 14h12M4 12V8M7 12V5M10 12V9M13 12V3"/></svg>${esc(F.impressions)} impressions</span>
      <span class="btn bf-cta">Read the post on LinkedIn ↗</span></span></a>`;
    I.aims.forEach((a) => { const el = $(`#${a.id}-intro`); if (el) el.textContent = a.text; });
    $("#doors-cards").innerHTML = I.doors.map(imCard).join("");
    $("#doors-list").innerHTML = M.doors.map((d) => `<article class="dr">
      <div class="dr-head">${d.logo ? `<span class="dr-logo"><img src="assets/img/logos/${d.logo}.png" alt=""></span>` : `<span class="dr-logo dr-key">🔑</span>`}<div><span class="dr-yr">${d.year}</span><h3>${esc(d.name)}</h3></div></div>
      <p>${esc(d.enabled)}</p><a class="text-link" href="${esc(d.url)}" target="_blank" rel="noopener">Official page</a></article>`).join("");
    const W = I.wg;
    $("#wg").innerHTML = `<article class="wg">
      <div class="wg-media" style="background:linear-gradient(90deg, rgba(255,255,255,.06) 1px, transparent 1px) 0 0/28px 28px, linear-gradient(rgba(255,255,255,.06) 1px, transparent 1px) 0 0/28px 28px, linear-gradient(135deg, #14233F, #2E4F80)"><span class="wg-tag">${esc(W.term)} · IEEE RAS</span><p class="wg-big">Safe,<br><em>for which tissue?</em></p><ul class="wg-dims">${W.dims.map((d) => `<li>${esc(d)}</li>`).join("")}</ul><span class="wg-note">Seven dimensions a safety claim can rest on</span></div>
      <div class="wg-body"><span class="im-k">${esc(W.role)}</span><h3>${esc(W.name)}</h3><p>${esc(W.text)}</p><p class="wg-origin">${esc(W.origin)}</p>
        <a class="btn wg-cta" href="${esc(W.url)}" target="_blank" rel="noopener">Visit the working group website ↗</a></div>
      <div class="wg-goals">${W.goals.map(([t, d], k) => `<div class="wg-goal"><span>0${k + 1}</span><b>${esc(t)}</b><small>${esc(d)}</small></div>`).join("")}</div>
      <div class="wg-foot"><div class="wg-prog"><span class="im-k">Programme ${esc(W.term)}</span><ul>${W.programme.map(([a, b]) => `<li><b>${esc(a)}</b>${esc(b)}</li>`).join("")}</ul></div>
        <div class="wg-team"><span class="im-k">Co-chairs and advisor</span><ul>${W.team.map(([n, a, f]) => `<li><img src="assets/img/wg/${f}.jpg" alt="" loading="lazy"><b>${esc(n)}</b><small>${esc(a)}</small></li>`).join("")}</ul></div></div>
    </article>`;
    $("#q-cards").innerHTML = I.questions.map(imCard).join("");
    $("#edu-cards").innerHTML = I.education.map(imCard).join("");
    const VL = { ICRA: "IEEE Intl. Conf. on Robotics and Automation", Hamlyn: "Hamlyn Symposium on Medical Robotics", RoboSoft: "IEEE Intl. Conf. on Soft Robotics" };
    const host = (u) => { try { const x = new URL(u); return (x.hostname.replace(/^www\./, "") + x.pathname.replace(/\/home\/?$/, "").replace(/\/$/, "")).slice(0, 44); } catch (e) { return "workshop page"; } };
    $("#ws-album").innerHTML = I.workshops.map((w) => { const tag = w.url ? `a href="${esc(w.url)}" target="_blank" rel="noopener"` : "div";
      return `<${tag} class="ws-card"><span class="ws-cover" style="background:${ART[w.art || 0]}">
        <span class="ws-top"><span>${esc(w.city)} · ${w.year}</span>${w.badge ? `<span class="ws-badge">${esc(w.badge)}</span>` : ""}</span>
        ${shotFrame({ url: w.url, title: w.title, venue: `${w.venue} ${w.year} workshop`, img: w.img })}
        <span class="ws-venue">${esc(w.venue)}<small>${esc(w.venueLong || VL[w.venue] || "")}</small></span></span>
        <span class="ws-meta"><span class="ws-role">${esc(w.role)}</span><span class="ws-t">${esc(w.title)}</span><span class="ws-org">${w.org.map((n) => n === "M. A. Atalla" ? `<b>${esc(n)}</b>` : esc(n)).join(", ")}</span>${w.url ? `<span class="im-go">Workshop page ↗</span>` : ""}</span></${w.url ? "a" : "div"}>`; }).join("");
    const SV = S.service || [], grp = { "Leadership": SV.filter((x) => /Chair, IEEE RAS Working Group/i.test(x)), "Editorial and review": SV.filter((x) => /Editor|Reviewer/i.test(x)), "Examination": SV.filter((x) => /exam/i.test(x)), "Organising and chairing": SV.filter((x) => /Organising|Session chair/i.test(x)), "Representation": SV.filter((x) => /Board member|representative/i.test(x)) };
    $("#service-grid").innerHTML = Object.entries(grp).filter(([, v]) => v.length).map(([k, v]) => `<div class="sv"><h3>${esc(k)}</h3><ul>${v.flatMap((x) => x.split(/; (?=[a-z])/)).map((x) => `<li>${esc(x.charAt(0).toUpperCase() + x.slice(1))}</li>`).join("")}</ul></div>`).join("");
    $("#engage").innerHTML = I.engagement.map(imCard).join("");
    liveShots(document);
  }

  /* ================= JOURNEY ================= */
  function journey() {
    const M = window.JOURNEY_MAP, C = S.chapters, MV = S.moves, reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    $("#cv-link").href = S.person.cv;
    const pin = (k) => M.pts[k];
    // on arrival, every place of that chapter fans out around the pin
    const fan = (logos) => { const n = logos.length, R = 84, step = n > 1 ? Math.min(42, 150 / (n - 1)) : 0;
      return `<g class="pin-fan">${logos.map(([f, a], j) => { const ang = (-90 + (j - (n - 1) / 2) * step) * Math.PI / 180, x = (R * Math.cos(ang)).toFixed(1), y = (R * Math.sin(ang)).toFixed(1);
        return `<line x2="${x}" y2="${y}" style="--d:${j * 90}ms"/><g transform="translate(${x} ${y})"><g class="fan-in" style="--d:${j * 90}ms"><title>${esc(a)}</title><circle r="26"/><image href="assets/img/logos/${f}.png" x="-19" y="-19" width="38" height="38" preserveAspectRatio="xMidYMid meet"/></g></g>`; }).join("")}</g>`; };
    const logo = (f, alt) => `<img src="assets/img/logos/${f}.png" alt="${esc(alt)}" loading="lazy">`;
    // on arrival, every place of that chapter fans out around the pin
    const fanAt = (logos, x) => { const n = logos.length, R = 84, step = n > 1 ? Math.min(42, 150 / (n - 1)) : 0, base = x > M.W - 110 ? -128 : x < 110 ? -52 : -90;
      return `<g class="pin-fan">${logos.map(([f, a], j) => { const ang = (base + (j - (n - 1) / 2) * step) * Math.PI / 180, fx = (R * Math.cos(ang)).toFixed(1), fy = (R * Math.sin(ang)).toFixed(1);
        return `<line x2="${fx}" y2="${fy}" style="--d:${j * 90}ms"/><g transform="translate(${fx} ${fy})"><g class="fan-in" style="--d:${j * 90}ms"><title>${esc(a)}</title><circle r="26"/><image href="assets/img/logos/${f}.png" x="-19" y="-19" width="38" height="38" preserveAspectRatio="xMidYMid meet"/></g></g>`; }).join("")}</g>`; };
    $("#jr-map").innerHTML = `<svg viewBox="0 0 ${M.W} ${M.H}" role="img" aria-label="Map: Cairo to Worcester, Massachusetts in 2018, then to Delft in 2020">
      <defs><radialGradient id="sea" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="var(--map-sea-1)"/><stop offset="1" stop-color="var(--map-sea-2)"/></radialGradient></defs>
      <rect width="${M.W}" height="${M.H}" fill="url(#sea)"/>
      <path d="${M.grat}" class="grat"/>
      <path d="${M.land}" class="land"/>
      ${MV.map((m, i) => `<path d="${M.arcs[m.arc]}" class="arc-bg"/><path d="${M.arcs[m.arc]}" class="arc" id="arc-${i}"/>`).join("")}
      ${C.map((c, i) => { const [x, y] = pin(c.pin); return `<g class="city" data-i="${i}" transform="translate(${x} ${y})" tabindex="0" role="button" aria-label="${esc(c.city)}">
          <circle r="22" class="pulse"/><circle r="7" class="dot"/>
          <g class="pin-logo" transform="translate(0 -46)"><circle r="24"/><image href="assets/img/logos/${c.logos[0][0]}.png" x="-17" y="-17" width="34" height="34" preserveAspectRatio="xMidYMid meet"/></g>
          ${fanAt(c.logos, x)}
          <text y="30" class="city-name">${esc(c.city.split(",")[0])}</text><text y="46" class="city-yrs">${esc(c.years)}</text></g>`; }).join("")}
      <g id="plane" class="plane" opacity="0"><circle r="16" class="plane-halo"/><path d="M-11 0 L9 -2 L13 0 L9 2 Z M-2 -1 L-6 -9 L-3 -9 L4 -1 Z M-2 1 L-6 9 L-3 9 L4 1 Z M-10 -1 L-13 -5 L-11 -5 L-7 -1 Z M-10 1 L-13 5 L-11 5 L-7 1 Z"/></g>
    </svg>
    <div class="jr-move" id="jr-move" hidden></div>`;
    // step buttons
    const steps = $("#jr-steps");
    steps.innerHTML = C.map((c, i) => `${i ? `<button class="jr-hop" data-move="${i - 1}" aria-label="Fly: ${esc(MV[i - 1].label)}"><span class="hop-yr">${MV[i - 1].year}</span><span class="hop-l">${esc(MV[i - 1].label)}</span><span class="hop-ico">✈</span></button>` : ""}
      <button class="jr-step" role="tab" data-i="${i}" aria-selected="false"><span class="st-now">Now viewing</span><span class="st-logos">${c.logos.slice(0, 3).map(([f, a]) => `<span class="st-chip">${logo(f, a)}</span>`).join("")}${c.logos.length > 3 ? `<span class="st-chip st-more" title="${esc(c.logos.slice(3).map((l) => l[1]).join(", "))}">+${c.logos.length - 3}</span>` : ""}</span><span class="st-city">${esc(c.city.split(",")[0])}</span><span class="st-yrs">${esc(c.years)}</span></button>`).join("");
    let cur = -1, timer = null, flying = false;
    const plane = $("#plane");
    const fly = (mi, then) => {
      const path = document.getElementById("arc-" + mi), L = path.getTotalLength(), m = MV[mi], box = $("#jr-move");
      box.hidden = false; box.innerHTML = `<img src="${esc(m.photo)}" alt=""><div><span class="mv-yr">${m.year} · ${esc(m.label)}</span><p>${esc(m.text)}</p></div>`;
      box.classList.remove("show"); void box.offsetWidth; box.classList.add("show");
      path.style.strokeDasharray = L; path.style.strokeDashoffset = L; path.classList.add("on");
      if (reduce) { path.style.strokeDashoffset = 0; then(); return; }
      flying = true; plane.setAttribute("opacity", "1"); path.classList.add("flying");
      const t0 = performance.now(), dur = 2600;
      const step = (now) => {
        const k = Math.min((now - t0) / dur, 1), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        const p = path.getPointAtLength(e * L), q = path.getPointAtLength(Math.min(L, e * L + 1));
        const ang = Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI, lift = Math.sin(Math.PI * e) * 0.6 + 1;
        plane.setAttribute("transform", `translate(${p.x} ${p.y}) rotate(${ang}) scale(${lift})`);
        path.style.strokeDashoffset = L * (1 - e);
        if (k < 1) requestAnimationFrame(step); else { flying = false; plane.setAttribute("opacity", "0"); setTimeout(() => path.classList.remove("flying"), 900); then(); }
      };
      requestAnimationFrame(step);
    };
    const show = (i, viaFlight) => {
      if (flying || i === cur) return;
      const go = () => {
        cur = i;
        steps.querySelectorAll(".jr-step").forEach((b) => b.setAttribute("aria-selected", +b.dataset.i === i));
        document.querySelectorAll(".city").forEach((g) => { const on = +g.dataset.i === i; g.classList.toggle("active", on); if (on) g.parentNode.insertBefore(g, plane); });
        MV.forEach((m, mi) => document.getElementById("arc-" + mi).classList.toggle("on", mi < i));
        MV.forEach((m, mi) => { if (mi < i) document.getElementById("arc-" + mi).style.strokeDashoffset = 0; });
        renderChapter(i);
      };
      // the flight caption fades out after landing so it never covers the map
      if (viaFlight && i === cur + 1) fly(cur, () => { go(); clearTimeout(show.t); show.t = setTimeout(() => { if (!flying) $("#jr-move").hidden = true; }, 3200); }); else { $("#jr-move").hidden = true; go(); }
    };
    steps.addEventListener("click", (e) => {
      const h = e.target.closest(".jr-hop"); if (h) { const mi = +h.dataset.move; if (cur !== mi) { show(mi, false); setTimeout(() => show(mi + 1, true), 50); } else show(mi + 1, true); return; }
      const b = e.target.closest(".jr-step"); if (b) show(+b.dataset.i, +b.dataset.i === cur + 1);
    });
    $("#jr-map").addEventListener("click", (e) => { const g = e.target.closest(".city"); if (g) show(+g.dataset.i, +g.dataset.i === cur + 1); });

    // chapter panel with a moving photo reel
    function renderChapter(i) {
      const c = C[i], roles = S.timeline.filter((t) => t.city === c.id);
      clearInterval(timer);
      $("#jr-chapter").innerHTML = `<div class="ch-head"><div><span class="kicker-s">Chapter ${i + 1} of ${C.length} · ${esc(c.years)}</span><h2 class="ch-title">${esc(c.title)}</h2><p class="ch-city">${esc(c.city)}</p></div>
          <div class="ch-logos">${c.logos.map(([f, a]) => `<span class="ch-logo" title="${esc(a)}">${logo(f, a)}</span>`).join("")}</div></div>
        <div class="ch-grid">
          <div class="reel" id="reel">
            <div class="reel-stage">${c.photos.map((p, k) => `<figure class="reel-slide ${k === 0 ? "on" : ""}"><img src="${esc(p.src)}" alt="${esc(p.caption)}" loading="${k < 2 ? "eager" : "lazy"}"><figcaption>${esc(p.caption)}</figcaption></figure>`).join("")}
              <button class="reel-nav prev" aria-label="Previous photo">${ICON.left}</button><button class="reel-nav next" aria-label="Next photo">${ICON.right}</button></div>
            <div class="reel-strip">${c.photos.map((p, k) => `<button class="reel-th ${k === 0 ? "on" : ""}" data-k="${k}" aria-label="Photo ${k + 1}"><img src="${esc(p.src)}" alt="" loading="lazy"></button>`).join("")}</div>
          </div>
          <div class="ch-body"><p class="ch-text">${esc(c.text)}</p>
            <ol class="ch-roles">${roles.map((t) => `<li class="k-${t.kind}"><span class="when">${esc(t.when)}</span><div><h3>${esc(t.title)}</h3><p class="org">${esc(t.org)}</p>${t.text ? `<p>${esc(t.text)}</p>` : ""}</div></li>`).join("")}</ol>
            ${i < C.length - 1 ? `<button class="btn" id="next-move">Next move: ${esc(MV[i].label)} ✈</button>` : `<a class="btn ghost" href="publications.html">See the work →</a>`}
          </div></div>`;
      const slides = [...document.querySelectorAll(".reel-slide")], ths = [...document.querySelectorAll(".reel-th")];
      let k = 0;
      const set = (n) => { k = (n + slides.length) % slides.length; slides.forEach((s, j) => s.classList.toggle("on", j === k)); ths.forEach((t, j) => t.classList.toggle("on", j === k)); const strip = ths[k].parentNode, t = ths[k];
        // move the thumbnail strip sideways only; never scroll the page
        if (t.offsetLeft < strip.scrollLeft || t.offsetLeft + t.offsetWidth > strip.scrollLeft + strip.clientWidth) strip.scrollTo({ left: t.offsetLeft - strip.clientWidth / 2 + t.offsetWidth / 2, behavior: "smooth" }); };
      const start = () => { clearInterval(timer); if (!reduce) timer = setInterval(() => set(k + 1), 3800); };
      $(".reel-strip").addEventListener("click", (e) => { const b = e.target.closest(".reel-th"); if (b) { set(+b.dataset.k); start(); } });
      $(".reel .prev").addEventListener("click", () => { set(k - 1); start(); }); $(".reel .next").addEventListener("click", () => { set(k + 1); start(); });
      $(".reel-stage").addEventListener("click", (e) => { if (e.target.closest("button")) return; lightbox({ title: c.title, id: c.id }, c.photos, k); });
      $("#reel").addEventListener("mouseenter", () => clearInterval(timer)); $("#reel").addEventListener("mouseleave", start);
      start();
      $("#next-move")?.addEventListener("click", () => { $("#jr-map").scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" }); setTimeout(() => show(i + 1, true), reduce ? 0 : 450); });
    }
    const want = C.findIndex((c) => c.id === location.hash.slice(1));
    show(want > 0 ? want : 0, false);
    if (want >= 0) setTimeout(() => $("#jr-map")?.scrollIntoView({ block: "center" }), 300);
    // first visit: play both moves once when the map comes into view
    if (want < 0 && !reduce && "IntersectionObserver" in window) {
      const io = new IntersectionObserver((en) => { if (!en[0].isIntersecting) return; io.disconnect();
        setTimeout(() => show(1, true), 700); setTimeout(() => show(2, true), 700 + 2600 + 2200); }, { threshold: 0.6 });
      io.observe($("#jr-map"));
    }
    // ---------- talks: a map of every venue, linked to the list below ----------
    const VM = window.VENUES_MAP, venues = (S.places || []).filter((p) => p.type === "venue");
    const placeOf = (t) => venues.find((p) => p.match.some((m) => t.venue.includes(m)));
    const kinds = ["All", "Invited", "Oral", "Poster"]; let tk = "All", city = null;
    if (VM && $("#talks")) {
      const V = venues.map((p) => { const items = S.talks.filter((t) => placeOf(t) === p); return { ...p, items, award: items.some((t) => t.award), pt: VM.pts[p.id] }; }).filter((p) => p.pt && p.items.length);
      const starPts = (r) => Array.from({ length: 10 }, (_, k) => { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.45 : r; return `${(rr * Math.cos(a)).toFixed(1)},${(rr * Math.sin(a)).toFixed(1)}`; }).join(" ");
      const LB = { delft: [-14, -8, "end"], egmond: [12, -6], ghent: [-13, 3, "end"], lille: [-12, 16, "end"], leuven: [12, 17], twente: [12, -3], eindhoven: [14, 8], london: [-14, 5, "end"], lyon: [-16, 6, "end"], lausanne: [14, 5], venice: [14, 5], vienna: [14, 5], lisbon: [16, 5], sandiego: [12, 14], lasvegas: [12, -6] };
      const online = S.talks.filter((t) => /online/i.test(t.venue)), awards = S.talks.filter((t) => t.award).length;
      const I = VM.inset;
      ($("#vmap-holder") || $("#talks")).insertAdjacentHTML($("#vmap-holder") ? "afterbegin" : "beforebegin", `<div class="vmap" id="vmap">
        <svg viewBox="0 0 ${VM.W} ${VM.H}" role="img" aria-label="Map of the cities where I presented, awards marked with a star">
          <defs><radialGradient id="vsea" cx="50%" cy="45%" r="75%"><stop offset="0" stop-color="var(--map-sea-1)"/><stop offset="1" stop-color="var(--map-sea-2)"/></radialGradient><filter id="vglow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="5"/></filter><marker id="vhead" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M1,1 L9,5 L1,9" class="vm-head"/></marker><marker id="vhead-g" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M1,1 L9,5 L1,9" class="vm-head gold"/></marker></defs>
          <rect width="${VM.W}" height="${VM.H}" fill="url(#vsea)"/><path d="${VM.grat}" class="grat"/><path d="${VM.land}" class="land"/>
          <rect class="vmap-inset" x="${I.x}" y="${I.y}" width="${I.w}" height="${I.h}" rx="10"/><path d="${I.land}" class="land"/><text class="vmap-inset-k" x="${I.x + 12}" y="${I.y + I.h - 10}">${esc(I.label.toUpperCase())}</text>
          <g class="vm-routes">${(() => { const h = VM.pts.delft; return V.filter((p) => p.id !== "delft" && Math.hypot(p.pt[0] - h[0], p.pt[1] - h[1]) > 45).map((p) => {
            const [x, y] = p.pt, dx = x - h[0], dy = y - h[1], d = Math.hypot(dx, dy), ux = dx / d, uy = dy / d, end = [x - ux * 14, y - uy * 14], st = [h[0] + ux * 10, h[1] + uy * 10];
            const mx = (st[0] + end[0]) / 2 - dy * .14, my = (st[1] + end[1]) / 2 + dx * .14;
            return `<path class="vm-route${p.award ? " gold" : ""}" data-id="${p.id}" d="M${st[0].toFixed(1)},${st[1].toFixed(1)}Q${mx.toFixed(1)},${my.toFixed(1)} ${end[0].toFixed(1)},${end[1].toFixed(1)}" marker-end="url(#${p.award ? "vhead-g" : "vhead"})"/>`; }).join(""); })()}</g>
          ${V.map((p) => { const [x, y] = p.pt, lb = LB[p.id] || [12, 5], n = p.items.length;
            return `<g class="vp${p.award ? " award" : ""}" data-id="${p.id}" transform="translate(${x} ${y})" tabindex="0" role="button" aria-label="${esc(p.city)}: ${n} talk${n > 1 ? "s" : ""}${p.award ? ", award" : ""}">
              ${p.award ? `<circle class="glow" r="18"/><polygon class="star" points="${starPts(12)}"/>` : `<circle class="dot" r="${6 + (n - 1) * 2}"/>`}
              <text x="${lb[0]}" y="${lb[1]}" text-anchor="${lb[2] || "start"}">${esc(p.city)}${n > 1 ? ` <tspan class="n">×${n}</tspan>` : ""}</text></g>`; }).join("")}
        </svg>
        <div class="vmap-stats"><b>${V.length}</b> cities <span>·</span> <b>${S.talks.length}</b> talks <span>·</span> <b class="gold">★ ${awards}</b> awards${online.length ? ` <span>·</span> ${online.length} online` : ""}</div>
        <div class="vmap-tip" id="vmap-tip" hidden></div>
      </div>`);
      const vm = $("#vmap"), tip = $("#vmap-tip");
      const showTip = (g) => { const p = V.find((q) => q.id === g.dataset.id);
        tip.innerHTML = `<span class="k">${esc(p.city)}</span><ul>${p.items.map((t) => `<li><span class="y">${t.year}</span><span><b>${esc(t.title)}</b>${esc(t.kind)} · ${esc(t.venue)}${t.award ? `<em>★ ${esc(t.award)}</em>` : ""}</span></li>`).join("")}</ul>`;
        tip.hidden = false; const r = g.getBoundingClientRect(), mr = vm.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight;
        let x = r.left - mr.left + r.width / 2 - tw / 2, y = r.top - mr.top - th - 10; if (y < 8) y = r.bottom - mr.top + 10;
        tip.style.left = Math.max(8, Math.min(x, mr.width - tw - 8)) + "px"; tip.style.top = Math.max(8, Math.min(y, mr.height - th - 8)) + "px"; };
      const hotRoute = (id) => vm.querySelectorAll(".vm-route").forEach((r) => r.classList.toggle("hot", r.dataset.id === id));
      vm.addEventListener("mouseover", (e) => { const g = e.target.closest(".vp"); if (g) { showTip(g); hotRoute(g.dataset.id); } });
      vm.addEventListener("mouseleave", () => hotRoute(city));
      vm.addEventListener("mouseout", (e) => { const g = e.target.closest(".vp"); if (g && !g.contains(e.relatedTarget)) tip.hidden = true; });
      vm.addEventListener("click", (e) => { const g = e.target.closest(".vp"); if (!g) return; city = city === g.dataset.id ? null : g.dataset.id; renderTalks(); showTip(g); });
      vm.addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.closest(".vp")) e.target.closest(".vp").click(); });
      // default layout: one frame, two views (tabs)
      document.querySelectorAll(".jr-tab").forEach((t) => t.addEventListener("click", () => {
        document.querySelectorAll(".jr-tab").forEach((x) => x.setAttribute("aria-selected", x === t));
        document.querySelectorAll(".jr-view").forEach((v) => { v.hidden = v.dataset.v !== t.dataset.v; });
        tip.hidden = true;
      }));
      // alternative layout (journey-split.html): two maps side by side, divided by a draggable boundary
      const split = $("#jr-split"), dv = $("#jr-div");
      if (split && dv) {
        const DEF = 50;
        const setX = (x, anim) => { x = Math.max(0, Math.min(100, x)); split.classList.toggle("anim", !!anim); split.style.setProperty("--x", x + "%"); dv.setAttribute("aria-valuenow", Math.round(x)); tip.hidden = true;
          split.classList.toggle("full-l", x > 96); split.classList.toggle("full-r", x < 4); split.classList.toggle("narrow-r", x > 56); };
        const fromEvent = (e) => { const r = split.getBoundingClientRect(); return ((e.clientX - r.left) / r.width) * 100; };
        let drag = false;
        dv.addEventListener("pointerdown", (e) => { drag = true; dv.setPointerCapture(e.pointerId); split.classList.add("dragging"); e.preventDefault(); });
        dv.addEventListener("pointermove", (e) => { if (drag) setX(fromEvent(e)); });
        const end = () => { drag = false; split.classList.remove("dragging"); };
        dv.addEventListener("pointerup", end); dv.addEventListener("pointercancel", end);
        dv.addEventListener("keydown", (e) => { const x = +dv.getAttribute("aria-valuenow"), st = e.shiftKey ? 20 : 5;
          if (e.key === "ArrowLeft") setX(x - st, true); else if (e.key === "ArrowRight") setX(x + st, true); else if (e.key === "Home") setX(0, true); else if (e.key === "End") setX(100, true); else return; e.preventDefault(); });
        dv.addEventListener("dblclick", () => setX(DEF, true));
        split.querySelectorAll(".jr-tag").forEach((t) => t.addEventListener("click", () => { const now = +dv.getAttribute("aria-valuenow"), to = t.dataset.side === "l" ? 100 : 0; setX(Math.abs(now - to) < 4 ? DEF : to, true); }));
      }
      // hovering a talk in the list lights its city
      $("#talks").addEventListener("mouseover", (e) => { const li = e.target.closest("li[data-p]"); vm.querySelectorAll(".vp").forEach((g) => g.classList.toggle("hot", !!li && g.dataset.id === li.dataset.p)); });
      $("#talks").addEventListener("mouseleave", () => vm.querySelectorAll(".vp.hot").forEach((g) => g.classList.remove("hot")));
    }
    $("#talks").insertAdjacentHTML("beforebegin", `<div class="chips" id="talk-chips" style="margin-bottom:14px">${kinds.map((k) => `<button class="chip" data-k="${k}" aria-pressed="${k === "All"}">${k}<span class="count">${k === "All" ? S.talks.length : S.talks.filter((t) => t.kind === k).length}</span></button>`).join("")}<button class="chip city-chip" id="city-chip" hidden></button></div>`);
    const renderTalks = () => {
      const list = S.talks.filter((t) => (tk === "All" || t.kind === tk) && (!city || (placeOf(t) || {}).id === city));
      $("#talks").innerHTML = list.map((t) => { const p = placeOf(t); return `<li${p ? ` data-p="${p.id}"` : ""}><span class="y">${t.year}</span><div>${esc(t.title)}<div class="sub"><span class="kpill k-${t.kind.toLowerCase()}">${esc(t.kind)}</span> ${esc(t.venue)}${t.award ? ` · <b class="star">★ ${esc(t.award)}</b>` : ""}</div></div></li>`; }).join("") || `<li><span class="y">—</span><div class="muted">No talks match this filter.</div></li>`;
      const cc = $("#city-chip"), cp = venues.find((p) => p.id === city); cc.hidden = !cp; if (cp) cc.innerHTML = `${esc(cp.city)} <span aria-hidden="true">✕</span>`;
      document.querySelectorAll("#vmap .vp").forEach((g) => g.classList.toggle("sel", g.dataset.id === city));
      document.querySelectorAll("#vmap .vm-route").forEach((r) => r.classList.toggle("hot", r.dataset.id === city));
      document.getElementById("vmap")?.classList.toggle("has-sel", !!city);
    };
    $("#talk-chips").addEventListener("click", (e) => { const b = e.target.closest(".chip"); if (!b) return; if (b.id === "city-chip") { city = null; renderTalks(); return; } tk = b.dataset.k; $("#talk-chips").querySelectorAll(".chip:not(.city-chip)").forEach((c) => c.setAttribute("aria-pressed", c === b)); renderTalks(); });
    renderTalks();
    $("#service").insertAdjacentHTML("beforebegin", (S.leadership || []).map((l) => `<div class="lead-card"><span class="lead-k">Community leadership</span><h3>${esc(l.role)}</h3><p class="lead-b">${esc(l.body)}</p><p>${esc(l.text)}</p></div>`).join(""));
    { const SV = S.service.slice(1), grp = { "Editorial & review": SV.filter((x) => /Editor|Reviewer/i.test(x)), "Examination": SV.filter((x) => /exam/i.test(x)), "Organising & chairing": SV.filter((x) => /Organising|Session chair|discussant|Volunteer/i.test(x)), "Representation": SV.filter((x) => /Board member|representative/i.test(x)) };
      const ul = $("#service"); ul.outerHTML = `<div class="sv-grid" id="service">${Object.entries(grp).filter(([, v]) => v.length).map(([k, v]) => `<div class="sv"><h3>${esc(k)}</h3><ul>${v.flatMap((x) => x.split(/; (?=[a-z])/)).map((x) => `<li>${esc(x.charAt(0).toUpperCase() + x.slice(1))}</li>`).join("")}</ul></div>`).join("")}</div>`; }
  }

  /* ================= PUBLICATIONS ================= */
  function publications() {
    // Categories and order exactly as in the CV
    const CATS = [
      ["journal", "Published Journal Articles", "Journal articles"],
      ["review", "Journal Manuscripts Under Review", "Under review"],
      ["prep", "Journal Manuscripts in Preparation", "In preparation"],
      ["conference", "Full Conference Papers (Published or Accepted)", "Conference papers"],
      ["abstract", "Conference Abstracts and Extended Abstracts", "Abstracts"],
      ["thesis", "Doctoral Dissertation", "Dissertation"],
      ["patent", "Patents", "Patents"]
    ];
    const SHORT = Object.fromEntries(CATS.map(([k, , s]) => [k, s]));
    const num = (p) => +(String(p.cv || "").replace(/\D/g, "") || 99);
    const state = { type: "all", q: "" };
    const ALL = S.publications.filter((p) => p.cat);
    const count = (t) => t === "all" ? ALL.length : ALL.filter((p) => p.cat === t).length;
    const chips = $("#pub-chips");
    chips.innerHTML = [["all", "", "All"], ...CATS].filter(([k]) => count(k)).map(([k, , l]) => `<button class="chip" data-t="${k}" aria-pressed="${k === "all"}">${esc(l)}<span class="count">${count(k)}</span></button>`).join("");
    chips.addEventListener("click", (e) => { const b = e.target.closest(".chip"); if (!b) return; state.type = b.dataset.t; chips.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", c === b)); render(); });
    $("#pub-q").addEventListener("input", (e) => { state.q = e.target.value.toLowerCase(); render(); });
    const cite = (p) => `${p.authors}, "${p.title}," ${p.venue}, ${p.year}.${p.doi ? " doi:" + p.doi : ""}`;
    const media = (p) => p.img ? `<img src="${esc(p.img)}" alt="Figure from ${esc(p.title)}" loading="lazy">`
      : `<span class="pub-ph">${esc(SHORT[p.cat] || "")}<b>${p.year}</b></span>`;
    const card = (p) => `
        <article class="pub2" id="${p.id}">
          <div class="pub-media">${media(p)}</div>
          <div class="pub-txt">
            <div class="pub-tags"><span class="tag pub-cv">${esc(p.cv)}</span>${p.status && p.cat !== "review" && p.cat !== "prep" ? `<span class="tag tide">${esc(p.status)}</span>` : ""}${p.cat === "review" ? "" : (p.also || []).filter((a) => a.award).map((a) => `<span class="tag brass">★ ${esc(a.award)}</span>`).join("")}</div>
            <h4 class="title" title="${esc(p.title)}">${esc(p.title)}</h4>
            ${p.hl ? `<p class="hl" title="${esc(p.hl)}">${esc(p.hl)}</p>` : ""}
            <p class="authors" title="${esc(p.authors)}">${meName(p.authors)}</p>
            <p class="venue" title="${esc(p.venue)}">${esc(p.venue)}${p.cat === "prep" || p.cat === "review" || /\b(19|20)\d\d\b/.test(p.venue) ? "" : `, ${p.year}`}</p>
            <div class="actions">${p.doi ? `<a href="https://doi.org/${esc(p.doi)}" target="_blank" rel="noopener">DOI ↗</a>` : ""}${p.url ? `<a href="${esc(p.url)}" target="_blank" rel="noopener">View ↗</a>` : ""}${p.video ? `<button type="button" class="act-video" data-play="${esc(p.video)}" data-title="${esc(p.title)}">▶ Video</button>` : ""}${p.cat === "prep" ? "" : `<button type="button" data-cite="${p.id}">Copy citation</button>`}${(p.also || []).length ? `<details class="act-also"><summary>Presented at (${p.also.length})</summary><ul>${p.also.map((a) => `<li>${esc(a.t)}${a.award ? ` · <b>${esc(a.award)}</b>` : ""}</li>`).join("")}</ul></details>` : ""}</div>
          </div></article>`;
    const vthumb = (id) => YT_POSTER[id] ? `${YT_POSTER[id]}-1600.webp` : `https://i.ytimg.com/vi/${esc(id)}/maxresdefault.jpg`;
    const thesisCard = (p) => `
        <article class="pub2 thesis-card" id="${p.id}">
          <div class="th-left"><a class="th-spread" href="https://doi.org/${esc(p.doi)}" target="_blank" rel="noopener" aria-label="Open the dissertation"><span class="th-back"><img src="${esc(p.banner)}" alt="" loading="lazy"></span><span class="th-front"><img src="${esc(p.cover)}" alt="Cover of the dissertation ${esc(p.title)}" loading="lazy"></span></a>
            ${(p.videos || []).length ? `<div class="th-vids"><span class="th-vk">Watch</span>${p.videos.map((v) => `<button type="button" class="th-vid" data-play="${esc(v.id)}" data-title="${esc(v.t)}"><span class="th-vimg"><img src="${vthumb(v.id)}" alt="" loading="lazy"><span class="th-play" aria-hidden="true">▶</span></span><span class="th-vt"><b>${esc(v.t)}</b><small>${esc(v.len)}</small></span></button>`).join("")}</div>` : ""}</div>
          <div class="pub-txt th-txt">
            <div class="pub-tags"><span class="tag pub-cv">${esc(p.cv)}</span><span class="tag tide">PhD dissertation · ${p.year}</span></div>
            <h4 class="th-title"><span class="th-t1">${esc(p.title.split(":")[0])}</span><span class="th-t2">${esc((p.title.split(":")[1] || "").trim())}</span></h4>
            ${p.hl ? `<p class="th-sum">${esc(p.hl)}</p>` : ""}
            ${(p.contrib || []).length ? `<ul class="th-con">${p.contrib.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>` : ""}
            <p class="th-by"><b>${esc(p.authors.replace("M. A.", "Mostafa A."))}</b><span>PhD dissertation, TU Delft, ${p.year}</span></p>
            ${(p.promotors || p.committee) ? `<div class="th-people">${(p.promotors || []).length ? `<p><span class="th-pk">Promotors</span>${esc(p.promotors.map((x) => x.n).join(", ").replace(/, ([^,]*)$/, " and $1"))}<i>, ${esc([...new Set(p.promotors.map((x) => x.a))].join(", "))}</i></p>` : ""}${(p.committee || []).length ? `<p><span class="th-pk">Doctoral committee</span>${p.committee.map((x) => `<span class="th-pm">${esc(x.n)}<i>, ${esc(x.a)}</i></span>`).join("")}</p>` : ""}</div>` : ""}
            <div class="actions"><a href="https://doi.org/${esc(p.doi)}" target="_blank" rel="noopener">Read the dissertation ↗</a><button type="button" data-cite="${p.id}">Copy citation</button></div>

          </div></article>`;
    function render() {
      const list = ALL.filter((p) => (state.type === "all" || p.cat === state.type) && (!state.q || (p.title + p.authors + p.venue + p.year + (p.hl || "") + p.cv).toLowerCase().includes(state.q)));
      $("#pubs").innerHTML = list.length ? CATS.filter(([k]) => list.some((p) => p.cat === k)).map(([k, name]) => `<section class="pub-cat" data-nav="${esc(SHORT[k])}" id="cat-${k}"><h3 class="pub-cat-h">${esc(name)}<span>${list.filter((p) => p.cat === k).length}</span></h3><div class="pub-list">${list.filter((p) => p.cat === k).sort((a, b) => num(a) - num(b)).map((p) => p.cat === "thesis" ? thesisCard(p) : card(p)).join("")}</div></section>`).join("") : `<p class="pub-empty">No publications match “${esc(state.q)}”.</p>`;
    }
    $("#pubs").addEventListener("click", (e) => {
      const b = e.target.closest("[data-cite]"); if (b) copy(cite(pubById[b.dataset.cite]), "Citation copied");
      const pv = e.target.closest("[data-play]"); if (pv) { const m = document.createElement("div"); m.className = "modal vid-modal"; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); m.setAttribute("aria-label", pv.dataset.title);
        m.innerHTML = `<div class="modal-card vm-card"><button class="modal-x" aria-label="Close">${ICON.close}</button><div class="vm-frame"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(pv.dataset.play)}?autoplay=1&rel=0&playsinline=1" title="${esc(pv.dataset.title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div></div>`;
        const close = () => { m.remove(); document.body.style.overflow = ""; removeEventListener("keydown", key); }; const key = (ev) => { if (ev.key === "Escape") close(); };
        m.addEventListener("click", (ev) => { if (ev.target === m || ev.target.closest(".modal-x")) close(); }); addEventListener("keydown", key); document.body.appendChild(m); document.body.style.overflow = "hidden"; return; }
      const v = e.target.closest("[data-vid]"); if (v) { const box = v.closest(".pub-media"); box.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.dataset.vid)}?autoplay=1&rel=0" title="Video" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`; box.classList.add("playing"); }
    });
    const legacy = { journal: "journal", conference: "conference", abstract: "abstract", patent: "patent", thesis: "thesis", review: "review", prep: "prep" };
    const h = location.hash.slice(1);
    if (legacy[h] && count(h)) { state.type = h; chips.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", c.dataset.t === h)); }
    render();
    if (pubById[h]) { const el = document.getElementById(h); el?.scrollIntoView({ block: "center" }); el?.classList.add("flash"); }
  }


  /* ================= PERSPECTIVES ================= */
  function perspectives() {
    const items = S.posts.filter((p) => p.cat === "perspective" || (p.type === "essay" && !p.cat)).sort((a, b) => (!!a.placeholder - !!b.placeholder) || b.date.localeCompare(a.date));
    const TOPICS = { all: "All", academia: "Academia & research culture", supervision: "Supervision", robotics: "Robotics & AI", communication: "Science communication" };
    const topicOf = (p) => /supervis|student|good student/i.test(p.title + p.summary) ? "supervision" : /soft robot|LLM|robot/i.test(p.title + p.summary) ? "robotics" : /figure|picture|art of science|thrilled/i.test(p.title + p.summary) ? "communication" : "academia";
    let topic = "all";
    const chips = $("#persp-chips");
    chips.innerHTML = Object.entries(TOPICS).map(([k, l]) => `<button class="chip" data-k="${k}" aria-pressed="${k === "all"}">${l}<span class="count">${k === "all" ? items.length : items.filter((p) => topicOf(p) === k).length}</span></button>`).join("");
    const render = () => {
      const list = items.filter((p) => topic === "all" || topicOf(p) === topic);
      $("#persp").innerHTML = list.map((p, i) => {
        const href = p.type === "essay" ? (p.placeholder ? `post.html?p=${encodeURIComponent(p.slug)}` : `post-${p.slug}.html`) : p.url;
        return `<a class="persp ${i === 0 && topic === "all" ? "lead" : ""}" href="${esc(href)}" ${p.urn ? `data-li="${p.urn}"` : ""}>
          <span class="persp-img${p.imgFit === "contain" ? " fit-contain" : ""}">${p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy">` : coverSVG(p.title, { alt: "" })}</span>
          <span class="persp-txt"><span class="persp-m">${fmtDate(p.date)} · ${p.type === "essay" ? "Essay" : TOPICS[topicOf(p)]} ${sample(p)}</span><span class="persp-t">${esc(p.title)}</span><span class="persp-d">${esc(p.summary)}</span><span class="persp-go">${p.urn ? "Read the post" : "Read the essay"} →</span></span></a>`;
      }).join("");
    };
    chips.addEventListener("click", (e) => { const b = e.target.closest(".chip"); if (!b) return; topic = b.dataset.k; chips.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", c === b)); render(); });
    render();
  }

  /* ================= NEWS ================= */
  function news() {
    const items = S.posts.filter((p) => p.cat === "news" || p.type === "press").map((p) => ({ ...p, kind: p.type === "press" ? "press" : p.kind || "community" })).sort((a, b) => b.date.localeCompare(a.date));
    const kinds = ["all", ...Object.keys(NEWS_KIND).filter((k) => items.some((p) => p.kind === k))];
    let k = "all";
    const chips = $("#news-chips");
    chips.innerHTML = kinds.map((x) => `<button class="chip" data-k="${x}" aria-pressed="${x === "all"}">${x === "all" ? "All" : NEWS_KIND[x]}<span class="count">${x === "all" ? items.length : items.filter((p) => p.kind === x).length}</span></button>`).join("");
    const render = () => {
      const list = items.filter((p) => k === "all" || p.kind === k);
      const years = [...new Set(list.map((p) => p.date.slice(0, 4)))];
      $("#news").innerHTML = years.map((y) => `<div class="news-year" data-nav="${y}"><h3>${y}</h3><div class="news-list">${list.filter((p) => p.date.startsWith(y)).map((p) => `
        <a class="news-item k-${p.kind}" href="${esc(p.url || "#")}" ${p.urn ? `data-li="${p.urn}"` : p.type === "essay" ? "" : 'target="_blank" rel="noopener"'}>
          <span class="news-img">${p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy">` : `<span class="news-ico">${ICONS[p.kind === "award" ? "award" : p.kind === "paper" ? "paper" : "news"]}</span>`}</span>
          <span class="news-txt"><span class="news-m"><span class="kpill">${NEWS_KIND[p.kind]}</span>${fmtDate(p.date)}</span><span class="news-t">${esc(p.title)}</span><span class="news-d">${esc(p.summary)}</span></span></a>`).join("")}</div></div>`).join("");
    };
    chips.addEventListener("click", (e) => { const b = e.target.closest(".chip"); if (!b) return; k = b.dataset.k; chips.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", c === b)); render(); });
    render();
  }

  /* ================= AWARDS ================= */
  function awards() {
    const list = S.awards.map((a) => ({ ...a, slug: a.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" + a.year }));
    const main = list.filter((a) => a.photos), early = list.filter((a) => !a.photos);
    const LAUREL = '<svg viewBox="0 0 64 64" aria-hidden="true"><path class="lr" d="M22 52C12 46 8 36 10 24M42 52c10-6 14-16 12-28"/><path class="lf" d="M12 30c-4-1-6-4-6-7 4 0 6 3 6 7zM11 38c-4 0-6-3-7-6 4 0 7 2 7 6zM14 45c-4 1-7-1-8-4 4-1 7 1 8 4zM19 50c-3 2-7 1-8-2 3-1 6 0 8 2zM52 30c4-1 6-4 6-7-4 0-6 3-6 7zM53 38c4 0 6-3 7-6-4 0-7 2-7 6zM50 45c4 1 7-1 8-4-4-1-7 1-8 4zM45 50c3 2 7 1 8-2-3-1-6 0-8 2z"/><circle class="md" cx="32" cy="30" r="12"/><path class="mr" d="M27 41l-3 13 8-4 8 4-3-13"/><path class="ms" d="M32 23l2 4.2 4.6.6-3.3 3.2.8 4.6L32 33.4l-4.1 2.2.8-4.6-3.3-3.2 4.6-.6z"/></svg>';
    const short = (a) => a.org.split(",")[0].replace(/^\d+(st|nd|rd|th)\s/, "");
    $("#aw-strip").innerHTML = main.map((a) => `<a class="aw-badge" href="#${a.slug}"><span class="aw-lau">${LAUREL}</span><b>${esc(a.title.replace(" and Oral Presentation", " & Oral"))}</b><small>${esc(short(a))} · ${a.year}</small></a>`).join("");
    $("#aw-list").innerHTML = main.map((a, k) => `<article class="awr${k % 2 ? " flip" : ""}" id="${a.slug}">
      <div class="awr-media"><div class="awr-main"><span class="awr-bg" style="background-image:url('${esc(a.photos[0])}')"></span><img src="${esc(a.photos[0])}" alt="${esc(a.title)}, ${esc(a.org)}" loading="lazy"></div>
        ${a.photos.length > 1 ? `<div class="awr-thumbs">${a.photos.map((p, j) => `<button type="button" data-src="${esc(p)}" aria-pressed="${j === 0}" aria-label="Photo ${j + 1}"><img src="${esc(p)}" alt="" loading="lazy"></button>`).join("")}</div>` : ""}</div>
      <div class="awr-txt"><div class="awr-head"><span class="awr-lau">${LAUREL}</span><div><span class="awr-y">${a.year}</span><h2>${esc(a.title)}</h2></div></div><p class="awr-org">${esc(a.org)}</p>
        ${a.work ? `<p class="awr-work"><span>For</span>${esc(a.work)}</p>` : ""}<p class="awr-story">${esc(a.story || "")}</p>
        <p class="awr-links">${a.pub ? `<a href="publications.html#${a.pub}">The paper →</a>` : ""}${a.award_url ? `<a href="${esc(a.award_url)}" target="_blank" rel="noopener">TU Delft prize page ↗</a>` : ""}${a.url ? `<a href="${esc(a.url)}" target="_blank" rel="noopener">${/linkedin/.test(a.url) ? "The post ↗" : "Announcement ↗"}</a>` : ""}</p></div></article>`).join("");
    $("#aw-early").innerHTML = early.map((a) => `<div class="awe" id="${a.slug}"><span class="aw-lau">${LAUREL}</span><div><span class="awr-y">${a.year}</span><h3>${esc(a.title)}</h3><p>${esc(a.org)}</p></div></div>`).join("");
    $("#aw-list").addEventListener("click", (e) => { const b = e.target.closest(".awr-thumbs button"); if (!b) return; const r = b.closest(".awr"); r.querySelector(".awr-main img").src = b.dataset.src; r.querySelector(".awr-bg").style.backgroundImage = `url('${b.dataset.src}')`; r.querySelectorAll(".awr-thumbs button").forEach((x) => x.setAttribute("aria-pressed", x === b)); });
    const h = decodeURIComponent(location.hash.slice(1)); const hit = list.find((a) => a.slug === h || a.slug.startsWith(h + "-")); if (hit) setTimeout(() => document.getElementById(hit.slug)?.scrollIntoView({ block: "center" }), 300);
  }

  /* ================= STUDIO ================= */
  function studio() {
    const groups = [
      { id: "talks", label: "Science talks", sub: "Defense, papers and explainers", icon: "video", n: S.series.filter((s) => s.group === "talks").reduce((a, s) => a + s.videos.length, 0), unit: "videos" },
      { id: "courses", label: "Courses", sub: "Lectures and sessions", icon: "paper", n: S.series.filter((s) => s.group === "courses").reduce((a, s) => a + s.videos.length, 0), unit: "videos" },
      { id: "gallery", label: "Gallery", sub: "Academic trips and science heroes", icon: "award", n: S.albums.reduce((a, x) => a + x.photos.length, 0), unit: "photos" }
    ];
    const covers = { talks: "https://i.ytimg.com/vi/VXnhmwvI3oM/maxresdefault.jpg", courses: "https://i.ytimg.com/vi/yYFy0NK4XKE/maxresdefault.jpg", gallery: (S.albums[0]?.photos[0] || {}).src };
    $("#switch-cards").innerHTML = groups.map((g) => `<a class="sw-card" href="#${g.id}" data-g="${g.id}"><span class="sw-img">${covers[g.id] ? `<img src="${esc(covers[g.id])}" alt="" loading="lazy">` : ""}</span><span class="sw-txt"><span class="sw-n">${g.n} ${g.unit}</span><span class="sw-l">${g.label}</span><span class="sw-s">${g.sub}</span></span></a>`).join("");
    const seriesHTML = (grp) => S.series.filter((s) => s.group === grp).map((s) => `<div class="series"><div><h3>${esc(s.name)}</h3><p>${esc(s.text)}</p></div><div class="grid c2" style="grid-template-columns:repeat(auto-fill,minmax(min(100%,240px),1fr))">${s.videos.map(videoCard).join("")}</div></div>`).join("");
    $("#talks-series").innerHTML = seriesHTML("talks"); $("#courses-series").innerHTML = seriesHTML("courses");
    bindYT($("#talks-series")); bindYT($("#courses-series"));
    const yt = S.person.links.youtube; if (yt) { const a = $("#yt-channel"); a.href = yt; a.hidden = false; }

    // gallery: two tabs, academic trips and science heroes
    let tab = "trips", year = "all";
    const chips = $("#gal-chips"), grid = $("#albums"), view = $("#album-view");
    const years = [...new Set(S.albums.map((a) => a.year).filter(Boolean))].sort((a, b) => b - a);
    const heroes = S.heroes || [];
    chips.innerHTML = `<div class="gal-tabs" role="tablist"><button class="gal-tab" data-tab="trips" aria-selected="true">Academic trips <span class="count">${S.albums.length}</span></button><button class="gal-tab" data-tab="heroes" aria-selected="false">Science heroes <span class="count">${heroes.length}</span></button></div>
      <div class="chips gal-years">${[["all", "All years"], ...years.map((y) => [String(y), String(y)])].map(([k, l], i) => `<button class="chip" data-y="${k}" aria-pressed="${i === 0}">${l}</button>`).join("")}</div>`;
    const renderGrid = () => {
      chips.querySelector(".gal-years").hidden = tab !== "trips";
      if (tab === "heroes") {
        grid.className = "heroes-grid";
        grid.innerHTML = heroes.length ? heroes.map((h, i) => `<button class="hero-card" data-h="${i}"><span class="hero-img"><img src="${esc(h.src)}" alt="${esc(h.name || "With a science hero")}" loading="lazy"></span>${h.name || h.note ? `<span class="hero-txt">${h.name ? `<span class="hero-name">${esc(h.name)}</span>` : ""}${h.note ? `<span class="hero-note">${esc(h.note)}</span>` : ""}</span>` : ""}</button>`).join("")
          : `<div class="heroes-empty"><span class="he-frames"><span></span><span></span><span></span></span><h3>Photos with science heroes</h3><p>This space is reserved for photos with the scientists who shaped how I think. Add each photo to <span class="mono">assets/photos/heroes/</span> and list it under <span class="mono">heroes</span> in <span class="mono">assets/js/data.js</span> with the scientist's name and where you met.</p></div>`;
        return;
      }
      grid.className = "grid c3 albums";
      grid.innerHTML = S.albums.filter((a) => year === "all" || String(a.year) === year).map((a) => {
        const first = a.cover ? { src: a.cover } : a.photos.find((p) => p.src);
        const stack = a.photos.slice(1, 3).map((p) => `<img class="stack" src="${esc(p.src)}" alt="" loading="lazy">`).join("");
        return `<a class="card album" href="#${a.id}"><div class="cover">${first ? `<img src="${esc(first.src)}" alt="" loading="lazy">` : coverSVG(a.id, { alt: "" })}${stack}<span class="count">${a.photos.length} photo${a.photos.length === 1 ? "" : "s"}</span></div><div class="body"><div class="meta"><span>${esc([a.place, a.year].filter(Boolean).join(" · "))}</span></div><h3>${esc(a.title)}</h3></div></a>`;
      }).join("");
    };
    const openAlbum = (id) => {
      const a = S.albums.find((x) => x.id === id);
      if (!a) { view.hidden = true; grid.hidden = false; chips.hidden = false; return false; }
      grid.hidden = true; chips.hidden = true; view.hidden = false;
      view.innerHTML = `<div class="head"><div><a class="link-arrow" href="#gallery" id="back">← All albums</a><h2>${esc(a.title)}</h2><p class="muted">${esc([a.place, a.year].filter(Boolean).join(" · "))}</p>${a.credit ? `<p class="muted album-credit">${esc(a.credit)}</p>` : ""}</div></div>
        ${a.chapters ? `${a.intro ? `<p class="dstory-intro">${esc(a.intro)}</p>` : ""}<div class="dstory photo-grid">${a.chapters.map((c, ci) => { const ph = (i, cls) => a.photos[i] ? `<button class="${cls}" data-i="${i}" aria-label="Open photo: ${esc(a.photos[i].caption || a.title)}">${photoArt(a.photos[i], a, i)}</button>` : ""; return `<section class="ds-ch${c.wide ? " wide" : ""}${ci === a.chapters.length - 1 ? " last" : ""}"><span class="ds-t">${esc(c.t)}</span><span class="ds-dot" aria-hidden="true"></span><h3>${esc(c.title)}</h3><p>${esc(c.text)}</p><div class="ds-grid">${ph(c.lead, "ds-lead")}${(c.side || []).length ? `<div class="ds-side">${c.side.map((i) => ph(i, "ds-s")).join("")}</div>` : ""}</div></section>`; }).join("")}</div><p class="dstory-all muted">${a.photos.length} photos · open any photo to browse them all in order</p>`
        : `<div class="photo-grid${a.timeline ? " timeline" : ""}">${a.photos.map((p, i) => `<button data-i="${i}" aria-label="Open photo ${i + 1}">${photoArt(p, a, i)}${p.caption ? `<figcaption>${esc(p.caption)}</figcaption>` : ""}</button>`).join("")}</div>`}`;
      view.querySelector(".photo-grid").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) lightbox(a, a.photos, +b.dataset.i); });
      $("#gallery").scrollIntoView();
      return true;
    };
    chips.addEventListener("click", (e) => {
      const t = e.target.closest(".gal-tab"); if (t) { tab = t.dataset.tab; chips.querySelectorAll(".gal-tab").forEach((x) => x.setAttribute("aria-selected", x === t)); renderGrid(); return; }
      const b = e.target.closest(".chip"); if (b) { year = b.dataset.y; chips.querySelectorAll(".chip").forEach((c) => c.setAttribute("aria-pressed", c === b)); renderGrid(); }
    });
    grid.addEventListener("click", (e) => { const h = e.target.closest(".hero-card"); if (h) lightbox({ title: "Science heroes", id: "heroes" }, heroes.map((x) => ({ src: x.src, caption: [x.name, x.note].filter(Boolean).join(" · ") })), +h.dataset.h); });
    const route = () => { const h = location.hash.slice(1); if (h === "heroes") { tab = "heroes"; chips.querySelectorAll(".gal-tab").forEach((x) => x.setAttribute("aria-selected", x.dataset.tab === "heroes")); } if (!openAlbum(h)) { renderGrid(); if (["talks", "courses", "gallery", "heroes"].includes(h)) document.getElementById(h === "heroes" ? "gallery" : h)?.scrollIntoView(); } };
    window.addEventListener("hashchange", route);
    renderGrid(); route();
  }

  /* Minimal markdown: headings, paragraphs, lists, quotes, code, images, links, emphasis. */
  function md(src) {
    const inline = (s) => s.split(/(`[^`]+`)/).map((part) => /^`[^`]+`$/.test(part) ? `<code>${esc(part.slice(1, -1))}</code>` : fmt(part)).join("");
    const fmt = (s) => esc(s)
      .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1" loading="lazy">')
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2">$1</a>')
      .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
      .replace(/(^|[^*])\*([^*]+)\*/g, "$1<em>$2</em>");
    const out = []; const lines = src.replace(/\r/g, "").split("\n"); let i = 0;
    while (i < lines.length) {
      const l = lines[i];
      if (/^```/.test(l)) { const buf = []; i++; while (i < lines.length && !/^```/.test(lines[i])) buf.push(esc(lines[i++])); i++; out.push(`<pre><code>${buf.join("\n")}</code></pre>`); continue; }
      const h = l.match(/^(#{1,3})\s+(.*)/); if (h) { const n = Math.min(h[1].length + 1, 3); out.push(`<h${n}>${inline(h[2])}</h${n}>`); i++; continue; }
      if (/^>\s?/.test(l)) { const buf = []; while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, "")); out.push(`<blockquote>${inline(buf.join(" "))}</blockquote>`); continue; }
      if (/^\s*[-*]\s+/.test(l)) { const buf = []; while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) buf.push(`<li>${inline(lines[i++].replace(/^\s*[-*]\s+/, ""))}</li>`); out.push(`<ul>${buf.join("")}</ul>`); continue; }
      if (/^\s*\d+\.\s+/.test(l)) { const buf = []; while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) buf.push(`<li>${inline(lines[i++].replace(/^\s*\d+\.\s+/, ""))}</li>`); out.push(`<ol>${buf.join("")}</ol>`); continue; }
      const vd = l.match(/^@video\(([^)|\s]+)(?:\|([^)\s]+))?\)\s*$/); if (vd) { out.push(`<figure class="post-video"><video controls playsinline preload="metadata" src="${esc(vd[1])}"${vd[2] ? ` poster="${esc(vd[2])}"` : ""}></video></figure>`); i++; continue; }
      if (!l.trim()) { i++; continue; }
      const buf = []; while (i < lines.length && lines[i].trim() && !/^(#{1,3}\s|>|```|\s*[-*]\s|\s*\d+\.\s|@video\()/.test(lines[i])) buf.push(lines[i++]);
      if (!buf.length) buf.push(lines[i++]);
      out.push(`<p>${inline(buf.join(" "))}</p>`);
    }
    return out.join("\n");
  }
  function pharaohPeek() {
    const slug = "4500-years-in-academia";
    if (!S.posts.some((p) => p.slug === slug)) return;
    let gone = false; try { gone = sessionStorage.getItem("pharaoh-gone") === "1"; } catch (e) {}
    if (gone) return;
    const el = document.createElement("div");
    el.className = "pharaoh";
    el.innerHTML = `<a class="ph-link" href="post-${slug}.html" aria-label="Read: After 4,500 years in academia, time for a change">
        <span class="ph-bubble" aria-hidden="true"><span class="ph-l1">Psst! 4,500 years in academia…</span><span class="ph-l2">I think it is time for a change.</span><span class="ph-go">Read my story →</span></span>
        <img class="ph-face" src="assets/photos/li/pharaoh-peek.png" alt="">
      </a><button class="ph-x" type="button" aria-label="Dismiss">×</button>`;
    document.body.appendChild(el);
    setTimeout(() => el.classList.add("up"), 3500);
    el.querySelector(".ph-x").addEventListener("click", () => { el.classList.remove("up"); el.classList.add("bye"); try { sessionStorage.setItem("pharaoh-gone", "1"); } catch (e) {} setTimeout(() => el.remove(), 700); });
  }
  async function post() {
    const slug = new URLSearchParams(location.search).get("p") || document.body.dataset.slug;
    const meta = S.posts.find((p) => p.slug === slug && p.type === "essay");
    const art = $("#article");
    if (!meta) { art.innerHTML = `<a class="back" href="perspectives.html">← All perspectives</a><h1>Essay not found</h1><p class="muted" style="margin-top:16px">Check the link, or browse all perspectives.</p>`; return; }
    document.title = `${meta.title} · ${S.person.name}`;
    const isNews = meta.cat === "news";
    const back = isNews ? `<a class="back" href="news.html">← All news</a>` : `<a class="back" href="perspectives.html">← All perspectives</a>`;
    const ht = document.querySelector(".hero-title"), he = document.querySelector(".hero .eyebrow");
    if (ht) ht.textContent = meta.title;
    if (he) he.textContent = isNews ? "News" : "Perspectives";
    art.innerHTML = `${back}<span class="eyebrow" style="display:flex;margin-top:28px">${isNews ? "News" : "Essay"}</span><div class="byline"><span>${esc(S.person.name)}</span><span>${fmtDate(meta.date)}</span>${sample(meta)}</div><div class="content" id="content"><p class="muted">Loading…</p></div>`;
    try {
      const r = await fetch(`posts/${encodeURIComponent(slug)}.md`, { cache: "no-cache" });
      if (!r.ok) throw new Error(r.status);
      const text = (await r.text()).replace(/^---[\s\S]*?---\s*/, "");
      $("#content").innerHTML = md(text);
      const words = text.split(/\s+/).length;
      $(".byline", art).insertAdjacentHTML("beforeend", `<span>${Math.max(1, Math.round(words / 220))} min read</span>`);
    } catch {
      $("#content").innerHTML = `<p class="muted">This essay could not be loaded. If you opened the file directly from your computer, run a local server instead (see README).</p>`;
    }
  }

  function lightbox(a, ps, i) {
      const lb = document.createElement("div");
      lb.className = "lightbox"; lb.setAttribute("role", "dialog"); lb.setAttribute("aria-modal", "true"); lb.setAttribute("aria-label", a.title);
      document.body.appendChild(lb); document.body.style.overflow = "hidden";
      const paint = () => {
        const p = ps[i];
        lb.innerHTML = `<div class="stage">${photoArt(p, a, i)}</div><div class="bar"><p class="cap"><span class="n">${i + 1} / ${ps.length}</span>${esc(p.caption || "")}</p><div class="ctrl"><button data-a="prev" aria-label="Previous">${ICON.left}</button><button data-a="next" aria-label="Next">${ICON.right}</button><button data-a="close" aria-label="Close">${ICON.close}</button></div></div>`;
      };
      const go = (d) => { i = (i + d + ps.length) % ps.length; paint(); };
      const close = () => { lb.remove(); document.body.style.overflow = ""; document.removeEventListener("keydown", key); };
      const key = (e) => { if (e.key === "ArrowRight") go(1); if (e.key === "ArrowLeft") go(-1); if (e.key === "Escape") close(); };
      lb.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) ({ prev: () => go(-1), next: () => go(1), close })[b.dataset.a](); else if (e.target === lb || e.target.classList.contains("stage")) close(); });
      let x0 = null;
      lb.addEventListener("touchstart", (e) => { x0 = e.touches[0].clientX; }, { passive: true });
      lb.addEventListener("touchend", (e) => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); x0 = null; });
      document.addEventListener("keydown", key);
      paint();
    }

  ({ home, research, teaching, mission, contact, journey, publications, perspectives, news, awards, post, studio }[page] || (() => {}))();
})();
