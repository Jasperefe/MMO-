// Power-ups: magnet, shield, speed and giant. They work the same in every world.
import * as THREE from 'three';
import { U, COMMON } from './gfx.js';
import { model } from './kit.js';
import { TAU, clamp, damp } from './core.js';

export const POWERS = {
  magnet: { t: 12, col: '#ff6f5e', name: 'Magnet', text: 'Shards fly to you', make: k => { k.torus(.30, .115, 0, .06, 0, '#e8503f', { arc: Math.PI, seg: 18, sides: 10, glow: .5 }); for (const s of [-1, 1]) { k.cyl(.115, .115, .16, s * .30, -.02, 0, '#e8503f', { c: 1, seg: 12, glow: .5 }); k.cyl(.12, .12, .15, s * .30, -.17, 0, '#f4f7f8', { c: 1, seg: 12, glow: .6 }); } } },
  shield: { t: 25, col: '#7fe3ff', name: 'Shield', text: 'Takes one hit for you', make: k => { const P = [[0, .40], [.17, .33], [.34, .30], [.33, .02], [.22, -.24], [0, -.42], [-.22, -.24], [-.33, .02], [-.34, .30], [-.17, .33]]; k.slab(P, .13, 0, 0, -.065, '#e9fbff', { bevel: .03, glow: .5 }); k.slab(P.map(([x, y]) => [x * .76, y * .76]), .20, 0, 0, -.10, '#45b9ea', { bevel: .02, glow: .5 }); for (const s of [-1, 1]) k.at(0, .02, s * .125, s < 0 ? Math.PI : 0, k => k.slab(Array.from({ length: 10 }, (_, i) => { const a = i * TAU / 10, r = i % 2 ? .065 : .15; return [Math.sin(a) * r, Math.cos(a) * r]; }), .02, 0, 0, 0, '#fff3c4', { glow: 1 })); } },
  speed: { t: 9, col: '#ffd34d', name: 'Super speed', text: 'Nothing can catch you', make: k => { k.slab([[.06, .42], [-.24, -.03], [-.03, -.03], [-.10, -.42], [.24, .08], [.02, .08], [.20, .42]], .12, 0, 0, -.06, '#ffd34d', { bevel: .02, glow: .9 }); } },
  giant: { t: 10, col: '#a9e86a', name: 'Giant', text: 'Smash through everything', make: k => { k.slab([[0, .42], [-.34, .04], [-.15, .04], [-.15, -.36], [.15, -.36], [.15, .04], [.34, .04]], .16, 0, 0, -.08, '#8fd64f', { bevel: .02, glow: .7 }); } },
  heart: { t: 0, col: '#ff7d8c', name: 'Heart', text: '', make: k => { k.ball(.19, .19, .15, -.13, .09, 0, '#ff5a6e', { seg: 14, glow: .6 }); k.ball(.19, .19, .15, .13, .09, 0, '#ff5a6e', { seg: 14, glow: .6 }); k.cone(.285, .42, 0, .02, 0, '#ff5a6e', { rx: Math.PI, seg: 18, glow: .6, s: [1, 1, .6] }); } },
};
let bub = null;
export const bubbleMat = () => (bub ||= new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `${COMMON} attribute vec3 tint; varying vec3 vN,vW,vC; void main(){ vec4 w=vec4(position,1.); vec3 n=normal; vC=vec3(.55,.9,1.);
  #ifdef USE_INSTANCING
  w=instanceMatrix*w; n=mat3(instanceMatrix)*n;
  #endif
  #ifdef USE_INSTANCING_COLOR
  vC=instanceColor;
  #endif
  w=modelMatrix*w; vW=w.xyz; vN=normalize(mat3(modelMatrix)*n); gl_Position=projectionMatrix*viewMatrix*w; }`, fragmentShader: `${COMMON} varying vec3 vN,vW,vC; void main(){ vec3 V=normalize(uCamP-vW),N=normalize(vN); float f=pow(1.-abs(dot(N,V)),2.4); vec3 R=reflect(-V,N); float g=pow(max(dot(R,uLightDir),0.),60.); float w=texture2D(uNoi,N.xy*.4+uTime*.05).r; gl_FragColor=vec4((vC*(f*.95+.07+.10*w)+vec3(1.)*g*.9)*exp(-length(uCamP-vW)*.006),1.); }` }));
const ball = () => { const g = new THREE.SphereGeometry(1, 22, 14); g.userData.shared = 1; return g; };
let shapes = null; export const powerShapes = () => { if (!shapes) { shapes = { bubble: ball() }; for (const k in POWERS) { shapes[k] = model(POWERS[k].make); shapes[k].userData.shared = 1; } } return shapes; };

export class Powers {
  constructor(g) { this.g = g; this.on = {}; this.m = null; this.k = 1; }
  has(k) { return (this.on[k] || 0) > 0; }
  give(k) { const P = POWERS[k], g = this.g, p = g.player; if (k === 'heart') { if (p.hp < p.maxHp) { p.hp++; g.ui.hearts(); } g.audio.quest(); g.fx.sparkle(p.pos.x, p.pos.y + 1, p.pos.z, 14, P.col, 3); return; } this.on[k] = P.t; g.audio.item(); g.ui.pop(P.name, P.text); g.fx.sparkle(p.pos.x, p.pos.y + 1, p.pos.z, 22, P.col, 4); g.stat('powers'); this.show(); }
  // the shield takes it; says whether it did
  block() { if (!this.has('shield')) return false; this.on.shield = 0; const g = this.g, P = g.player.pos; g.audio.clink(); g.audio.pop(); g.fx.burst(P.x, P.y + .9, P.z, 24, { shape: 'dot', color: ['#dff8ff', '#7fe3ff'], size: .12, speed: 5, life: .5, glow: 1 }); g.fx.ringPulse(P.x, P.y + .9, P.z, '#9fe9ff', 2, .5); g.player.inv = Math.max(g.player.inv, .9); this.show(); return true; }
  clear() { this.on = {}; this.show(); this.k = 1; this.size(1); if (this.m) this.m.visible = false; }
  show() { this.g.ui.powers(Object.keys(this.on).filter(k => this.on[k] > 0).map(k => [k, Math.min(1, this.on[k] / POWERS[k].t)])); }
  size(k) { this.g.player.av.grow(k); }
  update(dt) {
    const g = this.g; let n = 0; for (const k in this.on) if (this.on[k] > 0) { n++; const was = this.on[k]; this.on[k] -= dt; if (this.on[k] <= 0) { g.audio.tone({ f: 520, f2: 260, v: .08, d: .2, type: 'triangle' }); this.show(); } else if (was > 2.5 && this.on[k] <= 2.5) g.audio.tone({ f: 760, v: .05, d: .1 }); } this.t = (this.t || 0) - dt; if (n && this.t < 0) { this.t = .2; this.show(); }
    const k = this.has('giant') ? 1.9 : 1; if (Math.abs(this.k - k) > .003) { this.k = damp(this.k, k, 7, dt); this.size(this.k); } else if (this.k !== k) { this.k = k; this.size(k); }
    const s = this.has('shield'); if (s || this.m?.visible) { if (!this.m) { this.m = new THREE.Mesh(powerShapes().bubble, bubbleMat()); this.m.renderOrder = 19; } if (this.m.parent !== g.scene) g.scene.add(this.m); this.a = damp(this.a || 0, s ? 1 : 0, 9, dt); this.m.visible = this.a > .02; const P = g.player.view || g.player.pos; const q = g.stage?.middle?.() || { x: P.x, y: P.y + .85 * this.k, z: P.z }; this.m.position.set(q.x, q.y, q.z); this.m.scale.setScalar(1.18 * this.k * (.6 + .4 * this.a) * (1 + Math.sin(g.time * 4) * .015)); }
  }
}
export { clamp, TAU };
