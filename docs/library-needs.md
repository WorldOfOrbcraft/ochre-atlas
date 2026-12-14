# Orbcraft: what this site uses and what it still needs

## 0.15.9 → 0.17.0 (2026-12-11)

Every capability added since this site's start (0.15.9), adopted or not and why.

| Capability (release) | Here | Why / how |
|---|---|---|
| `orbcraft-site` / `site.config.mjs` (0.17) | adopted | vercel.json, precompress, check, serve, smoke; deleted vercel-config.ts, precompress.ts, smoke.ts, lib/serve.ts, lighthouse.ts (174 lines) |
| `precompressAssets({extensions})`, `PRECOMPRESS_DATA_EXTENSIONS` (0.17) | adopted without `.bin` | the MOLA grid and realms are gzipped by the build and inflated by the page |
| `./perf` `measurePages`, `orbcraft-phone-perf` (0.16) | adopted | `scripts/perf.ts` (with `serveVercel`) replaces the Lighthouse script |
| `./view/interact` `mountCameraView`, `mapCameras`, gestures (0.17) | adopted | fling, double tap, Home, reduced motion; projection switch is `setModel` |
| `./overlays/pick` `pickFirst`, `pointPicker`, `pathPicker` (0.17) | adopted | replaces the nearest-dot loop and the `pickRegion` transform juggling |
| `./labels` `layoutLabels`, `regionLabelAnchors`, `graticuleLabelRequests` (0.17) | adopted | one layout: places (placeMapLabels's four positions, pixel-identical), realm names, graticule labels |
| `./content/antimeridian` `splitLayerAtAntimeridian`, `isSeamStep` (0.16/0.17) | adopted (default caps) | fixed three realms painted as complements; `caps: 'd3'` would keep them wrong (their rings run the other way) |
| `./content/model` Placement, `ClaimLink.locator`, profiles (0.17) | adopted | pack placements (stated, and the site's derived/assumed) and Gutenberg line locators, checked with `modelProfile` |
| `/geodesy` `sphereDestination`, `initialBearing` | adopted | replace build-content's own spherical helpers |
| `windForSphere`, `sphereArea` (0.17) | test only | the realm-area regression test |
| `seedPartition`, masks (0.16/0.17) | not applicable | realms overlap and leave most of Mars unclaimed: records, not a partition |
| `roundingGuard` / `verify` (0.17) | not applicable | for partitions; realms are records/v1 |
| `./content/levels` (0.17) | not needed | regions.bin is 7 KB |
| `refineRegionLayer` `surface: sphereSurface` (0.17) | not adopted | would change the realm geometry; the plane refinement is fine at this size |
| `borderClasses` (0.17) | not applicable | realms do not share borders |
| `/raster` Worker frames (0.16) | not adopted | relief is a sampled raster, not vector regions; it already decodes in a Worker |
| `/geodesy/locate` `locateOnSphere` (0.16) | not applicable | `scripts/place.ts` solves all places jointly (see needs) |
| shapefile, contours, days, frames, union, nearest, transform, triaxial (0.15.9–0.16) | not applicable | no such data or features |
| names-only `textPolicy`, name verification, relative times, ordinal eras, realms, levels (0.17) | not applicable | full-text public-domain site; dates are publication years |

Behaviour changes checked: `sphereLength` closing edge (unused), `featurePaths` winding (unused; `drawRegions` already wound),
`ringWinding` on pole-encircling rings (no longer throws; output unchanged), `modelProfile` composition (done).

## Needs (general, not site patches)

1. **`LabelProjection` should accept a d3 `GeoProjection` in its type** (already on `next`, #116): 0.17.0 needs a cast.
2. **A first-screen budget command in the site kit** (`orbcraft-site size`): this site keeps `scripts/size.ts`
   (entry + map chunk from Vite's manifest, Brotli 11, budget).
3. **`orbcraft-phone-perf` serving a build by its vercel.json** (`--dist` with `serveVercel`): today a site whose build
   moves files to `assets-br`/`assets-identity` needs a wrapper script to be measured.
4. **A warning when a region of a sphere layer paints more than half the planet** (`drawRegions`/`woundForSphere` or the
   audit): three realms here were painted as their complements for a whole version without any check noticing; a ring
   round a pole or across ±180° should be reported (or split) at build time.
5. **Joint network adjustment on a sphere**: `locateOnSphere` places one point from statements about known ones; this
   site places 40+ places at once from distances and bearings between them (many starts, robust cost, fixed points).
   A library solver for many unknown points would replace `scripts/place.ts`'s own.
6. **Graticule labels on a polar azimuthal view** read ambiguously near the centre (meridian labels beside parallel
   labels); an option to label meridians only at the rim would help.

## Not done this round

- Pixel comparison and phone measurements after the realm fix were stopped by the coordinator (machine load: headless
  pages crashed in both the old and the new build). The last full set is in docs/performance.md.

## After the 0.20.0 upgrade (2026-12-12)

Needs 1–3 above are met by 0.19/0.20: the `LabelProjection` cast is gone, `scripts/size.ts` is `orbcraft-site size`
(`firstScreen` in site.config.mjs) and `scripts/perf.ts` is `orbcraft-phone-perf --site`. Graticule labels now use
0.19's `convergence`/`limb` defaults (fewer candidates near the pole convergence and the limb; kept as more correct).
Still open: 4 (a check for regions painted as their complement), 5 (joint placement of many points on a sphere),
6 (meridian labels at the rim only on polar azimuthal views). The gzip `.bin` files stay (`readMaybeGzip` already
reads them; `storeCompressed`/`fetchBytes` would only move the gzip step into the build).

## After the 0.23.0 upgrade (2026-12-15)

The relief worker speaks `WorkerRpc`/`serveWorkerRpc`; the scripts take `wrapLongitude`, `RAD`/`DEG`,
`centralAngle` and `initialBearing` from the main entry (`content/placed.json` is byte-identical). Still open: 4–6
above, plus a hillshade over a whole `ElevationGridView` with a planet radius, azimuth/altitude and exaggeration
(`relief-decode.ts` keeps its own; `hillshadeShade` works per sample), so the MOLA shade grid could come from the library.
