// Film an intro: node for-claude/test/intro.mjs tag level secs every
import { level, save } from './lv.mjs'; import { bot } from './bot.mjs';
const [, , tag, n = '25', secs = '16', every = '1.6'] = process.argv; const b = await bot({ save: save(+n), w: 852, h: 393, opt: { q: 'high' } }); await b.ev(() => document.getElementById('play').click()); await b.p.waitForTimeout(500); await b.run(.05); await b.p.waitForTimeout(500);
let i = 0; for (let t = 0; t < +secs; t += +every) { await b.run(+every); await b.p.waitForTimeout(60); await b.shot(tag + ++i); } console.log(i, await b.ev(() => wsts.mode + ' ' + wsts.stage?.name)); await b.done();
