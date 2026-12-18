/*
 * SPDX-License-Identifier: GPL-3.0-or-later
 * Copyright (C) 2026 Aedan Lawrence (original contributions).
 * Part of the modern SunRiser frontend; see LICENSING.md and LICENSE.
 */
/** The part of the visual viewport no app chrome covers: below a sticky override bar and above the
 * phone dock, the phone override bar and the activity note. Focus helpers keep controls inside it. */
export function openViewport(margin = 12) {
  const viewport = window.visualViewport;
  let top = (viewport?.offsetTop ?? 0) + margin;
  let bottom = (viewport?.offsetTop ?? 0) + (viewport?.height ?? innerHeight) - margin;
  for (const selector of ['.mobile-dock', '.override-slot', '.note-slot']) {
    const element = document.querySelector<HTMLElement>(selector);
    if (!element?.getClientRects().length) continue;
    const box = element.getBoundingClientRect(), position = getComputedStyle(element).position;
    if (box.height < 1) continue;
    if (position === 'fixed') bottom = Math.min(bottom, box.top - 8);
    else if (position === 'sticky' && box.top <= top) top = Math.max(top, box.bottom + 8);
  }
  return {top, bottom};
}
