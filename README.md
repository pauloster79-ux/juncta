# Juncta website

The marketing site for juncta.ai. Plain HTML, CSS and a little JavaScript. No framework, no build step needed to deploy.

```
site/          what gets deployed (Cloudflare Pages output folder)
  index.html             Home: "The project mind." and the three doors
  client-projects.html   For companies that run client projects (the founder page)
  project-managers.html  For interim, freelance and contract PMs
  pmo.html               For PMO and delivery leads
  sectors.html           Seven sectors, one promise (linked from the client-projects page)
  pricing.html           £40 per user per month
  security.html          How client data is looked after
  start.html             Trial request form (Web3Forms, same key as the old site)
  404.html
  assets/                site.css, site.js, favicon.svg, og.png
  media/                 put the first film here
  _redirects, _headers   Cloudflare Pages settings
src/pages/     the page bodies you edit
build.py       wraps each page body in the shared header and footer
```

## Editing

Edit a file in `src/pages/`, then run `python3 build.py`. It rewrites the pages in `site/`. Commit both.

## Adding the first film

1. Put the MP4 at `site/media/juncta-project-mind.mp4` (and a still at `site/media/juncta-project-mind.jpg` if you have one).
2. In `src/pages/index.html`, set `data-film="media/juncta-project-mind.mp4"` (and `data-poster="media/juncta-project-mind.jpg"`) on the `<section class="film">`.
3. Run `python3 build.py`, commit, push.

Until a film is set, the slot is hidden on juncta.ai and shown as a marked placeholder everywhere else (previews), or on the live site with `?slots`.

## When self-serve sign-up goes live

Uncomment the `/start` line in `site/_redirects` and point it at the sign-up URL. Every "Start your trial" button goes there.

## Deploying (Cloudflare Pages)

juncta.ai's DNS is already on Cloudflare.

1. Cloudflare dashboard → Workers & Pages → Create → Pages → Connect to Git → `pauloster79-ux/juncta`.
2. Production branch: `main`. Framework preset: None. Build command: leave empty. Build output directory: `site`.
3. Deploy. Check the `*.pages.dev` address it gives you.
4. Custom domains → add `juncta.ai` and `www.juncta.ai`. If the old site's Pages project still holds those domains, remove them from the old project first.

Every push to `main` then redeploys the site. Other branches get preview links.

## Guides, templates and the free tool (SEO)

Pages written to be found in search and quoted by AI answers. Each is a normal page in `src/pages/` with `type: guide` (or `type: tool`) in its settings; `build.py` then adds Article / WebApplication and FAQPage structured data, built from the `<details>` questions on the page.

- `guides.html`: index
- `project-status-report-template`, `prince2-highlight-report-template`, `portfolio-status-report-template`, `raid-log-template`, `change-request-template`, `project-handover-checklist`, `project-delivery-playbook`
- `change-impact-calculator` (script `site/assets/change-tool.js`) and `playbook-builder` (`site/assets/playbook-tool.js`): browser-only demos of Juncta working out a change and running discovery
- `status-report-generator`: free tool, script in `site/assets/report-tool.js`, runs in the browser only (localStorage), sends GA events `tool_example`, `tool_copy_text`, `tool_copy_html`, `tool_print` when GA is on
- `site/llms.txt`: plain summary of Juncta and the guides for AI crawlers

After deploying, submit `sitemap.xml` in Google Search Console and Bing Webmaster Tools (Bing feeds ChatGPT search).
