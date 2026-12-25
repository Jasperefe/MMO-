"""Makes the ZIP for GameDistribution (or any site that wants one): the whole game in one script, so it starts faster and also runs on phones from iOS 15.4.
Usage: python3 for-claude/make-zip.py . out.zip [game id]     Needs Node (it fetches esbuild by itself)."""
import hashlib, os, pathlib, re, shutil, subprocess, sys, tempfile, zipfile
src, out, gid = pathlib.Path(sys.argv[1]).resolve(), pathlib.Path(sys.argv[2]).resolve(), sys.argv[3] if len(sys.argv) > 3 else ''
assert not gid or re.fullmatch('[0-9a-f]{32}', gid), 'a game ID has 32 letters and digits'
esb = os.environ.get('ESBUILD', '').split() or ['npx', '--yes', 'esbuild@0.25.12']; T = pathlib.Path(tempfile.mkdtemp())
run = lambda *a: subprocess.run([*esb, *a, '--minify', '--target=safari15.4,ios15.4,chrome90,firefox92,edge90', '--log-level=warning'], check=True, cwd=T)
run(str(src / 'js/main.js'), '--bundle', '--format=esm', '--charset=utf8', '--legal-comments=eof', f'--alias:three={src / "lib/three.module.min.js"}', f'--outfile={T / "game.js"}')
run(str(src / 'style.css'), f'--outfile={T / "style.css"}')
V = hashlib.sha1((T / 'game.js').read_bytes() + (T / 'style.css').read_bytes()).hexdigest()[:8]; h = (src / 'index.html').read_text()
for a, b in [(r'<script type="importmap">.*?</script>\n?', ''), (r'src="js/main\.js[^"]*"', f'src="game.js?v={V}"'), (r'href="style\.css[^"]*"', f'href="style.css?v={V}"'), (r'src="config\.js[^"]*"', f'src="config.js?v={V}"'), (r'<link rel="manifest"[^>]*>\n?', '')]:
    h, n = re.subn(a, b, h, flags=re.S); assert n == 1, (a, n)
h = re.sub(r'<meta (property="og:|name="twitter:|name="(?:apple-)?mobile-web-app)[^>]*>\n', '', h); assert not re.search(r'https?://', h), 'the page points to another site'  # nothing that leads away
c = (src / 'config.js').read_text()
if gid: c, n = re.subn(r"gameDistribution: '[^']*'", f"gameDistribution: '{gid}'", c); assert n == 1
F = {'index.html': h, 'config.js': c, 'game.js': (T / 'game.js').read_bytes(), 'style.css': (T / 'style.css').read_bytes(), 'cast.json': (src / 'cast.json').read_bytes(), 'icon.svg': (src / 'icon.svg').read_bytes(), 'icon-180.png': (src / 'icon-180.png').read_bytes(), 'LICENSE-three.txt': (src / 'lib/LICENSE-three.txt').read_bytes()}
for d in ('art', 'fonts', 'sound'): F |= {f'{d}/{f.name}': f.read_bytes() for f in sorted((src / d).iterdir()) if f.suffix != '.txt'}
out.unlink(missing_ok=True)
with zipfile.ZipFile(out, 'w', zipfile.ZIP_DEFLATED, compresslevel=9) as z:
    for n, d in F.items(): z.writestr(n, d)
shutil.rmtree(T); print(out, out.stat().st_size // 1024, 'KB', len(F), 'files; script', len(F['game.js']) // 1024, 'KB; with a game ID' if gid else 'KB; no game ID')
