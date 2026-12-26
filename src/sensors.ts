import {type Message, MessageError, source} from './messages.js';
/*
 * SPDX-License-Identifier: GPL-3.0-only
 * Copyright (C) 2026 Aedan Lawrence (original contributions).
 * Includes code/configuration adapted from the SunRiser project contributors.
 * Upstream: https://github.com/LEDaquaristik/sunriser
 * Adapted in 2026 using public and shipped SunRiser frontend material.
 * See LICENSING.md for release scope and credits, and LICENSE for terms.
 */
import { readSavedConfiguration } from "./api.js";
import { parseStoredJson } from "./stored-json.js";
export const key = (rom: string, field: string) =>
  `sensors#sensor#${rom}#${field}`;
const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const romPattern = /^[0-9a-fA-F]{16}$/;
export interface Reading {
  device: number;
  value: number;
}
export function parseSensorState(value: unknown) {
  const readings: Record<string, Reading> = {};
  const errors: Message[] = [];
  if (value == null) return { readings, errors };
  if (!object(value)) return { readings, errors: [source("sensors.invalidSensorStateMap_083aa")] };
  for (const [rom, v] of Object.entries(value)) {
    if (
      !romPattern.test(rom) ||
      !Array.isArray(v) ||
      v.length !== 2 ||
      !Number.isInteger(v[0]) ||
      v[0] < 0 ||
      v[0] > 255 ||
      !Number.isInteger(v[1]) ||
      v[1] < -32768 ||
      v[1] > 32767
    )
      errors.push(source("sensors.invalidSensorReadingV0_1aea1",{v0:rom}));
    else readings[rom] = { device: v[0], value: v[1] };
  }
  return { readings, errors };
}
export const formatReading = (v: Reading) =>
  v.device === 1 ? `${v.value / 10} °C` : source("sensors.unsupportedReading",{v0:v.value,v1:v.device});
export function tenths(text: string): number | undefined {
  if (!/^-?\d+(?:\.\d)?$/.test(text)) return;
  const value = Number(text) * 10;
  const rounded = Math.round(value);
  return Number.isSafeInteger(rounded) && Math.abs(value - rounded) < 1e-8
    ? rounded
    : undefined;
}
export type Catalogue = Record<string, Record<string, unknown>>;
export interface Channel {
  binary: boolean;
  manager: number;
  name: string;
}
export function sensorCatalogue(value: unknown): Catalogue {
  let catalogue: Catalogue = {};
  if (value != null && value !== "") {
    if (typeof value !== "string")
      throw new MessageError(source("sensors.invalidSensorCatalogue_cd8df"));
    const parsed: unknown = parseStoredJson("sensors#web", value);
    if (!object(parsed)) throw new MessageError(source("sensors.invalidSensorCatalogue_cd8df"));
    for (const [rom, entry] of Object.entries(parsed)) {
      if (
        !romPattern.test(rom) ||
        !object(entry) ||
        entry.id !== rom ||
        typeof entry.name !== "string" ||
        !Number.isInteger(entry.device)
      )
        throw new MessageError(source("sensors.invalidSensorCatalogueEntry_77a80"));
    }
    catalogue = parsed as Catalogue;
  }
  return catalogue;
}
/** Channel names, binary flags and planning modes are usually already in the
 * session cache from the Overview or Schedules; refresh reads everything again. */
export async function loadSensorIndex(count: number, refresh = false) {
  const keys = ["sensors#web"];
  for (let n = 1; n <= count; n++)
    keys.push(`pwm#${n}#onoff`, `pwm#${n}#manager`, `pwm#${n}#name`);
  const values = await readSavedConfiguration(keys, refresh);
  const catalogue = sensorCatalogue(values["sensors#web"]);
  const channels = Array.from({ length: count }, (_, i) => {
    const binary = values[`pwm#${i + 1}#onoff`] ?? false,
      manager = values[`pwm#${i + 1}#manager`] ?? 0,
      name = values[`pwm#${i + 1}#name`] ?? "";
    if (
      typeof binary !== "boolean" ||
      typeof manager !== "number" ||
      !Number.isInteger(manager) ||
      manager < 0 ||
      manager > 4 ||
      typeof name !== "string"
    )
      throw new MessageError(source("sensors.invalidSensorChannelMetadata_7eea4"));
    return { binary, manager, name };
  });
  return { catalogue, channels };
}
export interface Assignment {
  enabled: boolean;
  percent: string;
  absolute: boolean;
}
export interface SensorDraft {
  name: string;
  active: boolean;
  offset: string;
  desiredmin: string;
  desiredmax: string;
  /** v1.008: each bound counts only when its key is stored, so each is optional. */
  limitMin: boolean;
  limitMax: boolean;
  /** v1.008 SR10: blink the status LED red outside the desired range. */
  statusled: boolean;
  months: number[];
  channels: { min: Assignment; max: Assignment }[];
}
export interface SensorEditor {
  baseline: Record<string, unknown>;
  draft: SensorDraft;
  min: number;
  max: number;
  supported: boolean;
}
/** Keys cannot be deleted, so "no limit" is stored as a value no int16 reading can pass. */
export const NO_MIN = -32768, NO_MAX = 32767;
export const fields = [
  "name",
  "device",
  "unit",
  "unitcomma",
  "deviceoffset",
  "min",
  "max",
  "active",
  "offset",
  "desiredmin",
  "desiredmax",
  "statusled",
  "months",
];
const assignmentFields = [
  "domin",
  "domax",
  "percentmin",
  "percentmax",
  "absmin",
  "absmax",
];
export function defaults(
  count: number,
  name: string,
  min = 150,
  max = 350,
): SensorDraft {
  return {
    name,
    active: false,
    offset: "0",
    desiredmin: String(min / 10),
    desiredmax: String(max / 10),
    limitMin: false,
    limitMax: false,
    statusled: false,
    months: [],
    channels: Array.from({ length: count }, () => ({
      min: { enabled: false, percent: "0", absolute: false },
      max: { enabled: false, percent: "0", absolute: false },
    })),
  };
}
export async function loadSensor(
  rom: string,
  entry: Record<string, unknown>,
  channels: Channel[],
  refresh = false,
): Promise<SensorEditor> {
  const keys = fields.map((f) => key(rom, f));
  for (let n = 1; n <= channels.length; n++)
    keys.push(...assignmentFields.map((f) => key(rom, `pwm#${n}#${f}`)));
  const baseline = await readSavedConfiguration(keys, refresh);
  const value = (f: string, fallback: unknown) =>
    baseline[key(rom, f)] ?? fallback;
  const num = (f: string, fallback: number) => {
    const n = value(f, fallback);
    if (
      typeof n !== "number" ||
      !Number.isInteger(n) ||
      n < -32768 ||
      n > 32767
    )
      throw new MessageError(source("sensors.invalidSensorNumber_b5357"));
    return n;
  };
  const bool = (f: string) => {
    const b = value(f, false);
    if (typeof b !== "boolean") throw new MessageError(source("sensors.invalidSensorFlag_cc359"));
    return b;
  };
  const name = value("name", entry.name);
  if (typeof name !== "string") throw new MessageError(source("sensors.invalidSensorName_c0407"));
  const min = num("min", 150),
    max = num("max", 350);
  if (min > max) throw new MessageError(source("sensors.invalidSensorBounds_1bb8f"));
  const months = value("months", []);
  if (
    !Array.isArray(months) ||
    months.some((m) => !Number.isInteger(m) || m < 1 || m > 12) ||
    new Set(months).size !== months.length
  )
    throw new MessageError(source("sensors.invalidSensorMonths_6d03f"));
  // A missing key reads as null: no limit stored.
  const limitMin = baseline[key(rom, "desiredmin")] != null && baseline[key(rom, "desiredmin")] !== NO_MIN,
    limitMax = baseline[key(rom, "desiredmax")] != null && baseline[key(rom, "desiredmax")] !== NO_MAX;
  const draft = defaults(channels.length, name, min, max);
  Object.assign(draft, {
    active: bool("active"),
    offset: String(num("offset", 0) / 10),
    desiredmin: String((limitMin ? num("desiredmin", min) : min) / 10),
    desiredmax: String((limitMax ? num("desiredmax", max) : max) / 10),
    limitMin,
    limitMax,
    statusled: bool("statusled"),
    months: [...months],
  });
  draft.channels = channels.map(
    (ch, i) =>
      Object.fromEntries(
        ["min", "max"].map((side) => {
          const p = `pwm#${i + 1}#`;
          const percent = num(`${p}percent${side}`, 0);
          if (
            percent < 0 ||
            percent > 200 ||
            (ch.binary && percent !== 0 && percent !== 100)
          )
            throw new MessageError(source("sensors.invalidSensorPercent_dfaa3"));
          return [
            side,
            {
              enabled: bool(`${p}do${side}`),
              percent: String(percent),
              absolute: bool(`${p}abs${side}`),
            },
          ];
        }),
      ) as { min: Assignment; max: Assignment },
  );
  const supported =
    num("device", Number(entry.device)) === 1 &&
    num("unit", Number(entry.unit ?? 1)) === 1 &&
    num("unitcomma", Number(entry.unitcomma ?? 1)) === 1;
  num("deviceoffset", 10);
  return { baseline, draft, min, max, supported };
}
export function validDraft(editor: SensorEditor, channels: Channel[]) {
  const d = editor.draft,
    offset = tenths(d.offset),
    min = tenths(d.desiredmin),
    max = tenths(d.desiredmax);
  return (
    editor.supported &&
    !!d.name.trim() &&
    offset !== undefined &&
    offset >= -50 &&
    offset <= 50 &&
    (!d.limitMin || (min !== undefined && min >= editor.min && min <= editor.max)) &&
    (!d.limitMax || (max !== undefined && max <= editor.max && max >= editor.min)) &&
    (!d.limitMin || !d.limitMax || min! <= max!) &&
    d.channels.every((pair, i) =>
      Object.values(pair).every(
        (a) =>
          /^\d+$/.test(a.percent) &&
          Number(a.percent) <=
            (channels[i].binary ? 100 : a.absolute ? 100 : 200) &&
          (!channels[i].binary || [0, 100].includes(Number(a.percent))),
      ),
    )
  );
}
export function sensorPatch(
  rom: string,
  editor: SensorEditor,
  catalogue: Catalogue,
) {
  const d = editor.draft;
  const values: Record<string, unknown> = {
    name: d.name,
    active: d.active,
    offset: tenths(d.offset),
    // Keys cannot be removed from the controller; "no limit" stores NO_MIN/NO_MAX.
    desiredmin: d.limitMin ? tenths(d.desiredmin) : NO_MIN,
    desiredmax: d.limitMax ? tenths(d.desiredmax) : NO_MAX,
    statusled: d.statusled,
    months: d.months,
  };
  d.channels.forEach((pair, i) => {
    for (const side of ["min", "max"] as const) {
      const a = pair[side];
      values[`pwm#${i + 1}#do${side}`] = a.enabled;
      values[`pwm#${i + 1}#percent${side}`] = Number(a.percent);
      values[`pwm#${i + 1}#abs${side}`] = a.absolute;
    }
  });
  // Missing firmware fields default to zero. On activation, explicitly persist the visible thresholds/corrections.
  const patch: Record<string, unknown> = {};
  for (const [f, value] of Object.entries(values)) {
    const old = editor.baseline[key(rom, f)];
    if (f === "desiredmin" || f === "desiredmax") {
      const side = f === "desiredmin" ? "min" : "max";
      const on = side === "min" ? d.limitMin : d.limitMax;
      // A channel response on this side compares against the stored value even when the key is absent
      // (the controller reads a missing key as 0, so "at or above 0" would always hold): store the explicit "no limit".
      const answers = d.channels.some((pair) => pair[side].enabled);
      // An absent key is otherwise already "no limit"; a limit that is on must always be written once.
      if (on ? old !== value : (old != null && old !== value) || (old == null && answers)) patch[key(rom, f)] = value;
      continue;
    }
    const fallback =
      f === "months"
        ? []
        : typeof value === "boolean"
          ? false
          : typeof value === "number"
            ? 0
            : catalogue[rom].name;
    if (JSON.stringify(old ?? fallback) !== JSON.stringify(value))
      patch[key(rom, f)] = value;
  }
  if (d.active) {
    if (editor.baseline[key(rom, "deviceoffset")] == null)
      patch[key(rom, "deviceoffset")] = 10;
  }
  if (key(rom, "name") in patch)
    patch["sensors#web"] = JSON.stringify({
      ...catalogue,
      [rom]: { ...catalogue[rom], name: d.name },
    });
  return patch;
}
export function registration(rom: string, name: string, catalogue: Catalogue) {
  const entry = {
    id: rom,
    sorting:
      Math.max(
        0,
        ...Object.values(catalogue).map((e) =>
          typeof e.sorting === "number" ? e.sorting : 0,
        ),
      ) + 1,
    device: 1,
    unit: 1,
    unitcomma: 1,
    min: 150,
    max: 350,
    deviceoffset: 10,
    name,
  };
  const { id: _, sorting: __, ...settings } = entry;
  return {
    entry,
    patch: {
      ...Object.fromEntries(
        Object.entries({
          ...settings,
          active: false,
          offset: 0,
          months: [],
        }).map(([f, v]) => [key(rom, f), v]),
      ),
      "sensors#web": JSON.stringify({ ...catalogue, [rom]: entry }),
    },
  };
}
