# Levels 75 to 100: the plan

Written by the Claude who built levels 1 to 74 (December 2026), for whoever builds the rest.
Read `START-HERE.md` first. How the code works is in `HOW-IT-WORKS.md`.

The owner asked for: 100 levels, all worlds, all extras, a story twist chosen by Claude, and a game that keeps getting harder.
He played on an iPhone held sideways. Everything below has to work there first.

---

## 1. The story, and where it stands after level 74

**The secret of the whole game:** the moon is not a moon. It is the shell of an enormous crab. Six hundred years ago she lost an egg. Every few minutes she pulls the sea away so she can look for it on the seabed. The egg hatched long ago. What came out is **Skitter**, the crab you ride.

So the answer to the title is: *a mother, looking for her child.*

**What the player knows by now**

| Where | Clue |
|---|---|
| Level 24, the lamp | Lighting it woke somebody. Two eyes look out from under the moon now and then (`stage.awake`). |
| Captain Pok, world 2 | He heard something with eight legs crying under the ice. |
| Old Frostback, level 49 | "That up there is a shell. Somebody lives in it." She came down once to lay an egg. Then it was gone. |
| Quill's wall, world 3 | A missing person notice. Six hundred years old. |
| The Tide Keeper, level 61 | He hid the bell so she would not hear it. The little one is alive. It has six small feet and somebody on its back. |
| The Kraken, level 74 | The egg fell down her hole. It hatched. She blew the baby back up with bubbles. She gives you **half** of the shell. |
| The film after 74 | The half shell fits Skitter. The moon sees it. "Next: a fleet of ghost ships. After that, the moon." |

**What happens next**

* **World 5, the ghost fleet (75 to 87).** The ghost captain has the **other half** of the shell. He uses it as a ship's bell because it rings so nicely. Beat him, get it, and the egg is whole.
* **World 6, the moon (88 to 100).** You and Skitter go up. The mother thinks *you* are the thief. At level 99 Skitter puts on both halves and walks out to her. At level 100 you bring the sea home.

Nobody dies and nobody is evil. Everybody in this game is tired, lonely or badly informed. Keep the jokes dry and short. Skitter never speaks.

**Lines that must be paid off in the end:** the moon opening her eyes, the missing person notice (Quill takes it down), "for now" on the start screen, the Moon Trials.

---

## 2. World 5: The ghost fleet (levels 75 to 87)

**Chapter number:** `ch: 12`. **Name on the map:** `The ghost fleet`. **Stages:** `fleet` (sailing), `deck` (on foot, on ships and islets), `manta` (flying).

**Idea.** The sea is gone, so ghost ships should be stuck. They are not. They bring their own water along: a flat, glowing, see-through sheet of **ghost water**. You can sail on it, and look right through it at the seabed far below. That is the picture of this world. Make it beautiful: wrecks, whale bones and ruins under your boat, lit from above.

**Look.** Night, fog, teal ghost light against warm yellow lanterns. Ghosts are pale teal and a little see-through. Your boat and everything alive is warm. Fog about `.016` to `.024`, never so thick that you cannot see where to go. A light in the fog always means something.

**Music.** `fleet`: slow shanty in a minor key, accordion and low drum, 92 bpm. `duel`: the same tune at 140 bpm. For boarding use the duel song without the melody.

**Film before 75 (12 seconds, can be skipped).** The dark beach. A ship's bell in the fog. A ship slides over the dry seabed with a carpet of glowing water under it. It stops at the lamp. A voice: "Permission to dock. We have been waiting for water for six hundred years." The title: *The ghost fleet*.

### New toys

* **Sailing.** Stick left and right steers, forward is more sail, back is less. No wind to think about. Speed 6 to 14 m/s, a small drift, a hop on the jump button (you already have `Boat.vy`). Bumping into something costs speed and makes a noise, never a heart.
* **Cannons.** The Hit button fires. The gun aims by itself at the best target within 34 m that lies to your left or right (inside 40 degrees). Reload .55 s. The ball flies in an arc with a light trail. A yellow ring shows what you would hit.
* **Ghost ships.** They circle you at about 22 m. Before they shoot, their gun ports turn red for .8 s and a **red strip** lies on the water where the balls will land. Sail out of the strip. Same language as the Kraken's arms, so nobody has to learn it again.
* **Moonlight makes ghosts solid.** On foot a ghost can hurt you anywhere, but you can only hit it while it stands in a patch of moonlight. Patches drift slowly over the deck. So you lure them. This is the one new idea of the fighting here. Do not add a second one.

### The levels

Stars: one for finishing, one for the time (`par`), one for the special wish in the list.

| No. | Name | Line under the name | Kind | Par |
|---|---|---|---|---|
| 75 | Borrowed water | It is not real water. Do not tell the boat. | sail | 55 s |
| 76 | Knock knock | Somebody left barrels everywhere. Practise on those. | sail | 60 s |
| 77 | The first ghost | He died of politeness. He would like you to go first. | duel | 70 s |
| 78 | Boarders | They did not wipe their feet. They do not have feet. | on foot | 65 s |
| 79 | X marks nothing | Five islands. Two of them are lying. | sail and on foot | 95 s |
| 80 | The convoy | Three small boats, one big sea, and you. | sail | 90 s |
| 81 | The dead heat | A race against people who have nothing left to lose. | race | 75 s |
| 82 | Round and round | Whirlpools are only corners that will not stop. | sail | 60 s |
| 83 | Do not blink | They only move when you look away. | on foot | 80 s |
| 84 | The fort | It has eight cannons and one door. | sail | 95 s |
| 85 | Something with wings | It has been following the boat since Tuesday. | fly | 62 s |
| 86 | The long night | The flagship has seen you. | chase | 70 s |
| 87 | Captain Nobody | He forgot his name. He did not forget the cannons. | boss | 150 s |

**75 Borrowed water.** Goal 1: sail through 8 lantern buoys in order (`tok` with `order: 1`, 9 m wide). Goal 2: moor at the lightship and talk to the ghost pilot. Rocks get closer together from buoy 5 on. Special star: do not bump into anything. Teaches: steering, then more sail, then the hop over a sandbar at buoy 6.

**76 Knock knock.** Goal: break 14 floating barrels, the last four drift. Two rafts carry a chest. Special star: use 20 shots or fewer. Teaches: turn your side to it, then fire. Put the first barrel exactly beside the start so the very first press works.

**77 The first ghost.** One ship, 4 hits. He bows before every volley. Goal 1: beat him. Goal 2: hook his lantern as it floats by (it lights your bow from now on, a warm lamp on the boat in every later level). Special star: get hit once at most. A crate with a heart floats by when you are down to 2.

**78 Boarders.** On foot on your own deck, 26 by 9 m, with a mast to hide behind and two hatches. Three waves: 3, 4 and 5 ghosts. Goal: send 12 ghosts home. Moonlight patches: two, 3 m wide, drifting at 1.2 m/s, from wave 3 on only one. Special star: get hurt once at most. The hook pulls a ghost towards you, so you can drag one into the light. Say so in the coach line.

**79 X marks nothing.** Five islets in a bay 160 m wide. Goal 1: find the 3 real chests (moor, walk, dig). The two lying ones hold a jack-in-the-box with a note that says "Try the other one", and a seal asleep on a box. Goal 2: be back at the lightship before the fog closes (75 s after the third chest, shown as the normal clock). Special star: open the box with the seal's fish in it. **The golden shell of this world** lies behind the waterfall on the north side of the furthest islet.

**80 The convoy.** Hessa, Tor and Tansy each row a small boat over 400 m. Four ghost ships come in pairs. The boats have 3 lives each and sing when they are frightened (three voices, a chord, and the chord gets thinner when you lose one). Goal: bring them to the harbour. Special star: all three. You lose only when all three are lost.

**81 The dead heat.** Three ghost ships, 10 gates, one lap of about 900 m. Two shortcuts: the ribs of a whale (narrow) and a whirlpool that throws you out faster. Reuse the rubber band of the Turnabout (level 10): rivals are never more than 40 m away. Special star: win by 3 seconds.

**82 Round and round.** Six whirlpools. In the outer ring the water carries you round and faster, in the middle it pulls you under (one heart, put back). Goal: reach the far side, 420 m. Jumping out of a whirlpool at speed crosses a sandbar. Special star: collect the 8 lights in the outer rings.

**83 Do not blink.** Below deck in a big wreck: 6 rooms, dark, one lantern in your hand. The crew are statues while they are in the picture. When they are outside it they come closer, 3.4 m/s, and you hear floorboards. Goal 1: find 3 keys. Goal 2: open the captain's cabin. Test for "in the picture": angle to the camera direction under 38 degrees and nothing solid in between. When one touches you: one heart and it lets go for 4 s. Special star: never be touched. Keep it exciting, not cruel: no loud shock sounds, faces are embarrassed, not horrible. In the cabin: the captain's empty hook for a bell.

**84 The fort.** Sail around a round fort (radius 34 m). 8 cannons in two rows, each needs 2 hits. Mortar shells show a round red patch on the water for 1.3 s. When a row is out, the gate opens and four small rafts come out. Goal 1: silence 8 cannons. Goal 2: break the door (5 hits, while the last mortar keeps firing). Special star: lose no more than 2 hearts.

**85 Something with wings.** The **manta ray** at last: warm, huge, friendly. You fly through fog, rigging and falling masts. Same way of playing as `fall.js`, but forward: you move inside a window 9 m wide and 6 m high along a curved line, 780 m, 15 to 21 m/s. Diving gives speed, pulling up costs it. Obstacles: crossing masts, sails with one hole, chains, a whole ship sideways. Special star: 50 lights. From here on the manta can be called on the islands with the whistle (see extras).

**86 The long night.** A river of ghost water between cliffs, the flagship behind you the whole time (`canal.js` with `chase`). Its bow gun makes red strips ahead of you. Every third bend there is a rope you can cut with a shot, and rocks fall behind you: the flagship loses 30 m. 900 m. Special star: drop the rocks four times.

**87 Captain Nobody.** Three parts, one health bar of 15.
1. *Ship against ship.* His ship has three masts. 3 hits bring one down. After each mast he rams: a long red strip, hop over the wave or turn away.
2. *On his deck.* The ships lock together, you swing across with the hook (one press, cannot fail). He fences: a cut from the right, a cut from the left, a lunge. All three are shown by his blue sword drawing the line first. He is only solid in the moonlight, and he knows it, so he waits at the edge. Pull him in with the hook. 6 hits.
3. *The sword is gone.* He sits down on a barrel. Goal 2: talk to him.

> "Enough. My arm has been dead for years anyway."
> "The bell? It is no bell. It came down with the last tide there ever was. It rings better than the old one."
> "Take it. ... Wait. There is something written on the old one, underneath."
> "*Captain Marigold Finch.* That is me. That is my NAME."

From now on the health bar, the talk window and the credits say Captain Finch. Special star: lose no more than 2 hearts.

**Film after 87 (16 seconds).** Deck of his ship. The two halves of the shell click together on Skitter. It rings by itself, very softly. All the ghost water goes flat. Above, the moon opens both eyes and holds still. Finch: "She has been looking for that longer than I have been dead. Somebody should take it up to her." You: a look at Skitter. Finch: "How? The way everything gets up there. She pulls." Then drops of sea rise out of the ground, slowly, hundreds of them, like balloons. Title: *Next: the moon.*

**More of world 5**
* **Endless, "Night watch"**: ghost ships in waves, every fifth wave the fort's mortars join in. Score: ships times combo. Opens after 84. Stars at 1 500, 4 000 and 9 000 like the other endless levels.
* **Secret level, "The ship in the bottle"**: your boat, two centimetres long, on the captain's desk. Sail between a candle, a cup of tea, a compass and a cat's paw that taps the glass. Opens with the golden shell (`save.shells.ghost`).

---

## 3. World 6: The moon (levels 88 to 100)

**Chapter number:** `ch: 13`. **Name on the map:** `The moon herself`. **Stages:** `moon` (on foot, light), `drops` (swimming up), `orbit` (manta), and the slope and wave engines with new skins.

**Idea.** You land on what you have seen in the sky since level 1. Close up it is clearly a shell: growth rings as wide as roads, barnacles where you expected craters, pearl dust instead of sand. The missing sea hangs around it in the sky as drops, from the size of a melon to the size of a hill. Below you: your own world, brown and dry, with one tiny lamp burning. The player lit that lamp in level 24. Always keep it in the sky.

**Look.** Black sky with real stars, hard white light, pearl colours in the shadows (pink, mint, cream). No fog. The drops of sea are the only strong blue. Reuse the water shader's colours for them.

**Music.** `moon`: almost nothing, a high music box and long notes, 70 bpm. It picks up one instrument per level. At level 100 it is the song of level 1 with the whole band.

**Film before 88 (10 seconds).** Skitter jumps into a rising drop, looks surprised, and floats away. You run and jump after her.

### New toys

* **Light feet.** `this.grav = .38`. A jump goes 5 to 6 m high and lasts two seconds. There is no air, so the cape does not open: a second press gives one short push instead, once per jump (new: let `doLand` in `player.js` ask the stage before it opens the cape). Lamps, coins and enemies are placed for jumps of 9 to 14 m.
* **Drops of sea.** Inside a drop you swim in every direction. When you leave it you keep your speed. Within 4 m of another drop you are pulled gently towards it. Missing one costs no heart: the moon's pull brings you back to the last drop in two seconds.
* **She looks.** Now and then an eye opens and looks at you. Stand still while it looks. Used in 96 and 99, first shown harmlessly in 89.

### The levels

| No. | Name | Line under the name | Kind | Par |
|---|---|---|---|---|
| 88 | Up | The stairs are made of sea. | drops | 65 s |
| 89 | One small hop | One giant bump on the head. | on foot | 50 s |
| 90 | House guests | She has lodgers. They did not expect visitors. | fight | 60 s |
| 91 | Skitter, higher | She has never been this high. Neither have you. | ride | 55 s |
| 92 | Falling stars | Make a wish. Then move. | survive | 60 s |
| 93 | The far side | Nobody has ever seen it. It is quite dark. | on foot | 85 s |
| 94 | Moon golf | The pearls were here first. The holes were too. | puzzle | 80 s |
| 95 | Ring road | All the way around the moon, on a fish. | fly | 66 s |
| 96 | Inside the shell | Wipe your feet. Be quiet. She is awake. | on foot | 90 s |
| 97 | Down her arm | This is not a hill. Do not tell her that. | slide | 62 s |
| 98 | Every last drop | Somebody has to put it back together. | puzzle | 80 s |
| 99 | Mother | She thinks it was you. | boss | 160 s |
| 100 | Bring it home | All of it. Mind the step. | wave | 95 s |

**88 Up.** 130 m straight up through about 34 drops. The first five touch each other, then gaps grow to 9 m. From 60 m on some drops spin, two have fish in them who push you, one is ice cold (Captain Pok's puffin is in it and wants a lift: it sits on your head until the top). Special star: 10 lights. Reuse the camera and the course idea of `fall.js`, upside down, but let the player swim freely.

**89 One small hop.** The first steps. Goal 1: jump to 3 flags over barnacle craters. Goal 2: plant your lamp on the highest ring. While you plant it, the ground breathes, once, and one eye opens far away and closes again. Nobody says anything about it. Special star: 14 jumps or fewer.

**90 House guests.** Hermit crabs in odd houses: a teapot, a helmet, a lighthouse. 12 of them. A hit sends them off in a slow arc, they shout and come back annoyed, so hit them **into the big crater**. Special star: knock 6 into the crater with one hit each.

**91 Skitter, higher.** Ride Skitter over canyons between the growth rings, 760 m, jumps of 25 to 40 m. She gets happier the higher you are: small stars, faster legs. Three ways through, the high one is hard and full of lights. Special star: 10 lights.

**92 Falling stars.** 60 seconds in a crater 44 m wide. Shadows show where stones land: 1.2 s early on, .7 s at the end. Glowing ones break open: collect 6 pieces before they go out. Special star: do not get hurt.

**93 The far side.** Pitch dark. You carry a glowing pearl. Put it down and it makes a safe circle. Throw it (Hit) and it lights where it rolls. Shy things with too many eyes come close when you stand in the dark and run from light. Goal 1: carry the pearl to 4 sockets, each opens a part of the ring. Goal 2: walk out into the light. Then turn round: from here you can see her sleeping eye, closed, as big as a hill. Reuse the lamps of `deep.js` (`U.uLampP`) and the feel of level 72. **The golden shell of this world** is behind the third socket, you have to leave the pearl to get it.

**94 Moon golf.** Three holes. Hit a pearl with your moon stick: hold for power, a dotted arc shows the way, it flies far and slowly. Barnacles bounce it, sand stops it. A hole in one opens nothing, but the crowd of hermit crabs cheers. Goal: all three pearls in. Special star: 7 hits or fewer. Always let the player try again at once; a pearl that falls off comes back.

**95 Ring road.** The manta again, faster (18 to 25 m/s), low around the curve of the moon, sea drops as gates, asteroids as walls, once straight through a drop as big as a house (slow, blue, fish all around, silence, then out again with a bang). 940 m. Special star: 70 lights. The world below turns past once. Let the player see all six worlds from above: ice, temple, hole, reef.

**96 Inside the shell.** A spiral corridor like a nautilus, 5 rooms going inward and up, mother-of-pearl light. In every room an eye opens for 2.5 s every 7 s, with a low sound one second before. While it looks: stand still or be behind something. Seen: everything shakes, you are put back to the door of the room (one heart). Moving floors in room 3, sleeping hermit crabs you must not wake in room 4. In room 5: six hundred years of drawings on the wall, all of them of a small crab. No text. Special star: never be seen.

**97 Down her arm.** She has noticed. You leave through a window and slide down her arm on half a sea shell, 980 m (`slope.js`). Her other claw comes down in front of you: a round shadow first, then the claw stays in the way for a moment and can be used as a ramp. Special star: 80 lights.

**98 Every last drop.** A crater with 24 drops of different sizes floating in it. Pull them with the hook: two that touch become one. Little pumps of the hermit crabs steal from the big one: knock them over. Goal: one drop with all the sea in it (a meter from 0 to 100 percent, it is the same sea as in the logo on the start screen). Special star: before the pumps have taken 10 percent.

**99 Mother.** Not a fight. She is as big as the sky and you never hurt her.
1. *Claws.* You stand on the rim of the shell, a ring 60 m wide. She sweeps, she stamps, she pinches, each with its red strip. After each mistake her claw is stuck: **ring the bell on it** (the pocket bell from world 3). She stops and listens, then shakes her head. Three bells.
2. *The pull.* She pulls the way she pulls the sea. Everything that is not tied down flies up. Hold on with the hook, from stone to stone, 12 s. In between: her eye, very close, sad, not angry.
3. *Skitter.* Skitter comes out, wearing both halves. She is small and the claws do not know her yet. **Stand between them** for 20 s: hit the falling stones away. Then the button says *Show her*. Press it.
4. She looks. Everything goes quiet. She lowers one claw to the ground, very slowly, and Skitter walks up it.

There is no win music. There is the sound of the sea, far away, for the first time in the level. Special star: lose no more than 2 hearts. Goal line of part 3: "Do not let anything touch Skitter".

> The mother speaks once, in the small text at the bottom, in the way whales sing: "Oh."

**100 Bring it home.** The wave engine of world 1, but this wave is *all the sea there is* and it is going home. Skitter rides in front, you behind her. 1 500 m, everything you know comes past on the shore and in the water: puffins sliding along, the temple's stone hands applauding, bats, a mine cart full of gems, the Kraken waving with eight arms, Frostback, Captain Pok saluting, Finch's fleet on real water with real wind in the sails. It is a victory lap: falling costs nothing but a little time. Special star: 120 lights.

**Last film (30 seconds, can be skipped).** The lantern beach at dusk, high tide, for good. The village is there. Quill takes the missing person notice off the wall. Skitter stands in the shallow water with you. The moon comes up, opens her eyes, and waves one claw. The sea goes out a little and comes back. Skitter waves. "Every evening," says the text, "she pulls the sea a little closer. So the two can wave." Then the logo, full of water to the top, and the names of everybody who was in it. Then: *Moon Trials are open. The islands are yours.*

After that: on the start screen the moon has her eyes open and blinks. `$('tag')` reads "All of it is back. She waves at eight."

**More of world 6**
* **Endless, "Higher"**: from drop to drop, how high can you get. A storm of foam rises below you. Score is metres plus lights. Opens after 88. Stars at 1 500, 4 000, 9 000.
* **Secret level, "Lost and found"**: the room where she keeps what the tide brought her: umbrellas, one shoe of everybody, a complete ship, last year's calendar. All golden shells you found stand on a shelf. A quiet treasure hunt, 60 lights, no enemies. Opens with `save.shells.moon`.

---

## 4. The extras

Build them after world 5 or after world 6, whichever is easier to test. None of them may be needed to finish the game, and none may cost real money.

1. **Star chests.** One chest for every 15 stars (300 stars in all, so 20 chests). A chest opens with a little show and gives one thing you choose from three. Shown on the level map as chests between the levels. Things: 6 pets (puffin, seal, small ghost, lamp bug, baby kraken, moth), 10 hats, 4 outfits, 5 boards, 4 sails. Save as `save.chests = { open: n, have: [ids], pet, hat }`.
   * Pets follow you with a small delay and hop. They do nothing useful. One draw call each, no shadow on low.
   * Hats sit on the head bone; test with all hair styles.
   * Boards: the flag `eelboard` (won in world 1) already exists.
2. **Daily challenge.** One level per day, the same for everybody: seeded by the date (`YYYYMMDD` as the seed). Take a random finished level type and add one twist from a list of 8: only one heart, half gravity, no hook, twice as fast, night, giant, mirror world, lights are worth double. Reward 100 pearls and a stamp in the journal. After 7 stamps a chest.
3. **The manta on the islands.** The whistle gets a second page: Skitter, boat, manta. Three minutes of flying, then she needs a rest. She cannot land on ships or houses: put the player down beside them.
4. **Museum in the village** for the six golden shells. When all six are there: the hat "Shell".

Endless levels, secret levels and golden shells exist for worlds 1 to 4 (`save.shells.surf`, `.ice`, `.flip`, `.cave`). Add `.ghost` and `.moon`.

---

## 5. How hard should it get

What worked so far, measured with the test robots:

* A careful robot wins every level and loses 0 to 2 hearts (the walrus of level 49 takes 2 to 5, that is the upper limit). A clumsy robot (slow, shaky, forgets every third thing) must also win, with up to 4 of 5 hearts lost.
* `par` is about 1.6 times the time of the careful robot.
* Every level shows its new thing **safely once** before it can hurt.
* Three things may be difficult at the same time, never four.
* Red strip or red ring always means: something lands here. Yellow means: this is where you go. Never use the two colours for anything else.
* After every second failed try a level gets a little easier by itself, three times at most (`rough(n, ease)`), and nobody is told.
* Levels are 45 to 100 seconds long. Bosses may take 160.

Raise the difficulty by asking for two known things at once, not by more health or more damage.

---

## 6. Order of work

1. **World 5**: `fleetkit.js` (ships, ghosts, ghost water, sky) → `fleet.js` (sailing, cannons) → robot for sailing → levels 75, 76, 77, 81, 82 → `deck.js` and on-foot levels 78, 79, 83 → 80, 84, 86 → `manta.js` and 85 → boss 87 → the two films → endless and secret → map page and picture → all robots, all sizes → publish.
2. **World 6**: `moonkit.js` → `moon.js` (light feet, drops) → 88, 89, 90, 92, 94, 98 → 91, 93, 96 → 95, 97 → 99 → 100 → films → endless and secret → publish.
3. **Extras**, then the last round: texts that say "so far" (search for `so far`, `74` and `To be continued`), start screen, store texts and pictures, GameDistribution file.

Publish after every world. The owner likes to play what is ready.
