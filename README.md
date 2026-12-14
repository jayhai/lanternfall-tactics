# Lanternfall ✦

[![make.fun bounty](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600)
![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/jayhai/lanternfall-tactics/rank.svg)
![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/jayhai/lanternfall-tactics/reward.svg)

Entry for the make.fun bounty [Make the best turn-based tactics game](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

A complete, original turn-based tactics game that plays offline in a desktop
browser from its own static files — no network requests, no external assets;
all art is drawn in code on a canvas and all sound is synthesized with
WebAudio.

The Cindermaw warband has crossed the lantern river to claim the ember
shrine. Bram the Lantern Knight, Sella the Thorn Archer, Ivo the Ember Mage
and Mira the Dawn Cleric hold the west bank against seven foes, ending with
Kazghar the Ember Warlord on the shrine itself.

## How to play

- Click a Lantern Guard unit: **blue tiles** are its steps, **red tiles** are
  where it can strike. Click a blue tile to move, then a ringed foe to attack
  (or a ringed ally for Mira to mend). Hovering a target shows the damage
  forecast, cover, guard and counterattack.
- Terrain matters: pinewood and old ruins blunt blows (+2 defence) and ruins
  mend whoever rests on them; high crags extend a bow's reach by one tile;
  the river can only be crossed at the stone bridge.
- Each class has a gift: Bram's guard shields adjacent allies, Ivo's embers
  splash onto neighbours, Mira heals, Sella strikes from range 2–3 and takes
  no counter. Critical blows (12%) land for 1.6×.
- The warband plans its phase: it values cover, soft targets and killing
  blows, and Kazghar guards the shrine. Win by defeating every foe; your
  grade (S–C) counts rounds and how much of the Guard still stands.
- Keys: arrows move the cursor, `Enter` confirms, `Tab` cycles units,
  `E` ends the turn, `Esc`/right-click cancels, `R` restarts.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Any static file server works too — `game/index.html` is the whole entry
point, with no network requests and no external assets.

## Layout

- `game/index.html` — page, sidebar (turn order, unit card, forecast, log)
- `game/src/data.js` — the map, terrain table and both rosters
- `game/src/engine.js` — movement (Dijkstra over terrain), combat, splash,
  healing, the enemy phase planner and win/lose
- `game/src/render.js` — canvas art: the dusk vale, unit tokens, range
  washes, particles, banners
- `game/src/ui.js` — sidebar panels refreshed from engine state
- `game/src/audio.js` — synthesized sound effects (no audio files)
- `game/src/main.js` — mouse/keyboard input, animation, and the
  `?shot=battle|aoe|deploy|victory&seed=N` scenes that stage each screenshot
  from real engine states
- `main.ts` — hands the entry in: copies `game/` + `screenshots/` to
  `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json`
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged
- `screenshots/` — four real renders of the game (see `shots.json`)

Built for the make.fun bounty "Make the best turn-based tactics game"
(2026-12-13 → 2026-12-14). MIT licensed — see `LICENSE`.
