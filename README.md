# Teeboo Switches

A page that compares my keyboard switches and exports print-ready PNG graphics (up to 8K, A1 at 300 dpi and beyond).

## Running it

Double-click `start.bat` or run `python server.py`. The page opens at `http://127.0.0.1:8765/`.

The page has to run through this local server. If you open `index.html` straight from disk, the browser will not let you export graphics that contain images.

## Structure

```
switches/
  <Switch name>/
    switch.json   data: type, silent, specs, datasheet links
    avatar.png    photo/render of the switch (ideally a PNG with a transparent background)
    chart.png     force curve from the datasheet
  _template/      template for a new switch (folders starting with "_" are skipped)
```

The switch list is built from the folders on the fly. To add, remove or rename a switch, change its folder and click **Reload data from folders**.

- Images can be png, jpg, webp, svg or avif. The avatar's file name must contain `avatar`; the chart's must contain `chart`.
- `type` is `linear`, `tactile` or `clicky` and sets the switch's colour on the graphics. `silent` adds a SILENT badge.
- `order` sets the order; `accent` (e.g. `"#ff8800"`) overrides the colour.
- `docs` is a link or a list of links to the manufacturer's documentation. They appear at the very bottom of each card.
- Give numeric values in `specs` as numbers: forces in gf, travel in mm. Empty values show as "—".

## Export

- **Poster** shows cards for the selected switches: avatar, type, specs and chart.
- **Spec comparison chart** puts actuation force, bottom-out force, pre-travel and total travel side by side as bars.
- **Single switch card** is a separate graphic per switch, with a button to export all of them at once.

Everything except the images is drawn as vectors at the target resolution, so text and bars stay sharp even at 8K. How sharp the avatar and chart look depends on the source files, so use the largest ones you can. The saved PNG has its DPI set, so print software knows the size in centimetres straight away.

The values in `specs` come from manufacturer documentation where available; links are in `docs` and `sources`.

## Credits & sources

This is a personal, non-commercial hobby project. Everything below belongs to its authors; if you own any of it and want it removed, open an issue.

**Force curves.** Every chart keeps the manufacturer's curve as published (red/black or the maker's own colours). Where a community measurement of a real switch exists, it is drawn on top in blue (dark: press, light: return).

| Switch | Datasheet curve | Measured curve |
|---|---|---|
| Kailh Box Jade | Kailh product page | [ThereminGoat](https://github.com/ThereminGoat/force-curves/tree/main/Kailh%20Box%20Jade) |
| Kailh Speed Copper | Kailh datasheet (KHA-PG1511) | [ThereminGoat](https://github.com/ThereminGoat/force-curves/tree/main/Kailh%20Speed%20Copper%20(Plate%20Mount)) |
| Kailh Speed Pink | Kailh product page | [ThereminGoat](https://github.com/ThereminGoat/force-curves/tree/main/Kailh%20Speed%20Pink) |
| NuPhy Mint | NuPhy product page | [ThereminGoat](https://github.com/ThereminGoat/force-curves/tree/main/NuPhy%20Mint) |
| Kailh Box Jellyfish | Kailh datasheet (CPG1511F01S80-1) | none published |
| Kailh Deep Sea Pink PRO | product card via kbd.news | none published |
| Durock Shrimp T1 | none published | [Pylon / bluepylons](https://github.com/bluepylons/Open-Switch-Curve-Meter), CC BY 4.0 |
| Gazzew U4 RGB V3 | none published | [Pylon / bluepylons](https://github.com/bluepylons/Open-Switch-Curve-Meter) (Boba U4 62 g), CC BY 4.0 |

- **ThereminGoat** – [force-curves](https://github.com/ThereminGoat/force-curves): raw measurement data, used with credit.
- **Pylon (bluepylons)** – [Open Switch Curve Meter](https://github.com/bluepylons/Open-Switch-Curve-Meter): measurements licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); the Durock and Gazzew charts are redrawn from that data.
- **Manufacturer datasheets** – Kailh (Kaihua Electronics) and NuPhy; the `datasheet.pdf` files in the Copper and Jellyfish folders are copies of files Kailh publishes for download.
- **Switch photos** come from manufacturers' and sellers' product listings (the backgrounds were cut out for this page).
- Specs were cross-checked with [kbd.news](https://kbd.news), [Milktooth](https://milktooth.com), [Kinetic Labs](https://kineticlabs.com) and sellers' descriptions; each switch's `switch.json` lists its exact sources.

## License

- **Code** (`app.js`, `server.py`, `index.html` and the other source files): [MIT](LICENSE), © 2026 teeboo.
- **My own content** (switch descriptions and data in `switch.json`, the Durock and Gazzew charts redrawn from Pylon's data, the blue measurement overlays): [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). If you reuse it, credit the author with both the nick **teeboo** and a link to the profile **https://github.com/LigasN** (for example "teeboo – https://github.com/LigasN"), and say what you changed. For the redrawn charts, credit Pylon (bluepylons) as well.
- **Third-party material** (switch photos, manufacturer datasheets and charts, the PDFs, ThereminGoat's measurements) is **not** covered by these licences. It belongs to its owners, listed under [Credits & sources](#credits--sources).