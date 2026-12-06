# BUILD-NOTES — Starfall Survey

## Design
- **Game:** "Starfall Survey — Chart the Halcyon Reach". Top-down star chart,
  one fixed 1280x480 canvas, 100% custom canvas art and WebAudio SFX.
- **Loop:** manual thrust (WASD/Arrows with real drift) or click/1–6 autopilot
  to orbital standoff → scan in range (`E`/`Space`/click) → resource haul +
  discovery burst + Captain's Log narrative → next world. Win: 5/5 sites +
  dock home (with Survey Rating). Lose: fuel 0 adrift.
- **Depth:** thrust burns fuel (`11.5/s`) and scans drain slowly (`1.25/s`),
  while coasting is free. A direct 5-world tour without refueling scrapes home
  with ~10 fuel left (low-fuel alert); a strategic refuel stop at Meridian Gate
  restores full tank safely (`~33` fuel remaining, `00:45`, Rank S). The Shroud
  remains locked as `UNKNOWN SIGNAL` until 3 sites are surveyed.
- **Feel:** visible tapered rocket plume + deterministic exhaust particles,
  shimmering cyan scan beam sweeping onto the planet surface, expanding
  discovery rings + floating resource popups, pulsing hover rings, clickable
  HUD/modal buttons, and 9 synthesized WebAudio SFX (including signal-lock and
  refuel-complete chimes).
- **Look:** bespoke planet art (3D tilted multi-band ringed Zephra with proper
  back/front depth order, polar-capped Thalassa, lit-rim cratered Kharos,
  faceted crystalline Nivea, rotating rune-ring anomaly Shroud), subtle
  star-chart range arcs, glass-console modal cards that leave the Captain's Log
  unobstructed, and zero-overlap HUD layout.

## Files
- `game/src/config.js` — tuning, layout bounds, worlds, palette, UI hitboxes
- `game/src/random.js` — seeded mulberry32 PRNG (deterministic starfield)
- `game/src/world.js` — fixed-step simulation, orbital autopilot, manual-scan fix, fuel, effects, rating
- `game/src/input.js` — keyboard, mouse hover/click, HUD & modal buttons
- `game/src/render.js` — canvas renderer (star chart, 3D rings, scan beam, HUD, log, modals)
- `game/src/audio.js` — 9 synthesized WebAudio SFX
- `game/src/shots.js` — deterministic screenshot staging + 18-check self-test suite
- `game/src/main.js` — boot (`?seed=`, `?shot=`, `?selftest=1`) + fixed-step loop
- `main.ts` / `serve.ts` / `shots.json` / `vendor/makefun-game.ts` (kit, unchanged)

## Verification (7 Dec 2026 — Polish Pass)
- **Self-test `?selftest=1&seed=1` in real headless Chromium: PASS 18/18** (0 runtime exceptions) —
  covers fresh state, Shroud unlock gate, manual WASD thrust & boundary clamping
  clear of Captain's Log, manual-flight E/Space scanning without target, scan
  abort on drift, Meridian Gate refueling, full 5/5 tour + exact haul (`151`) +
  Survey Rating (`Rank S`), out-of-fuel failure, direct no-refuel fuel tension
  (`~10.3` fuel), restart preserving mute, orbital standoff parking, and
  deterministic repeat replay.
- **Screenshots:** 4 × 1280×480 real JPEG (`FF D8 FF`), 90–102 KB each (< 256 KiB),
  visually inspected pixel-by-pixel:
  - `1-cover.jpg` (`?shot=play&seed=1`) — mid-burn to 3D-ringed Zephra with
    active flame & spark wake, Thalassa + Kharos charted, fuel 73, 2/5 sites,
    clean narrative Captain's Log, Unknown Signal `(2/3)`.
  - `2-start.jpg` (`?shot=start&seed=1`) — centered glass-console Title card
    with unobstructed Meridian Gate and Captain's Log, clean `100` fuel HUD.
  - `3-survey.jpg` (`?shot=survey&seed=1`) — orbital scan of Nivea at 62% with
    visible cyan scan beam, revealed Shroud with counter-rotating relic rings
    (zero clipping), 3/5 sites.
  - `4-end.jpg` (`?shot=end&seed=1`) — Survey Complete glass card with Mission
    Time `00:45`, Fuel `33/100 (1 refuel stop)`, `RANK S — Master Cartographer`,
    Total Resources Hauled `151`, and full Captain's Log visible beside it.
- **Deterministic build (`main.ts` 2×):** verified byte-identical `out1/` and
  `out2/` (`dossier.json`, `game/`, `screenshots/`), zero network calls in `game/`.
