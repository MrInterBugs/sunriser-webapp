# Application screenshots

Demonstration captures of the current Living Aquascape application with colour themes
(source `ab474f4`), rendered on 21 December 2026 with Chromium 156. They show a
**demonstration setup, not a real readout**. It is based on metadata, state and selected
saved settings read from `http://192.168.0.13` on 24 October 2026 (10:46–10:48 UTC),
which reported **SunRiser10, firmware 1.007**. The photographs are reference aquariums,
not live views.

Controller reads were serialized with at least five seconds between requests.
No configuration changes or output commands were sent. The application was served
locally from recorded read responses; these captures made **no controller requests**.
Channel names, schedules and weather settings are as recorded. To show v1.008
features, the demonstration changes these values:

- the firmware reports version 1.008 with a newer version available;
- the temperature sensor's control is enabled with a 24.0–27.0 °C desired range
  (the recorded sensor was inactive, so the header showed no temperature);
- the Overview captures show a time preview at 18:30, with channel outputs taken from
  the recorded schedules at 18:30 and the levels the controller reported for the same
  percentages; their schedule timeline still marks the real time, 12:47, because a preview
  does not move it. The other pages show the recorded state at **12:47:01 device-local time**;
- the status-LED setting, never recorded, reads as unset (off).

These are locally rendered views, not a live monitoring session or physical-output
validation.

Desktop captures use a 1440×1000 viewport and include the full page. Mobile
captures use a 390×844 viewport; Overview is scrolled to the photograph and schedule
timeline, Schedules to the curve and point editor.
Fonts, images and settings have finished loading. WebP compression keeps these
images small without adding runtime assets to the application.

| Page | English | German |
| --- | --- | --- |
| Overview · desktop | [View](overview-desktop-en.webp) | [Ansehen](overview-desktop-de.webp) |
| Overview · mobile | [View](overview-mobile-en.webp) | — |
| Overview · Coral reef theme | [View](overview-desktop-reef.webp) | — |
| Overview · Deep green theme | [View](overview-desktop-planted.webp) | — |
| Overview · African sun theme | [View](overview-desktop-sun.webp) · [mobile](overview-mobile-sun.webp) | — |
| Channels · desktop | [View](channels-desktop-en.webp) | — |
| Schedules · desktop | [View](schedules-desktop-en.webp) | — |
| Schedules · mobile | [View](schedules-mobile-en.webp) | [Ansehen](schedules-mobile-de.webp) |
| Weather · desktop | [View](weather-desktop-en.webp) | — |
| Sensors · desktop | [View](sensors-desktop-en.webp) | — |

## Photograph credit

The default-theme Overview screenshots include *Positive nihilism-2, 2021 IIAC R.25, RFLAC R.14*
by **조재선 (Kaquascape)**, from
[Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Positive_nihilism-2,_2021_IIAC_R.25,_RFLAC_R.14.jpg),
licensed **[CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/)**.
The image has been cropped, resized and format-converted for the application, then
captured and compressed within these screenshots. No endorsement is implied.
Photographic adaptations remain under CC BY-SA 3.0; preserve this attribution,
licence and modification notice when redistributing them.

The Deep green theme screenshot includes *2021 IAPLC Time* by **조재선 (Kaquascape)**, from
[Wikimedia Commons](https://commons.wikimedia.org/wiki/File:2021_IAPLC_Time.jpg), licensed
**[CC BY-SA 3.0 Unported](https://creativecommons.org/licenses/by-sa/3.0/)** and adapted in
the same way; the same attribution and ShareAlike terms apply
([attribution](../../assets/photo/themes/planted/ATTRIBUTION.txt)).

The Coral reef theme screenshot includes *Vibrant Underwater Coral Close-up Image* by
**Жанна Алимкулова** and the African sun screenshots *A group of fish swimming in an
aquarium* by **Santiago Sauceda González**, both via Pexels under the
[Pexels Licence](https://www.pexels.com/license/) ([archived terms](../../assets/photo/themes/PEXELS-LICENSE.txt);
[reef](../../assets/photo/themes/reef/ATTRIBUTION.txt), [sun](../../assets/photo/themes/sun/ATTRIBUTION.txt)).
They appear here only as part of the interface; they are not licensed under the GPL or
Creative Commons and are not offered for reuse on their own.

[Full photographic attribution](../../assets/photo/ATTRIBUTION.txt) ·
[Licence text](../../assets/photo/CC-BY-SA-3.0.txt) ·
[Other licences and notices](../../LICENSING.md)
