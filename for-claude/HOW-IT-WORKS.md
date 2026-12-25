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
| `sound/` | the recorded tunes, backgrounds and small sounds, and `CREDITS.txt` with everybody's name (section 10) |
| `config.js` | stays empty here, so the GitHub page has no adverts. The ID only goes into the ZIP for GameDistribution (section 7) |

Everything you see is made in code: models with `kit.js`, surfaces in shaders (`gfx.js`). Keep it that way: the game starts after about 4 MB. Music and most sounds are recordings that anybody may use (CC0), fetched when a world needs them.

In a console the whole game is `window.wsts`. The robots use it.

## 2. The parts

* **Frame:** `main.js` (`Game`). `frame()` → `step(dt)` → `draw()`. `g.mode` is `title`, `play`, `talk`, `menu` or `cine`. `g.wait(key, true)` stops everything until every key is taken away again.
* **You:** `player.js` (states idle, run, air, glide, swim, dive, zip, swept), `avatar.js`, `cast.js`, `cloth.js`, `outfits.js`, `rig.js` (camera), `hook.js`, `input.js`, `powers.js`.
* **What is solid:** `solids.js`. Boxes (tilted ones are ramps), pillars, domes and "odd" shapes that are measured from their mesh. The ground is a height field: `g.ground.at(x, z)`, or `Field` in a stage. `g.floorAt(x, z, max)` is the higher of the two.
* **The islands (levels 1 to 24):** `world.js`, `terrain.js`, `flora.js`, `props.js`, `tide.js`, `water.js`, `story.js`, `activities.js`, `boss.js`, `vehicles.js`, `crab.js`.
* **Levels:** `levels.js` (rules, levels 1 to 24, Moon Trials), `*levels.js` for the worlds, `tokens.js` (things to collect), `guide.js` (trail of light, cards for new players), `menus.js` (level map, cards), `ui.js`.
* **Adverts and second chances:** `portal.js` (the service), `menus.js` (`go()`, `ready()`, `adBtn()`, `offer()`), `levels.js` (`rescue()`, `carry()`, `arm()`). See section 9.
* **Sound:** `audio.js` decides what is heard, `sounds.js` fetches and plays the recordings, `soundlist.js` is written by a script. See section 10.
* **"Something wrong?" and the credits:** `mend.js`. Four buttons that mend things on the spot. Nothing is stored and nothing is sent (GameDistribution forbids collecting anything).
* **Soft dark patches under feet:** `shade.js`, called from `avatar.js`.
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
5. **Tune:** section 10. What the place sounds like: `backs()` and `get wx()` of the stage. **Coach cards:** `guide.js`. **Button names:** `ui.names()` through `get names()` of the stage.
6. **A robot** that can win every level (`test/xbot.js`), and add it to `test/all.mjs`.
7. Remove the ending of the world before: `outro` and `end1` of its last level are written for "the end so far".

## 5. House rules

**Text.** Short, dry, friendly. A goal is at most 6 words, a tip at most two short sentences. No jokes in instructions. Look at the lines under the level names for the tone.

**Colours.** Dark blue `#0f1f4b`, moon yellow `#ffd84d`, crab red `#ff5a3c`, sea blues. Display font Bagel Fat One, text Rubik. In the menus everything that fills up fills up with water.

**Phones.** Smallest screen: 852 by 283 (iPhone in Safari, sideways, with its bars and tabs, 59 px safe areas left and right). The owner's iPhone usually shows 852 by 329. Check every new screen at 852x283, 852x329, 932x430, 1024x768 and 1920x1080.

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
| `frame.mjs 512 384` (or `1280 720 1` with room for the title) | finds a camera for `art.mjs` in which nobody is cut off. GameDistribution refuses pictures with cut-off characters or titles |
| `ads.mjs [normal,slow,late,none,hang,splash,blocked]` | the breaks between levels with a stand-in for GameDistribution, at the address the game has there, inside another page. `REAL=path/to/the/service.js` tries their own script |
| `reward.mjs [paid,left,dry]` | the adverts a player chooses: watched to the end, closed early, nothing to show |
| `rescue.mjs 25 74 hit` (or `fall`, or `1 1 hit 7 endless`) | knocks you out in every level, takes the second chance and looks whether the level goes on |
| `offers.mjs 852 283 1 59`, `title.mjs` | pictures of every screen with an advert, and of the start screen in eight sizes |
| `bars.mjs tag 852 329 393` | the loading picture on a phone whose browser bar takes part of the height (width, what you see, height without the bar) |
| `load.mjs` | what a player sees when a file gets lost on the way: the page tries again by itself, twice, and then says so |
| `sound.mjs [tunes] [beds] [small]` | how loud every recording is where it leaves the game |
| `play.sound.mjs 0 1 26 40` | starts real levels and says which tune and backgrounds are heard. `LOUD=1` measures the balance between music and background, `LOST=.mp3` loses all sound files on purpose |
| `mix.mjs [part of a name]` | every place at walking speed and at full speed: how far the tune stands in front of the background. Aim for 6 or more, 4 when something chases you |
| `seams.mjs`, `change.mjs` | do all loops close without a jump, and does one tune end before the next begins |
| `mend.mjs` | are the four buttons of "Something wrong?" any good |
| `cut.mjs LEVEL 1` | leaves a level in the middle of its film and looks whether anything of the film turns up in the next one |
| `safari.mjs 26,40,53,62` | the same game in Safari's engine on Linux, with sound (its first lines say what to install). **Run it after every change to the sound:** it finds what Chrome forgives |
| `dbg3.mjs LEVEL SECONDS EVERY "[js]"` | traces anything while the robot plays |

`GAME=/some/folder` in front of a command tests another copy, for example the unpacked ZIP.

Before publishing: all robots, normal and clumsy, on every level that could be touched by the change. Changes to `player.js` or `solids.js` touch all of them.

## 7. Publishing

1. `node for-claude/stamp.mjs` (gives every file a new version number in `index.html`, so browsers do not mix old and new files, and adds new files to the list).
2. Commit, then `git push origin main main:gh-pages`. It is live a minute later.
3. Open the link and play the first level. In the first minutes GitHub sometimes fails to hand out one of the files. The page then loads again by itself.

For GameDistribution: `python3 for-claude/make-zip.py . who-stole-the-sea-gamedistribution.zip f93f99ec272346fc95bdc482413f9238`. It puts the whole game into one script (starts faster, also runs on iPhones from iOS 15.4, which do not know import maps), writes the ID into `config.js` and leaves everything out that points to another site. Unpack it and test that copy. Their rules want the ZIP to be as new as the version on GitHub, so make a new one after every update. **Give every ZIP a new file name.** On 25 December their site refused one with the name of the ZIP before it: "Invalid compressed size". The library with that message (`node-stream-zip`) only says it when the start of one ZIP is joined to the end of another. Store texts and pictures are in the ZIP the owner got (`store/`): the three small pictures without the title, as GameDistribution asks, and the same with the title for other sites.

## 8. Mistakes not to repeat

* **Things without a body.** `model()` only makes things solid when `k.auto = true` or a part says `hit: 1`. Half a world was walk-through because of this. Run `solid.mjs` on every new map.
* **`this.x = null` in a constructor hides a method `x()`.** The edges of three worlds stood open because of one such line, and no robot noticed, because robots do not try to leave.
* **Ground is not a wall by itself.** `Player.cliff()` stops you at steep ground, `Deep.bound()` stops you where the roof comes down. New kinds of stages need the same care.
* **A big prop placed with `ground.at()` moves when you change the ground under it.** Give it a fixed `y`.
* **Robots get stuck on corners.** `window.wiggle` walks them round. Switch it off on maps where standing still is part of the game.
* **Waiting for something that never comes.** Everything that needs the player to stand somewhere must also work when he is two metres away.
* **Never change the save keys** or the numbers of finished levels.
* **iPhone Safari** pauses sound until the first tap, has a bar at the top that comes and goes, and takes the graphics away when memory runs out. Free what a stage made (`Stage.free`).
* **Never write `vh` in the CSS.** While Safari on an iPhone shows its bar, `100vh` is higher than what you see. That left an empty strip beside the loading picture. Use `calc(50*var(--vh))`, and test with `bars.mjs`.
* **Two tunes at once are a mess.** Fade the old one out first, `change.mjs` shows it.
* **Safari forgets marks.** Whatever you write on a gain (`v.gain.bed = ...`) is gone when no variable holds that gain. In Safari the recording of the giant wave never started because of this.
* **Rushing noise covers the music.** Rides used to be as loud as their tune. When you add a stage, run `mix.mjs`.
* **A film goes on after its level is gone.** `g.cut()` stops it, `levels.play()` calls it. Without it the Kraken's life bar turned up in level 1.
* **A quiet test machine lies about loudness.** Measure sound on an empty page (`sound.mjs`), not beside the running game.
* **Search and replace over all files** once changed the address of the cloud save. Look at every hit.

## 9. Adverts

The owner lives off them, so they matter. His rule: **no advert that skips a level.** GameDistribution's rules: only after a press of a button, never in the middle of a level, the game stands still and is silent while one plays, and afterwards it waits for the player.

* **Breaks** (`portal.rest()`, through `ui.go(fn)`): on Play, Next level, Again, Try again, choosing a level, and when the menu is closed in Explore. The site decides whether it shows something. The game never waits longer than 8 seconds, and it goes on when the script is blocked. For 60 seconds after a chosen advert there is no break.
* **Chosen adverts** (`portal.reward()`, violet buttons made by `ui.adBtn()`): double the moonglass of a level, get up again with full hearts, 45 more seconds, hold the sea back for 45 seconds, a better start for the next try, +75 moonglass at Bram's table (5 a day), twice the daily gift. Paid out only after `SDK_REWARDED_WATCH_COMPLETE`. The buttons are not there when there are no adverts.
* **Second chances:** once per run. `levels.js` `rescue(R)` decides which one fits, `carry(R)` puts the player back. Every kind of stage has its own `revive()` (`surf.js`, `slope.js`, `walk.js`, `cart.js`). **A new kind of stage needs one too.** Test it with `rescue.mjs`.
* **An advert that comes late,** in the middle of a level, stops the game and ends in the pause menu. `hold()` in `portal.js` does that.
* On GameDistribution the game also finds its ID in the address, so a ZIP without an ID shows adverts there too.

## 10. Sound

The owner loves the music ("Wow I like it"). It is one band in one room: harp, flute, clarinet, strings, marimba, small bells, soft drums. New tunes must belong to it.

**Which tune where** (the key is the `song` of a level or stage):

| Key | Where |
|---|---|
| none | the islands: `isles`, and its quiet sister `dusk` while the sea is away. The start screen always has `isles` |
| `surf`, `ice`, `temple`, `cave` | the four worlds |
| `race`, `mine` | races, the mine cart |
| `boss`, `storm` | big fights, something chases you |
| `glow` | secret levels |
| `hush` | films, and where you have to be quiet |
| `jam`, `end` | Drum mountain, the end of the story |

**In the game**

* `rec.tune(key)`: one tune at a time. The old one is nearly gone before the new one begins. Trying a level again does not start its tune again.
* `rec.bed(key, loudness, speed)`: backgrounds (waves, wind, cold wind, under water, the giant wave, temple garden, cave drops, board on snow, board on water, cart on rails). Called every moment with how loud it should be, 0 stops it. A stage says what it wants in `backs()`.
* `rec.play(key, {...})`: small sounds, all of them in `fx.mp3`. Four steps for each kind of ground, water, gulls, the crab, the chest. The villagers talk with an instrument each (`SAY` in `audio.js`).
* Every one of these returns `false` when its file is not there. Then `audio.js` makes the sound itself, as it did before there were recordings (`songs.js` still holds the old tunes). So a lost file is never silence and never an error.
* A file is fetched when it is wanted and dropped when memory gets tight (`tidy()`). A tune is 1 MB to load and 30 MB in memory.
* Everything goes through one `AudioContext`. An advert or a pause stops it as a whole, so nothing can play on.

**Making new ones** (Python with numpy and scipy, plus ffmpeg; run everything inside `for-claude/music/`)

1. Instruments: `git clone https://github.com/sgossner/VSCO-2-CE` into that folder (3 GB, a sparse checkout of the folders named in `SETS` and `DRUMS` is enough). `studio.py` tunes every single recording and holds the band. `intune.py` measures every note the tunes use a second time and names those that are off.
2. Write the score in `tunes.py`: chords as `'Bm | G | Em7 F#7'`, tunes as `'D5:4 F#5:2 E5:2'` (note:sixteenths, a bar adds up to 16). `python3 tunes.py ice` plays it into `ice.npy` and reports notes that rub, how far the tune stands in front, and how loud each part is.
3. `compare.py` puts all tunes side by side: clicks, notes from outside the key, bass and treble. Stay near `tune1`.
4. `loops.py` (backgrounds) and `fx.py` (small sounds) are built the same way from the free recordings named in `sound/CREDITS.txt`: folder `oga` holds the repos `zuujis-cc0/opengameart-sound-effect-9` to `-12`, folder `package` the npm package `game-sound-effects`.
5. `python3 export.py ../..` writes `sound/*.mp3` and `js/soundlist.js`. The list also holds a mark for every file (`VER`), so browsers fetch a tune again when it has changed. It needs the finished `.npy` files of all tunes, so play all of them once.

Rules that made it work: stay in keys that share notes with the bells and coins (D, G, E minor, B minor). Nothing in the backing may lie a half step from the tune. Drums are tuned to the key. Each mp3 has a little of its own end in front and of its beginning behind, because browsers add a bit of silence to an mp3. Nobody here can hear it, so send the owner a sample before changing much.
