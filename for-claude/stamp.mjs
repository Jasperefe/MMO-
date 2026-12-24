// Run this after changing files in js/, style.css or config.js, before you push: node for-claude/stamp.mjs
// Every file gets a version number in its address, so a browser never mixes an old file with a new one. New files in js/ are added to the list.
import fs from 'fs'; import path from 'path'; import crypto from 'crypto'; import { fileURLToPath } from 'url';
const up = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), root = fs.existsSync(path.join(up, 'index.html')) ? up : path.join(up, 'game'), at = f => path.join(root, f), js = fs.readdirSync(at('js')).filter(f => f.endsWith('.js')).sort();
const h = crypto.createHash('sha1'); for (const f of js) h.update(fs.readFileSync(at('js/' + f))); h.update(fs.readFileSync(at('style.css'))); const V = h.digest('hex').slice(0, 8);
let s = fs.readFileSync(at('index.html'), 'utf8'); s = s.replace(/(<script type="importmap">)([\s\S]*?)(<\/script>)/, (_, a, m, z) => { const M = JSON.parse(m); for (const k in M.imports) if (k.startsWith('./js/')) delete M.imports[k]; for (const f of js) M.imports[`./js/${f}`] = `./js/${f}?v=${V}`; return a + JSON.stringify(M) + z; });
for (const [k, f] of [['href', 'style.css'], ['src', 'js/main.js'], ['src', 'config.js']]) { const r = new RegExp(`${k}="${f.replace(/[./]/g, '\\$&')}(\\?v=[0-9a-f]+)?"`); if (!r.test(s)) throw new Error('not found in index.html: ' + f); s = s.replace(r, `${k}="${f}?v=${V}"`); }
fs.writeFileSync(at('index.html'), s); console.log('version', V, 'for', js.length, 'files');
