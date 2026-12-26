# SunRiser modern web interface

An unofficial responsive frontend for **SunRiser 8 and 10 aquarium lighting controllers**, built
with Svelte and TypeScript. It uses the original controller’s HTTP/MessagePack API.
No separate backend, cloud account or remote assets are required by the frontend.

[![Living Aquascape Overview with Glasshouse demonstration and the daily schedule of every channel on one timeline](docs/screenshots/overview-desktop-en.webp)](docs/screenshots/overview-desktop-en.webp)

*Glasshouse is a [synthetic aquarium](docs/screenshots/README.md).
The four themes use credited reference photographs.*

## Features

- Named channel readback and precise manual drafts with explicit **Apply**.
- Daily curves, weekly programmes, numeric point editing and copy/shift tools.
- Service mode, blackout and configurable clouds, rain, thunderstorms and moonlight.
- Sensor readings, corrections, thresholds, channel responses and confirmed removal.
- Clock with optional [moonlight location](#moonlight-location), network, lighting tools, diagnostics and Help.
- Controller-aware getting-started guidance and an explicit saved-settings summary.
- Backups, reviewed restores and separately confirmed firmware/reset operations.

**English and German**. the compact **EN / DE** control remembers your preference.
English is the default. switching languages preserves drafts and sends no device
requests. Fonts, translations and photography are bundled locally.

**Colour themes include** Living Aquascape (default), Coral reef, Deep green and African sun.
Choose one from the swatch menu beside **EN / DE** (in the Device menu on narrower
screens and in the Menu on phones). The choice is remembered in the browser and sends
no setting changes to the device. Overview downloads only the selected photograph.

<a href="docs/screenshots/overview-desktop-reef.webp"><img src="docs/screenshots/overview-desktop-reef.webp" width="260" alt="Coral reef theme Overview"></a>
<a href="docs/screenshots/overview-desktop-planted.webp"><img src="docs/screenshots/overview-desktop-planted.webp" width="260" alt="Deep green theme Overview"></a>
<a href="docs/screenshots/overview-desktop-sun.webp"><img src="docs/screenshots/overview-desktop-sun.webp" width="260" alt="African sun theme Overview"></a>

[All 15 Glasshouse screenshots and how to reproduce them](docs/screenshots/README.md)

One consistent startup panel explains layout/font loading, interface setup and
controller reads. Help, Diagnostics, Recovery and Lighting tools download on
first visit and remain mounted afterwards, retaining drafts across navigation.
The Help summary is read explicitly and warns when a verified save makes it old.

<a href="docs/screenshots/overview-mobile-en.webp"><img src="docs/screenshots/overview-mobile-en.webp" width="250" alt="Mobile Overview with Glasshouse demonstration and the schedule timeline of all channels"></a>
<a href="docs/screenshots/schedules-mobile-de.webp"><img src="docs/screenshots/schedules-mobile-de.webp" width="250" alt="German mobile schedule curve and point editor"></a>

## Compatibility and safety

Targets **SR8/SR10** with firmware **1.008**. Tests use synthetic browser fixtures and
isolated native firmware simulators. Those tests cannot establish safety on real
equipment. Other models and releases are unverified.

Raw commands/meters use **0–1024**; firmware still applies configured limits
(ordinary dimming defaults to **1000**). Percentage settings remain independent.
Reported state, saved configuration and local drafts are distinct. Writes require
explicit actions. On running firmware **1.008** (or its Rust build, which reports
**1.008-rust**), an upload stops when a chunk gets no answer and can be continued
from the same byte with **Continue upload**. Only a chunk the controller provably
did not read (HTTP 413 or 503) is retried automatically, up to three times within 45 seconds. No
other write is ever automatically retried. Acknowledgement does not prove a physical output
changed. The webapp cannot pause Home Assistant traffic. Physical SR10 Wi-Fi
contention remains unqualified.

Use a trusted network and retain backups. Network, clock, restore and firmware
operations can interrupt aquarium control or access. Read the warnings and verify
uncertain outcomes before resubmitting. Existing firmware HTTP limitations remain.
Wi-Fi access-point scanning is unsupported.

## Moonlight location

On a compatible SR8 or SR10, open **Clock** and select **Moonlight location → Custom location**.
This sets one location for all moonlight profiles. The time zone, daylight saving
and daily lighting schedules stay independent.

1. Enter latitude (−90 to 90) and longitude (−180 to 180) in decimal degrees.
   Use a minus sign for south or west. A dot or comma and up to six decimal places
   are accepted. For example, enter `−33.8688` and `151.2093` for Sydney.
2. If available, **Use my current location** fills the draft only when you request it.
   The browser may ask for permission and use its own location provider. Manual
   entry works without that permission and on plain HTTP controller addresses.
3. Review the values and save the Clock settings. The website reads the saved
   values back. To clear a custom pair, choose **SunRiser default (western Germany)**
   and save. Entering two zeroes selects a real location.

The controls appear only when the running controller advertises
`capabilities.moon_location = 1` in `/firmware.mp`. The original manufacturer
firmware and older Rust builds do not advertise this capability. Updating just
the website cannot enable it. The optional package below installs the original
C applications.

**Backups can contain precise coordinates.** Keep them private and keep a backup
from before enabling this feature if you may return to older firmware. Recovery
blocks backups containing `moon_location` on unsupported controllers, even if the
value is an explicit reset. On a compatible controller, restoring a backup without
this key leaves the current location unchanged.

## Static website

Use **Node.js 22.12+**, npm and **Python 3.10+** (including a `python3` command).
All four themes are included in a clean checkout. The 24 reviewed files are in
`public/p/`. The build checks their hashes and refuses missing, changed and unexpected
assets. Neither image masters nor image-processing tools are needed. See
[photography](assets/photo/README.md) to reproduce them separately.

```sh
npm run setup
```

This installs the locked dependencies with lifecycle scripts disabled, checks the sources,
builds the site in `dist/` and runs the static tests. It needs npm registry access only
when the required packages are missing from your cache. It fetches no firmware or photos.
For an offline installation with a prepared cache, run these steps individually.

```sh
npm ci --offline --ignore-scripts
npm run check
npm run build
npm test
```

After installation `npm run build` checks rights inputs, generated notices, examples and
font coverage, then creates the static files. It does not update a controller or assemble
firmware. A previous `build/` may still contain older files. Never infer a successful
package build from their presence. The static site needs a compatible same-origin API
for controller functions.

## Optional local firmware package

**This is a full firmware update.** For local use, supply your own authorised, unchanged
manufacturer **1.008** `NEW.BEE` at the repository root. This project provides no firmware.
The expected file is 1,255,301 bytes. Verify its origin independently. The SHA-256 pin is

```text
fde5a8c9f53ea5a916fba926436b392687db4a6c8d7f4d133d902e219ef3a206
```

```sh
npm run package
```

This checks the input, rebuilds the site, replaces the web records, attaches the supplied
microcontroller notices to the packaged notices page and verifies the result. It also runs
the package tests. Require success throughout. `build/NEW.BEE` is the output. Run `npm run verify` to check it again. `build/SHA256SUMS`
and `build/package.json` record its checksum and contents. All **52 non-web records** retain
their original keys and value bytes, including both C applications and both loader images.
The package includes neither a Rust application nor a separate website-only updater.
The separate Rust firmware workflow can use this verified package as its website input.
It must verify the assembled package and the selected applications independently.
Check [distribution conditions](LICENSING.md) before sharing any output.

Only proceed if installing the original C applications is intended. This can replace
Rust firmware and remove support for newer features. Check board, version, power and
storage. Download a fresh configuration backup and make sure you can recover access.
In an existing modern interface, open **Device → Recovery → Local firmware**, select
`build/NEW.BEE`, then **Review firmware update**. Follow the manufacturer's procedure
and all confirmation warnings. Keep power stable. Check the running version, settings
and website after reboot. Upload acknowledgement alone does not establish installation.
Leave the factory image and resident bootloader alone.

The four credited themes and locked inputs produced the following local reference
package with SHA-256 `a9c116b8c24a91d7889f2051e317b6f6313a11af93efa510d58edbb7ee867387`
(3,903,359 bytes, 40 assets). Builds can vary by toolchain. This is a comparison
value, never a substitute for verification against the supplied input.

### Trying a lighting example

Preview locally in Recovery. Riverbank uses channels 1–2, Malawi and Woodland 1–3,
Planted tank and Reef 1–4. A confirmed restore changes the listed colour IDs, daily
managers and schedules. Other settings remain, including limits, on/off modes, weather
and sensor actions. Check each assignment and back up first. Use only suitable dimmable
lighting. An older backup restores only keys it contains. It cannot remove a new
key that was absent when the backup was made. Verify saved values after restart.
Never apply these examples to pumps, valves or switched loads. They are starting
points for review. No intensity is guaranteed suitable for your aquarium.

## Development and testing

```sh
npm run dev      # local development server
npm run preview  # production preview; build first
npm run verify   # verify an existing local package
```

These servers bind loopback and provide no simulated API. Controller operations
need the existing API at the same origin; no physical-device connection is
configured. Edit `src/locales/en.ts` and `de.ts` together. `npm run check` validates
keys, placeholders, missing translations, copied English, fixed UI prose, Svelte
and TypeScript. Intentional shared terms and technical literals are documented in
`src/locales/exemptions.json`; stale exemptions fail the check. Retained messages
keep their keys and nested parameters until rendering, while user text stays
verbatim. These development checks add no device requests.

`npm test` checks the standalone build. `npm run test:package` runs the separate package
suite. `npm run rights` verifies the reviewed inputs. After intentional changes review
the originals and licences, update `assets/rights.json` explicitly, run
`node scripts/examples.mjs --write` for edited plans and `python3 scripts/notices.py`
for updated notices. Review the generated changes and run all applicable tests again.
Browser and simulator checks are separate. They do not prove physical device behaviour.

The [Glasshouse guide](docs/screenshots/README.md) lists all 15 demonstration views,
including all four themes on desktop and phone, their credits and the capture command.

## Credits and licences

Built on [SunRiser](https://github.com/LEDaquaristik/sunriser) by LEDaquaristik.de and
contributors including Torsten Raudssus. Modern frontend contributions by Aedan Lawrence.
Product names identify compatible equipment. No affiliation or endorsement is implied.

The combined application is **GPL-3.0-only**, without warranty to the extent allowed by law.
Original contributions remain available under **GPL-3.0-or-later**. See [LICENSE](LICENSE),
[LICENSING.md](LICENSING.md), [source provenance](provenance.json) and the bilingual
[local notices](public/notices.html) for Svelte and the Vite preload helper (MIT),
MessagePack (ISC), Manrope (OFL) and photographs.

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
