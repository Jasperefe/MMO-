// The ground you see: 144 tiles that lose detail with distance, painted entirely in the shader.
import * as THREE from 'three';
import { N as N0, STEP as STEP0, HALF as HALF0 } from './world.js';
import { patch } from './gfx.js';

const C = h => new THREE.Color(h), Cs = a => ({ value: a.map(C) });
//            lantern    drumtop    ember      windmere   glasswood
const PAL = {
  uGrA: Cs(['#93b34c', '#6a9c40', '#c98645', '#9dc07a', '#56a894']),
  uGrB: Cs(['#5b8a42', '#356b3c', '#96503a', '#62935f', '#2f7577']),
  uRkA: Cs(['#a89f90', '#93806c', '#5a4a4d', '#d9cdb6', '#8d86a0']),
  uRkB: Cs(['#776f6a', '#5f5148', '#37303a', '#b59f86', '#5c5778']),
  uSdA: Cs(['#f3dfae', '#eed29a', '#8f7a76', '#f6ead0', '#e6d3c8']),
};
const FHEAD = /* glsl */`
uniform vec3 uGrA[5],uGrB[5],uRkA[5],uRkB[5],uSdA[5];
float gWet,gPud; vec3 gN;
vec3 paint(vec3 w,vec3 N0){
  float dist=length(w-uCamP), fade=exp(-dist*.028), mid=exp(-dist*.009);
  vec4 mk=texture2D(uMask,W2UV(w.xz)); int b=int(mk.b*5.+.5); float ao=texture2D(uNrm,W2UV(w.xz)).b;
  vec4 a=texture2D(uNoi,w.xz*.0119), c=texture2D(uNoi,w.xz*.067), e=texture2D(uNoi,w.xz*.39);
  float fine=mix(.5,e.b,mid);
  vec3 N=N0;
  // rock where it is steep, with bands of old sediment
  float st=smoothstep(.84,.74,N.y+(c.r-.5)*.16+(c.a-.4)*.08);
  vec3 an=abs(N); vec2 q=an.x>an.z?w.zy:w.xy; vec4 rk=texture2D(uNoi,q*vec2(.05,.13)), rk2=texture2D(uNoi,q*vec2(.13,.21)), rk3=texture2D(uNoi,q*vec2(.034,.05)+.3);
  float ledge=fract(w.y*.31+rk.r*1.3), bands=smoothstep(.0,.12,ledge)*(1.-smoothstep(.62,1.,ledge)*.55);
  float face=smoothstep(.15,.62,rk3.a), crack=smoothstep(.72,.96,rk3.g)*mix(.4,1.,mid);
  vec3 rock=mix(uRkB[b],uRkA[b],clamp(bands*.55+face*.45+(rk2.r-.5)*.7,0.,1.))*(.86+.28*rk2.b);
  rock=mix(rock,uRkB[b]*.52,crack*.62); rock=mix(rock,rock*vec3(1.10,.98,.84),smoothstep(.45,.6,rk.r)*.6);
  // beach, then the seabed: pale ripples, green silt in the hollows, coral crust
  vec3 sand=uSdA[b]*mix(vec3(1.),vec3(.88,.82,.76),smoothstep(.35,.75,c.r))*(.92+.16*fine);
  vec3 soil=mix(uGrB[b]*vec3(1.02,.92,.80),uRkA[b]*vec3(.92,.86,.70),.35+.4*c.r)*(.88+.22*fine); sand=mix(sand,soil,smoothstep(2.0,3.6,w.y+(c.r-.5)*1.5)*.92);
  float sea=smoothstep(-.9,-4.5,w.y);
  vec3 bed=mix(vec3(.80,.70,.52),vec3(.55,.56,.44),smoothstep(.36,.66,a.r));
  bed=mix(bed,vec3(.24,.36,.33),smoothstep(.55,.30,ao)*.75+smoothstep(-13.,-20.,w.y)*.6);
  bed*=.86+.28*fine;
  float reef=smoothstep(.30,.72,mk.a+(c.r-.5)*.55+(fine-.5)*.3);
  vec3 crust=mix(vec3(.70,.23,.24),mix(vec3(.80,.42,.20),vec3(.45,.20,.42),smoothstep(.4,.62,c.r)),smoothstep(.38,.62,texture2D(uNoi,w.xz*.029+.4).r));
  crust*=.62+.75*smoothstep(.15,.75,e.a);
  bed=mix(bed,crust,reef*.82);
  vec3 col=mix(sand,bed,sea);
  // grass and trodden path
  float g=smoothstep(.34,.60,mk.r+(c.r-.5)*.42+(fine-.5)*.2);
  vec3 gr=mix(uGrB[b],uGrA[b],clamp(a.r*.9+(c.r-.5)*.8+.08,0.,1.))*(.80+.30*fine);
  col=mix(col,gr,g);
  vec3 path=mix(vec3(.80,.66,.45),vec3(.62,.49,.34),c.r)*(.88+.24*fine);
  float cob=smoothstep(.62,.78,texture2D(uNoi,w.xz*.23).g); path=mix(path,path*vec3(.72,.70,.70),cob*.6*mid);
  col=mix(col,path,smoothstep(.35,.62,mk.g+(c.r-.5)*.3)*(1.-sea));
  rock=mix(rock,mix(vec3(.30,.38,.33),vec3(.42,.34,.36),rk.r),sea*.55);
  col=mix(col,rock,st);
  col*=mix(.56,1.10,smoothstep(.12,.78,ao));
  // small relief for the light to catch
  vec2 dir=vec2(.5523,.8336); float rp=dot(w.xz,dir)*4.4+a.r*7.+c.r*1.6; fade*=smoothstep(2.2,.5,fwidth(rp));
  float sandy=(1.-st)*(1.-g)*(1.-reef)*smoothstep(1.4,.2,w.y);
  N.xz-=dir*cos(rp)*.13*fade*sandy*smoothstep(.30,.55,c.b+.1);
  vec2 dn=texture2D(uWatN,w.xz*.19).xy-.5; N.xz+=dn*(.16+.4*reef)*mid*(1.-st);
  vec2 dr=texture2D(uWatN,q*vec2(.09,.14)).xy-.5; N+=vec3(dr.x*sign(N.x+.001),dr.y,dr.x)*.75*st*mix(.35,1.,mid);
  gN=normalize(N);
  gWet=smoothstep(.50,.02,w.y);
  float level=smoothstep(.93,.992,N0.y);
  gPud=gWet*level*(1.-reef*.7)*smoothstep(.49,.545,a.r*.64+c.r*.36+(fine-.5)*.03+cos(rp)*.012*fade);
  col*=mix(1.,.66,gWet*smoothstep(.4,-.3,w.y)); col=mix(col,col*vec3(.55,.62,.66),gPud*.75);
  return col;
}`;
export function makeTerrain(ground, own) {
  const [N, STEP, HALF] = ground.dim || [N0, STEP0, HALF0], mat = own || patch(new THREE.MeshLambertMaterial({ color: '#fff' }), {
    key: 'land', uniforms: PAL, fhead: FHEAD,
    // `normal` is not ready yet when colour is worked out, so read the vertex normal back into world space
    color: 'diffuseColor.rgb=paint(vW,normalize(inverseTransformDirection(normalize(vNormal),viewMatrix)));',
    normal: 'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);',
    late: /* glsl */`
      float lvl=tideAt(vW.xz,0.);
      if(vW.y>lvl-.02&&gWet>.01){
        vec3 vd=normalize(vW-uCamP); vec2 rp=(texture2D(uWatN,vW.xz*.10+uTime*.006).xy-.5)*.05;
        vec3 Np=normalize(mix(nW,vec3(rp.x,1.,rp.y),gPud)); vec3 R=reflect(vd,Np); R.y=abs(R.y)+.004; R=normalize(R);
        float F=.035+.965*pow(1.-max(dot(-vd,Np),0.),4.6);
        vec3 rf=skyAt(R); vec4 mo=moonAt(R); rf=mix(rf,mo.yzw,mo.x*uDusk*mix(.35,1.,gPud));
        float gl=pow(max(dot(R,normalize(mix(uSunDir,uMoonDir,step(.5,uDusk)))),0.),mix(28.,220.,gPud)); rf+=uLightCol*gl*mix(.35,1.6,gPud);
        outgoingLight=mix(outgoingLight,rf,clamp(F*gWet*mix(.42,1.,gPud),0.,1.));
      }`,
  });
  const cells = 64, count = Math.floor((N - 1) / cells), group = new THREE.Group(); group.name = 'land';
  // one index list per level of detail, shared by every tile
  const V = cells + 1, idx = [1, 2, 4, 8].map(s => {
    const out = [];
    for (let j = 0; j < cells; j += s) for (let i = 0; i < cells; i += s) {
      const a = j * V + i, b = a + s, c = a + s * V, d = c + s; out.push(a, c, b, b, c, d);
    }
    // skirts hide the cracks between tiles of different detail
    const base = V * V;
    for (let e = 0; e < 4; e++) for (let i = 0; i < cells; i += s) {
      const v = k => e === 0 ? k : e === 1 ? cells * V + k : e === 2 ? k * V : k * V + cells, p = v(i), q = v(i + s), P = base + e * V + i, Q = P + s;
      if (e === 0 || e === 3) out.push(p, q, P, q, Q, P); else out.push(p, P, q, q, P, Q);
    }
    return new THREE.BufferAttribute(new Uint16Array(out), 1);
  });
  const H = ground.h, tiles = [];
  for (let cj = 0; cj < count; cj++) for (let ci = 0; ci < count; ci++) {
    const pos = new Float32Array((V * V + 4 * V) * 3), nor = new Float32Array(pos.length); let lo = 1e9, hi = -1e9, o = 0;
    const put = (gi, gj, drop) => {
      const h = H[gj * N + gi], l = H[gj * N + Math.max(gi - 1, 0)], r = H[gj * N + Math.min(gi + 1, N - 1)], u = H[Math.max(gj - 1, 0) * N + gi], d = H[Math.min(gj + 1, N - 1) * N + gi];
      let nx = (l - r) / (2 * STEP), nz = (u - d) / (2 * STEP); const m = 1 / Math.hypot(nx, 1, nz);
      pos[o] = gi * STEP - HALF; pos[o + 1] = h - drop; pos[o + 2] = gj * STEP - HALF; nor[o] = nx * m; nor[o + 1] = m; nor[o + 2] = nz * m; o += 3;
      lo = Math.min(lo, h - drop); hi = Math.max(hi, h);
    };
    for (let j = 0; j <= cells; j++) for (let i = 0; i <= cells; i++) put(ci * cells + i, cj * cells + j, 0);
    for (let e = 0; e < 4; e++) for (let k = 0; k <= cells; k++) put(ci * cells + (e < 2 ? k : e === 2 ? 0 : cells), cj * cells + (e === 0 ? 0 : e === 1 ? cells : k), 2.5);
    if (hi < (ground.floor ?? -46.5)) continue;
    const P = new THREE.BufferAttribute(pos, 3), Q = new THREE.BufferAttribute(nor, 3);
    const box = new THREE.Box3(new THREE.Vector3(pos[0], lo, pos[2]), new THREE.Vector3(pos[0] + cells * STEP, hi, pos[2] + cells * STEP)), ball = box.getBoundingSphere(new THREE.Sphere());
    const lod = idx.map(ix => { const g = new THREE.BufferGeometry(); g.setAttribute('position', P); g.setAttribute('normal', Q); g.setIndex(ix); g.boundingSphere = ball; g.boundingBox = box; return g; });
    const m = new THREE.Mesh(lod[3], mat); m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData = { lod, box }; group.add(m); tiles.push(m);
  }
  const p = new THREE.Vector3();
  group.userData.update = (cam, k = 1) => {
    p.copy(cam); for (const t of tiles) { const d = t.userData.box.distanceToPoint(p); t.geometry = t.userData.lod[d < 70 * k ? 0 : d < 170 * k ? 1 : d < 340 * k ? 2 : 3]; }
  };
  return group;
}
