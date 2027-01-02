# Four Legends: War of the Relics

A turn-based hex strategy game for [Omarchy](https://omarchy.org) Game Vibes. Lead the Norse, King Arthur, the Greeks or Beowulf's Geats across the river, and break the enemy gate or hold all three relics for four turns. It follows your desktop theme, saves your battle as you play, and keeps your fastest win.

A companion to [Four Legends Pinball](https://github.com/lantern-row-games/omarchy-four-legends-pinball-game).

![The first turn, with Beowulf's army on the left and Sigurd's on the right](screenshot.png)

The [story](docs/STORY.md) and the [walkthrough](docs/WALKTHROUGH.md) give everything away. [TECHNICAL.md](docs/TECHNICAL.md) says how it is built.

**[Play in the browser](https://lantern-row-games.github.io/war-of-the-relics/)**, with nothing to install. It needs a keyboard, a mouse or a gamepad.

## Install

```bash
omarchy games vibes install https://github.com/lantern-row-games/omarchy-war-of-the-relics-game.git
```

It then appears in Game Vibes as **Four Legends: War of the Relics**.

## How to play

- There is no luck in combat: aim at an enemy to see exactly what the blow will do.
- Allies beside a target add to your attack. Stepping next to an enemy ends a move.
- Forest and hills protect, and rams break gates.
- Relic sites pay gold and heal whoever stands on them. Gold recruits units near your gate.
- Felling enemies earns favour, which pays for your legend's power.
- Each legend has its own hero, unique unit and power. There are four difficulty levels: Gentle rushes in, Even weighs every blow, Fierce tries out 16 whole turns and your answer to each, and Legendary tries 160, each a change to the best so far. Played against each other, Legendary won 83 of 96 battles against Fierce. Your fastest win is kept for each.
- Fafnir wakes on turn six and attacks everyone.
- Your units stand on round bases. The enemy's stand on angular ones, with inverted labels. Each kind has its own shape and emblem; heroes have a golden edge.
- Put the cursor on an enemy to see how far it can reach.

| Key | Action |
| --- | --- |
| Arrows / WASD / mouse | Move the cursor |
| Space / click | Choose a unit, then where to go or whom to hit |
| N | Next unit that can still act |
| U | Let go of a unit, or take back the last move |
| R, then ← → and Space, or 1 to 6 | Recruit a unit |
| F | Use your legend's power |
| E | End your turn |
| G | Give up, when paused (press twice) |
| L | Show the name of every hex, such as E6 |
| K | Go to the next enemy, nearest to the chosen unit or to your gate first |
| I | Read out where things stand |
| O | Options, when paused or on the title |
| Esc / P | Pause |
| M | Sound on or off. The volumes are in the options |
| ? | Help, from the title or pause screen |

Every key and every gamepad button can be changed, in the options (`O`) under Controls: two keys and one button for each action. If something else already had the key, the two swap. Button names follow the gamepad: PlayStation, Xbox, Nintendo, or numbers for any other. `Esc` always pauses.

With a gamepad, the stick or the cross stands for the arrows. A chooses, X uses the power, Y opens the recruit list, B lets go or takes back, the left bumper goes to the next unit, the right bumper ends the turn, the left trigger reads out, the right trigger goes to the next enemy, pressing the left stick shows the names of the hexes, Start pauses. On the title, pause, end and options screens the stick or the cross goes from button to button, A presses and B goes back.

## For everyone

- English, Portuguese, Spanish, French, German and Chinese (Simplified). It follows your system, or choose in the options. The translations were made by an AI and no native speaker has checked them yet, so corrections are welcome.
- Playable by keyboard alone, with a gamepad, or with a mouse. The map, the turns and the results are also there for screen readers: hexes have names, and after the enemy's turn you hear in a few words what you lost, who is hurt and whom you can strike. This has been checked only by automated tests so far.
- Options (O) for less movement and no glow. Less movement is the default if your system asks for it. Text colours are adjusted where a theme would make them hard to read.
- If something goes wrong, the options have a log to look at or save. It stays on your computer, and leaves out file paths.

## Remove

```bash
omarchy games vibes remove war-of-the-relics
```

## Working on it

Change the parts in `src/`, then run `npm run build` to put them together into `index.html`. There is nothing to install.

- `npm test` runs the unit tests and checks that `index.html` is up to date.
- `npm run coverage` and `npm run mutation` hold the rules and the computer players in `src/rules.js`, what is read out in `src/look.js`, and what all these games share in `src/shared/kit.js`, to 100% coverage and a 100% mutation score.
- All texts are in `src/words.js` and `src/shared/words.js`, one block for each language.
- `npm run browser` plays the game in a headless browser.

## Notes

One HTML file, using the three.js that Game Vibes supplies. It makes no network requests. Built with Claude Code.

Help is welcome, also without writing code: see [CONTRIBUTING.md](CONTRIBUTING.md).

Licensed under the [MIT licence](LICENSE). The frame around the game (menus, input, loop) grew out of Omarchy's game template, also under the MIT licence, with its own notice in `LICENSE-omarchy`.
