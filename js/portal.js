// Sites that host the game may want an advert between levels. Nothing here does anything without an ID: it comes from config.js, or, on GameDistribution, from the address the game runs at.
const HOST = /(^|\.)gamedistribution\.com$/;
const own = () => { if (!HOST.test(location.hostname)) return ''; let r = ''; try { if (HOST.test(new URL(document.referrer).hostname)) r = document.referrer; } catch { /* nobody sent us */ } for (const u of [location.pathname, r, location.search]) { const m = /(?:^|[^0-9a-f])([0-9a-f]{32})(?![0-9a-f])/i.exec(u); if (m) return m[1]; } return ''; };
export class Portal {
  constructor(g) {
    this.g = g; const id = window.GAME_SITE?.gameDistribution || own(); if (!id) return; this.on = true; this.id = id;
    window.GD_OPTIONS = { gameId: id, onEvent: e => { if (e.name === 'SDK_GAME_PAUSE') this.hold(true); if (e.name === 'SDK_GAME_START') this.hold(false); if (e.name === 'SDK_REWARDED_WATCH_COMPLETE') this.seen = true; } };
    if (document.getElementById('gamedistribution-jssdk')) return; const s = document.createElement('script'); s.id = 'gamedistribution-jssdk'; s.src = 'https://html5.api.gamedistribution.com/main.min.js'; s.onerror = () => { this.none = true; }; document.head.append(s);
  }
  // While an advert plays the game stands still and is silent. One that comes late, in the middle of a level, leaves the player at the pause screen.
  hold(v) {
    if (!v && !this.playing) return; this.playing = v; clearInterval(this.watch); this.g.wait('ad', v); if (v) { this.began = true; let n = 0; this.watch = setInterval(() => { if (!document.hidden && ++n > 300) this.hold(false); }, 1000); return; } // five minutes in sight and still no end: the site forgot to tell us
    if (!this.asking && this.g.mode === 'play') this.g.act('menu');
  }
  // Can somebody be offered something for watching an advert?
  get ads() { return !!this.on && !this.none && typeof window.gdsdk?.showAd === 'function'; }
  // An advert the player chose to watch: 'paid' when it was watched to the end, 'left' when it was closed early, 'none' when there was nothing to show
  async reward() {
    if (!this.ads || this.asking) return 'none'; const t0 = performance.now(), t = () => performance.now() - t0, nap = (n = 80) => new Promise(r => setTimeout(r, n)), ui = this.g.ui; let done = false; this.asking = true; this.began = this.seen = false; const slow = setTimeout(() => ui.moment(true), 300);
    (async () => { try { await window.gdsdk.showAd('rewarded'); } catch { /* nothing to show */ } done = true; })();
    while (!done && !(this.began && !this.playing) && (this.playing || t() < 12000)) await nap(); for (let i = 0; i < 8 && this.began && !this.seen; i++) await nap(100); // the good word may come a moment after the end
    clearTimeout(slow); ui.moment(false); this.hold(false); this.asking = false; if (this.seen) this.last = performance.now(); return this.seen ? 'paid' : this.began ? 'left' : 'none';
  }
  // A break between two levels. The site decides whether there is anything to show; the game never waits long for an answer. After an advert nothing moves until the player says so.
  async rest() {
    if (!this.on || this.asking || performance.now() - (this.last ?? -1e9) < 60000) return; /* somebody who just chose to watch one is left alone for a minute */ const t0 = performance.now(), t = () => performance.now() - t0, nap = () => new Promise(r => setTimeout(r, 80)), ui = this.g.ui; let done = false; this.asking = true; this.began = false; const slow = setTimeout(() => ui.moment(true), 500);
    while (!window.gdsdk?.showAd && !this.none && t() < 4000) await nap(); // a slow line may still be bringing the script
    (async () => { try { await window.gdsdk.showAd(); } catch { /* no script, no advert, or too soon after the last one */ } done = true; })();
    while (!done && !(this.began && !this.playing) && (this.playing || t() < 8000)) await nap();
    clearTimeout(slow); ui.moment(false); this.hold(false); this.asking = false; if (this.began) await ui.ready();
  }
}
