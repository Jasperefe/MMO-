// Shared look: the colours of day and dusk, one lighting model for everything, generated textures.
import * as THREE from 'three';
import { clamp, lerp, smooth, rng, TAU } from './core.js';
import { TIDE_GLSL, WAVES_GLSL } from './tide.js';
import { SIZE } from './world.js';

const C = h => new THREE.Color(h);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// Three moments: bright day (sea in), golden hour (sea leaving or returning), moonlit dusk (sea out)
const KEYS = [
  { zen: '#1f7fd1', mid: '#6cc0ee', hor: '#d8f1f2', gnd: '#5b9fb0', sun: '#fff0cf', sunI: 3.7, amb: '#a9d8ff', ambG: '#d8c08a', ambI: 1.75, deep: '#04527e', shal: '#2fd0c4', fog: .00165, cloudL: '#ffffff', cloudD: '#9fc4dd', exp: 1.0, sat: 1.06 },
  { zen: '#2f6ea6', mid: '#f0b48a', hor: '#ffd9a0', gnd: '#8a6f7a', sun: '#ffb067', sunI: 3.3, amb: '#b7bfe0', ambG: '#d59a70', ambI: 1.45, deep: '#0d4968', shal: '#3bb7a8', fog: .0021, cloudL: '#ffe0b0', cloudD: '#b98a96', exp: 1.02, sat: 1.08 },
  { zen: '#0c2c50', mid: '#3b6f92', hor: '#f3a88f', gnd: '#23404f', sun: '#cfe3ff', sunI: 2.15, amb: '#7fa9d2', ambG: '#94809a', ambI: 1.75, deep: '#06304c', shal: '#1f9c9c', fog: .00135, cloudL: '#ffc7ad', cloudD: '#3f6384', exp: 1.12, sat: 1.05 },
].map(k => Object.fromEntries(Object.entries(k).map(([n, v]) => [n, typeof v === 'string' ? C(v) : v])));

export const U = {
  uTime: { value: 0 }, uTide: { value: new THREE.Vector2(0, 0) }, uDusk: { value: 0 }, uPull: { value: 0 }, uUnder: { value: 0 },
  uSunDir: { value: V3(-.6, .7, -.25).normalize() }, uSunCol: { value: C('#fff') }, uMoonDir: { value: V3(.2, .5, -.8).normalize() },
  uMoonX: { value: V3(1, 0, 0) }, uMoonY: { value: V3(0, 1, 0) }, uMoonR: { value: .05 }, uLightDir: { value: V3(0, 1, 0) }, uLightCol: { value: C('#fff') },
  uZen: { value: C('#000') }, uMid: { value: C('#000') }, uHor: { value: C('#000') }, uGnd: { value: C('#000') },
  uDeep: { value: C('#000') }, uShal: { value: C('#000') }, uFog: { value: .002 }, uCloudL: { value: C('#000') }, uCloudD: { value: C('#000') },
  uHgt: { value: null }, uNrm: { value: null }, uMask: { value: null }, uNoi: { value: null }, uWatN: { value: null },
  uPlayer: { value: V3(0, 0, 0) }, uCamP: { value: V3(0, 0, 0) }, uFlash: { value: 0 }, uAurora: { value: 0 }, uWld: { value: 1 / SIZE }, uWake: { value: 0 }, uStg: { value: new THREE.Vector4(0, -1e4, 0, 0) },
  // caves: rings of sound that light up what they touch (place, seconds since the ring) and up to six lamps that can change (place, reach)
  uEcho: { value: [new THREE.Vector4(0, 0, 0, 99), new THREE.Vector4(0, 0, 0, 99)] }, uEchoK: { value: 0 }, uLampN: { value: 0 }, uLampP: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 1)) }, uLampC: { value: Array.from({ length: 6 }, () => V3(0, 0, 0)) },
};

export const COMMON = /* glsl */`
uniform float uTime,uWld,uWake,uDusk,uPull,uUnder,uMoonR,uFog,uFlash,uAurora;
uniform vec3 uSunDir,uSunCol,uMoonDir,uMoonX,uMoonY,uLightDir,uLightCol,uZen,uMid,uHor,uGnd,uDeep,uShal,uCloudL,uCloudD,uPlayer,uCamP;
uniform sampler2D uHgt,uNrm,uMask,uNoi,uWatN;
uniform vec4 uEcho[2],uLampP[6]; uniform vec3 uLampC[6]; uniform float uEchoK,uLampN;
${TIDE_GLSL}${WAVES_GLSL}
#define W2UV(p) ((p)*uWld+.5)
vec3 whiteLit(){ return uLightCol*.60+uMid*.28+uHor*.36; }
float groundAt(vec2 p){ return texture2D(uHgt,W2UV(p)).r; }
vec3 skyAt(vec3 d){
  float h=max(d.y,0.);
  float s=max(dot(d,uSunDir),0.), m=max(dot(d,uMoonDir),0.);
  float side=.5+.5*dot(normalize(d.xz+1e-4),normalize(uSunDir.xz));
  vec3 hor=mix(uHor,mix(uMid,uHor,.42+.58*side),uDusk);
  vec3 c=mix(hor,uMid,smoothstep(.0,.23,h));
  c=mix(c,uZen,smoothstep(.12,.82,h));
  c+=uSunCol*(pow(s,5.)*.07+pow(s,48.)*.22)*(1.-uDusk*.75);
  c+=vec3(1.,.93,.78)*(pow(m,7.)*.05+pow(m,42.)*.09)*uDusk;
  if(d.y<0.) c=mix(c,uGnd,smoothstep(0.,-.3,d.y));
  return c;
}
// The moon: x = how much of it covers this direction, yzw = its colour
vec4 moonAt(vec3 d){
  if(dot(d,uMoonDir)<.5) return vec4(0.);
  vec2 p=vec2(dot(d,uMoonX),dot(d,uMoonY))/uMoonR; float r=length(p);
  float a=smoothstep(1.012,.988,r); if(a<=0.) return vec4(0.);
  float z=sqrt(max(1.-r*r,0.)); vec2 q=p/(1.+z*.55);
  float sea=smoothstep(.47,.60,texture2D(uNoi,q*.23+vec2(.31,.62)).r);
  float pit=texture2D(uNoi,q*.52+.2).a, pit2=texture2D(uNoi,q*1.3+.55).a;
  vec3 c=mix(vec3(1.,.93,.77),vec3(.60,.70,.74),sea*.9);
  float rad=.05+.26*texture2D(uNoi,q*.31+.77).r; c*=1.-.15*smoothstep(rad,rad*.6,pit)+.09*smoothstep(.07,.0,abs(pit-rad*1.08));
  c*=1.-.09*smoothstep(.15,.03,pit2);
  c*=mix(.66,1.06,pow(z,.45)); 
  c=mix(c,vec3(1.,.985,.93)*1.25,smoothstep(.55,1.,dot(normalize(vec3(p,z)),normalize(vec3(-.55,.5,.35))))*.35);
  // something in there opens its eyes
  if(uWake>.001){ float cy=-.16+.10*p.x*p.x, w=uWake*.125*sqrt(max(1.-p.x*p.x*1.9,0.)), g=abs(p.y-cy); float in1=smoothstep(w+.012,w-.012,g)*step(.002,w); vec3 dk=vec3(.05,.07,.12); for(int i=0;i<2;i++){ vec2 e=p-vec2(i==0?-.27:.27,cy+.01*sin(uTime*2.)); float r2=length(e*vec2(1.,1.15)); dk=mix(dk,vec3(1.9,1.35,.55),smoothstep(.115,.095,r2)); dk=mix(dk,vec3(.10,.05,.10),smoothstep(.055,.040,length(e-vec2(.012*sin(uTime*1.3),.0)))); dk+=vec3(.9,.55,.2)*exp(-r2*9.)*.35; } c=mix(c*(1.-.45*smoothstep(w+.09,w,g)*step(.002,w)),dk,in1); }
  return vec4(a,c*mix(.85,.90,uDusk));
}
float caustic(vec2 p){
  float a=texture2D(uNoi,p*.085+uTime*vec2(.011,.007)).g, b=texture2D(uNoi,p*.071-uTime*vec2(.009,.012)+.37).g;
  return pow(min(a,b),2.2)*2.3;
}
vec3 fogged(vec3 c,vec3 wp){
  vec3 v=wp-uCamP; float dist=length(v); vec3 d=v/max(dist,1e-3);
  if(uUnder>.5){
    vec3 w=mix(uDeep*.75,uShal*.62+uDeep*.25,clamp(d.y*.8+.42,0.,1.));
    return mix(c*exp(-dist*vec3(.075,.02,.014)),w,1.-exp(-dist*.034));
  }
  float f=1.-exp(-pow(dist*uFog,1.28)); f*=mix(1.,.62,clamp(wp.y/80.,0.,1.));
  return mix(c,skyAt(normalize(vec3(d.x,max(d.y,0.)*.7+.035,d.z))),clamp(f,0.,1.));
}
// Lamps and echoes in the dark
vec3 caved(vec3 c,vec3 alb,vec3 w,vec3 n){
  if(uLampN>.5) for(int i=0;i<6;i++){ if(float(i)>=uLampN) break; vec3 d=uLampP[i].xyz-w; float q=dot(d,d), r=uLampP[i].w, a=max(1.-q/(r*r),0.); c+=alb*uLampC[i]*a*a*(dot(n,d)/sqrt(q+.01)*.5+.5)/(1.+q*.03); }
  if(uEchoK>.001) for(int i=0;i<2;i++){ float d=length(w-uEcho[i].xyz), ag=uEcho[i].w-d/24.; if(ag>0.&&ag<7.){ float fl=smoothstep(.45,.8,abs(n.y)), ln=mix(smoothstep(.80,.93,fract(w.y*1.15))*smoothstep(1.,.96,fract(w.y*1.15)),smoothstep(.86,.95,fract(d*.42))*smoothstep(1.,.97,fract(d*.42)),fl); c+=mix(vec3(.16,.95,1.),vec3(.55,.45,1.),smoothstep(0.,3.5,ag))*uEchoK*(exp(-ag*8.)*.8+exp(-ag*.62)*(.055+.40*ln+.35*pow(1.-abs(dot(n,normalize(uCamP-w))),3.)))*exp(-d*.012); } }
  return c;
}
// What water does to anything beneath its surface, seen from above
vec3 sunk(vec3 c,vec3 alb,vec3 wp,vec3 n){
  float dep=tideAt(wp.xz,0.)-wp.y; if(dep<=0.) return c;
  float up=clamp(n.y*.7+.4,0.,1.);
  c+=alb*uLightCol*caustic(wp.xz+n.xz*.6)*up*exp(-dep*.13)*smoothstep(0.,.5,dep)*.30;
  if(uUnder>.5) return c*mix(vec3(1.),vec3(.5,.86,.95),clamp(dep*.1,0.,1.));
  return mix(c*exp(-dep*vec3(.26,.055,.04)),uDeep*.62,1.-exp(-dep*.055));
}
`;

// Plants dissolve when they are up against the lens or stand between it and the player
const CUT = /* glsl */`{ vec3 a=vW-uCamP, b=uPlayer+vec3(0.,.85,0.)-uCamP; float L=max(length(b),.1), al=dot(a,b)/L, off=length(a-b*(al/L));
  float gone=max(smoothstep(L-.5,L-1.5,al)*step(0.,al)*smoothstep(1.55,.75,off),smoothstep(3.3,1.3,length(a)));
  if(gone>.001&&gone*1.02>fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))) discard; }`;

// Give one of three.js's materials our light, water and air. `o.vert` moves the world position `w`.
export function patch(mat, o = {}) {
  mat.fog = false;
  mat.customProgramCacheKey = () => 'mp' + (o.key || '') + (o.leaf ? 'L' : '') + (o.aux ? 'A' : '') + (o.rim || 0) + (o.nosea ? 'n' : '') + (o.cut ? 'c' : '');
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, o.uniforms || {});
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${COMMON}\nvarying vec3 vW; ${o.aux ? 'attribute vec2 aux; varying float vGlow;' : ''}\n${o.vhead || ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${o.vnormal || ''}`)
      .replace('#include <project_vertex>', `
        vec4 w=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          w=instanceMatrix*w;
        #endif
        w=modelMatrix*w;
        ${o.aux ? `vGlow=aux.x; if(aux.y>0.){ float ph=dot(w.xz,vec2(.11,.09)); vec2 g=vec2(sin(uTime*1.25+ph)+.5*sin(uTime*2.9+ph*3.1),cos(uTime*1.05+ph*1.2)*.6); w.xz+=g*aux.y*.13; w.y-=dot(g,g)*aux.y*.012; vec2 pf=w.xz-uPlayer.xz; float pd=length(pf), pk=smoothstep(1.15,.2,pd)*smoothstep(2.1,1.1,abs(w.y-uPlayer.y-.75))*min(aux.y*2.,1.); w.xz+=pf/max(pd,.05)*pk*.55; }` : ''}
        ${o.vert || ''}
        vW=w.xyz; vec4 mvPosition=viewMatrix*w; gl_Position=projectionMatrix*mvPosition;`)
      .replace('#include <worldpos_vertex>', 'vec4 worldPosition=w;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${COMMON}\nvarying vec3 vW; ${o.aux ? 'varying float vGlow;' : ''}\n${o.fhead || ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${o.cut ? CUT : ''}\n${o.color || ''}`)
      .replace('#include <normal_fragment_maps>', `${o.leaf ? 'normal=normalize(vNormal);' : ''}\n${o.normal || ''}`)
      .replace('#include <opaque_fragment>', `
        vec3 nW=inverseTransformDirection(normal,viewMatrix), alb=diffuseColor.rgb;
        ${o.leaf ? 'outgoingLight+=alb*uLightCol*pow(max(dot(normalize(vW-uCamP),uLightDir),0.),3.)*.35;' : ''}
        ${o.rim ? `{ vec3 vd=normalize(uCamP-vW); float rm=pow(1.-max(dot(nW,vd),0.),3.); outgoingLight+=skyAt(normalize(nW+vec3(0.,.3,0.)))*rm*${(+o.rim).toFixed(2)}; }` : ''}
        ${o.aux ? 'outgoingLight+=alb*vGlow*mix(.35,1.,uDusk);' : ''}
        ${o.late || ''}
        outgoingLight=caved(outgoingLight,alb,vW,nW);
        ${o.nosea ? '' : 'outgoingLight=sunk(outgoingLight,alb,vW,nW);'}
        outgoingLight=fogged(outgoingLight,vW);
        #include <opaque_fragment>`);
  };
  return mat;
}

// ---- generated textures ----
function tileNoise(size, cells, seed) {
  const r = rng(seed), gx = [], gy = [];
  for (let i = 0; i < cells * cells; i++) { const a = r() * TAU; gx.push(Math.cos(a)); gy.push(Math.sin(a)); }
  const out = new Float32Array(size * size), f = t => t * t * t * (t * (t * 6 - 15) + 10);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const x = i / size * cells, y = j / size * cells, X = x | 0, Y = y | 0, u = x - X, v = y - Y;
    const g = (a, b) => { const k = (Y + b) % cells * cells + (X + a) % cells; return gx[k] * (u - a) + gy[k] * (v - b); };
    out[j * size + i] = lerp(lerp(g(0, 0), g(1, 0), f(u)), lerp(g(0, 1), g(1, 1), f(u)), f(v));
  }
  return out;
}
function worley(size, cells, seed) {
  const r = rng(seed), px = [], py = []; for (let i = 0; i < cells * cells; i++) { px.push(r()); py.push(r()); }
  const f1 = new Float32Array(size * size), f2 = new Float32Array(size * size);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const x = i / size * cells, y = j / size * cells, X = x | 0, Y = y | 0; let a = 9, b = 9;
    for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) {
      const k = (Y + q + cells) % cells * cells + (X + p + cells) % cells, d = Math.hypot(X + p + px[k] - x, Y + q + py[k] - y);
      if (d < a) { b = a; a = d; } else if (d < b) b = d;
    }
    f1[j * size + i] = a; f2[j * size + i] = b;
  }
  return [f1, f2];
}
export function makeTextures(ground, aniso) {
  const S = 256, oct = [[4, .5], [8, .27], [16, .15], [32, .08]].map(([c, a], i) => [tileNoise(S, c, 11 + i), a]);
  const fine = tileNoise(S, 48, 91), fine2 = tileNoise(S, 24, 92), [w1, w2] = worley(S, 9, 5), [d1] = worley(S, 7, 8);
  const px = new Uint8Array(S * S * 4);
  for (let i = 0; i < S * S; i++) {
    let n = 0; for (const [o, a] of oct) n += o[i] * a;
    px[i * 4] = clamp(.5 + n * 1.05) * 255;
    px[i * 4 + 1] = clamp(1 - (w2[i] - w1[i]) * 2.1) * 255;
    px[i * 4 + 2] = clamp(.5 + fine[i] * .5 + fine2[i] * .35) * 255;
    px[i * 4 + 3] = clamp(d1[i]) * 255;
  }
  const tex = (data, w, fmt, type, wrap, mip = true) => {
    const t = new THREE.DataTexture(data, w, w, fmt, type);
    t.wrapS = t.wrapT = wrap; t.magFilter = THREE.LinearFilter; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
    t.generateMipmaps = mip; t.anisotropy = mip ? aniso : 1; t.needsUpdate = true; return t;
  };
  U.uNoi.value = tex(px, S, THREE.RGBAFormat, THREE.UnsignedByteType, THREE.RepeatWrapping);
  // small ripples for the sea: a sum of sine waves that tiles
  const r = rng(3), W = []; for (let i = 0; i < 46; i++) { const a = r() * TAU, k = 3 + Math.pow(r(), 1.6) * 26; W.push([Math.round(Math.cos(a) * k), Math.round(Math.sin(a) * k), r() * TAU, 1 / Math.pow(k, .82)]); }
  const wn = new Uint8Array(S * S * 4);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    let dx = 0, dy = 0, h = 0;
    for (const [a, b, p, m] of W) { const q = (a * i + b * j) / S * TAU + p, c = Math.cos(q) * m; dx += a * c; dy += b * c; h += Math.sin(q) * m; }
    const o = (j * S + i) * 4; wn[o] = clamp(.5 + dx * .021) * 255; wn[o + 1] = clamp(.5 + dy * .021) * 255; wn[o + 2] = clamp(.5 + h * .16) * 255; wn[o + 3] = 255;
  }
  U.uWatN.value = tex(wn, S, THREE.RGBAFormat, THREE.UnsignedByteType, THREE.RepeatWrapping);
  const n = Math.sqrt(ground.h.length), hf = new Uint16Array(n * n); for (let i = 0; i < n * n; i++) hf[i] = THREE.DataUtils.toHalfFloat(ground.h[i]);
  U.uHgt.value = tex(hf, n, THREE.RedFormat, THREE.HalfFloatType, THREE.ClampToEdgeWrapping, false);
  U.uNrm.value = tex(ground.nrm, n, THREE.RGBAFormat, THREE.UnsignedByteType, THREE.ClampToEdgeWrapping);
  U.uMask.value = tex(ground.mask, n, THREE.RGBAFormat, THREE.UnsignedByteType, THREE.ClampToEdgeWrapping);
}

// ---- time of day ----
const _fc = new THREE.Color(), COLS = ['zen', 'mid', 'hor', 'gnd', 'sun', 'amb', 'ambG', 'deep', 'shal', 'cloudL', 'cloudD'], NUMS = ['sunI', 'ambI', 'fog', 'exp', 'sat'], PAIRS = [['uZen', 'zen'], ['uMid', 'mid'], ['uHor', 'hor'], ['uGnd', 'gnd'], ['uDeep', 'deep'], ['uShal', 'shal'], ['uCloudL', 'cloudL'], ['uCloudD', 'cloudD']];
function blend(o, a, b, t) { for (const k of COLS) (o[k] ||= new THREE.Color()).copy(a[k]).lerp(b[k], t); for (const k of NUMS) o[k] = lerp(a[k], b[k], t); return o; }
// The look of a stage: say what is different from bright day (0), golden hour (1) or moonlight (2)
export function look(base, o = {}) { const K = KEYS[base], r = { dusk: base / 2, pull: 1, sunAt: [-1.8, .5], moonAt: [2.9, .35], moonR: .12, day: base < 2 ? 1 : 0, byMoon: base === 2, fill: C(base === 2 ? '#ff855c' : '#8cbfff'), fillI: .6, fillAt: [.7, .35, .75], ...K, ...o }; for (const k of [...COLS, 'fill']) r[k] = C(r[k]); return r; }
const LN = ['dusk', 'pull', 'moonR', 'day', 'fillI', ...NUMS];
export function mixLook(o, a, b, t) { blend(o, a, b, t); (o.fill ||= new THREE.Color()).copy(a.fill).lerp(b.fill, t); for (const k of LN) o[k] = lerp(a[k], b[k], t); for (const k of ['sunAt', 'moonAt', 'fillAt']) o[k] = a[k].map((v, i) => lerp(v, b[k][i], t)); o.byMoon = t < .5 ? a.byMoon : b.byMoon; o.lightAt = a.lightAt && b.lightAt ? a.lightAt.map((v, i) => lerp(v, b.lightAt[i], t)) : (t < .5 ? a : b).lightAt; return o; }
export class Air {
  constructor(scene) {
    this.sun = new THREE.DirectionalLight('#fff', 3); this.hemi = new THREE.HemisphereLight('#fff', '#fff', 1); this.fill = new THREE.DirectionalLight('#ffb48c', 0);
    this.sun.castShadow = true; const s = this.sun.shadow; s.mapSize.set(2048, 2048); s.bias = -.0002; s.normalBias = .05;
    this.span(46); scene.add(this.sun, this.sun.target, this.hemi, this.fill); this.expo = 1; this.sat = 1;
  }
  span(r) { const c = this.sun.shadow.camera; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 260; c.updateProjectionMatrix(); this.r = r; }
  // What the sky, the sea and the light look like at this moment of the tide
  now(tide) {
    const d = tide.dusk, a = d < .5 ? KEYS[0] : KEYS[1], b = d < .5 ? KEYS[1] : KEYS[2], t = d < .5 ? d * 2 : d * 2 - 1, o = blend(this._n ||= {}, a, b, t);
    // the sun slides down in the west while the moon swells in the north
    o.dusk = d; o.pull = tide.pull; o.sunAt = [lerp(-1.95, -1.72, d), lerp(.86, -.22, smooth(0, .8, d))];
    o.moonAt = [lerp(2.7, 2.93, tide.pull), lerp(.66, .345, tide.pull)]; o.moonR = lerp(.045, .215, tide.pull); // measured from south, so this is just east of north
    // one shadow-casting light, handed from sun to moon while both are faint
    o.day = smooth(.56, .30, d); o.sunI *= Math.max(o.day, smooth(.56, .86, d), .04); o.byMoon = d >= .56; o.fill = _fc.setRGB(lerp(.55, 1, d), lerp(.75, .52, d), lerp(1, .36, d)); o.fillI = lerp(.45, 1.15, d); o.fillAt = [lerp(.7, -.55, d), lerp(.35, .28, d), .75]; return o;
  }
  update(tide, focus) {
    const o = this.look || this.now(tide); U.uTide.value.set(tide.phase, tide.t);
    for (const [u, k] of PAIRS) U[u].value.copy(o[k]); U.uFog.value = o.fog; this.expo = o.exp; this.sat = o.sat; U.uDusk.value = o.dusk; U.uPull.value = o.pull ?? 1;
    { const [az, el] = o.sunAt; U.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)); } const [ma, me] = o.moonAt, M = U.uMoonDir.value.set(Math.sin(ma) * Math.cos(me), Math.sin(me), Math.cos(ma) * Math.cos(me));
    U.uMoonX.value.set(0, 1, 0).cross(M).normalize(); U.uMoonY.value.crossVectors(M, U.uMoonX.value); U.uMoonR.value = o.moonR;
    const day = o.day ?? 1, L = U.uLightDir.value; if (o.lightAt) L.set(...o.lightAt); else if (!o.byMoon) L.copy(U.uSunDir.value).setY(Math.max(U.uSunDir.value.y, .22)); else L.copy(M).setY(M.y + .42);
    L.normalize(); this.sun.color.copy(o.sun); this.sun.intensity = o.sunI;
    U.uSunCol.value.copy(o.sun).multiplyScalar(day); U.uLightCol.value.copy(o.sun).multiplyScalar(this.sun.intensity / Math.PI);
    this.hemi.color.copy(o.amb); this.hemi.groundColor.copy(o.ambG); this.hemi.intensity = o.ambI;
    // a soft second light: the last of the sunset on the side the moon does not reach
    this.fill.color.copy(o.fill); this.fill.intensity = o.fillI; this.fill.position.set(...o.fillAt);
    // keep the shadow box on the player, moved in whole texels so edges do not crawl
    const px = this.r * 2 / this.sun.shadow.mapSize.x, s = this.sun, q = this._q ||= new THREE.Quaternion(), v = this._v ||= new THREE.Vector3(), m = this._m ||= new THREE.Matrix4();
    m.lookAt(L, v.set(0, 0, 0), s.up); q.setFromRotationMatrix(m); v.copy(focus).applyQuaternion(q.clone().invert());
    v.x = Math.round(v.x / px) * px; v.y = Math.round(v.y / px) * px; v.applyQuaternion(q);
    s.target.position.copy(v); s.position.copy(v).addScaledVector(L, 130);
  }
}
