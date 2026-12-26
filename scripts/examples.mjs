// SPDX-License-Identifier: GPL-3.0-or-later
// Encode the 2026 lighting examples deterministically. No board, sensor or location data.
import { readFileSync, writeFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import { encode, decode } from '@msgpack/msgpack';

const source = new URL('../src/examples.json', import.meta.url);
const target = new URL('../src/recovery-demos.json', import.meta.url);
const profiles = JSON.parse(readFileSync(source, 'utf8'));
assert.deepEqual(Object.keys(profiles), ['river', 'rocks', 'canopy', 'lagoon', 'dusk']);
const allowed = new Set(['4500k','5500k','6500k','3500k','7500k','465nm','growx5','11000k','13000k','coralmix']);
const result = {};
for (const [id, settings] of Object.entries(profiles)) {
  const count = Object.keys(settings).length / 3;
  assert(Number.isInteger(count) && count >= 2 && count <= 4);
  for (let n = 1; n <= count; ++n) {
    const prefix = 'pwm#' + n + '#';
    assert(allowed.has(settings[prefix + 'color']));
    assert.equal(settings[prefix + 'manager'], 1);
    const points = settings['dayplanner#marker#' + n];
    assert(Array.isArray(points) && points.length >= 6 && points.length <= 16 && !(points.length % 2));
    assert(points[1] === 0 && points.at(-1) === 0);
    for (let i = 0; i < points.length; i += 2) {
      const t = points[i], level = points[i + 1];
      assert(Number.isInteger(t) && t >= 0 && t < 1440 && (!i || t > points[i - 2]));
      assert(Number.isInteger(level) && level >= 0 && level <= 55);
    }
  }
  const bytes = encode(settings);
  assert.deepEqual(decode(bytes), settings);
  result[id] = Buffer.from(bytes).toString('base64');
}
const text = JSON.stringify(result, null, 2) + '\n';
if (process.argv[2] === '--write') writeFileSync(target, text);
else assert.equal(readFileSync(target, 'utf8'), text, 'Review and regenerate the lighting examples');
console.log('Verified five lighting profiles');
