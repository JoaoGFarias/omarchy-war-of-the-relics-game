# How it is built

`npm run build` puts the parts named in `src/page.html` together into one `index.html`, without `import` lines and the word `export`. The page loads three.js from the folder above. All names share one scope, and the build fails if two parts use the same one.

## The parts

| File | What it does |
| --- | --- |
| `src/rules.js` | The hex map, units, moving, fighting, turns, Fafnir, recruits, powers and the computer player |
| `src/look.js` | The map without seeing it: hex names, and what matters from the last turn |
| `src/heard.js` | The rules behind the sounds: how a unit goes, how near the river is, how often a bell strikes |
| `src/scene.js` | The map and the units in 3D |
| `src/sounds.js` | Every sound of this game, made of those and of the frame's knocks |
| `src/play.js` | Input, the computer's turn, acting out events, the panels, saving |
| `src/moments.js` | What nobody should miss: the camera going near, large news, the light over held relics, falling gates and the last moment of a battle |
| `src/words.js` | All texts of this game |
| `src/page.html` | The page and its styles |

`rules.js`, `look.js` and `heard.js` draw nothing and are tested.

## The shared frame

`src/shared/` holds what the Game Vibes games by this author have in common.

| File | What it does |
| --- | --- |
| `kit.js` | What can be tested without a page: picking the language, joining sentences, colour contrast, the log book, lowering sharpness on a slow computer, lines for a screen reader, the gamepad |
| `binds.js` | Changing keys and gamepad buttons |
| `mixer.js` | Volumes, the sound of places and of things that are knocked on. Works without a page |
| `instruments.js` | Tones that glide, air, voices without words, and places made before they are heard. Works without a page |
| `base.js` | The 3D renderer and camera, theme colours, saves, language, keys, gamepad, pointer and sound |
| `aid.js` | Options, the controls screen, screen readers, and what happens when something breaks |
| `effects.js` | Glow, music, surroundings, knocks and slow motion |
| `loop.js` | Screens, rounds and the loop: keys, then the game's steps, then the picture |
| `log.js`, `words.js` | The log, and the texts every game shares |

## Sound

Everything is made by code while it plays. Nothing that matters is told by sound alone. Sounds take their chance from `Math.random`, never from the battle's `random()`.

Each kind (`effects`, `surroundings`, `voices`, `music`) has a volume of its own, in steps from 0 (off) to 5, saved as `volumes`. `speakers(kind)` is where a sound goes in; after it come a compressor, a curve that keeps everything below 1, and the volume of everything. At full volume a sound is what it was before there were volumes: `test-browser/7-sound.js` compares the two.

There are two places, `river` and `woken`, in `PLACES`. Making one takes a moment, so `warmPlaces` makes both in the title or as soon as the browser allows sound.

**To judge the sounds:** `npm run sounds` makes `sounds.html`, a page with a play button for each, and prints loudness, length and clipping. They are listed in `measure/list.js`. The last row is the busiest moment of rounds that play themselves (`REAL_ROUND`), and the highest peak in all of them. The numbers can't say whether a sound is good: that takes ears, and nobody has listened yet.

## State and saves

The battle is one plain object, `g` in `rules.js`. `use(battle)` chooses the one the rules work on. Actions change `g` and return events for the drawing to act out. The computer at Fierce and Legendary plays turns on a copy of `g`, one try per step so the picture goes on.

Saves are in the browser's storage under `omarchy-game:war-of-the-relics:`. `state` is the whole battle, removed when it ends. `legend` and `level` keep the choices, `fastest` the best win per level (`best` is an older single value). The shared frame keeps language, comfort, sound, volumes, keys and a log.

## Adding content

A unit is an entry in `KIND`, with `k_` and `n_` texts in six languages and in `scene.js` a shape in `figure` and an emblem in `ICON`. The shape must be known from above without its colour. A legend is an entry in `TALES`, with its power in `usePower` and its `t`, `hero`, `gate`, `power` and `says` texts.

## Tests

- `npm test`: checks that `index.html` is up to date, then unit tests. Some battles are compared with recordings; `npm run record` makes new ones.
- `npm run coverage`: 100% of lines, branches and functions of `rules.js`, `look.js`, `heard.js` and three shared files.
- `npm run mutation`: fails if a change to them goes unnoticed. Needs Node 24 or newer.
- `npm run browser`: plays in a headless browser. Needs `playwright-cli`.

## Known limits

- The translations were made by an AI and no native speaker has checked them.
- Screen reader support has been checked only by automated tests.
- The player is always the side that moves first.
