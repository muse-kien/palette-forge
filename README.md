# Palette Forge

A color palette generator with harmony rules. Pick a base color and a harmony
mode, get five swatches — click any swatch to copy its hex. Lock swatches you
like, randomize the rest, check WCAG contrast per swatch, export as CSS
variables or JSON, and save named palettes in your browser.

100% offline, no dependencies. Open `index.html` directly or serve the folder
with any static server.

## Features

- **Harmony modes** — complementary, analogous, triadic, split-complementary,
  tetradic, monochromatic; each returns exactly 5 swatches.
- **Exact color math** — hex / RGB / HSL conversions, round-tripped and tested.
- **WCAG contrast** — every swatch shows its best text color (black or white)
  and the contrast ratio.
- **Locks** — lock swatches so Randomize keeps them and only re-rolls the rest.
- **Export** — download the palette as CSS variables (`palette.css`) or JSON
  (`palette.json`).
- **Saved palettes** — save named palettes to `localStorage`, load or delete
  them later.

## Run

Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

## Test

```sh
node --test test.mjs
```

12 tests cover: hex/RGB/HSL round-trips, harmony hue math (complementary
+180°, triadic +120°/+240°, analogous ±15° steps), monochromatic lightness
order, WCAG contrast known values (black/white = 21, same color = 1), best
text color selection, seeded-random determinism, and lock survival through
regeneration.

## Files

| File | Purpose |
| --- | --- |
| `logic.js` | Pure color math (hex/RGB/HSL, harmonies, contrast, locks); shared by UI and tests |
| `app.js` | UI wiring — render, randomize, copy, export, saved palettes |
| `index.html` | Page structure (PageHeader, ControlBar, palette, saved list) |
| `styles.css` | Astryx styling — 1px borders, 8px grid, `tabular-nums` |
| `test.mjs` | Node test suite |

## License

MIT — see `LICENSE`.
