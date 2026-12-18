/*
 * SPDX-License-Identifier: GPL-3.0-or-later
 * Copyright (C) 2026 Aedan Lawrence (original contributions).
 * Part of the modern SunRiser frontend; see LICENSING.md and LICENSE.
 */
// Live temperatures for the page header (v1.008 firmware: sensor state in /state, thresholds
// desiredmin/desiredmax optional). Reads saved configuration through the shared bounded reader.
import {writable} from 'svelte/store';
import {readSavedConfiguration} from './api.js';
import {parseSensorState, sensorCatalogue, key, NO_MIN, NO_MAX} from './sensors.js';
import {numberText, type Language} from './i18n.js';

export interface TemperatureSensor {
  rom: string;
  name: string;
  active: boolean;
  /** Tenths of a degree; undefined when the controller has no such limit stored. */
  min?: number;
  max?: number;
  /** Months (1..12) the limits apply to; empty means every month. */
  months: number[];
  statusled: boolean;
}
export type RangeState = 'low' | 'high' | 'ok' | 'none';
export interface TemperatureConfig { phase: 'idle' | 'loading' | 'ready' | 'error'; sensors: TemperatureSensor[] }
export const temperatureConfig = writable<TemperatureConfig>({phase: 'idle', sensors: []});
let epoch = 0;
export const resetTemperatureConfig = () => { epoch++; temperatureConfig.set({phase: 'idle', sensors: []}); };
const integer = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= -32768 && v <= 32767;
/** Active sensors the page can show: temperature probes (device 1) listed in the state. */
export async function loadTemperatureConfig(state: unknown, refresh = false): Promise<TemperatureSensor[]> {
  const mine = ++epoch;
  const {readings} = parseSensorState(state);
  const roms = Object.keys(readings);
  if (!roms.length) return [];
  const fields = ['active', 'desiredmin', 'desiredmax', 'months', 'statusled'];
  // One bounded read: the catalogue and the limits of every sensor the state lists (unknown ROMs are dropped afterwards).
  const values = await readSavedConfiguration(['sensors#web', ...roms.flatMap(rom => fields.map(f => key(rom, f)))], refresh);
  const catalogue = sensorCatalogue(values['sensors#web']);
  const known = roms.filter(rom => catalogue[rom] && catalogue[rom].device === 1);
  if (mine !== epoch) return [];
  return known.map(rom => {
    const months = values[key(rom, 'months')];
    const lo = values[key(rom, 'desiredmin')], hi = values[key(rom, 'desiredmax')];
    return {
      rom, name: String(catalogue[rom].name ?? rom),
      active: values[key(rom, 'active')] === true,
      min: integer(lo) && lo !== NO_MIN ? lo : undefined, max: integer(hi) && hi !== NO_MAX ? hi : undefined,
      months: Array.isArray(months) ? months.filter(integer) : [],
      statusled: values[key(rom, 'statusled')] === true,
    };
  });
}
/** Same rule as the firmware alarm: each limit counts only when stored; limits apply in the chosen months only. */
export function rangeState(sensor: TemperatureSensor, value: number, month: number | undefined): RangeState {
  if (sensor.min === undefined && sensor.max === undefined) return 'none';
  if (sensor.months.length && month !== undefined && !sensor.months.includes(month)) return 'none';
  if (sensor.min !== undefined && value < sensor.min) return 'low';
  if (sensor.max !== undefined && value > sensor.max) return 'high';
  return 'ok';
}
export const monthOf = (localtime: string | undefined) => { const m = /^\d{4}-(\d{2})-/.exec(localtime ?? ''); return m ? Number(m[1]) : undefined; };
export const degrees = (tenths: number, locale: Language) => `${numberText(tenths / 10, locale, 1)} °C`;
