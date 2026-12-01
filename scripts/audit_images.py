#!/usr/bin/env python3
"""Inventory public images, file sizes, large assets, and exact duplicates."""
from __future__ import annotations
import hashlib
import pathlib
from collections import Counter, defaultdict

ROOT = pathlib.Path(__file__).resolve().parents[1]
IMAGE_ROOT = ROOT / 'images'
RASTER = {'.png', '.jpg', '.jpeg', '.webp', '.avif', '.gif'}
IMAGE_EXTS = RASTER | {'.svg'}
FILES = [p for p in IMAGE_ROOT.rglob('*') if p.is_file() and p.suffix.lower() in IMAGE_EXTS]
counts, totals = Counter(), Counter()
hashes = defaultdict(list)
for path in FILES:
    ext = path.suffix.lower().lstrip('.')
    size = path.stat().st_size
    counts[ext] += 1
    totals[ext] += size
    hashes[hashlib.sha256(path.read_bytes()).hexdigest()].append(path.relative_to(ROOT).as_posix())

print(f'Image assets: {len(FILES)} total ({sum(p.suffix.lower() in RASTER for p in FILES)} raster, {sum(p.suffix.lower() == ".svg" for p in FILES)} SVG)')
for ext in sorted(counts):
    print(f'{ext:>5}: {counts[ext]:>4} files, {totals[ext] / 1024 / 1024:8.2f} MiB')
print(f'TOTAL: {sum(totals.values()) / 1024 / 1024:.2f} MiB')
print('\nLargest 15 raster assets:')
for path in sorted(FILES, key=lambda p: p.stat().st_size, reverse=True)[:15]:
    print(f'{path.stat().st_size / 1024:8.1f} KiB  {path.relative_to(ROOT).as_posix()}')
duplicates = [items for items in hashes.values() if len(items) > 1]
print('\nExact duplicate groups:')
if not duplicates:
    print('none')
for group in duplicates:
    print('  ' + ' = '.join(group))
