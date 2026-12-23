// The sea: one round sheet that follows the camera, bent by the tide, the returning wave and small waves.
import * as THREE from 'three';
import { U, COMMON } from './gfx.js';
import { TAU } from './core.js';
import { waves } from './tide.js';
import { smooth } from './core.js';

const VERT = /* glsl */`
${COMMON}
varying vec3 vW; varying float vD;
void main(){
  vec4 w=modelMatrix*vec4(position,1.);
  #ifdef POOL
    vD=1.; w.y+=sin(w.x*1.3+uTime*1.4)*.02+sin(w.z*1.7-uTime*1.1)*.02;
  #else
    float l=tideAt(w.xz,0.); vD=smoothstep(.2,6.,l-groundAt(w.xz)); w.y=l+wavesAt(w.xz,uTime)*vD;
  #endif
  vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w;
}`;
const FRAG = /* glsl */`
${COMMON}
varying vec3 vW; varying float vD;
void main(){
  vec2 p=vW.xz; vec3 V=uCamP-vW; float dist=length(V); V/=dist;
  float dep=vW.y-groundAt(p); if(dep<-.8) discard; dep=max(dep,0.);
  float near=1./(1.+dist*.011);
  vec2 s=vec2(0.); float rise=0., after=0., fu=-9.;
  #ifndef POOL
    s=wavesSlope(p,uTime)*vD;
    if(uTide.x>.5&&uTide.x!=2.){ float e=1.; s+=vec2(tideAt(p+vec2(e,0.),0.)-tideAt(p-vec2(e,0.),0.),tideAt(p+vec2(0.,e),0.)-tideAt(p-vec2(0.,e),0.))/(2.*e); }
    if(uTide.x>2.5){ rise=(tideAt(p,.1)-tideAt(p,-.1))/.2; fu=sinceAt(p,0.); after=fu>.8?exp(-(fu-.8)*.34):0.; }
  #endif
  vec2 a=texture2D(uWatN,p*.047+uTime*vec2(.017,.010)).xy-.5, b=texture2D(uWatN,p*.0163-uTime*vec2(.006,.010)).xy-.5, c=texture2D(uWatN,p*.151+uTime*vec2(-.028,.021)).xy-.5;
  s+=(a*.62*near+b*.52*(.35+.65*near)+c*.34*near*near)*(1.+after*1.5);
  vec3 N=normalize(vec3(-s.x,1.,-s.y));
  bool above=gl_FrontFacing;
  if(!above){
    vec3 Nd=-N; float nv=max(dot(V,Nd),0.); float win=smoothstep(.60,.72,nv);
    vec3 o=mix(uDeep*.9+uShal*.12,skyAt(normalize(vec3(-V.x,abs(V.y)+.2,-V.z)+vec3(s.x,0.,s.y)))*vec3(.72,1.,1.)*1.05,win);
    o+=uLightCol*caustic(p)*.10; gl_FragColor=vec4(fogged(o,vW),.96); return;
  }
  float nv=max(dot(N,V),0.), F=.02+.98*pow(1.-nv,5.); 
  vec3 R=reflect(-V,N); R.y=abs(R.y)+.01; R=normalize(R);
  vec3 rf=skyAt(R);
  vec4 mo=moonAt(R); rf=mix(rf,mo.yzw,mo.x*(.25+.75*uDusk));
  float gls=pow(max(dot(R,mix(uSunDir,uMoonDir,step(.5,uDusk))),0.),mix(340.,150.,uDusk));
  rf+=mix(uSunCol,uLightCol,step(.5,uDusk))*gls*mix(9.,2.6,uDusk);
  float th=1.-exp(-dep*.17);
  vec3 lit=uLightCol*max(uLightDir.y,.25)*1.15+uMid*.42;
  vec3 body=mix(uShal,uDeep,th)*lit;
  // light shining through the tops of waves
  float crest=clamp(length(s)*1.6,0.,1.)*pow(max(dot(V,-normalize(vec3(uLightDir.x,-.12,uLightDir.z)))*.5+.5,0.),3.);
  body+=uShal*uLightCol*crest*.55*vD;
  // foam: lace along the shore, and the white front of the returning sea
  float n=texture2D(uNoi,p*.031+uTime*.004).r, cell=texture2D(uNoi,p*.105+n*.16+uTime*vec2(.006,-.004)).g, fine=texture2D(uNoi,p*.47-uTime*.012).b;
  float edge=smoothstep(1.5,.0,dep), band=.5+.5*sin(dep*5.4-uTime*1.35+n*9.);
  float fo=smoothstep(.62,.92,edge*(.62+.5*band)+(cell-.55)*.42+(fine-.5)*.16);
  fo=max(fo,smoothstep(.24,.0,dep)*.75);
  // the wall itself: dark glassy water with light coming through near the lip, froth at the foot and along the top
  if(fu>-.05&&fu<1.6){ float f=clamp(fu/.95,0.,1.); float streak=texture2D(uNoi,vec2(atan(p.y,p.x)*38.,vW.y*.045+uTime*.16)).r;
    vec3 wall=mix(uDeep*.75,uShal*1.1,smoothstep(.25,.95,f)*.8+(streak-.5)*.5)*(uLightCol*.55+uMid*.55+uHor*.15); float k=smoothstep(0.,.1,fu)*(1.-smoothstep(1.,1.5,fu)); body=mix(body,wall,k); F*=1.-k*.62; dep=max(dep,3.*k); th=mix(th,1.,k);
    float lip=smoothstep(.66,1.,f+(cell-.5)*.34+(streak-.5)*.3), toe=smoothstep(.30,.02,f+(cell-.5)*.22); fo=max(fo,max(lip,toe*.9)*smoothstep(-.05,.06,fu)); fo=max(fo,smoothstep(.62,.80,streak)*.35*k); }
  fo=max(fo,after*smoothstep(.42,.8,cell*.8+(fine-.5)*.5+after*.35)*.85);
  #ifndef POOL
  fo=max(fo,smoothstep(.92,1.35,wavesAt(p,uTime)*.62*vD+cell*.42+(fine-.5)*.75+(n-.5)*.7)*.55*near);
  #endif
  vec3 foam=whiteLit()*(.90+.12*cell);
  float al=1.-exp(-dep*.62); al=mix(al,.97,smoothstep(3.,14.,dep));
  float A=al*(1.-F)+F; vec3 col=(body*al*(1.-F)+rf*F)/max(A,.001);
  col=mix(col,foam,fo); A=max(A,fo);
  A*=smoothstep(0.,.06,dep);
  gl_FragColor=vec4(fogged(col,vW),A);
}`;

export function makeWater(detail = 1) {
  const seg = Math.round(120 * detail), rings = Math.round(104 * detail), pos = [], idx = [];
  let r = 0; const rs = [0]; for (let i = 1; i <= rings; i++) { r += .75 / detail * Math.pow(1.047, i / detail ** 0); rs.push(r); }
  const k = 1500 / r; const R = rs.map(v => { const t = v / r; return v * (1 + (k - 1) * t * t * t); });
  for (let i = 0; i <= rings; i++) for (let j = 0; j < seg; j++) { const a = (j + (i & 1) * .5) / seg * TAU; pos.push(Math.cos(a) * R[i], 0, Math.sin(a) * R[i]); }
  for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) {
    const a = i * seg + j, b = i * seg + (j + 1) % seg, c = a + seg, d = b + seg;
    if (i & 1) idx.push(a, b, d, a, d, c); else idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 10; m.name = 'sea';
  return m;
}
let poolMat;
export function makePool(x, z, r, y) {
  poolMat ||= new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, defines: { POOL: 1 } });
  const g = new THREE.CircleGeometry(r, 40); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, poolMat); m.position.set(x, y, z); m.renderOrder = 9; return m;
}

// Where the water surface is, for anything that floats or swims
export class Sea {
  constructor(tide, ground) { this.tide = tide; this.ground = ground; this.time = 0; this.pools = []; }
  surface(x, z) {
    const l = this.tide.level(x, z);
    for (const p of this.pools) if (Math.hypot(x - p.x, z - p.z) < p.r) return Math.max(p.y, l);
    return l + waves(x, z, this.time, smooth(.2, 6, l - this.ground.at(x, z)));
  }
  depth(x, z) { return this.surface(x, z) - this.ground.at(x, z); }
}
