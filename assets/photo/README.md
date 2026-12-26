# Reference photography

The website ships 24 reviewed files. Each theme has AVIF and WebP versions for
a narrow frame (800 × 302), a wide frame (1600 × 236) and high density (3040 × 448).
The application selects one photograph. Rotation, retry and fallback do not require
an external service. No image download is part of the build.

|Theme · manifest|Work and photographer|Attribution and changes|Licence|
|---|---|---|---|
|[Living Aquascape](manifest.json)|[Positive nihilism-2, 2021 IIAC R.25, RFLAC R.14](https://commons.wikimedia.org/wiki/File:Positive_nihilism-2,_2021_IIAC_R.25,_RFLAC_R.14.jpg) · 조재선 (Kaquascape)|[Credit](ATTRIBUTION.txt)|[CC BY-SA 3.0](CC-BY-SA-3.0.txt)|
|[Deep Green](themes/planted/manifest.json)|[2021 IAPLC Time](https://commons.wikimedia.org/wiki/File:2021_IAPLC_Time.jpg) · 조재선 (Kaquascape)|[Credit](themes/planted/ATTRIBUTION.txt)|[CC BY-SA 3.0](CC-BY-SA-3.0.txt)|
|[Coral Reef](themes/reef/manifest.json)|[Riffaquarien mit Garnelen, Fischen und Korallen 20](https://commons.wikimedia.org/wiki/File:Riffaquarien_mit_Garnelen,_Fischen_und_Korallen_20.jpg) · Burkhard Mücke. Aquarium design by Andreas Richter.|[Credit](themes/reef/ATTRIBUTION.txt)|[CC BY-SA 4.0](CC-BY-SA-4.0.txt)|
|[African Sun](themes/sun/manifest.json)|[Mbuna 2](https://commons.wikimedia.org/wiki/File:Mbuna_2.JPG) · User:Haplochromis|[Credit](themes/sun/ATTRIBUTION.txt)|[CC BY-SA 3.0](CC-BY-SA-3.0.txt)|

We use the CC BY-SA 3.0 option offered for Mbuna 2. The Korean Wikipedia import
warnings on the two Kaquascape pages are retained in the credits. We rely on the
file descriptions, subject to the limits described in [LICENSING.md](../../LICENSING.md).
Keep credits, title, source, applicable terms, change notices and disclaimers with
copies. The 2026 crops retain the respective photograph licences. Mark further changes.
The photographs are separate from the GPL code. No endorsement is implied.

## Verifying the image pipeline offline

The optional source check uses Pillow 13.0.0 with libavif 1.4.2 and libwebp 1.6.0.
Supply the four local JPEGs named after the complete `original.sha256` values in the
manifests, with a `.jpg` suffix. Master URLs, dimensions and byte counts are recorded
there. Keep masters outside the checkout. From the project root run

```sh
python3 scripts/reproduce-photos.py /path/to/masters
npm run rights
```

The first command recreates each encoding in memory and checks both byte count and
SHA-256 against the reviewed record and tracked file. It never writes to the site.
EXIF orientation is applied before conversion to RGB. Each `source_crop` uses source
pixels in left, top, right, bottom order, with the right and bottom edges excluded.
A centred Lanczos fit preserves the target aspect ratio without upscaling. The mobile
frames have separate crops. No sharpening or grading is applied. Only the image data is encoded. The source ICC profile, EXIF and XMP
are omitted. The six retained aquascape AVIFs have the same encoded AV1 data and
colour signalling as before, with the redundant embedded profile removed. AVIF uses quality 58 at speed 6 with 4:4:4 colour. WebP uses quality 84
and method 6. Codec differences can change the bytes. Review changes visually and
check attribution before updating the hash-based filenames, manifests, references
and rights inventory.
