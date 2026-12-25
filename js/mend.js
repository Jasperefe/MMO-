// "Something wrong?" in the pause menu: four things that can go wrong, and a button that mends each of them on the spot.
// Nothing is written down and nothing is sent to anybody. Below it, the page that says whose recordings you hear.
import { UI, el, icon } from './ui.js';

// Stuck: back to a place where you could walk a moment ago. Asked again soon after: back to where this level began.
function free(g) {
  const p = g.player, L = g.levels, R = L.run, S = g.stage, P = p.pos, again = g.time - (g.freed ?? -99) < 45; g.freed = g.time; g.hook.end(); g.input.end();
  if (R && (S && !S.lift || g.race.on || g.pearl.on)) return L.play(R.n); /* a ride only knows one way: begin it again */ if (g.race.on) return g.race.quit(); if (S?.fadeUp) return;
  const dry = q => S || g.tide.level(q.x, q.z) < q.y + .4, was = again ? null : p.trail.filter(q => Math.hypot(q.x - P.x, q.z - P.z) > 4 && dry(q)).pop(), s = R ? L.at0 : null, to = was || (s ? { x: s.x, y: s.y, z: s.z, yaw: p.yaw } : { x: 5, z: 137, yaw: 0 });
  if (S) { g.dismount(true); return S.lift(to); } g.fadeDo(() => { g.dismount(true); p.place(to.x, to.z, to.yaw, to.y); p.breath = 1; p.inv = 2; });
}
// Slow: one step lighter, and it stays that way until the player chooses something else
function lighter(g) { const o = g.opt, to = { high: 'med', med: 'low' }[o.q === 'auto' ? g.qn : o.q]; if (!to) return 'It is as light as it can be. Closing other apps helps too'; o.q = to; g.saveOpt(); g.setQuality(); return 'Done. The picture is lighter now'; }
// Silent: everything on again, on a fresh start of the sound itself
function loud(g) { const o = g.opt, a = g.audio; if (o.sfx < .2) o.sfx = .9; if (o.music < .2) o.music = .7; g.saveOpt(); a.vol.sfx = o.sfx; a.vol.music = o.music; a.revive(); setTimeout(() => a.win(1), 350); return 'You should hear bells now. If not, turn up your volume'; }

Object.assign(UI.prototype, {
  wrong() {
    const g = this.g, T = g.mode === 'title', mend = (ic, t, s, fn) => { const sub = el('span', '', s), b = el('button', 'mend', null, [icon(ic, 30), el('div', 'tx', null, [el('b', '', t), sub])]); b.onclick = () => { g.audio.click(); const r = fn(); if (r) { sub.textContent = r; b.classList.add('ok'); } }; return b; };
    this.open('wrong', 'Something wrong?', el('div', 'mends', null, [
      !T && mend('ring', 'I am stuck', 'Puts you back on safe ground', () => { this.onClose = null; this.close(); free(g); }),
      mend('speed', 'It is slow', 'Makes the picture lighter', () => lighter(g)), mend('sound', 'I hear nothing', 'Turns the sound on again', () => loud(g)),
      mend('turn', 'It looks wrong', 'Loads the game again. Nothing is lost', () => { g.dirty = true; g.flush(); try { sessionStorage.removeItem('wsts-load'); } catch { /* fine */ } location.reload(); return 'One moment'; }),
    ]));
  },
  credits() {
    const P = (h, ...L) => el('div', '', null, [el('h3', '', h), ...L.map(t => el('p', '', t))]);
    this.open('credits', 'Credits', el('div', 'thanks', null, [
      P('Music', 'Written for this game and played on recorded instruments: VSCO 2 Community Edition by Versilian Studios, recorded by Sam Gossner and Simon Dalzell (Ivy Audio).'),
      P('Sounds', 'Kenney, qubodup, rubberduck, Rango Mango, isaiah658, IgnasD, Vehicle, jcpmcdonald, BMacZero and themightyglider, through OpenGameArt.'),
      P('People', 'Body shapes by MakeHuman, moves by Mesh2Motion.'), P('Tools', '3D with three.js. Letters: Bagel Fat One and Rubik.'),
    ]));
  },
});
