"""Copy the files the game needs into publish/ (for GitHub Pages; see PUBLISH.md).

    python publish.py
"""
import shutil
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = HERE / 'publish'
FILES = ['index.html', 'audio.js', 'levels.json', 'raftparts.json', 'manifest.webmanifest', 'sw.js',
         'title-art/title.json', 'raft-drafts/game.json']
FOLDERS = ['vendor', 'icons']

if OUT.exists():
    shutil.rmtree(OUT)
for f in FILES:
    (OUT / f).parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(HERE / f, OUT / f)
for d in FOLDERS:
    shutil.copytree(HERE / d, OUT / d)
n = sum(1 for p in OUT.rglob('*') if p.is_file())
size = sum(p.stat().st_size for p in OUT.rglob('*') if p.is_file())
print(f'{n} files, {size / 1e6:.1f} MB in {OUT}')
