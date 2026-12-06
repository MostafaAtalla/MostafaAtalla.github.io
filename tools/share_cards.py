#!/usr/bin/env python3
"""Share thumbnails (og:image) for every page and every on-site post.

Run from the repo root:  python3 tools/share_cards.py
Needs node with playwright. It
  1. renders a 1200x627 card per section page into assets/img/share/,
  2. renders a card per on-site post (type "essay") and writes a static
     post-<slug>.html, so link previews show that post's own picture,
  3. points each page's og:image / twitter:image at its card.
index.html and research.html keep the general card (assets/img/og-lab.png).
"""
import html, json, os, re, subprocess, sys, tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = "https://mostafaatalla.github.io/"
OUT = "assets/img/share"
GENERAL = "assets/img/og-lab.png"

PAGES = {
    "lab.html": ("The Lab", "Play the research: interactive games built on the models of my papers.",
                 ["tools/lab-cards/violin.png", "tools/lab-cards/catheter.png", "tools/lab-cards/ski.png"]),
    "publications.html": ("Publications", "Journal papers, conference papers, abstracts and patents.",
                          ["assets/img/pubs/icra26.jpg", "assets/img/pubs/oscar.jpg", "assets/img/pubs/activelub.jpg"]),
    "perspectives.html": ("Perspectives", "Thoughts on research culture, supervision, AI and science communication.",
                          ["assets/photos/li/phd-ph-1.jpg", "assets/photos/li/top2-1.jpg", "assets/photos/li/silence-1.jpg"]),
    "news.html": ("News", "Papers, awards, talks, workshops, press and career moves.",
                  ["assets/photos/li/delft26-1.jpg", "assets/photos/li/cras25-1.jpg", "assets/photos/li/tue26-1.jpg"]),
    "awards.html": ("Awards", "Paper and presentation awards.",
                    ["assets/photos/li/cras25-1.jpg", "assets/photos/li/godet-1.jpg", "assets/photos/li/dsrs24-1.jpg"]),
    "studio.html": ("Studio", "Talks, courses, the PhD defense on film, and photos with science heroes.",
                    ["assets/photos/defense-day.jpg", "assets/photos/heroes/hero-36.jpg", "assets/photos/heroes/hero-4.jpg"]),
    "journey.html": ("Journey", "From Cairo to Worcester, Delft and Enschede, and the talks in between.",
                     ["assets/journey/advansys-team.jpg", "assets/journey/comet-lab-team.jpg", "assets/photos/li/delft26-1.jpg"]),
    "teaching.html": ("Mentoring & Teaching", "Supervision, courses and outreach, and how I teach.",
                      ["assets/photos/li/robocup24-1.jpg", "assets/photos/li/badges-1.jpg", "assets/photos/li/bioinsp24-1.jpg"]),
    "mission.html": ("Broader Impact", "Opening doors for early-career researchers, questioning assumptions, and education across borders with AI.",
                     ["assets/photos/li/softsafe-1.jpg", "assets/photos/li/alone-1.jpg", "assets/photos/li/hamlyn25-1.jpg"]),
    "contact.html": ("Contact", "Collaborations, talks, students and questions are welcome.",
                     ["assets/photos/portrait.jpg"]),
}
for f in ("journey-split.html",):
    PAGES[f] = PAGES["journey.html"]
GENERAL_PAGES = ["index.html", "research.html"]

CSS = """*{margin:0;box-sizing:border-box}
body{width:1200px;height:627px;overflow:hidden;background:radial-gradient(120% 140% at 85% 30%,#173257 0%,#0B1D33 55%,#081627 100%);font-family:Roboto,"Liberation Sans",sans-serif;color:#E9EEF5;position:relative}
.strings{position:absolute;left:0;right:0;bottom:64px;height:80px}
.k{position:absolute;left:64px;top:56px;font:500 16px "Roboto Mono","DejaVu Sans Mono",monospace;letter-spacing:.3em;color:#A9B4C4}
.txt{position:absolute;left:64px;top:104px;width:var(--tw);display:flex;flex-direction:column;gap:22px}
.e{font:500 19px "Roboto Mono","DejaVu Sans Mono",monospace;letter-spacing:.28em;color:#FFC94D;text-transform:uppercase}
.e:before{content:"";display:inline-block;width:34px;height:2px;background:#FFC94D;vertical-align:middle;margin-right:14px}
h1{margin-left:-2px;font:500 var(--fs)/1.08 Lora,"Roboto Serif",serif;letter-spacing:-.01em}
p{font:400 23px/1.4 Roboto,sans-serif;color:#C4CEDC}
.who{position:absolute;left:64px;bottom:34px;font:600 21px Lora,serif}
.who span{font:400 16px "Roboto Mono",monospace;color:#A9B4C4;margin-left:14px}
.card{position:absolute;background:#fff;border-radius:16px;overflow:hidden;box-shadow:0 18px 40px rgba(0,0,0,.45);border:5px solid #fff}
.card img{display:block;width:100%;height:100%;object-fit:cover}
.big{right:56px;top:60px;width:470px;height:470px;transform:rotate(2deg)}
.big.wide{width:500px;height:400px;top:90px}
.c1{left:640px;top:70px;width:250px;height:200px;transform:rotate(-6deg)}
.c2{left:880px;top:60px;width:270px;height:230px;transform:rotate(5deg);z-index:2}
.c3{left:720px;top:290px;width:300px;height:220px;transform:rotate(-2deg);z-index:3}
"""
STRINGS = """<svg class="strings" viewBox="0 0 1200 80" preserveAspectRatio="none"><g fill="none" stroke-width="2.2" opacity=".5">
<path d="M0 8 C300 8 420 30 600 22 S900 8 1200 10" stroke="#FFC94D"/><path d="M0 22 C300 22 420 46 600 36 S900 22 1200 24" stroke="#FF8A65"/>
<path d="M0 36 C300 36 420 60 600 50 S900 36 1200 38" stroke="#C792EA"/><path d="M0 50 C300 50 420 72 600 64 S900 50 1200 52" stroke="#7FB2F0"/>
<path d="M0 64 C300 64 420 80 600 76 S900 64 1200 66" stroke="#5ED1C8"/></g></svg>"""


def card_html(eyebrow, title, sub, imgs, square=False):
    e = html.escape
    n = len(title)
    fs = 84 if n <= 14 else 68 if n <= 24 else 52 if n <= 44 else 44
    tw = 520 if len(imgs) == 1 else 560
    pt = 0
    if len(imgs) == 1:
        cards = f'<div class="card big{"" if square else " wide"}"><img src="file://{ROOT}/{imgs[0]}"></div>'
    else:
        cards = "".join(f'<div class="card c{i+1}"><img src="file://{ROOT}/{src}"></div>' for i, src in enumerate(imgs[:3]))
    return f"""<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head>
<body style="--fs:{fs}px;--tw:{tw}px;--pt:{pt}px">{STRINGS}
<div class="k">THE ART OF SCIENCE</div><div class="txt"><div class="e">{e(eyebrow)}</div><h1>{e(title)}</h1><p>{e(sub)}</p></div>
<div class="who">Mostafa A. Atalla, PhD<span>mostafaatalla.github.io</span></div>{cards}</body></html>"""


def render(jobs):
    """jobs: list of (html_string, out_path)."""
    tmp = tempfile.mkdtemp()
    spec = []
    for i, (h, out) in enumerate(jobs):
        p = os.path.join(tmp, f"c{i}.html"); open(p, "w").write(h); spec.append([p, os.path.join(ROOT, out)])
    js = os.path.join(tmp, "r.js")
    open(js, "w").write("""const {chromium}=require("playwright");const jobs=%s;(async()=>{const b=await chromium.launch();
const p=await b.newPage({viewport:{width:1200,height:627}});
for(const [src,out] of jobs){await p.goto("file://"+src);await p.waitForTimeout(250);await p.screenshot({path:out,type:"jpeg",quality:86});}
await b.close();})();""" % json.dumps(spec))
    subprocess.run(["node", js], check=True)


def site_data():
    js = "global.window={};require(%s);console.log(JSON.stringify(window.SITE.posts))" % json.dumps(os.path.join(ROOT, "assets/js/data.js"))
    return json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True).stdout)


def set_meta(src, image, title=None, desc=None, url=None):
    def put(s, prop, val, attr="property"):
        tag = f'<meta {attr}="{prop}" content="{html.escape(val, quote=True)}">'
        pat = re.compile(r'<meta %s="%s" content="[^"]*">' % (attr, re.escape(prop)))
        if pat.search(s):
            return pat.sub(lambda m: tag, s, count=1)
        return s.replace('<meta name="twitter:card"', tag + '\n<meta name="twitter:card"', 1)
    s = put(src, "og:image", SITE + image)
    s = put(s, "twitter:image", SITE + image, "name")
    if title:
        s = put(s, "og:title", title)
        s = re.sub(r"<title>[^<]*</title>", f"<title>{html.escape(title)} · Mostafa A. Atalla, PhD</title>", s, count=1)
    if desc:
        s = put(s, "og:description", desc)
        s = put(s, "description", desc, "name")
    if url:
        s = put(s, "og:url", url)
        s = s.replace('<meta name="robots" content="noindex, follow">\n', "")  # post template is noindex; real posts are indexable
        canon = f'<link rel="canonical" href="{html.escape(url, quote=True)}">'
        s = re.sub(r'<link rel="canonical" href="[^"]*">', canon, s) if 'rel="canonical"' in s else s.replace('<meta name="twitter:card"', canon + '\n<meta name="twitter:card"', 1)
    return s


def main():
    os.makedirs(os.path.join(ROOT, OUT), exist_ok=True)
    jobs, metas = [], {}
    for page, (title, sub, imgs) in PAGES.items():
        if not os.path.exists(os.path.join(ROOT, page)):
            continue
        name = page.replace(".html", "")
        out = f"{OUT}/{name}.jpg"
        if page == "journey-split.html":
            metas[page] = f"{OUT}/journey.jpg"; continue
        jobs.append((card_html(title, title, sub, imgs), out)); metas[page] = out
    essays = [p for p in site_data() if p.get("type") == "essay" and not p.get("placeholder")]
    tpl = open(os.path.join(ROOT, "post.html")).read()
    for p in essays:
        slug = p["slug"]; out = f"{OUT}/post-{slug}.jpg"
        if p.get("shareCard"):          # a hand-made card wins over the generated one
            out = p["shareCard"]
        else:
            img = p.get("shareImg") or p.get("img")
            eyebrow = "News" if p.get("cat") == "news" else "Essay"
            jobs.append((card_html(eyebrow, p["title"], p.get("summary", ""), [img] if img else ["assets/photos/portrait.jpg"], square=True), out))
        page = f"post-{slug}.html"
        s = tpl.replace('<body data-page="post">', f'<body data-page="post" data-slug="{html.escape(slug)}">', 1)
        s = set_meta(s, out, p["title"], p.get("summary"), SITE + page)
        s = s.replace('<meta property="og:type" content="website">', '<meta property="og:type" content="article">', 1)
        open(os.path.join(ROOT, page), "w").write(s)
    render(jobs)
    for page, image in metas.items():
        path = os.path.join(ROOT, page); s = open(path).read()
        open(path, "w").write(set_meta(s, image, url=SITE + page))
    for page in GENERAL_PAGES:
        path = os.path.join(ROOT, page); s = open(path).read()
        open(path, "w").write(set_meta(s, GENERAL + "?v=2", url=SITE + ("" if page == "index.html" else page)))
    print("cards:", len(jobs), "| post pages:", ", ".join(f"post-{p['slug']}.html" for p in essays))


if __name__ == "__main__":
    sys.exit(main())
