#!/usr/bin/env python3
"""Original background music v2 — many STYLES, all pure synthesis (Tony owns it; never register in Content ID).
Usage: python3 make_music_v2.py OUTDIR [count] [seconds] [style]
Styles: lofi, chillhouse, acoustic, reggae, ambient, funk, cinematic, bossa, chiptune, afrobeat
Files: tt_<style>_<seed>_<bpm>bpm.mp3  (the style in the name lets pick_music.py choose by mood)
Each track has its own key, tempo, chord progression, melody, instrument set, swing and arrangement
(intro / A / B / outro), so no two tracks sound alike. 44.1 kHz stereo, normalised, faded ends.
"""
import sys, os, wave, random, subprocess, shutil
import numpy as np

SR = 44100
MAJOR = [0, 2, 4, 5, 7, 9, 11]
MINOR = [0, 2, 3, 5, 7, 8, 10]
DORIAN = [0, 2, 3, 5, 7, 9, 10]
STYLES = {
    #  name        bpm range   scale  progressions (scale degrees)             swing  drums    lead       pad
    "lofi":       ((70, 88),  MAJOR, [[1, 5, 6, 4], [2, 5, 1, 6], [4, 3, 2, 1], [6, 4, 1, 5]], .18, "lofi",    "rhodes",  "rhodes"),
    "chillhouse": ((116, 124), MINOR, [[1, 6, 3, 7], [1, 4, 6, 5], [6, 4, 1, 5]],               .0, "house",    "pluck",   "pad"),
    "acoustic":   ((92, 112), MAJOR, [[1, 5, 6, 4], [1, 4, 5, 4], [6, 4, 1, 5], [1, 6, 4, 5]], .08, "light",   "guitar",  "guitar"),
    "reggae":     ((70, 80),  MAJOR, [[1, 4, 5, 4], [1, 6, 4, 5], [2, 5, 1, 1]],               .1, "onedrop",  "organ",   "skank"),
    "ambient":    ((60, 72),  MAJOR, [[1, 4, 6, 5], [4, 1, 5, 6], [1, 3, 4, 4]],               .0, "none",     "bell",    "pad"),
    "funk":       ((98, 112), DORIAN, [[1, 4, 1, 4], [1, 1, 4, 5], [1, 7, 4, 1]],              .12, "funk",    "clav",    "clav"),
    "cinematic":  ((84, 96),  MINOR, [[1, 6, 3, 7], [6, 4, 1, 5], [1, 4, 6, 5]],               .0, "taiko",    "strings", "strings"),
    "bossa":      ((120, 136), MAJOR, [[2, 5, 1, 6], [1, 6, 2, 5], [4, 3, 2, 1]],              .1, "bossa",    "flute",   "guitar"),
    "chiptune":   ((128, 150), MAJOR, [[1, 5, 6, 4], [6, 4, 1, 5], [1, 4, 5, 5]],              .0, "chip",     "square",  "arp"),
    "afrobeat":   ((100, 112), MINOR, [[1, 4, 1, 5], [6, 4, 1, 5], [1, 7, 6, 7]],              .15, "afro",    "marimba", "pad"),
}


def mtof(m): return 440.0 * 2 ** ((m - 69) / 12)


def env(n, a=.005, d=.25, s=0., r=.05):
    t = np.arange(n) / SR
    e = np.minimum(t / max(a, 1e-4), 1.0) * (s + (1 - s) * np.exp(-t / d))
    rn = int(r * SR)
    if rn and n > rn: e[-rn:] *= np.linspace(1, 0, rn)
    return e


def osc(freq, n, kind, rng=None):
    t = np.arange(n) / SR
    ph = 2 * np.pi * freq * t
    if kind == "sine": return np.sin(ph)
    if kind == "tri": return 2 * np.abs(2 * ((freq * t) % 1) - 1) - 1
    if kind == "square": return np.sign(np.sin(ph)) * .5
    if kind == "pulse": return np.where((freq * t) % 1 < .25, .5, -.5)
    if kind == "rhodes":  # FM-ish electric piano
        return np.sin(ph + 1.2 * np.exp(-t * 6) * np.sin(ph * 1.0)) * .8 + .15 * np.sin(ph * 2)
    if kind == "bell": return np.sin(ph + 2.0 * np.exp(-t * 3) * np.sin(ph * 3.5)) * .7
    if kind == "marimba": return np.sin(ph) * .8 + .3 * np.sin(ph * 4) * np.exp(-t * 25)
    if kind == "organ": return (np.sin(ph) + .5 * np.sin(ph * 2) + .3 * np.sin(ph * 3) + .2 * np.sin(ph * 4)) * .45
    if kind == "flute": return (np.sin(ph) + .1 * np.sin(ph * 2)) * (1 + .03 * np.sin(2 * np.pi * 5 * t)) + (rng.standard_normal(n) * .03 if rng is not None else 0)
    if kind == "clav":
        out = sum(np.sin(ph * k) / k * (.7 ** k) for k in range(1, 8)); return out * .7
    if kind == "strings":  # detuned saws, soft
        out = np.zeros(n)
        for det in (-.004, 0, .005):
            out += sum(np.sin(2 * np.pi * freq * (1 + det) * k * t) / k for k in range(1, 7))
        return out * .18
    if kind == "guitar":  # Karplus-Strong pluck
        p = max(2, int(SR / freq)); buf = (rng.uniform(-1, 1, p) if rng is not None else np.random.uniform(-1, 1, p))
        out = np.zeros(n)
        for i in range(n):
            out[i] = buf[i % p]
            buf[i % p] = .996 * .5 * (buf[i % p] + buf[(i + 1) % p])
        return out
    # saw / pluck
    return sum(np.sin(ph * k) / k for k in range(1, 9)) * .5


def lowpass(x, alpha):
    y = np.empty_like(x); acc = 0.
    for i in range(len(x)):
        acc += alpha * (x[i] - acc); y[i] = acc
    return y


def kick(n, rng):
    t = np.arange(n) / SR
    return np.sin(2 * np.pi * np.cumsum(48 + 100 * np.exp(-t * 32)) / SR) * np.exp(-t * 8)


def noise(n, decay, rng, hp=True):
    x = rng.standard_normal(n)
    if hp: x = np.diff(np.concatenate([[0], x]))
    return x * np.exp(-np.arange(n) / SR * decay)


def drum_hits(style, beat, rng):
    """Return list of (time_in_bar_beats, kind) for one bar."""
    if style == "lofi": return [(0, "k"), (1.5, "k"), (2.5, "k"), (1, "s"), (3, "s")] + [(i / 2, "h") for i in range(8)]
    if style == "house": return [(i, "k") for i in range(4)] + [(1, "c"), (3, "c")] + [(i + .5, "o") for i in range(4)] + [(i / 4, "h") for i in range(16) if i % 2]
    if style == "light": return [(0, "k"), (2, "k"), (1, "r"), (3, "r")] + [(i / 2, "sh") for i in range(8)]
    if style == "onedrop": return [(2, "k"), (2, "rim")] + [(i / 2 + .25, "h") for i in range(8)]
    if style == "funk": return [(0, "k"), (.75, "k"), (2.5, "k"), (1, "s"), (3, "s"), (3.75, "s")] + [(i / 4, "h") for i in range(16)]
    if style == "taiko": return [(0, "t"), (1.5, "t"), (2, "t"), (3, "t"), (3.5, "t")]
    if style == "bossa": return [(0, "k"), (1.5, "k"), (2, "k"), (3.5, "k"), (0, "rim"), (.75, "rim"), (1.5, "rim"), (2.5, "rim"), (3.25, "rim")] + [(i / 2, "sh") for i in range(8)]
    if style == "chip": return [(0, "k"), (2, "k"), (2.5, "k"), (1, "n"), (3, "n")] + [(i / 2, "h") for i in range(8)]
    if style == "afro": return [(0, "k"), (1.5, "k"), (2.5, "k"), (1, "rim"), (2.75, "rim"), (3.5, "rim")] + [(i / 4, "sh") for i in range(16) if i % 4 != 2] + [(.5, "cow"), (2, "cow"), (3, "cow")]
    return []


def track(style, seed, secs=36):
    rng = np.random.default_rng(seed); random.seed(seed)
    (blo, bhi), scale, progs, swing, dstyle, lead_k, pad_k = STYLES[style]
    bpm = random.randint(blo, bhi); key = random.choice([55, 57, 58, 60, 62, 63, 64, 65])
    prog = random.choice(progs); beat = 60 / bpm; bar = 4 * beat
    N = int(secs * SR); L = np.zeros(N); R = np.zeros(N)

    def add(sig, start, pan=0., gain=1.):
        i = int(start * SR)
        if i >= N or i < 0: return
        sig = sig[:N - i] * gain
        L[i:i + len(sig)] += sig * (1 - pan); R[i:i + len(sig)] += sig * (1 + pan)

    def deg(d, octave=0):  # scale degree (1-based, may exceed 7) -> midi
        d -= 1; return key + scale[d % 7] + 12 * (d // 7 + octave)

    def sw(pos):  # swing offbeats
        return pos + (swing * .5 if abs((pos * 2) % 2 - 1) < 1e-6 else 0)

    nbars = int(secs / bar) + 1
    sec_len = random.choice([4, 8])
    motif = [random.choice([1, 2, 3, 5, 6, 8]) for _ in range(random.choice([5, 6, 7]))]
    rhy = sorted(random.sample([x / 2 for x in range(8)], len(motif)))
    motif_b = [m + random.choice([-1, 0, 1, 2]) for m in motif]
    for b in range(nbars):
        t0 = b * bar; chord_root = prog[b % 4]
        part = "intro" if b < 2 else ("B" if (b // sec_len) % 2 == 1 else "A")
        last = b >= nbars - 2
        tones = [deg(chord_root), deg(chord_root + 2), deg(chord_root + 4)] + ([deg(chord_root + 6)] if style in ("lofi", "bossa", "funk") else [])
        # pad / comping
        if pad_k in ("pad", "strings"):
            for m in tones:
                s = osc(mtof(m), int(bar * SR), "strings" if pad_k == "strings" else "tri", rng) * env(int(bar * SR), a=.4, d=9, s=.8, r=.3)
                add(s, t0, rng.uniform(-.4, .4), .10 if pad_k == "pad" else .14)
        elif pad_k == "skank":  # reggae offbeat chops
            for k in range(4):
                for m in tones: add(osc(mtof(m + 12), int(.12 * SR), "organ") * env(int(.12 * SR), d=.06), t0 + (k + .5) * beat, .2, .09)
        elif pad_k == "arp":
            seq = tones + tones[::-1][1:-1]
            for k in range(8): add(osc(mtof(seq[k % len(seq)] + 12), int(beat / 2 * SR), "pulse") * env(int(beat / 2 * SR), d=.08), t0 + k * beat / 2, (-.3, .3)[k % 2], .08)
        elif pad_k == "guitar":
            strum = [0, 1.5, 2, 3] if style == "acoustic" else [0, 1, 1.75, 2.5, 3.25]
            for st in strum:
                for j, m in enumerate(tones): add(osc(mtof(m), int(beat * 1.8 * SR), "guitar", rng) * env(int(beat * 1.8 * SR), d=.6), t0 + sw(st) * beat + j * .012, .25, .16)
        else:  # rhodes / clav comping
            hits = [0, 2.5] if pad_k == "rhodes" else [0, .75, 1.5, 2.25, 3, 3.5]
            for h in hits:
                ln = beat * (1.8 if pad_k == "rhodes" else .3)
                for m in tones: add(osc(mtof(m), int(ln * SR), pad_k) * env(int(ln * SR), d=.5 if pad_k == "rhodes" else .08), t0 + sw(h) * beat, -.15, .09)
        # bass
        if part != "intro" or style in ("reggae", "funk"):
            pat = {"house": [.5, 1.5, 2.5, 3.5], "funk": [0, .75, 1.5, 2, 2.75, 3.5], "onedrop": [0, 1.5, 2, 3], "bossa": [0, 1.5, 2, 3.5], "afro": [0, .75, 1.5, 2.5, 3]}.get(dstyle, [0, 2, 2.5])
            for k, p in enumerate(pat):
                m = deg(chord_root, -2) + (7 if (style in ("bossa", "funk", "afro") and k % 2) else 0)
                ln = int(beat * .9 * SR)
                add(osc(mtof(m), ln, "sine") + .3 * osc(mtof(m), ln, "tri"), t0 + sw(p) * beat, 0, .32 * env(ln, d=.3, s=.3)[0] if False else .30)
        # lead melody (A and B sections differ)
        if part != "intro" and not last and style != "ambient" or (style == "ambient" and b % 2 == 0):
            mot = motif if part == "A" else motif_b
            for m, p in zip(mot, rhy):
                if rng.random() < .15: continue
                ln = int(beat * (1.2 if style in ("ambient", "cinematic") else .45) * SR)
                kind = {"pluck": "saw", "square": "square"}.get(lead_k, lead_k)
                s = osc(mtof(deg(chord_root - 1 + m, 1 if style != "cinematic" else 0)), ln, kind, rng) * env(ln, a=.01 if kind != "strings" else .15, d=.25 if kind not in ("bell", "strings") else 1.2)
                add(s, t0 + sw(p) * beat, rng.uniform(-.3, .3), .13)
        # drums
        if dstyle != "none" and part != "intro" and not (last and b == nbars - 1):
            for p, kd in drum_hits(dstyle, beat, rng):
                t = t0 + sw(p) * beat
                if kd == "k": add(kick(int(.35 * SR), rng), t, 0, .55)
                elif kd == "t": add(kick(int(.6 * SR), rng) * .8 + noise(int(.6 * SR), 14, rng, False) * .15, t, rng.uniform(-.2, .2), .55)
                elif kd in ("s", "c", "n"): add(noise(int(.2 * SR), 22 if kd == "s" else 30, rng) * (1 if kd != "n" else .6), t, .05, .22)
                elif kd == "rim": add(np.sin(2 * np.pi * 1700 * np.arange(int(.04 * SR)) / SR) * np.exp(-np.arange(int(.04 * SR)) / SR * 90), t, .2, .14)
                elif kd == "cow": add(osc(560, int(.12 * SR), "square") * env(int(.12 * SR), d=.05), t, -.3, .06)
                elif kd == "r": add(noise(int(.15 * SR), 35, rng), t, .1, .1)
                elif kd == "o": add(noise(int(.15 * SR), 18, rng), t, -.2, .07)
                else: add(noise(int(.06 * SR), 80, rng), t, (-.25, .25)[int(p * 4) % 2], .06 if kd == "h" else .05)
    mix = np.stack([L, R], 1)
    if style == "lofi":  # warm + vinyl crackle
        mix[:, 0] = lowpass(mix[:, 0], .35); mix[:, 1] = lowpass(mix[:, 1], .35)
        crackle = (rng.random(N) > .9993) * rng.uniform(-.3, .3, N) + rng.standard_normal(N) * .004
        mix += crackle[:, None]
    fade = int(1.5 * SR); mix[:fade] *= np.linspace(0, 1, fade)[:, None]; mix[-fade * 2:] *= np.linspace(1, 0, fade * 2)[:, None]
    mix = np.tanh(mix / (np.abs(mix).max() + 1e-9) * 1.2) * .9
    return mix, bpm


def write(path, mix):
    pcm = (np.clip(mix, -1, 1) * 32767).astype(np.int16)
    with wave.open(path, "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())


def main():
    out = sys.argv[1] if len(sys.argv) > 1 else "."
    count = int(sys.argv[2]) if len(sys.argv) > 2 else 20
    secs = int(sys.argv[3]) if len(sys.argv) > 3 else 36
    only = sys.argv[4] if len(sys.argv) > 4 else None
    os.makedirs(out, exist_ok=True)
    styles = [only] if only else list(STYLES)
    ff = shutil.which("ffmpeg")
    for i in range(count):
        style = styles[i % len(styles)]; seed = random.SystemRandom().randint(100000, 999999)
        mix, bpm = track(style, seed, secs)
        base = os.path.join(out, "tt_%s_%d_%dbpm" % (style, seed, bpm))
        write(base + ".wav", mix)
        if ff:
            subprocess.run([ff, "-y", "-loglevel", "error", "-i", base + ".wav", "-af", "loudnorm=I=-16:TP=-1.5", "-b:a", "192k", base + ".mp3"], check=True)
            os.remove(base + ".wav")
        print(base + (".mp3" if ff else ".wav"))


if __name__ == "__main__":
    main()
