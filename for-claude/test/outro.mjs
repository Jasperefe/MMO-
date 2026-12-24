// Film an ending: node for-claude/test/outro.mjs tag level secs every
import { level } from './lv.mjs';
const [, , tag, n = '74', secs = '23', every = '1.5'] = process.argv; const b = await level(+n, { w: 852, h: 393, opt: { q: 'high' } }); await b.begin(); await b.ev(() => { const g = wsts, R = g.levels.run; g.mode = 'play'; g.rig.release(); document.body.classList.remove('cine'); R.i = R.D.goals.length; g.levels.win(); }); await b.run(1.2); await b.p.waitForTimeout(700);
let i = 0; for (let t = 0; t < +secs; t += +every) { await b.run(+every); await b.p.waitForTimeout(60); await b.shot(tag + ++i); } await b.run(1); await b.p.waitForTimeout(1500); await b.shot(tag + ++i); console.log(i, await b.ev(() => wsts.mode + ' ' + wsts.stage?.name + ' ' + wsts.ui.pan)); await b.done();
