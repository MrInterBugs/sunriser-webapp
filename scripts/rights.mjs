// SPDX-License-Identifier: GPL-3.0-or-later
// 2026 distribution inventory. Update the reviewed hashes explicitly after review.
import { strict as assert } from 'node:assert';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, lstatSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = f => readFileSync(join(root, f));
const json = f => JSON.parse(read(f));
const digest = f => createHash('sha256').update(read(f)).digest('hex');
function files(dir) {
  return readdirSync(join(root, dir)).flatMap(name => {
    const file = dir + '/' + name;
    const stat = lstatSync(join(root, file));
    assert(!stat.isSymbolicLink(), 'Refusing linked input ' + file);
    if (stat.isDirectory()) return files(file);
    assert(stat.isFile());
    return [file];
  });
}
const pins = json('assets/rights.json');
for (const [file, hash] of Object.entries(pins.inputs))
  assert.equal(digest(file), hash, 'Review changed rights input ' + file);
const inventory = ['public/notices.html'];
const component = read('src/ui/AquariumPhotograph.svelte').toString();
for (const dir of ['', 'themes/planted/', 'themes/reef/', 'themes/sun/']) {
  const item = json('assets/photo/' + dir + 'manifest.json');
  assert.equal(item.assets.length, 6);
  const variants = new Set();
  for (const asset of item.assets) {
    const {path, file, licence, sha256, width, height, variant} = asset;
    const [w,h] = {mobile:[800,302], desktop:[1600,236], retina:[3040,448]}[variant];
    assert.equal(width, w);
    assert.equal(height, h);
    assert.equal(path, 'public/p/' + file);
    assert.equal(licence, item.original.licence);
    assert(lstatSync(join(root, path)).isFile(), path);
    assert.equal(digest(path), sha256);
    const bytes = read(path);
    assert.equal(bytes.length, asset.bytes);
    const profile = file.endsWith('.avif') ? 'colrprof' : 'ICCP';
    assert(!bytes.includes(profile), 'Unexpected embedded colour profile in ' + file);
    assert(file.includes('-' + sha256.slice(0,8) + '.'));
    assert(component.includes("'p/" + file + "'"));
    assert(/\.(webp|avif)$/.test(file));
    variants.add(variant + file.slice(-4));
    inventory.push(path);
  }
  assert.equal(variants.size, 6);
}
assert.deepEqual(files('public').sort(), inventory.sort(), 'Unexpected assets, including ignored files');
assert.deepEqual(files('assets').sort(), ['assets/rights.json',
  ...Object.keys(pins.inputs).filter(k => k.startsWith('assets/'))].sort());
assert.deepEqual(files('docs/screenshots').sort(), ['docs/screenshots/README.md',
  ...Object.keys(pins.inputs).filter(k => k.startsWith('docs/screenshots/'))].sort());
console.log('Verified rights inputs, photographs, public files and documentation images');
