// SPDX-License-Identifier: GPL-3.0-or-later
// Synthetic and offline. No controller, firmware, automatic snapshots or remote services.
import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { readFileSync, readdirSync } from 'node:fs';
import { decode, encode } from '@msgpack/msgpack';
import { runnerImport } from 'vite';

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
test('controller catalogues retain identifiers and rules', async () => {
  const {legacy,presets} = load('src/timezones.json');
  assert.deepEqual(legacy.map(z=>z.id),Array.from({length:82},(_,i)=>i+1));
  const rules = new Map(presets.map(z=>[z.tz,z.label]));
  assert.equal(rules.size,presets.length);
  // Rules that controllers have stored: one with summer time, one in reverse, one of a place that stays, one in numbers alone.
  for (const [tz,label] of [['CET-1CEST,M3.5.0,M10.5.0/3','UTC+01:00 Berlin, Madrid, Rome'],['IST-1GMT0,M10.5.0,M3.5.0/1','UTC+01:00 Dublin'],
    ['HST10','UTC-10:00 Honolulu'],['<+02>-2','UTC+02:00'],['<+0930>-9:30','UTC+09:30']]) assert.equal(rules.get(tz),label);
  for (const {tz,label} of presets) {
    const [,sign,hours,minutes='00'] = /^(?:<[^>]+>|[A-Za-z]+)(-?)(\d+)(?::(\d+))?/.exec(tz);
    const ahead = sign||+hours+ +minutes===0 ? '+' : '-';
    assert.equal(label.slice(0,9),'UTC'+ahead+hours.padStart(2,'0')+':'+minutes);
    assert(tz.length<=64);
  }
  const {timezoneLabel} = await sourceModule('timezone-labels');
  assert.equal(timezoneLabel('UTC+01:00 Berlin, Madrid, Rome','de'),'UTC+01:00 Berlin, Madrid, Rom');
  assert.equal(timezoneLabel('UTC+02:00','de'),'UTC+02:00');
  assert.equal(timezoneLabel(legacy[0].label,'de'),'(GMT-12:00) Internationale Datumsgrenze West');
  const channels = await sourceModule('channel-presets');
  const ids = channels.presets.map(p=>p.id);
  assert.equal(ids.length,47);
  assert.equal(new Set(ids).size,47);
  for (const p of channels.presets) {
    assert.match(p.color,/^#[0-9a-f]{6}$/);
    for (const output of p.replace_me_with??[]) assert(ids.includes(output));
  }
  assert.deepEqual(channels.presets.find(p=>p.id==='aqualumix_seawater').replace_me_with,['7500k','13000k','465nm','UVA']);
  assert(ids.includes('UVA') && ids.includes('powerbeam3K'));
  // A light's name ends with the one value that its identifier states, in both languages; nothing else claims one.
  for (const p of channels.presets) {
    const [,number,unit] = /^(\d+)(k|nm)$/.exec(p.id)??[];
    const stated = number&&` (${number}\u00a0${unit==='k'?'K':'nm'})`;
    for (const name of [channels.presetName(p,'en'),channels.presetName(p,'de')])
      stated ? assert(name.endsWith(stated)&&name.length>stated.length,name) : assert(!/\d ?(K|nm)\b/i.test(name.replace(/\u00a0/g,' ')),name);
  }
  for (const [id,en,de] of [['625nm','Dawn Glow (625 nm)','Rotes Morgenlicht (625 nm)'],['3500k','Sunrise (3500 K)','Sonnenaufgang (3500 K)'],
    ['6500k','Cool Daylight (6500 K)','Kühles Tageslicht (6500 K)'],['7500k','Cold Daylight (7500 K)','Kaltes Tageslicht (7500 K)'],['growx5','Plant Light','Licht für Pflanzen']]) {
    const p=channels.presets.find(p=>p.id===id), plain=name=>name.replace(/\u00a0/g,' ');
    assert.deepEqual([plain(channels.presetName(p,'en')),plain(channels.presetName(p,'de'))],[en,de]);
  }
});
test('built notices and selected photography match all reviewed files', () => {
  const page = read('dist/notices.html');
  assert.deepEqual(page,read('public/notices.html'));
  for (const text of ['Svelte 5.57.2','MessagePack 3.1.2','Vite preload helper 8.3.8',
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

// Exercise the same TypeScript modules that ship with the website, without a server.
const sourceModule = async name => (await runnerImport('./src/' + name + '.ts', {
  configFile: false, envDir: false, publicDir: false,
})).module;

test('only the advertised moonlight capability enables the extra Clock key', async () => {
  const { supports } = await sourceModule('api');
  const { keysFor } = await sourceModule('system');
  const firmware = { version: '1.008-rust' };
  const key = 'moon_location';
  for (const capabilities of [undefined, null, [], { [key]: true }, { [key]: '1' },
      { [key]: 2 }, Object.create({ [key]: 1 })]) {
    assert.equal(supports({ ...firmware, capabilities }, key), false);
  }
  assert(supports({ version: '1.008', capabilities: { [key]: 1, future: 2 } }, key));
  const ordinary = keysFor('clock', false);
  assert(!ordinary.includes(key));
  assert.deepEqual(keysFor('clock', false, true), [...ordinary, key]);
  assert.deepEqual(keysFor('network', true, true), keysFor('network', true));
});

test('Clock keeps time zone and location independent and distinguishes zero from reset', async () => {
  const { locationDraft } = await sourceModule('location');
  const { settingsPatch } = await sourceModule('system');
  const baseline = { ...locationDraft([0, 0]), tz: 'UTC0' };
  assert.equal(baseline.custom, true);
  assert.deepEqual(locationDraft(null), locationDraft([]));
  const edit = changes => settingsPatch('clock', { baseline, draft: { ...baseline, ...changes } }, false);
  assert.deepEqual(edit({ tz: 'NPT-5:45' }), { tz: 'NPT-5:45' });
  assert.deepEqual(edit({ latitude: '−33,8688', longitude: '151.2093' }),
    { moon_location: [-33868800, 151209300] });
  assert.deepEqual(edit({ latitude: '-90', longitude: '180' }), { moon_location: [-90000000, 180000000] });
  assert.deepEqual(edit({ custom: false }), { moon_location: [] });
  for (const latitude of ['', '1e1', '90.000001', '1.1234567', '1,2.3'])
    assert.throws(() => edit({ latitude }), e => e.uiMessage?.key === 'location.invalidLatitude');
  assert.throws(() => edit({ longitude: '-180.000001' }), e => e.uiMessage?.key === 'location.invalidLongitude');
});

test('coordinate backups require the integer pair or an explicit reset', async () => {
  const { validateBackup } = await sourceModule('recovery');
  for (const moon_location of [[], [0, 0], [90000000, -180000000]]) {
    assert.deepEqual(validateBackup(encode({ moon_location })), { moon_location });
  }
  const invalid = e => e.uiMessage?.key === 'location.invalidStored';
  for (const moon_location of [null, [1], [1, 2, 3], [0, false], ['1', 0], [90000001, 0], [0, -180000001]])
    assert.throws(() => validateBackup(encode({ moon_location })), invalid);
  assert.throws(() => validateBackup(encode({ moon_location: [0, 0] }, { forceIntegerToFloat: true })), invalid);
  // A 64-bit marker is invalid even for a value small enough to fit in 32 bits.
  const wide = Uint8Array.of(0x81, ...encode('moon_location'), 0x92, 0, 0xcf, 0, 0, 0, 0, 0, 0, 0, 1);
  assert.throws(() => validateBackup(wide), invalid);
});

test('weather countdowns follow the 32-bit millisecond counter across its rollover', async () => {
  const { nextTransition, runtimeGroups, runtimeValue } = await sourceModule('weather-runtime');
  const [none, missing] = ['weather-runtime.noneScheduled_d5072', 'systemsettings.notReported_98e85'];
  const last = 2 ** 32 - 1, half = 2 ** 31;
  const cases = [
    // next, tick, seconds rounded down
    [125000, 120000, 5], [120999, 120000, 0], [120000, 120000, 0], [119999, 120000, -1], [119000, 120000, -1],
    [10012, 4294958001, 19], [10018, 4294958001, 19], // recorded from SR8 and SR10 simulators
    [1, last, 0], [999, last, 1], [last, last - 5000, 5], // up to and just past the rollover
    [last, 1, -1], [4294958001, 10012, -20], // overdue since before the rollover
    [half, 1, 2147483], [half + 1, 1, -2147484], // as far ahead as the counter can tell, then overdue
    [half - 1, last, -2147484], [half - 2, last, 2147483],
  ];
  for (const [next, tick, seconds] of cases) {
    const shown = nextTransition(next, tick);
    assert.equal(shown.key, 'diagnostics.v0S_2260e');
    assert.equal(shown.values.v0, seconds, `${next} at ${tick}`);
  }
  for (const tick of [0, 120000, last]) assert.equal(nextTransition(0, tick).key, none);
  assert.equal(nextTransition(5000, 0).values.v0, 5);
  for (const bad of [undefined, null, '10012', -1, 1.5, NaN, Infinity, true]) {
    assert.equal(nextTransition(bad, 120000).key, missing);
    assert.equal(nextTransition(10012, bad).key, missing);
  }
  const countdowns = runtimeGroups.flatMap(g => g.fields).filter(([, , kind]) => kind === 'next');
  assert.deepEqual(countdowns.map(([key]) => key),
    ['clouds_next_state_tick', 'rain_next_tick', 'thunder_next_state_tick', 'moon_next_state_tick']);
  for (const [, , kind] of countdowns) assert.equal(runtimeValue(10012, kind, 4294958001).values.v0, 19);
});
