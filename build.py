"""Build Uccaara’s UK and EU marketing sites for Cloudflare Pages."""
import argparse
import json
import shutil
import subprocess
from dataclasses import dataclass
from decimal import Decimal, ROUND_HALF_UP
from html import escape
from pathlib import Path
from urllib.parse import quote
from zipfile import ZIP_DEFLATED, ZipFile

from content import FAQ, PAGES, ROLES, SAMPLES

ROOT = Path(__file__).resolve().parent
DIST = ROOT / "dist"
ORIGIN = "https://uccaara.com"
PREVIEW = "https://uccaara-regional.pages.dev"
ECB = "https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html"
INBOX = "hello@uccaara.com"
SPECIAL = {
    "": ("Home", "AI employees for business calls", "Meet Boxster, Uccaara’s AI employee for answering calls, booking appointments and handing exceptions to your team."),
    "boxster": ("Boxster", "Meet Boxster, your AI employee", "Explore Boxster roles for reception, sales, support and more, with approved actions and human handoffs."),
    "studio": ("Studio", "Try Boxster in Uccaara Studio", "Try a Boxster conversation in your browser, request an AI test call or listen to sample conversations."),
    "faq": ("FAQ", "Uccaara and Boxster FAQs", "Find answers about AI voice workflows, Boxster pricing, Studio, system integrations and human handoffs."),
    "pricing": ("Pricing", "Boxster pricing", "Compare local monthly estimates for Uccaara Starter and Growth and learn how Enterprise pricing is scoped."),
    "contact": ("Contact", "Discuss a Boxster workflow", "Enquire about Uccaara, request a Boxster demo or discuss a custom voice workflow for your organisation."),
}
NAV = ("boxster", "platform", "enterprise", "resources", "pricing", "studio")
CONNECTED_SYSTEMS = (
    ("salesforce", "Salesforce"), ("hubspot", "HubSpot"), ("zoho", "Zoho"),
    ("freshdesk", "Freshdesk"), ("google-calendar", "Google Calendar"),
    ("microsoft-365", "Microsoft 365"), ("whatsapp", "WhatsApp"), ("twilio", "Twilio"),
    ("custom-apis", "Custom APIs"), ("mcp", "MCP servers"),
    ("internal-tools", "Internal tools"), ("erp", "ERP"),
)
FOOTER = {
    "Platform": (
        ("platform", "How it works", ""), ("workflow-templates", "Boxster playbooks", ""),
        ("studio", "Studio", ""), ("integrations", "Integrations", ""), ("pricing", "Pricing", ""),
    ),
    "AI employees": (
        ("boxster", "Meet Boxster", ""), ("boxster", "Receptionist", "#receptionist"),
        ("boxster", "Sales", "#sdr"), ("boxster", "Recruitment", "#recruitment"),
        ("boxster", "Customer support", "#customer-support"),
    ),
    "Company": (
        ("enterprise", "Enterprise", ""), ("resources", "Resources", ""),
        ("what-is-uccaara", "What is Uccaara?", ""), ("about", "About Uccaara", ""),
        ("security", "Security", ""), ("privacy", "Privacy", ""),
        ("terms", "Terms", ""), ("contact", "Book a live demo", ""),
    ),
}


@dataclass(frozen=True)
class Market:
    code: str
    name: str
    language: str
    language_tag: str
    currency: str
    symbol: str
    per_euro: str

    def url(self, slug=""):
        return f"/{self.code}/" + (f"{slug}/" if slug else "")

    def amount(self, inr):
        local = Decimal(inr) * Decimal(self.per_euro) / Decimal("100.0040")
        return f"{self.symbol}{local.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP):,.2f}"


MARKETS = (
    Market("uk", "United Kingdom", "en-GB", "en-GB", "GBP", "£", "0.83505"),
    Market("eu", "European Union", "en", "en", "EUR", "€", "1"),
)


def page_label(slug):
    return (SPECIAL[slug] if slug in SPECIAL else PAGES[slug])[0]


def link(market, slug, label=None, css="", fragment=""):
    attributes = f" class={quote_attr(css)}" if css else ""
    return f'<a href="{market.url(slug)}{fragment}"{attributes}>{escape(label or page_label(slug))}</a>'


def quote_attr(text):
    return f'"{escape(text, quote=True)}"'


def mail(subject, label, css="button primary"):
    return f'<a class="{css}" href="mailto:{INBOX}?subject={quote(subject)}">{escape(label)}</a>'


def navigation(market, slug):
    items = []
    for item in NAV:
        active = ' aria-current="page"' if item == slug else ""
        items.append(f'<a href="{market.url(item)}"{active}>{escape(page_label(item))}</a>')
    return "".join(items)


def region_switch(market, slug):
    items = []
    for option in MARKETS:
        active = ' aria-current="true"' if market == option else ""
        items.append(f'<a href="{option.url(slug)}" aria-label="{option.name}"{active}>{option.code.upper()}</a>')
    return f'<nav class="markets" aria-label="Website region">{"".join(items)}</nav>'


def layout(market, slug, title, description, body, production):
    origin = ORIGIN if production else PREVIEW
    path = market.url(slug)
    canonical = origin + path
    full_title = f"{title} | Uccaara {market.code.upper()}"
    robots = "" if production else '<meta name="robots" content="noindex, follow">'
    alternates = "".join(
        f'<link rel="alternate" hreflang="{option.language_tag}" href="{ORIGIN}{option.url(slug)}">'
        for option in MARKETS
    ) if production else ""
    if production and not slug:
        alternates += f'<link rel="alternate" hreflang="x-default" href="{ORIGIN}/">'
    schema = {"@context": "https://schema.org", "@type": "WebPage", "name": title, "url": canonical,
              "description": description, "inLanguage": market.language,
              "publisher": {"@type": "Organization", "name": "Uccaara", "url": ORIGIN}}
    structured = [schema]
    if slug:
        structured.append({"@context": "https://schema.org", "@type": "BreadcrumbList", "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Home", "item": origin + market.url()},
            {"@type": "ListItem", "position": 2, "name": page_label(slug), "item": canonical},
        ]})
    if slug.startswith("blog/"):
        structured.append({**schema, "@type": "Article", "headline": title, "mainEntityOfPage": canonical})
    group_links = "".join(
        f'<div><h3>{group}</h3><ul>'
        + "".join(f'<li>{link(market, item, label, fragment=fragment)}</li>' for item, label, fragment in routes)
        + "</ul></div>"
        for group, routes in FOOTER.items()
    )
    nav_items = navigation(market, slug)
    return f'''<!doctype html>
<html lang="{market.language}"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(full_title)}</title><meta name="description" content={quote_attr(description)}>
<link rel="canonical" href="{canonical}">{robots}{alternates}
<meta property="og:title" content={quote_attr(full_title)}><meta property="og:description" content={quote_attr(description)}>
<meta property="og:type" content="{'article' if slug.startswith('blog/') else 'website'}"><meta property="og:url" content="{canonical}">
<meta property="og:image" content="{origin}/assets/logo-dark.png"><meta property="og:site_name" content="Uccaara">
<link rel="icon" href="/assets/icon.png"><link rel="preload" href="/assets/space-grotesk.woff2" as="font" type="font/woff2" crossorigin>
<script src="/assets/motion.js"></script><link rel="stylesheet" href="/assets/site.css"><script defer src="/assets/site.js"></script>
<script type="application/ld+json">{json.dumps(structured, ensure_ascii=True)}</script>
</head><body>
<a class="skip" href="#main">Skip to content</a>
<header class="header"><div class="wrap nav-layout">
<a class="brand" href="{market.url()}"><img src="/assets/logo-dark.png" width="156" height="36" alt="Uccaara home"></a>
<nav class="primary-nav" aria-label="Primary navigation">{nav_items}</nav>
<div class="nav-actions">{region_switch(market, slug)}{link(market, "contact", "Book a demo", "button top-demo")}
<details class="mobile-menu"><summary>Menu</summary><nav aria-label="Mobile navigation">{nav_items}{link(market, "contact", "Book a demo")}</nav></details></div>
</div></header>
<main id="main">{body}</main>
<footer class="footer"><div class="wrap footer-inner">
<div class="footer-cta"><h2>Give your team Boxster.</h2>
{link(market, "contact", "Talk to our team", "button footer-action")}</div>
<div class="footer-grid"><div class="footer-brand">
<a class="brand" href="{market.url()}"><img src="/assets/logo-light.png" width="156" height="36" alt="Uccaara home" loading="lazy"></a>
<p>Uccaara’s AI employees answer calls and carry out the next approved step.</p>
<a href="mailto:{INBOX}">{INBOX}</a>
</div><nav aria-label="Footer navigation">{group_links}</nav></div>
<div class="footer-bottom"><small>Uccaara is a product of EWall Solutions Pvt. Ltd. © 2026</small>
<button type="button" class="motion-toggle" aria-pressed="false" hidden>Animations <span aria-hidden="true" data-motion-state>Off</span></button></div>
<p class="footer-wordmark" aria-hidden="true">UCCAARA</p>
</div></footer>
</body></html>'''


def hero(market, title, desc, slug):
    return f'''<section class="subhero"><div class="wrap">
<nav class="breadcrumb" aria-label="Breadcrumb">{link(market, "", "Home")} <span aria-hidden="true">/</span> <span aria-current="page">{escape(page_label(slug))}</span></nav>
<h1>{escape(title)}</h1><p class="lede">{escape(desc)}</p>
</div></section>'''


def region_context(market, slug):
    if slug in {"platform", "enterprise", "integrations", "enterprise/security"}:
        context = (
            "For a UK rollout, bring the call types, opening hours, date formats and escalation rules your team already uses."
            if market.code == "uk" else
            "For an EU rollout, identify the countries, time zones, caller languages and support teams your workflow needs to cover."
        )
        return f'<p class="regional-note">{context}</p>'
    return ""


def integration_grid():
    tiles = []
    for slug, label in CONNECTED_SYSTEMS:
        wordmark = slug == "twilio"
        css = ' class="system-wordmark"' if wordmark else ""
        label_css = ' class="visually-hidden"' if wordmark else ""
        tiles.append(
            f'<li{css}><img src="/assets/integrations/{slug}.svg" alt="" '
            f'width="{94 if wordmark else 38}" height="{28 if wordmark else 38}" loading="lazy" decoding="async">'
            f'<span{label_css}>{escape(label)}</span></li>'
        )
    return '<ul class="systems" aria-label="Apps and systems">' + "".join(tiles) + "</ul>"


def homepage(market):
    role_items = "".join(
        f'<li><a href="{market.url("boxster")}#{slug}"><strong>{name}</strong>'
        f'<p>{description}</p><span aria-hidden="true">↗</span></a></li>'
        for slug, name, description in ROLES[:8]
    )
    steps = (
        ("Listen", "Understand why the customer called."),
        ("Clarify", "Ask for the details needed to move forward."),
        ("Act", "Book, update or hand off within your rules."),
        ("Close the loop", "Return the outcome to the person or system that needs it."),
    )
    stages = "".join(f'<li><h3>{label}</h3><p>{text}</p></li>' for label, text in steps)
    lines = "".join(f'<i style="--height:{height}%;--index:{i}"></i>' for i, height in enumerate(
        [12, 19, 12, 25, 37, 58, 36, 48, 76, 54, 94, 65, 48, 88, 98, 72, 52, 83, 45, 63, 39, 32, 24, 15, 20, 10]
    ))
    local = "UK customers" if market.code == "uk" else "customers across EU markets"
    example = (
        "I need to move my service appointment to Thursday." if market.code == "uk" else
        "Can I move the appointment at your Dublin office to Thursday?"
    )
    return f'''<section class="hero wrap">
<div class="hero-copy" data-enter>
<h1>From a customer call<br>to <em>work done.</em></h1>
<p class="lede">Meet Boxster, the Uccaara AI employee that answers calls, follows your rules and handles the next approved step for {local}.</p>
<div class="actions">{link(market, "boxster", "Meet Boxster", "button primary")}<a class="button outline" href="#how-it-works">See how it works</a></div>
</div>
<div class="voice-panel" data-enter>
<div class="voice-top"><span>Boxster</span><span class="sample"><i></i> Sample workflow</span></div>
<div class="waveform" aria-hidden="true">{lines}</div>
<div class="call-text"><span>Caller</span><p>{example}</p></div>
<ul class="voice-states" aria-label="Workflow stages"><li>Listening</li><li>Understanding</li><li>Acting</li><li>Complete</li></ul>
</div>
</section>
<section class="steps-band" id="how-it-works"><div class="wrap section">
<div class="section-head"><h2>What happens after hello?</h2><p>One call can start a booking, update a record or give the right person a task to review.</p></div>
<ol class="steps">{stages}</ol>
</div></section>
<section class="wrap section"><div class="section-head split"><div><h2>Pick a role for Boxster</h2><p>Start with a call your team already handles every day.</p></div>{link(market,"boxster","Explore the roles →","text-link", "#roles")}</div>
<ul class="roles">{role_items}</ul></section>
<section class="integration-band" aria-labelledby="connected-systems"><div class="wrap section">
<div class="integration-heading"><h2 id="connected-systems">Work with the systems your team already uses</h2>
<div><p>Bring approved data into a call and send outcomes back to the right place.</p>{link(market, "integrations", "View integrations →", "text-link")}</div></div>
{integration_grid()}
</div></section>
<section class="wrap section split enterprise-cta"><div><h2>Keep people in charge of the exceptions</h2><p>Define which information Boxster can access, who owns a handoff and how to review the outcome.</p></div>{link(market,"enterprise","Explore enterprise","button dark")}</section>
'''


def boxster(market):
    aliases = {"property-sales": ("real-estate",), "sdr": ("sales",)}
    cards = "".join(
        f'<article class="role-detail" id="{slug}">'
        + "".join(f'<span id="{alias}" class="anchor"></span>' for alias in aliases.get(slug, ()))
        + f'<h3>{name}</h3><p>{description}</p></article>'
        for slug, name, description in ROLES
    )
    return f'''<section class="wrap section"><div class="section-head"><h2>From a question to an approved action</h2><p>Boxster uses the context, tools and permissions you configure. Your team decides when it should transfer a call or stop for review.</p></div>
<div class="actions">{link(market,"studio","Hear Boxster","button primary")}{link(market,"workflow-templates","Explore playbooks","button outline")}</div></section>
<section id="roles" class="steps-band"><div class="wrap section"><h2>Boxster roles</h2><div class="role-details">{cards}</div></div></section>'''


def studio(market, live_studio):
    samples = "".join(f'''<article class="sample-card">
<h2>{label}</h2><p class="caller">Caller <strong>{escape(question)}</strong></p>
<audio controls preload="none" src="/assets/audio/{market.code}-{slug}.mp3" aria-label="{label} voice sample"></audio>
<details><summary>Read the transcript</summary><p><strong>Boxster</strong> {escape(dialogue[market.code])}</p></details>
</article>''' for slug, label, question, dialogue in SAMPLES)
    accent = "British English" if market.code == "uk" else "Irish English"
    panels = (ROOT / "studio" / "panels.html").read_text().replace("{region}", market.code).replace(
        "{phone_example}", "+44 7…" if market.code == "uk" else "+353 8…"
    )
    return (panels if live_studio else "") + f'''<section class="wrap section"><h2>Recorded voice samples</h2><p class="regional-note">Recorded {accent} examples. Listen to a sample or expand the transcript, then request a live demo for your own workflow.</p>
<div class="samples">{samples}</div></section>'''


def pricing(market):
    cards = []
    for label, plan_price, desc in (
        ("Starter", 15000, "Explore one repeatable calling workflow."),
        ("Growth", 45000, "Plan a wider rollout across workflows or teams."),
        ("Enterprise", None, "Discuss custom integrations, deployment, support and scope."),
    ):
        value = "Custom" if plan_price is None else market.amount(plan_price)
        unit = "" if plan_price is None else " <small>/ month</small>"
        cards.append(f'<article class="price-card"><h2>{label}</h2><p class="price"><strong>{value}</strong>{unit}</p><p>{desc}</p>{mail(f"Uccaara {market.code.upper()} {label} pricing", f"Enquire about {label}", "button outline")}</article>')
    return f'''<section class="wrap section"><div class="price-grid">{"".join(cards)}</div>
<p class="fine">Estimated {market.currency} equivalents of Uccaara’s published INR rates. The 11 December 2026 conversion uses <a href="{ECB}">ECB reference rates</a>. Confirm billing currency, taxes and final prices with Uccaara.</p>
<p class="fine"><a href="https://uccaara.com/faq">Published plan pricing</a></p></section>'''


def faq(market):
    items = "".join(f'<details class="faq-item"><summary>{escape(question)}</summary><p>{escape(answer)}</p></details>' for question, answer in FAQ)
    return f'''<section class="wrap section faq"><label class="faq-search" hidden>Search questions <input type="search" autocomplete="off"></label>
<p class="fine" data-faq-status aria-live="polite"></p>{items}
<p class="fine">{link(market, "pricing", "See regional pricing →", "text-link")}</p></section>'''


def contact(market):
    name = market.name if market.code == "uk" else "your EU markets"
    return f'''<section class="wrap section contact-grid"><div>
<h2>Tell us about your workflow</h2>
<p>Share the types of calls, tools and rules that matter in {name}.</p>
<p>The form opens an email draft for you to review and send.</p>
{mail(f"Uccaara {market.code.upper()} demo enquiry", "Email Uccaara", "button outline")}
</div><form class="contact-form" data-market="{market.code.upper()}" data-inbox="{INBOX}" hidden>
<label>Your name<input name="name" autocomplete="name" maxlength="100" required></label>
<label>Work email<input name="email" autocomplete="email" type="email" maxlength="180" required></label>
<label>Organisation<input name="company" autocomplete="organization" maxlength="160" required></label>
<label>What should Boxster help with?<textarea name="workflow" rows="5" maxlength="1000" required></textarea></label>
<button class="button primary" type="submit">Prepare email</button><p class="fine" data-contact-status role="status"></p></form></section>'''


def content_page(market, slug, production):
    label, title, description, sections, related = PAGES[slug]
    if production and slug in {"privacy", "terms"}:
        sections = sections[:1]
    articles = "".join(f'<section><h2>{escape(heading)}</h2><p>{escape(text)}</p></section>' for heading, text in sections)
    if not production and slug in {"privacy", "terms"}:
        articles += f'<p><a href="{ORIGIN}/{slug}">Read the published {label.lower()} page</a></p>'
    related_links = "".join(f"<li>{link(market, item)}</li>" for item in related)
    integrations = (
        f'<section class="wrap section integration-directory" aria-labelledby="app-list"><h2 id="app-list">Apps and systems</h2>'
        f'<p>Review the tools your workflow needs and confirm which actions are available during discovery.</p>{integration_grid()}</section>'
        if slug == "integrations" else ""
    )
    return (
        hero(market, title, description, slug)
        + integrations
        + f'<div class="wrap section detail-grid"><article class="prose">{region_context(market, slug)}{articles}</article>'
        + f'<aside class="related"><h2>Explore next</h2><ul>{related_links}</ul></aside></div>'
    )


def write_route(path, html):
    directory = DIST / path.strip("/")
    directory.mkdir(parents=True, exist_ok=True)
    (directory / "index.html").write_text(html, encoding="utf-8")


def build(production, live_studio=False):
    if DIST.exists():
        shutil.rmtree(DIST)
    DIST.mkdir()
    shutil.copytree(ROOT / "static", DIST / "assets")
    routes = tuple(dict.fromkeys((*SPECIAL, *PAGES)))
    special_bodies = {"boxster": boxster, "pricing": pricing, "studio": lambda market: studio(market, live_studio), "faq": faq, "contact": contact}
    for market in MARKETS:
        for slug in routes:
            if slug in SPECIAL:
                _, title, description = SPECIAL[slug]
                title = f"{title} for {market.code.upper()} teams" if slug in {"", "pricing"} else title
                body = homepage(market) if not slug else hero(market, title, description, slug) + special_bodies[slug](market)
            else:
                _, title, description, _, _ = PAGES[slug]
                body = content_page(market, slug, production)
            write_route(market.url(slug), layout(market, slug, title, description, body, production))

    chooser = '''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Choose your region | Uccaara</title><meta name="description" content="Choose the UK or EU edition of Uccaara to discover Boxster, AI voice workflows and local pricing."><link rel="icon" href="/assets/icon.png"><link rel="stylesheet" href="/assets/site.css"></head><body><main class="wrap section chooser"><img src="/assets/logo-dark.png" alt="Uccaara" width="185" height="42"><h1>Choose your region</h1><div class="actions"><a class="button primary" href="/uk/">United Kingdom</a><a class="button outline" href="/eu/">European Union</a></div></main></body></html>'''
    head = f'<link rel="canonical" href="{ORIGIN if production else PREVIEW}/">'
    if not production:
        head += '<meta name="robots" content="noindex, follow">'
    else:
        head += ''.join(f'<link rel="alternate" hreflang="{market.language_tag}" href="{ORIGIN}{market.url()}">' for market in MARKETS)
        head += f'<link rel="alternate" hreflang="x-default" href="{ORIGIN}/">'
    write_route("/", chooser.replace("</head>", head + "</head>"))
    missing = chooser.replace("Choose your region", "Page not found")
    (DIST / "404.html").write_text(missing.replace("</head>", '<meta name="robots" content="noindex"></head>'))
    origin = ORIGIN if production else PREVIEW
    urls = [origin + "/", *(origin + market.url(slug) for market in MARKETS for slug in routes)]
    elements = "\n".join(f"  <url><loc>{escape(url)}</loc></url>" for url in urls)
    (DIST / "sitemap.xml").write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{elements}\n</urlset>\n')
    (DIST / "robots.txt").write_text(f"User-agent: *\nAllow: /\nSitemap: {origin}/sitemap.xml\n")
    redirects = []
    for source in ("", "/uk", "/eu"):
        target = f"{source or '/uk'}/boxster/"
        redirects.extend(f"{source}/swara{suffix} {target} 301" for suffix in ("", "/"))
    for slug in routes:
        if slug:
            redirects.extend(f"/{slug}{suffix} /uk/{slug}/ 301" for suffix in ("", "/"))
    (DIST / "_redirects").write_text("\n".join(redirects) + "\n")
    (DIST / "_headers").write_text("/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--production", action="store_true", help="Build indexable pages for the final domain")
    parser.add_argument("--zip", type=Path, help="Write a Pages direct-upload ZIP")
    parser.add_argument("--live-studio", action="store_true", help="Bundle the ElevenLabs Studio and Pages API")
    arguments = parser.parse_args()
    build(arguments.production, arguments.live_studio)
    if arguments.live_studio:
        subprocess.run(["node", "studio/build.mjs"], cwd=ROOT, check=True)
        (DIST / "_routes.json").write_text(json.dumps({"version": 1, "include": ["/api/studio/*"], "exclude": []}))
    if arguments.zip:
        with ZipFile(arguments.zip, "w", ZIP_DEFLATED) as bundle:
            for file in sorted(DIST.rglob("*")):
                if file.is_file():
                    bundle.write(file, file.relative_to(DIST))
