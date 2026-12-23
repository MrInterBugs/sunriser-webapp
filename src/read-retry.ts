/* SPDX-License-Identifier: GPL-3.0-or-later
 * Copyright (C) 2026 Aedan Lawrence (original contributions).
 * Part of the modern SunRiser frontend; see LICENSING.md and LICENSE.
 */
// The SR10 Wi-Fi module admits one connection and resets every other within milliseconds. Home Assistant's
// poll holds it for about 2.5 s, now and then just over 3 s, every 62 s (hardware validation, 2026-12-22).
/** Automatic retries of a read: [earliest start in ms after the first failure, random extra ms]. */
export const retrySteps = [[300, 200], [1200, 300], [3000, 500]] as const;
/** Shortest pause between two attempts. */
export const retryPause = 300;
/** No attempt starts later than this after the first failure. A request that was never answered (8 s limit)
 * has already outlasted any other client, so such failures get fewer attempts. */
export const retryWindow = 5000;
/** Repeats `attempt` while `transient` accepts its error. Only for requests that change nothing on the
 * controller. One attempt at a time; the caller keeps its place in the request queue meanwhile.
 * The startup loader has its own copy of this loop, because it runs before this module is there (startup-build.ts). */
export async function withRetry<T>(attempt: () => Promise<T>, transient: (error: unknown) => boolean): Promise<T> {
  let first: number | undefined;
  for (let n = 0; ; n++) {
    try { return await attempt(); }
    catch (error) {
      const now = performance.now(), step = retrySteps[n];
      first ??= now;
      if (!transient(error) || !step) throw error;
      const wait = Math.max(retryPause, first + step[0] - now) + Math.floor(Math.random() * step[1]);
      if (now + wait - first > retryWindow) throw error;
      await new Promise(resolve => setTimeout(resolve, wait));
    }
  }
}
/** A module or language file that did not arrive; an error inside a loaded module is not repeated. */
export const downloadFailed = (error: unknown) => error instanceof TypeError;
