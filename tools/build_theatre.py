#!/usr/bin/env python3
"""Build the I Learn English Here Cinema library (videos.json).

Reads theatre/sources.json + theatre/manual.json + the site's own Shorts (assets/social/batch_*.json),
pulls the newest videos from Tony's channels (YouTube RSS, Vimeo RSS, Dailymotion API),
merges them with the previous library (so the library only grows) and writes videos.json.

Standard library only. Runs in the GitHub Action .github/workflows/cinema.yml.
Optional: set the YT_API_KEY secret to pull a channel's FULL back catalogue, not just the newest 15.

Usage: python3 tools/build_theatre.py --prev data/videos.json --out data/videos.json
"""
import argparse, glob, json, os, re, sys, urllib.parse, urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timedelta, timezone

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = {"User-Agent": "Mozilla/5.0 (ILEH Cinema builder; +https://ilearnenglishhere.academy)", "Accept-Language": "en-GB,en;q=0.8"}
TODAY = (datetime.now(timezone.utc) + timedelta(hours=7)).date().isoformat()  # Phnom Penh date
LOG = []


def log(*a):
    LOG.append(" ".join(str(x) for x in a)); print(*a, file=sys.stderr)


def get(url, timeout=30):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf-8", "replace")


def get_json(url):
    return json.loads(get(url))


# ---------- language + topic detection ----------
def detect_lang(text, default="en"):
    t = text or ""
    if re.search(r"[Ѐ-ӿ]", t): return "ru"
    if re.search(r"[ऀ-ॿ]", t): return "hi"
    if re.search(r"[ঀ-৿]", t): return "bn"
    if re.search(r"[぀-ヿ]", t): return "ja"
    if re.search(r"[가-힯]", t): return "ko"
    if re.search(r"[一-鿿]", t): return "zh"
    if re.search(r"[฀-๿]", t): return "th"
    if re.search(r"[ក-៿]", t): return "km"
    if re.search(r"[؀-ۿ]", t): return "ur" if re.search(r"[ٹڈڑںےۓ]", t) else "ar"
    low = " " + t.lower() + " "
    if re.search(r"[ăơưđ]|[ạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]", low): return "vi"
    if re.search(r"ção|ções|inglês| você | não |aprender inglês|português", low): return "pt"
    if re.search(r"[¿¡ñ]| inglés | el | los | las | para | aprende|español", low): return "es"
    if re.search(r"bahasa inggris|belajar|bahasa indonesia", low): return "id"
    if re.search(r" anglais | apprendre |français", low): return "fr"
    if re.search(r" englisch | lernen |deutsch", low): return "de"
    return default


TOPICS = [
    ("slang", r"slang|innit|mate|cheeky|faff|knackered|chuffed|gutted|quid|fiver|tenner|cheerio|lovely|proper|sorted|brew|banter|dodgy|grub"),
    ("grammar", r"grammar|tense|present perfect|past simple|verb|preposition|article|conditional|passive|adjective|adverb"),
    ("vocabulary", r"vocabulary|words|phrases|idiom|expression|ways to say"),
    ("pronunciation", r"pronunciation|pronounce|accent|sounds? like|brummie|cockney|scouse|geordie"),
    ("speaking", r"speaking|conversation|small talk|say it|how to talk"),
    ("travel", r"travel|backpack|hostel|walk|city|street|train|bus|airport|market|beach|temple|vietnam|cambodia|thailand|laos|saigon|hanoi|phnom penh|siem reap|bangkok|chiang mai|barcelona|spain|portugal"),
    ("food", r"food|eat|restaurant|cafe|coffee|breakfast|lunch|dinner|street food|vegan|cook"),
    ("money", r"money|price|cost|budget|cheap|expensive|pay|£|\$|dollar|riel|dong|baht"),
    ("british culture", r"british|britain|england|uk|london|birmingham|queen|king|royal|tea"),
]


def topics(text):
    low = (text or "").lower()
    return [name for name, rx in TOPICS if re.search(rx, low)]


def yt_family_safe(vid):
    """False if YouTube marks the video age-restricted / not family-safe, or it can't be embedded. None if unknown."""
    try:
        html = get("https://www.youtube.com/watch?v=%s&hl=en&gl=GB&has_verified=0" % vid)
    except Exception:
        return None
    if '"isFamilySafe":false' in html or "Sign in to confirm your age" in html or '"ytRating":"ytAgeRestricted"' in html: return False
    if '"playableInEmbed":false' in html: return False
    if '"isFamilySafe":true' in html: return True
    return None


def safe(text, words):
    low = " " + (text or "").lower() + " "
    return not any(w in low for w in words)


# ---------- sources ----------
YT_NS = {"a": "http://www.w3.org/2005/Atom", "yt": "http://www.youtube.com/xml/schemas/2015", "media": "http://search.yahoo.com/mrss/"}


def yt_channel_id(src):
    if src.get("channel_id"): return src["channel_id"]
    html = get("https://www.youtube.com/@" + src["handle"])
    for rx in (r'<link rel="canonical" href="https://www\.youtube\.com/channel/(UC[\w-]{22})"', r'"externalId":"(UC[\w-]{22})"', r'"channelId":"(UC[\w-]{22})"', r'channel/(UC[\w-]{22})'):
        m = re.search(rx, html)
        if m: return m.group(1)
    raise RuntimeError("could not find channel id for @" + src["handle"])


def yt_entry(vid, title, desc, date, thumb, src, short=None):
    return {"uid": "youtube:" + vid, "src": "youtube", "vid": vid, "url": "https://www.youtube.com/watch?v=" + vid,
            "title": title, "desc": (desc or "")[:400], "date": (date or "")[:10], "thumb": thumb or "https://i.ytimg.com/vi/%s/hqdefault.jpg" % vid,
            "channel": src["label"], "kind": src.get("kind", "learn"), "short": bool(short) if short is not None else ("#short" in (title + " " + (desc or "")).lower())}


def yt_rss(url, src):
    root = ET.fromstring(get(url))
    out = []
    for e in root.findall("a:entry", YT_NS):
        vid = e.findtext("yt:videoId", "", YT_NS)
        title = e.findtext("a:title", "", YT_NS)
        link = (e.find("a:link", YT_NS).get("href") if e.find("a:link", YT_NS) is not None else "")
        g = e.find("media:group", YT_NS)
        desc = g.findtext("media:description", "", YT_NS) if g is not None else ""
        th = g.find("media:thumbnail", YT_NS) if g is not None else None
        out.append(yt_entry(vid, title, desc, e.findtext("a:published", "", YT_NS), th.get("url") if th is not None else None, src, short=("/shorts/" in link) or None))
    return out


def yt_api_all(channel_id, src, key):
    out, token = [], ""
    uploads = "UU" + channel_id[2:]
    for _ in range(40):
        j = get_json("https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,status&maxResults=50&playlistId=%s&key=%s%s" % (uploads, key, "&pageToken=" + token if token else ""))
        for it in j.get("items", []):
            sn = it["snippet"]
            if it.get("status", {}).get("privacyStatus") not in (None, "public"): continue
            vid = sn["resourceId"]["videoId"]; th = sn.get("thumbnails", {})
            out.append(yt_entry(vid, sn["title"], sn.get("description", ""), sn.get("publishedAt"), (th.get("high") or th.get("medium") or {}).get("url"), src))
        token = j.get("nextPageToken")
        if not token: break
    return out


def vimeo_user(src):
    root = ET.fromstring(get("https://vimeo.com/%s/videos/rss" % src["user"]))
    out = []
    for it in root.iter("item"):
        link = it.findtext("link", ""); m = re.search(r"vimeo\.com/(\d+)", link)
        if not m: continue
        th = it.find("{http://search.yahoo.com/mrss/}content/{http://search.yahoo.com/mrss/}thumbnail")
        pub = it.findtext("pubDate", "")
        try: date = datetime.strptime(pub[:25].strip(), "%a, %d %b %Y %H:%M:%S").date().isoformat()
        except Exception: date = ""
        out.append({"uid": "vimeo:" + m.group(1), "src": "vimeo", "vid": m.group(1), "url": link, "title": it.findtext("title", ""), "desc": re.sub("<[^>]+>", " ", it.findtext("description", ""))[:400],
                    "date": date, "thumb": th.get("url") if th is not None else "", "channel": src["label"], "kind": src.get("kind", "learn"), "short": False})
    return out


def dailymotion_user(src):
    j = get_json("https://api.dailymotion.com/user/%s/videos?limit=100&fields=id,title,description,thumbnail_360_url,created_time,language,duration" % urllib.parse.quote(src["user"]))
    return [{"uid": "dailymotion:" + v["id"], "src": "dailymotion", "vid": v["id"], "url": "https://www.dailymotion.com/video/" + v["id"], "title": v["title"], "desc": (v.get("description") or "")[:400],
             "date": datetime.fromtimestamp(v["created_time"], timezone.utc).date().isoformat(), "thumb": v.get("thumbnail_360_url", ""), "channel": src["label"], "kind": src.get("kind", "learn"),
             "short": (v.get("duration") or 999) <= 75, "lang": v.get("language") or None} for v in j.get("list", [])]


def site_shorts(cfg):
    """The site's own 30-second Shorts in assets/social: every <date>_<lang>_<word>.mp4 whose date has arrived."""
    caps, out = {}, []
    for path in sorted(glob.glob(os.path.join(ROOT, cfg["glob"]))):
        for it in json.load(open(path, encoding="utf-8")):
            caps[os.path.join(os.path.dirname(path), it["file"])] = it
    folder = os.path.dirname(os.path.join(ROOT, cfg["glob"]))
    for fp in sorted(glob.glob(os.path.join(folder, "*.mp4"))):
        m = re.match(r"(\d{4}-\d{2}-\d{2})_([a-z]{2})_(.+)\.mp4$", os.path.basename(fp))
        if not m or m.group(1) > TODAY: continue  # not released on socials yet
        date, lang, word = m.group(1), m.group(2), m.group(3).replace("-", " ")
        rel = os.path.relpath(fp, ROOT).replace(os.sep, "/")
        cap = re.sub(r"#\S+", "", caps.get(fp, {}).get("caption", "")).strip()
        out.append({"uid": "file:" + rel, "src": "file", "vid": rel, "file": rel, "url": "https://ilearnenglishhere.academy/" + rel,
                    "title": "“%s” — British English in 30 seconds" % word.capitalize(), "word": word.capitalize(), "desc": cap[:400], "date": date, "thumb": "",
                    "channel": cfg["label"], "kind": cfg.get("kind", "learn"), "short": True, "lang": lang, "lesson": "real-england.html"})
    return out


def parse_manual(item):
    u = item.get("url", "").strip(); v = {"title": item.get("title", ""), "desc": item.get("desc", ""), "date": item.get("date", TODAY), "kind": item.get("kind", "learn"),
                                          "channel": item.get("channel", "Tony"), "short": bool(item.get("short")), "lang": item.get("lang"), "tags": item.get("tags", []), "lesson": item.get("lesson"), "url": u, "thumb": item.get("thumb", "")}
    m = re.search(r"(?:youtu\.be/|v=|shorts/|embed/)([\w-]{11})", u)
    if m:
        v.update(src="youtube", vid=m.group(1)); v["thumb"] = v["thumb"] or "https://i.ytimg.com/vi/%s/hqdefault.jpg" % m.group(1)
        if not v["title"]:
            try: v["title"] = get_json("https://www.youtube.com/oembed?format=json&url=" + urllib.parse.quote(u))["title"]
            except Exception: pass
    elif "vimeo.com" in u and re.search(r"/(\d+)", u): v.update(src="vimeo", vid=re.search(r"/(\d+)", u).group(1))
    elif "dailymotion.com" in u or "dai.ly" in u: v.update(src="dailymotion", vid=re.search(r"(?:video/|dai\.ly/)([a-z0-9]+)", u).group(1))
    elif "rumble.com/embed/" in u: v.update(src="rumble", vid=re.search(r"embed/([\w.-]+)", u).group(1).strip("/"))
    elif "tiktok.com" in u and re.search(r"video/(\d+)", u): v.update(src="tiktok", vid=re.search(r"video/(\d+)", u).group(1))
    elif "facebook.com" in u or "fb.watch" in u: v.update(src="facebook", vid=u, embed="https://www.facebook.com/plugins/video.php?show_text=false&href=" + urllib.parse.quote(u, safe=""))
    else: return None
    if v["src"] == "vimeo" and not v["title"]:
        try:
            o = get_json("https://vimeo.com/api/oembed.json?url=" + urllib.parse.quote(u)); v["title"] = o.get("title", ""); v["thumb"] = v["thumb"] or o.get("thumbnail_url", "")
        except Exception: pass
    v["uid"] = v["src"] + ":" + v["vid"]
    return v


# ---------- main ----------
def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--prev", default=""); ap.add_argument("--out", default=os.path.join(ROOT, "theatre", "videos.json")); ap.add_argument("--offline", action="store_true")
    a = ap.parse_args()
    cfg = json.load(open(os.path.join(ROOT, "theatre", "sources.json"), encoding="utf-8"))
    words = cfg.get("safe_filter_words", [])
    lib, prev, excluded = {}, {}, {}
    if a.prev and os.path.exists(a.prev):
        try:
            prev = json.load(open(a.prev, encoding="utf-8"))
            for v in prev.get("videos", []): lib[v["uid"]] = v
            excluded = prev.get("excluded", {})
            log("previous library:", len(lib))
        except Exception as e: log("could not read previous library:", e)
    # drop entries from sources that have since been switched off
    off = {s["label"] for k in ("youtube", "vimeo_users", "dailymotion_users") for s in cfg.get(k, []) if not s.get("enabled", True)}
    lib = {k: v for k, v in lib.items() if v.get("channel") not in off}
    fresh, filtered = [], 0
    if not a.offline:
        key = os.environ.get("YT_API_KEY", "").strip()
        for s in cfg.get("youtube", []):
            if not s.get("enabled", True): continue
            try:
                cid = yt_channel_id(s); items = yt_rss("https://www.youtube.com/feeds/videos.xml?channel_id=" + cid, s)
                if key:
                    try: items += yt_api_all(cid, s, key)
                    except Exception as e: log("YouTube API failed for", s["label"], e)
                for it in items: it["_src"] = s
                fresh += items; log("YouTube", s["label"], cid, len(items))
            except Exception as e: log("YouTube FAILED", s.get("handle"), e)
        for pl in cfg.get("youtube_playlists", []):
            if not pl.get("enabled", True): continue
            try:
                items = yt_rss("https://www.youtube.com/feeds/videos.xml?playlist_id=" + pl["playlist_id"], pl)
                for it in items: it["_src"] = pl; it["playlist"] = pl.get("label")
                fresh += items; log("playlist", pl.get("label"), len(items))
            except Exception as e: log("playlist FAILED", pl.get("playlist_id"), e)
        for s in cfg.get("vimeo_users", []):
            if not s.get("enabled", True) or not s.get("user"): continue
            try:
                items = vimeo_user(s)
                for it in items: it["_src"] = s
                fresh += items; log("Vimeo", s["user"], len(items))
            except Exception as e: log("Vimeo FAILED", s.get("user"), e)
        for s in cfg.get("dailymotion_users", []):
            if not s.get("enabled", True) or not s.get("user"): continue
            try:
                items = dailymotion_user(s)
                for it in items: it["_src"] = s
                fresh += items; log("Dailymotion", s["user"], len(items))
            except Exception as e: log("Dailymotion FAILED", s.get("user"), e)
    ss = cfg.get("site_shorts", {})
    if ss.get("enabled", True):
        items = site_shorts(ss); fresh += items; log("site shorts (released):", len(items))
    try:
        for item in json.load(open(os.path.join(ROOT, "theatre", "manual.json"), encoding="utf-8")).get("videos", []):
            v = parse_manual(item)
            if v: v["manual"] = True; fresh.append(v)
    except Exception as e: log("manual.json problem:", e)

    for v in fresh:
        s = v.pop("_src", {}) or {}
        text = v.get("title", "") + " " + v.get("desc", "")
        if s.get("safe_filter") and not safe(text, words):
            filtered += 1; lib.pop(v["uid"], None); continue
        if v["uid"] in excluded:
            lib.pop(v["uid"], None); continue
        old = lib.get(v["uid"], {})
        if v.get("src") == "youtube" and not old.get("family_safe") and not a.offline:
            fs = yt_family_safe(v["vid"])
            if fs is False:
                excluded[v["uid"]] = v.get("title", "")[:80]; lib.pop(v["uid"], None); log("age-restricted / not embeddable, left out:", v["uid"]); continue
            if fs: v["family_safe"] = True
        v["lang"] = v.get("lang") or detect_lang(v.get("title", "") + " " + v.get("desc", "")[:200], s.get("lang", "en"))
        v["tags"] = sorted(set((v.get("tags") or []) + topics(text)))
        v["added"] = old.get("added") or TODAY
        lib[v["uid"]] = {k: val for k, val in v.items() if val not in (None, "", [])}
    vids = sorted(lib.values(), key=lambda x: (x.get("date", ""), x.get("uid")), reverse=True)
    same = prev.get("videos") == vids
    out = {"updated": prev.get("updated") if same else datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), "count": len(vids), "filtered_for_family_safety": filtered, "excluded": excluded, "log": prev.get("log", []) if same else LOG[-30:], "videos": vids}
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    json.dump(out, open(a.out, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    log("wrote", a.out, len(vids), "videos;", filtered, "left out by the family-safety filter")


if __name__ == "__main__":
    main()
