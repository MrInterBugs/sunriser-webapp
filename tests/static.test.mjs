// SPDX-License-Identifier: GPL-3.0-or-later
// Synthetic and offline. No controller, firmware, automatic snapshots or remote services.
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync, readdirSync } from 'node:fs';
import { decode } from '@msgpack/msgpack';

const read = file => readFileSync(new URL('../' + file, import.meta.url));
const load = file => JSON.parse(read(file));
test('five editable lighting plans match the download bytes', () => {
  const plans = load('src/examples.json');
  const demos = load('src/recovery-demos.json');
  assert.equal(Object.keys(plans).length, 5);
  assert.deepEqual(Object.keys(plans), Object.keys(demos));
  for (const [id, text] of Object.entries(demos)) {
    const map = decode(Buffer.from(text, 'base64'));
    assert.deepEqual(map, plans[id]);
    for (const key of Object.keys(map))
      assert(/^(dayplanner#marker#[1-4]|pwm#[1-4]#(color|manager))$/.test(key));
  }
});
test('controller catalogues retain identifiers and counts', () => {
  const {legacy,presets} = load('src/timezones.json');
  assert.deepEqual(legacy.map(z=>z.id),Array.from({length:82},(_,i)=>i+1));
  assert.equal(presets.length,68);
  assert.equal(new Set(presets.map(z=>z.tz)).size,68);
  const ids = [...read('src/channel-presets.ts').toString().matchAll(/^\s+id: "([^"]+)",/gm)].map(m=>m[1]);
  assert.equal(ids.length,47);
  assert.equal(new Set(ids).size,47);
  assert(ids.includes('UVA') && ids.includes('powerbeam3K'));
});
test('built notices and selected photography match all reviewed files', () => {
  const page = read('dist/notices.html');
  assert.deepEqual(page,read('public/notices.html'));
  for (const text of ['Svelte 5.57.2','MessagePack 3.1.2','Vite preload helper 8.3.4',
    'VoidZero Inc.', 'Manrope','GPL','photography-reef','photography-sun','photography-planted'])
    assert(page.includes(text), text);
  const photos = readdirSync(new URL('../dist/p/',import.meta.url));
  assert.equal(photos.length,24);
  for (const f of photos) assert.deepEqual(read('dist/p/'+f),read('public/p/'+f));
  for (const name of ['Burkhard Mücke','Andreas Richter','User:Haplochromis','조재선 (Kaquascape)',
    'CC BY-SA 3.0','CC BY-SA 4.0']) assert(page.includes(name),name);
  assert(!page.includes('Pexels'));
  assert(!page.includes('Microcontroller |'));
});
test('build contains no binary packages, maps, or source dumps', () => {
  for (const f of readdirSync(new URL('../dist/',import.meta.url), {recursive:true})) {
    if (f==='a'||f==='p') continue;
    assert(/^(index\.html|notices\.html|a\/[\w.-]+\.(css|js)|p\/[\w.-]+\.(avif|webp))$/.test(f),f);
    assert(f.length <= 47);
  }
});
