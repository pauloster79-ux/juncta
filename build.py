#!/usr/bin/env python3
"""Builds the Juncta marketing site.

Each file in src/pages/ is a page body. Its first lines are settings:
    title: ...
    description: ...
    nav: home | firms | pm | pmo | sectors | pricing | security | start
    ---
The shared header and footer are wrapped around it and the result is written
to site/<name>.html. Run:  python3 build.py
"""
import pathlib, re, datetime, json, html as htmllib

ROOT = pathlib.Path(__file__).parent
SRC = ROOT / "src" / "pages"
OUT = ROOT / "site"
DOMAIN = "https://juncta.ai"

LOGO = ('<svg width="30" height="14" viewBox="0 0 24.92 11.76" aria-hidden="true">'
        '<path d="M0,0H11.76V4.116H8.232V7.644H11.76V11.76H0Z" fill="#F0855C"/>'
        '<path d="M13.16,0V4.116H16.688V0H24.92V11.76H16.688V7.644H13.16V11.76Z" fill="#F0855C"/></svg>')

NAV = [("firms", "client-projects.html", "Client projects"), ("pm", "project-managers.html", "Project managers"),
       ("pmo", "pmo.html", "Portfolios"), ("pricing", "pricing.html", "Pricing"),
       ("security", "security.html", "Security")]

HEAD = """<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{title}</title>
<meta name="description" content="{description}">
<meta name="theme-color" content="#17191D">
<link rel="canonical" href="{canonical}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Juncta">
<meta property="og:title" content="{title}">
<meta property="og:description" content="{description}">
<meta property="og:url" content="{canonical}">
<meta property="og:image" content="{domain}/assets/og.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="assets/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Geist+Mono:wght@400;500&display=swap">
<link rel="stylesheet" href="assets/site.css">
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top">
  <div class="wrap">
    <a class="brand" href="index.html" aria-label="Juncta home">{logo}<span class="wordmark">JUNCTA</span></a>
    <button class="menu-btn" type="button" aria-expanded="false" aria-controls="nav">Menu</button>
    <nav class="nav" id="nav" aria-label="Main">
{navlinks}
      <a class="btn sm" href="start.html{startq}">Start your trial</a>
    </nav>
  </div>
</header>
<main id="main">
"""

FOOT = """</main>
<footer class="foot">
  <div class="wrap">
    <div>
      <a class="brand" href="index.html" aria-label="Juncta home">{logo}<span class="wordmark">JUNCTA</span></a>
      <p class="line">The project mind. Tell it what happened. Ask it where things stand.</p>
    </div>
    <div>
      <ul>
        <li><a href="client-projects.html">For client projects</a></li>
        <li><a href="project-managers.html">For project managers</a></li>
        <li><a href="pmo.html">For portfolios</a></li>
        <li><a href="sectors.html">Sectors</a></li>
        <li><a href="guides.html">Guides and templates</a></li>
        <li><a href="status-report-generator.html">Free status report tool</a></li>
      </ul>
    </div>
    <div>
      <ul>
        <li><a href="pricing.html">Pricing</a></li>
        <li><a href="security.html">Security</a></li>
        <li><a href="start.html">Start your trial</a></li>
        <li><a href="https://app.juncta.ai">Sign in</a></li>
      </ul>
    </div>
    <div>
      <ul>
        <li><a href="about.html">About</a></li>
        <li><a href="whats-new.html">What's new</a></li>
        <li><a href="start.html?for=security">Contact</a></li>
      </ul>
    </div>
    <div class="small">
      <span>© {year} Juncta. Part of Holwen. <em class="gap">Registered name, company number and address to fill.</em></span>
      <span>The people, companies and figures in the examples are made up.</span>
    </div>
  </div>
</footer>
<script src="assets/site.js" defer></script>
</body>
</html>
"""


def _text(fragment):
    return htmllib.unescape(re.sub(r"<[^>]+>", "", fragment)).strip()


def schema(m, body, url):
    """JSON-LD for guides and the tool: the page itself, plus an FAQPage built
    from the <details> questions in the page, so search and AI answers can quote them."""
    org = {"@type": "Organization", "name": "Juncta", "url": DOMAIN}
    graph = []
    if m.get("type") == "tool":
        graph.append({"@type": "WebApplication", "name": m.get("headline", m["title"]), "url": url,
                      "description": m["description"], "applicationCategory": "BusinessApplication",
                      "operatingSystem": "Any (runs in the browser)", "isAccessibleForFree": True,
                      "offers": {"@type": "Offer", "price": "0", "priceCurrency": "GBP"}, "publisher": org})
    else:
        graph.append({"@type": "Article", "headline": m.get("headline", m["title"]), "description": m["description"],
                      "url": url, "datePublished": m.get("published", ""), "dateModified": m.get("updated", m.get("published", "")),
                      "author": org, "publisher": org, "inLanguage": "en-GB"})
    qa = re.findall(r"<details>\s*<summary>(.*?)</summary>(.*?)</details>", body, re.S)
    if qa:
        graph.append({"@type": "FAQPage", "mainEntity": [
            {"@type": "Question", "name": _text(q), "acceptedAnswer": {"@type": "Answer", "text": _text(a)}} for q, a in qa]})
    return '<script type="application/ld+json">' + json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False) + "</script>"


def build():
    pages = []
    for f in sorted(SRC.glob("*.html")):
        raw = f.read_text()
        meta, body = raw.split("\n---\n", 1)
        m = dict(line.split(":", 1) for line in meta.strip().splitlines())
        m = {k.strip(): v.strip() for k, v in m.items()}
        key = m.get("nav", "")
        links = "\n".join(
            '      <a href="{h}"{c}>{t}</a>'.format(h=h, t=t, c=' aria-current="page"' if k == key else "")
            for k, h, t in NAV)
        slug = "" if f.stem == "index" else f.stem
        startq = {"pm": "?for=pm", "pmo": "?for=pmo", "firms": "?for=firm", "sectors": "?for=firm"}.get(key, "")
        html = (HEAD.format(title=m["title"], description=m["description"], canonical=f"{DOMAIN}/{slug}",
                            domain=DOMAIN, logo=LOGO, navlinks=links, startq=startq)
                + body.strip() + "\n"
                + FOOT.format(logo=LOGO, year=datetime.date.today().year))
        if m.get("type") in ("guide", "tool"):
            html = html.replace("</head>", schema(m, body, f"{DOMAIN}/{slug}") + "\n</head>", 1)
        if f.stem == "404":  # served at any path, so anchor relative links to the root
            html = html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<base href="/">', 1)
        (OUT / f.name).write_text(html)
        pages.append(slug)
        print("built", f.name)
    # sitemap
    urls = "\n".join(f"  <url><loc>{DOMAIN}/{p}</loc></url>" for p in pages if p not in ("404",))
    (OUT / "sitemap.xml").write_text(
        f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urls}\n</urlset>\n')


if __name__ == "__main__":
    build()
