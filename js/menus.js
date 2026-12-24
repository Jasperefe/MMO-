// The screens around the levels: what to do now, which button to press, the level list, and how it went.
import { UI, el, icon } from './ui.js';
import { CHAPTERS, LEVELS, EXTRA, TR, EX } from './levels.js';
import { clamp } from './core.js';

const time = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, star = (on, cls = '') => { const s = icon('star', 24); s.classList.add('st'); if (on) s.classList.add('on'); if (cls) s.classList.add(cls); return s; };
const LENS = { race: 10, wind: 11, deep: 18, bells: 20, salt: 23 };
export { LENS };

Object.assign(UI.prototype, {
  // ---- what to do now ----
  mission(o) {
    const M = this.h.mission, g = this.g; if (!o) { const n = g.levels?.top || 1; o = { n: 'Exploring', t: 'Choose a level', free: 1, dots: 0 }; } const k = JSON.stringify(o); if (k === this.shown.mi) return; const nw = this.shown.mt !== o.t; this.shown.mi = k; this.shown.mt = this.shown.gt = o.t; M.classList.toggle('free', !!o.free); M.classList.toggle('ok', !!o.ok);
    const top = el('small', '', o.n); if (o.dots > 1) top.append(el('span', 'dots', null, Array.from({ length: o.dots }, (_, i) => el('i', i < o.i ? 'on' : i === o.i ? 'now' : '')))); M.replaceChildren(el('div', 'tp', null, [top, !o.free && !o.ok && (this.ck = el('span', 'ck', ''))]), el('b', '', o.t)); if (o.c) M.lastChild.append(el('span', 'n', o.c)); if (o.s) M.append(el('p', '', o.s)); M.title = o.free ? 'Open the levels' : 'Show me the way (H)'; this.shown.ck = null; if (nw) { M.classList.remove('new'); void M.offsetWidth; M.classList.add('new'); }
  },
  // The clock beside it: how long so far, against the time for a star. Where time can run out, it says so when that gets close.
  clock() {
    const L = this.g.levels, R = L.run; if (!R || !this.ck || R.state !== 'go') return; if (R.D.score) { const t = `Best ${L.best(R.n)}`; if (this.shown.ck !== t) { this.shown.ck = t; this.ck.textContent = t; } return; } const all = L.left(), left = all != null && all < Math.max(31, R.D.limit < 100 ? 200 : 0) ? all : null, late = left == null && R.t > R.D.par, t = left != null ? `${time(Math.max(0, left))} left` : late ? time(R.t) : `${time(R.t)} / ${time(R.D.par)}`; if (this.shown.ck === t) return; this.shown.ck = t; this.ck.textContent = t; this.ck.classList.toggle('late', late); this.ck.classList.toggle('hot', left != null && left < 10); if (left != null && left < 10) this.g.audio.count(0); if (left != null && !R.warned && left > 20 && left < 31) { R.warned = 1; this.toast('Half a minute left', 'bad'); }
  },
  // ---- which button to press ----
  coach(c, k) {
    const E = this.h.coach, T = this.g.input.touch; for (const b of document.querySelectorAll('.want')) b.classList.remove('want'); document.body.dataset.coach = c && T ? c.show : ''; document.body.dataset.dir = c?.dir || ''; E.hidden = !c; if (!c) return; E.classList.remove('ok', 'go'); void E.offsetWidth; E.classList.add('go'); E.replaceChildren(...(T ? [] : c.k.map(q => (q.startsWith('or') ? el('span', 'or', q) : el('kbd', '', q)))), el('span', 'tx', T ? c.h : c.t)); if (T) { const b = c.show === 'stick' ? this.h.touch.querySelector('.stick') : this.tb[c.show]; b?.classList.add('want'); }
  },
  coachOk() { const E = this.h.coach; E.classList.add('ok'); E.prepend(icon('check', 26)); for (const b of document.querySelectorAll('.want')) b.classList.remove('want'); document.body.dataset.coach = ''; },
  // Leave a screen on purpose, with a pause for the site if it wants one
  async go(fn, rest = true) { this.onClose = null; this.close(); this.g.player.frozen = true; if (rest) await this.g.portal.rest(); fn(); },

  // ---- the level list ----
  levels(sel) {
    const g = this.g, L = g.levels, top = Math.min(L.top, LEVELS.length), cur = L.run?.n; let pick = sel || cur || top; const box = el('div', 'lv'), left = el('div', 'll'), right = el('div', 'lr');
    const tile = n => { const m = L.stars(n), lock = !L.open(n), b = el('button', (lock ? 'lock ' : '') + (m ? 'done ' : n === top ? 'next ' : '') + (n > EX ? 'extra' : '')); b.append(n > EX ? icon(EXTRA[n - EX - 1].icon, 30) : el('b', '', String(n > TR ? n - TR : n)), el('span', 'sts', null, [0, 1, 2].map(i => star(i < L.count(m))))); b.ariaLabel = `${L.title(n)}, ${L.def(n).name}${lock ? ', locked' : ''}`; b.onclick = () => { g.audio.click(); pick = n; show(); }; b.dataset.n = n; return b; };
    CHAPTERS.forEach((c, i) => { if (!c) return; const list = LEVELS.map((d, j) => [d, j + 1]).filter(([d]) => d.ch === i), ex = EXTRA.map((d, j) => [d, EX + j + 1]).filter(([d, n]) => d.ch === i && (L.open(n) || !d.hidden)); left.append(el('h3', '', c), el('div', 'tiles', null, list.concat(ex).map(([, n]) => tile(n)))); }); if (L.top > 24) { const t = L.st.tr || 1, from = Math.max(1, t - 9); left.append(el('h3', '', 'Moon Trials'), el('div', 'tiles', null, Array.from({ length: t - from + 1 }, (_, i) => tile(TR + from + i)))); }
    const show = () => {
      const D = L.def(pick), m = L.stars(pick), lock = !L.open(pick), best = L.st.done[pick]?.[1]; left.querySelectorAll('button').forEach(b => b.classList.toggle('sel', +b.dataset.n === pick)); const p = el('button', 'big', cur === pick ? 'Restart' : 'Play'); p.disabled = lock; p.onclick = () => this.start(pick);
      right.replaceChildren(...[el('small', '', L.title(pick)), el('h4', '', D.name), el('p', '', lock ? (D.need || `Finish level ${pick - 1} to open this one.`) : D.text), el('ul', '', null, (D.score ? D.score.map((v, i) => [`${v.toLocaleString('en')} points`, 1 << i]) : [['Finish', 1], [`In ${time(D.par)} or less`, 2], [D.star.t, 4]]).map(([t, b]) => el('li', '', null, [star(m & b), el('span', '', t)]))), best && el('p', 'best', D.score ? `Your best: ${L.best(pick)}` : `Your best: ${time(best)}`), p].filter(Boolean));
    }; box.append(left, right); this.open('levels', `Levels`, box); this.h.panel.querySelector('h2').append(el('span', 'tot', null, [star(1), `${L.sum()}`])); show(); left.querySelector('.sel')?.scrollIntoView({ block: 'center' });
  },
  start(n) { const g = this.g; if (g.mode === 'title') { this.onClose = null; this.close(); return g.play(n); } this.go(() => g.levels.play(n)); },

  // ---- how it went ----
  win(o) {
    const g = this.g, L = g.levels, B = (t, cls, f) => { const b = el('button', cls, t); b.onclick = f; return b; }, up = this.canBuy();
    const rows = o.score != null ? o.lim.map((v, i) => [1 << i, `${v.toLocaleString('en')} points`, '']) : [[1, 'Finished', time(o.t)], [2, `In ${time(o.par)} or less`, ''], [4, o.star.t, o.sv != null && !(o.m & 4) ? `${o.sv} of ${o.star.n}` : '']], have = o.m, body = [el('div', 'stars', null, [1, 2, 4].map((b, i) => { const s = star(have & b); s.style.setProperty('--d', `${.15 + i * .28}s`); return s; })), el('ul', 'res', null, rows.map(([b, t, v]) => el('li', have & b ? 'on' : '', null, [star(have & b), el('span', '', t), v && el('em', '', v)]))), el('div', 'pay', null, [icon('jar', 26), el('b', '', `+${o.pay}`), (o.gift || o.last) && el('span', 'gift', o.gift ? `New: ${o.gift}` : 'That is every level so far!')])].filter(Boolean);
    const acts = [o.next ? B(o.next > TR ? 'Moon Trials' : 'Next level', 'big', () => this.go(() => L.play(o.next))) : B('Again', 'big', () => this.go(() => L.play(o.n))), o.next && B('Again', 'quiet', () => this.go(() => L.play(o.n))), up && B('Upgrades', 'quiet up', () => { this.onClose = null; this.shop('up'); this.onClose = () => this.win({ ...o, again: 1 }); }), o.look && B('Change your look', 'quiet', () => { this.onClose = null; this.create(() => this.win({ ...o, again: 1 }), 1); }), B('Levels', 'quiet', () => { this.onClose = null; this.levels(o.next || o.n); this.onClose = () => this.win({ ...o, again: 1 }); })].filter(Boolean);
    this.open('win', o.score != null ? `${o.score.toLocaleString('en')} points` : o.name, body, el('div', 'acts', null, acts)); const P = this.h.panel.querySelector('.box'); P.classList.toggle('still', !!o.again); this.onClose = () => L.roam(); if (!o.again) [1, 2, 4].forEach((b, i) => have & b && setTimeout(() => { if (this.pan === 'win') g.audio.gate(i * 2 + 1); }, 260 + i * 280)); acts[0].focus({ preventScroll: true });
    const h = this.h.panel.querySelector('h2'); h.before(el('small', '', o.score != null ? `${o.name}: ${o.rec ? 'a new best!' : `best ${o.best}`}` : o.end || `${o.title} complete`));
  },
  lose(o) {
    const g = this.g, L = g.levels, B = (t, cls, f) => { const b = el('button', cls, t); b.onclick = f; return b; }; const again = B('Try again', 'big', () => this.go(() => L.play(o.n))); this.open('lose', o.title, [el('p', '', o.text), o.tip && el('p', '', o.tip), o.easier && el('p', 'ease', 'This try is a little easier: slower monsters and more time.')], el('div', 'acts', null, [again, B('Levels', 'quiet', () => { this.onClose = null; this.levels(o.n); this.onClose = () => this.lose(o); })])); this.onClose = () => L.roam(); again.focus({ preventScroll: true });
  },
  // ---- in the other worlds ----
  // A bar with a name: what is left of your boost, your breath, your ship
  meter(name, v = 0, lit = false) { const E = this.h.meter; if (!name) { if (!E.hidden) E.hidden = true; this.shown.mk = null; return; } if (this.shown.mk !== name) { this.shown.mk = name; E.hidden = false; E.querySelector('b').textContent = name; } const k = Math.round(v * 100); if (this.shown.mv !== k) { this.shown.mv = k; E.querySelector('i').style.width = k + '%'; } if (this.shown.ml !== lit) { this.shown.ml = lit; E.classList.toggle('lit', lit); this.tb.hit.classList.toggle('lit', lit); } },
  // Some worlds give a button another job
  names(o) { for (const [k, v] of [['hook', 'Hook'], ['jump', 'Jump'], ['hit', 'Hit'], ['dive', 'Dive']]) { this.tb[k].querySelector('b').textContent = o?.[k] || v; this.tb[k].classList.toggle('off', !!o && o[k] === null); } },
  // A word for something you just did
  pop(t, s) { const E = this.h.pop; E.replaceChildren(el('b', '', t), ...(s ? [el('span', '', s)] : [])); E.classList.remove('go'); void E.offsetWidth; E.classList.add('go'); },
  powers(L) { const E = this.h.powers, k = L.map(q => q[0]).join(); if (this.shown.pw !== k) { this.shown.pw = k; E.replaceChildren(...L.map(([n]) => el('div', 'pw ' + n, null, [icon(n, 26), el('i')]))); } L.forEach(([, v], i) => { E.children[i].style.setProperty('--v', v); }); },
  // Is there anything at Bram's table you can pay for?
  canBuy() { const s = this.g.save; return this.g.levels.top > 3 && this.cheap() <= s.bank; },
});
