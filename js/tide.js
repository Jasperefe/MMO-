// The tide. Everything here is a plain function of time, so the picture (shader),
// the physics and, later, every other player all agree on where the water is.
import { clamp, smooth, lerp } from './core.js';

export const HI = 0, LO = -17, RMAX = 380;
export const PHASE = { high: 0, ebb: 1, low: 2, flood: 3 };
export const LEN = [130, 35, 165, 35];
export const CYCLE = LEN[0] + LEN[1] + LEN[2] + LEN[3];
const NAMES = ['high', 'ebb', 'low', 'flood'];

// Seconds since the returning wave passed a place. The front bulges a little, so it is not a perfect ring.
export function since(x, z, t) { const a = Math.atan2(z, x); return t - (1 - Math.min(Math.hypot(x, z) / RMAX, 1)) * 20 + .30 * Math.sin(a * 5 + 1) + .20 * Math.sin(a * 11 + 2) + .09 * Math.sin(a * 23); }
export function levelAt(x, z, phase, t) {
  if (phase === 0) return HI;
  if (phase === 2) return LO;
  if (phase === 1) return lerp(HI, LO, smooth(0, 1, (t - Math.min(Math.hypot(x, z) / RMAX, 1) * 9) / 22));
  const u = since(x, z, t), c = (u - .95) / .42;
  return lerp(LO, HI, .60 * smooth(0, .85, u) + .40 * smooth(.6, 13, u)) + 1.5 * Math.exp(-c * c); // a wall of water with a crest, then a slow fill
}

export class Tide {
  constructor() { this.time = 0; this.k = 0; this.speed = 1; this.held = false; this.update(0); }
  // Move the clock so that `phase` starts (or is `t` seconds in) right now
  set(phase, t = 0) { let s = 0; for (let i = 0; i < phase; i++) s += LEN[i]; this.time = s + t; this.update(0); }
  update(dt) {
    if (!this.held) { this.time += dt * this.speed; while (this.time >= CYCLE) { this.time -= CYCLE; this.k++; } }
    this.work();
  }
  // One number that only ever grows: whole turns of the tide plus the seconds into this one. Players share it to share the sea.
  get abs() { return this.k * CYCLE + this.time; }
  at(a) { this.k = Math.floor(a / CYCLE); this.time = a - this.k * CYCLE; this.work(); }
  work() {
    let t = this.time, p = 0;
    while (p < 3 && t >= LEN[p]) t -= LEN[p++];
    this.phase = p; this.t = t; this.name = NAMES[p]; this.left = LEN[p] - t;
    // 0 = bright day with the sea in, 1 = moonlit dusk with the sea out
    this.dusk = p === 0 ? 0 : p === 1 ? smooth(0, 30, t) : p === 2 ? 1 : 1 - smooth(6, 34, t);
    // how hard the moon is pulling, for its size, the rising water and the music
    this.pull = p === 0 ? 0 : p === 1 ? smooth(0, 16, t) : p === 2 ? 1 : 1 - smooth(0, 30, t);
  }
  // On a stage (the worlds after level 24) the water does what that stage says
  level(x, z) { return this.fix ? this.fix(x, z) : levelAt(x, z, this.phase, this.t); }
  // How fast the water is rising here, in metres a second. Large only at the wave front.
  rise(x, z) { return this.fix || this.phase !== 3 ? 0 : (levelAt(x, z, 3, this.t + .1) - levelAt(x, z, 3, this.t - .1)) / .2; }
  // Distance from the middle of the world to the returning wave
  get front() { return this.phase === 3 ? RMAX * (1 - this.t / 20) : this.phase === 0 ? 0 : RMAX; }
  // Seconds until the wave reaches a place, counted from anywhere in the sea-out phase
  arrives(x, z) { if (this.fix) return Infinity; const d = (1 - Math.min(Math.hypot(x, z) / RMAX, 1)) * 20; return this.phase === 2 ? this.left + d : this.phase === 3 ? d - this.t : Infinity; }
  // Part of the current half-cycle gone, for the dial
  get dial() { const p = this.phase; return p === 0 ? this.t / LEN[0] : p === 2 ? this.t / LEN[2] : clamp(this.t / LEN[p]); }
}

// The same maths for the graphics card
export const TIDE_GLSL = /* glsl */`
uniform vec2 uTide; // phase, seconds into it
uniform vec4 uStg; // on a stage: 1, and how high the water stands
float sinceAt(vec2 p,float dt){ float a=atan(p.y,p.x); return uTide.y+dt-(1.-min(length(p)/${RMAX.toFixed(1)},1.))*20.+.30*sin(a*5.+1.)+.20*sin(a*11.+2.)+.09*sin(a*23.); }
float tideAt(vec2 p, float dt){
  if(uStg.x>.5) return uStg.y;
  float ph=uTide.x, t=uTide.y+dt;
  if(ph<.5) return ${HI.toFixed(1)};
  if(ph<1.5) return mix(${HI.toFixed(1)},${LO.toFixed(1)},smoothstep(0.,1.,(t-min(length(p)/${RMAX.toFixed(1)},1.)*9.)/22.));
  if(ph<2.5) return ${LO.toFixed(1)};
  float u=sinceAt(p,dt), c=(u-.95)/.42;
  return mix(${LO.toFixed(1)},${HI.toFixed(1)},.60*smoothstep(0.,.85,u)+.40*smoothstep(.6,13.,u))+1.5*exp(-c*c);
}
`;

// Waves on top of the tide: direction x/z, wavenumber, height, speed
export const WAVES = [
  [.80, .60, .105, .30, 1.02], [-.45, .89, .17, .17, 1.31], [.96, -.28, .27, .09, 1.66],
  [-.70, -.71, .43, .05, 2.10], [.20, -.98, .062, .34, .78]];
export function waves(x, z, time, damping) {
  let y = 0;
  for (const [dx, dz, k, a, w] of WAVES) y += a * Math.sin((dx * x + dz * z) * k + time * w);
  return y * damping;
}
export const WAVES_GLSL = /* glsl */`
float wavesAt(vec2 p, float time){ return ${WAVES.map(([x, z, k, a, w]) => `${a.toFixed(3)}*sin(dot(p,vec2(${x.toFixed(3)},${z.toFixed(3)}))*${k.toFixed(4)}+time*${w.toFixed(3)})`).join('+')}; }
vec2 wavesSlope(vec2 p, float time){ return ${WAVES.map(([x, z, k, a, w]) => `vec2(${x.toFixed(3)},${z.toFixed(3)})*${(a * k).toFixed(5)}*cos(dot(p,vec2(${x.toFixed(3)},${z.toFixed(3)}))*${k.toFixed(4)}+time*${w.toFixed(3)})`).join('+')}; }
`;
