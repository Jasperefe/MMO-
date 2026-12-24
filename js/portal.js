// Sites that host the game may want an advert between levels. Nothing here does anything until config.js holds an ID.
export class Portal {
  constructor(g) {
    this.g = g; const id = window.GAME_SITE?.gameDistribution; if (!id) return; this.on = true;
    window.GD_OPTIONS = { gameId: id, onEvent: e => { if (e.name === 'SDK_GAME_PAUSE') this.hold(true); if (e.name === 'SDK_GAME_START') this.hold(false); } };
    if (!document.getElementById('gamedistribution-jssdk')) { const s = document.createElement('script'); s.id = 'gamedistribution-jssdk'; s.src = 'https://html5.api.gamedistribution.com/main.min.js'; document.head.append(s); }
  }
  // While an advert plays the game stands still and is silent
  hold(v) { this.playing = v; if (v) this.began = true; this.g.wait('ad', v); }
  // A break between two levels. The site decides whether there is anything to show; the game never waits long for an answer.
  async rest() {
    const q = window.gdsdk; if (!this.on || typeof q?.showAd !== 'function') return; let done = false; this.began = false; const t0 = performance.now(), t = () => performance.now() - t0;
    (async () => { try { await q.showAd(); } catch { } done = true; })(); while (!done && !(this.began && !this.playing) && (this.playing ? t() < 120000 : t() < 5000)) await new Promise(r => setTimeout(r, 80)); this.hold(false);
  }
}
