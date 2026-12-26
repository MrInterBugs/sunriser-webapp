# Glasshouse aquarium

These illustrations use an invented SR10 fixture. Every value is synthetic, including the schedule,
clock, LAN address, temperature probe and output readings. The photographs show separate reference
scenes. No screenshot measures real performance.

[Fixture](../../tests/glasshouse.json) · 19 December 2026 at 13:20 CET · firmware label 1.008.
Six daily channels, five lit, one evening channel at zero, four spare. A cloud profile is assigned
to channels 1, 3 and 5. There is no active dimming. The simulated sensor reads 24.8 °C.

|View|Reference photograph|
|---|---|
|[Channels · desktop · EN](channels-desktop-en.webp)|None|
|[Overview · desktop · DE](overview-desktop-de.webp)|Living Aquascape|
|[Overview · desktop · EN](overview-desktop-en.webp)|Living Aquascape|
|[Overview · desktop · EN](overview-desktop-planted.webp)|Deep green|
|[Overview · desktop · EN](overview-desktop-reef.webp)|Coral reef|
|[Overview · desktop · EN](overview-desktop-sun.webp)|African sun|
|[Overview · mobile · EN](overview-mobile-en.webp)|Living Aquascape|
|[Overview · mobile · EN](overview-mobile-planted.webp)|Deep green|
|[Overview · mobile · EN](overview-mobile-reef.webp)|Coral reef|
|[Overview · mobile · EN](overview-mobile-sun.webp)|African sun|
|[Schedules · desktop · EN](schedules-desktop-en.webp)|None|
|[Schedules · mobile · DE](schedules-mobile-de.webp)|None|
|[Schedules · mobile · EN](schedules-mobile-en.webp)|None|
|[Sensors · desktop · EN](sensors-desktop-en.webp)|None|
|[Weather · desktop · EN](weather-desktop-en.webp)|None|

## Image credits

- **Living Aquascape**. [Positive nihilism-2, 2021 IIAC R.25, RFLAC R.14.jpg](https://commons.wikimedia.org/wiki/File:Positive_nihilism-2,_2021_IIAC_R.25,_RFLAC_R.14.jpg) by 조재선 (Kaquascape), [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0). [Attribution and changes](../../assets/photo/ATTRIBUTION.txt).
- **Coral reef**. [Riffaquarien mit Garnelen, Fischen und Korallen 20](https://commons.wikimedia.org/wiki/File:Riffaquarien_mit_Garnelen,_Fischen_und_Korallen_20.jpg) by Burkhard Mücke, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). [Attribution and changes](../../assets/photo/themes/reef/ATTRIBUTION.txt) including aquarium design credit for Andreas Richter.
- **Deep green**. [2021 IAPLC Time](https://commons.wikimedia.org/wiki/File:2021_IAPLC_Time.jpg) by 조재선 (Kaquascape), [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). [Attribution and changes](../../assets/photo/themes/planted/ATTRIBUTION.txt).
- **African sun**. [Mbuna 2](https://commons.wikimedia.org/wiki/File:Mbuna_2.JPG) by User:Haplochromis, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). [Attribution and changes](../../assets/photo/themes/sun/ATTRIBUTION.txt).

The reference photographs were cropped, resized and encoded for the interface. These captures
render them with the interface and re-encode the result to WebP. Preserve the title, author,
source, licence, changes, additional credits and rights notices with shared images. No endorsement
is implied. For each photograph-bearing screenshot, the project’s shareable contributions to the composite follow
that photograph’s indicated CC BY-SA version. The underlying program and separate components
retain their licences. Screens without a photograph follow the combined application's GPLv3
terms for our contributions. See [licensing](../../LICENSING.md) and [notices](../../public/notices.html).

## Capturing the examples again

Run `npm run build` from the website root. Use a separate tools directory with
Playwright 1.64.1, Chromium 156.0.8078.4 and cwebp 1.6.0 on PATH. Set
`PLAYWRIGHT_BROWSERS_PATH` to the matching browser cache if needed. No firmware or
controller is needed. The tools are optional and separate from the website lockfile.

```sh
export PLAYWRIGHT_ROOT=/path/to/tools
node scripts/glasshouse.mjs
diff -qr build/glasshouse docs/screenshots
```

Expect only this README to be unique to the documentation directory on an exact
reproduction. Different platforms, fonts or codecs can change the pixels. Review
changes before replacing the screenshots and updating `assets/rights.json`.

The script intercepts all requests against an isolated loopback origin. It responds
to read-only API requests from the fixture, blocks external requests and writes,
and serves the real built files and unmodified credits. Each fresh context fixes time
in Europe/Berlin, DPR 1 and reduced motion. The overview loads only its own image.
Desktop captures use the full page at 1440 × 1000. Phone views at 390 × 844 focus
on the photo or graph. WebP quality 94, method 4, with no EXIF, XMP or ICC profile.
Never restore this fixture to equipment.
