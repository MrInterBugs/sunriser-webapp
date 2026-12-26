#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-3.0-or-later
"""Check all 24 reviewed encodings against four local masters. No downloads or overwrites."""
import argparse
import hashlib
import io
import json
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]


def verify(data, entry):
    if len(data) != entry['bytes'] or hashlib.sha256(data).hexdigest() != entry['sha256']:
        raise ValueError('Mismatch for ' + entry.get('file', entry.get('title', 'image')))


def reproduce(masters):
    base = ROOT / 'assets/photo'
    for folder in ('', 'themes/planted', 'themes/reef', 'themes/sun'):
        record = json.loads((base / folder / 'manifest.json').read_text(encoding='utf-8'))
        source = record['original']
        raw = (masters / (source['sha256'] + '.jpg')).read_bytes()
        verify(raw, source)
        with Image.open(io.BytesIO(raw)) as image:
            photo = ImageOps.exif_transpose(image).convert('RGB')
        if photo.size != (source['width'], source['height']):
            raise ValueError('Unexpected master dimensions')
        for asset in record['assets']:
            crop = photo.crop(tuple(asset['source_crop']))
            size = asset['width'], asset['height']
            if crop.width < size[0] or crop.height < size[1]:
                raise ValueError('Upscaling is not permitted')
            frame = ImageOps.fit(crop, size, Image.Resampling.LANCZOS)
            kind = 'AVIF' if asset['file'].endswith('.avif') else 'WebP'
            result = io.BytesIO()
            frame.save(result, format=kind.upper(), **record['modifications'][kind])
            verify(result.getvalue(), asset)
            verify((ROOT / asset['path']).read_bytes(), asset)
            print(asset['sha256'], asset['file'])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('masters', type=Path, help='Directory containing each master as <sha256>.jpg')
    reproduce(parser.parse_args().masters)
