#!/usr/bin/env python3
"""Build the News section of ilearnenglishhere.academy.

New post = 3 steps:
  1. Add an entry to news/posts.json (slug, title, description, date, image, image_alt ...)
  2. Write the article body in news/src/<slug>.html (copy an existing one)
  3. Run:  python3 tools/build_news.py

Every page gets its <title>, description, canonical, Open Graph, Twitter card and
Article JSON-LD filled in automatically from posts.json, and news/index.html plus
sitemap.xml are updated. Run from the repo root.
"""
import json, html, re, datetime, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
SITE = "https://ilearnenglishhere.academy/"
TAGLINE = "Don't be the one who doesn't get it."
SUBTITLE = "English from the news. Think like a Brit."
ADS = ('<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-7046048459108768" crossorigin="anonymous"></script>\n'
       '<meta name="google-adsense-account" content="ca-pub-7046048459108768">')
FAVICON = ("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%231f7a6c'/%3E"
           "%3Ctext x='16' y='23' text-anchor='middle' font-family='Georgia' font-weight='700' font-size='20' fill='white'%3EE%3C/text%3E%3C/svg%3E")
UDEMY = "https://www.udemy.com/course/learn-english-like-a-local-uk-culture-accents-real-life/?referralCode=3CB23BDB35F22F4058F0"

def e(s): return html.escape(str(s), quote=True)

def human(d): return datetime.date.fromisoformat(d).strftime("%-d %B %Y")

def head(title, desc, url, img, img_alt, kind, extra_ld, keywords="", published=None):
    t = [
        '<!DOCTYPE html>', '<html lang="en-GB">', '<head>', '<meta charset="UTF-8">',
        '<meta name="viewport" content="width=device-width, initial-scale=1.0">',
        f'<title>{e(title)} | I Learn English Here</title>',
        f'<meta name="description" content="{e(desc)}">',
    ]
    if keywords: t.append(f'<meta name="keywords" content="{e(keywords)}">')
    t += [
        f'<link rel="canonical" href="{url}">',
        '<meta name="robots" content="index,follow,max-image-preview:large">',
        '<!-- Open Graph (Facebook, LinkedIn, WhatsApp, Telegram) -->',
        f'<meta property="og:type" content="{kind}">',
        '<meta property="og:site_name" content="I Learn English Here">',
        '<meta property="og:locale" content="en_GB">',
        f'<meta property="og:title" content="{e(title)}">',
        f'<meta property="og:description" content="{e(desc)}">',
        f'<meta property="og:url" content="{url}">',
        f'<meta property="og:image" content="{SITE}{img}">',
        f'<meta property="og:image:secure_url" content="{SITE}{img}">',
        '<meta property="og:image:type" content="image/jpeg">',
        '<meta property="og:image:width" content="1200">', '<meta property="og:image:height" content="630">',
        f'<meta property="og:image:alt" content="{e(img_alt)}">',
    ]
    if published:
        t += [f'<meta property="article:published_time" content="{published}T08:00:00+07:00">',
              '<meta property="article:section" content="English from the news">',
              '<meta property="article:author" content="Tony, I Learn English Here">']
    t += [
        '<!-- Twitter / X card -->',
        '<meta name="twitter:card" content="summary_large_image">',
        f'<meta name="twitter:title" content="{e(title)}">',
        f'<meta name="twitter:description" content="{e(desc)}">',
        f'<meta name="twitter:image" content="{SITE}{img}">',
        f'<meta name="twitter:image:alt" content="{e(img_alt)}">',
        '<meta name="author" content="Online Business Awareness">',
        '<meta name="theme-color" content="#1f7a6c">',
        '<link rel="icon" type="image/svg+xml" href="/assets/ileh-logo.svg">',
        '<link rel="stylesheet" href="../assets/site.css">',
        '<link rel="stylesheet" href="../assets/news.css">',
        '<link rel="alternate" type="application/rss+xml" title="English from the news" href="feed.xml">',
        f'<script type="application/ld+json">{json.dumps(extra_ld, ensure_ascii=False)}</script>',
        ADS, '</head>', '<body>',
    ]
    return "\n".join(t)

FOOTER_BOXES = '''<footer class="site">
  <a class="oba" href="../index.html"><span>An Online Business Awareness project</span><img src="../assets/oba-logo.svg" alt="Online Business Awareness logo" width="216" height="48"></a>
  <div class="foot-boxes">
    <nav class="foot-box" aria-label="Learn"><h3>Learn</h3><a href="../start-here.html">Start Here</a><a href="../foundation.html">First Steps</a><a href="../kids.html">Little Learners</a><a href="../lessons.html">Lessons</a><a href="../skills.html">Skills Lab</a><a href="../real-england.html">Real England</a><a href="../mission.html">Missions</a><a href="../coach.html">Coach</a><a href="../speak.html">Speech Lab</a></nav>
    <nav class="foot-box" aria-label="Watch and listen"><h3>Watch &amp; listen</h3><a href="../podcast.html">🎧 Podcast</a><a href="https://ilearnenglishhere.academy/podcast/feed.xml">📡 Podcast RSS feed</a><a href="https://open.spotify.com/show/5kwGgyyR6rnmDzdIB4OM9u" target="_blank" rel="noopener">Podcast on Spotify</a><a href="../cinema.html">🎬 Cinema</a><a href="../news/">News lessons</a><a href="../books.html">Books</a></nav>
    <nav class="foot-box" aria-label="About this site"><h3>About</h3><a href="../about.html">Our Story</a><a href="../english-story.html">The Story of English</a><a href="../faq.html">FAQ</a><a href="../achievements.html">🏆 My Awards</a><a href="../contact.html">Contact</a><a href="../privacy.html">Privacy Policy</a><a href="../support.html">☕ Support this free site</a></nav>
    <nav class="foot-box" aria-label="More from Tony"><h3>More from Tony</h3><a href="https://cryptoizfuture.blogspot.com" target="_blank" rel="noopener">The Learning Centre — free lesson blog</a><a href="https://www.youtube.com/@learningisfreehere" target="_blank" rel="noopener">YouTube: Learn English</a><a href="https://www.youtube.com/@TTTT-BCN" target="_blank" rel="noopener">YouTube: Backpacker TT (travel)</a><a href="https://www.snapchat.com/add/learnenglishton" target="_blank" rel="noopener">👻 Snapchat</a><a href="https://www.instagram.com/learnenglishfreewithtony/" target="_blank" rel="noopener">📸 Instagram</a><a href="https://www.facebook.com/profile.php?id=61596687385889" target="_blank" rel="noopener">📘 Facebook</a><a href="https://www.udemy.com/course/learn-english-like-a-local-uk-culture-accents-real-life/?referralCode=3CB23BDB35F22F4058F0" target="_blank" rel="noopener">Speak Like a Local — full course (Udemy, paid)</a></nav>
  </div>
  &copy; 2027 I Learn English Here
</footer>'''

NEWS_HUB_BANNERS = '''
<!-- Backpacker TT channel banner -->
<a class="bt-banner" href="https://www.youtube.com/@TTTT-BCN?sub_confirmation=1" target="_blank" rel="noopener" style="display:block;max-width:1100px;margin:28px auto;padding:0 16px;text-decoration:none">
  <img src="../assets/backpacker-tt-banner.jpg" alt="Backpacker TT on YouTube: Travel, Earn, Explore. Click to subscribe." width="1600" height="400" loading="lazy" style="width:100%;height:auto;border-radius:14px;display:block">
  <span style="display:block;text-align:center;margin-top:8px;font-weight:600">&#9654; Watch the journey on YouTube &mdash; subscribe to Backpacker TT</span>
</a>

<!-- Books by T Roberts — shown on the News/blog page only -->
<div class="tony-books" data-site="english"></div>
<script src="../assets/books-banner.js" defer></script>
'''

def header():
    links = [("start-here.html", "Start Here"), ("foundation.html", "First Steps"), ("skills.html", "Skills Lab"),
             ("real-england.html", "Real England"), ("news/", "News"), ("lessons.html", "Lessons"),
             ("mission.html", "Missions"), ("coach.html", "Coach"), ("speak.html", "Speech Lab"), ("faq.html", "FAQ")]
    nav = "\n".join(f'    <a href="../{h}"' + (' aria-current="page"' if h == "news/" else "") + f'>{n}</a>' for h, n in links)
    return f'''
<header class="site">
  <a class="brand" href="../index.html" aria-label="I Learn English Here — home">
    <span class="logo"><img class="mark" src="../assets/ileh-logo.svg" alt="" width="34" height="34"> I Learn English Here</span>
    <span class="by">by <img src="../assets/oba-logo.svg" alt="Online Business Awareness logo" width="135" height="30"></span>
  </a>
  <nav class="main" aria-label="Main">
{nav}
    <a class="nav-cta" href="../start-here.html">Start Free</a>
  </nav>
</header>
'''

def footer():
    f = [("start-here.html", "Start Here"), ("foundation.html", "First Steps"), ("skills.html", "Skills Lab"), ("real-england.html", "Real England"),
         ("news/", "News"), ("kids.html", "Little Learners"), ("lessons.html", "Lessons"), ("mission.html", "Missions"), ("coach.html", "Coach"),
         ("speak.html", "Speak"), ("english-story.html", "Story"), ("about.html", "Our Story"), ("faq.html", "FAQ"), ("books.html", "Books"),
         ("achievements.html", "🏆 My Awards")]
    links = "".join(f'<a href="../{h}">{n}</a>' for h, n in f)
    return f'''
<div class="tony-courses" data-first="english"></div>
<script src="../assets/courses-banner.js" defer></script>
</main>

{FOOTER_BOXES}

<script src="../assets/ileh.js" defer></script>
<script src="../assets/news.js" defer></script>
</body>
</html>
'''

def build():
    posts = json.loads((ROOT / "news/posts.json").read_text())
    posts.sort(key=lambda p: p["date"], reverse=True)
    org = {"@type": "Organization", "name": "I Learn English Here — Online Business Awareness", "url": SITE,
           "logo": {"@type": "ImageObject", "url": SITE + "assets/oba-logo.svg"}}
    for p in posts:
        url = f"{SITE}news/{p['slug']}.html"
        ld = {"@context": "https://schema.org", "@graph": [
            {"@type": ["Article", "LearningResource"], "headline": p["title"][:110], "description": p["description"],
             "image": [SITE + p["image"]], "datePublished": p["date"], "dateModified": p.get("updated", p["date"]),
             "author": {"@type": "Person", "name": "Tony", "jobTitle": "English teacher"}, "publisher": org,
             "mainEntityOfPage": url, "inLanguage": "en-GB", "isAccessibleForFree": True,
             "educationalLevel": p.get("level", ""), "teaches": p.get("grammar", ""), "learningResourceType": "Lesson"},
            {"@type": "BreadcrumbList", "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": "Home", "item": SITE},
                {"@type": "ListItem", "position": 2, "name": "News", "item": SITE + "news/"},
                {"@type": "ListItem", "position": 3, "name": p["short_title"], "item": url}]}]}
        body = (ROOT / f"news/src/{p['slug']}.html").read_text()
        for k, v in {"date": p["date"], "date_human": human(p["date"]), "title": e(p["title"]), "image_alt": e(p["image_alt"])}.items():
            body = body.replace("{{" + k + "}}", v)
        page = head(p["title"], p["description"], url, p["image"], p["image_alt"], "article", ld, p.get("keywords", ""), p["date"]) \
            + header() + '\n<main>\n<article class="nw">\n' + body + "\n</article>\n" + footer()
        (ROOT / f"news/{p['slug']}.html").write_text(page)

    # hub page
    cards = "\n".join(f'''    <a class="nw-card" href="{p['slug']}.html">
      <img src="../{p['image']}" width="1200" height="630" alt="{e(p['image_alt'])}" loading="lazy">
      <div class="b"><span class="nw-pill">{e(p.get('level',''))}</span> <span class="nw-pill alt">{e(p.get('grammar',''))}</span>
      <h2>{e(p['short_title'])}</h2><p>{e(p['teaser'])}</p>
      <p style="margin-top:.5rem;font-size:.82rem;color:var(--muted)">{human(p['date'])}</p></div>
    </a>''' for p in posts)
    hub_url = SITE + "news/"
    hub_desc = "English from the news. Think like a Brit. Real stories from around the world turned into free English lessons: key words, grammar, dialogues, quick checks and worksheets, B1–B2."
    ld = {"@context": "https://schema.org", "@type": "CollectionPage", "name": "English from the News", "url": hub_url,
          "description": hub_desc, "publisher": org, "inLanguage": "en-GB",
          "hasPart": [{"@type": "Article", "headline": p["title"][:110], "url": f"{SITE}news/{p['slug']}.html"} for p in posts]}
    hub = head("News: English from the News — Think Like a Brit", hub_desc, hub_url, posts[0]["image"], posts[0]["image_alt"], "website", ld,
               "English from the news, English news lessons, learn English with news, British English, B1 B2 English lessons") \
        + header() + f'''
<main>
<section class="nw nw-hub">
  <p class="nw-kicker">📰 News</p>
  <h1 class="nw-tag">{e(TAGLINE)}</h1>
  <p class="nw-sub"><b>{e(SUBTITLE)}</b> Real stories from around the world, turned into short English lessons. Read the story, learn the words, then find out what the Brit <i>really</i> meant.</p>
  <div class="nw-why">
    <div><b>😬 See the cost</b>A real person missing out because of English.</div>
    <div><b>🛠️ Get the fix</b>The exact words and grammar that would have helped.</div>
    <div><b>🇬🇧 Think like a Brit</b>The understatement, the politeness, the hidden meaning.</div>
  </div>
  <div class="nw-ad" data-ad="hub-top"></div>
  <h2 style="margin-top:0">Latest lessons</h2>
  <div class="nw-list">
{cards}
  </div>
</section>
''' + NEWS_HUB_BANNERS + footer()
    (ROOT / "news/index.html").write_text(hub)

    # RSS feed
    items = "".join(f"<item><title>{e(p['title'])}</title><link>{SITE}news/{p['slug']}.html</link><guid>{SITE}news/{p['slug']}.html</guid>"
                    f"<pubDate>{datetime.date.fromisoformat(p['date']).strftime('%a, %d %b %Y')} 08:00:00 +0700</pubDate><description>{e(p['description'])}</description></item>" for p in posts)
    (ROOT / "news/feed.xml").write_text(f'<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>English from the News — I Learn English Here</title>'
                                        f'<link>{hub_url}</link><description>{e(SUBTITLE)}</description><language>en-gb</language>{items}</channel></rss>\n')

    # sitemap
    sm = ROOT / "sitemap.xml"; x = sm.read_text()
    want = [(hub_url, posts[0]["date"])] + [(f"{SITE}news/{p['slug']}.html", p.get("updated", p["date"])) for p in posts]
    for loc, d in want:
        x = re.sub(r"\s*<url><loc>" + re.escape(loc) + r"</loc>.*?</url>", "", x)
        x = x.replace("</urlset>", f"  <url><loc>{loc}</loc><lastmod>{d}</lastmod><changefreq>weekly</changefreq><priority>0.8</priority></url>\n</urlset>")
    sm.write_text(x)
    print("built", len(posts), "post(s)")

if __name__ == "__main__":
    build()
