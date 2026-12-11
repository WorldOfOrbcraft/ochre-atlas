# Performance

Budget (from the site brief): first-screen JS at most 160 KB Brotli; mobile LCP at most 2.5 s (local Lighthouse 12.8.2,
mobile preset, one browser at a time, against `dist/` served by `scripts/lib/serve.ts` with Brotli).

Measured 2026-12-11:

| Page | Score | FCP | LCP | TBT | CLS | Transfer |
|---|---|---|---|---|---|---|
| `/` (map) | 97 | 1.7 s | 2.0 s | 140 ms | 0 | 321 KB |
| `/entries/helium` | 100 | 1.3 s | 1.6 s | 0 ms | 0 | 69 KB |
| `/search` | 99 | 1.5 s | 1.6 s | 0 ms | 0 | 95 KB |

First-screen JS (`bun scripts/size.ts`, index.html plus the map chunk, Brotli 11): about 91 KB of 160 KB.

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
