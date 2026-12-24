// Sky dome with the giant moon, clouds, stars, and the finale's aurora.
import * as THREE from 'three';
import { U, COMMON } from './gfx.js';

export function makeSky() {
  const mat = new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false, depthTest: true,
    vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position=p.xyww; }`,
    fragmentShader: /* glsl */`
    ${COMMON}
    varying vec3 vD;
    float hash(vec3 p){ p=fract(p*.3183+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
    float cl(vec2 p){ return texture2D(uNoi,p*.05).r*.56+texture2D(uNoi,p*.137+.31).r*.28+texture2D(uNoi,p*.41+.7).r*.16; }
    void main(){
      vec3 d=normalize(vD); vec3 c=skyAt(d);
      if(uUnder>.5){ gl_FragColor=vec4(fogged(c,uCamP+d*900.),1.); return; }
      float up=smoothstep(.0,.22,d.y);
      // stars
      if(uDusk>.3&&d.y>0.){
        vec3 q=d*92., i=floor(q); float h=hash(i); vec3 f=fract(q)-.5-(vec3(hash(i+7.),hash(i+13.),hash(i+29.))-.5)*.6;
        float s=smoothstep(.16,.0,length(f))*step(.955,h)*(.55+.45*sin(uTime*(1.+h*3.)+h*90.));
        c+=vec3(.9,.95,1.)*s*up*smoothstep(.45,1.,uDusk)*1.5;
      }
      // aurora, once the lamp is lit
      if(uAurora>.01&&d.y>.02){
        vec2 p=d.xz/(d.y+.22); float a=0.;
        for(int i=0;i<3;i++){ float k=float(i); float w=texture2D(uNoi,p*.05+vec2(uTime*.006,k*.31)).r-.5; float l=abs(p.y*.55+1.05+k*.42+w*3.2+sin(p.x*.7+uTime*.12+k)*.35); a+=smoothstep(.42,.0,l)*(.5+.5*texture2D(uNoi,vec2(p.x*.22+w,uTime*.02+k)).b); }
        c+=mix(vec3(.12,.95,.72),vec3(.95,.45,.62),smoothstep(.15,.7,d.y))*a*.55*uAurora*uDusk*up;
      }
      // sun
      float sd=dot(d,uSunDir); c+=uSunCol*(smoothstep(.99935,.9997,sd)*7.);
      // moon, with a soft ring of pulled light around it
      vec4 m=moonAt(d); float mr=length(vec2(dot(d,uMoonX),dot(d,uMoonY)))/uMoonR;
      if(dot(d,uMoonDir)>0.){ float halo=exp(-max(mr-1.,0.)*2.1); c+=vec3(1.,.9,.72)*halo*mix(.05,.20,uDusk);
        float rg=smoothstep(.04,.0,abs(mr-1.30-.04*sin(uTime*.4)))*.07+smoothstep(.03,.0,abs(mr-1.62))*.03; c+=vec3(.8,.95,1.)*rg*uPull; }
      c=mix(c,mix(c,m.yzw,mix(.5,1.,max(uDusk,uPull*.86))),m.x);
      // clouds on a slow wind, lit from the side the light is on
      if(d.y>.005){
        vec2 p=d.xz/(d.y+.14)*2.1+uTime*vec2(.012,.005);
        float n=cl(p), k=smoothstep(.515,.66,n)*smoothstep(.01,.13,d.y)*(1.-smoothstep(.55,.95,d.y)*.55);
        vec2 ld=normalize(mix(uSunDir.xz,uMoonDir.xz,step(.5,uDusk))+1e-4); float n2=cl(p+ld*.42);
        float lit=clamp((n-n2)*4.4+.52,0.,1.);
        vec3 cc=mix(uCloudD,uCloudL,lit); cc+=uSunCol*pow(max(sd,0.),10.)*.28*(1.-k*.6);
        c=mix(c,cc,k*mix(.93,.74,uDusk));
      }
      c=mix(c,vec3(1.),uFlash);
      gl_FragColor=vec4(c,1.);
    }` });
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(10, 4), mat);
  m.frustumCulled = false; m.renderOrder = 5; m.name = 'sky';
  return m;
}
