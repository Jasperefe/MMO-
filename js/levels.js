// The game as a ladder of levels: what to do in each, what makes it hard, and what you win.
import { Tokens } from './tokens.js';
import { Guide } from './guide.js';
import { Clatter, Urchin, Cannon } from './crab.js';
import { LEN } from './tide.js';
import { stroll } from './way.js';
import { SURF, SURFX } from './surflevels.js';
import { ICE, ICEX } from './icelevels.js';
import { FLIP, FLIPX } from './fliplevels.js';
import { CAVE, CAVEX } from './cavelevels.js';
import { clamp, lerp, rng } from './core.js';

export const CHAPTERS = ['Washed ashore', 'The Turnabout', 'Wind and fire', 'Deep water', 'The Eye', 'Anchor Hollow', 'The moon', null, 'The giant wave', 'The frozen sea', 'Flip the tide', 'Under the Blue Hole'];
const S1 = [26.4, 23.8, 222.6], S2 = [28.4, 38.3, 219], HOLE = [-80, -92], ARENA = [96, -58];
const on = (g, p, h = 1.1) => [p[0], g.floorAt(p[0], p[1], p[3] ?? 60) + (p[2] ?? h), p[1]], sea = p => [p[0], p[2] ?? 1.1, p[1]];
const P = g => g.player.pos, far = (g, x, z) => Math.hypot(P(g).x - x, P(g).z - z), spot = (g, x, z, near = 5, up = 2.4) => ({ x, y: g.floorAt(x, z, 60) + up, z, near });
const reach = (x, z, r, land = true) => g => far(g, x, z) < r && (!land || g.player.onGround || g.player.mount);
const foe = g => { let b = null, d = 1e9; for (const f of g.foes) if (!f.dead && f.st !== 'dead' && !(f instanceof Urchin)) { const q = far(g, f.x, f.z); if (q < d) { d = q; b = f; } } return b && { x: b.x, y: b.gy + 2.4, z: b.z, near: 6 }; };
const man = (g, id) => { const n = g.folk.by(id); return { x: n.x, y: n.y + (n.eye || 1.5) + .75, z: n.z, near: 3 }; };
// The nearest place where a crab can stand and walk: dry, not steep, nothing in the way
const firm = (g, x, z) => { for (let r = 0; r < 16; r += 1.5) for (let i = 0, n = r ? Math.ceil(r * 3) : 1; i < n; i++) { const a = i / n * 6.283, X = x + Math.sin(a) * r, Z = z + Math.cos(a) * r, y = g.ground.at(X, Z), q = { x: X, z: Z }; if (g.ground.slope(X, Z) < .85 || g.tide.level(X, Z) > y + .3) continue; g.solids.push(q, .9, y + .3, y + 1); if (Math.hypot(q.x - X, q.z - Z) < .05) return [X, Z]; } return [x, z]; };
const crabs = (g, L, wait = 1.5) => L.forEach(([x, z, tier = 0], i) => { [x, z] = firm(g, x, z); const f = new Clatter(g, x, z, tier); f.keep = 1; f.cool += i * .5; f.set('wake'); f.t = -wait - (wait && i * .5); g.foes.push(f); });
const lit = (g, id) => g.save.lit.includes(id);

// One level: where you start, the state of the sea, what to do, and the three stars.
// par: seconds for the second star. star: what the third one asks for. low: the sea is out and must not catch you.
export const LEVELS = [
  { ch: 0, name: 'Wake up', text: 'You wash up on a beach. Somebody is waving.', at: [5, 137, 0], tide: [0, 0], par: 80, pay: 30, gift: ['Moonhook', 'hook'],
    setup(g, R, L) { g.save.flags.hook = R.had = !!g.save.flags.hook && g.save.lv.at > 1; const w = L.route([[9, 146], [0, 172], [20, 205], [25, 217]]); R.extra = L.tok.put('shard', L.along(w, 8, 10, 6)); },
    star: { t: 'Collect the 8 moon shards', n: 8, c: (g, R) => R.extra.got },
    goals: [
      { t: 'Say hello to Pip', s: 'The arrows show the way', who: 'pip', at: g => man(g, 'pip'), coach: ['walk', 'talk'], say: ['You are awake! I poked you with a stick and you said something about soup.', 'Keeper Maro is up at the lighthouse. He finds everybody who washes up. Follow the lights!'] },
      { t: 'Follow the lights', s: 'The last one is up high', coach: ['look', 'jump'], tok: { k: 'light', order: 1, r: 1.9, p: g => [on(g, [2, 150]), on(g, [5, 160]), on(g, [3, 170, 3.5])] }, coachAt: [0, 2] },
      { t: 'Meet Keeper Maro', s: 'He is at the lighthouse', who: 'maro', at: g => man(g, 'maro'), coach: ['', 'talk'], say: ['There you are. The sea left you on my beach, so I suppose you are mine to look after.', 'See the moon? Every few minutes it pulls the whole sea away. Then it gets tired and lets go.', 'This lamp used to keep it in line. Then it lost its five lenses, and now the moon does as it likes.', 'You will need this. It is a moonhook.'], after: (g, done) => g.give('hook', done) },
    ], tip: 'Follow the arrows on the ground. They always lead to what comes next.' },

  { ch: 0, name: 'The big swing', text: 'Swing up the lighthouse and wake the moon.', at: [20.5, 212.5, .55], tide: [0, 0], pitch: -.34, par: 65, pay: 35, setup(g, R, L) { R.extra = L.tok.put('light', [[26.4, 32.5, 194.5], [21.8, 27.4, 172.7], [17.2, 22.5, 151], [12.6, 17.5, 129.4]], { r: 4.6 }); },
    star: { t: 'Fly through all 4 lights', n: 4, c: (g, R) => R.extra.got },
    goals: [
      { t: 'Swing to the shining stone', s: 'Look up at the tower', k: 'swings', at: () => ({ x: S1[0], y: S1[1] + 1.2, z: S1[2], near: 2 }), coach: ['hook'], trail: false },
      { t: 'Swing to the top', s: 'There is another stone above you', done: g => P(g).y > 36 && g.player.state !== 'zip', at: () => ({ x: S2[0], y: S2[1] + 1.2, z: S2[2], near: 2 }), coach: ['hook'], trail: false },
      { t: 'Ring the Moon Bell', s: 'It hangs over the edge', bell: 1, at: g => g.bellAt(), coach: ['bell'], trail: false },
      { t: 'Glide down to the sand', s: 'Jump off, then jump again in the air', done: reach(8, 104, 12), at: g => spot(g, 8, 104, 8, 5), coach: ['glide'], trail: false },
    ], tip: 'Point the camera at a glowing stone. When a ring closes around it, throw the hook.' },

  { ch: 0, name: 'Sunken treasure', text: 'Pull up 3 treasures and bring them home before the sea does.', at: [5, 121, Math.PI], tide: [2, 150], low: 1, par: 75, pay: 40, gift: ["Bram's workbench is open: buy upgrades between levels"],
    star: { t: 'Pull up 5 treasures', n: 5, c: (g, R) => R.stat.digs || 0 },
    goals: [
      { t: 'Pull up treasure', s: 'Look for the sparkles', k: 'digs', n: 3, at: g => g.nearDig(), coach: ['dig'] },
      { t: 'Bring it home', s: 'Stand by the lantern to bank it', bank: 1, at: g => spot(g, 11, 152, 2.6, 3.4) },
    ], tip: 'Each treasure takes three pulls. Then run back up the beach to the lantern.' },

  { ch: 0, name: 'Hard shells', text: 'Something down here bites. Teach it some manners.', at: [2, 106, Math.PI], tide: [2, 165], low: 1, par: 60, pay: 45, setup: (g, R) => { crabs(g, [[1, 90]]); },
    star: { t: 'Do not get hurt', c: (g, R) => R.hurt === 0, neg: 1 },
    goals: [
      { t: 'Rip off its shell', s: 'Hits just bounce off', k: 'shells', at: foe, coach: ['rip'], trail: false },
      { t: 'Send it home', s: 'Three good hits', k: 'crabs', at: foe, coach: ['hit'], trail: false },
      { t: 'Beat two more', s: 'Step aside when they raise their claws', k: 'crabs', n: 2, start: g => crabs(g, [[P(g).x - 13, P(g).z - 12], [P(g).x + 13, P(g).z - 13]]), at: foe, trail: false },
    ], tip: 'When a crab lifts its claws it is about to charge in a straight line. Step to the side, then hit it while it rests.' },

  { ch: 0, name: 'Beat the sea home', text: 'You are far out, and the bells are ringing. Run.', at: [-80, -8, .9], tide: [2, 21], low: 1, par: 27, pay: 50, gift: ['Your Cay: your own island to build on', 'build'], setup(g, R, L) { const w = L.route([[-51, 28], [-39, 75], [3, 117]]); R.extra = L.tok.put('shard', L.along(w, 12, 8, 6)); },
    star: { t: 'Collect 10 shards on the way', n: 10, c: (g, R) => R.extra.got },
    goals: [{ t: 'Get back to the beach', s: 'Before the wave does', done: reach(5, 126, 10), at: g => spot(g, 5, 126, 5, 4) }], tip: 'You run faster the longer you go straight. Do not stop to look at the wave.' },

  { ch: 1, name: 'Skitter', crab: 1, text: 'A crab the size of a pony lives by the dock. She likes to run.', at: [-12, 106, -2.6], tide: [2, 165], low: 1, par: 60, pay: 50, gift: ['Whistle, to call Skitter or your boat when you explore', 'whistle'],
    setup(g, R, L) { g.crab.wild = true; g.crab.pos.set(-22, g.ground.at(-22, 98), 98); g.crab.b.first = true; R.extra = L.tok.put('light', [[-66, 58], [-55, 12], [-10, 70]].map(p => on(g, [...p, 5.9])), { r: 3, opt: 1 }); }, end: g => { g.crab.wild = false; g.save.flags.crab = true; },
    star: { t: 'Jump for the 3 high lights', n: 3, c: (g, R) => R.extra.got },
    goals: [
      { t: 'Make friends with the big crab', s: 'She will not bite', ev: 'crab', at: g => ({ x: g.crab.pos.x, y: g.crab.pos.y + 4, z: g.crab.pos.z, near: 4 }), coach: ['tame'] },
      { t: 'Climb on', done: g => g.player.mount === g.crab, at: g => ({ x: g.crab.pos.x, y: g.crab.pos.y + 4, z: g.crab.pos.z, near: 2 }), coach: ['ride'] },
      { t: 'Ride through the lights', tok: { k: 'light', order: 1, r: 4, p: g => [[-38, 86], [-56, 70], [-70, 48], [-76, 24], [-64, 4], [-46, 20], [-36, 44], [-20, 64], [0, 76], [8, 92]].map(p => on(g, p, 2)) }, coach: ['leap'] },
    ], tip: 'Skitter runs the way you look. Turn early, and jump over anything in the way.' },

  { ch: 1, name: 'The crab race', text: 'Sixteen gates. Juno, Tor and Pip think you are slow.', at: [-26, 112, -2.2], tide: [2, 165], par: 62, pay: 55, race: 1, star: { t: 'Finish first', c: (g, R) => R.place === 1 },
    goals: [{ t: 'Finish in the top three', done: (g, R) => R.place > 0 && R.place < 4 }], tip: 'Every gate gives you a push. Cut the corners, but go through every gate.' },

  { ch: 1, name: 'Set sail', boat: 1, text: 'The sea is back, and your boat is waiting at the dock.', at: [-50.5, 119.6, -2.64], tide: [0, 0], par: 55, pay: 55, setup(g, R, L) { R.unlit = lit(g, 'drum'); g.save.lit = g.save.lit.filter(i => i !== 'drum'); g.boat.home(); R.extra = L.tok.put('pearl', [[-10, 104], [22, 62], [54, 90], [84, 50]].map(p => sea([...p, 1.2])), { r: 3, opt: 1 }); }, end: (g, R) => { if (R.unlit && !lit(g, 'drum')) g.save.lit.push('drum'); },
    star: { t: 'Pick up the 4 pearls', n: 4, c: (g, R) => R.extra.got },
    goals: [
      { t: 'Climb aboard', s: 'She is moored at the end of the dock', done: g => g.player.mount === g.boat, at: g => ({ x: g.boat.pos.x, y: g.boat.pos.y + 3, z: g.boat.pos.z, near: 2 }), coach: ['ride'] },
      { t: 'Sail through the lights', tok: { k: 'light', order: 1, r: 4.6, p: g => [[-40, 98], [-20, 88], [6, 80], [36, 72], [66, 74], [96, 66]].map(p => sea([...p, 2.2])) }, coach: ['sail'] },
      { t: "Light Drumtop's lantern", s: 'Run her up the beach and jump off', done: g => lit(g, 'drum'), at: g => spot(g, 141, 50.8, 2, 3.4) },
    ], tip: 'Hold forward for speed. Let go of it to turn tightly.' },

  { ch: 1, name: 'Drum mountain', text: 'Everything on Drumtop is a drum. Use your feet.', at: [143, 53, 1.1], tide: [0, 0], par: 60, pay: 60, setup(g, R, L) { R.extra = L.tok.put('light', g.live.bounce.slice(0, 4).flatMap(b => [[b.x, b.y + 5.2, b.z]]), { r: 2.2, opt: 1 }); g.jam = 0; g.places.jam = 0; },
    star: { t: 'Bounce up into the 4 lights', n: 4, c: (g, R) => R.extra.got },
    goals: [
      { t: 'Bounce on the red drums', s: 'Jump on top of them', k: 'bounces', n: 3, at: g => { const b = g.live.bounce.slice(0, 4).sort((a, c) => far(g, a.x, a.z) - far(g, c.x, c.z))[0]; return { x: b.x, y: b.y + 1.6, z: b.z, near: 2 }; } },
      { t: 'Climb to the top', done: g => far(g, 200, 72) < 10 && P(g).y > 16, at: g => spot(g, 200, 72, 6, 4) },
      { t: 'Play all eight drums', s: 'Jump from drum to drum, or hit them', drums: 1, n: 8, at: g => { const d = g.live.drums.find(d => !g.levels.run?.beat?.has(d.i)); return d && { x: d.x, y: d.y + 1.8, z: d.z, near: 1 }; } },
    ], tip: 'Land on the middle of a red drum and it throws you up.' },

  { ch: 1, name: 'The Turnabout', text: 'The same course, now by boat. The winner takes the first lens.', at: [-26, 112, -2.2], tide: [0, 128], par: 66, pay: 70, race: 1, lens: 'race', star: { t: 'Finish first', c: (g, R) => R.place === 1 },
    goals: [{ t: 'Finish in the top three', done: (g, R) => R.place > 0 && R.place < 4 }], tip: 'Hold forward the whole way and start each turn before you reach the gate.' },

  { ch: 2, name: 'Up to the windmills', text: 'The second lens sits on top of Windmere. Use the stones.', at: [-93, -117.5, -2.5], tide: [0, 0], par: 55, limit: 150, pay: 70, lens: 'wind', setup(g, R, L) { R.unlit = lit(g, 'wind'); g.save.lit = g.save.lit.filter(i => i !== 'wind'); R.extra = L.tok.put('shard', [[-107.6, 13, -112], [-104, 17, -122.6], [-111.7, 28, -123], [-115, 35, -131], [-121, 38.5, -139], [-126, 42, -147], [-131, 45, -153], [-136, 45.5, -158]].map(p => [p[0], Math.max(p[1], g.floorAt(p[0], p[2], 80) + 1.1), p[2]])); }, end: (g, R) => { if (R.unlit && !lit(g, 'wind')) g.save.lit.push('wind'); },
    star: { t: 'Collect 6 of the 8 shards', n: 6, c: (g, R) => R.extra.got },
    goals: [
      { t: 'Light the lantern', done: g => lit(g, 'wind'), at: g => spot(g, -99.8, -121.8, 1.5, 3.4) },
      { t: 'Swing up the cliffs', s: 'Three stones, one above the other', k: 'swings', n: 3, at: (g, R) => { const q = [[-107.6, 10.5, -116.6], [-111.7, 25.2, -128.1], [-121.2, 45.3, -135.4]][Math.min(2, P(g).y > 32 ? 2 : P(g).y > 16 ? 2 : P(g).y > 6 ? 1 : 0)]; return { x: q[0], y: q[1] + 1.2, z: q[2], near: 2 }; }, trail: false },
      { t: 'Take the Lens of Wind', s: 'It is in the temple on the summit', got: 'wind', at: g => ({ x: -136, y: 47.5, z: -166, near: 4 }) },
    ], tip: 'The wind in front of the windmill lifts you up when your cape is open.' },

  { ch: 2, name: 'Ride the wind', text: 'Eight rings in the sky. The windmills will help.', at: [-128, -171, 2.45], tide: [0, 0], pitch: .2, par: 60, limit: 130, pay: 75,
    star: { t: 'Never touch the ground', c: (g, R) => !R.fell, neg: 1 }, tick(g, R, dt, L) { const p = g.player, down = R.i < 1 && (p.onGround || p.state === 'swim'), o = down && R.set && L.tok.next(R.set); if (down && R.set?.got) R.fell = 1; R.low = o && o.y - p.pos.y > 14 && !p.frozen ? (R.low || 0) + dt : 0; if (R.low > 1.4) { R.low = 0; L.back(-128, -171, 2.45, 'Back to the top. Try again.'); } },
    goals: [{ t: 'Fly through the rings', s: 'Jump off and open your cape', coach: ['glide'], coachOnce: 1, trail: false, tok: { k: 'ring', order: 1, r: 4.4, p: () => [[-116, 43.2, -186], [-100.8, 48, -206.2], [-129, 51, -190], [-157, 45.5, -168], [-185.7, 42, -148.4], [-171, 43, -131], [-140, 36, -117.5], [-104, 32, -125]] } }, { t: 'Land by the lantern', done: reach(-99.8, -121.8, 14), at: g => spot(g, -99.8, -121.8, 6, 3.4), trail: false }], tip: 'Fly into the white streaks in front of a windmill and they carry you up. Turn gently.' },

  { ch: 2, name: 'The sky whale', text: 'When the sea leaves, the whales follow it up. One of them passes Windmere.', at: [-129, -159, .75], tide: [2, 150], pitch: -.05, par: 60, limit: 150, pay: 80, setup(g, R, L) { const w = g.critters.wd[0]; w.a = -2.455 - .19; w.dr = -11; w.dy = 5; w.fast = 1.75; R.whale = w; R.extra = L.tok.put('light', [-2.05, -1.93, -1.81, -1.69, -1.57, -1.45].map((a, i) => { const r = 192 + (i % 2 ? 15 : -15); return [Math.sin(a) * r, 55 + (i % 3) * 3, Math.cos(a) * r]; }), { opt: 1, r: 1.5 }); R.extra.hook = 1; }, end: (g, R) => { if (R.whale) R.whale.dr = R.whale.dy = R.whale.fast = 0; },
    star: { t: 'Hook 4 lights from the whale', n: 4, c: (g, R) => R.extra.got },
    goals: [
      { t: 'Hook the whale as it passes', s: 'Wait for it. It is hard to miss.', done: g => g.player.mount?.kind === 'whale', at: (g, R) => ({ x: R.whale.x, y: R.whale.y + 7, z: R.whale.z, near: 2 }), trail: false },
      { t: 'Ride to Glasswood', s: 'Hook the lights as they go by', done: g => far(g, -206, 64) < 66, at: g => spot(g, -206, 64, 20, 16), trail: false },
      { t: 'Jump off and glide down', s: 'Land by the lantern', done: reach(-150.2, 46.6, 26), at: g => spot(g, -150.2, 46.6, 8, 3.4), coach: ['glide'], trail: false },
    ], tip: 'Look at the whale and throw the hook when the ring closes. Miss it and the next one comes round soon.' },

  { ch: 2, name: 'Hot feet', text: 'Ember Stack is hot. So hot that the steam can carry you.', at: [94, -113, 3.0], tide: [0, 0], par: 80, limit: 180, pay: 80, setup(g, R, L) { R.unlit = lit(g, 'ember'); g.save.lit = g.save.lit.filter(i => i !== 'ember'); R.extra = L.tok.put('shard', [[90, 6, -130], [90, 9, -141], [89.2, 24, -156.4], [97, 34, -159], [106, 32.4, -161.5], [146, 25, -172], [150, 14, -190], [145.8, 22, -199.6]].map(p => [p[0], Math.max(p[1], g.floorAt(p[0], p[2], 80) + 1.1), p[2]])); }, end: (g, R) => { if (R.unlit && !lit(g, 'ember')) g.save.lit.push('ember'); },
    star: { t: 'Collect 6 of the 8 shards', n: 6, c: (g, R) => R.extra.got },
    goals: [
      { t: 'Light the lantern', done: g => lit(g, 'ember'), at: g => spot(g, 92.4, -119.8, 1.5, 3.4) },
      { t: 'Ride the steam into the lights', s: 'Jump in and open your cape', tok: { k: 'light', order: 1, r: 4, p: () => [[89.2, 33, -156.4], [128, 45, -166], [145.8, 26, -199.6]] }, coach: ['glide'], coachOnce: 1 },
      { t: 'Cool down in the spring', s: 'Old Fig keeps it warm for you', done: reach(128, -166, 9, false), at: () => ({ x: 128, y: 32, z: -166, near: 4 }) },
    ], tip: 'The steam comes and goes. Stand in it, jump, and jump again to open your cape.' },

  { ch: 3, name: 'Gone fishing', text: 'Odo says fish are easy. Odo says a lot of things.', at: [-54.3, 115, -2.6, 1.3], tide: [0, 0], par: 70, limit: 150, pay: 80, star: { t: 'Do not let one get away', c: (g, R) => !R.stat.lost, neg: 1 },
    goals: [{ t: 'Catch 3 fish', s: 'Off the end of the dock', k: 'fish', n: 3, at: null, coach: ['fish'] }], tip: 'Press Hook the moment the float goes under. Let go while the fish pulls, reel while it rests.' },

  { ch: 3, name: 'Hold your breath', text: 'The Little Plover went down with a hold full of pearls.', at: [37, 104, 3.1, -.4], tide: [0, 0], swim: 1, par: 55, limit: 110, pay: 85, star: { t: 'Come up for air only once', c: (g, R) => (R.ups || 0) <= 1, neg: 1 },
    tick(g, R) { const d = g.player.state === 'dive'; if (R.under && !d && g.player.state === 'swim' && R.i === 0) R.ups = (R.ups || 0) + 1; R.under = d; },
    goals: [{ t: 'Bring up the pearls', coach: ['dive'], trail: false, tok: { k: 'pearl', r: 1.9, p: g => [[36, 94], [28, 92], [33, 85], [38, 87], [44, 82], [30, 78], [37, 76], [24, 82]].map(p => [p[0], g.ground.at(...p) + 1.3, p[1]]) } }], tip: 'Dive straight down, sweep along the bottom and leave yourself time to come up.' },

  { ch: 3, name: 'Pearlball', text: 'You and Pip against Juno and Tor, on a pitch that is usually under water.', at: [-92, 58, 0], tide: [2, 165], low: 1, par: 80, pay: 90, sport: 1, setup(g, R) { R.goals0 = g.save.stats.goals || 0; setTimeout(() => { if (g.levels.run === R) g.pearl.join(); }, 900); }, star: { t: 'Score 2 yourself', n: 2, c: (g, R) => (g.save.stats.goals || 0) - R.goals0 },
    goals: [{ t: 'First to three wins', s: 'Run into the pearl or kick it', k: 'pearlwins' }], tip: 'Stay between the pearl and your own arch. The hook pulls the pearl back to you.' },

  { ch: 3, name: 'The Moonfish', text: 'It lives in the Blue Hole, and it swallowed a lens. The crabs like it there too.', at: [-76, -64, -2.9], tide: [2, 165], low: 1, par: 100, pay: 95, lens: 'deep', setup: g => { g.fishing.holeN = 0; crabs(g, [[-90, -72, 0], [-68, -76, 1], [-96, -62, 0]]); }, star: { t: 'Lose no more than 1 heart', c: (g, R) => R.hurt <= 1, neg: 1 },
    goals: [
      { t: 'Chase off the crabs', k: 'crabs', n: 3, at: foe, trail: false },
      { t: 'Catch the Moonfish', s: 'Throw your line into the Blue Hole', ev: 'moonfish', at: () => ({ x: HOLE[0], y: -13, z: HOLE[1], near: 22 }) },
    ], tip: 'The big one pulls hard. Let go every time the line shakes.' },

  { ch: 4, name: 'Urchin bowling', text: 'Their shells laugh at your stick. Urchins do not laugh.', at: [-70, -2, -2.4], tide: [2, 165], low: 1, par: 70, pay: 95, setup: (g, R) => { R.feed = 1; crabs(g, [[-88, -14, 1], [-96, -24, 1]]); }, tick(g, R, dt) { L19(g, R, dt); }, star: { t: 'Knock out 2 with one urchin', c: (g, R) => (R.best || 0) >= 2 },
    goals: [{ t: 'Knock out 5 crabs with urchins', s: 'Hook an urchin and it flies at the nearest crab', k: 'bowled', n: 5, at: foe, coach: ['throwU'], trail: false }], tip: 'Let the urchin roll close, hook it, and keep looking at the crab you want to hit.' },

  { ch: 4, name: 'Temple bells', text: 'Five bells stand around the spire. It wants to hear its song.', at: [3, 36, Math.PI, -13], tide: [2, 165], low: 1, par: 70, pay: 100, lens: 'bells', setup: (g, R) => { g.places.puz = 'idle'; R.again = 1; }, star: { t: 'Not one wrong bell', c: (g, R) => !R.stat.wrong, neg: 1 },
    goals: [
      { t: 'Touch the spire', s: 'It hums a tune. Remember the order.', done: g => g.places.puz && g.places.puz !== 'idle', at: () => ({ x: 0, y: -8, z: 5, near: 4 }), coach: ['', 'talk'] },
      { t: 'Ring the bells in the same order', s: 'Hit them or hook them', ev: 'bells', at: null },
    ], tip: 'The bells light up as they play. Say the order out loud while you listen.' },

  { ch: 4, name: 'Moonfall', text: 'A piece of the moon came down. Get it out before the crabs move in.', at: [-18, 70, -2.4], tide: [2, 165], low: 1, par: 75, pay: 105, setup(g, R) { g.haul.drop(-45, 42); R.wild = { every: 11, max: 2, r: 16 }; }, star: { t: 'Lose no more than 1 heart', c: (g, R) => R.hurt <= 1, neg: 1 },
    goals: [
      { t: 'Go to the light', done: reach(-45, 42, 11), at: g => spot(g, -45, 42, 6, 5) },
      { t: 'Pull it out of the sand', s: 'Hook a ring, then pull when the circle closes', k: 'hauls', at: () => ({ x: -45, y: -5, z: 42, near: 9 }), trail: false },
    ], tip: 'Pull exactly when the ring closes on the dot. Let go of the ring to fight, then grab it again.' },

  { ch: 5, name: 'Hold the hollow', text: 'Four waves of them, and nowhere to go.', at: [96, -36, Math.PI], tide: [2, 165], low: 1, par: 110, pay: 110, setup(g, R) { R.waves = [[0, 0], [1, 0, 1], [1, 1, 'c'], [2, 1, 1, 'c']]; }, tick(g, R, dt) { waves(g, R, dt); }, star: { t: 'Lose no more than 2 hearts', c: (g, R) => R.hurt <= 2, neg: 1 },
    goals: [{ t: 'Beat every wave', n: 4, count: (g, R) => R.wave || 0, at: foe, trail: false }], tip: 'Keep moving. The ones with a cannon on their back shoot at where you stand, so do not stand there.' },

  { ch: 5, name: 'Old Anchorback', text: 'He wears a galleon. He also has the last lens.', at: [96, -30, Math.PI], tide: [2, 165], low: 1, par: 105, pay: 130, lens: 'salt', boss: 1, star: { t: 'Lose no more than 2 hearts', c: (g, R) => R.hurt <= 2, neg: 1 },
    goals: [{ t: 'Beat Old Anchorback', s: 'Hook the glowing stone when his claw is stuck', ev: 'boss', at: g => (g.boss.fighting ? null : { x: ARENA[0], y: -4, z: ARENA[1], near: 14 }) }], tip: 'Jump over the shockwaves. When his claw is stuck, hook the glowing stone. When he falls over, hit him.' },

  { ch: 6, end1: 'You lit the lamp', name: 'Light the lamp', text: 'You have all five lenses, and the sea is right behind you.', at: [96, -36, 0], tide: [2, 22], low: 1, dash: 1, par: 58, pay: 150, setup(g, R, L) { const w = L.route([[84, -9], [63, 33], [39, 75], [5, 118]]); R.extra = L.tok.put('shard', L.along(w, 14, 10, 6)); R.wild = { every: 4, max: 3, r: 24 }; },
    star: { t: 'Collect 10 shards on the way', n: 10, c: (g, R) => R.extra.got },
    goals: [
      { t: 'Race the sea home', s: 'Up onto the beach', done: reach(8, 124, 14), at: g => spot(g, 8, 124, 5, 4) },
      { t: 'Climb the lighthouse', s: 'Swing up, or take the stairs', done: g => P(g).y > 36 && g.player.state !== 'zip', at: g => (P(g).y > 20 ? { x: S2[0], y: S2[1] + 1.2, z: S2[2], near: 2 } : { x: S1[0], y: S1[1] + 1.2, z: S1[2], near: 4 }) },
      { t: 'Light the lamp', s: 'Ring the bell', ev: 'lamp', at: g => g.bellAt(), trail: false },
    ], tip: 'Do not stop to fight. Run in long straight lines.' },
];

LEVELS.push(...SURF, ...ICE, ...FLIP, ...CAVE);
// Levels beside the ladder: endless ones with a high score, and the secret ones
export const EXTRA = [...SURFX, ...ICEX, ...FLIPX, ...CAVEX];

// Bowling: keep a couple of crabs and urchins about
function L19(g, R, dt) { R.ft = (R.ft || 0) - dt; if (R.ft > 0 || g.mode !== 'play') return; R.ft = .7; let c = 0, u = 0; for (const f of g.foes) if (f instanceof Urchin) u++; else if (f.st !== 'dead') c++; const need = R.need - R.c; if (c < Math.min(need, R.many || 3)) ring(g, R, 13, 19, (x, z) => crabs(g, [[x, z, R.tier ?? 1]], 0)); if (u < 3) ring(g, R, 8, 13, (x, z) => { const q = new Urchin(g, x, z); q.keep = 1; g.foes.push(q); g.fx.dust(x, g.ground.at(x, z) + .2, z, 6, '#d9cba6', .4); }); }
// Somewhere around you that is flat, dry and free
function ring(g, R, a, b, fn) { for (let i = 0; i < 24; i++) { const q = Math.random() * 6.283, d = lerp(a, b, Math.random()), x = P(g).x + Math.sin(q) * d, z = P(g).z + Math.cos(q) * d, y = g.ground.at(x, z); if (y > -3 || y < -15.8 || g.ground.slope(x, z) < .85 || Math.abs(y - P(g).y) > 4 || g.solids.inside(x, y + .7, z)) continue; fn(x, z); return true; } return false; }
function waves(g, R, dt) {
  if (R.i !== 0 || g.mode !== 'play') return; const live = g.foes.filter(f => !f.dead && f.st !== 'dead' && !(f instanceof Urchin)).length; R.wt = (R.wt ?? 2.2) - dt; if (R.out == null) { if (R.wt > 0) return; const W = R.waves[R.wave || 0]; if (!W) return; R.out = W.length; W.forEach((t, i) => { const a = i / W.length * 6.283 + Math.random(), x = clamp(P(g).x + Math.sin(a) * 13, 80, 112), z = clamp(P(g).z + Math.cos(a) * 13, -74, -42), f = t === 'c' ? new Cannon(g, x, z, R.ctier || 0) : new Clatter(g, x, z, t); f.keep = 1; f.cool += i * .6; f.set('wake'); g.foes.push(f); }); g.audio.burrow(); g.ui.count(`Wave ${(R.wave || 0) + 1}`); return; }
  if (!live) { R.wave = (R.wave || 0) + 1; R.out = null; R.wt = 1.6; if (R.waves[R.wave]) { g.audio.win(0); if (g.player.hp < g.player.maxHp) { g.player.hp++; g.ui.hearts(); } } }
}

// ---- after the lamp: trials that never end, each a little harder than the last ----
const TRIAL = [
  (k, m) => ({ name: 'Hold the hollow', text: `${3 + Math.min(4, m)} waves of them.`, at: [96, -36, Math.PI], tide: [2, 165], low: 1, par: 90 + m * 14, setup(g, R) { const r = rng(k * 77 + 5); R.waves = Array.from({ length: 3 + Math.min(4, m) }, (_, i) => Array.from({ length: Math.min(7, 2 + i + (m >> 1)) }, () => (r() < .16 + m * .03 ? 'c' : Math.min(3, Math.floor(r() * 2 + m * .4 + i * .25))))); R.ctier = Math.min(2, m >> 1); }, tick: waves, star: { t: 'Lose no more than 2 hearts', c: (g, R) => R.hurt <= 2, neg: 1 }, goals: [{ t: 'Beat every wave', n: 3 + Math.min(4, m), count: (g, R) => R.wave || 0, at: foe, trail: false }] }),
  (k, m) => ({ name: 'Crab race', text: 'They have been practising.', at: [-26, 112, -2.2], tide: [2, 165], par: Math.max(48, 60 - m), race: 1, star: { t: 'Finish first', c: (g, R) => R.place === 1 }, goals: [{ t: `Finish in the top ${m > 2 ? 'two' : 'three'}`, done: (g, R) => R.place > 0 && R.place < (m > 2 ? 3 : 4) }] }),
  (k, m) => ({ name: 'Beat the sea home', text: 'The moon is in a hurry.', at: [ARENA[0], -36, 0], tide: [2, Math.max(9, 20 - m * 2)], low: 1, dash: 1, par: Math.max(24, 32 - m), setup(g, R, L) { const w = L.route([[84, -9], [63, 33], [39, 75], [5, 118]]); R.extra = L.tok.put('shard', L.along(w, 14, 10, 6)); R.wild = { every: Math.max(2, 5 - m * .5), max: Math.min(6, 2 + m), r: 24 }; }, star: { t: 'Collect 11 shards', n: 11, c: (g, R) => R.extra.got }, goals: [{ t: 'Get back to the beach', done: reach(8, 124, 14), at: g => spot(g, 8, 124, 5, 4) }] }),
  (k, m) => ({ ...LEVELS[11], ch: 7, name: 'Ride the wind', text: 'The same sky, less time.', limit: Math.max(38, 75 - m * 5), par: Math.max(34, 56 - m * 3) }),
  (k, m) => ({ ...LEVELS[22], ch: 7, lens: null, name: 'Bathtub rematch', text: 'Old Anchorback wants another go.', par: 95 }),
  (k, m) => ({ ...LEVELS[16], ch: 7, name: 'Pearlball', text: 'Juno has read the other half of the rules.' }),
  (k, m) => ({ ...LEVELS[18], ch: 7, name: 'Urchin bowling', text: 'More crabs, harder shells.', par: 80 + m * 8, setup(g, R) { R.many = Math.min(5, 3 + (m >> 1)); R.tier = Math.min(3, 1 + (m >> 1)); crabs(g, [[-88, -14, 1], [-96, -24, 1]]); }, goals: [{ ...LEVELS[18].goals[0], t: `Knock out ${6 + m} crabs with urchins`, n: 6 + m }] }),
  (k, m) => ({ ...LEVELS[20], ch: 7, name: 'Moonfall', text: 'It landed in a bad neighbourhood.', setup(g, R) { g.haul.drop(-45, 42); R.wild = { every: Math.max(3, 8 - m), max: Math.min(6, 3 + m), r: 16 }; } }),
  (k, m) => ({ name: 'The Turnabout', text: 'By boat, against better sailors.', at: [-26, 112, -2.2], tide: [0, 128], par: Math.max(54, 64 - m), race: 1, star: { t: 'Finish first', c: (g, R) => R.place === 1 }, goals: [{ t: `Finish in the top ${m > 2 ? 'two' : 'three'}`, done: (g, R) => R.place > 0 && R.place < (m > 2 ? 3 : 4) }] }),
  (k, m) => ({ ...LEVELS[15], ch: 7, name: 'Hold your breath', text: 'The clock is running too.', limit: Math.max(40, 80 - m * 6), par: Math.max(36, 50 - m * 2) }),
];
export const TR = 1000, EX = 2000, FULL = 100; // where the numbers of the Moon Trials and of the extra levels start; how many levels there will be
export const trial = k => { const D = TRIAL[(k - 1) % TRIAL.length](k, Math.floor((k - 1) / TRIAL.length) + 1); return { ch: 7, pay: 60 + Math.min(120, k * 4), tip: 'Trials get harder every time. Upgrades from the jar help a lot.', ...D, trial: k }; };

// How rough a level is: speed of the monsters, how long they warn you, how often they come, how good your rivals are
export function rough(n, ease = 0) {
  const x = n > EX ? 0 : n > TR ? n - TR : 0, m = n > EX ? 40 : n > TR ? 24 + x : n, late = n > TR ? 0 : clamp((n - 24) / 76), u = clamp((m - 4) / 20), e = Math.min(3, ease);
  return { surf: 1 - e * .05, late, ease: e, foe: (lerp(.80, 1.20, u) + Math.min(.28, x * .014) - (n > 24 && n <= FULL ? .12 - late * .22 : 0)) * (1 - e * .06), wind: (lerp(.86, .48, u) - Math.min(.12, x * .006)) * (1 + e * .12), cool: (lerp(1.7, .85, u) - Math.min(.3, x * .015)) * (1 + e * .15), rival: (n <= 7 ? .83 : n <= 10 ? .90 : .97 + Math.min(.09, x * .005)) * (1 - e * .02), boss: Math.round(lerp(26, 30, u) + Math.min(30, x * 1.2)) - e * 3, time: 1 + e * .15, sport: clamp((m - 15) / 30) * (1 - e * .2) };
}

export class Levels {
  constructor(g) { this.g = g; this.tok = new Tokens(g); this.guide = new Guide(g); this.run = null; this.tries = {}; this.hard = rough(1); }
  get st() { return this.g.save.lv; }
  get top() { return this.st.at; }
  get total() { return LEVELS.length; }
  get now() { return this.top > LEVELS.length ? TR + (this.st.tr || 1) : this.top; }
  def(n) { return n > EX ? EXTRA[n - EX - 1] : n > TR ? trial(n - TR) : LEVELS[Math.min(n, LEVELS.length) - 1]; }
  title(n) { return n > EX ? EXTRA[n - EX - 1].kind : n > TR ? `Moon Trial ${n - TR}` : `Level ${n}`; }
  // Moon Trials open when the lamp is lit; extras when their own level has been beaten or their shell found
  open(n) { return n > EX ? !!EXTRA[n - EX - 1]?.open(this.g, this) : n > TR ? this.top > 24 && n - TR <= (this.st.tr || 1) : n <= Math.min(this.top, LEVELS.length); }
  after(n) { return n > EX ? null : n === LEVELS.length || n > TR ? (n > TR ? n + 1 : TR + (this.st.tr || 1)) : n + 1; }
  stars(n) { return this.st.done[n]?.[0] || 0; }
  count(m) { return ((m & 1) + (m >> 1 & 1) + (m >> 2 & 1)); }
  sum() { let s = 0; for (const k in this.st.done) s += this.count(this.st.done[k][0]); return s; }
  // is this lens, or this thing to do, part of what is being played?
  wants(what) { const D = this.run?.D; return !!D && (D.lens === what || what === 'boss' && !!D.boss); }
  goal() { const R = this.run; return R && R.D.goals[R.i]; }
  route(L) { const g = this.g, p = this.at0, P = [{ x: p.x, y: p.y, z: p.z }, ...L.map(q => ({ x: q[0], y: g.floorAt(q[0], q[1], 60), z: q[1] }))]; let out = []; for (let i = 0; i < P.length - 1; i++) out = out.concat(this.guide.way.now(P[i], P[i + 1], 'foot').slice(i ? 1 : 0)); return stroll(out, 1); }
  // n things spread along a path, weaving from side to side
  along(w, n, a = 8, b = 5) { const g = this.g, out = [], L = w.length - 1 - a - b; for (let i = 0; i < n; i++) { const k = Math.round(a + L * i / (n - 1)), q = w[k], r = w[Math.min(w.length - 1, k + 1)], h = Math.atan2(r[0] - q[0], r[2] - q[2]), s = Math.sin(i * 1.9) * 1.9; let x = q[0] + Math.cos(h) * s, z = q[2] - Math.sin(h) * s; const y0 = g.ground.at(x, z); if (g.solids.inside(x, y0 + .8, z)) { x = q[0]; z = q[2]; } out.push([x, g.floorAt(x, z, q[1] + 1.4) + 1, z]); } return out; }

  // ---- starting, ending ----
  play(n, boost) {
    const g = this.g; n = this.open(n) ? n : Math.max(1, Math.min(this.top, LEVELS.length)); this.stop(); g.cut(); const D = this.def(n), R = this.run = { n, D, i: -1, c: 0, need: 1, t: 0, hurt: 0, stat: {}, state: 'wait', ease: Math.min(3, Math.floor((this.tries[n] || 0) / 2)) }; this.hard = rough(n, R.ease); const again = this.seen === n, film = D.intro && (!this.st.done[n] || D.intro.always); let from = 0; const card = () => { from = performance.now(); if (!again) g.ui.ahead({ no: this.title(n), name: D.name, text: D.text, pic: this.pic(D) }); }; this.seen = n; if (!film) card(); g.ui.fade(1); g.mode = 'play'; g.player.frozen = true;
    const go = () => { if (this.run !== R) return; const F = g.save.flags; if (n > 1) F.hook = true; if (n > 5) F.build = true; if (n > 6) F.whistle = F.crab = true; if (n > 24) F.lamp = true; this.reset(); this.place(D); D.setup?.(g, R, this); if (boost) this.arm(R, boost); const start = () => { if (this.run !== R) return; R.state = 'go'; g.ui.fade(0); g.ui.refresh(); this.next(); if (D.race) g.race.start(); g.persist(); }; if (again || window.__test) start(); else { try { g.step(1 / 60); g.draw(1 / 60); g.step(1 / 60); g.draw(1 / 60); } catch { /* the first real picture will do */ } g.wait('card', true); setTimeout(() => { g.wait('card', false); start(); }, Math.max(60, 1700 - (performance.now() - from))); } if (n > 10 && !D.stage && !D.race && !F.askTip && g.opt.guide !== 0) { F.askTip = true; setTimeout(() => { if (this.run === R) g.ui.toast(g.input.touch ? 'Lost? Tap the mission box at the top and arrows show the way.' : 'Lost? Press H and arrows show the way.', 'info'); }, 3400); } };
    setTimeout(() => { if (this.run !== R) return; if (film) { this.reset(); g.leave(); D.intro(g, () => { if (this.run === R) { card(); g.ui.fade(1); setTimeout(go, 420); } }); g.ui.fade(0); } else go(); }, 400);
  }
  place(D) {
    if (D.stage) { const g = this.g, R = this.run; g.enter(D.stage, D); g.save.step = 4; this.at0 = g.player.pos.clone(); g.ui.shown.reg = null; R.lv = 0; return; } this.g.leave();
    const g = this.g, p = g.player, T = g.tide, [x, z, yaw, y] = D.at, [ph, left] = D.tide, R = this.run; T.held = false; T.speed = 1; T.k++; T.set(ph, left ? Math.max(0, LEN[ph] - left * (D.dash || D.low && left < 60 ? this.hard.time : 1)) : 12); T.held = !left; g.haul.hide(); g.haul.k = T.k; if (ph === 2) { g.digs.seed(); g.crabHome(); } else g.digs.clear();
    p.place(x, z, yaw, y ?? g.floorAt(x, z, 60)); if (D.swim) { p.state = 'swim'; p.onGround = false; } g.rig.yaw = yaw; g.rig.pitch = D.pitch ?? .18; g.rig.ready = false; this.at0 = p.pos.clone(); g.save.step = D.sport ? 5 : 4; g.boss.away = !D.boss && !g.save.lenses.salt; if (D.boss) { g.boss.fresh(this.hard.boss); } g.ui.shown.reg = null; g.region = ''; R.lv = 0;
  }
  // Put everything back as it was before anything happened
  reset() {
    const g = this.g, p = g.player, s = g.save; g.dismount(true); if (g.race.on) g.race.quit(); if (g.pearl.on) g.pearl.leave(); if (g.places.bm) g.places.buildMode(false); g.fishing.stop(); g.hook.end(); g.haul.let(); if (g.held) { g.scene.remove(g.held.m); g.held = null; } for (const f of g.foes) f.dispose(); g.foes = []; g.spawnT = 3; if (!g.boss.friend) g.boss.reset(); else if (g.boss.pal || g.boss.guest) g.boss.quit(); this.tok.clear(); g.glass.clear?.(); g.places.puz = 'idle'; g.critters.wd.forEach(w => { w.dr = w.dy = w.fast = 0; });
    if (s.bag >= 1) { s.bank += Math.floor(s.bag); s.total += Math.floor(s.bag); } s.bag = 0; g.ui.bag(); g.ui.bank(); g.gust = 1; g.powers.clear(); g.applyUp(); p.hp = p.maxHp; p.inv = 0; p.frozen = false; p.breath = 1; p.sit = false; g.ui.h.toasts.replaceChildren(); p.runT = 0; g.fainting = false; g.ui.hearts(); g.ui.boss(null); g.heat = 0; g.rung = -99; this.guide.to(null); this.guide.teach0(); g.audio.music(null); g.crab.wild = false;
  }
  // Fell somewhere you cannot get back from in time: a lift
  back(x, z, yaw, say) { const g = this.g, R = this.run, p = g.player; p.frozen = true; g.ui.fade(1); setTimeout(() => { g.ui.fade(0); if (this.run !== R || R.state !== 'go') return; p.place(x, z, yaw, g.floorAt(x, z, 60)); p.frozen = false; p.breath = 1; g.rig.yaw = yaw; g.rig.pitch = .18; g.rig.ready = false; g.ui.toast(say, 'info'); }, 420); }
  stop() { const R = this.run; if (!R) return; if (R.state !== 'wait') R.D.end?.(this.g, R); this.run = null; this.tok.clear(); this.guide.to(null); this.guide.teach0(); this.g.ui.mission(null); this.g.boss.away = !this.g.save.lenses.salt; }
  // Leave the levels and just be in the world
  roam(quiet) { const g = this.g; g.cut(); if (this.run) { this.stop(); this.reset(); } g.tide.held = false; g.tide.speed = 1; if (g.tide.phase === 0 && g.tide.t < 20) g.tide.set(0, 70); g.save.step = 5; this.hard = rough(Math.min(this.top, 24)); if (g.stage) { g.leave(); g.arrive({ x: 5, z: 139 }, .1); } g.ui.refresh(); g.ui.mission(null); if (!quiet) { g.ui.title('Explore', 'Go anywhere, do anything. Your next level will wait.', .2, 3); } g.persist(); }

  // ---- goals ----
  next() {
    const g = this.g, R = this.run, G = R.D.goals[++R.i]; if (R.set && !G?.keep) { this.tok.drop(R.set); R.set = null; } R.c = 0; R.gt = 0; R.co = 0; R.beat = G?.drums ? new Set() : null; if (!G) return this.win(); if (R.i) g.audio.quest(); G.start?.(g, R, this); if (G.tok) R.set = this.tok.put(G.tok.k, G.tok.p(g, R), { order: G.tok.order, r: G.tok.r }); R.need = G.n || (R.set ? R.set.n : 1); this.guide.teach0(); this.show();
  }
  bump(n = 1) { const R = this.run; if (!R || R.state !== 'go') return; R.c = Math.min(R.need, R.c + n); this.show(); this.g.audio.coin(); }
  show() { const R = this.run, G = this.goal(); if (G) this.g.ui.mission({ n: this.title(R.n), t: G.t, s: G.s, c: G.show ? G.show(this.g, R) : G.place ? G.place(this.g) : R.need > 1 ? `${Math.floor(R.c)} of ${R.need}${G.unit ? ' ' + G.unit : ''}` : '', dots: R.D.goals.length, i: R.i, ...this.badge(R.n), p: G.count || R.need > 1 ? Math.min(1, R.c / (R.need || 1)) : 0 }); }
  // the picture of the world a level is in
  pic(D) { const c = D.ch; return `w-${c >= 11 ? 'cave' : c === 10 ? 'flip' : c === 9 ? 'ice' : c === 8 ? 'surf' : c >= 3 && c < 7 ? 'deep' : 'home'}`; }
  badge(n) { return n > EX ? { icon: EXTRA[n - EX - 1].icon } : { no: n > TR ? n - TR : n }; }
  // Something was counted somewhere in the game
  ev(k, n = 1) { const R = this.run; this.guide.event(k); if (!R || R.state !== 'go') return; R.stat[k] = (R.stat[k] || 0) + n; if (this.goal()?.k === k) this.bump(n); }
  // Something bigger happened. True when the level has dealt with it.
  story(ev) { const R = this.run, G = this.goal(); if (ev === 'bank' && G?.bank) this.bump(); if (G?.ev === ev && R.state === 'go') { this.bump(); if (ev === 'crab') this.guide.good(); } return !!R; }
  bell() { const G = this.goal(); if (!G?.bell) return false; this.guide.good(); this.bump(); return true; }
  drum(i) { const R = this.run; if (!R?.beat || R.beat.has(i)) return; R.beat.add(i); this.bump(); }
  place1(pl) { const R = this.run; if (R) R.place = pl; }
  hit(n) { if (this.run?.state === 'go') this.run.hurt += n; }
  // Talking to somebody the level sent you to
  talk(id) { const R = this.run, G = this.goal(); if (!G || G.who !== id || R.state !== 'go') return null; return { say: G.say, done: () => { this.guide.good(); if (G.after) G.after(this.g, () => this.run === R && this.bump()); else this.bump(); } }; }

  update(dt) {
    const g = this.g, R = this.run, p = g.player; this.tok.update(dt); if (!R) { this.guide.to(null); this.guide.update(dt); return; } const D = R.D, G = this.goal(), T = g.tide, live = g.mode === 'play' && !p.frozen;
    if (R.state === 'go' && G) {
      if (live) { R.t += dt; R.gt += dt; if (R.lead && g.pearl.on) { g.pearl.score[g.pearl.team] += R.lead; R.lead = 0; } if (D.low && T.phase === 2 && p.onGround && !p.mount && (R.sf = (R.sf || 0) - dt) < 0) { R.sf = .5; R.safe = { x: p.pos.x, y: p.pos.y, z: p.pos.z, yaw: p.yaw }; } } D.tick?.(g, R, dt, this); if (R.wild) this.wild(R, dt); if (G.show || G.place) { R.sh = (R.sh || 0) - dt; if (R.sh < 0) { R.sh = .2; this.show(); } } if (G.count) { const c = G.count(g, R); if (c !== R.c) { const q = G.unit ? 10 : 1, was = R.c; R.c = c; if (Math.floor(was / q) !== Math.floor(c / q)) this.show(); } } else if (R.set && R.set.got !== R.c) { R.c = R.set.got; this.show(); } if (G.done?.(g, R)) R.c = R.need;
      const o = this.aim(); if (g.stage?.bare) this.guide.to(null); else this.guide.to(o, R.n <= 10 && G.trail !== false && !!o); if (G.trail === false && o) this.guide.always = false; this.lesson(G, o);
      if (R.c >= R.need && g.mode !== 'talk' && !(g.held && !G.got)) return this.next(); if (live || g.mode === 'cine') { this.lose(D, T, p); const own = R.state === 'go' && live && D[D.stage]?.lost?.(g.stage, R); if (own) this.fail('own', own); }
    } else { this.guide.to(null); if (R.state === 'won' || R.state === 'lost') { R.w -= dt; if (R.w <= 0 && !R.shown && R.out !== 1 && (g.mode === 'play' && !g.held && (!p.frozen || R.state === 'lost') || g.mode === 'cine' && R.state === 'lost')) { if (R.state === 'won' && R.D.outro && !R.out) return this.outro(R); R.shown = 1; R.state === 'won' ? this.card(R) : this.sorry(R); } } }
    this.guide.update(dt);
  }
  aim() { const R = this.run, G = this.goal(); if (!G || R.state !== 'go') return null; if (R.set) { const o = R.set.order ? this.tok.next(R.set) : this.tok.near(R.set, P(this.g)); return o && { x: o.x, y: o.y + (R.set.kind === 'ring' ? 0 : 1), z: o.z, near: 3, up: 1.6 }; } return G.at ? G.at(this.g, R) : null; }
  // Which button to show, and when
  lesson(G, o) {
    const g = this.g, R = this.run, C = G.coach; if (!C || this.guide.coach || g.mode !== 'play' || g.player.frozen) return; if (G.coachAt) { const i = G.coachAt.indexOf(R.c); if (i >= 0 && R.co <= i) { R.co = i + 1; this.guide.teach(C[i]); } return; }
    if (R.co >= C.length) { if (R.gt > 16 && !G.coachOnce && C[C.length - 1] && R.gt - (R.again || 0) > 16 && !G.tok) { R.again = R.gt; this.guide.teach(C[C.length - 1]); } return; }
    const k = C[R.co]; if (!k) { R.co++; return; } const near = { talk: 3.4, ride: 7, tame: 24, rip: 20, hook: 30 }[k]; if (near && o && Math.hypot(o.x - P(g).x, o.z - P(g).z) > near) return; if (R.n > 3 && this.guide.did[k] && k !== 'fish') { R.co++; return; } R.co++; this.guide.teach(k);
  }
  // Monsters that keep turning up
  wild(R, dt) { const g = this.g, W = R.wild; if (g.mode !== 'play' || g.tide.phase !== 2 || P(g).y > -3) return; R.wtm = (R.wtm ?? 3) - dt; if (R.wtm > 0) return; const n = g.foes.filter(f => f.st !== 'dead').length; if (n >= W.max) { R.wtm = .8; return; } R.wtm = W.every * (.8 + Math.random() * .4); ring(g, R, W.r * .7, W.r, (x, z) => { const t = clamp(Math.floor((R.n - 10) / 6 + Math.random()), 0, 3), f = R.n > 14 && Math.random() < .25 ? new Cannon(g, x, z, t >> 1) : new Clatter(g, x, z, t); f.set('wake'); f.keep = 1; g.foes.push(f); }); }
  lose(D, T, p) { const g = this.g, R = this.run; if (D.low && T.phase !== 2) { const w = T.level(p.pos.x, p.pos.z); if (p.state === 'swept' || T.phase === 0 || T.phase === 3 && (w > p.pos.y + 1.2 && T.t > 3 || T.t > 16 && !(D.dash && p.pos.y > .5))) return this.fail('sea'); } const lim = D.limit && D.limit * this.hard.time + (R.more || 0); if (lim && R.t > lim) return this.fail('time'); if (D.race && R.place > 0 && !this.goal().done(g, R)) return this.fail('race'); if (D.race && !g.race.on && !R.place && R.gt > 1.5) return this.fail('race'); if (D.sport && R.stat.pearls && !R.stat.pearlwins) return this.fail('ball'); }
  // seconds left to finish, when there is a clock
  left() { const R = this.run; if (!R || R.state !== 'go') return null; if (R.D.limit) return R.D.limit * this.hard.time + (R.more || 0) - R.t; return null; }

  // ---- how it ends ----
  win() {
    const g = this.g, R = this.run, D = R.D, n = R.n; R.state = 'won'; R.w = .9; let m = 1; if (R.t <= D.par) m |= 2; const v = D.star.c(g, R); if (D.star.n ? v >= D.star.n : v) m |= 4; const was = this.st.done[n], first = !was, old = was?.[0] || 0; R.m = m; R.first = first; R.fresh = m & ~old; R.rec = !was || R.t < was[1]; this.st.done[n] = [old | m, Math.min(was?.[1] || 1e9, Math.round(R.t * 10) / 10)]; if (n > EX) R.up = false; else if (n > TR) { R.up = (this.st.tr || 1) <= n - TR; if (R.up) this.st.tr = n - TR + 1; } else { R.up = this.top <= n; if (R.up) this.st.at = n + 1; } this.tries[n] = 0;
    R.pay = first ? D.pay : 0; R.pay += this.count(R.fresh) * 12; if (!R.pay) R.pay = 8; g.save.bank += R.pay; g.save.total += R.pay; g.ui.bank(); if (first && D.gift?.[1]) g.save.flags[D.gift[1]] = true; if (first) D.won?.(g); if (D.lens && !g.save.lenses[D.lens]) { R.w = 1.2; g.lens(D.lens); } g.ui.refresh(); this.guide.to(null); this.guide.teach0(); g.ui.mission({ n: this.title(n), t: 'Level complete', s: '', c: '', dots: D.goals.length, i: D.goals.length, ok: 1 }); g.audio.win(2); const p = P(g); g.fx.burst(p.x, p.y + 2.6, p.z, 46, { shape: 'flake', color: ['#ef6a52', '#eab54e', '#2a9d95', '#fff1d6'], size: .16, speed: 6, lift: 4, g: 6, life: 2.2, spin: 6 }); if (g.player.onGround && !g.player.mount) g.player.av.play?.('ring', .5); for (const f of g.foes) if (f.st !== 'dead') f.flee?.(); g.persist();
  }
  // A film after the last goal, before the stars
  outro(R) { const g = this.g; R.out = 1; g.player.frozen = true; g.ui.fade(1); setTimeout(() => { if (this.run !== R) return; this.reset(); g.leave(); R.D.outro(g, () => { if (this.run === R) { R.out = 2; R.w = .4; } }); g.ui.fade(0); }, 420); }
  // A level without an end: how far did you get?
  best(n) { return (this.st.done[n]?.[1] || 0).toLocaleString('en'); }
  tally() { const g = this.g, R = this.run, D = R.D, v = Math.round(D.get(g, R)), was = this.st.done[R.n], S = D.score, m = (v >= S[0] ? 1 : 0) | (v >= S[1] ? 2 : 0) | (v >= S[2] ? 4 : 0); R.state = 'won'; R.w = 1.2; R.sc = v; g.player.frozen = false; R.rec = v > (was?.[1] || 0); R.m = m; R.fresh = m & ~(was?.[0] || 0); this.st.done[R.n] = [(was?.[0] || 0) | m, Math.max(was?.[1] || 0, v)]; R.pay = Math.min(200, Math.round(v / 60)) + this.count(R.fresh) * 12; g.save.bank += R.pay; g.save.total += R.pay; g.ui.bank(); this.guide.teach0(); R.rec ? g.audio.win(2) : g.audio.lose(); g.persist(); }
  fail(why, own) { const g = this.g, R = this.run; if (R.state !== 'go') return; if (R.D.score && (why !== 'faint' || R.saved || !g.portal.ads)) return this.tally(); R.own = own; R.state = 'lost'; R.why = why; R.w = why === 'sea' ? 1.5 : why === 'faint' ? 1.1 : .5; this.tries[R.n] = (this.tries[R.n] || 0) + 1; this.guide.teach0(); g.audio.lose(); g.save.flags.fails = (g.save.flags.fails || 0) + 1; if (R.D.gift?.[1] === 'hook' && !R.had) { R.hook = g.save.flags.hook; g.save.flags.hook = false; } }
  card(R) { const g = this.g, D = R.D; if (D.score) return g.ui.win({ n: R.n, title: D.kind, name: D.name, m: R.m, score: R.sc, rec: R.rec, best: this.best(R.n), lim: D.score, pay: R.pay }); g.player.frozen = false; g.ui.win({ n: R.n, title: this.title(R.n), name: D.name, m: R.m, all: this.st.done[R.n][0], t: R.t, par: D.par, star: D.star, sv: D.star.n ? D.star.c(g, R) : null, pay: R.pay, gift: R.first && D.gift?.[0], next: this.after(R.n), last: R.n === LEVELS.length, end: D.end1, look: R.n === 1 && R.first }); }
  // What watching an advert can do for somebody who has just lost: carry on once, or a better start for the next try
  rescue(R) {
    const g = this.g, D = R.D, w = R.why; if (!g.portal.ads) return null; const on = (ic, t, s) => ({ ic, t, s, fn: () => this.carry(R) }), next = s => ({ ic: 'boost', t: 'A better start', s, fn: () => this.play(R.n, w) });
    if (!R.saved && w === 'faint' && !(D.race && !g.race.on)) return on('heart', 'Get up again', 'Full hearts, right where you fell.'); if (!R.saved && w === 'time') return on('clock', '45 more seconds', 'Carry on from where you are.'); if (!R.saved && w === 'sea') return on('clock', 'Hold the sea back', 'Carry on, with 45 more seconds.');
    return next(w === 'race' ? 'A faster ride for the next race.' : w === 'ball' ? 'Begin the next match one point ahead.' : w === 'own' ? 'Begin with a magnet, a shield and super speed.' : 'Begin with two more hearts and a shield.');
  }
  carry(R) {
    const g = this.g, p = g.player, T = g.tide, w = R.why; if (this.run !== R || R.state !== 'lost') return; R.state = 'go'; R.shown = 0; R.saved = 1; this.tries[R.n] = Math.max(0, (this.tries[R.n] || 1) - 1); if (R.hook) g.save.flags.hook = true; if (w === 'time') R.more = (R.more || 0) + 45; if (w === 'faint') p.hp = p.maxHp;
    if (w === 'sea') { const s = R.safe || this.at0; g.dismount(true); T.k++; T.held = false; T.speed = 1; T.set(2, LEN[2] - 45); g.digs.seed(); g.crabHome(); p.place(s.x, s.z, s.yaw ?? p.yaw, s.y); g.rig.ready = false; }
    p.breath = 1; p.calm = 0; p.vel.set(0, 0, 0); p.frozen = false; g.post.hurt = 0; g.stage?.revive?.(); p.inv = 3.5; g.ui.hearts(); g.ui.refresh(); this.show(); g.audio.quest(); if (!g.stage) g.fx.sparkle(p.pos.x, p.pos.y + 1, p.pos.z, 26, '#ffd96a', 4); g.persist();
  }
  // A better start, for one try
  arm(R, w) {
    const g = this.g, p = g.player, give = k => { g.powers.on[k] = k === 'shield' ? 90 : 14; }; R.armed = 1; if (w === 'race') g.gust = 1.12; else if (w === 'ball') R.lead = 1; else if (w === 'own') ['magnet', 'shield', 'speed'].forEach(give); else { p.maxHp += 2; p.hp = p.maxHp; give('shield'); if (R.D.limit) R.more = 20; } g.powers.show(); g.ui.hearts();
  }
  sorry(R) { const g = this.g, D = R.D; g.player.frozen = true; if (D.score) return g.ui.lose({ n: R.n, title: 'Knocked out', text: `${Math.round(D.get(g, R)).toLocaleString('en')} points so far.`, offer: this.rescue(R), done: () => { if (this.run !== R) return; R.shown = 0; this.tally(); } }); const T = { sea: ['The sea got you', 'Keep an eye on the clock at the top. The sea comes back when it runs out.'], time: ['Out of time', D.tip], faint: ['Knocked out', D.tip], race: [R.place ? `You came ${['', '1st', '2nd', '3rd'][R.place] || R.place + 'th'}` : 'Race over', D.tip], ball: [g.pearl.score[0] === g.pearl.score[1] ? 'Time ran out on a draw' : 'They won this one', D.tip] }[R.why] || R.own; const k = this.tries[R.n]; g.ui.lose({ n: R.n, title: T[0], text: T[1] || D.tip, tip: R.why === 'sea' ? D.tip : '', easier: k > 1 && k % 2 === 0 && k <= 6, offer: this.rescue(R) }); }
}
