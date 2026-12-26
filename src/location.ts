// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Aedan Lawrence. See LICENSE and LICENSING.md.
import { MessageError, source } from "./messages.js";
import type { Values } from "./system.js";

export const locationKey = "moon_location";
const scale = 1_000_000;
const bounded = (value: unknown, limit: number): value is number =>
  typeof value === "number" && Number.isInteger(value) && Math.abs(value) <= limit * scale;

export function storedLocation(raw: unknown): [] | [number, number] {
  if (Array.isArray(raw)) {
    if (!raw.length) return [];
    if (raw.length === 2 && bounded(raw[0], 90) && bounded(raw[1], 180))
      return [raw[0], raw[1]];
  }
  throw new MessageError(source("location.invalidStored"));
}

export function locationDraft(raw: unknown) {
  const pair = storedLocation(raw ?? []);
  return {
    custom: !!pair.length,
    latitude: pair.length ? String(pair[0] / scale) : "",
    longitude: pair.length ? String(pair[1] / scale) : "",
  };
}

// A single decimal separator, comma or point. Do not silently truncate pasted coordinates.
export function coordinate(text: unknown, limit: number) {
  if (typeof text !== "string") return;
  const decimal = text.trim().replace(",", ".").replace(/^−/, "-");
  if (!/^[+-]?(?:\d+(?:\.\d{1,6})?|\.\d{1,6})$/.test(decimal)) return;
  const value = Number(decimal);
  if (Math.abs(value) <= limit) return Math.round(value * scale);
}

export function locationError(draft: Values) {
  if (draft.custom) {
    if (coordinate(draft.latitude, 90) === undefined) return source("location.invalidLatitude");
    if (coordinate(draft.longitude, 180) === undefined) return source("location.invalidLongitude");
  }
  return "";
}

export function locationPatch(draft: Values, baseline: Values) {
  if (!("custom" in baseline) || (
    draft.custom === baseline.custom && draft.latitude === baseline.latitude && draft.longitude === baseline.longitude
  ))
    return {};
  const error = locationError(draft);
  if (error) throw new MessageError(error);
  return { [locationKey]: draft.custom ? [coordinate(draft.latitude,90), coordinate(draft.longitude,180)] : [] };
}
