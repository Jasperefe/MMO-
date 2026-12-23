// Particles, thin limbs drawn on the fly, and the shards of moonglass you pick up.
import * as THREE from 'three';
import { U, COMMON, patch } from './gfx.js';
import { model } from './kit.js';
import { TAU, clamp, lerp } from './core.js';

export const SHAPE = { puff: 0, dot: 1, star: 2, ring: 3, flake: 4, streak: 5 };
const MAX = 720;
export class Fx {
  constructor(scene) {
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = (n, k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
    this.a = at('iP', 4); this.b = at('iC', 4); this.c = at('iS', 4); this.g = g; this.list = []; this.pool = [];
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */`${COMMON} attribute vec4 iP,iC,iS; varying vec2 vQ; varying vec4 vC; varying vec4 vS; varying vec3 vW;
        void main(){ vQ=position.xy; vC=iC; vS=iS; float c=cos(iS.y),s=sin(iS.y); vec2 q=vec2(position.x*c-position.y*s,position.x*s+position.y*c)*iP.w; vec3 w=iP.xyz;
          if(iS.z>.5) w+=vec3(q.x,0.,q.y); else { vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]); w+=r*q.x+u*q.y; }
          vW=w; vec4 mv=viewMatrix*vec4(w,1.); vC.a*=smoothstep(.5,2.6,-mv.z-iP.w); gl_Position=projectionMatrix*mv; }`,
      fragmentShader: /* glsl */`${COMMON} varying vec2 vQ; varying vec4 vC; varying vec4 vS; varying vec3 vW;
        void main(){ float r=length(vQ), a=0.; int t=int(vS.x+.5);
          if(t==0){ float n=texture2D(uNoi,vQ*.13+vS.y*.37+vW.xz*.01).r; a=smoothstep(1.,.15,r+(n-.5)*.9); a*=a; }
          else if(t==1) a=smoothstep(1.,.72,r);
          else if(t==2){ vec2 q=abs(vQ); a=max(smoothstep(.14,.0,q.x*q.y*7.+max(q.x,q.y)*.10),0.)*smoothstep(1.,.2,r); a+=smoothstep(.28,.0,r); }
          else if(t==3) a=smoothstep(.16,.0,abs(r-.82));
          else if(t==4) a=step(max(abs(vQ.x),abs(vQ.y)*1.9),.95);
          else a=smoothstep(1.,.0,abs(vQ.x)*5.)*smoothstep(1.,.3,abs(vQ.y));
          a*=vC.a; if(a<.004) discard;
          vec3 l=mix(whiteLit(),vec3(1.),vS.w); vec3 c=vC.rgb*l;
          gl_FragColor=vec4(fogged(c,vW)*a,a*(1.-vS.w)); }`,
    })); m.frustumCulled = false; m.renderOrder = 20; m.name = 'fx'; scene.add(m); this.col = new THREE.Color();
  }
  // o: size, grow, life, color, a(lpha), v(elocity), g(ravity), drag, shape, glow(0 lit .. 1 bright), flat, spin, floor
  add(x, y, z, o) {
    if (this.list.length >= MAX) this.pool.push(this.list.shift());
    const p = this.pool.pop() || {}, v = o.v || [0, 0, 0]; this.col.set(o.color || '#fff');
    p.x = x; p.y = y; p.z = z; p.vx = v[0]; p.vy = v[1]; p.vz = v[2]; p.s = o.size ?? .2; p.gr = o.grow || 0; p.L = p.l = o.life ?? .6; p.r = this.col.r; p.G = this.col.g; p.b = this.col.b; p.al = o.a ?? 1; p.g = o.g || 0; p.d = o.drag || 0; p.sh = SHAPE[o.shape || 'puff']; p.gl = o.glow || 0; p.f = o.flat ? 1 : 0; p.ro = o.rot ?? Math.random() * TAU; p.sp = o.spin || 0; p.fl = o.floor; p.fade = o.fade || 0; p.to = o.to || null;
    this.list.push(p); return p;
  }
  burst(x, y, z, n, o) { const sp = o.speed ?? 3, up = o.up ?? .5; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, e = Math.random() * 2 - 1, q = Math.sqrt(1 - e * e), s = sp * (.4 + Math.random() * .8), j = o.spread || 0; this.add(x + (Math.random() - .5) * j, y + (Math.random() - .5) * j * .6, z + (Math.random() - .5) * j, { ...o, size: (o.size ?? .2) * (.6 + Math.random() * .8), life: (o.life ?? .6) * (.7 + Math.random() * .6), color: Array.isArray(o.color) ? o.color[Math.random() * o.color.length | 0] : o.color, v: [Math.cos(a) * q * s + (o.push?.[0] || 0), Math.abs(e) * s * up + (o.lift ?? sp * .4) + (o.push?.[1] || 0), Math.sin(a) * q * s + (o.push?.[2] || 0)] }); } }
  splash(x, y, z, k = 1) { this.burst(x, y, z, 12 * k | 0, { shape: 'dot', color: ['#fff', '#d8fbff', '#9fe9ee'], size: .07 * Math.sqrt(k), speed: 2.6 * Math.sqrt(k), lift: 3.2 * Math.sqrt(k), g: 13, life: .7, a: .9 }); for (let i = 0; i < 3; i++) this.add(x, y + .05, z, { shape: 'ring', flat: 1, size: .3 * k, grow: (2.2 + i) * Math.sqrt(k), life: .8 + i * .25, color: '#fff', a: .55 }); }
  dust(x, y, z, n = 5, c = '#e8d6ab', s = .3) { this.burst(x, y, z, n, { color: c, size: s, speed: 1.2, lift: .5, life: .7, a: .5, drag: 2.4, grow: .5 }); }
  sparkle(x, y, z, n = 8, c = '#fff2c0', sp = 2) { this.burst(x, y, z, n, { shape: 'star', color: c, size: .16, speed: sp, lift: sp * .5, g: 3, life: .8, glow: 1, spin: 3, drag: 1.5 }); }
  ringPulse(x, y, z, c = '#fff', s = 1, life = .5) { this.add(x, y, z, { shape: 'ring', flat: 1, size: s * .4, grow: s * 5, life, color: c, a: .8, glow: 1 }); }
  update(dt) {
    let n = 0; const A = this.a.array, B = this.b.array, C = this.c.array, L = this.list;
    for (let i = 0; i < L.length; i++) {
      const p = L[i]; p.l -= dt; if (p.l <= 0) { this.pool.push(p); continue; }
      if (p.to) { const k = 1 - Math.exp(-dt * 7 * (1.2 - p.l / p.L)); p.x += (p.to.x - p.x) * k; p.y += (p.to.y + .8 - p.y) * k; p.z += (p.to.z - p.z) * k; }
      p.vy -= p.g * dt; if (p.d) { const k = Math.exp(-p.d * dt); p.vx *= k; p.vy *= k; p.vz *= k; } p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.fl != null && p.y < p.fl) { p.y = p.fl; p.vy *= -.35; p.vx *= .6; p.vz *= .6; } p.s += p.gr * dt; p.ro += p.sp * dt;
      const t = p.l / p.L, o = n * 4; A[o] = p.x; A[o + 1] = p.y; A[o + 2] = p.z; A[o + 3] = p.s; B[o] = p.r; B[o + 1] = p.G; B[o + 2] = p.b; B[o + 3] = p.al * Math.min(1, t * 2.2) * (p.fade ? Math.min(1, (1 - t) * p.fade) : 1); C[o] = p.sh; C[o + 1] = p.ro; C[o + 2] = p.f; C[o + 3] = p.gl; L[n++] = p;
    }
    L.length = n; this.g.instanceCount = n; for (const a of [this.a, this.b, this.c]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  }
}

// Capsules placed between two points, thrown away and redrawn every frame. Legs, claws, ropes.
const _a = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), _c = new THREE.Color();
export class Limbs {
  constructor(scene, max = 520, glow = 0) {
    const geo = model(k => { k.cyl(.62, 1, 1, 0, 0, 0, '#fff', { seg: 7, glow, j: 0, open: 1 }); k.ball(1, .5, 1, 0, 0, 0, '#fff', { seg: 7, glow, j: 0 }); k.ball(.62, .31, .62, 0, 1, 0, '#fff', { seg: 6, glow, j: 0 }); });
    this.m = new THREE.InstancedMesh(geo, patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { aux: 1, rim: .35, key: 'limb' }), max); this.m.frustumCulled = false; this.m.castShadow = !glow; this.m.receiveShadow = !glow; this.max = max; this.n = 0; this.m.setColorAt(0, _c.set('#fff')); scene.add(this.m);
  }
  put(ax, ay, az, bx, by, bz, r, color) {
    if (this.n >= this.max) return; _a.set(ax, ay, az); _d.set(bx - ax, by - ay, bz - az); const L = _d.length() || 1e-4; _q.setFromUnitVectors(UP, _d.multiplyScalar(1 / L)); this.m.setMatrixAt(this.n, _M.compose(_a, _q, _s.set(r, L, r))); this.m.setColorAt(this.n++, _c.set(color));
  }
  // Two-part limb: finds the knee
  leg(ax, ay, az, bx, by, bz, l1, l2, r, color, ux, uy, uz, c2) {
    let dx = bx - ax, dy = by - ay, dz = bz - az, d = Math.hypot(dx, dy, dz) || 1e-4; const D = Math.min(d, (l1 + l2) * .999); dx /= d; dy /= d; dz /= d;
    const c = clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1), along = l1 * c, out = l1 * Math.sqrt(1 - c * c); const k = ux * dx + uy * dy + uz * dz; let px = ux - dx * k, py = uy - dy * k, pz = uz - dz * k; const m = Math.hypot(px, py, pz) || 1; px /= m; py /= m; pz /= m;
    const kx = ax + dx * along + px * out, ky = ay + dy * along + py * out, kz = az + dz * along + pz * out; this.put(ax, ay, az, kx, ky, kz, r, color); this.put(kx, ky, kz, bx, by, bz, r * .72, c2 || color);
  }
  flush() { this.m.count = this.n; this.m.instanceMatrix.clearUpdateRanges(); this.m.instanceMatrix.addUpdateRange(0, this.n * 16); this.m.instanceMatrix.needsUpdate = true; if (this.m.instanceColor) { this.m.instanceColor.clearUpdateRanges(); this.m.instanceColor.addUpdateRange(0, this.n * 3); this.m.instanceColor.needsUpdate = true; } this.n = 0; }
}

// Moonglass: the money of this world. Bursts out of things and flies to you.
export class Glass {
  constructor(scene, game) {
    this.g = game; const geo = model(k => { k.add(new THREE.OctahedronGeometry(1, 0), (x, y) => (y > 0 ? '#fffbe6' : '#8fe6ff'), { glow: 1.1, j: 0, s: 1 }, new THREE.Matrix4().makeScale(.12, .22, .12)); });
    this.m = new THREE.InstancedMesh(geo, patch(new THREE.MeshLambertMaterial({ vertexColors: true }), { aux: 1, rim: 1.2, key: 'glass' }), 260); this.m.frustumCulled = false; this.m.count = 0; scene.add(this.m); this.list = [];
  }
  spill(x, y, z, value, o = {}) { let n = clamp(Math.ceil(value / (value > 60 ? 6 : value > 20 ? 3 : 1)), 1, 34); const each = value / n; for (let i = 0; i < n && this.list.length < 260; i++) { const a = Math.random() * TAU, s = (o.speed || 3.4) * (.5 + Math.random() * .8); this.list.push({ x, y: y + .3, z, vx: Math.cos(a) * s, vy: 4.5 + Math.random() * 3.6, vz: Math.sin(a) * s, v: each, t: 0, wait: o.wait ?? .55 + Math.random() * .3, life: o.life || 40, sp: Math.random() * TAU }); } }
  clear() { this.list.length = 0; this.m.count = 0; }
  update(dt) {
    const p = this.g.player.pos, L = this.list; let n = 0, got = 0;
    for (const s of L) {
      s.t += dt; s.life -= dt; if (s.life < 0) continue; const dx = p.x - s.x, dy = p.y + .7 - s.y, dz = p.z - s.z, d = Math.hypot(dx, dy, dz);
      if (s.t > s.wait && d < 7.5 && !this.g.player.away) { const k = 34 * dt / Math.max(d, .5) * (1 + s.t); s.vx = lerp(s.vx, dx * 9, k * .12); s.vy = lerp(s.vy, dy * 9, k * .12); s.vz = lerp(s.vz, dz * 9, k * .12); if (d < .75) { got += s.v; this.g.fx.sparkle(s.x, s.y, s.z, 2, '#d6f8ff', 1.4); continue; } }
      else { s.vy -= 17 * dt; const f = Math.max(this.g.ground.at(s.x, s.z), this.g.solids.floor(s.x, s.z, s.y + .3)) + .26, w = this.g.sea.surface(s.x, s.z); if (w > f && s.y < w) { s.vy += (30 * dt) * clamp((w - s.y) * 2, 0, 1); s.vy *= Math.exp(-3 * dt); s.vx *= Math.exp(-1.5 * dt); s.vz *= Math.exp(-1.5 * dt); } if (s.y < f) { s.y = f; s.vy = Math.abs(s.vy) > 1.4 ? -s.vy * .42 : 0; s.vx *= .6; s.vz *= .6; } }
      s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; _q.setFromAxisAngle(UP, s.t * 3 + s.sp); this.m.setMatrixAt(n, _M.compose(_a.set(s.x, s.y + Math.sin(s.t * 3 + s.sp) * .05, s.z), _q, _s.setScalar(s.v > 4 ? 1.35 : 1))); L[n++] = s;
    }
    L.length = n; this.m.count = n; this.m.instanceMatrix.needsUpdate = true; if (got) this.g.gain(got);
  }
}
