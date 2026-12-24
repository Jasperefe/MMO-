// The people of the Ring: bodies, faces, clothes and moves.
// Body shapes, face shapes, skin weights and motion come from public-domain (CC0) libraries, MakeHuman and Mesh2Motion,
// reshaped, dressed and packed into cast.json. Everything here turns that into finished high-detail people.
import * as THREE from 'three';
import { patch } from './gfx.js';
const hyp = (x, y, z = 0, w = 0) => Math.sqrt(x * x + y * y + z * z + w * w);

const TY = { i1: Int8Array, u1: Uint8Array, i2: Int16Array, u2: Uint16Array };
export let C = null; // the unpacked file
export async function loadCast(url = './cast.json') {
  let H, n = 3; const got = {}; while (!H) try { const r = await fetch(url); if (!r.ok) throw new Error('cast.json ' + r.status); H = await r.json(); } catch (e) { if (!--n) throw e; await new Promise(r => setTimeout(r, 1500)); }
  const bytes = t => { if (Uint8Array.fromBase64) return Uint8Array.fromBase64(t); const s = atob(t), u = new Uint8Array(s.length); for (let i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); return u; };
  C = { ...H, get: k => { if (!got[k]) { const [t, d] = H.arrays[k]; got[k] = new TY[t](bytes(d).buffer); H.arrays[k] = null; } return got[k]; } }; C.id = Object.fromEntries(H.bones.map(([k], i) => [k, i])); C.par = Int16Array.from(H.bones, q => q[1]); return C;
}

// ---- smoothing: Catmull-Clark, worked out once per piece and then applied to any body ----
function topo(q, nv) {
  const nf = q.length / 4, at = new Map(), ev = [], ef = [], fe = new Uint32Array(nf * 4);
  for (let f = 0; f < nf; f++) for (let k = 0; k < 4; k++) { const a = q[f * 4 + k], b = q[f * 4 + (k + 1) % 4], key = Math.min(a, b) * nv + Math.max(a, b); let e = at.get(key); if (e === undefined) { e = ev.length / 2; at.set(key, e); ev.push(Math.min(a, b), Math.max(a, b)); ef.push(f, -1); } else ef[e * 2 + 1] = ef[e * 2 + 1] < 0 ? f : -2; fe[f * 4 + k] = e; }
  const ne = ev.length / 2, n1 = nv + nf + ne, q1 = new Uint32Array(nf * 16); let o = 0; for (let f = 0; f < nf; f++) for (let k = 0; k < 4; k++) { q1[o++] = q[f * 4 + k]; q1[o++] = nv + nf + fe[f * 4 + k]; q1[o++] = nv + f; q1[o++] = nv + nf + fe[f * 4 + (k + 3) % 4]; }
  return { nv, nf, ne, n1, q, ev, ef, q1 };
}
export function refine(t, P, K) {
  const { nv, nf, ne, q, ev, ef } = t, O = new Float32Array(t.n1 * K), A = new Float32Array(nv * K), B = new Float32Array(nv * K), Fq = new Float32Array(nv * K), n = new Uint16Array(nv), m = new Uint16Array(nv), g = new Uint16Array(nv);
  for (let f = 0; f < nf; f++) { const o = (nv + f) * K; for (let k = 0; k < 4; k++) { const v = q[f * 4 + k] * K; for (let c = 0; c < K; c++) O[o + c] += P[v + c] * .25; } for (let k = 0; k < 4; k++) { const v = q[f * 4 + k]; g[v]++; for (let c = 0; c < K; c++) Fq[v * K + c] += O[o + c]; } }
  for (let e = 0; e < ne; e++) { const a = ev[e * 2], b = ev[e * 2 + 1], f1 = ef[e * 2], f2 = ef[e * 2 + 1], inn = f2 >= 0, o = (nv + nf + e) * K; n[a]++; n[b]++; if (!inn) { m[a]++; m[b]++; } for (let c = 0; c < K; c++) { const h = (P[a * K + c] + P[b * K + c]) * .5; A[a * K + c] += h; A[b * K + c] += h; if (!inn) { B[a * K + c] += h; B[b * K + c] += h; } O[o + c] = inn ? h * .5 + (O[(nv + f1) * K + c] + O[(nv + f2) * K + c]) * .25 : h; } }
  for (let v = 0; v < nv; v++) for (let c = 0; c < K; c++) { const i = v * K + c, N = n[v]; O[i] = !N ? P[i] : m[v] ? P[i] * .5 + B[i] / m[v] * .5 : (Fq[i] / g[v] + 2 * A[i] / N + (N - 3) * P[i]) / N; }
  return O;
}
export function normals(P, q, n = P.length / 3) {
  const N = new Float32Array(n * 3); for (let i = 0; i < q.length; i += 4) { const a = q[i] * 3, b = q[i + 1] * 3, c = q[i + 2] * 3, d = q[i + 3] * 3, x = P[c] - P[a], y = P[c + 1] - P[a + 1], z = P[c + 2] - P[a + 2], u = P[d] - P[b], v = P[d + 1] - P[b + 1], w = P[d + 2] - P[b + 2], X = y * w - z * v, Y = z * u - x * w, Z = x * v - y * u; for (const k of [a, b, c, d]) { N[k] += X; N[k + 1] += Y; N[k + 2] += Z; } }
  for (let i = 0; i < N.length; i += 3) { const l = 1 / (hyp(N[i], N[i + 1], N[i + 2]) || 1); N[i] *= l; N[i + 1] *= l; N[i + 2] *= l; } return N;
}
const quadsToTris = q => { const t = new Uint32Array(q.length / 4 * 6); for (let i = 0, o = 0; i < q.length; i += 4) { t[o++] = q[i]; t[o++] = q[i + 1]; t[o++] = q[i + 2]; t[o++] = q[i]; t[o++] = q[i + 2]; t[o++] = q[i + 3]; } return t; };
const PCS = {};
export function piece(k) { // everything about a piece of mesh that does not depend on who wears it
  if (PCS[k]) return PCS[k]; const p = C.parts[k], q0 = Uint32Array.from(C.get(k + '.q')), T = [topo(q0, p.n)], Q = [q0]; for (let l = 0; l < p.level; l++) { Q.push(T[l].q1); if (l + 1 < p.level) T.push(topo(T[l].q1, T[l].n1)); }
  const wi = C.get(k + '.wi'), ww = C.get(k + '.ww'), used = [...new Set(wi)].sort((a, b) => a - b), col = Object.fromEntries(used.map((b, i) => [b, i])), nb = used.length; let W = new Float32Array(p.n * nb); for (let i = 0; i < wi.length; i++) W[(i >> 2) * nb + col[wi[i]]] += ww[i] / 255; for (const t of T) W = refine(t, W, nb);
  const n = T.at(-1).n1, si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4); for (let v = 0; v < n; v++) { const b = []; for (let j = 0; j < nb; j++) { const w = W[v * nb + j]; if (w > .004) b.push([w, used[j]]); } b.sort((x, y) => y[0] - x[0]); b.length = Math.min(b.length, 4); const s = b.reduce((x, y) => x + y[0], 0) || 1; let r = 255; b.forEach(([w, j], i) => { si[v * 4 + i] = j; r -= sw[v * 4 + i] = Math.round(w / s * 255); }); sw[v * 4] += r; }
  let first = null; const d = p.disp ? C.get(k + '.d') : null; if (d) { first = new Uint32Array(n).fill(4e9); const f = Q.at(-1); for (let i = 0; i < f.length; i += 4) for (let j = 0; j < 4; j++) { const a = f[i + j], b = f[i + (j + 1) % 4]; if (b < first[a]) first[a] = b; if (a < first[b]) first[b] = a; } }
  return PCS[k] = { k, n0: p.n, n, T, Q, tri: Q.map(quadsToTris), si, sw, ao: C.get(k + '.ao'), first, d, ds: p.disp };
}
const PART = ['head', 'hands', 'sole', 'jacket', 'trousers', 'boots']; let keep = [];
export function person(key) { // the finished shape of one person, piece by piece
  const hit = keep.find(p => p.key === key); if (hit) return hit; const raw = C.get(key), o = { key, ...C.people[key] }; let at = 0;
  for (const k of PART) { const p = piece(k); let P = new Float32Array(p.n0 * 3); for (let i = 0; i < P.length; i++) P[i] = raw[at++] / 16000; for (const t of p.T) P = refine(t, P, 3); let N = normals(P, p.Q.at(-1));
    if (p.d) { const { first: F, d, ds } = p, R = new Float32Array(P); for (let v = 0; v < p.n; v++) { const i = v * 3, f = F[v] * 3, nx = N[i], ny = N[i + 1], nz = N[i + 2]; let x = P[f] - P[i], y = P[f + 1] - P[i + 1], z = P[f + 2] - P[i + 2]; const h = x * nx + y * ny + z * nz; x -= nx * h; y -= ny * h; z -= nz * h; const l = 1 / (hyp(x, y, z) || 1); x *= l; y *= l; z *= l; const a = d[i] * ds, b = d[i + 1] * ds, c = d[i + 2] * ds; R[i] += nx * a + x * b + (ny * z - nz * y) * c; R[i + 1] += ny * a + y * b + (nz * x - nx * z) * c; R[i + 2] += nz * a + z * b + (nx * y - ny * x) * c; } P = R; N = normals(P, p.Q.at(-1)); }
    o[k] = { P, N }; }
  o.J = Float32Array.from(o.joints); o.sk = C.get(key + '.sk'); o.br = C.get(key + '.br'); keep = [o, ...keep].slice(0, 3); return o;
}
let MO = null;
export function morphs() { // small moves of the face, smoothed like the face itself
  if (MO) return MO; const p = piece('head'); return MO = C.morphs.map(m => { const D = new Float32Array(p.n0 * 3), i = C.get(`m.${m}.i`), d = C.get(`m.${m}.d`); for (let k = 0; k < i.length; k++) for (let c = 0; c < 3; c++) D[i[k] * 3 + c] = d[k * 3 + c] * .06 / 32767; const R = refine(p.T[0], D, 3), ix = []; for (let v = 0; v < p.n; v++) if (Math.abs(R[v * 3]) + Math.abs(R[v * 3 + 1]) + Math.abs(R[v * 3 + 2]) > 6e-5) ix.push(v); const o = new Float32Array(ix.length * 3); ix.forEach((v, k) => { for (let c = 0; c < 3; c++) o[k * 3 + c] = R[v * 3 + c]; }); return { name: m, ix: Uint16Array.from(ix), d: o }; });
}

// ---- how much of somebody to draw: everything up close, less and less further away ----
const CELL = [0, .0055, .015, .038]; // triangles smaller than this are merged, in metres
class Levels {
  constructor(base, I, n) { this.base = base; this.I = I; this.n = n; this.g = []; }
  at(l) {
    if (this.g[l]) return this.g[l]; const g = new THREE.BufferGeometry(), L = this.I[Math.min(l, 2)]; for (const k in this.base) g.setAttribute(k, this.base[k]); let ix; if (!l) { let c = 0; for (const [t] of L) c += t.length; ix = new Uint32Array(c); let q = 0; for (const [t, o] of L) for (let i = 0; i < t.length; i++) ix[q++] = t[i] + o; } else ix = merge(L, this.base.position.array, this.n, CELL[l], l);
    const a = new THREE.BufferAttribute(ix, 1); a.onUpload(function () { this.array = null; }); g.setIndex(a); g.setDrawRange(0, ix.length); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9); return this.g[l] = g;
  }
  dispose() { for (const g of this.g) g?.dispose(); }
}
function merge(L, P, n, cell, l) {
  const rep = new Int32Array(n).fill(-1), out = [], f = 1 / cell; let hair = 0; for (const [t, o, h] of L) {
    if (h === 2 && l < 2 || h === 1) { if (h === 2 || l < 3 || !(hair++ % 3)) for (let i = 0; i < t.length; i++) out.push(t[i] + o); continue; }
    const M = new Map(); for (let i = 0; i < t.length; i += 3) { let a = 0, b = 0, c = 0; for (let k = 0; k < 3; k++) { const v = t[i + k] + o; let r = rep[v]; if (r < 0) { const e = v * 3, key = Math.round(P[e] * f) * 4194304 + Math.round(P[e + 1] * f) * 2048 + Math.round(P[e + 2] * f); r = M.get(key); if (r === undefined) M.set(key, r = v); rep[v] = r; } if (k === 0) a = r; else if (k === 1) b = r; else c = r; } if (a !== b && b !== c && a !== c) out.push(a, b, c); }
  } return Uint32Array.from(out);
}

// ---- one mesh per person ----
export const ID = { skin: 0, cloth: 1, knit: 2, leather: 3, metal: 4, hair: 5, eye: 6, rubber: 7, wood: 8, glow: 9, lash: 10, teeth: 11, cape: 12, shell: 13, rope: 14 };
const _c = new THREE.Color(); export const enc = c => { _c.set(c); return [Math.sqrt(_c.r) * 255, Math.sqrt(_c.g) * 255, Math.sqrt(_c.b) * 255]; };
class Buf { constructor(T, k) { this.T = T; this.k = k; this.a = new T(k * 40000); this.n = 0; } add(m) { const need = (this.n + m) * this.k; if (need > this.a.length) { const b = new this.T(Math.max(this.a.length * 1.6 | 0, need)); b.set(this.a); this.a = b; } const o = this.n; this.n += m; return o; } cut() { return this.a.slice(0, this.n * this.k); } }
export class Skin { // gathers vertices, and which triangles to draw near, further and far
  constructor() { this.P = new Buf(Float32Array, 3); this.N = new Buf(Int16Array, 4); this.A = new Buf(Uint8Array, 4); this.B = new Buf(Uint8Array, 4); this.M = new Buf(Uint8Array, 4); this.G = new Buf(Int16Array, 4); this.SI = new Buf(Uint8Array, 4); this.SW = new Buf(Uint8Array, 4); this.I = [[], [], []]; }
  room(n) { let o; for (const k of ['P', 'N', 'A', 'B', 'M', 'G', 'SI', 'SW']) o = this[k].add(n); return o; }
  part(p, S, paint) { // a piece worn by a person; paint(v, set) colours each vertex
    const n = p.n, o = this.room(n); this.P.a.set(S.P, o * 3); for (let v = 0; v < n; v++) { const i = (o + v) * 4; this.N.a[i] = S.N[v * 3] * 32767; this.N.a[i + 1] = S.N[v * 3 + 1] * 32767; this.N.a[i + 2] = S.N[v * 3 + 2] * 32767; this.A.a[i + 3] = p.ao[v]; } this.SI.a.set(p.si, o * 4); this.SW.a.set(p.sw, o * 4); paint?.(o, n); const L = p.tri.length, tag = p.k === 'head' ? 2 : 0; this.I[0].push([p.tri[L - 1], o]); this.I[1].push([p.tri[Math.max(0, L - 2)], o, tag]); this.I[2].push([p.tri[0], o, tag]); return o;
  }
  // a small rigid thing made with the modelling kit, fixed to one bone
  kit(g, bone, id, rough = .6, far = 2, ao = 255) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, K = g.attributes.color.array, X = g.attributes.aux.array, n = P.length / 3, o = this.room(n); this.P.a.set(P, o * 3); for (let v = 0; v < n; v++) { const i = (o + v) * 4, j = v * 3; for (let c = 0; c < 3; c++) { this.N.a[i + c] = N[j + c] * 32767; this.A.a[i + c] = this.B.a[i + c] = Math.min(255, Math.sqrt(Math.max(0, K[j + c])) * 255); } this.A.a[i + 3] = ao; const gl = X[v * 2]; this.M.a[i] = this.M.a[i + 1] = gl > 0 ? ID.glow : id; this.M.a[i + 2] = rough * 255; this.M.a[i + 3] = Math.min(255, gl * 64); this.SI.a[i] = bone; this.SW.a[i] = 255; } const ix = g.index.array; for (let l = 0; l <= far; l++) this.I[l].push([ix, o]); return o;
  }
  build() {
    const n = this.P.n, at = (b, k, norm) => new THREE.BufferAttribute(b.cut(), k, norm), base = { position: at(this.P, 3), normal: at(this.N, 4, true), tA: at(this.A, 4, true), tB: at(this.B, 4, true), mt: at(this.M, 4, true), tg: at(this.G, 4, true), skinIndex: at(this.SI, 4), skinWeight: at(this.SW, 4, true) }; base.position.setUsage(THREE.DynamicDrawUsage);
const free = function () { this.array = null; }; for (const k in base) if (k !== 'position') base[k].onUpload(free); return new Levels(base, this.I, n);
  }
}

// ---- one material for skin, fabric, leather, metal, hair and eyes ----
const VH = /* glsl */`attribute vec4 tA,tB,mt,tg; varying vec4 vA,vB,vM,vG; varying vec3 vR;`;
const VV = /* glsl */`vA=tA; vB=tB; vM=mt; vG=tg; vR=position;
  #ifdef USE_SKINNING
    if(mt.x*255.>4.5&&mt.x*255.<5.5) vG.xyz=(skinMatrix*vec4(tg.xyz,0.)).xyz;
  #endif`;
const FH = /* glsl */`varying vec4 vA,vB,vM,vG; varying vec3 vR; uniform vec4 uGaze,uWear; uniform vec3 uIris;
float hs(float p){ return fract(sin(p*127.1)*43758.5453); }
vec3 dent(vec3 n,vec3 p,float h){ vec3 sx=dFdx(p),sy=dFdy(p),a=cross(sy,n),b=cross(n,sx); float d=dot(sx,a); vec3 g=sign(d)*(dFdx(h)*a+dFdy(h)*b); return normalize(abs(d)*n-g); }
vec4 tri(vec3 p,vec3 w){ return texture2D(uNoi,p.yz)*w.x+texture2D(uNoi,p.zx)*w.y+texture2D(uNoi,p.xy)*w.z; }
vec3 eyeball(vec3 d){
  vec3 g=vec3(sin(uGaze.x)*cos(uGaze.y),sin(uGaze.y),cos(uGaze.x)*cos(uGaze.y)),rx=normalize(cross(vec3(0.,1.,0.),g)),ry=cross(g,rx); float a=acos(clamp(dot(d,g),-1.,1.)),ir=uGaze.w,r=a/ir; vec2 p=vec2(dot(d,rx),dot(d,ry))/sin(ir); float an=atan(p.y,p.x);
  vec3 s=mix(vec3(.90,.885,.87),vec3(.74,.50,.46),smoothstep(.62,1.25,a)*.75);
  float f=texture2D(uNoi,vec2(an*1.273,r*.11+uGaze.z)).b,f2=texture2D(uNoi,vec2(an*.6366,.31+uGaze.z)).r;
  vec3 c=uIris*mix(.62,1.55,smoothstep(.2,.95,r+(f-.5)*.55)); c=mix(c,uIris*vec3(1.9,1.45,.85)+.03,smoothstep(.66,.42,r+(f2-.5)*.25)*.55);
  c*=1.+1.1*smoothstep(.1,-.8,p.y)*smoothstep(1.,.5,r); c*=mix(1.,.20,smoothstep(.76,1.,r)); c*=1.-.975*smoothstep(uWear.w+.035,uWear.w-.035,r);
  return mix(c,s,smoothstep(.955,1.045,r))*mix(1.,.42,smoothstep(.30,.78,d.y));
}`;
// what each stuff looks like: colour, bumps, shine
const COL = /* glsl */`
  float side=vG.x*.25, idA=floor(vM.x*255.+.5), idB=floor(vM.y*255.+.5); bool stuff=idA>.5&&idA<4.5||idA>11.5&&idA<12.5;
  float pick=stuff?smoothstep(-.0006,.0006,side):0.; float id=pick>.5?idB:idA; vec3 base=mix(vA.rgb*vA.rgb,vB.rgb*vB.rgb,stuff?pick:0.);
  float hgt=0., rgh=vM.z, met=0., oc=vA.a, sss=0., shn=0., glw=vM.w*3.98; vec3 rN=normalize(cross(dFdx(vR),dFdy(vR))+1e-9), tw=abs(rN); tw=pow(tw,vec3(4.)); tw/=tw.x+tw.y+tw.z; float px=length(fwidth(vR));
  if(id<.5){ vec4 n=tri(vR*9.,tw); base*=.94+.12*n.r; base=mix(base,base*vec3(1.05,.93,.90),smoothstep(.5,.75,tri(vR*3.1,tw).r)*.35); hgt=tri(vR*61.,tw).b*.00016*smoothstep(.0016,.0004,px); sss=1.; }
  else if(id<1.5||id>11.5&&id<12.5){ // sea cloth: a close twill, waxed
    vec3 q=vR*820.; vec2 uv=tw.z>.5?q.xy:tw.x>.5?q.zy:q.xz; float fd=smoothstep(1.4,.35,px*820.); float w=sin(uv.x+uv.y)*.5+.5, w2=sin(uv.x-uv.y*.5)*.5+.5; base*=1.-.13*fd*(1.-w)*(.6+.4*w2); hgt=w*.00016*fd; vec4 n=tri(vR*2.3,tw); base*=.90+.20*n.r; base=mix(base,base*1.18+.012,smoothstep(.62,.80,tri(vR*7.,tw).r)*.35); rgh=mix(.86,.66,n.g*.5)*(vM.z*1.6); shn=.5; }
  else if(id<2.5){ // wool: rows of small V stitches
    vec2 uv=vec2(vG.z*32.767/.0068,vG.y*32.767/.0060); float fd=smoothstep(.9,.25,length(fwidth(uv))); vec2 c=fract(uv)-.5; float v=abs(c.x)*1.15-c.y; float st=smoothstep(.5,.0,abs(fract(v+.5)-.5))*smoothstep(.5,.36,abs(c.x)); base*=mix(.86,.62+.5*st,fd); hgt=st*.0013*fd; rgh=.95; shn=.9; }
  else if(id<3.5){ vec4 n=tri(vR*13.,tw); float g=tri(vR*38.,tw).g; base*=.80+.34*n.r; base=mix(base,base*1.5+.02,smoothstep(.55,.85,n.r)*.30); hgt=(g*.5+n.b*.3)*.0005*smoothstep(.0035,.0006,px); rgh=mix(.34,.62,n.r)*(vM.z*1.7); }
  else if(id<4.5){ vec4 n=tri(vR*21.,tw); base*=.85+.3*n.r; met=1.; rgh=mix(.20,.46,n.b); hgt=n.b*.00012; }
  else if(id<5.5){ float a=vM.z, t=vG.w, k=vB.r*91.; float s=texture2D(uNoi,vec2(a*.62+k,t*.09+k*.3)).b*.6+texture2D(uNoi,vec2(a*1.9+k,t*.16)).b*.4; base*=mix(.58,1.30,smoothstep(.25,.75,s))*mix(.55,1.,smoothstep(.0,.22,t))*(.86+.28*vB.g); base=mix(base,base*1.35+vec3(.02,.012,.006),smoothstep(.55,1.,t)*.45); hgt=s*.0011*smoothstep(.006,.001,px); rgh=.55; }
  else if(id<6.5){ base=eyeball(normalize(vG.xyz)); rgh=.08; oc=1.; }
  else if(id<7.5){ base*=.9+.2*tri(vR*11.,tw).r; rgh=.78; }
  else if(id<8.5){ float g=texture2D(uNoi,vec2(vR.x*3.+vR.z*3.,vR.y*.7)).b; base*=.75+.5*g; hgt=g*.0004; rgh=.62; }
  else if(id<9.5){ rgh=.5; }
  else if(id<10.5){ float u=vG.x*32.,k=floor(u),x=abs(fract(u)-.5)*2.,l=.46+.30*hs(k+3.); if(vG.y>l||x>mix(.95,.16,vG.y/l)) discard; rgh=.5; oc=1.; }
  else if(id<11.5){ rgh=.18; }
  else if(id<13.5){ rgh=.32; }
  else { vec2 uv=vec2(vR.x+vR.y*1.3+vR.z,vR.y); float g=sin((uv.x+uv.y)*900.)*.5+.5; base*=.72+.4*g; hgt=g*.0006; rgh=.9; }
  if(stuff){ // seams: a groove where two panels meet and a row of stitches on each side of it
    float a=abs(side); float fd=smoothstep(.0030,.0008,px); hgt-=.0011*smoothstep(.0022,.0,a)*fd; base*=1.-.34*smoothstep(.0020,.0004,a)*fd; float dsh=smoothstep(.30,.42,abs(fract(vG.y*32.767*105.)-.5)), st=smoothstep(.0011,.0005,abs(a-.0046))*dsh*fd*vB.a; base=mix(base,mix(base*1.9+.06,vec3(.80,.70,.50),.35),st); hgt+=st*.0009; }
  float wet=uWear.x*smoothstep(uWear.y+.12,uWear.y-.05,vR.y+(texture2D(uNoi,vR.xz*1.7+vR.y).r-.5)*.3); if(id<.5||id>5.5) wet*=.35; base*=1.-.42*wet; rgh=mix(rgh,rgh*.42,wet);
  diffuseColor.rgb=base;`;
const NRM = /* glsl */`if(hgt!=0.) normal=dent(normal,-vViewPosition,hgt); roughnessFactor=clamp(rgh,.06,1.); metalnessFactor=met*.92;`;
const LATE = /* glsl */`{
  vec3 V=normalize(uCamP-vW), L=uLightDir; float nv=max(dot(nW,V),0.), nl=dot(nW,L); vec3 amb=uMid*.55+uHor*.45;
  if(sss>.5){ float w=smoothstep(-.42,.22,nl)-smoothstep(.0,.55,nl); outgoingLight+=alb*vec3(1.,.30,.16)*uLightCol*w*.20*oc; float bk=pow(max(dot(-V,L),0.),3.)*pow(1.-nv,1.5); outgoingLight+=vec3(1.,.34,.18)*alb*uLightCol*bk*.7; float fr=pow(1.-nv,4.); outgoingLight+=skyAt(reflect(-V,nW))*(.02+.20*fr)*oc; }
  else if(id>4.5&&id<5.5){ vec3 T=normalize(vG.xyz), H=normalize(L+V); float sh=(vM.z-.5)*.10+(hgt*220.-.12); float a=dot(normalize(T+nW*(sh-.06)),H), b=dot(normalize(T+nW*(sh+.13)),H); float s1=pow(sqrt(max(1.-a*a,0.)),180.), s2=pow(sqrt(max(1.-b*b,0.)),34.); float lit=smoothstep(-.25,.35,nl); outgoingLight+=uLightCol*lit*(vec3(1.)*s1*.16+(alb*2.2+.03)*s2*.34)*oc; vec3 H2=normalize(normalize(vec3(.2,1.,.1))+V); float c=dot(T,H2); outgoingLight+=amb*(alb*1.6+.02)*pow(sqrt(max(1.-c*c,0.)),22.)*.42*oc; float bk=pow(max(dot(-V,L),0.),4.)*pow(1.-nv,2.); outgoingLight+=(alb*3.+.04)*uLightCol*bk*.9; }
  else if(id>5.5&&id<6.5){ vec3 R=reflect(-V,nW); outgoingLight=alb*(uLightCol*(.35+.40*max(nl,0.))+amb*.9)+skyAt(R)*(.03+.25*pow(1.-nv,4.)); vec3 rv=(viewMatrix*vec4(R,0.)).xyz; float c1=smoothstep(.055,.035,length(rv.xy-vec2(-.30,.42))-.10), c2=smoothstep(.05,.02,length(rv.xy-vec2(.36,-.34))-.035); outgoingLight+=(whiteLit()*.6+.45)*(c1*1.35+c2*.45); }
  else { float f0=met>.5?1.:.04, fr=f0+(1.-f0)*pow(1.-nv,5.); vec3 tn=met>.5?alb:vec3(1.); outgoingLight+=skyAt(reflect(-V,nW))*tn*fr*(1.-rgh*.85)*oc*(met>.5?1.15:1.); outgoingLight+=(alb+.04)*amb*shn*pow(1.-nv,3.)*.55*oc; }
  outgoingLight+=alb*glw*mix(.55,1.1,uDusk)+uWear.z*vec3(1.,.55,.45)*(.15+.6*pow(1.-nv,2.)); }`;
export function folkMaterial(o = {}) {
  const u = { uGaze: { value: new THREE.Vector4(0, 0, Math.random(), .58) }, uWear: { value: new THREE.Vector4(0, 9, 0, .40) }, uIris: { value: new THREE.Color('#5a3a20') } };
  const m = patch(new THREE.MeshStandardMaterial({ side: o.two ? THREE.DoubleSide : THREE.FrontSide }), { key: 'folk2' + (o.key || ''), uniforms: u, vhead: VH, vert: VV + (o.vert || ''), fhead: FH + (o.fhead || ''), color: COL + (o.color || ''), normal: NRM, late: LATE }), b = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => { b(sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse*=oc*mix(.75,1.,oc); reflectedLight.directDiffuse*=mix(.55,1.,smoothstep(.0,.7,oc)); reflectedLight.directSpecular*=oc;'); }; m.u = u; return m;
}
