# Licensing

Copyright © 2026 Aedan Lawrence applies to original contributions. Those
contributions are offered under **GPL-3.0-or-later**. This does not relicense
material from other authors.

## SunRiser-derived material

The [upstream licensing statement](https://github.com/LEDaquaristik/sunriser/blob/3de3e3550b5d1869630eeadeecda239f6c110dfb/README.md)
licenses code and configuration under GPL version 3 unless otherwise stated.
It does not explicitly grant a later-version option. We therefore retain
**GPL-3.0-only** for the derived material and identify the combined application
as GPL-3.0-only in package metadata. The
original contributions remain separately available under GPLv3 or later.
The full GPLv3 text is in [LICENSE](LICENSE).

Credit belongs to the SunRiser project contributors, including Torsten Raudssus.
No claim is made that Aedan Lawrence owns the upstream material.

The frontend as a project builds on SunRiser's code, configuration, protocol and
workflows. Project attribution appears throughout the application and supporting
source files, including newly written components. A new implementation or a
different framework does not establish that a file was developed independently
of the upstream work. No exhaustive file-by-file independence audit has been
completed. The notices do not claim otherwise.

More specific notices identify known adapted controller modules including `src/channel-presets.ts`,
`src/channels.ts`, `src/weather.ts`, `src/sensors.ts`, `src/schedules.ts`,
`src/system.ts`, `src/recovery.ts`, `src/preferences.ts` and `src/advanced.ts`.
These incorporate the vendor's configuration catalogue, defaults or adapted
controller workflows with new TypeScript implementations and validation.
The 2026 changes include a Svelte interface,
bilingual messages, validation, readback and retry handling. This 2026 revision
changes the examples, distribution tools, notices, theme imagery and documentation.

### Sources and boundaries

SunRiser © LEDaquaristik.de and respective contributors including Torsten Raudssus.
The public repository's [dist.ini](https://github.com/LEDaquaristik/sunriser/blob/3de3e3550b5d1869630eeadeecda239f6c110dfb/dist.ini)
and README identify GPL version 3. The licence screen in the supplied SunRiser 1.006,
1.007 and 1.008 web interfaces also includes the web interface and tools in the GPLv3
statement, subject to component exceptions. The statement assigns other material to
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) unless otherwise indicated.
The public Git source differs from the later web releases. The licence classification
below reflects our reading of those notices. It is not confirmation from the manufacturer
of the rights in every later data set. Verify coverage of the specific compilations before
public distribution. No rights in reconstructed microcontroller sources are claimed. We treat the following as
adapted software and configuration under GPLv3. Keep the above credits, source
references, changes and licence notices with redistributions.

- `src/channel-presets.ts` has 42 identifiers and display colours of the public repository's
  [table](https://github.com/LEDaquaristik/sunriser/blob/3de3e3550b5d1869630eeadeecda239f6c110dfb/share/web/js/sunriser_colors_config.js),
  and its names of the lamps, of their outputs and, in German, of the pump, the valve and the
  other colours. Controllers with later releases store five more identifiers, and other
  channels for six lamps. These are needed so that settings keep their meaning. The names of
  the lights (Dawn Glow, Rotes Morgenlicht and so on), the other English names and the colours
  of the five are ours. A colour temperature or wavelength is given where the identifier states one.
- `src/timezones.json` has the public repository's [82 options](https://github.com/LEDaquaristik/sunriser/blob/3de3e3550b5d1869630eeadeecda239f6c110dfb/share/templates/form/timezone.tx),
  whose numbers controllers store. Its presets are made by `scripts/timezones.py` from the
  [tz database](https://www.iana.org/time-zones) 2026f, which is in the public domain.
- `src/sensors.ts` gives a new sensor the defaults of the public repository's
  [sensor table](https://github.com/LEDaquaristik/sunriser/blob/3de3e3550b5d1869630eeadeecda239f6c110dfb/share/web/js/sunriser_sensors_config.js).
- The modules listed above adapt
  workflows, including channel assignment, weather, restore and system settings.
  Retain upstream credit throughout the UI, including Help and localised copy. The
  project's horizon mark, inline controls and styles follow their source notices.
  No trademark permissions or manufacturer endorsement are implied.
- Earlier versions included five demonstration files from the shipped frontend.
  The current schedules in `src/examples.json` were specified for this interface
  using compatible controller identifiers. `scripts/examples.mjs` generates
  `src/recovery-demos.json`. See the adjacent data licence files. The demonstration
  fixture in `tests/glasshouse.json` is synthetic and follows the original contribution terms.
- `scripts/bee.py` incorporates earlier project packaging utilities for CDB, MessagePack
  and gzip. Retain the source notices. This does not grant rights to the package input.

### Separate materials

- [Manrope](https://github.com/google/fonts/tree/b31870aff700ab7a1d74fa0c6887d95beb9e0037/ofl/manrope) © 2018 The Manrope
  Project Authors. Variable TTF and embedded WOFF2 subset under [OFL 1.1](assets/fonts/OFL-Manrope.txt).
  No reserved font name is declared in that notice. See [recorded inputs and glyph list](assets/fonts/Manrope-ui.json),
  `scripts/subset-font.py` and `src/ui/font.css`. Retain the OFL and copyright notice.
  For the recorded subset use FontTools 4.67.0 with Brotli 1.2.1 and Python 3.14.
  System fonts supply some symbols. No system font is distributed.
- Svelte 5.57.2 (MIT), @msgpack/msgpack 3.1.2 (ISC) and Vite 8.3.8 preload code (MIT).
  Their notices are in [public/notices.html](public/notices.html), generated by
  `scripts/notices.py` from the installed packages. Development tools and dependencies
  retain their respective terms. Reassess rendered modules and bundled helpers on upgrades.
- The following photographs are separate works. Crops were downsampled and re-encoded
  for responsive display, with metadata removed. Adaptations retain the indicated licence.

- **Living Aquascape**. [Positive nihilism-2, 2021 IIAC R.25, RFLAC R.14.jpg](https://commons.wikimedia.org/wiki/File:Positive_nihilism-2,_2021_IIAC_R.25,_RFLAC_R.14.jpg) by 조재선 (Kaquascape), [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0). [Attribution and changes](assets/photo/ATTRIBUTION.txt).
- **Coral reef**. [Riffaquarien mit Garnelen, Fischen und Korallen 20](https://commons.wikimedia.org/wiki/File:Riffaquarien_mit_Garnelen,_Fischen_und_Korallen_20.jpg) by Burkhard Mücke, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). [Attribution and changes](assets/photo/themes/reef/ATTRIBUTION.txt) including aquarium design credit for Andreas Richter.
- **Deep green**. [2021 IAPLC Time](https://commons.wikimedia.org/wiki/File:2021_IAPLC_Time.jpg) by 조재선 (Kaquascape), [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). [Attribution and changes](assets/photo/themes/planted/ATTRIBUTION.txt).
- **African sun**. [Mbuna 2](https://commons.wikimedia.org/wiki/File:Mbuna_2.JPG) by User:Haplochromis, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). [Attribution and changes](assets/photo/themes/sun/ATTRIBUTION.txt).

The adaptations retain their respective [CC BY-SA 3.0 Unported](assets/photo/CC-BY-SA-3.0.txt)
or [CC BY-SA 4.0 International](assets/photo/CC-BY-SA-4.0.txt) terms. For Mbuna 2 we
choose the offered 3.0 licence. The two Kaquascape pages flag unreviewed Korean
Wikipedia imports. These credits report the source declarations, without a warranty
of title. Keep author, title, source link, additional credits, licence, disclaimers
and change information with each work, including in screenshots. Mark further edits,
keep adaptations under the same applicable terms and impose no additional restrictions
or technical protection on recipients' exercise of those rights. No endorsement is implied.
See [sources and processing](assets/photo/README.md).

### Distribution

The combined program is offered under GNU GPLv3, subject to the separate asset terms above.
It is provided without warranty to the extent allowed by law. Preserve legal notices,
source credits and change dates. Include the separate asset terms. Place a matching,
versioned source archive beside any downloadable minified build, available on equivalent
terms at no extra charge. Include preferred editable sources, library sources, required
build and installation scripts, exact dependency information, notices, and any further
source or installation information required by GPLv3. A moving repository link alone
does not identify the corresponding source. Check the conditions for your delivery method.

The optional local packager preserves manufacturer C applications, loader images and
other records. The package carries the original microcontroller notices from the supplied
input. The combined application's licence does not relicense third-party firmware.
The [vendor object archive](https://sunriser.ledaquaristik.de/objs/) is a reference.
Its existence alone does not establish a right to distribute an update or satisfy source,
installation, relinking, artwork and notice requirements. Check all of these separately
before redistributing any firmware or package.
