[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/vyan0089-afk/typestown/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/vyan0089-afk/typestown/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

# TYPESTOWN — a letterpress town, built one syllable at a time

A small, complete word game for the make.fun word-game bounty. Buildings are
words and the currency is syllables: your tray holds syllable tiles
(BAK · ER · Y), and you spell a building's name to raise it on an empty lot.
Every building eats one tile a day in upkeep, the town orders two specific
words a day (contracts pay bonus tiles + townsfolk), and each day one
keystone letter doubles production of the buildings whose name holds it.
**Echoes pay:** build a second word that reuses a syllable you already used
today and the press echoes it — +2 tiles at once, and the syllable rings
back into your tray, so it is never spent twice. **Every run draws a new
book:** 75 of the town's 105 hand-curated buildings, seeded — no two towns
spell alike. The palette is WCAG AA-checked (test/contrast-v3.mjs). Reach
**100 townsfolk in 7 days** and the town is complete; end Day 7 below 100
and the town fades.

## How to play

- **Spell to build.** Click syllable tiles or type letters to assemble a word
  from the catalogue, then BUILD (Enter). The word rises on an empty lot
  (click a lot first to choose where).
- **Every building eats.** At dawn each building eats 1 tile from your tray.
  Short on tiles? The smallest building crumbles and its tiles return.
- **Town orders pay.** Build an ordered word while the order is live for
  bonus tiles + townsfolk.
- **Echoes pay.** Reuse a syllable you already used today in a second word
  and the press echoes it: +2 tiles at once, and the syllable rings back
  into your tray.
- **Every run draws a new book.** 75 of the town's 105 words, seeded — a
  building that is real but not in this run's book cannot be built here.
- **The keystone doubles.** Buildings whose name holds the day's keystone
  letter produce DOUBLE tiles at End Day.
- **Win or fade.** 100 townsfolk = the town is complete. Day 7 below 100 =
  the town fades.

## Controls

| Key / click | Action |
|---|---|
| Click a syllable tile, or type letters | Assemble a word |
| Enter / BUILD button | Build the word on the selected (or first empty) lot |
| Backspace | Undo the last syllable |
| Space / E / END DAY button | End the day (production, upkeep, new orders, new keystone) |
| Click a lot | Choose where to build — clicking a STANDING lot replaces it (its tiles show dashed in the tray, ready to reuse in the new word) |
| R | Restart (only while the word box is empty) · Esc clear the word · Pause and Mute are buttons (M/P would steal the first letter of MARKET, POTTER, …) |

## Running it

No build step, no network. Serve `game/` with any static server and open
`index.html`, for example:

```sh
cd game && python3 -m http.server 8080
# open http://localhost:8080
```

Screenshot states (deterministic, same seed): open with `?shot=start`,
`?shot=play`, `?shot=build`, `?shot=win`, `?shot=end` or `?shot=late` (add
`?seed=N` to change the town). `late` is Day 6 with the town nearly
complete — one good word from 100.

## Files

- `game/src/config.js` — the building catalogue, tuning, palette
- `game/src/letters.js` — Scrabble values, syllable bag, tray, spelling checks
- `game/src/town.js` — the state machine: days, upkeep, production, contracts, echoes, win/lose
- `game/src/render.js` — DOM rendering
- `game/src/input.js` — mouse + keyboard
- `game/src/audio.js` — WebAudio blips (no audio files)
- `game/src/shots.js` — deterministic screenshot states + the greedy bot
- `game/src/main.js` — bootstrap
- `main.ts` — hands the entry in (copies `game/` + `screenshots/`, writes `dossier.json`)
- `vendor/makefun-game.ts` — make.fun's dossier library, unchanged from the kit

## Licence

MIT — see `LICENSE`.
