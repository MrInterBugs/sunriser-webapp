// SPDX-License-Identifier: GPL-3.0-or-later
// Copyright (C) 2026 Aedan Lawrence (original contributions). See LICENSE and LICENSING.md.
import {registerCatalogue, catalogueLoaded, type Locale, type Catalogue} from './messages.js';
import {withRetry, downloadFailed} from './read-retry.js';
// Each language is a separate on-demand build chunk; only the selected one downloads.
const catalogueModules: Record<Locale, () => Promise<Catalogue>> = {
  en: () => import('./locales/en.js').then(module => module.en),
  de: () => import('./locales/de.js').then(module => module.de),
};
export async function loadCatalogue(locale: Locale) {
  if (catalogueLoaded(locale)) return;
  // The startup loader repeats a failed download of the application (a TypeError). This one has already been
  // repeated, so it must end startup with an error of another kind.
  registerCatalogue(locale, await withRetry(catalogueModules[locale], downloadFailed).catch(() => { throw Error('catalogue'); }));
}
