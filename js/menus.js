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
    const no = el('span', 'no', o.free ? null : String(o.no ?? '')), b = el('b', '', o.t), run = !o.free && !o.ok; if (o.free || o.icon) no.append(icon(o.icon || 'levels', 22)); else if (o.ok) no.replaceChildren(icon('check', 22)); if (o.dots > 1 && run) b.append(el('span', 'dots', null, Array.from({ length: o.dots }, (_, i) => el('i', i < o.i ? 'on' : i === o.i ? 'now' : '')))); if (o.c) b.append(el('span', 'n', o.c));
    if (nw || !this.wt) this.wt = el('i', 'wt'); this.wt.style.setProperty('--p', o.p || 0); M.replaceChildren(this.wt, no, el('span', 'tx', null, [b, o.s && el('p', '', o.s)]), ...(run ? [this.ck = el('span', 'ck', null, [el('b'), el('small')])] : [])); M.ariaLabel = `${o.n}: ${o.t} ${o.c || ''}`; M.title = o.free ? 'Open the levels' : 'Show me the way (H)'; this.shown.ck = null; if (nw) { M.classList.remove('new'); void M.offsetWidth; M.classList.add('new'); }
  },
  // The clock beside it: how long so far, against the time for a star. Where time can run out, it says so when that gets close.
  clock() {
    const L = this.g.levels, R = L.run; if (!R || !this.ck || R.state !== 'go') return; const put = (a, b, cls) => { const k = a + b; if (this.shown.ck === k) return; this.shown.ck = k; this.ck.firstChild.textContent = a; this.ck.lastChild.replaceChildren(...(b ? cls === 'st' ? [star(1), b] : [b] : [])); }; if (R.D.score) return put(L.best(R.n), 'your best'); const all = L.left(), left = all != null && all < Math.max(31, R.D.limit < 100 ? 200 : 0) ? all : null, late = left == null && R.t > R.D.par, t = left != null ? time(Math.max(0, left)) : time(R.t); if (this.shown.ckt === t && this.ck.firstChild.textContent) return; this.shown.ckt = t; put(t, left != null ? 'left' : time(R.D.par), left != null ? '' : 'st'); this.ck.classList.toggle('late', late); this.ck.classList.toggle('hot', left != null && left < 10); if (left != null && left < 10) this.g.audio.count(0); if (left != null && !R.warned && left > 20 && left < 31) { R.warned = 1; this.toast('Half a minute left', 'bad'); }
  },
  // ---- which button to press ----
  coach(c, k) {
    const E = this.h.coach, T = this.g.input.touch; for (const b of document.querySelectorAll('.want')) b.classList.remove('want'); document.body.dataset.coach = c && T ? c.show : ''; document.body.dataset.dir = c?.dir || ''; E.hidden = !c; if (!c) return; E.classList.remove('ok', 'go'); void E.offsetWidth; E.classList.add('go'); E.replaceChildren(...(T ? [] : c.k.map(q => (q.startsWith('or') ? el('span', 'or', q) : el('kbd', '', q)))), el('span', 'tx', T ? c.h : c.t)); if (T) { const b = c.show === 'stick' ? this.h.touch.querySelector('.stick') : this.tb[c.show]; b?.classList.add('want'); }
  },
  coachOk() { const E = this.h.coach; E.classList.add('ok'); E.prepend(icon('check', 26)); for (const b of document.querySelectorAll('.want')) b.classList.remove('want'); document.body.dataset.coach = ''; },
  // Leave a screen on purpose, with a pause for the site if it wants one
  async go(fn, rest = true) { const g = this.g; this.onClose = null; this.close(); g.player.frozen = true; if (rest && g.portal.on) { g.mode = 'menu'; g.input.on = false; await g.portal.rest(); g.mode = 'play'; g.input.on = true; g.input.end(); } fn(); },
  // The site is looking for an advert, and takes its time
  moment(v) { document.body.classList.toggle('moment', v); },
  // Out in the open there are no levels to end, so putting a screen away is the break
  leave() { const g = this.g; if (g.portal.on && g.mode === 'menu' && !g.levels.run && !this.onClose) return this.go(() => { g.player.frozen = false; }); this.close(); },
  // ---- adverts the player chooses to watch ----
  // The violet button. `fn` runs only when the advert was watched to the end.
  adBtn(fn, label = 'Watch an ad') { const b = el('button', 'adb'); b.append(icon('film', 24), el('span', '', label)); b.onclick = async () => { b.disabled = true; const r = await this.g.portal.reward(); if (!b.isConnected) return; b.disabled = false; if (r === 'paid') return fn(b); this.g.audio.lose(); const L = b.lastChild; L.textContent = r === 'left' ? 'Watch it to the end' : 'No ad right now'; clearTimeout(b.tm); b.tm = setTimeout(() => { L.textContent = label; }, 2600); }; return b; },
  offer(o) { return el('div', 'offer ' + o.ic, null, [icon(o.ic, 38), el('div', 'tx', null, [el('b', '', o.t), el('span', '', o.s)]), this.adBtn(async () => { this.onClose = null; this.close(); this.g.player.frozen = true; await this.ready(); o.fn(); })]); },
  // Moonglass for nothing, a few times a day
  freeGlass(k) { const g = this.g, d = new Date().toDateString(), q = g.save.ads?.d === d ? g.save.ads : { d, n: 0 }, left = 5 - q.n; if (!g.portal.ads || left < 1) return null; return this.adBtn(() => { g.save.ads = { d, n: q.n + 1 }; g.earn(75); this.shop(k); }, '+75 with an ad'); },
  gift() {
    const g = this.g, o = g.gift(); if (!o) return; const done = n => { g.takeGift(o, n); this.close(); g.relabel?.(); this.toast(`+${o.pay * n} moonglass`, 'good'); }, take = el('button', 'big', `Take ${o.pay}`); take.onclick = () => done(1);
    this.open('lose gifts', 'Daily gift', [el('div', 'pay', null, [icon('jar', 34), el('b', '', `+${o.pay}`), el('span', '', 'moonglass to buy better gear')]), el('p', '', `Day ${o.day}. Tomorrow you get ${o.next}.`)], el('div', 'acts', null, [take, g.portal.ads && this.adBtn(() => done(2), `Take ${o.pay * 2} with an ad`)].filter(Boolean))); take.focus({ preventScroll: true });
  },
  // After an advert: nothing moves until the player is back
  ready() { return new Promise(ok => { const b = el('button', 'big', 'Go on'); b.onclick = () => { this.g.audio.c?.resume?.(); this.close(); }; this.open('lose ready', 'Ready?', el('p', '', 'The game waits for you.'), el('div', 'acts', null, [b])); this.onClose = ok; b.focus({ preventScroll: true }); }); },

  // ---- the levels: a map for every world ----
  worlds() {
    const L = this.g.levels, W = [['The beach', 'w-home', c => c <= 2], ['The empty sea', 'w-deep', c => c > 2 && c < 7], ...CHAPTERS.map((c, i) => i > 7 && [c, ['w-surf', 'w-ice', 'w-flip', 'w-cave'][i - 8] || 'w-home', k => k === i]).filter(Boolean)].map(([name, pic, is]) => ({ name, pic, list: [...LEVELS.map((d, j) => [d, j + 1]), ...EXTRA.map((d, j) => [d, EX + j + 1]).filter(([d, n]) => L.open(n) || !d.hidden)].filter(([d]) => is(d.ch)).map(q => q[1]) }));
    if (L.top > 24) { const t = L.st.tr || 1, from = Math.max(1, t - 11); W.push({ name: 'Moon Trials', pic: 'start', list: Array.from({ length: t - from + 1 }, (_, i) => TR + from + i) }); } return W;
  },
  levels(sel) {
    const g = this.g, L = g.levels, top = Math.min(L.top, LEVELS.length), cur = L.run?.n, W = this.worlds(); let pick = sel || cur || (L.top > LEVELS.length && L.st.tr ? TR + L.st.tr : top), w = Math.max(0, W.findIndex(q => q.list.includes(pick)));
    const page = el('div', 'wp'), info = el('div', 'wi'), tabs = el('div', 'wt2'), arrow = (d, ic) => { const b = el('button', 'ar ' + ic, null, [icon(ic, 26)]); b.ariaLabel = d < 0 ? 'The world before' : 'The next world'; b.onclick = () => go(w + d); return b; }, prev = arrow(-1, 'left'), next = arrow(1, 'right'), pic = el('div', 'pic'); let trail = null; if (window.ResizeObserver) new ResizeObserver(() => trail?.()).observe(page);
    const spots = n => Array.from({ length: n }, (_, i) => [n === 1 ? 50 : 100 * i / (n - 1), 50 + Math.sin(i * 1.45 + .6) * 42 + Math.sin(i * .5) * 8]), ln = el('div', 'ln');
    const node = (n, [x, y]) => { const m = L.stars(n), open = L.open(n), ex = n > EX, D = L.def(n), b = el('button', `nd${m ? ' done' : ''}${!open ? ' lock' : ''}${n === top && L.top <= LEVELS.length ? ' next' : ''}${ex ? ' extra' : ''}${D.boss || D.boss2 || D.end1 ? ' boss' : ''}`); b.style.left = x + '%'; b.style.top = y + '%'; b.append(ex ? icon(open ? EXTRA[n - EX - 1].icon : 'lock', 26) : el('b', '', String(n > TR ? n - TR : n)), el('span', 'sts', null, [1, 2, 4].map(k => star(m & k)))); b.ariaLabel = `${L.title(n)}, ${D.name}${open ? `, ${L.count(m)} of 3 stars` : ', locked'}`; b.dataset.n = n; b.onclick = () => { g.audio.click(); if (pick === n && open && b.dataset.again) return this.start(n); pick = n; show(); b.dataset.again = 1; }; return b; };
    const draw = () => {
      const Q = W[w], S = spots(Q.list.length), done = Q.list.filter(n => n <= EX && L.stars(n)).length; pic.style.backgroundImage = `url(art/${Q.pic}.webp)`; ln.replaceChildren(document.createElement('div'), ...Q.list.map((n, i) => node(n, S[i]))); page.replaceChildren(pic, ln); trail = () => { const X = ln.clientWidth, Y = ln.clientHeight, q = S.map(([x, y]) => [x * X / 100, y * Y / 100]), to = k => q.slice(0, k).map(([x, y], i) => { if (!i) return `M${x} ${y}`; const [a, b] = q[i - 1], c = (x - a) * .5; return `C${a + c} ${b} ${x - c} ${y} ${x} ${y}`; }).join(''); ln.firstChild.innerHTML = `<svg aria-hidden="true"><path class="a" d="${to(q.length)}"/><path class="b" d="${done ? to(Math.min(done + 1, q.length)) : ''}"/></svg>`; }; trail();
      prev.disabled = !w; next.disabled = w === W.length - 1; const got = Q.list.reduce((t, n) => t + L.count(L.stars(n)), 0); const h = this.h.panel.querySelector('h2'); h.replaceChildren(el('span', '', Q.name), el('span', 'tot', null, [star(1), `${got} of ${Q.list.length * 3}`])); [...tabs.children].forEach((t, i) => t.classList.toggle('on', i === w));
    };
    const show = () => {
      const D = L.def(pick), m = L.stars(pick), lock = !L.open(pick), best = L.st.done[pick]?.[1]; page.querySelectorAll('.nd').forEach(b => { const on = +b.dataset.n === pick; b.classList.toggle('sel', on); if (!on) delete b.dataset.again; }); const p = el('button', 'big', cur === pick ? 'Restart' : 'Play'); if (lock) p.replaceChildren(icon('lock', 24)); p.ariaLabel = lock ? 'Locked' : p.textContent; p.disabled = lock; p.onclick = () => this.start(pick);
      info.replaceChildren(el('div', 'nm', null, [el('h4', '', D.name), el('p', '', lock ? (D.need || pick > TR ? 'Finish the trial before it to open this one.' : `Finish level ${pick - 1} to open this one.`) : D.text)]), el('ul', '', null, (D.score ? D.score.map((v, i) => [`${v.toLocaleString('en')} points`, 1 << i]) : [['Finish', 1], [`In ${time(D.par)}`, 2], [D.star.t, 4]]).map(([t, b]) => el('li', '', null, [star(m & b), el('span', '', t)]))), el('div', 'go', null, [p, best && el('small', '', `Best ${D.score ? L.best(pick) : time(best)}`)])); this.pickNow = pick;
    };
    const go = i => { if (i < 0 || i >= W.length || i === w) return; g.audio.click(); w = i; const Q = W[w]; if (!Q.list.includes(pick)) pick = Q.list.includes(cur) ? cur : Q.list.find(n => L.open(n) && !L.stars(n)) || Q.list[0]; draw(); show(); };
    W.forEach((q, i) => { const t = el('button', L.open(q.list[0]) ? '' : 'lock'); t.style.backgroundImage = `url(art/${q.pic}.webp)`; t.ariaLabel = q.name; t.onclick = () => go(i); if (!L.open(q.list[0])) t.append(icon('lock', 18)); tabs.append(t); });
    this.open('levels', '', [page, prev, next, info]); const box = this.h.panel.querySelector('.box'); box.querySelector('header').insertBefore(tabs, box.querySelector('.x')); draw(); show(); page.querySelector('.sel')?.focus({ preventScroll: true });
    let x0 = null; page.addEventListener('pointerdown', e => { x0 = e.clientX; }); page.addEventListener('pointerup', e => { if (x0 != null && Math.abs(e.clientX - x0) > 60) go(w + (e.clientX < x0 ? 1 : -1)); x0 = null; }); box.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.code]; if (!d) return; e.preventDefault(); e.stopPropagation(); const l = W[w].list, i = l.indexOf(pick) + d; if (i < 0 || i >= l.length) { const n = w + d; if (n < 0 || n >= W.length) return; go(n); pick = d > 0 ? W[w].list[0] : W[w].list.at(-1); } else pick = l[i]; show(); page.querySelector('.sel')?.focus({ preventScroll: true }); });
  },
  start(n) { const g = this.g; if (g.mode === 'title') { this.onClose = null; this.close(); return g.play(n); } this.go(() => g.levels.play(n)); },

  // ---- how it went ----
  win(o) {
    const g = this.g, L = g.levels, B = (t, cls, f) => { const b = el('button', cls, t); b.onclick = f; return b; }, up = this.canBuy();
    const rows = o.score != null ? o.lim.map((v, i) => [1 << i, `${v.toLocaleString('en')} points`, '']) : [[1, 'Finished', time(o.t)], [2, `In ${time(o.par)} or less`, ''], [4, o.star.t, o.sv != null && !(o.m & 4) ? `${o.sv} of ${o.star.n}` : '']], have = o.m, body = [el('div', 'stars', null, [1, 2, 4].map((b, i) => { const s = star(have & b); s.style.setProperty('--d', `${.15 + i * .28}s`); return s; })), el('ul', 'res', null, rows.map(([b, t, v]) => el('li', have & b ? 'on' : '', null, [star(have & b), el('span', '', t), v && el('em', '', v)]))), el('div', 'pay', null, [icon('jar', 26), el('b', '', `+${o.pay}`), (o.gift || o.last) && el('span', 'gift', o.gift ? `New: ${o.gift}` : 'That is every level so far!'), o.dbl ? el('span', 'dbl', 'Doubled') : g.portal.ads && this.adBtn(b => { g.earn(o.pay); o.pay *= 2; o.dbl = 1; const P = b.parentNode, n = P.querySelector('b'); n.textContent = `+${o.pay}`; n.classList.add('pop'); b.replaceWith(el('span', 'dbl', 'Doubled')); }, 'Double it with an ad')])].filter(Boolean);
    const acts = [o.next ? B(o.next > TR ? 'Moon Trials' : 'Next level', 'big', () => this.go(() => L.play(o.next))) : B('Again', 'big', () => this.go(() => L.play(o.n))), o.next && B('Again', 'quiet', () => this.go(() => L.play(o.n))), up && B('Upgrades', 'quiet up', () => { this.onClose = null; this.shop('up'); this.onClose = () => this.win({ ...o, again: 1 }); }), o.look && B('Change your look', 'quiet', () => { this.onClose = null; this.create(() => this.win({ ...o, again: 1 }), 1); }), B('Levels', 'quiet', () => { this.onClose = null; this.levels(o.next || o.n); this.onClose = () => this.win({ ...o, again: 1 }); })].filter(Boolean);
    this.open('win', o.score != null ? `${o.score.toLocaleString('en')} points` : o.name, body, el('div', 'acts', null, acts)); const P = this.h.panel.querySelector('.box'); P.classList.toggle('still', !!o.again); this.onClose = () => this.go(() => L.roam()); if (!o.again) [1, 2, 4].forEach((b, i) => have & b && setTimeout(() => { if (this.pan === 'win') g.audio.gate(i * 2 + 1); }, 260 + i * 280)); acts[0].focus({ preventScroll: true });
    const h = this.h.panel.querySelector('h2'); h.prepend(el('small', '', o.score != null ? `${o.name}: ${o.rec ? 'a new best!' : `best ${o.best}`}` : o.end || `${o.title} complete`));
  },
  lose(o) {
    const g = this.g, L = g.levels, B = (t, cls, f) => { const b = el('button', cls, t); b.onclick = f; return b; }; const again = B('Try again', 'big', () => this.go(() => L.play(o.n))); this.open('lose', o.title, [el('p', '', o.text), o.tip && !o.offer && el('p', '', o.tip), o.easier && el('p', 'ease', 'This try is a little easier: slower monsters and more time.'), o.offer && this.offer(o.offer)], el('div', 'acts', null, o.done ? [B('No thanks', 'quiet', () => this.close())] : [again, B('Levels', 'quiet', () => { this.onClose = null; this.levels(o.n); this.onClose = () => this.lose(o); })])); this.onClose = o.done || (() => this.go(() => L.roam())); again.focus({ preventScroll: true });
  },
  // ---- in the other worlds ----
  // A bar with a name: what is left of your boost, your breath, your ship
  meter(name, v = 0, lit = false) { const E = this.h.meter; if (!name) { if (!E.hidden) E.hidden = true; this.shown.mk = null; return; } if (this.shown.mk !== name) { this.shown.mk = name; E.hidden = false; E.querySelector('b').textContent = name; } const k = Math.round(v * 100); if (this.shown.mv !== k) { this.shown.mv = k; E.querySelector('i').style.width = k + '%'; } if (this.shown.ml !== lit) { this.shown.ml = lit; E.classList.toggle('lit', lit); this.tb.hit.classList.toggle('lit', lit); } },
  // Some worlds give a button another job
  names(o) { for (const [k, v] of [['hook', 'Hook'], ['jump', 'Jump'], ['hit', 'Hit'], ['dive', 'Dive']]) { const B = this.tb[k], t = o?.[k] || v, n = { Boost: 'boost', Duck: 'duck', Bell: 'bell2', Cape: 'cape' }[t] || k; B.querySelector('b').textContent = t; if (B.dataset.i !== n) { B.dataset.i = n; B.querySelector('.ic').replaceWith(icon(n, 30)); } B.classList.toggle('off', !!o && o[k] === null); } },
  // A word for something you just did
  pop(t, s) { const E = this.h.pop; E.replaceChildren(el('b', '', t), ...(s ? [el('span', '', s)] : [])); E.classList.remove('go'); void E.offsetWidth; E.classList.add('go'); },
  powers(L) { const E = this.h.powers, k = L.map(q => q[0]).join(); if (this.shown.pw !== k) { this.shown.pw = k; E.replaceChildren(...L.map(([n]) => el('div', 'pw ' + n, null, [icon(n, 26), el('i')]))); } L.forEach(([, v], i) => { E.children[i].style.setProperty('--v', v); }); },
  // Is there anything at Bram's table you can pay for?
  canBuy() { const s = this.g.save; return this.g.levels.top > 3 && this.cheap() <= s.bank; },
});
