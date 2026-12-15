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

## After the 0.24.0 upgrade (2026-12-15)

Met and adopted:

- **Whole-grid hillshade** (the 0.23 note above): `hillshadeGrid(grid, {radiusM: 3_389_500, style: {light:
  hillshadeLight(315, 45), clamp: [0, Infinity]}, exaggeration: 12, minCosLatitude: 0.05})` of `./terrain` replaces
  `relief-decode.ts`'s `hillshade()` and `CELL_M`. Every row but the two pole rows is identical to the site's loop
  (max difference 0); the pole rows differ by at most 0.02 in shade because the library takes the one-sided difference
  over one cell where the site divided it by two.
- **Palette registry**: the MOLA ramp is registered as `ochre-mars` (`registerElevationPalette`) and painted with
  `packElevationPalette` + `writeShadedElevationColor`; the site keeps its `0.35 + 0.9 · shade` brightness. Pixels are
  byte-identical to the old `colourAt` over the whole elevation and shade range.
- **Placement legend and badge**: `PlacementLegend` (map) and `PlacementBadge` (entry page) of `./react/model` with a
  page-side registry of the three bases (`src/content/placement.ts`); the map's own marks stay, drawn by CSS on
  `data-basis`.
- **Projection names**: `orthographicLabel`, `equirectangularLabel`, `equalEarthLabel`, `mollweideLabel`,
  `azimuthalEquidistantLabel` in place of the site's table (the menu now reads the library's names, e.g. 正射 /
  Orthographic instead of 球面 / Globe).

Status of the earlier needs: 5 (joint placement of many points) is met by `locateOnSphere` per the 0.24 geo notes
(any number of free points, robust weights, fixed points); `scripts/place.ts` is kept this round because a rebuild
needs `.local/sources` and `content/placed.json` must stay byte-identical. Still open: 4 (complement-painted regions),
6 (meridian labels at the rim), the time-sliced `renderElevationPalette` (`paintReliefSliced`).

Deferred from the 0.24 plan: a Three globe of Mars with MOLA displacement (large: a new lazy view, three.js in a
chunk), share images and a turntable from `./production` with a `scientific` MOLA source (no page uses share images
yet), a placement facet on the search page, stereographic and interrupted Mollweide in the menu.

## After the 0.25.0 upgrade (2026-12-15)

Met and adopted:

- **Time-sliced palette render** (the open need above): `renderElevationPaletteSliced` with the site's brightness as the
  request's `shade` function replaces `paintReliefSliced`'s own loop; the coarse picture is `renderElevationPalette`
  with the raster cache. Colours are identical; the full picture now counts limb pixels by the library's visitor (the
  coarse picture's rule): 853 of 540,000 px differ on the orthographic globe at 900 × 600.
- **Projection menu**: `./projections/catalog` choices (`orthographicChoice` … `interruptedMollweideChoice`) replace the
  site's list, lazy table and registration set; stereographic (opens on a pole) and interrupted Mollweide are new.
- **Budgets**: `firstScreen.budget` is gone from site.config.mjs (sizes printed only); no budget need remains.

Site work done: a placement-basis filter on the search page (the site's flat index, not a content pack, so it filters
`IndexEntry.basis` with the registry's words rather than through `placementFacet`).

Still open: 4 (a check for regions painted as their complement; the 0.25 lobe fix covers drawing under lobed maps,
not an audit), 6 (meridian labels at the rim of polar azimuthal views). Deferred again: a Three globe of Mars with
MOLA displacement and share images or a turntable from `./production` (both large; the plan ranks them after the
items above), `scripts/place.ts` on `locateOnSphere` (needs `.local/sources` to rebuild and a byte-identical
`content/placed.json`).

## After the 0.26.0 upgrade (2026-12-15)

Met and adopted (every item the 0.25 round left open):

- **4, complement-painted regions**: `auditRegionCoverage` of `./overlays` audits the realms in `tests/data.test.ts`
  (in place of the site's area sum). It found five realms wound the other way from d3; `build-content.ts` now stores
  them `woundForSphere`, so d3, GeoJSON exports and plane painters read them right too.
- **6, meridian labels at the rim**: `graticuleLabelRequests(..., {rim})` names the meridians where they end at the rim
  of the stereographic and azimuthal polar views.
- **Search facets**: `./content/search-facets` (`searchFacetsOfItems`, `facetFilter`, `facetCounts`) and `./react/content` `FacetFilter` over the flat index
  (placement and a new layer facet) replace the search page's own buttons.
- **`scripts/place.ts` on `locateOnSphere`**: the site's pattern search is gone; every place moves by at most 0.03°.
- **Share picture and turntable**: `./production` (`createRegistry`, `createProducer`) with a `scientific` MOLA source
  writes `public/share` (og:image, a 16 s turntable on the About page, a manifest of what they show).
- **Three globe of Mars**: a lazy `GlobeView` chunk (three, `./three/planet` `PlanetObject`) shows the MOLA relief
  standing out of the globe (exaggeration ×1/×4/×8/×16, the reader's choice and labelled), coloured by the map's
  ramp, with the novels' places and IAU names on it; the camera is `mountCameraView` + `mapCameras('orthographic')` and
  is shared with the flat map both ways. Checked by the `globe-3d` smoke route.

New needs (small):

1. **A land-only terrain material** (`PlanetSurface.setTerrainStyle({sea: false})` or similar): the material shades only
   where `height - seaLevel >= 0`, so the globe sets the sea level at -8,200 m (below every MOLA node) and registers a
   second copy of the ramp shifted by as much (`ochre-mars-floor`).
2. **Screen positions of surface points on a `PlanetObject`** (lon, lat, elevation, exaggeration → pixel and a
   front-side test): `GlobeView` projects its places and labels with its own `unitPosition` × radius × exaggeration and a
   limb test; the same helper would let `./labels` lay out names over any Three planet.
3. **`ElevationGrid.values` as any typed array on the GPU path**: the worker hands over a `Float32Array`, but the
   type admits others, so the globe copies to `Float32Array` when needed.

## After the 0.27.0 upgrade (2026-12-15)

Adopted:

- **Styles**: `styles/tokens.css`, `base.css`, `components.css`, `ui.css`. The site's `:root` is `--oc-*` overrides (ochre,
  rust and gold, dark only with `data-oc-theme="dark"`); `--rust`, `--sci` and `--edi` stay site roles. The site's
  `.sr-only`, `color-scheme`, page font, `.foot`, `.chips`, `.cards`, `.close` and the CSS-drawn placement marks are gone.
- **Shell**: `SiteShell`, the router (`Link`, `navigate`, `usePath`, `useSearchParams`) and `LanguageToggle` replace
  `src/nav.ts` and the header and footer of `src/shell.tsx`; the notice text stays the site's.
- **Components**: `ProjectionSelect`, `LayerToggles`, `ZoomControls` (new on the map), `MapCard` (the place panel),
  `Chips`, `EntryCard`, `Badge` (the layer tags), `StateMessage` (loading). `PlacementLegend`/`PlacementBadge` take
  glyphs (`●`, `○`, `◌`) for the map's marks instead of CSS `::before` circles.
- **Map style**: `mergeTheme(themeFor('darkTerrain', 'dark'), …)` in `src/map/theme.ts` holds the canvas colours and
  fonts (sphere, graticule and its labels, realm outlines, canals as `line.river`, cities as `point`, place and realm
  names); the flat map and the 3D globe read it. The IAU names and the meridians of Horz keep site colours (no theme
  field). Dark only, so no `watchColorScheme`.

Still open (from 0.26.0, not in 0.27.0): a land-only terrain material for `PlanetSurface`, screen positions of surface
points on a `PlanetObject`, `ElevationGrid.values` typed for the GPU path.

New:

1. **`ProjectionSelect` `disabled`**: the menu is wrapped in a `fieldset disabled` while the 3D globe shows.
2. **A theme field for a scientific point layer** (a second `point` style, or `point.kinds`): the IAU names are drawn as
   crosses in their own colour and italic face beside the novels' cities.
