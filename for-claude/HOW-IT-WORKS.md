# How the game works

## 1. Run it

Any web server will do, there is nothing to build: `python3 -m http.server 8000` in the repo, then open `http://localhost:8000`.
Add `#stats` to the address to see frames, triangles and draw calls.

| Folder | |
|---|---|
| `index.html`, `style.css` | the page, the start screen, all menus |
| `js/` | the game, one file per subject, every file starts with a line that says what it is |
| `lib/` | three.js 0.180 |
| `cast.json` | bodies, faces and moves of the people. The only thing that was not made in code (made from CC0 material) |
| `art/` | the still picture of the start screen, one small picture per world for the level map |
| `config.js` | the GameDistribution ID goes here |

Everything you see and hear is made in code: models with `kit.js`, surfaces in shaders (`gfx.js`), sound in `audio.js`, tunes in `songs.js`. Keep it that way. It keeps the download at about 6 MB and there are no rights to clear.

In a console the whole game is `window.wsts`. The robots use it.

## 2. The parts

* **Frame:** `main.js` (`Game`). `frame()` → `step(dt)` → `draw()`. `g.mode` is `title`, `play`, `talk`, `menu` or `cine`. `g.wait(key, true)` stops everything until every key is taken away again.
* **You:** `player.js` (states idle, run, air, glide, swim, dive, zip, swept), `avatar.js`, `cast.js`, `cloth.js`, `outfits.js`, `rig.js` (camera), `hook.js`, `input.js`, `powers.js`.
* **What is solid:** `solids.js`. Boxes (tilted ones are ramps), pillars, domes and "odd" shapes that are measured from their mesh. The ground is a height field: `g.ground.at(x, z)`, or `Field` in a stage. `g.floorAt(x, z, max)` is the higher of the two.
* **The islands (levels 1 to 24):** `world.js`, `terrain.js`, `flora.js`, `props.js`, `tide.js`, `water.js`, `story.js`, `activities.js`, `boss.js`, `vehicles.js`, `crab.js`.
* **Levels:** `levels.js` (rules, levels 1 to 24, Moon Trials), `*levels.js` for the worlds, `tokens.js` (things to collect), `guide.js` (trail of light, cards for new players), `menus.js` (level map, cards), `ui.js`.
* **Worlds after 24:** a **stage** is a small world of its own. `stage.js` puts the islands away and brings its own ground, solids, sky and water.

| World | Levels | Stage files |
|---|---|---|
| The giant wave | 25 to 36 | `surf.js`, `wave.js`, `surfkit.js`, `eel.js` |
| The frozen sea | 37 to 49 | `ice.js` (on foot), `slope.js` (board), `icemaps.js`, `icekit.js`, `walrus.js` |
| Flip the tide | 50 to 61 | `flip.js` (on foot), `canal.js` (boat ride), `flipmaps.js`, `flipkit.js`, `keeper.js` |
| Under the Blue Hole | 62 to 74 | `deep.js` (on foot), `cart.js` (mine cart), `fall.js` (falling), `deepmaps.js`, `cavekit.js`, `deepfoes.js`, `kraken.js` |

* **Picture:** `pace.js` decides the detail. It starts at the top and only steps down when that really makes frames faster. `post.js` does glow, light shafts and colour. `gfx.js` has `patch(material, {...})` for all materials and `look(...)` for skies.
* **Saving:** `localStorage`, key `wsts-1`. `save.lv` = `{ at: next level, done: { n: [stars, best time] }, tr: next Moon Trial }` (stars are three bits: 1 finished, 2 in time, 4 the special wish), `save.shells`, `save.flags`. Never rename keys without copying the old ones over.
* **If the graphics are taken away** by the phone: `gone()` in `main.js` saves, says so and loads the page again.

## 3. What a level looks like

```js
{ ch: 12, stage: 'fleet', name: 'Knock knock', text: 'Somebody left barrels everywhere. Practise on those.',
  par: 60, pay: 150,                       // seconds for the time star, pearls you win
  fleet: { map: 'bay', sky: 'fog', song: 'fleet' },   // handed to the stage under the stage's own name
  star: { t: 'Use 20 shots or fewer', c: (g, R) => (R.stat.shots || 0) <= 20, neg: 1 },   // neg: true from the start, can be lost
  goals: [
    { t: 'Break 14 barrels', s: 'Turn your side to them, then fire', k: 'barrels', n: 14, coach: ['cannon'], at: g => ({ x, y, z, near: 4 }) },
    { t: 'Sail home', done: g => ..., at: () => ({...}) } ],
  tip: 'Shown when somebody loses.' }
```

Ways for a goal to count: `k` (every `g.stat('barrels')` counts one), `tok` (things to collect, `order: 1` for in order), `count(g, R)` with `n` and `unit`, `done(g, R)`, `who` + `say` (talk to somebody), `ev` (a story event such as a beaten boss).
`at(g)` is where the arrow and the trail of light point. Return `null` for no arrow.
Others: `setup`, `tick`, `end`, `intro` (a film before), `outro` (a film after), `limit` (seconds), `score` + `get` (endless levels), `hidden` + `need` + `open` (secret levels).

`R` is the running level: `R.t`, `R.hurt`, `R.stat`, `R.state` (`wait`, `go`, `won`, `lost`).

## 4. How to add a world

1. **Kit file** (`fleetkit.js`): skies with `look()`, materials with `patch()`, shapes with `model(k => ...)`. Set `geometry.userData.shared = 1` on shapes that are kept between levels.
2. **Stage file** (`fleet.js`): extend `Walk` for places on foot, `Stage` for rides. Put it into `worlds.js`.
   * On foot: call `this.field(size, n, (x, z) => height, { mask })`, put things down with `prop`, `build`, `box`, `mover`, `stone` (for the hook), `useAt`, `talker`. Give the map a `bound(S, P, V)` so nobody can leave.
   * A ride: copy the bones of `fall.js` or `canal.js`. They have a course written as a string of words (`mine('line gap rub2 ...')`).
   * `stage.move(player, dt, wx, wz, wl, live)` returning `true` takes over the movement (use it for sea drops and light feet).
3. **Levels file** (`fleetlevels.js`): export a list and a list of extra levels. Add both in `levels.js` (`LEVELS`, `EXTRA`), the name in `CHAPTERS`, the picture in `pic(D)`.
4. **Level map:** `worlds()` in `menus.js` needs the picture name. Make `art/w-name.webp` with `test/worlds.mjs`.
5. **Tune:** `songs.js`. **Coach cards:** `guide.js`. **Button names:** `ui.names()` through `get names()` of the stage.
6. **A robot** that can win every level (`test/xbot.js`), and add it to `test/all.mjs`.
7. Remove the ending of the world before: `outro` and `end1` of its last level are written for "the end so far".

## 5. House rules

**Text.** Short, dry, friendly. A goal is at most 6 words, a tip at most two short sentences. No jokes in instructions. Look at the lines under the level names for the tone.

**Colours.** Dark blue `#0f1f4b`, moon yellow `#ffd84d`, crab red `#ff5a3c`, sea blues. Display font Bagel Fat One, text Rubik. In the menus everything that fills up fills up with water.

**Phones.** Smallest screen: 852 by 283 (iPhone in Safari, sideways, with its bars, 59 px safe areas left and right). Check every new screen at 852x283, 932x430, 1024x768 and 1920x1080.

**Speed.** At most 100 draw calls and 0.6 million triangles in a level after 24, shadows included. (The islands need 140 to 350 calls and 0.8 to 1.4 million. Do not add to that.) Copies of one shape go through `prop()` or a `Pool`.

**Danger.** Red strip or ring: something lands here. Yellow: go here. Nothing hurts without a warning.

## 6. Testing

The robots need Node, Playwright with Chrome, and `sharp` for contact sheets (`npm i playwright sharp`). Without a graphics card Chrome uses SwiftShader: slow, but fine. The clock of the game is stepped by hand, so slow drawing does not change the result.

Run from the repo: `T=300 bash for-claude/test/f.sh for-claude/test/NAME.mjs ...` (`T` is the time limit in seconds). Pictures land in `shots/`.

| Command | What it does |
|---|---|
| `all.mjs 62-74 0 200` | robot plays levels 62 to 74, at most 200 s each. `clumsy` in place of `0` plays badly on purpose |
| `levels.mjs 1 24` | the same for the island levels |
| `solid.mjs home 30 60`, `solid.mjs 63,65 40 8 [1]` | walks into everything and reports what lets you through. With `1` it jumps, with `crab`, `boat` or `swim` it rides or swims (only `home`) |
| `wheres.mjs LEVEL x,z,y`, `where.mjs x,z,y` | a picture of one place and what is solid there |
| `ui.mjs 852 283 1 59` | (width, height, `1` for a touch screen, safe area) photographs every menu and looks for text that is cut off, things that overlap and buttons that are too small |
| `ices.mjs TAG LEVEL 1,4,9 852 393 deep` | pictures while the robot plays |
| `intro.mjs`, `outro.mjs`, `ahead.mjs` | pictures of films and cards |
| `costs.mjs 62,63` | draw calls and triangles |
| `long.mjs` | plays many levels in a row and watches memory |
| `lost.mjs 5` | takes the graphics away in the middle of a level |
| `pacesim.mjs` | how the picture setting behaves on ten made-up devices |
| `mash.mjs 1 74 14` | presses everything at random for 14 s in every level and looks for crashes |
| `tour2.mjs "5:6,27:14" 852 393` | one picture from the middle of each level (level:seconds) |
| `art.mjs NAME 1280 720 hero2 2 '{...}' 'css'` | stages the store pictures (hero, Skitter, the moon with her eyes open) |
| `dbg3.mjs LEVEL SECONDS EVERY "[js]"` | traces anything while the robot plays |

Before publishing: all robots, normal and clumsy, on every level that could be touched by the change. Changes to `player.js` or `solids.js` touch all of them.

## 7. Publishing

1. `node for-claude/stamp.mjs` (gives every file a new version number in `index.html`, so browsers do not mix old and new files, and adds new files to the list).
2. Commit, then `git push origin main main:gh-pages`. It is live a minute later.
3. Open the link and play the first level.

For GameDistribution: put the ID into `config.js`, zip everything except `for-claude/`, `.git` and `README.md`, upload. `portal.js` does the adverts between levels. Store texts and pictures are in the ZIP the owner got (`store/`).

## 8. Mistakes not to repeat

* **Things without a body.** `model()` only makes things solid when `k.auto = true` or a part says `hit: 1`. Half a world was walk-through because of this. Run `solid.mjs` on every new map.
* **`this.x = null` in a constructor hides a method `x()`.** The edges of three worlds stood open because of one such line, and no robot noticed, because robots do not try to leave.
* **Ground is not a wall by itself.** `Player.cliff()` stops you at steep ground, `Deep.bound()` stops you where the roof comes down. New kinds of stages need the same care.
* **A big prop placed with `ground.at()` moves when you change the ground under it.** Give it a fixed `y`.
* **Robots get stuck on corners.** `window.wiggle` walks them round. Switch it off on maps where standing still is part of the game.
* **Waiting for something that never comes.** Everything that needs the player to stand somewhere must also work when he is two metres away.
* **Never change the save keys** or the numbers of finished levels.
* **iPhone Safari** pauses sound until the first tap, has a bar at the top that comes and goes, and takes the graphics away when memory runs out. Free what a stage made (`Stage.free`).
* **Search and replace over all files** once changed the address of the cloud save. Look at every hit.
