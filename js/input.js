// Keyboard, mouse, touch and gamepad, all turned into the same few actions.
import { clamp } from './core.js';

const KEYS = { Space: 'jump', KeyF: 'hook', KeyQ: 'hit', KeyE: 'use', KeyC: 'dive', ControlLeft: 'dive', KeyB: 'build', KeyM: 'map', KeyJ: 'journal', KeyL: 'levels', KeyG: 'emote', KeyO: 'people', Escape: 'menu', KeyP: 'menu', KeyR: 'turn', KeyX: 'remove', KeyH: 'help' };
// Does something under the pointer or the focus scroll by itself?
const rolls = e => { for (let q = e.target; q?.parentElement && q !== document.body; q = q.parentElement) if (q.scrollHeight > q.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(q).overflowY)) return true; return false; };
const MOVE = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
export class Input {
  constructor(el) {
    this.el = el; this.keys = new Set(); this.down = {}; this.hit = {}; this.up = {}; this.lx = 0; this.ly = 0; this.zoom = 0; this.stick = [0, 0]; this.pad = [0, 0]; this.touch = matchMedia('(pointer: coarse)').matches; this.on = false; this.locked = false; this.sens = 1; this.lastLook = 0; this.noLock = false; this.any = null; this.padOn = false;
    addEventListener('keydown', e => { if (e.target.closest?.('input,textarea,select')) return; if (e.code === 'Tab') return; const a = KEYS[e.code]; if (this.on && (a || MOVE[e.code]) && !e.metaKey && !e.altKey && !(e.ctrlKey && e.code !== 'ControlLeft')) e.preventDefault(); else if (/^(Arrow|Page|Home|End|Space)/.test(e.code) && !(e.code === 'Space' && e.target.closest?.('button')) && !rolls(e)) e.preventDefault(); if (e.repeat) return; this.keys.add(e.code); if (a) this.press(a); if (/^Digit\d$/.test(e.code)) this.press('n' + e.code[5]); this.any?.('key'); });
    addEventListener('keyup', e => { this.keys.delete(e.code); const a = KEYS[e.code]; if (a) this.release(a); });
    addEventListener('blur', () => { this.keys.clear(); for (const k in this.down) this.release(k); this.stick = [0, 0]; });
    let drag = null;
    el.addEventListener('pointerdown', e => {
      if (e.pointerType === 'touch' || !this.on) return; this.any?.('mouse'); this.hit.tap = true;
      if (this.locked) { this.press(e.button === 2 ? 'hit' : 'hook'); return; }
      drag = { x: e.clientX, y: e.clientY, m: 0, b: e.button, t: e.timeStamp }; el.setPointerCapture?.(e.pointerId);
      this.grab(true);
    });
    addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; if (this.locked) this.look(e.movementX, e.movementY); else if (drag) { const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.x = e.clientX; drag.y = e.clientY; drag.m += Math.abs(dx) + Math.abs(dy); this.look(dx * 1.5, dy * 1.5); } });
    addEventListener('pointerup', e => { if (e.pointerType === 'touch') return; if (this.locked) { this.release('hook'); this.release('hit'); } else if (drag) { if (drag.m < 6 && e.timeStamp - drag.t < 400 && this.on) { const a = drag.b === 2 ? 'hit' : 'hook'; this.press(a); setTimeout(() => this.release(a), 60); } drag = null; } });
    el.addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('wheel', e => { if (!rolls(e)) e.preventDefault(); }, { passive: false }); // the page around the game stays where it is
    el.addEventListener('wheel', e => { if (this.on) { e.preventDefault(); this.zoom += Math.sign(e.deltaY); } }, { passive: false });
    document.addEventListener('pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === el; if (this.locked) this.ever = true; if (was && !this.locked) this.unlocked?.(); });
    document.addEventListener('pointerlockerror', () => { if (this.asked && !this.ever) this.noLock = true; });
  }
  // Take the mouse, so moving it turns the view. Browsers only allow this from a click, and some pages never may: then dragging does the same job.
  grab(click) { if (this.noLock || this.touch || this.locked) return; const no = () => { if (click && !this.ever) this.noLock = true; }; this.asked = !!click; try { this.el.requestPointerLock()?.catch?.(no); } catch { no(); } }
  look(dx, dy) { const m = 260; this.lx += clamp(dx, -m, m) * .0024 * this.sens; this.ly += clamp(dy, -m, m) * .0021 * this.sens; this.lastLook = performance.now(); }
  press(a) { if (!this.down[a]) this.hit[a] = true; this.down[a] = true; }
  release(a) { if (this.down[a]) this.up[a] = true; this.down[a] = false; }
  // read once per frame
  move() { let x = this.stick[0] + this.pad[0], y = this.stick[1] + this.pad[1]; for (const k of this.keys) { const m = MOVE[k]; if (m) { x += m[0]; y += m[1]; } } const l = Math.hypot(x, y); return l > 1 ? [x / l, y / l] : [x, y]; }
  took(a) { const h = this.hit[a]; this.hit[a] = false; return !!h; }
  held(a) { return !!this.down[a]; }
  end() { this.hit = {}; this.up = {}; this.lx = this.ly = 0; this.zoom = 0; }
  poll(dt) {
    const g = navigator.getGamepads?.()[0] || [...(navigator.getGamepads?.() || [])].find(Boolean); if (!g) { this.pad = [0, 0]; return; }
    const dz = v => (Math.abs(v) < .16 ? 0 : (v - Math.sign(v) * .16) / .84); this.pad = [dz(g.axes[0] || 0), -dz(g.axes[1] || 0)]; const rx = dz(g.axes[2] || 0), ry = dz(g.axes[3] || 0); if (rx || ry) { this.lx += rx * 2.9 * dt * this.sens; this.ly += ry * 2.0 * dt * this.sens; this.lastLook = performance.now(); }
    const B = { 0: 'jump', 1: 'dive', 2: 'hit', 3: 'use', 7: 'hook', 5: 'hook', 4: 'emote', 8: 'map', 9: 'menu', 12: 'build', 13: 'journal', 14: 'turn', 15: 'remove' }; this._b ||= {}; g.buttons.forEach((b, i) => { const a = B[i]; if (!a) return; if (b.pressed && !this._b[i]) { this.press(a); this.any?.('pad'); } if (!b.pressed && this._b[i]) this.release(a); this._b[i] = b.pressed; });
  }
}
