# Podcast cover generator

Makes vector (SVG) podcast covers, with every word drawn as shapes, plus JPG exports for podcast apps and social media.

```bash
pip install fonttools pillow        # once
sudo apt install librsvg2-bin       # once (rsvg-convert)

# new episode, every size
python3 podcast_covers.py walk --title "Night walk in Hanoi" --no 3 --tag Vietnam \
  --out ../../podcast/covers/walk-03-hanoi --formats all
```

| Series | Show |
|---|---|
| `english` | I Learn English Here Podcast |
| `backpacker` | Backpacker TT Podcast (show cover) |
| `walk` | Walk & Talk with Backpacker TT |
| `guide` | Backpacker TT · Know Before You Go |
| `teaching` | Teaching Abroad: My Vietnam Story |

| Format | Size | Use |
|---|---|---|
| `square` | 3000×3000 `.svg` + `-3000.jpg` | Website (SVG), Spotify, Apple, RSS (JPG) |
| `youtube` | 1280×720 | YouTube thumbnail |
| `wide` | 1200×630 | Facebook, X, LinkedIn, Bluesky link posts |
| `portrait` | 1080×1350 | Instagram / Facebook feed |
| `story` | 1080×1920 | Reels, TikTok, Shorts, Stories |

Podcast apps don't accept SVG, so they get the JPG. Fonts are Anton and Fira Sans, both under the SIL Open Font Licence (see `fonts/`).
