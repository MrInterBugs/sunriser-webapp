// SPDX-License-Identifier: GPL-3.0-or-later
// Development check only. The embedded Manrope subset must be the recorded one and
// must have been built for every character the interface sources use.
// Regenerate with scripts/subset-font.py when this fails.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
const root = path.resolve(import.meta.dirname, '..');
const record = JSON.parse(fs.readFileSync(path.join(root, 'assets/fonts/Manrope-ui.json'), 'utf8'));
const cssPath = path.join(root, 'src/ui/font.css');
const css = fs.readFileSync(cssPath, 'utf8');
const errors = [];
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const embedded = Buffer.from(/base64,([A-Za-z0-9+/=]+)\)/.exec(css)?.[1] ?? '', 'base64');
if (sha(embedded) !== record.woff2_sha256) errors.push('src/ui/font.css does not embed the recorded subset');
if (sha(fs.readFileSync(path.join(root, 'assets/fonts/Manrope-ui.woff2'))) !== record.woff2_sha256) errors.push('assets/fonts/Manrope-ui.woff2 differs from its record');
if (sha(fs.readFileSync(path.join(root, record.source))) !== record.source_sha256) errors.push(`${record.source} differs from the subset source`);
// Keep in step with ui_characters() in scripts/subset-font.py.
const requested = new Set(record.requested);
const missing = new Set();
for (const file of fs.readdirSync(path.join(root, 'src'), {recursive: true})) {
  const full = path.join(root, 'src', file);
  if (!/\.(ts|svelte|json|css)$/.test(file) || full === cssPath) continue;
  for (const char of fs.readFileSync(full, 'utf8')) if (char.codePointAt(0) >= 0x20 && !requested.has(char.codePointAt(0))) missing.add(char);
}
if (missing.size) errors.push(`Characters outside the font subset (run scripts/subset-font.py): ${[...missing].join(' ')}`);
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log(`Font subset: ${record.woff2_bytes} bytes, ${requested.size} requested code points, sources covered.`);
