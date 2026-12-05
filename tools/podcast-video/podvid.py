"""Turn podcast episodes into videos: full 16:9 YouTube episode + 9:16 Shorts/Reels/TikTok clips.
Vector frame (SVG -> rsvg-convert) + live waveform + burned-in captions from the checked transcripts.
usage: python3 podvid.py EPISODE_ID [--full] [--clips "m:ss-m:ss,..."]"""
import json, os, re, subprocess, sys, textwrap, html
R = os.path.abspath(os.path.join(os.path.dirname(__file__), "../..")) + "/"
OUT = os.environ.get("PODVID_OUT", "videos/")
os.makedirs(OUT, exist_ok=True)
SERIES = {"english": "I Learn English Here · Podcast", "teaching": "Teaching Abroad: My Vietnam Story",
          "walk": "Walk & Talk with Backpacker TT", "GUIDE": "Backpacker TT · Know Before You Go"}

def sec(t): m, s = t.split(":"); return int(m) * 60 + int(s)
def ts(x): h = int(x // 3600); m = int(x % 3600 // 60); s = x % 60; return f"{h}:{m:02d}:{s:05.2f}"

def cover_inner(path):
    s = open(path).read()
    s = re.sub(r"<\?xml.*?\?>", "", s)
    s = re.sub(r"<title>.*?</title>", "", s, flags=re.S)
    return s

def frame(ep, L, vertical, path):
    cov = cover_inner(R + ep["cover"])
    title = L.get("short") or ep["title"]
    series = SERIES.get(ep["series"], "Podcast")
    lang_note = "With Spanish help" if ep["lang"] == "es" else "Real English · Real stories"
    e = html.escape
    if not vertical:
        W, H = 1920, 1080
        lines = textwrap.wrap(title, 24)[:4]
        tl = "".join(f'<text x="1000" y="{250 + i*78}" font-family="Fira Sans" font-weight="700" font-size="66" fill="#fff">{e(t)}</text>' for i, t in enumerate(lines))
        svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#173a3f"/><stop offset="1" stop-color="#0d1f22"/></linearGradient></defs>
<rect width="{W}" height="{H}" fill="url(#g)"/>
<rect x="80" y="110" width="860" height="860" rx="40" fill="#000" opacity=".35"/>
<svg x="70" y="100" width="860" height="860" viewBox="0 0 1000 1000">{cov}</svg>
<text x="1000" y="160" font-family="Fira Sans" font-weight="700" font-size="34" fill="#F4B942" letter-spacing="2">{e(series.upper())}</text>
{tl}
<rect x="1000" y="1000" width="860" height="2" fill="#2f5a5f"/>
<text x="1000" y="1045" font-family="Fira Sans" font-weight="600" font-size="30" fill="#bcd6d2">ilearnenglishhere.academy · YouTube: Backpacker TT</text>
<text x="1000" y="{250 + len(lines)*78 + 10}" font-family="Fira Sans" font-weight="600" font-size="34" fill="#F4B942">{e(lang_note)}</text>
<rect x="1000" y="{250 + len(lines)*78 + 50}" width="640" height="64" rx="32" fill="#1f7a6c"/>
<text x="1030" y="{250 + len(lines)*78 + 93}" font-family="Fira Sans" font-weight="700" font-size="30" fill="#fff">Free lesson for this episode → link below</text>
</svg>'''
    else:
        W, H = 1080, 1920
        lines = textwrap.wrap(title, 22)[:3]
        tl = "".join(f'<text x="540" y="{1140 + i*76}" text-anchor="middle" font-family="Fira Sans" font-weight="700" font-size="64" fill="#fff">{e(t)}</text>' for i, t in enumerate(lines))
        svg = f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#173a3f"/><stop offset="1" stop-color="#0d1f22"/></linearGradient></defs>
<rect width="{W}" height="{H}" fill="url(#g)"/>
<text x="540" y="120" text-anchor="middle" font-family="Fira Sans" font-weight="700" font-size="36" fill="#F4B942" letter-spacing="2">{e(series.upper())}</text>
<svg x="165" y="170" width="750" height="750" viewBox="0 0 1000 1000">{cov}</svg>
{tl}
<rect x="90" y="1800" width="900" height="2" fill="#2f5a5f"/>
<text x="540" y="1860" text-anchor="middle" font-family="Fira Sans" font-weight="700" font-size="38" fill="#bcd6d2">Full episode + free lesson: ilearnenglishhere.academy</text>
</svg>'''
    open(path + ".svg", "w").write(svg)
    subprocess.run(["rsvg-convert", "-w", str(W), "-h", str(H), "-o", path + ".png", path + ".svg"], check=True)

def ass(tx, t0, t1, vertical, path, dur):
    if not vertical:
        hdr = "PlayResX: 1920\nPlayResY: 1080"
        style = "Style: C,Fira Sans,50,&H00FFFFFF,&H00FFFFFF,&H00221A13,&HB4000000,1,0,0,0,100,100,0,0,3,14,0,1,1000,60,120,1"
    else:
        hdr = "PlayResX: 1080\nPlayResY: 1920"
        style = "Style: C,Fira Sans,64,&H00FFFFFF,&H00FFFFFF,&H00221A13,&HB4000000,1,0,0,0,100,100,0,0,3,16,0,8,80,80,1390,1"
    out = [f"[Script Info]\nScriptType: v4.00+\n{hdr}\nWrapStyle: 0\n\n[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n{style}\n\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text"]
    for i, (s, text) in enumerate(tx):
        e = tx[i + 1][0] if i + 1 < len(tx) else dur
        if e <= t0 or s >= t1: continue
        a, b = max(s, t0) - t0, min(e, t1) - t0
        out.append(f"Dialogue: 0,{ts(a)},{ts(b - 0.05)},C,,0,0,0,,{text.replace('{', '(').replace('}', ')')}")
    open(path, "w").write("\n".join(out) + "\n")

def render(ep, L, tx, t0, t1, vertical, name):
    base = OUT + name
    frame(ep, L, vertical, base + "-frame")
    dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", R + ep["audio"]], capture_output=True, text=True).stdout)
    t1 = min(t1, dur)
    ass(tx, t0, t1, vertical, base + ".ass", dur)
    if vertical:
        wv = "[1:a]showwaves=s=900x150:mode=cline:scale=sqrt:colors=white:draw=full:rate=25,format=rgba,lutrgb=r=val*0.957:g=val*0.725:b=val*0.259[w];[0:v][w]overlay=90:1230:format=rgb[v0]"
    else:
        wv = "[1:a]showwaves=s=860x170:mode=cline:scale=sqrt:colors=white:draw=full:rate=25,format=rgba,lutrgb=r=val*0.957:g=val*0.725:b=val*0.259[w];[0:v][w]overlay=1000:620:format=rgb[v0]"
    fc = wv + f";[v0]ass={base}.ass:fontsdir={R}tools/podcast-covers/fonts[v]"
    cmd = ["ffmpeg", "-y", "-nostdin", "-loglevel", "error", "-loop", "1", "-framerate", "25", "-i", base + "-frame.png",
           "-ss", str(t0), "-t", str(t1 - t0), "-i", R + ep["audio"], "-filter_complex", fc, "-map", "[v]", "-map", "1:a",
           "-c:v", "libx264", "-preset", "veryfast", "-tune", "stillimage", "-crf", "23", "-pix_fmt", "yuv420p", "-r", "25",
           "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", base + ".mp4"]
    subprocess.run(cmd, check=True)
    for f in (base + "-frame.svg", base + ".ass"): os.remove(f)
    print("made", name + ".mp4", flush=True)

if __name__ == "__main__":
    eid = sys.argv[1]
    eps = {e["id"]: e for e in json.load(open(R + "podcast/episodes.json"))["episodes"]}
    L = json.load(open(R + "podcast/lessons.json"))["lessons"].get(eid, {})
    ep = eps[eid]; tx = json.load(open(R + f"podcast/transcripts/{eid}.json"))
    if "--full" in sys.argv:
        render(ep, L, tx, 0, 99999, False, f"{eid}-youtube-full")
    if "--clips" in sys.argv:
        for k, rg in enumerate(sys.argv[sys.argv.index("--clips") + 1].split(",")):
            a, b = rg.split("-"); render(ep, L, tx, sec(a), sec(b), True, f"{eid}-short-{k+1}")
