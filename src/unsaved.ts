/*
 * SPDX-License-Identifier: GPL-3.0-or-later
 * Copyright (C) 2026 Aedan Lawrence (original contributions).
 * Part of the modern frontend adapted from the SunRiser project and its workflows.
 * Upstream: https://github.com/LEDaquaristik/sunriser
 * Frontend adaptation (2026); see LICENSING.md and LICENSE.
 * Third-party material retains its own terms.
 */
// Pages keep their drafts while the user navigates inside the app, so only leaving or reloading
// the page can lose them. Every draft bar reports its dirty state here; the page asks the browser
// to confirm before it unloads while any draft is unsaved.
const dirty = new Set<symbol>();
export const markDirty = (id: symbol, on: boolean) => void (on ? dirty.add(id) : dirty.delete(id));
export const hasUnsaved = () => dirty.size > 0;
export function guardUnload(event: BeforeUnloadEvent) {
  if (!hasUnsaved()) return;
  event.preventDefault();
  event.returnValue = "";
}
