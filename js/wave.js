// The giant wave: its shape (the same sums for the picture and for the board), its water, and the foam that chases you.
import * as THREE from 'three';
import { U, COMMON } from './gfx.js';
import { clamp, lerp, smooth } from './core.js';

const PI = Math.PI;
// Cut across, the wave is a circle standing on the sea; past the top the lip is thrown forward and falls like a stone.
// `ph` runs from the foot of the wave (0) up the wall (90 degrees) and round to the lip. Below 0 is flat sea in front of it.
export class Wave {
  constructor(o = {}) { this.R0 = o.R || 7; this.T = o.T || 14; this.xc = 0; this.t = 0; this.flow = 0; this.glow = o.glow || 0; this.pipe = !!o.pipe; }
  R(x) { return this.pipe ? this.R0 : this.R0 * lerp(1, .40, smooth(30, 240, x - this.xc)); }
  // how far round the lip reaches at x: all the way over where it breaks, not even upright far ahead
  top(x) { if (this.pipe) return 1e6; const s = x - this.xc, q = Math.max(s, 0) / this.T; return 1.36 + 3.527 * Math.exp(-Math.pow(1.25 * q, 1.35)) - .45 * smooth(90, 320, s) + .05 * Math.sin(x * .07 + this.t * .6) * smooth(this.T, this.T * 2, s); }
  at(x, ph, o) { const R = this.R(x); o.x = x; if (this.pipe) { o.z = -R * Math.sin(ph); o.y = R * (1 - Math.cos(ph)); return o; } if (ph <= 0) { o.z = -ph * R; o.y = 0; } else if (ph < PI) { o.z = -R * Math.sin(ph); o.y = R * (1 - Math.cos(ph)) * lerp(1, .875, smooth(PI * .5, PI, ph)); } else { const t = (ph - PI) / 1.745; o.z = 1.1 * R * t; o.y = 1.75 * R * (1 - t * t); } return o; }
  // `b` points up the wave, `n` out of the water
  frame(x, ph, b, n) { const e = .02; this.at(x, ph + e, b); const y = b.y, z = b.z; this.at(x, ph - e, b); b.set(0, y - b.y, z - b.z).normalize(); n.set(0, -b.z, b.y); return n; }
  // the place on the wall that a point in the air is above
  under(x, y, z) { const R = this.R(x); return z > 0 && y < R * .3 ? -z / R : Math.atan2(-z, R - y); }
}

const SHAPE = /* glsl */`
uniform float uXc,uR0,uTb,uX,uFlow,uGlowK,uChop,uPipe;
float Rr(float s){ if(uPipe>.5) return uR0; return uR0*mix(1.,.40,smoothstep(30.,240.,s)); }
float Pm(float s,float x){ if(uPipe>.5) return 6.28319; float q=max(s,0.)/uTb; return 1.36+3.527*exp(-pow(1.25*q,1.35))-.45*smoothstep(90.,320.,s)+.05*sin(x*.07+uTime*.6)*smoothstep(uTb,uTb*2.,s); }
vec3 prof(float x,float ph){ float R=Rr(x-uXc); if(uPipe>.5) return vec3(x,R*(1.-cos(ph)),-R*sin(ph)); if(ph<=0.) return vec3(x,0.,-ph*R); if(ph<3.14159) return vec3(x,R*(1.-cos(ph))*mix(1.,.875,smoothstep(1.5708,3.14159,ph)),-R*sin(ph)); float t=(ph-3.14159)/1.745; return vec3(x,1.75*R*(1.-t*t),1.1*R*t); }
vec3 surf(float x,float v,float k){
  float s=x-uXc; if(uPipe>.5&&(k<.5||k>1.5)) return vec3(x,-900.,v); if(k<.5) return vec3(x,0.,v); float pm=Pm(s,x); if(k<1.5) return prof(x,v*pm);
  float pb=min(pm,2.0), R=Rr(s); vec3 a=prof(x,pb); return vec3(x,a.y*(1.-smoothstep(0.,R*6.,v)),a.z-v);
}`;
const VS = /* glsl */`
${COMMON}${SHAPE}
varying vec3 vW,vN,vB; varying vec4 vA;
void main(){
  float x=uX+position.x,v=position.y,k=position.z,s=x-uXc; vec3 p=surf(x,v,k); float e=k>.5&&k<1.5?.012:.25;
  vec3 dx=surf(x+.5,v,k)-surf(x-.5,v,k), dv=surf(x,v+e,k)-surf(x,max(v-e,0.),k); vec3 b=normalize(dv); if(k>.5&&k<1.5) b=b; else b=-b;
  if(k<.5) b=vec3(0.,0.,-1.); if(k>1.5) b=normalize(vec3(0.,dv.y,dv.z));
  vec3 n=normalize(cross(normalize(dx),b));
  float ph=k<.5?-v/Rr(s):k<1.5?v*Pm(s,x):9.;
  // the skin of the sea: long bumps drawn up the wall, waves out on the flat
  float sg=k<.5?-v:k<1.5?ph*Rr(s):0.; float bump=(texture2D(uWatN,vec2(x*.013,(sg-uFlow)*.017)).b-.5)*uChop*smoothstep(-6.,4.,sg)*(k<1.5?1.:0.); p+=n*bump*(k<1.5?smoothstep(1.,.86,v)*.6+.4:0.);
  if(k<.5) p.y+=wavesAt(p.xz,uTime)*smoothstep(4.,40.,v); if(k>1.5) p.y+=wavesAt(p.xz,uTime)*smoothstep(4.,60.,v);
  // where it has already broken it is all froth
  float fr=uPipe>.5?0.:smoothstep(2.,-14.,s)*(k<1.5?1.:smoothstep(60.,10.,v)); if(fr>0.){ float q=texture2D(uNoi,vec2(x*.031,sg*.03+uTime*.10)).r; p.y+=(q-.35)*uR0*.55*fr; }
  vW=p; vN=n; vB=b; vA=vec4(k<1.5?v:v,ph,s,k); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const FS = /* glsl */`
${COMMON}
uniform float uXc,uR0,uTb,uFlow,uGlowK,uPipe;
varying vec3 vW,vN,vB; varying vec4 vA;
void main(){
  float k=vA.w,s=vA.z; bool face=k>.5&&k<1.5; float h=face?clamp(vA.x,0.,1.):0.; vec3 V=uCamP-vW; float dist=length(V); V/=dist;
  float sg=face?vA.y*uR0:k<.5?-vA.x:0.; vec2 p=vec2(vW.x,sg-uFlow); if(k>1.5) p=vW.xz;
  vec4 nA=texture2D(uNoi,vec2(p.x*.115,p.y*.0125)); float line=nA.r, line2=texture2D(uNoi,vec2(p.x*.31,p.y*.031)+.37).b;
  float ragged=texture2D(uNoi,vec2(p.x*.09,p.y*.05+uTime*.05)).r;
  // the thrown lip ends in tatters
  if(face&&uPipe<.5&&vA.y>2.12&&h>.985-(ragged-.38)*.16*smoothstep(2.12,2.6,vA.y)) discard;
  if(uPipe>.5){ h=.45+.4*sin(vA.y*3.+vW.x*.09+texture2D(uNoi,p*.02).r*3.); s=1e3; }
  vec3 N=normalize(vN), T=vec3(1.,0.,0.), B=normalize(vB); float near=1./(1.+dist*.02);
  vec2 a=texture2D(uWatN,p*vec2(.061,.034)).xy-.5, b=texture2D(uWatN,p*vec2(.021,.012)+uTime*.004).xy-.5, c=texture2D(uWatN,p*.17+uTime*vec2(.02,.03)).xy-.5;
  vec2 r=a*.55*near+b*.62+c*.30*near*near; if(!face) r+=wavesSlope(vW.xz,uTime)*vec2(1.,-1.)*smoothstep(6.,40.,abs(vW.z));
  N=normalize(N-T*r.x-B*r.y); bool inside=dot(N,V)<0.; if(inside) N=-N;
  float nv=max(dot(N,V),0.), F=.02+.98*pow(1.-nv,5.);
  vec3 R=reflect(-V,N); float open=1.; if(face){ open=smoothstep(-.55,.25,R.z+max(R.y,0.)*.6); if(s<uTb) open*=mix(.35,1.,smoothstep(0.,uTb,s)); open=mix(1.,open,smoothstep(0.,.18,h)); } R.y=abs(R.y)+.01; R=normalize(R);
  vec3 sky=skyAt(R); vec4 mo=moonAt(R); sky=mix(sky,mo.yzw,mo.x*.8);
  float gl=pow(max(dot(R,uSunDir),0.),190.)*(1.-uDusk*.6)+pow(max(dot(R,uMoonDir),0.),90.)*.35*uDusk; sky+=uSunCol*gl*5.+uLightCol*gl*uDusk;
  // thin water near the top lets the light through from behind
  float thin=face?smoothstep(.10,.95,h):0.; vec3 lit=uLightCol*(.38+.62*max(dot(N,uLightDir),0.))+uMid*.50+uHor*.10;
  float through=pow(clamp(dot(-V,uLightDir)*.5+.55,0.,1.),2.2); vec3 body=mix(uDeep*1.05,uShal,thin*.74+.05+(line-.45)*.30)*lit;
  body+=uShal*uLightCol*thin*thin*(.16+.95*through); body+=vec3(.55,.95,.80)*uLightCol*pow(thin,5.)*through*.35;
  body*=.90+.20*smoothstep(.35,.65,texture2D(uNoi,p*vec2(.02,.006)).r);
  vec3 col=mix(body,mix(body*1.05,sky,open),F*mix(.55,1.,open));
  // foam: threads drawn up the wall, lace round them, froth along the lip and where it lands
  float lace=texture2D(uNoi,p*vec2(.115,.055)+line*.10).g, fine=mix(texture2D(uNoi,p*vec2(.50,.25)).b,texture2D(uNoi,p*vec2(1.7,.95)).b,.55*smoothstep(26.,5.,dist)), much=face?.10+.55*smoothstep(.80,1.,h)+.62*exp(-max(s,0.)/uTb*1.1)*(.4+.6*smoothstep(.2,1.,h)):k<.5?.248*smoothstep(11.,0.,vA.x)*exp(-max(s,0.)/uTb*1.1)+.10:.55*smoothstep(uR0*2.,0.,vA.x);
  float fo=smoothstep(.56,.74,line*.55+lace*.34+fine*.12+(fine-.5)*.30*smoothstep(26.,5.,dist)+much*.42-.10); fo=max(fo,smoothstep(.60,.70,line2*.6+line*.5+much*.3-.10)*.45*near);
  if(face){ float rim=smoothstep(.905,.975,h+(lace-.5)*.09+(fine-.5)*.10*smoothstep(26.,5.,dist))*smoothstep(300.,60.,s); fo=max(fo,rim); }
  float broke=smoothstep(3.,-5.,s+(ragged-.4)*14.)*(k<1.5?1.:smoothstep(uR0*7.,uR0*2.,vA.x)); if(k<.5) broke*=smoothstep(uR0*5.,uR0*1.5,vA.x+(ragged-.4)*8.); fo=max(fo,broke);
  vec3 wl=whiteLit(); wl=mix(wl,vec3(dot(wl,vec3(.3,.5,.2))),.45); vec3 foam=wl*(.84+.26*fine)*mix(vec3(1.),vec3(.80,.93,1.),(1.-lace)*.7); foam=mix(foam,foam*.72+uShal*uLightCol*.16,inside?.6:.0); foam*=mix(1.,.74+.5*lace,broke); foam=mix(foam,vec3(.10,.55,.75)*(.6+fine),min(uGlowK,1.)*.75);
  col=mix(col,foam,clamp(fo,0.,1.)*.95);
  // small lights in the water that wake up where it moves
  if(uGlowK>0.){ float gw=smoothstep(.50,.80,line*.6+lace*.5)*.8+smoothstep(.55,.9,fine)*lace*1.6*near; col+=vec3(.05,.75,1.)*uGlowK*gw*(.25+.9*thin+much*.8); }
  if(uPipe>.5){ float q=abs(fract(vW.x/34.-uTime*.35)-.5)*2.; col=col*.75+mix(vec3(.10,.85,1.),vec3(1.,.35,.85),.5+.5*sin(vW.x*.031))*(smoothstep(.90,1.,q)*1.5+smoothstep(.5,1.,q)*.12); col=mix(col,mix(uShal,vec3(1.),.5)*1.5,smoothstep(160.,900.,dist)); gl_FragColor=vec4(col,1.); return; }
  gl_FragColor=vec4(fogged(col,vW),1.);
}`;
// The mound of white water behind the break
const BVS = /* glsl */`
${COMMON}${SHAPE}
varying vec3 vW; varying vec3 vQ;
void main(){ float s=position.x,b=position.y; float g=smoothstep(1.,-18.,s),e=mix(1.,.40,smoothstep(-10.,-110.,s)); float n=texture2D(uNoi,vec2((uXc+s)*.022,b*.33-uTime*.09)).r,n2=texture2D(uNoi,vec2((uXc+s)*.071,b*.8-uTime*.21)).a; float r=uR0*(1.52+g*(.15+(n-.35)*1.3-(n2-.4)*.4));
  vec3 w=vec3(uXc+s+(n-.45)*7.*g,(sin(b)*r+uR0*.42*smoothstep(0.,.5,sin(b)))*e-.3,-cos(b)*r*mix(1.,1.25,g)); vW=w; vQ=vec3(n,n2,s); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
const BFS = /* glsl */`
${COMMON}
uniform float uGlowK; varying vec3 vW; varying vec3 vQ;
void main(){ vec3 N=normalize(cross(dFdx(vW),dFdy(vW))); if(dot(N,uCamP-vW)<0.) N=-N; float c=texture2D(uNoi,vW.xy*.11+uTime*.13).r, d=texture2D(uNoi,vW.zy*.29-uTime*.2).b, a=texture2D(uNoi,vW.xz*.06+uTime*.05).a;
  float l=.66+.40*max(dot(N,uLightDir),0.); vec3 wl=whiteLit(); wl=mix(wl,vec3(dot(wl,vec3(.3,.5,.2))),.45); vec3 col=wl*l*(.72+.34*c+.22*(d-.5))*mix(vec3(.72,.86,.95),vec3(1.),smoothstep(.1,.5,c+vQ.x*.3)); col+=vec3(.04,.5,.7)*uGlowK*(1.-c)*.9; float al=smoothstep(0.,-5.,vQ.z+(c-.45)*8.); if(al<.5) discard; gl_FragColor=vec4(fogged(col,vW),1.); }`;

export function waveMesh(W, detail = 1) {
  const xs = []; for (let x = -26; x < 64; x += 1 / detail) xs.push(x); let d = 1 / detail, x = 64; while (x < 1700) { xs.push(x); d *= 1.075; x += d; } xs.push(1750); for (let q = -30, e = 4; q > -420; q -= e, e *= 1.3) xs.unshift(q);
  const rows = []; for (let i = 0, v = 1500; i < 26; i++) { rows.push([Math.max(v, 0), 0]); v = v / 1.36 - .12; } rows[25][0] = 0; const nf = Math.round(46 * Math.sqrt(detail)); for (let i = 0; i <= nf; i++) rows.push([i / nf, 1]); for (let i = 0, v = 0; i < 20; i++) { rows.push([v, 2]); v = v * 1.42 + .8; }
  const P = [], I = [], n = xs.length, cut = r => rows[r][1] !== rows[r + 1][1]; for (const [v, k] of rows) for (const q of xs) P.push(q, v, k); for (let r = 0; r < rows.length - 1; r++) { if (cut(r)) continue; for (let i = 0; i < n - 1; i++) { const a = r * n + i, b = a + 1, c = a + n, e = c + 1; I.push(a, b, c, b, e, c); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const u = W.u = { ...U, uXc: { value: 0 }, uR0: { value: W.R0 }, uTb: { value: W.T }, uX: { value: 0 }, uFlow: { value: 0 }, uGlowK: { value: W.glow }, uChop: { value: 1.5 }, uPipe: { value: W.pipe ? 1 : 0 } };
  const mat = (vs, fs) => { const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: fs, side: THREE.DoubleSide }); m.userData.own = 1; return m; }, m = new THREE.Mesh(g, mat(VS, FS)); m.frustumCulled = false; m.renderOrder = 6;
  const bp = [], bi = [], nx = 46, nb = 26; for (let j = 0; j <= nb; j++) for (let i = 0; i <= nx; i++) bp.push(1 - Math.pow(i / nx, 1.6) * 130, j / nb * PI, 0); for (let j = 0; j < nb; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; bi.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1); }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setIndex(bi); const b = new THREE.Mesh(bg, mat(BVS, BFS)); b.frustumCulled = false; b.renderOrder = 7; b.visible = !W.pipe;
  return [m, b];
}

// The white line a board leaves behind it, drawn up the wall with the water
export class Trail {
  constructor(root, W, n = 54) {
    this.W = W; this.n = n; this.L = []; const g = this.g = new THREE.BufferGeometry(); this.P = new Float32Array(n * 3 * 3); this.A = new Float32Array(n * 3 * 2); g.setAttribute('position', new THREE.BufferAttribute(this.P, 3)); g.setAttribute('a', new THREE.BufferAttribute(this.A, 2)); const I = []; for (let i = 0; i < n - 1; i++) for (const k of [0, 1]) { const a = i * 3 + k; I.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } g.setIndex(I);
    this.m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: W.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, vertexShader: `${COMMON} attribute vec2 a; varying vec2 q; varying vec3 vW; void main(){ q=a; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`, fragmentShader: `${COMMON} uniform float uFlow,uGlowK; varying vec2 q; varying vec3 vW; void main(){ float n=texture2D(uNoi,vW.xy*.21+vec2(0.,vW.z*.1)).g,f=texture2D(uNoi,vW.xy*.55+vW.z*.2).b; float e=1.-abs(q.y); float a=smoothstep(.36,.80,e*(.30+.95*n)+q.x*.40*e+(f-.5)*.5)*smoothstep(0.,.35,q.x)*(.5+.6*f); if(a<.01) discard; vec3 c=whiteLit(); c=mix(c,vec3(dot(c,vec3(.3,.5,.2))),.6)*1.12+vec3(.1,1.4,2.)*uGlowK; gl_FragColor=vec4(fogged(c,vW),a*.92); }` })); this.m.material.userData.own = 1; this.m.frustumCulled = false; this.m.renderOrder = 8; root.add(this.m); this.t = 0; this.v = new THREE.Vector3(); this.b = new THREE.Vector3(); this.u = new THREE.Vector3();
  }
  clear() { this.L.length = 0; }
  update(dt, x, ph, on, w = .22) {
    this.t += dt; const W = this.W; for (const o of this.L) { o.t += dt; if (!W.pipe) o.ph += dt * 3.4 / W.R0; } if (this.t > .035) { this.t = 0; this.L.unshift({ x, ph, t: 0, on: on ? 1 : 0, w }); if (this.L.length > this.n) this.L.pop(); } else if (this.L[0]) { this.L[0].x = x; this.L[0].ph = ph; }
    const P = this.P, A = this.A, L = this.L; for (let i = 0; i < this.n; i++) { const o = L[Math.min(i, L.length - 1)]; if (!o) { P.fill(0); break; } const pm = W.top(o.x) - .05, wd = (o.w + o.t * .30) / W.R0, a = clamp(1 - o.t / 1.7) * o.on * (i < L.length ? 1 : 0) * (o.x > W.xc + 1 ? 1 : 0); for (let k = 0; k < 3; k++) { const j = i * 3 + k, p = Math.min(o.ph + (k - 1) * wd, pm); W.at(o.x, p, this.v); W.frame(o.x, p, this.b, this.u); P[j * 3] = this.v.x; P[j * 3 + 1] = this.v.y + this.u.y * .05; P[j * 3 + 2] = this.v.z + this.u.z * .05; A[j * 2] = a; A[j * 2 + 1] = k - 1; } }
    this.g.attributes.position.needsUpdate = this.g.attributes.a.needsUpdate = true;
  }
}
