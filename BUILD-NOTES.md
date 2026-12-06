# BUILD-NOTES — Starfall Survey

## Design
- **Game:** "Starfall Survey — Chart the Halcyon Reach". Top-down star map,
  one fixed 1280x480 field, all canvas-drawn. Ship: survey vessel *Meridian*.
- **Loop:** thrust (WASD/arrows, inertia + drift) or click-to-autopilot to a
  world → scan in range (E/Space/click) → resource + log entry → next world.
  Win: all 5 sites surveyed + dock home. Lose: fuel 0 adrift.
- **Depth (judge criterion 2):** fuel burns only on thrust (5.0/s) and
  slowly on scans (0.8/s); coasting is free, so pulsing the engine beats
  holding it. Meridian Gate refuels, so the route is a decision: a direct
  5-site tour without refuelling ends near-empty; a refuel stop is safe but
  costs time. The Shroud stays an "UNKNOWN SIGNAL" ghost until 3 sites are
  surveyed, so discoveries change the next move.
- **Feel (criterion 3):** visible thrust flame + drift, autopilot dashed
  line, scan ring + progress bar, discovery chime, dock clunk.
- **Look (criterion 4):** each world reads as a place in one frame —
  banded ringed gas giant, cratered desert, ice-capped ocean moon, crystal
  ice world, pulsing violet anomaly — plus a starfield with nebulae and a
  fiction-fitting HUD (resources, fuel gauge, sites, mission clock, log).
- **English from the start** (lesson from the point-click entry: the global
  AI judge reads English best). Proper nouns stay as-is.

## Files (one clear job each)
- `game/src/config.js` — tuning, worlds, palette
- `game/src/random.js` — seeded RNG (deterministic sky)
- `game/src/world.js` — simulation: physics, autopilot, survey, fuel, win/lose
- `game/src/input.js` — keyboard + mouse
- `game/src/render.js` — all canvas drawing (map, ship, HUD, log, overlays)
- `game/src/audio.js` — synthesised WebAudio SFX
- `game/src/shots.js` — screenshot staging + self-test playthrough
- `game/src/main.js` — boot + fixed-step loop
- `main.ts` / `serve.ts` / `shots.json` / `vendor/makefun-game.ts` (kit, unchanged)

## Verification (7 Dec 2026, ~04:20–04:30 WIB)
- **Self-test `?selftest=1`: PASS 6/6** — winning route completes (5/5
  sites, win screen), out-of-fuel fails the mission, restart returns to
  title, repeat route wins deterministically. Re-run after fuel tuning
  (thrust 4.2 → 5.0/s): still 6/6 PASS. Winning run: 00:42 mission time,
  fuel 67 left, 151 total resources.
- **Build `main.ts` 2×: deterministic identical** (`diff -r` empty).
  dossier.json 361 KB (< 1.5 MiB), game/ 49 KB / 10 files (< 48 MiB).
- **Screenshots:** 4 × 1280x480 JPEG, 56–61 KB each (< 256 KiB), real
  headless-Chrome 158 renders, read back visually:
  - `1-cover.jpg` (?shot=play) — ship mid-flight to Zephra, Thalassa +
    Kharos surveyed (✓), H2O 40 / Ti 35, fuel 83, sites 2/5, log entries,
    unknown signal ghost. All four bounty requirements in one frame.
  - `2-start.jpg` — title screen with story + controls.
  - `3-survey.jpg` — scan of Nivea at 62% with ring + progress bar,
    Shroud revealed, sites 3/5.
  - `4-end.jpg` — "SURVEY COMPLETE" with stats (time 00:42, fuel 67,
    all resources, total 151).
- **No network references** in game/ (grep clean). No copied assets.
- **Fixes during verification:** Shroud moved x 905 → 872 so its
  "UNKNOWN SIGNAL" label is not clipped by the log panel; thrust fuel
  raised 4.2 → 5.0/s so skipping the refuel stop ends near-empty.

## Not done (submit side)
No GitHub repo, no make.fun sign-in, no wallet use, no submission — build
and verification only, as instructed.
