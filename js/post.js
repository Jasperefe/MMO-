// Everything after the scene is drawn: glow, light shafts, colour grading.
import * as THREE from 'three';
import { U } from './gfx.js';

const TRI = new THREE.BufferGeometry(); TRI.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const VS = 'varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }';

export class Post {
  constructor(renderer, opt) {
    this.r = renderer; this.opt = opt; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene();
    this.quad = new THREE.Mesh(TRI, null); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const M = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
    this.down = M(`uniform sampler2D t; uniform vec2 px; uniform float first; varying vec2 vUv;
      vec3 s(vec2 o){ return min(texture2D(t,vUv+o*px).rgb,vec3(24.)); }
      void main(){ vec3 c=s(vec2(0.))*4.+s(vec2(-1.,-1.))*1.+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.))+(s(vec2(0.,1.8))+s(vec2(0.,-1.8))+s(vec2(1.8,0.))+s(vec2(-1.8,0.)))*1.; c/=12.;
        if(first>.5){ float l=max(c.r,max(c.g,c.b)); c*=smoothstep(.86,1.9,l); } gl_FragColor=vec4(c,1.); }`, { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } });
    this.up = M(`uniform sampler2D t,b; uniform vec2 px; uniform float k; varying vec2 vUv;
      void main(){ vec3 c=texture2D(t,vUv).rgb*4.; c+=(texture2D(t,vUv+px*vec2(1.,0.)).rgb+texture2D(t,vUv-px*vec2(1.,0.)).rgb+texture2D(t,vUv+px*vec2(0.,1.)).rgb+texture2D(t,vUv-px*vec2(0.,1.)).rgb)*2.;
        c+=texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+px*vec2(1.,-1.)).rgb+texture2D(t,vUv+px*vec2(-1.,1.)).rgb; gl_FragColor=vec4(texture2D(b,vUv).rgb+c/16.*k,1.); }`, { t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() }, k: { value: .9 } });
    this.rays = M(`uniform sampler2D t; uniform vec2 c; uniform float asp; varying vec2 vUv;
      void main(){ vec2 d=(c-vUv)/22.*.82, p=vUv; vec3 s=vec3(0.); float w=1.; float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.99,78.23)))*43758.5); p+=d*j;
        for(int i=0;i<22;i++){ vec2 q=(p-c)*vec2(asp,1.); float m=smoothstep(.62,.0,length(q)); s+=min(texture2D(t,p).rgb,vec3(2.))*m*w; w*=.95; p+=d; } gl_FragColor=vec4(s/22.,1.); }`, { t: { value: null }, c: { value: new THREE.Vector2() }, asp: { value: 1 } });
    this.final = M(`uniform sampler2D t,b,g; uniform float bloom,ray,expo,sat,dusk,under,time,hurt,fade,asp,speed; uniform vec3 fadeCol; varying vec2 vUv;
      vec3 gt(vec3 x){ // a filmic curve that keeps colours clean
        const float P=1.,a=1.02,m=.24,l=.40,c=1.28,b=0.; float l0=((P-m)*l)/a, S0=m+l0, S1=m+a*l0, C2=(a*P)/(P-S1), CP=-C2/P;
        vec3 w0=1.-smoothstep(0.,m,x), w2=step(m+l0,x), w1=1.-w0-w2; vec3 T=m*pow(x/m,vec3(c))+b, S=P-(P-S1)*exp(CP*(x-S0)), L=m+a*(x-m); return T*w0+L*w1+S*w2; }
      void main(){
        vec2 uv=vUv; if(under>.5){ uv+=vec2(sin(uv.y*17.+time*1.7),cos(uv.x*14.+time*1.4))*.0026; }
        vec2 q=(vUv-.5)*vec2(min(asp,1.6),1.); float r=dot(q,q);
        vec3 c=texture2D(t,uv).rgb;
        if(speed>.01){ vec2 d=(uv-.5)*speed*.030*smoothstep(.04,.5,r); c=c*.4+texture2D(t,uv-d).rgb*.25+texture2D(t,uv-d*2.).rgb*.2+texture2D(t,uv-d*3.).rgb*.15; }
        c+=texture2D(b,uv).rgb*bloom+texture2D(g,uv).rgb*ray;
        c*=expo; float L=dot(c,vec3(.2126,.7152,.0722)); c=max(mix(vec3(L),c,sat),0.);
        c=gt(c); c=pow(c,vec3(1./2.2));
        // cool shadows, warm lights
        float lum=dot(c,vec3(.3,.6,.1)); c=mix(c,c*mix(vec3(.90,1.0,1.10),vec3(1.05,1.0,.95),smoothstep(.05,.75,lum)),.55);
        c*=1.-smoothstep(.16,.95,r)*mix(.16,.40,dusk);
        c=mix(c,vec3(.75,.10,.12),hurt*smoothstep(.05,.5,r)*.8);
        c=mix(c,fadeCol,fade);
        c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.*1.6;
        gl_FragColor=vec4(c,1.); }`,
      Object.fromEntries(['t', 'b', 'g'].map(k => [k, { value: null }]).concat(Object.entries({ bloom: .55, ray: 0, expo: 1, sat: 1, dusk: 0, under: 0, time: 0, hurt: 0, fade: 0, asp: 1, speed: 0 }).map(([k, v]) => [k, { value: v }]), [['fadeCol', { value: new THREE.Color('#0b1d2c') }]])));
    this.hurt = 0; this.fade = 0; this.speed = 0; this.black = new THREE.DataTexture(new Uint8Array(4), 1, 1); this.black.needsUpdate = true;
  }
  size(w, h) {
    this.w = w; this.h = h; this.dispose();
    const RT = (a, b, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o });
    this.main = RT(w, h, { depthBuffer: true, samples: this.opt.msaa });
    this.chain = []; let a = w, b = h; for (let i = 0; i < 5; i++) { a /= 2; b /= 2; if (a < 6 || b < 6) break; this.chain.push([RT(a, b), RT(a, b)]); }
    this.shaft = RT(w / 4, h / 4);
  }
  dispose() { this.main?.dispose(); this.shaft?.dispose(); this.chain?.forEach(c => c.forEach(t => t.dispose())); }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  render(scene, camera, air, dt) {
    const r = this.r, f = this.final.uniforms; r.setRenderTarget(this.main); r.clear(); r.render(scene, camera);
    let src = this.main.texture, w = this.w, h = this.h; const d = this.down.uniforms, ch = this.chain;
    ch.forEach(([t], i) => { d.t.value = src; d.px.value.set(1 / w, 1 / h); d.first.value = i ? 0 : 1; this.pass(this.down, t); src = t.texture; w = t.width; h = t.height; });
    let low = ch[ch.length - 1][0].texture; const u = this.up.uniforms;
    for (let i = ch.length - 2; i >= 0; i--) { u.t.value = low; u.b.value = ch[i][0].texture; u.px.value.set(1 / ch[i + 1][0].width, 1 / ch[i + 1][0].height); this.pass(this.up, ch[i][1]); low = ch[i][1].texture; }
    // light shafts, only when the sun or moon is on screen
    const p = this._p ||= new THREE.Vector3(), dir = U.uDusk.value > .5 ? U.uMoonDir.value : U.uSunDir.value; p.copy(camera.position).addScaledVector(dir, 500).project(camera);
    const vis = this.opt.rays && p.z < 1 && U.uUnder.value < .5 ? Math.max(0, 1 - Math.max(Math.abs(p.x), Math.abs(p.y)) * .62) : 0;
    if (vis > .01) { const g = this.rays.uniforms; g.t.value = ch[1][0].texture; g.c.value.set(p.x * .5 + .5, p.y * .5 + .5); g.asp.value = this.w / this.h; this.pass(this.rays, this.shaft); }
    f.t.value = this.main.texture; f.b.value = low; f.g.value = vis > .01 ? this.shaft.texture : this.black; f.ray.value = vis * (U.uDusk.value > .5 ? .55 : .8);
    f.expo.value = air.expo; f.sat.value = air.sat; f.dusk.value = U.uDusk.value; f.under.value = U.uUnder.value; f.time.value = U.uTime.value; f.hurt.value = this.hurt; f.fade.value = this.fade; f.speed.value = this.speed; f.asp.value = this.w / this.h;
    this.pass(this.final, null);
  }
}
