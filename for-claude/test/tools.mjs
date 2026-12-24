// Where things are: the game, the browser and the picture library
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const up = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'); export const root = process.env.GAME || (fs.existsSync(path.join(up, 'index.html')) ? up : path.join(up, 'game')); fs.mkdirSync(path.join(root, 'shots'), { recursive: true });
const from = [path.join(root, 'package.json'), import.meta.url, '/opt/npm-tools/node_modules/']; export const require = name => { for (const f of from) try { return createRequire(f)(name); } catch { } throw new Error(`Please install ${name}: npm i playwright sharp`); };
export const chrome = process.env.CHROME || (fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined);
