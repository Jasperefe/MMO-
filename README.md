# Moonpull

**[Play it in your browser](https://jasperefe.github.io/MMO-/)**

[![Moonpull](pictures/preview.jpg)](https://jasperefe.github.io/MMO-/)

A giant moon hangs over a ring of islands. Every few minutes it drags the whole sea away, and the seabed becomes land you can run across. Then the water comes back, and the same places are for sailing, fishing and diving.

You carry one tool, the moonhook. Swing up cliffs with it, haul up treasure, rip the shells off monsters and catch fish.

| Sea out | Sea in |
| --- | --- |
| ![Running across the seabed under the moon](pictures/seabed.jpg) | ![The village on Lantern Isle](pictures/village.jpg) |
| ![Riding a giant crab to the sunken temple](pictures/crab.jpg) | ![Sailing between the islands](pictures/sailing.jpg) |

## Things to do

- Relight the lighthouse with five lenses, each earned in a different way
- Race the same course by giant crab when the sea is out, and by boat when it is in
- Play Pearlball, football with a giant pearl, on a pitch that is under water half the time
- Pull down pieces of the moon, fight monsters, dig up treasure, fish, glide and dive
- Make your own character and build on your own island

## Controls

| Key | What it does |
| --- | --- |
| W A S D | Move |
| Mouse | Look |
| Space | Jump. Press it again in the air to glide |
| F or click | Moonhook |
| Q or right click | Hit |
| E | Talk, open, ride |
| C | Dive |
| T | Whistle for your boat or crab |
| G | Wave and dance |
| M, J, B | Map, journal, build |

On a phone or tablet, use the buttons on the screen and drag to look around. A gamepad works too.

On an iPhone or iPad, use Share, then Add to Home Screen. The game then fills the screen, and Safari keeps your progress for longer.

Your progress is kept in the browser you play in. Clearing that browser's data erases it.

## Run it on your own computer

There is nothing to install or build. In this folder, run

```
python3 -m http.server 8000
```

and open http://localhost:8000.

## What is where

| Path | What it is |
| --- | --- |
| `index.html`, `style.css` | The page, the menus and everything drawn over the game |
| `js/` | The game. `main.js` starts it |
| `cast.json` | The people: bodies, faces and movements |
| `lib/` | three.js |

## Credits

- [three.js](https://threejs.org), MIT licence
- Caprasimo and Rubik fonts, SIL Open Font License
- Bodies and movements reshaped from [MakeHuman](http://www.makehumancommunity.org) and [Mesh2Motion](https://mesh2motion.org), both public domain (CC0)
