# SPDX-License-Identifier: GPL-3.0-or-later
# Copyright (C) 2026 Aedan Lawrence (original contributions). See LICENSE and LICENSING.md.
"""Regenerate the embedded Manrope subset and src/ui/font.css (development host only).

Requires fontTools and brotli, for example in a throwaway virtualenv:
  python3 -m venv /tmp/font-venv && /tmp/font-venv/bin/pip install fonttools==4.67.0 brotli==1.2.1
  /tmp/font-venv/bin/python scripts/subset-font.py

The subset keeps the variable weight axis, hinting and layout features. It covers
Basic Latin, Latin-1, Latin Extended-A (names typed by users) and every character in
the interface sources. `node scripts/check-font.mjs` (part of `npm run rights`) fails
when the sources use a character that this subset was not built for.
"""
import base64, hashlib, io, json, pathlib, sys
from fontTools import subset, version
from fontTools.ttLib import TTFont

P = pathlib.Path(__file__).resolve().parents[1]
SOURCE = P / 'assets/fonts/Manrope.ttf'
OUTPUT = P / 'assets/fonts/Manrope-ui.woff2'
RECORD = P / 'assets/fonts/Manrope-ui.json'
CSS = P / 'src/ui/font.css'
RANGES = [(0x20, 0x7e), (0xa0, 0xff), (0x100, 0x17f)]


def ui_characters():
    # Keep in step with scripts/check-font.mjs.
    found = set()
    for path in sorted((P / 'src').rglob('*')):
        if path.suffix in {'.ts', '.svelte', '.json', '.css'} and path != CSS:
            found |= {ord(c) for c in path.read_text(encoding='utf-8') if ord(c) >= 0x20}
    return found


def main():
    requested = set().union(*(range(a, b + 1) for a, b in RANGES)) | ui_characters()
    options = subset.Options()
    options.flavor = 'woff2'
    options.layout_features = ['*']
    options.name_IDs = ['*']
    options.notdef_outline = True
    font = TTFont(SOURCE, recalcTimestamp=False)
    available = set(font.getBestCmap())
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=requested)
    subsetter.subset(font)
    font.flavor = 'woff2'
    buffer = io.BytesIO()
    font.save(buffer, reorderTables=False)
    data = buffer.getvalue()
    OUTPUT.write_bytes(data)
    record = {
        'source': SOURCE.relative_to(P).as_posix(),
        'source_sha256': hashlib.sha256(SOURCE.read_bytes()).hexdigest(),
        'fonttools': version,
        'ranges': [f'U+{a:04X}-{b:04X}' for a, b in RANGES],
        'requested': sorted(requested),
        'not_in_font': sorted(requested - available),
        'woff2_bytes': len(data),
        'woff2_sha256': hashlib.sha256(data).hexdigest(),
    }
    RECORD.write_text(json.dumps(record, indent=1) + '\n')
    # Replace only the data URL; keep the stylesheet's notice and font-face properties.
    css = CSS.read_text(encoding='utf-8')
    start = css.index('base64,') + len('base64,')
    end = css.index(')', start)
    css = css[:start] + base64.b64encode(data).decode('ascii') + css[end:]
    css = css.replace('Manrope font embedded as WOFF2.', 'Manrope subset embedded as WOFF2 (assets/fonts/Manrope-ui.json).')
    CSS.write_text(css, encoding='utf-8')
    print(json.dumps({k: record[k] for k in ('woff2_bytes', 'woff2_sha256', 'not_in_font')}))


if __name__ == '__main__':
    sys.dont_write_bytecode = True
    main()
