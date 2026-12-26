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


def omit_profile(data):
    # The pinned encoder automatically carries an input ICC profile into AVIF.
    # Clearing it before encoding changes the AV1 sequence header. Remove only
    # the redundant profile property from this known single-image container.
    if b'colrprof' not in data:
        return data
    profile = data.index(b'colrprof') - 4
    length = int.from_bytes(data[profile:profile+4], 'big')
    media = data.index(b'mdat') - 4
    associations = data.index(b'ipma') + 14
    offset = data.index(b'iloc') + 18

    def number(n):
        return n.to_bytes(4, 'big')

    if (profile != 225 or length != 3156 or data[profile+length+4:profile+length+12] != b'colrnclx'
            or data[associations:media] != bytes([5, 1, 2, 0x83, 4, 5])
            or data[offset:offset+4] != number(media+8)):
        raise ValueError('Unexpected AVIF layout. Check encoder versions.')
    result = bytearray(data)
    # NCLX moves from property five to four. Drop its old index and adjust
    # the four containing box lengths and the single encoded image offset.
    result[associations] = 4
    del result[media-1]
    result[offset:offset+4] = number(media+8-length-1)
    for box, delta in ((b'meta', length+1), (b'iprp', length+1),
                       (b'ipco', length), (b'ipma', 1)):
        start = data.index(box)-4
        size = int.from_bytes(data[start:start+4], 'big')
        result[start:start+4] = number(size-delta)
    del result[profile:profile+length]
    if result[result.index(b'mdat')-4:] != data[media:]:
        raise ValueError('Encoded picture changed')
    return bytes(result)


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
            data = result.getvalue()
            verify(omit_profile(data) if kind == 'AVIF' else data, asset)
            verify((ROOT / asset['path']).read_bytes(), asset)
            print(asset['sha256'], asset['file'])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('masters', type=Path, help='Directory containing each master as <sha256>.jpg')
    reproduce(parser.parse_args().masters)
