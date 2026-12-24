// Soft dark patches where feet meet the ground, so nobody seems to float. The one under the body stays below you in a jump and shows where you will land.
import * as THREE from 'three';
import { clamp } from './core.js';

const N = 72, _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3();
class Shade {
  constructor() {
    const g = new THREE.PlaneGeometry(2, 2); g.rotateX(-Math.PI / 2); this.dark = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); this.dark.setUsage(THREE.DynamicDrawUsage); g.setAttribute('dark', this.dark);
    const m = this.m = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4, vertexShader: 'attribute float dark; varying vec2 u; varying float d; void main(){ u=uv*2.-1.; d=dark; gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; varying float d; void main(){ float r=1.-min(dot(u,u),1.); gl_FragColor=vec4(.012,.018,.05,d*r*sqrt(r)); }' }), N);
    m.frustumCulled = false; m.count = 0; m.renderOrder = 1; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.n = 0;
  }
  begin() { this.n = 0; }
  // an oval on the ground: middle, which way it points, half length and half width, how dark, and how the ground slopes
  put(x, y, z, yaw, l, w, a, sx = 0, sz = 0) { if (this.n >= N || a < .02) return; const s = Math.sin(yaw), c = Math.cos(yaw); _z.set(s, s * sx + c * sz, c).normalize(); _x.set(c, c * sx - s * sz, -s).normalize(); _y.crossVectors(_z, _x).normalize(); _m.makeBasis(_x.multiplyScalar(w), _y, _z.multiplyScalar(l)); _m.setPosition(x, y + .012, z); this.m.setMatrixAt(this.n, _m); this.dark.array[this.n++] = a; }
  flush() { const m = this.m; m.count = this.n; m.visible = this.n > 0; m.instanceMatrix.needsUpdate = true; this.dark.needsUpdate = true; }
  // under somebody: a wide faint one below the body, and one for each foot that is down
  under(P, id, k, x, y, z, yaw, floor, near) {
    const g = floor(x, z, y + .5), h = y - g; if (!(h > -.4 && h < 11)) return; const e = .3; let sx = 0, sz = 0; if (near) { const a = floor(x + e, z, g + .5) - floor(x - e, z, g + .5), b = floor(x, z + e, g + .5) - floor(x, z - e, g + .5); if (Math.abs(a) < .75) sx = a / (2 * e); if (Math.abs(b) < .75) sz = b / (2 * e); }
    const up = clamp(h / 11); this.put(x, g, z, yaw, (.44 + h * .035) * k, (.40 + h * .035) * k, .60 * (1 - up), sx, sz); if (h > .5) return;
    for (const S of ['foot_l', 'foot_r']) { const f = id[S] * 3, q = id[S === 'foot_l' ? 'ball_l' : 'ball_r'] * 3, X = P.W[f], Y = P.W[f + 1], Z = P.W[f + 2], gy = g + (X - x) * sx + (Z - z) * sz, d = clamp(1 - (Y - gy - .10 * k) / .22); this.put((X + P.W[q]) / 2, gy, (Z + P.W[q + 2]) / 2, Math.atan2(P.W[q] - X, P.W[q + 2] - Z), .25 * k, .135 * k, .86 * d, sx, sz); }
  }
}
export const shade = new Shade();
