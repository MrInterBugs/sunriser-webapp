/*
 * SPDX-License-Identifier: GPL-3.0-or-later
 * Copyright (C) 2026 Aedan Lawrence (original contributions).
 * Part of the modern SunRiser frontend; see LICENSING.md and LICENSE.
 */
// v1.008 fixed-time preview ("timewarp_at"). Pure helpers; no requests.
import type {DeviceState} from './api.js';
export const PREVIEW_SECONDS = 600;
export type PreviewKind = 'none' | 'timelapse' | 'preview' | 'unknown';
export interface PreviewStatus { kind: PreviewKind; minute?: number; left?: number }
/** The controller reports `timewarp` (a tick) for both a time-lapse and a preview; only
 * `timewarp_at` marks the preview. A preview is trusted only with a valid minute. */
export function previewStatus(state: Pick<DeviceState, 'timewarp' | 'timewarp_at' | 'timewarp_at_left'>): PreviewStatus {
  const warp = state.timewarp;
  if (state.timewarp_at !== undefined) {
    if (!Number.isInteger(state.timewarp_at) || state.timewarp_at < 0 || state.timewarp_at > 1439) return {kind: 'unknown'};
    return {kind: 'preview', minute: state.timewarp_at, left: Math.max(1, state.timewarp_at_left ?? PREVIEW_SECONDS)};
  }
  if (warp === undefined || warp === 0) return {kind: 'none'};
  return {kind: 'timelapse'};
}
export const clockText = (minute: number) => `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
/** "H:MM" or "HH:MM", 00:00 to 23:59; nothing else. */
export function parseClock(text: string): number | undefined {
  const m = /^(\d{1,2}):(\d{2})$/.exec(text.trim());
  if (!m) return;
  const h = Number(m[1]), min = Number(m[2]);
  return h < 24 && min < 60 ? h * 60 + min : undefined;
}
/** Seconds left now, from the seconds reported when the state was read `elapsedMs` ago (never below 1 while reported). */
export const secondsLeft = (reported: number, elapsedMs: number) => Math.max(1, reported - Math.floor(elapsedMs / 1000));
export const minutesLeft = (seconds: number) => Math.max(1, Math.ceil(seconds / 60));
export const clampMinute = (minute: number) => Math.max(0, Math.min(1439, Math.round(minute)));
