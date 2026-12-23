# SunRiser modern web interface

A responsive frontend for **SunRiser 8 and 10 aquarium lighting controllers**, built
with Svelte and TypeScript. It uses the original controller’s HTTP/MessagePack API;
no separate backend, cloud account or remote assets are required by the frontend.

[![Living Aquascape Overview with reference photograph and the daily schedule of every channel on one timeline](docs/screenshots/overview-desktop-en.webp)](docs/screenshots/overview-desktop-en.webp)

*Demonstration setup, not a real readout: rendered offline on 21 December 2026 from
SR10 settings read on 24 October 2026, with firmware 1.008 and an active temperature
sensor added (see [the screenshot notes](docs/screenshots/README.md)).
The photograph is a reference aquascape, not a live view.*

## Features

- Named channel readback and precise manual drafts with explicit **Apply**.
- Daily curves, weekly programmes, numeric point editing and copy/shift tools.
- Service mode, blackout and configurable clouds, rain, thunderstorms and moonlight.
- Sensor readings, corrections, thresholds, channel responses and confirmed removal.
- Clock, network, lighting tools, diagnostics and Help.
- Controller-aware getting-started guidance and an explicit saved-settings summary.
- Backups, reviewed restores and separately confirmed firmware/reset operations.

**English and German:** the compact **EN / DE** control remembers your preference.
English is the default; switching languages preserves drafts and sends no device
requests. Fonts, translations and photography are bundled locally.

**Colour themes:** Living Aquascape (default), Coral reef, Deep green and African sun.
Choose one from the swatch menu beside **EN / DE** (in the Device menu on narrower
screens and in the Menu on phones). The choice is remembered in the browser and sends
no device requests; each theme downloads only its own reference photograph.

<a href="docs/screenshots/overview-desktop-reef.webp"><img src="docs/screenshots/overview-desktop-reef.webp" width="260" alt="Coral reef theme Overview"></a>
<a href="docs/screenshots/overview-desktop-planted.webp"><img src="docs/screenshots/overview-desktop-planted.webp" width="260" alt="Deep green theme Overview"></a>
<a href="docs/screenshots/overview-desktop-sun.webp"><img src="docs/screenshots/overview-desktop-sun.webp" width="260" alt="African sun theme Overview"></a>

One consistent startup panel explains layout/font loading, interface setup and
controller reads. Help, Diagnostics, Recovery and Lighting tools download on
first visit and remain mounted afterwards, retaining drafts across navigation.
The Help summary is read explicitly and warns when a verified save makes it old.

<a href="docs/screenshots/overview-mobile-en.webp"><img src="docs/screenshots/overview-mobile-en.webp" width="250" alt="Mobile Overview with reference aquascape and the schedule timeline of all channels"></a>
<a href="docs/screenshots/schedules-mobile-de.webp"><img src="docs/screenshots/schedules-mobile-de.webp" width="250" alt="German mobile schedule curve and point editor"></a>

[More screenshots](docs/screenshots/README.md): colour themes, Channels, desktop/mobile
Schedules, Weather, Sensors and German Overview. Select any image for its full resolution.

## Compatibility and safety

Targets **SR8/SR10**. Firmware **1.008** is the only supported release: broad frontend
coverage in isolated firmware-derived C simulators on both boards, and the verified
packaging input, with raw-PWM, sensor-removal and time-preview contract probes.
Firmware chunk retries preserve staged-file bytes in native C tests on both boards.
Complete frontend/hardware qualification remains incomplete. Other models/releases
are unverified.

Raw commands/meters use **0–1024**; firmware still applies configured limits
(ordinary dimming defaults to **1000**). Percentage settings remain independent.
Reported state, saved configuration and local drafts are distinct. Writes require
explicit actions. On running firmware **1.008** (or its Rust build, which reports
**1.008-rust**), an upload stops when a chunk gets no answer and can be continued
from the same byte with **Continue upload**. Only a chunk the controller provably
did not read is retried automatically, up to three times within 45 seconds. No
other write is ever automatically retried. Acknowledgement does not prove a physical output
changed. The webapp cannot pause Home Assistant traffic; physical SR10 Wi-Fi
contention remains unqualified.

Use a trusted network and retain backups. Network, clock, restore and firmware
operations can interrupt aquarium control or access. Read the warnings and verify
uncertain outcomes before resubmitting. Existing firmware HTTP limitations remain;
Wi-Fi access-point scanning is unsupported.

## Build and installation

Requires **Node.js 22.12+** and **Python 3.10+**. One command downloads and verifies the
inputs this repository does not store, then builds and tests:

```sh
npm run setup
```

It fetches the original [vendor v1.008 NEW.BEE](http://sunriser.ledaquaristik.de/NEW.BEE)
to the repository root and the two Pexels theme photographs (see Credits); each download
must match its recorded SHA-256 or nothing is kept. The photographs are re-encoded locally
with the reference Pillow version in `.venv-photos`. Firmware binaries and these photographs
are not tracked here. The build verifies this exact vendor SHA-256 and rejects other input:

```text
725b39aba735740b55e51c06f9626f4949454d37fe4678f72583b0d6e2415377
```

Step by step instead:

```sh
npm run fetch
npm ci --ignore-scripts
npm run check
npm run build
npm test
```

Outputs: `dist/` contains the static site; `build/NEW.BEE` is the installable
package. `build/SHA256SUMS` and `build/package.json` record its checksum/provenance.
All **51 non-website vendor records** are retained byte for byte. `npm run verify`
independently checks them and the packaged website. `npm run build` never downloads or deploys.

**Installation is a firmware update, not a website-only upload:** the package
contains original **v1.008 C applications**. Confirm the
model/version, back up configuration and use the controller’s documented update
procedure. In an existing modern interface: **Device → Recovery → Local firmware**,
select `build/NEW.BEE`, then **Review firmware update**. Follow the confirmation
warnings, keep power stable and check device readback afterward. Routine updates
do not require replacing the factory/recovery image.

## Development and testing

```sh
npm run dev      # local development server
npm run preview  # production preview; build first
npm run verify   # package integrity; build first
```

These servers bind loopback and provide no simulated API. Controller operations
need the existing API at the same origin; no physical-device connection is
configured. Edit `src/locales/en.ts` and `de.ts` together; `npm run check` validates
keys, placeholders, missing translations, copied English, fixed UI prose, Svelte
and TypeScript. Intentional shared terms and technical literals are documented in
`src/locales/exemptions.json`; stale exemptions fail the check. Retained messages
keep their keys and nested parameters until rendering, while user text stays
verbatim. These development checks add no device requests.

`npm test` runs six packaging/integrity tests. Broader browser and SR8/SR10 native
simulator tests are maintained separately in the development workspace.
Simulator/browser results are not physical-device validation.

## Credits and licences

Built on [SunRiser](https://github.com/LEDaquaristik/sunriser), its contributors,
including **Torsten Raudssus**, and LEDaquaristik hardware/firmware. Modern frontend:
**Aedan Lawrence**. [provenance.json](provenance.json) identifies the source snapshot.

Combined application: **GPL-3.0-only**; original contributions also available under
**GPL-3.0-or-later**. See [LICENSE](LICENSE), [LICENSING.md](LICENSING.md) and bundled
[third-party notices](public/notices.html), including Manrope (OFL), Svelte (MIT)
and MessagePack (ISC).

Aquascape: *Positive nihilism-2, 2021 IIAC R.25, RFLAC R.14* by **조재선**,
[original source](https://commons.wikimedia.org/wiki/File:Positive_nihilism-2,_2021_IIAC_R.25,_RFLAC_R.14.jpg),
[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/).
[Attribution and modifications](assets/photo/ATTRIBUTION.txt) cover the cropped,
resized and format-converted photograph, including its appearance in screenshots.
Adaptations retain CC BY-SA 3.0; keep the credits when redistributing. No endorsement
is implied.

Colour-theme photographs: Deep green uses *2021 IAPLC Time* by **조재선**,
[original source](https://commons.wikimedia.org/wiki/File:2021_IAPLC_Time.jpg),
[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), under the same terms as above.
Coral reef uses *Vibrant Underwater Coral Close-up Image* by **Жанна Алимкулова** and
African sun *A group of fish swimming in an aquarium* by **Santiago Sauceda González**, via
[Pexels](https://www.pexels.com/) under the [Pexels Licence](https://www.pexels.com/license/)
([archived terms](assets/photo/themes/PEXELS-LICENSE.txt)). These two are bundled only as the
Overview backdrop: they are not licensed under the GPL or Creative Commons, and the licence
does not allow redistributing them as standalone images. This repository does not store them;
`npm run setup` (or `npm run fetch`) downloads them from Pexels. Credits and modifications:
[reef](assets/photo/themes/reef/ATTRIBUTION.txt), [planted](assets/photo/themes/planted/ATTRIBUTION.txt),
[sun](assets/photo/themes/sun/ATTRIBUTION.txt).
