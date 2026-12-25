// The people of the Ring, what they say, and the story that ties the activities together.
import * as THREE from 'three';
import { Avatar, QF, eyeOf } from './avatar.js';
import { PLACES, ISLES } from './world.js';
import { RELICS, FISH } from './things.js';
import { TAU, clamp, damp, dampAngle, pick } from './core.js';

export const LENSES = {
  salt: { name: 'Lens of Salt', how: 'Beat Old Anchorback', tip: 'He sleeps in Anchor Hollow, north-east of the Eye, when the sea is out. He looks like a wreck.', at: PLACES.arena, y: -8, col: '#ff8a6a' },
  wind: { name: 'Lens of Wind', how: 'Reach the top of Windmere', tip: 'Walk the winding path, or swing up the posts. Glide into the windmill draughts to go higher.', at: PLACES.windTop, y: 47, col: '#bfe9ff' },
  race: { name: 'Lens of Speed', how: 'Win the Turnabout', tip: 'Talk to Juno on the dock. Crabs when the sea is out, boats when it is in.', at: { x: -51, z: 118 }, y: 3, col: '#ffe08a' },
  deep: { name: 'Lens of the Deep', how: 'Catch the Moonfish', tip: 'It only bites in the Blue Hole while the sea is out. Keep casting.', at: PLACES.hole, y: -15, col: '#8fd0ff' },
  bells: { name: 'Lens of Bells', how: 'Play the temple bells', tip: 'Touch the spire in the Eye when the sea is out, then ring the bells in the order you hear.', at: PLACES.eye, y: -8, col: '#c9b8f2' },
};
export const UPGRADES = [
  { id: 'rope', name: 'Longer rope', text: 'The hook reaches further and pulls faster.', cost: [40, 95, 170] }, { id: 'bag', name: 'Bigger bag', text: 'Carry more before you have to bank.', cost: [35, 80, 150] }, { id: 'boots', name: 'Quick boots', text: 'Run faster and bounce higher.', cost: [45, 100, 180] },
  { id: 'hearts', name: 'Stout heart', text: 'One more heart.', cost: [60, 120, 200] }, { id: 'strength', name: 'Heavier staff', text: 'Each hit does more.', cost: [70, 160] }, { id: 'fins', name: 'Swim fins', text: 'Swim and dive faster.', cost: [40, 90] }, { id: 'lungs', name: 'Deep breath', text: 'Stay down longer.', cost: [35, 80] }, { id: 'lure', name: 'Shiny lure', text: 'Fish bite sooner, and better ones come.', cost: [45, 110] },
];
export const BAG = [60, 130, 220, 360];

const LK = (skin, hair, hood, cape, trim, lure, hat = 'hood') => ({ skin, hair, hood, cape, trim, lure, hat });
export class Folk {
  constructor(g) {
    this.g = g; const P = PLACES, G = (x, z, m = 99) => g.floorAt(x, z, m), D = g.live.dockEnd, c = P.crater, dr = P.drumTop, gl = P.glassHeart, w = P.windTop;
    const N = (id, name, look, x, z, yaw, o = {}) => ({ id, name, look, x, z, yaw, y: o.y ?? G(x, z), ...o });
    this.list = [
      N('pip', 'Pip', LK(3, 1, 2, 0, 1, 2), 8.6, 141.5, 2.6, { size: .76, em: 'wave' }), N('maro', 'Keeper Maro', LK(4, 5, 3, 3, 2, 0, 'souwester'), 26.0, 220.2, -2.4, { size: 1.1, wide: 1.08 }),
      N('bram', 'Bram', LK(2, 1, 5, 7, 2, 0), -15.2, 180.4, .1, { wide: 1.15, em: 'work' }), N('quill', 'Quill', LK(6, 6, 4, 0, 2, 1, 'shell'), -4.6, 186.9, -.78, {}), N('odo', 'Odo', LK(1, 5, 1, 1, 6, 4, 'souwester'), -.4, 194.5, -1.55, { wide: 1.12 }),
      N('tansy', 'Tansy', LK(5, 0, 0, 2, 6, 3), -35.2, 172.6, .6, { em: 'work' }), N('juno', 'Juno', LK(4, 0, 4, 6, 2, 1), D.x + 1.2, D.z - .9, 2.7, { y: D.y }),
      N('oriel', 'Oriel', LK(7, 5, 6, 1, 3, 1, 'moon'), 2.2, 24.3, 3.0, { y: -13.15, low: 1 }), N('koto', 'Koto', LK(5, 0, 2, 0, 1, 4, 'crown'), dr.x - 1.2, dr.z + 2.9, 3.1, { y: G(dr.x - 1.2, dr.z + 2.9), dance: 1 }), N('ayo', 'Ayo', LK(4, 0, 0, 5, 2, 2), dr.x + 3.4, dr.z + 3.2, -2.7, { dance: 1 }), N('mim', 'Mim', LK(0, 4, 1, 4, 6, 0), dr.x - 4.2, dr.z + 2.2, 2.4, { size: .82, dance: 1 }),
      N('wen', 'Wen', LK(0, 0, 6, 0, 0, 3, 'crab'), w.x + 24, w.z + 58, .4, {}), N('fig', 'Old Fig', LK(2, 5, 6, 6, 6, 0, 'crown'), c.x - 3.6, c.z + 2.2, 1.9, { sit: 1, y: 27.98, wide: 1.2 }), N('lumen', 'Lumen', LK(7, 7, 1, 4, 3, 2, 'shell'), gl.x + 5.8, gl.z + 4.6, -2.2, {}),
      N('v1', 'Hessa', LK(5, 2, 5, 2, 6, 0), -24, 190, 1.2, { walk: [[-24, 190], [-19, 200], [-9, 202.5], [-5, 191.5], [-13, 183.6]] }), N('v2', 'Tor', LK(1, 3, 3, 6, 0, 1), 0, 176, 0, { walk: [[-1, 172], [2, 158], [6, 147], [2, 158]], size: 1.05 }), N('v3', 'Bibi', LK(4, 0, 0, 1, 2, 2), -12, 202, 2, { walk: [[-12, 204], [-22, 196], [-22, 186], [-10, 185]], size: .78 }),
    ]; this.list.forEach((n, i) => { const who = { v1: 'hessa', v2: 'tor', v3: 'bibi' }[n.id] || n.id; n.av = new Avatar(g.scene, n.look, { who, lazy: 1, beat: i, floor: (x, z, m) => g.floorAt(x, z, m) }); n.eye = eyeOf(who) - (n.sit ? .74 : 0); n.y0 = n.y; n.home = n.yaw; n.wi = 0; n.v = 0; n.acc = 0; n.o0 = i; n.look3 = new THREE.Vector3(); }); this.fr = 0;
    g.folkSolids = this.list.filter(n => !n.walk && !n.low && !n.sit).map(n => g.solids.cyl(new THREE.Matrix4().makeTranslation(n.x, n.y + .8, n.z), .32, 1.6, 'folk'));
  }
  // Dress everybody in the village before the game starts; people further away get dressed as you come near
  async dress(tick) { const L = this.list.filter(n => n.z > 120); for (let i = 0; i < L.length; i++) { L[i].av.build(); L[i].av.show(false); await tick((i + 1) / L.length); } }
  crowd(p) { // at most one new person a frame, and never more than this computer can hold
    let near = null, nd = 72, far = null, fd = 80, n = 0; for (const q of this.list) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (q.av.mesh) { n++; if (d > fd) { fd = d; far = q; } } else if (d < nd && !q.off) { nd = d; near = q; } } const max = Math.max(5, QF.max - (this.g.net?.drawn || 0)); if (n > max && far) { far.av.drop(); far.vis = null; } if (near && (n < max || nd < 40)) { near.av.build(); near.vis = null; }
  }
  by(id) { return this.list.find(n => n.id === id); }
  use(p, who) { let b = null, bd = 2.9; for (const n of this.list) { if (n.off || who && n.id !== who) continue; const d = Math.hypot(n.x - p.x, n.z - p.z); if (d < bd && Math.abs(n.y - p.y) < 2.2) { bd = d; b = { label: `Talk to ${n.name}`, npc: n, fn: () => this.talk(n) }; } } return b; }
  update(dt) {
    const g = this.g, p = g.player.pos, C = g.cam.position; this.fr++; if (this.fr % 20 === 0) this.crowd(p); for (const n of this.list) {
      const d = Math.hypot(n.x - p.x, n.z - p.z); n.off = n.low && (g.tide.phase !== 2 && g.tide.level(n.x, n.z) > n.y0 - .5); const vis = d < 105 && !n.off && !!n.av.mesh; if (vis !== n.vis) { n.vis = vis; n.av.show(vis); } if (!vis) continue; n.t = (n.t || 0) + dt; let sp = 0;
      if (n.walk && n !== this.with) { n.wait = (n.wait || 0) - dt; const q = n.walk[n.wi], dx = q[0] - n.x, dz = q[1] - n.z, l = Math.hypot(dx, dz); if (d < 2.6) n.wait = Math.max(n.wait, .6); if (n.wait <= 0) { if (l < .5) { n.wi = (n.wi + 1) % n.walk.length; n.wait = Math.random() < .5 ? 2 + Math.random() * 5 : 0; } else { sp = 2.1; n.x += dx / l * sp * dt; n.z += dz / l * sp * dt; n.home = Math.atan2(dx, dz); } } n.y = g.floorAt(n.x, n.z, n.y + 1); }
      if (d < 1.4 && (n.walk || !n.sol)) g.player.shove(n.x, n.z, .32 * (n.size || 1), n.y, n.y + 1.6 * (n.size || 1));
      const talk = n === this.with, near = d < 5.5, to = Math.atan2(p.x - n.x, p.z - n.z); let to2 = to; if (talk && g.talkCam && (n.size || 1) < 2) { const c = Math.atan2(g.talkCam[0] - n.x, g.talkCam[2] - n.z) - to; to2 = to + Math.atan2(Math.sin(c), Math.cos(c)) * .45; } if (talk && g.back) { const b = g.back, P = g.player.pos, k = 1 - Math.exp(-7 * dt); P.x += (b.x - P.x) * k; P.z += (b.z - P.z) * k; }
      n.yaw = dampAngle(n.yaw, talk || near && !n.dance && sp === 0 ? to2 : n.home, 5, dt); n.av.emote = talk ? 'talk' : n.dance ? (n.id === 'koto' ? 'drum' : 'dance') : near ? (n.id === 'pip' && g.levels.goal()?.who === 'pip' ? 'wave' : null) : n.em || null; if (g.party) n.av.emote = n.id === 'maro' ? 'cheer' : 'dance';
      n.av.lookAt = near || talk || n.id === 'pip' && d < 14 ? n.look3.set(p.x, p.y + 1.45, p.z) : null; n.acc += dt; const cd = Math.hypot(n.x - C.x, n.z - C.z); if (cd > 26 && (this.fr + n.o0) % (cd > 55 ? 4 : 2)) continue; n.av.update(Math.min(n.acc, .1), n.x, n.y, n.z, n.yaw, { state: n.sit ? 'sit' : sp ? 'run' : 'idle', speed: sp }); n.acc = 0;
    }
  }
  say(n, lines, o = {}) { const g = this.g; this.with = n; g.player.frozen = true; const p = g.player; if (n && !p.mount) p.yaw = Math.atan2(n.x - p.pos.x, n.z - p.pos.z); if (n) g.frameTalk(n); g.audio.voice(n ? n.name.length * 37 % 9 : 4, n?.id); g.ui.talk(n?.name || o.name || '', lines, { ...o, voice: n ? n.name.length * 37 % 9 : 4, done: c => { this.with = null; g.player.frozen = false; g.endTalk(); o.done?.(c); } }); }
  talk(n) {
    const g = this.g, s = g.save, low = g.tide.phase === 2, L = s.lenses, S = (l, o) => this.say(n, l, o), nl = Object.keys(L).length;
    g.stat('talks'); const q = g.levels.talk(n.id); if (q) return S(q.say, { done: q.done }); switch (n.id) {
      case 'pip': if (s.step === 0) return S(['You are awake! I poked you with a stick and everything.', 'Keeper Maro wants to see you. He is at the lighthouse. It is the big stripy one.', 'If the sea is gone when you look back, do not scream. It comes back.'], { done: () => g.setStep(1) }); return S([pick(low ? ['Juno says I cannot play in goal because I am the size of a goal post. That is a GOOD thing.', 'Race you to the wreck! I am not allowed to come, so you win.', 'If you hear the bells, run. I always run. I have won every time.', 'The crabs have hard shells and soft feelings.'] : ['I can hold my breath for a whole minute. I counted to nine.', 'I saw a whale go up. Not down. Up.', 'When I grow up I am going to be a lighthouse.'])]);
      case 'maro': {
        if (s.flags.lamp) return S([pick(['Look at that light. Forty years I have been telling people it was just resting.', 'The moon asks before it pulls now. Ring the bell any time you like.', 'Stay as long as you want. The beach is yours. So is the washing up.'])]);
        const k = g.levels.now, D = g.levels.def(k); return S([nl === 0 ? 'Five lenses, five places. One thing at a time.' : nl < 5 ? `${nl} of five lenses. It is starting to look like a lamp.` : 'All five. I had a speech ready and I have forgotten every word of it.', `Next for you is ${D.name}. ${D.text}`], { choices: [['Show me the levels', 1], ['Later', 0]], done: c => c && g.ui.levels() });
      }
      case 'bram': return S([pick(['Everything on this table is better than what you have.', 'I make things longer, bigger or shinier. Pick one.', 'Broke your rope? No? Come back when you have.'])], { choices: [['Show me', 1], ['Not now', 0]], done: c => c && g.ui.shop('up') });
      case 'quill': return S([pick(['Darling. Who dressed you? The sea? I can tell.', 'Colours are free. Hats are not. That is how the world works.', 'You look like a before picture. Sit.'])], { choices: [['Change my look', 1], ['Not now', 0]], done: c => c && g.ui.shop('look') });
      case 'tansy': return S(['Your boat is moored by the dock. She likes deep water and dislikes rocks.', s.flags.whistle ? 'Whistle and she comes. Faster sails or a new pattern?' : 'Take this whistle. Blow it near the water and the boat comes to you. Blow it when the sea is out and, well, make friends with a crab first.'], { choices: [['Show me sails', 1], ['Not now', 0]], done: c => { if (!s.flags.whistle) { s.flags.whistle = true; g.persist(); g.ui.toast('You can whistle for your boat or your crab now', 'good'); g.ui.refresh(); } if (c) g.ui.shop('boat'); } });
      case 'odo': { const k = Object.keys(s.fish).length, tot = FISH.length; const due = [4, 8, 12, 16].find(m => k >= m && !(s.odo || []).includes(m)); if (due) { (s.odo ||= []).push(due); g.gain(due * 10, true); return S([`${k} kinds of fish! Here. ${due * 10} moonglass, and my respect, which is worth less.`]); } return S([`You have caught ${k} of ${tot} kinds. Bring me ${[4, 8, 12, 16].find(m => m > k) || tot} and I will make it worth your while.`, pick(['Different water, different fish. Try the reef, the deep, the hot spring on Ember Stack.', 'When the line pulls hard, let go. When it rests, reel. That is also how I raised my children.', 'Something big and round lives in the Blue Hole. It only comes up when the sea is out.', 'Fish while the sea is turning. They get confused and honest.'])]); }
      case 'juno': return this.juno(n);
      case 'oriel': if (L.bells) return S(['The bells have not been in tune for six hundred years. You hit one of them with a stick and it worked.']); return S(['Shh. The spire is thinking.', 'Five bells, five notes. Touch the spire and it hums to you. Ring them back in the same order.', 'It will ask three times. Everyone does, when they are lonely.']);
      case 'koto': return S(['Jump on the drums! With your feet! That is what they are for!', 'The big red mushrooms are drums too. They are just louder about it.']);
      case 'ayo': return S(['I have been dancing since the last tide. Which tide is it now?']);
      case 'mim': return S(['If you jump on all eight drums, everybody dances. Even Koto. Especially Koto.']);
      case 'wen': return S([L.wind ? 'You went all the way up! Did you see my kite? It is on the pillar out west. It went without me.' : 'The top is that way. And that way. And then round again. It is a very long hill.', 'Jump off something high and press jump again. Your cape does the rest.', 'The windmills blow upwards. Nobody knows why. We stopped asking.']);
      case 'fig': return S([pick(['Ahh. Do not mind me. I have been in here since spring.', 'The steam vents will lift you clean off your feet if you open your cape.', 'There is a fish in this bath. It started it.'])]);
      case 'lumen': return S([pick(['The trees here are coral that forgot to go home.', 'Everything in Glasswood glows a little. It is polite to glow back.', 'Listen. That is the whales. They follow the sea up when it leaves.'])]);
      default: return S([pick(low ? ['There is Pearlball on the sand by the kelp, just past the dock. Until the sea wants its pitch back.', 'A bit of the moon came down again. It takes one person all day or five people a minute.', 'Mind the wave on your way back!', 'My cousin went out for shells and came back with a door.', 'The far end of the flats has the good treasure. And the bad crabs.'] : ['Lovely day for being near water.', 'My house used to be a boat. My boat used to be a house. Long story.', 'Have you banked today? You should bank today.'])]);
    }
  }
  juno(n) { const g = this.g, s = g.save, c = g.tide.phase === 2, f = v => v ? `${v.toFixed(1)} seconds` : 'nothing yet'; if (!g.race.can()) return this.say(n, ['The sea is about to turn, and I am not losing another racer. Come back when it settles.', 'Or ring the bell on the lighthouse if you are in a hurry.']); this.say(n, [s.stats.races ? `Back for more? Your best by crab is ${f(s.best.crab)}. By boat, ${f(s.best.boat)}.` : 'Welcome to the Turnabout! Same course, two ways round. Crabs when the sea is out, boats when it is in.', c ? 'Sea is out, so it is crabs. Sixteen gates. Beat all three of us and I have something shiny for you.' : 'Sea is in, so it is boats. Sixteen gates. Beat all three of us and I have something shiny for you.'], { choices: g.net.on && g.net.here().length ? [['Race everyone here', 2], ['Race the villagers', 1], ['Not now', 0]] : [['Race', 1], ['Not now', 0]], done: v => v && g.fadeDo(() => (v === 2 && g.net.on && g.tide.left > 92 ? g.race.call() : g.race.start())) }); }
}
