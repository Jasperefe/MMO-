// Shows new players what to do and where to go: a trail of light on the ground, and a card with the button to press.
import * as THREE from 'three';
import { Way, stroll } from './way.js';
import { U } from './gfx.js';
import { clamp, damp, smooth } from './core.js';

const N = 17, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
// What to press, on a keyboard and on a touch screen; and how the game knows you have done it
export const COACH = {
  look: { t: 'Look around', k: ['Mouse'], h: 'Slide your right thumb to look around', show: 'right', ok: (g, c) => (c.a = (c.a || 0) + Math.abs(g.input.lx) + Math.abs(g.input.ly)) > (g.input.touch ? .9 : 1.4) },
  walk: { t: 'Walk', k: ['W', 'A', 'S', 'D'], h: 'Push your left thumb up to walk', show: 'stick', ok: (g, c, dt) => (c.a = (c.a || 0) + (Math.hypot(...g.input.move()) > .3 ? dt : 0)) > .8 },
  jump: { t: 'Jump', k: ['Space'], h: 'Press Jump', show: 'jump', ok: g => !g.player.onGround && g.player.vel.y > 2 },
  talk: { t: 'Talk', k: ['E'], h: 'Press the red button to talk', show: 'use', near: 3.2 },
  hook: { t: 'Look at the shining stone, then throw your hook', k: ['F', 'or click'], h: 'Look at the shining stone, then press Hook', show: 'hook', ev: 'swings' },
  glide: { t: 'Jump off, then jump again in the air to open your cape', k: ['Space', 'Space'], h: 'Jump off, then press Jump again in the air', show: 'jump', ev: 'glides' },
  bell: { t: 'Ring the bell', k: ['F', 'or E'], h: 'Look at the bell and press Hook', show: 'hook' },
  dig: { t: 'Look at the sparkles and pull three times', k: ['F', 'or click'], h: 'Look at the sparkles. Press Hook 3 times', show: 'hook', ev: 'digs' },
  rip: { t: 'Its shell is too hard. Rip it off with the hook', k: ['F', 'or click'], h: 'Press Hook to rip off its shell', show: 'hook', ev: 'shells' },
  hit: { t: 'Now hit it', k: ['Q', 'or right click'], h: 'Now press Hit', show: 'hit', ev: 'crabs' },
  tame: { t: 'Hook the big crab to make friends', k: ['F', 'or click'], h: 'Look at the big crab and press Hook', show: 'hook' },
  ride: { t: 'Climb on', k: ['E'], h: 'Press the red button to climb on', show: 'use', near: 6 },
  leap: { t: 'Skitter can jump too', k: ['Space'], h: 'Skitter can jump too. Press Jump', show: 'jump', ok: g => (g.player.mount?.off || 0) > .8 },
  sail: { t: 'Hold forward to fill the sail, steer left and right', k: ['W', 'A', 'D'], h: 'Thumb up to sail, left and right to steer', show: 'stick', ok: (g, c, dt) => (c.a = (c.a || 0) + (g.player.mount?.speed > 6 ? dt : 0)) > 1.2 },
  fish: { t: 'Face the water and throw your line', k: ['F', 'or click'], h: 'Face the water and press Hook', show: 'hook', ok: g => !!g.player.fish },
  dive: { t: 'Dive down. Come up before your air runs out', k: ['C'], h: 'Hold Dive to go down. Watch your air', show: 'dive', ok: (g, c, dt) => (c.a = (c.a || 0) + (g.player.state === 'dive' ? dt : 0)) > 2 },
  carve: { t: 'Left climbs the wave, right drops down it', k: ['A', 'D'], h: 'Thumb left to climb, right to drop', show: 'stick', dir: 'x', ok: (g, c, dt) => { const x = g.input.move()[0]; c[x < 0 ? 'l' : 'r'] = (c[x < 0 ? 'l' : 'r'] || 0) + (Math.abs(x) > .4 ? dt : 0); return c.l > .5 && c.r > .5; } },
  hop: { t: 'Jump over the ropes', k: ['Space'], h: 'Press Jump over the ropes', show: 'jump', ev: 'hops' },
  air: { t: 'Hold left all the way up and fly off the top', k: ['A'], h: 'Hold your thumb left and fly off the top', show: 'stick', dir: 'left', ev: 'airs' },
  trick: { t: 'Fly off the top, then press jump in the air', k: ['Space'], h: 'Fly off the top, then press Jump in the air', show: 'jump', ev: 'skytricks' },
  stall: { t: 'Pull back until the wave closes over you', k: ['S'], h: 'Thumb down until the wave closes over you', show: 'stick', dir: 'down', ok: g => g.stage?.tubeT > .5 },
  boost: { t: 'Your boost is full. Use it!', k: ['Q', 'or right click'], h: 'Your boost is full. Press Boost!', show: 'hit', ev: 'boosts' },
  skate: { t: 'Ice is slippery. Push the new way early', k: ['W', 'A', 'D'], h: 'Ice is slippery. Push the new way early', show: 'stick', ok: (g, c, dt) => (c.a = (c.a || 0) + (g.player.ice > .4 && Math.hypot(g.player.vel.x, g.player.vel.z) > 5 ? dt : 0)) > 2.4 },
  thin: { t: 'The ice cracks after one second. Keep running', k: ['W'], h: 'The ice cracks after one second. Keep running', show: 'stick', ok: (g, c, dt) => (c.a = (c.a || 0) + dt) > 5 },
  snow: { t: 'Throw a snowball', k: ['Q', 'or right click'], h: 'Look at a crab and press Throw', show: 'hit', ev: 'snowhits' },
  herd: { t: 'Get behind a puffin and it runs the other way', k: ['W', 'A', 'S', 'D'], h: 'Get behind a puffin and it runs the other way', show: 'stick', ev: 'puffins' },
  push: { t: 'Push one way and you slide until something stops you', k: ['W', 'A', 'S', 'D'], h: 'Push one way. You slide until something stops you', show: 'stick', ok: g => (g.levels.run?.stat.slides || 0) > 2 },
  smash: { t: 'Hit the ice until it breaks', k: ['Q', 'or right click'], h: 'Press Hit until the ice breaks', show: 'hit', ev: 'frozen' },
  warm: { t: 'Watch the warmth bar. Run to the next lamp', k: ['W'], h: 'Watch the warmth bar. Run to the next lamp', show: 'stick', ev: 'lamps' },
  ring: { t: 'Ring the pocket bell', k: ['Q', 'or right click'], h: 'Press Bell', show: 'hit', ev: 'rings' },
  airring: { t: 'Jump, and ring while you are in the air', k: ['Space', 'Q'], h: 'Press Jump, then press Bell in the air', show: 'hit', ev: 'airrings' },
  wash: { t: 'Lead the crabs to a drain, then ring', k: ['Q', 'or right click'], h: 'Lead the crabs to a drain, then press Bell', show: 'hit', ev: 'washed' },
  river: { t: 'Ring before a rock. Ring again before a bridge', k: ['Space'], h: 'Press Bell before a rock, and again before a bridge', show: 'jump', ok: g => (g.levels.run?.stat.passed || 0) > 2 },
  pull: { t: 'Ring, then pull a floating stone with your hook', k: ['Q', 'F'], h: 'Press Bell. Then look at a stone and press Hook', show: 'hook', ev: 'pulls' },
  blow: { t: 'Stand on the grate and ring', k: ['Q', 'or right click'], h: 'Stand on the grate and press Bell', show: 'hit', ev: 'jets' },
  fire: { t: 'Light a fire', k: ['E'], h: 'Press the red button to light a fire', show: 'use', ev: 'fires' },
  pushdown: { t: 'Your bell pushes the water down for a moment', k: ['Q', 'or right click'], h: 'Press Bell to push the water down', show: 'hit', ev: 'rings' },
  steer: { t: 'Steer through the holes in the rock', k: ['W', 'A', 'S', 'D'], h: 'Steer through the holes with your left thumb', show: 'stick', ok: g => (g.stage?.passed || 0) > 1 },
  cape: { t: 'Hold jump to open your cape and slow down', k: ['Space'], h: 'Hold Cape to slow down', show: 'jump', ev: 'capes' },
  echo: { t: 'Ring the bell. The echo shows you the cave', k: ['Q', 'or right click'], h: 'Press Bell. The echo shows you the cave', show: 'hit', ev: 'rings' },
  rails: { t: 'Left and right change rails', k: ['A', 'D'], h: 'Push left or right to change rails', show: 'stick', dir: 'x', ok: g => (g.levels.run?.stat.switches || 0) > 1 },
  cartjump: { t: 'Jump over the holes', k: ['Space'], h: 'Press Jump over the holes', show: 'jump', ev: 'hops' },
  duck: { t: 'Duck under the beams', k: ['Q', 'or S'], h: 'Press Duck under the beams', show: 'hit', ok: g => (g.stage?.duck || 0) > .7 },
  turn: { t: 'Turn the crystal', k: ['E'], h: 'Press the red button to turn it', show: 'use', ev: 'turns' },
  bounce: { t: 'Jump on the mushroom', k: ['Space'], h: 'Jump on the mushroom', show: 'jump', ev: 'bounces' },
  bat: { t: 'Hit it when it dives at you', k: ['Q', 'or right click'], h: 'Press Hit when it dives at you', show: 'hit', ev: 'bats' },
  pullgem: { t: 'Look at a gem and pull it out', k: ['F', 'or click'], h: 'Look at a gem and press Hook', show: 'hook', ev: 'pulled' },
  arm: { t: 'Step aside, then hit it while it lies there', k: ['Q', 'or right click'], h: 'Step aside. Then press Hit while it lies there', show: 'hit', ev: 'arms' },
  throwU: { t: 'Hook an urchin to throw it at a crab', k: ['F', 'or click'], h: 'Hook an urchin to throw it at a crab', show: 'hook', ev: 'urchins' },
};

export class Guide {
  constructor(g) {
    this.g = g; this.way = new Way(g); this.path = null; this.on = false; this.a = 0; this.ask = 0; this.left = 0; this.run = 0; this.job = null; const geo = new THREE.PlaneGeometry(2, 2); geo.rotateX(-Math.PI / 2); geo.rotateY(Math.PI);
    // Chevrons over the ground, tilted up so they read from behind, and pulled a little towards the eye so bumps in the sand do not swallow them
    this.m = new THREE.InstancedMesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uDusk: U.uDusk }, vertexShader: 'varying vec2 q; void main(){ q=uv*2.-1.; vec4 p=modelViewMatrix*instanceMatrix*vec4(position,1.),c=projectionMatrix*p,k=projectionMatrix*vec4(p.xyz*(1.-.55/max(length(p.xyz),1.2)),1.); c.z=k.z/k.w*c.w; gl_Position=c; }', fragmentShader: 'varying vec2 q; uniform float uDusk; float seg(vec2 p,vec2 a,vec2 b){ vec2 d=b-a; return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.)); } void main(){ vec2 p=vec2(abs(q.x),q.y); float d=seg(p,vec2(0.,.42),vec2(.66,-.24)),w=max(fwidth(d),.004),i=1.-smoothstep(.17-w,.17+w,d),o=1.-smoothstep(.285-w,.285+w,d); if(o<.01) discard; gl_FragColor=vec4(mix(vec3(1.05,.95,.74),vec3(1.05,.115,.045),i)*mix(1.,.42,uDusk),o); }' }), N); this.m.frustumCulled = false; this.m.count = 0; this.m.renderOrder = 4; g.scene.add(this.m); this.coach = null; this.did = {};
  }
  // Point at a place. `always` keeps the trail on; otherwise it shows when asked for, or when somebody looks lost.
  to(at, always, mode) { const k = at ? `${at.x.toFixed(0)},${at.z.toFixed(0)},${(at.y || 0).toFixed(0)}` : ''; if (k !== this.key) { const far = !this.at || !at || Math.hypot(at.x - this.at.x, at.z - this.at.z) > 7; this.key = k; if (far) { this.path = null; this.job = null; this.best = 1e9; this.still = 0; } this.at = at; this.ask = 0; } this.always = always; this.mode = mode; }
  show(sec = 22) { this.left = sec; this.ask = 0; if (!this.at) this.g.ui.toast('Nothing to point at here', 'info'); }
  update(dt) {
    const g = this.g, p = g.player, P = p.pos, A = this.at, off = g.opt.guide === 0; this.left = Math.max(0, this.left - dt); this.card(dt);
    const d = A ? Math.hypot(A.x - P.x, A.z - P.z) : 0; if (A && g.mode === 'play' && !p.frozen && !p.fish) { if (d < this.best - 6) { this.best = d; this.still = 0; } else if ((this.still += dt) > 24 && d > 14 && !off) { this.still = -20; this.left = Math.max(this.left, 26); if (!this.always) g.ui.toast('Follow the arrows on the ground', 'info'); } }
    const air = p.airborne && P.y - Math.max(g.ground.at(P.x, P.z), g.tide.level(P.x, P.z)) > 9 || p.state === 'zip' || p.mount?.kind === 'whale', want = A && !air && d > (A.near || 5) * .7 && (this.always && !off || this.left > 0) && ['play', 'talk'].includes(g.mode) && !g.race.on; this.a = damp(this.a, want ? 1 : 0, want ? 5 : 9, dt);
    if (want) {
      const mode = this.mode || (p.mount?.kind === 'boat' ? 'boat' : p.mount?.kind === 'crab' ? 'crab' : 'foot'); this.ask -= dt; if (this.path) { let o = 1e9; for (let i = 0; i < this.path.length; i++) { const q = this.path[i]; o = Math.min(o, Math.hypot(q[0] - P.x, q[2] - P.z)); } if (o > 9 && this.ask > .5) this.ask = .5; }
      if (!this.job && this.ask <= 0) { const y = A.y != null ? Math.max(g.ground.at(A.x, A.z), Math.min(A.y - (A.up || 1.5), g.floorAt(A.x, A.z, A.y + .5))) : g.floorAt(A.x, A.z, 60); const from = { x: P.x, y: p.mount ? p.mount.pos.y : P.y, z: P.z }, to = { x: A.x, y, z: A.z }; this.jm = mode; this.ask = 5; if (g.stage) this.path = stroll(g.stage.route(from, to), 1.5); else this.job = this.way.search(from, to, mode); }
    } if (this.job) { const t0 = performance.now(); for (;;) { const r = this.job.next(); if (r.done) { this.path = stroll(r.value, 1.5); this.job = null; break; } if (performance.now() - t0 > 2) break; } }
    let n = 0; if (this.path && this.a > .02) {
      const L = this.path; let k = 0, b = 1e9; for (let i = 0; i < L.length; i++) { const q = Math.hypot(L[i][0] - P.x, L[i][2] - P.z) + Math.abs(L[i][1] - P.y) * .4; if (q < b) { b = q; k = i; } } const boat = this.jm === 'boat', big = boat ? 2.5 : this.jm === 'crab' ? 1.7 : 1, st = boat ? 3.6 : this.jm === 'crab' ? 2.5 : 1.7; this.run = (this.run + dt * 1.5) % 1;
      for (let j = 0; j < N; j++) { const f = k + (boat ? 1.5 : .5) + (j + this.run) * st, i = Math.floor(f), u = f - i; if (i + 1 >= L.length) break; const a = L[i], c = L[i + 1], x = a[0] + (c[0] - a[0]) * u, z = a[2] + (c[2] - a[2]) * u, e = Math.min(smooth(0, 1, j + this.run), smooth(0, 4, N - 1 - j - this.run), smooth(-.2, .8, L.length - 2 - f)) * this.a; if (e < .02) continue; const near = Math.hypot(x - P.x, z - P.z), y = boat ? g.sea.surface(x, z) + .7 : near < 26 || j % 3 === this.fr % 3 || !this.ys?.[j] ? Math.max(g.floorAt(x, z, a[1] + 1.2, true), g.tide.level(x, z)) + .40 : this.ys[j]; (this.ys ||= [])[j] = y; const yaw = Math.atan2(c[0] - a[0], c[2] - a[2]), sl = Math.atan2(c[1] - a[1], Math.hypot(c[0] - a[0], c[2] - a[2]) || 1); _q.setFromEuler(_e.set(-sl - (boat ? .3 : .52), yaw, 0)); const q = big * e * (1 + Math.max(0, Math.sin(j * .8 - g.time * 5)) * .16); this.m.setMatrixAt(n++, _m.compose(_p.set(x, y, z), _q, _s.set(q, q, q))); }
    } this.fr = (this.fr || 0) + 1; this.m.count = n; this.m.visible = n > 0; this.m.instanceMatrix.needsUpdate = true;
  }
  // ---- the card that says what to press ----
  teach(k) { const c = COACH[k]; if (!c || this.g.opt.guide === 0) return this.teach0(); if (this.coach?.k === k) return; this.coach = { k, c, a: 0, d: 0 }; this.g.ui.coach(c, k); }
  teach0() { if (!this.coach) return; this.coach = null; this.g.ui.coach(null); }
  event(k) { if (this.coach?.c.ev === k) this.good(); }
  good() { const c = this.coach; if (!c || c.done) return; c.done = .9; this.did[c.k] = 1; this.g.ui.coachOk(); this.g.audio.coin(); }
  card(dt) { const c = this.coach; if (!c) return; if (c.done) { c.done -= dt; if (c.done <= 0) { this.coach = null; this.g.ui.coach(null); } return; } if (this.g.mode === 'play' && c.c.ok?.(this.g, c, dt)) this.good(); }
}
