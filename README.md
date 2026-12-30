# Four Legends: War of the Relics

A turn-based hex battle for [Omarchy](https://omarchy.org) Game Vibes. Lead Sigurd and the Norse across the river and break Camelot's gate before King Arthur breaks yours. It follows your desktop theme, saves your battle as you play, and keeps your fastest win.

A companion to [Four Legends Pinball](https://github.com/JoaoGFarias/omarchy-four-legends-pinball-game).

![The first turn, with Sigurd's army on the left and Arthur's on the right](screenshot.png)

## Install

```bash
omarchy games vibes install https://github.com/JoaoGFarias/omarchy-war-of-the-relics-game.git
```

It then appears in Game Vibes as **Four Legends: War of the Relics**.

## How to play

- There is no luck in combat: aim at an enemy to see exactly what the blow will do.
- Allies beside a target add to your attack. Stepping next to an enemy ends a move.
- Forest and hills protect, shrines heal, and rams break gates.
- Put the cursor on an enemy to see how far it can reach.

| Key | Action |
| --- | --- |
| Arrows / WASD / mouse | Move the cursor |
| Space / click | Choose a unit, then where to go or whom to hit |
| Tab / N | Next unit that can still act |
| U | Take back the last move |
| E | End your turn |
| Esc / P | Pause |
| M | Sound on or off |
| ? | Help, from the title or pause screen |

## Remove

```bash
omarchy games vibes remove war-of-the-relics
```

## Notes

This is a first version with one battle, Norse against Arthur. One HTML file, using the three.js that Game Vibes supplies. It makes no network requests. Built with Claude Code.

Licensed under the [WTFPL](LICENSE).
