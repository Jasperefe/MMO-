# Start here

This folder is for the Claude who carries on with this game. The player never sees it.

**Game:** Who Stole the Sea? (first called Moonpull). A 3D adventure in the browser, made with three.js, no build step.
**Play it:** https://jasperefe.github.io/MMO-/
**Repo:** https://github.com/Jasperefe/MMO- (GitHub Pages serves the branch `gh-pages`, which is always the same as `main`)
**State:** levels 1 to 74 are finished, each one can be won, each one was played by test robots. Level 74 ends with a film that says "To be continued".
**Next job:** levels 75 to 100, then the extras.

| File | What is in it |
|---|---|
| `LEVELS-75-100.md` | The plan: story, 26 levels, films, extras, order of work |
| `HOW-IT-WORKS.md` | The code, how to add a world, how to test, how to publish, mistakes not to repeat |
| `test/` | The test robots and picture tools |
| `music/` | The tools that made the tunes, the backgrounds and the small sounds |
| `stamp.mjs` | Run it after changing files, before you push |

## What the owner wants (his words, in short)

* A game that is unique and fun, with the best picture a browser can do. The picture starts at its best setting and must **never** go blurry.
* 100 levels, new and exciting things, getting harder step by step.
* Help for people who play for the first time, so nobody feels lost.
* Played **sideways** (landscape) on phones from 6 inches up, on tablets and on computers.
* The player must **never walk through things**.
* **Single player only** for now. The multiplayer code is still in the game but switched off (`net.js`, `others.js`, `pearl.js`, `help.js`).
* It goes on GameDistribution (he began to send it in on 24 December 2026, game ID `f93f99ec272346fc95bdc482413f9238`) and later on other game sites. Adverts are how the game earns money: place them well, but **never sell a skipped level** (section 9 of `HOW-IT-WORKS.md`).
* The README on GitHub stays a title and one sentence. No play link, nothing else. Put notes in this folder.
* Characters look like an animated film: round, high detail, clothes that move.
* No names, characters or music that belong to somebody else. Recordings must be free for games with adverts, and whoever made them is named on the credits page (pause menu).
* Cozy music and sounds. He heard the first tune and said "Wow I like it" (section 10 of `HOW-IT-WORKS.md`).
* No bug reports and no ratings sent anywhere. The pause menu has "Something wrong?" instead, which mends things on the spot.

He writes short messages, often from his phone. Answer in short, plain sentences. Say what is done, what was tested, and what was not.

## How to begin

1. Read `LEVELS-75-100.md` once, all of it. The story only works if you know the end.
2. Read `HOW-IT-WORKS.md`, then open `js/walk.js`, `js/deep.js`, `js/deepmaps.js` and `js/cavelevels.js` side by side. World 4 is the newest and cleanest example of a world.
3. Play three levels with a robot to see that your tools work (see "Testing").
4. Build world 5 in the order written at the end of the plan. Publish it. Then world 6. Then the extras.

## Not tested so far

Real phones other than the owner's iPhone, a gamepad, real adverts from GameDistribution (only a stand-in and their script without its servers), a real graphics card (all tests ran on a computer without one, so speed was judged by counting triangles and draw calls). Firefox 136 and Safari's engine (WebKitGTK 2.52) were tried on the start screen and one level of each world, with sound.
