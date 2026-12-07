# Starfall Survey — Chart the Halcyon Reach

[![make.fun bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/hanifwidi/starfall-survey-halcyon-reach/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/hanifwidi/starfall-survey-halcyon-reach/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

A space exploration game for the make.fun bounty
`best-space-exploration-game-20261204-1200` (pot $175 shared by the top 50;
1st place $35, 2nd $20, 3rd $14).

**The game:** pilot the survey ship *Meridian* across a star chart of the
Halcyon Reach. Five worlds await charting — the ocean moon **Thalassa**
(Water Ice +40), the desert planet **Kharos** (Titanium +35), the ringed gas
giant **Zephra** (Helium-3 +45), the crystalline ice world **Nivea**
(Xenocrystals +30), and **The Shroud**, an unknown deep-space anomaly that
only resolves once three sites are surveyed (Ancient Relic +1).

Thrust burns fuel, coasting is free, and **Meridian Gate** refuels you — so
every route is a genuine decision. A direct five-site tour without stopping to
refuel brings you home on fumes (triggering the low-fuel warning), while a
strategic refuel stop at Meridian Gate keeps a comfortable reserve at the cost
of mission time. Chart all five sites, then dock home to earn your Survey
Rating. Every discovery lands in the Captain's Log.

All visuals are drawn on HTML5 Canvas (no external or copied assets); all 9
sound effects are synthesized offline with WebAudio; zero network requests.

**How to play:**
- **WASD / Arrow keys** — manual thrust with real inertia and coasting drift
- **Click a world (or press `1`–`6`)** — autopilot to orbital standoff
- **`E` / `Space` (or click a world in range)** — scan world; hold position inside the scan ring until complete
- **`R`** — restart mission (or click the on-screen replay button)
- **`M` (or click `SFX` pill)** — toggle synthesized audio

**Win:** chart all 5 sites and dock back at Meridian Gate.
**Lose:** run out of fuel adrift between the stars.

## Run it

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

Play in desktop Chrome. `?shot=start|play|survey|end&seed=1` stages a
deterministic screenshot frame; `?selftest=1&seed=1` executes the 18-check
automated verification suite through the real simulation rules and writes
`SELFTEST PASS (18/18)` into `#selftest` and `document.title`.

## Build the hand-in (deterministic: two runs give byte-identical output)

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# check: out/game/, out/screenshots/, out/dossier.json
```

Requires Node 22.18+ (verified on Node 22.23.1). `main.ts` uses only the Node
standard library plus the vendored `vendor/makefun-game.ts` (kit copy, unchanged).
