#!/usr/bin/env python3
"""Podcast cover generator — I Learn English Here / Backpacker TT.

Pure vector: every word is converted to SVG paths, so covers look identical in
every browser and app.  Each run writes the SVG master plus raster exports.

Series:  english | backpacker | walk | teaching | guide
Formats: square   3000x3000  podcast apps (Spotify, Apple, RSS)  -> .svg + .jpg
         youtube  1280x720   YouTube thumbnail / video cover
         wide     1200x630   Facebook, X, LinkedIn, Bluesky link posts
         portrait 1080x1350  Instagram / Facebook feed post
         story    1080x1920  Reels, TikTok, Shorts, Stories covers

Examples
  # series cover only (no episode title)
  python3 podcast_covers.py walk --out covers/walk-and-talk
  # an episode, every format
  python3 podcast_covers.py walk --title "Night walk in Hanoi" --no 3 --tag Vietnam --out ep/walk-03 --formats all
  # just the social sizes for an English episode
  python3 podcast_covers.py english --title "Metro & train English" --no 2 --tag Español --formats youtube,story

Needs: python3, fonttools (pip install fonttools), rsvg-convert (sudo apt install librsvg2-bin).
JPG export also needs Pillow (pip install pillow).
"""
import argparse, os, shutil, subprocess, sys, tempfile
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

HERE = os.path.dirname(os.path.abspath(__file__))
FONTS = {k: os.path.join(HERE, "fonts", v) for k, v in {
    "anton": "Anton-Regular.ttf", "black": "FiraSans-Black.ttf",
    "bold": "FiraSans-Bold.ttf", "semi": "FiraSans-SemiBold.ttf"}.items()}
_cache = {}

# ------------------------------------------------------------------ text -> paths
def _font(n):
    if n not in _cache:
        _cache[n] = TTFont(FONTS[n])
    return _cache[n]

def tw(s, fn, size, track=0):
    f = _font(fn); cmap = f.getBestCmap(); hm = f["hmtx"]; upm = f["head"].unitsPerEm
    w = sum(hm[cmap.get(ord(c), cmap.get(ord("?")))][0] * size / upm + track for c in s)
    return w - (track if s else 0)

def text(s, fn, size, x, y, fill, anchor="middle", track=0, maxw=None):
    if maxw:
        while tw(s, fn, size, track) > maxw and size > 8:
            size -= 1
    f = _font(fn); cmap = f.getBestCmap(); gs = f.getGlyphSet(); hm = f["hmtx"]
    sc = size / f["head"].unitsPerEm; w = tw(s, fn, size, track)
    cx = x - w / 2 if anchor == "middle" else (x - w if anchor == "end" else x)
    d = []
    for c in s:
        g = cmap.get(ord(c), cmap.get(ord("?")))
        pen = SVGPathPen(gs); gs[g].draw(TransformPen(pen, (sc, 0, 0, -sc, cx, y)))
        d.append(pen.getCommands()); cx += hm[g][0] * sc + track
    return f'<path fill="{fill}" d="{" ".join(d)}"/>'

def wrap(s, fn, size, maxw, maxlines=3):
    """Shrink + wrap s into <= maxlines lines that each fit maxw. Returns (lines, size)."""
    words = s.split()
    while size > 10:
        lines, cur = [], ""
        for w in words:
            t = (cur + " " + w).strip()
            if tw(t, fn, size) <= maxw or not cur:
                cur = t
            else:
                lines.append(cur); cur = w
        lines.append(cur)
        if len(lines) <= maxlines and all(tw(l, fn, size) <= maxw for l in lines):
            return lines, size
        size -= 2
    return [s], size

def textblock(s, fn, size, x, y, fill, maxw, maxlines=3, lh=1.08, anchor="middle"):
    lines, size = wrap(s, fn, size, maxw, maxlines)
    return "".join(text(l, fn, size, x, y + i * size * lh, fill, anchor) for i, l in enumerate(lines)), len(lines) * size * lh

def badge(cx, y, label, bg, fg, size=30):
    w = tw(label, "bold", size, 3) + 56
    return (f'<rect x="{cx-w/2}" y="{y}" width="{w}" height="{size*1.8}" rx="{size*.9}" fill="{bg}"/>'
            + text(label, "bold", size, cx, y + size * 1.27, fg, track=3))

def mic(cx, cy, s, body="#FFFFFF", grille="#132A2E"):
    return (f'<g transform="translate({cx} {cy}) scale({s})">'
            f'<rect x="-26" y="-70" width="52" height="88" rx="26" fill="{body}"/>'
            f'<path d="M-14 -46h28M-14 -32h28M-14 -18h28" stroke="{grille}" stroke-width="5" stroke-linecap="round" opacity=".35"/>'
            f'<path d="M-44 -6a44 44 0 0 0 88 0" fill="none" stroke="{body}" stroke-width="9" stroke-linecap="round"/>'
            f'<path d="M0 38v26M-24 66h48" stroke="{body}" stroke-width="9" stroke-linecap="round"/></g>')

# ------------------------------------------------------------------ series art (1000x1000)
def art_english(title=None, no=None, tag=None):
    teal, dark, mint, sun = "#1F7A6C", "#132A2E", "#BFE8DF", "#F4B942"
    b = [f'<defs><linearGradient id="ge" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#249483"/><stop offset="1" stop-color="{dark}"/></linearGradient></defs>',
         '<rect width="1000" height="1000" fill="url(#ge)"/>',
         *[f'<circle cx="500" cy="380" r="{r}" fill="none" stroke="{mint}" stroke-width="6" opacity="{o}"/>' for r, o in ((150, .35), (205, .22), (260, .12))],
         '<path d="M150 170h230a40 40 0 0 1 40 40v90a40 40 0 0 1-40 40H230l-50 45 8-45h-38a40 40 0 0 1-40-40v-90a40 40 0 0 1 40-40z" fill="#FFFFFF"/>',
         text("Hello!", "black", 64, 265, 282, teal),
         f'<path d="M620 120h220a40 40 0 0 1 40 40v90a40 40 0 0 1-40 40h-38l8 45-50-45H620a40 40 0 0 1-40-40v-90a40 40 0 0 1 40-40z" fill="{sun}"/>',
         text("Cheers!", "black", 60, 730, 230, dark),
         f'<circle cx="500" cy="380" r="110" fill="{teal}" stroke="#FFFFFF" stroke-width="8"/>', mic(500, 385, 1.05)]
    if title:
        tb, _ = textblock(title.upper(), "anton", 92, 500, 700, "#FFFFFF", 880, 2)
        b += [badge(500, 555, f"EPISODE {no}" + (f" · {tag.upper()}" if tag else ""), sun, dark), tb]
    else:
        b += [text("REAL BRITISH ENGLISH", "anton", 112, 500, 650, "#FFFFFF", maxw=880),
              text("FREE PODCAST IN YOUR LANGUAGE", "bold", 40, 500, 715, mint, track=4, maxw=860)]
    b += [f'<rect x="0" y="830" width="1000" height="170" fill="{dark}" opacity=".85"/>',
          text("I LEARN ENGLISH HERE", "black", 52, 500, 905, "#FFFFFF", track=3),
          text("ilearnenglishhere.academy  ·  with Tony", "semi", 32, 500, 958, sun)]
    return "".join(b)

def _street_scene():
    sun, cream = "#F4B942", "#FFF4E0"
    return "".join([
        '<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2B5876"/><stop offset=".55" stop-color="#E8664A"/><stop offset="1" stop-color="#F4B942"/></linearGradient></defs>',
        '<rect width="1000" height="1000" fill="url(#sky)"/>',
        f'<circle cx="500" cy="420" r="150" fill="{cream}" opacity=".9"/>',
        '<path d="M0 560 L0 470 L70 470 L70 430 L120 430 L120 500 L170 500 L170 400 L190 380 L210 400 L210 500 L260 500 L260 455 L330 455 L330 520 L380 520 L380 560 Z" fill="#7A2E3B" opacity=".75"/>',
        '<path d="M620 560 L620 470 L660 470 L700 400 L740 470 L780 470 L780 430 L840 430 L840 490 L900 490 L900 445 L1000 445 L1000 560 Z" fill="#7A2E3B" opacity=".75"/>',
        '<path d="M880 560 V360" stroke="#3A1E28" stroke-width="12"/><path d="M880 360 q-70 -10 -110 40 M880 360 q70 -10 110 40 M880 360 q-40 -50 -100 -40 M880 360 q40 -50 100 -40" stroke="#3A1E28" stroke-width="14" fill="none" stroke-linecap="round"/>',
        '<path d="M0 560 H1000 V1000 H0 Z" fill="#3A1E28"/><path d="M420 560 L580 560 L800 1000 L200 1000 Z" fill="#5A2F3A"/>',
        *[f'<path d="M{500-w} {y} h{2*w} l{w*0.25} {h} h-{2.5*w} z" fill="{sun}" opacity=".85"/>' for w, y, h in ((6, 590, 18), (10, 640, 28), (16, 715, 42))],
        '<g fill="#132A2E" transform="translate(470 430)"><circle cx="30" cy="-60" r="26"/>'
        '<path d="M8 -30 h44 l10 80 h-18 l-6 70 l-14 0 l-2 -60 l-6 60 h-14 l-6 -70 h-14 z"/>'
        '<rect x="-2" y="-34" width="64" height="70" rx="12" fill="#E8664A"/>'
        '<path d="M58 -20 l34 -22" stroke="#132A2E" stroke-width="9" stroke-linecap="round"/><circle cx="96" cy="-45" r="11"/></g>'])

def _street_art(head, sub, title, no, tag, kind):
    dark, sun, cream = "#132A2E", "#F4B942", "#FFF4E0"
    b = [_street_scene()]
    if title:
        tb, _ = textblock(title.upper(), "anton", 84, 500, 120, cream, 900, 2, lh=1.0)
        b += [tb, badge(500, 215, f"{kind} {no}".strip() + (f" · {tag.upper()}" if tag else ""), dark, sun)]
    else:
        b += [text(head, "anton", 170, 500, 230, cream, maxw=900),
              text(sub, "bold", 34, 500, 295, dark, track=3, maxw=900)]
    b += [text("BACKPACKER TT", "black", 78, 500, 880, cream, track=6),
          text("backpackerdirectory.com", "semi", 34, 500, 945, sun)]
    return "".join(b)

def art_walk(title=None, no=None, tag=None):
    return _street_art("WALK & TALK", "REAL STREETS · REAL STORIES · SOUTHEAST ASIA", title, no, tag, "EPISODE")

def art_backpacker(title=None, no=None, tag=None):
    return _street_art("THE PODCAST", "TRAVEL STORIES · GUIDES · DEBATES", title, no, tag, "EPISODE")

def art_guide(title=None, no=None, tag=None):
    return _street_art("KNOW BEFORE YOU GO", "HONEST TRAVEL GUIDES FROM THE ROAD", title, no, tag, "GUIDE")

def art_teaching(title=None, no=None, tag=None):
    board, chalk, wood, red, gold = "#1E3B34", "#F2F0E6", "#8B5A2B", "#C8323A", "#F4B942"
    b = [f'<rect width="1000" height="1000" fill="{red}"/>',
         *[f'<g transform="translate({x} 0)"><path d="M0 0 V{l}" stroke="{gold}" stroke-width="4"/>'
           f'<ellipse cx="0" cy="{l+42}" rx="38" ry="48" fill="{gold}"/>'
           f'<path d="M-38 {l+42} h76 M-30 {l+15} h60 M-30 {l+70} h60" stroke="{red}" stroke-width="4" opacity=".6"/>'
           f'<path d="M0 {l+90} v28" stroke="{gold}" stroke-width="5"/></g>' for x, l in ((90, 40), (910, 40), (190, 10), (810, 10))],
         f'<rect x="120" y="230" width="760" height="470" rx="18" fill="{wood}"/><rect x="145" y="255" width="710" height="420" rx="8" fill="{board}"/>',
         f'<path d="M500 300 L640 400 Q500 430 360 400 Z" fill="{chalk}" opacity=".95"/>',
         *[f'<path d="M500 300 L{x} {408 + (abs(x-500)//-20)}" stroke="{board}" stroke-width="2" opacity=".25"/>' for x in (410, 455, 545, 590)],
         text("A, B, C...  Xin chào!", "semi", 38, 500, 655, chalk, maxw=640)]
    if title:
        tb, _ = textblock(title.upper(), "anton", 66, 500, 560, chalk, 650, 2, lh=1.0)
        b += [badge(500, 440, f"EPISODE {no}" + (f" · {tag.upper()}" if tag else ""), gold, board), tb]
    else:
        b += [text("TEACHING ABROAD", "anton", 104, 500, 530, chalk, maxw=650),
              text("MY VIETNAM STORY", "black", 54, 500, 600, gold, track=6, maxw=650)]
    b += [f'<rect x="300" y="690" width="400" height="16" rx="4" fill="{wood}"/><rect x="340" y="680" width="60" height="12" rx="3" fill="{chalk}"/>',
          text("TONY · BACKPACKER TT", "black", 56, 500, 860, chalk, track=4),
          text("ilearnenglishhere.academy", "semi", 34, 500, 925, gold)]
    return "".join(b)

SERIES = {
    #            art function    bg          accent     ink        show name                                  url
    "english":   (art_english,   "#132A2E", "#F4B942", "#FFFFFF", "I Learn English Here Podcast",             "ilearnenglishhere.academy/podcast"),
    "backpacker":(art_backpacker,"#3A1E28", "#F4B942", "#FFF4E0", "Backpacker TT Podcast",                    "backpackerdirectory.com"),
    "walk":      (art_walk,      "#3A1E28", "#F4B942", "#FFF4E0", "Walk & Talk with Backpacker TT",           "backpackerdirectory.com"),
    "guide":     (art_guide,     "#3A1E28", "#F4B942", "#FFF4E0", "Backpacker TT · Know Before You Go",       "backpackerdirectory.com"),
    "teaching":  (art_teaching,  "#C8323A", "#F4B942", "#F2F0E6", "Teaching Abroad: My Vietnam Story",        "ilearnenglishhere.academy/podcast"),
}

def svgdoc(w, h, body, title):
    t = title.replace("&", "&amp;").replace('"', "&quot;")
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" role="img" '
            f'aria-label="{t}"><title>{t}</title>{body}</svg>')

def nested(art, x, y, size):
    return f'<svg x="{x}" y="{y}" width="{size}" height="{size}" viewBox="0 0 1000 1000">{art}</svg>'

# ------------------------------------------------------------------ social layouts
def layout(fmt, series, title, no, tag):
    fn, bg, acc, ink, show, url = SERIES[series]
    label = title or show
    if fmt == "square":
        return 1000, 1000, fn(title, no, tag)
    art = fn()  # social formats: plain series art, the episode title goes in the text panel
    if fmt in ("youtube", "wide"):
        W, H = (1280, 720) if fmt == "youtube" else (1200, 630)
        px = H + 50; pw = W - px - 50
        tb, th = textblock(label.upper(), "anton", 96, px, 0, ink, pw, 3, anchor="start")
        top = (H - th - 150) / 2 + 80
        body = [f'<rect width="{W}" height="{H}" fill="{bg}"/>', nested(art, 0, 0, H),
                f'<rect x="{H}" y="0" width="10" height="{H}" fill="{acc}"/>',
                text((f"EPISODE {no}" if no else "NEW PODCAST") + (f" · {tag.upper()}" if tag else ""), "bold", 30, px, top - 85, acc, "start", 3, pw),
                f'<g transform="translate(0 {top + 50})">{tb}</g>',
                text(show, "semi", 34, px, top + th + 70, ink, "start", maxw=pw),
                text("LISTEN FREE · " + url, "bold", 28, px, top + th + 115, acc, "start", 1, pw)]
        return W, H, "".join(body)
    if fmt in ("portrait", "story"):
        W, H = (1080, 1350) if fmt == "portrait" else (1080, 1920)
        if fmt == "portrait":
            art_y, art_s = 0, 1080
            body = [f'<rect width="{W}" height="{H}" fill="{bg}"/>', nested(fn(title, no, tag), 0, art_y, art_s),
                    f'<rect x="0" y="1080" width="{W}" height="10" fill="{acc}"/>',
                    text("LISTEN FREE ON SPOTIFY & PODCAST APPS", "bold", 34, 540, 1170, ink, track=2, maxw=980),
                    text(url, "semi", 38, 540, 1240, acc, maxw=980)]
        else:
            tb, th = textblock(label.upper(), "anton", 120, 540, 0, ink, 980, 3)
            body = [f'<rect width="{W}" height="{H}" fill="{bg}"/>',
                    text((f"EPISODE {no}" if no else "NEW PODCAST") + (f" · {tag.upper()}" if tag else ""), "bold", 40, 540, 200, acc, track=3, maxw=980),
                    f'<g transform="translate(0 {320})">{tb}</g>',
                    nested(art, 60, 600, 960),
                    text("LISTEN FREE", "anton", 96, 540, 1700, ink),
                    text(url, "semi", 42, 540, 1775, acc, maxw=980)]
        return W, H, "".join(body)
    raise ValueError(fmt)

SIZES = {"square": 3000, "youtube": 1280, "wide": 1200, "portrait": 1080, "story": 1080}

def render(series, title, no, tag, out, formats):
    os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
    made = []
    for fmt in formats:
        w, h, body = layout(fmt, series, title, no, tag)
        doc = svgdoc(w, h, body, title or SERIES[series][4])
        stem = out if fmt == "square" else f"{out}-{fmt}"
        if fmt == "square":
            open(stem + ".svg", "w").write(doc); made.append(stem + ".svg")
        with tempfile.NamedTemporaryFile("w", suffix=".svg", delete=False) as t:
            t.write(doc)
        png = stem + ".png"
        if shutil.which("rsvg-convert"):
            subprocess.run(["rsvg-convert", "-w", str(SIZES[fmt]), "-b", "white", t.name, "-o", png], check=True)
        else:  # fallback: pip install cairosvg
            import cairosvg
            cairosvg.svg2png(url=t.name, write_to=png, output_width=SIZES[fmt], background_color="white")
        os.unlink(t.name)
        try:
            from PIL import Image
            jpg = stem + (f"-{SIZES[fmt]}" if fmt == "square" else "") + ".jpg"
            Image.open(png).convert("RGB").save(jpg, quality=88, optimize=True, progressive=True)
            os.unlink(png); made.append(jpg)
        except ImportError:
            made.append(png)
    return made

if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("series", choices=SERIES)
    ap.add_argument("--title"); ap.add_argument("--no"); ap.add_argument("--tag")
    ap.add_argument("--out", default="cover")
    ap.add_argument("--formats", default="square", help="comma list or 'all': " + ",".join(SIZES))
    a = ap.parse_args()
    fmts = list(SIZES) if a.formats == "all" else a.formats.split(",")
    for p in render(a.series, a.title, a.no, a.tag, a.out, fmts):
        print(p)
