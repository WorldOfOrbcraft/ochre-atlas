# Performance

No budget blocks since 2026-12-15 (owner: sizes and times are measured and printed, never a failure). The earlier
targets were first-screen JS at most 160 KB Brotli and mobile LCP at most 2.5 s (local Lighthouse 12.8.2, mobile
preset, one browser at a time, against `dist/` served by `scripts/lib/serve.ts` with Brotli).

Measured 2026-12-11:

| Page | Score | FCP | LCP | TBT | CLS | Transfer |
|---|---|---|---|---|---|---|
| `/` (map) | 97 | 1.7 s | 2.0 s | 140 ms | 0 | 321 KB |
| `/entries/helium` | 100 | 1.3 s | 1.6 s | 0 ms | 0 | 69 KB |
| `/search` | 99 | 1.5 s | 1.6 s | 0 ms | 0 | 95 KB |

First-screen JS (`bun run size`, i.e. `orbcraft-site size`: index.html plus the map chunk, Brotli 11): about 91 KB of 160 KB.

What it took:
- The MOLA grid is decoded and hillshaded in a Worker (`src/map/relief.worker.ts`); the main thread gets transferred
  Float32Arrays. This took the map page's TBT from 3,930 ms to 140 ms.
- The relief paints twice: a coarse synchronous frame at 0.35 scale through `RasterProjectionCache.visit`, then a
  full-resolution frame in 8 ms slices that a camera change aborts.
- Each entry page fetches one small file, `public/data/entries/<id>.json` (entry, index row, names of its links),
  started in `main.tsx` alongside the lazy page chunk. With the whole entries file the entry page had LCP 2.8 s.
- The loading placeholder and `.page` take the full viewport height, so the footer does not shift in (CLS was 0.235).
- Hashed assets are immutable and Brotli-precompressed (`precompressAssets`, `vercelBrotliRoutes`); `index.html`,
  page routes and `/data/*` are no-cache.

Remaining long tasks on `/`: two in the MapPage chunk (about 160 ms and 85 ms, label placement and the first vector
draw).

## Orbcraft 0.17.0 (2026-12-11)

- First-screen JS (`bun run size`): 91.1 KB (0.15.9) → 91.4 (upgrade) → 93.8 (camera view and pickers) → 98.3 KB
  Brotli (labels); budget 160 KB. Build output 2,073 → 2,141 KB, 373 files. Precompressed /assets: 12 files.
- Before the upgrade (0.15.9, `orbcraft-phone-perf` mobile preset, 3 runs, local Brotli server): `/` FCP 916 ms,
  LCP 1,292 ms, TBT 458 ms, 128.6 KB; `/entries/helium` FCP 944, LCP 1,304, TBT 129; `/search` FCP 936, LCP 1,140,
  TBT 0. After: not measured this round (headless pages crashed under the machine's load in both builds); one
  `/search` run after: FCP 1,084, LCP 1,264, TBT 0.
- Interaction before (4× CPU, desktop, 3 runs): a 30-step drag 23.6 s with up to 800 ms between frames, 10 wheel
  notches 5.8 s (750 ms), a tap to the panel 56 ms. The coarse relief repaint on every camera change dominates; a
  cheaper interacting frame (cached bitmap transformed while the camera moves) is the next performance task.
- Fixed views (5 projections and a focused entry, desktop and phone): pixel-identical from 0.15.9 through the upgrade,
  the camera/picker change and the label engine (with realm and graticule labels off). The realm fix changes every
  view on purpose: the pale complement fill over the planet is gone.
- Measure with `bun run build:vercel && bun run perf` (serves dist/ by vercel.json; Orbcraft ./perf).
