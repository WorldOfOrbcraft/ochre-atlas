# Data provenance

The atlas keeps three kinds of statement apart, in the data, on the map and on every entry:

| Kind | `Claim.nature` | What it is | Where it comes from |
|---|---|---|---|
| Scientific | `scientific` | the real Mars | MOLA MEGDR, IAU Gazetteer, IAU radius |
| Stated in the novels | `editorial` | what one of the seven public-domain novels says | facts with book, Project Gutenberg line and a verified quote |
| Illustrative | `illustrative` | the site's reconstruction | positions of the novels' places on the real planet, realm outlines, canal courses |

## Pipeline

```
.local/sources/ (not committed: PG texts, MOLA .img, IAU .dbf)
  │ scripts/build-data.ts ─────────────► src/map/data/mola-0p5.bin, src/content/iau-features.json
  │ Haiku extraction (content/briefs) ─► .local/extract/pg*.json ─ quote check ─► pg*.checked.json
  │ scripts/merge-extract.ts (+ content/manual-extract.json) ─► content/entities.json   (219 entities, 586 facts)
  │ Haiku writers (content/briefs/writers.md) ─► content/entries/*.json                (bilingual text)
  │ scripts/place.ts (content/placement.json) ─► content/placed.json                  (positions, residuals, Horz)
  └ scripts/build-content.ts ─► src/generated/{atlas-index.json, regions.bin}, public/data/entries/<id>.json
                                public/data/ochre-atlas.pack.json (orbcraft.content/v1)
```

`bun run check` runs `scripts/check-content.ts`, which rebuilds the outputs in memory and fails if a committed output
is stale.

## Scientific layer

- **Relief.** The source is MGS MOLA MEGDR `MEGT90N000CB.IMG`: 1440 × 720 cells at 0.25°, MSB int16, metres above
  the areoid, cell centres at 0.125° + k/4. `scripts/build-data.ts` averages each 2 × 2 block of cells onto a 0.5° node
  grid (721 × 361 nodes, −180…180°E, 90…−90°N), rounds to steps of 20 m, stores the differences along each row as
  int16 LE and gzips the result (196 KB). This is a display copy; the source file is not modified. The page decodes it
  (`src/map/terrain.ts`), derives a hillshade (sun from 315°, 45° up, 12× vertical exaggeration, for display only),
  and colours pixels with Orbcraft's `RasterProjectionCache` pixel-to-coordinate lookup and `sampleElevation`.
- **Names.** From the USGS Gazetteer shapefile `MARS_nomenclature_center_pts` (2026-12-10 build): IAU-adopted
  features above a size threshold per kind, plus craters named for people connected with the novels or with Mars
  mapping (Burroughs, Lowell, Schiaparelli, Wells, Antoniadi, Flammarion, Gale, Jezero, Huygens). That is 118
  features. Longitudes are converted from 0–360°E to −180…180°E. The Chinese names (`content/iau-zh.json`) are the
  site's renderings.
- **Radius.** 3,389.5 km (IAU WGCCRE 2015, mean radius). It is used for distances and for the hillshade's cell size.
  MOLA heights refer to the areoid (mean equatorial radius 3,396 km).

## Novels → real Mars (illustrative)

The novels give positions in a frame of their own: latitude, with the real equator and poles, and karads (degrees)
east or west of the meridian of Horz. `content/placement.json` lists:

- **fixed** positions: stated outright (Dusar, Aaanthor, the Lost Sea of Korus at the south pole) or the centre of a
  stated area (Gathol);
- **constraints**: 48 statements of distance (haads, karads, Earth miles), bearing, latitude range or difference in
  longitude, each with its `pg<id>:<line>`;
- **priors**: weak assumptions where the text gives only a hint (Kadabra near the north pole, Kaol on the equator,
  the latitude of Horz);
- **terrain**: places the novels describe as high (Gathol, a mountain city) or low (Kaol, a sunken land; the
  Toonolian Marshes; Kadabra in a depression).

`scripts/place.ts` minimises the weighted squared misfit over the sphere (robust beyond 4 standard deviations,
40 seeded starts, pattern search). It then picks the single number that ties the frame to the planet, the IAU
longitude of the meridian of Horz, by maximising the terrain agreement on the MOLA grid. The result is −94°E: Gathol
lands on the Tharsis rise and Kaol in the lowlands. Each place's basis is `stated`, `derived` (fitted to at least one
statement) or `assumed` (prior only). The leftover misfits are in `content/placed.json` and on each entry. Statements
the fit cannot honour, because the novels contradict one another, are printed by the script, for example the
bearing from Thark to Helium (*A Princess of Mars*) against the distances of *Thuvia* and *A Fighting Man of Mars*.

Realm outlines (`content/realms.json`): Gathol's box is stated and drawn as stated. The Thark range (40–80°S) and the
polar realms are drawn from their stated latitudes. The Toonolian Marshes follow the line from Phundahl to Toonol,
about 1,800 Earth miles long. Every other realm is an outline round its capital, made irregular by Orbcraft's seeded
midpoint displacement (`refineRegionLayer`), with stated and polar edges locked. They are delivered as
`orbcraft.records/v1` because they overlap and leave most of the planet unclaimed.

## Library requests (Orbcraft)

- `/terrain`: `renderElevationPalette` with an optional hillshade (or export `visitProjectedPixels`; the site goes
  through `RasterProjectionCache.visit`).
- `/content`: a contouring helper (isolines and isobands of an `ElevationGridView` into a `RegionLayer`). It would let
  scientific polygons, such as the dichotomy boundary or the "dead sea bottom" lowlands, be derived from MOLA rather
  than drawn.
- `/content`: a small spherical least-squares placer for "places from distances and bearings", with residuals per
  statement. Other fiction-over-real-planet atlases would use it.

### Valles Marineris regional names

Twelve additional Gazetteer centres cover the canyon system and its surroundings. The IAU
entries link to their individual USGS records. The map and globe show these points when
zoomed in by one level from the fitted view. A directly selected point also appears.
Distances in the Gazetteer are in kilometres. MOLA elevations are in metres above the
areoid. The Gazetteer coordinates are planetocentric; the atlas wraps east-positive
longitudes to ?180?. The position is a named centre. Barsoom placements and boundaries
keep their own layer and provenance.

The 2D map also draws six USGS Gazetteer MDIM 2.1 naming extents for Capri, Eos,
Coprates, Ius, Candor, and Tithonium Chasmata. Each extent retains its Gazetteer
feature URL and appears at regional zoom or when selected. These extents
describe where the names apply. Physical canyon rims require separate surveys.
