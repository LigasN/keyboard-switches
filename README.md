# Switch comparison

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
