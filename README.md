# Starfall Survey — Chart the Halcyon Reach

A space exploration game for the make.fun bounty
`best-space-exploration-game-20261204-1200` (pot $175 shared by the top 50;
1st place $35, 2nd $20, 3rd $14 — not $175 for 1st).

**The game:** pilot the survey ship *Meridian* across a star map of the
Halcyon Reach. Five worlds are worth reaching — the ocean moon Thalassa
(Water Ice), the desert planet Kharos (Titanium), the gas giant Zephra
(Helium-3), the ice world Nivea (Xenocrystals), and the Shroud, an unknown
signal that only resolves once three sites are surveyed (Ancient Relic).
Thrust burns fuel, coasting is free, and Meridian Gate refuels you — so
every route is a decision. Survey all five sites, then bring the ship home
to complete the survey. Every discovery lands in the Captain's Log.

All art is drawn for this game on canvas (no copied assets); all sound is
synthesised with WebAudio; no network requests, no external assets.

**How to play:** WASD / arrow keys thrust (with real drift — the ship
keeps gliding when you cut the engine). Click a world to autopilot to it
(or press 1–6). When in range, press E or Space — or click the world again
— to scan it; hold position until the scan completes. R restarts, M mutes.

**Win:** survey all 5 sites and dock back at Meridian Gate.
**Lose:** run out of fuel adrift between the stars.

## Run it

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

Play in desktop Chrome. `?shot=start|play|survey|end` stages a screenshot
scene; `?selftest=1` plays the whole winning route through the real rules
and writes the result into `#selftest` (and the document title).

## Take screenshots (1280x480, ≤256 KiB each)

```sh
node serve.ts --port 8080 &
CH="$HOME/.cache/puppeteer/chrome/linux-158.0.8127.88/chrome-linux64/chrome"
# names + queries are in shots.json; 1-cover.jpg is ?shot=play
"$CH" --headless=new --disable-gpu --no-sandbox --hide-scrollbars \
  --window-size=1280,480 --virtual-time-budget=8000 \
  --screenshot=screenshots/1-cover.jpg "http://localhost:8080/?shot=play&seed=1"
# repeat for 2-start.jpg (?shot=start), 3-survey.jpg (?shot=survey), 4-end.jpg (?shot=end)
```

## Build the hand-in (deterministic: two runs give byte-identical output)

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# check: out/game/, out/screenshots/, out/dossier.json
```

Requires Node 22.18+ (tested on Node 24). `main.ts` uses only the standard
library plus the vendored `vendor/makefun-game.ts` (kit copy, unchanged).

## What is NOT done here (submit side, handled separately)

- No GitHub repo has been created or published; no wallet was used by this
  build; nothing has been submitted to make.fun.
- The competition opened 2026-12-04T12:00:00Z and closes
  2026-12-07T12:00:00Z (19:00 WIB 7 Des). Entries are open 72 hours.
- This build session started after the opening, so its transcripts are
  in-window and can be bundled for the entry.
