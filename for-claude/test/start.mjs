// The still behind the loading screen: node for-claude/test/start.mjs out.png w h (keep it 3 to 1)
import { bot } from './bot.mjs';
const [, , out = 'shots/start.png', w = '2592', h = '864'] = process.argv; const b = await bot({ w: +w, h: +h, opt: { q: 'high' } }); console.log(await b.ev(() => { document.getElementById('title').style.display = 'none'; const g = wsts; for (let k = 0; k < 40; k++) g.step(1 / 30); g.titleT = -1 / 60; g.step(1 / 60); g.draw(.016); return [g.mode, g.px, g.qn, g.titleT]; })); await b.p.screenshot({ path: out }); await b.done();
