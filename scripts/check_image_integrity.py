#!/usr/bin/env python3
"""Check container headers, end markers, and byte lengths for raster images."""
from __future__ import annotations
import hashlib
import json
import pathlib
import struct
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
ALLOW = json.loads((ROOT / 'scripts/image-integrity-baseline.json').read_text())
EXTS = {'.jpg', '.jpeg', '.png', '.webp', '.gif'}
errors, warnings, checked = [], [], 0

def digest(path: pathlib.Path) -> str:
    h = hashlib.sha256()
    with path.open('rb') as f:
        for block in iter(lambda: f.read(1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()

def check(path: pathlib.Path):
    data = path.read_bytes()
    suffix = path.suffix.lower()
    if suffix in {'.jpg', '.jpeg'}:
        if len(data) < 4 or data[:2] != b'\xff\xd8' or not data.endswith(b'\xff\xd9'):
            return 'JPEG header or end marker is missing'
    elif suffix == '.png':
        if not data.startswith(b'\x89PNG\r\n\x1a\n') or not data.endswith(b'IEND\xaeB\x60\x82'):
            return 'PNG signature or IEND marker is missing'
    elif suffix == '.gif':
        if not data.startswith((b'GIF87a', b'GIF89a')) or not data.endswith(b';'):
            return 'GIF header or trailer is missing'
    elif suffix == '.webp':
        if len(data) < 12 or data[:4] != b'RIFF' or data[8:12] != b'WEBP':
            return 'WebP RIFF/WEBP header is missing'
        declared = struct.unpack('<I', data[4:8])[0] + 8
        if declared != len(data):
            return f'WebP RIFF size says {declared} bytes; file has {len(data)}'
    return None

for path in sorted((ROOT / 'images').rglob('*')):
    if not path.is_file() or path.suffix.lower() not in EXTS:
        continue
    checked += 1
    rel = path.relative_to(ROOT).as_posix()
    problem = check(path)
    if not problem:
        continue
    baseline = ALLOW.get(rel)
    sha = digest(path)
    if baseline and baseline['sha256'] == sha:
        warnings.append(f'{rel}: {problem} (known, unchanged; replacement pending)')
    else:
        errors.append(f'{rel}: {problem}' + (' (known filename changed; review baseline)' if baseline else ''))

print(f'Checked {checked} raster files; {len(warnings)} known pending issue(s); {len(errors)} new issue(s).')
for warning in warnings:
    print(f'WARNING: {warning}')
for error in errors:
    print(f'ERROR: {error}')
if errors:
    sys.exit(1)
