# Ochre Atlas · 赭色图集

An unofficial, non-commercial, bilingual (中文 / English) atlas of the **public-domain Mars novels of Edgar Rice
Burroughs, 1912–1930**, drawn over the real Mars: NASA MOLA relief and IAU names, with the planet's real radius.

The site is not affiliated with or endorsed by Edgar Rice Burroughs, Inc. "Barsoom", "John Carter" and "Edgar Rice
Burroughs" are that company's trademarks and are used here only to describe the novels. See
[docs/licensing.md](docs/licensing.md).

- **Scientific**: MOLA MEGDR elevation, the IAU Gazetteer of Planetary Nomenclature, and a mean radius of 3,389.5 km.
  IAU planetocentric coordinates, east-positive.
- **Stated in the novels**: 586 facts, each with its book, Project Gutenberg line and a verified short quote.
- **Illustrative**: where the novels' places sit on the real planet, worked out from the novels' own coordinates
  (karads from the meridian of Horz), distances and bearings ([docs/data-provenance.md](docs/data-provenance.md)).

Built on [Orbcraft](https://github.com/WorldOfOrbcraft/orbcraft) 0.15.9 (vendored tarball).

```sh
bun install
bun run dev             # local development
bun run check           # typecheck, content checks, unit tests
bun run build           # production build; bun scripts/size.ts for the first-screen budget
bun scripts/smoke.ts    # focused interaction tests in Chrome against dist/
bun scripts/lighthouse.ts / /entries/helium   # mobile Lighthouse, one browser at a time
```

Rebuilding the data needs the source snapshots in `.local/sources` (Project Gutenberg texts, MOLA MEGDR
`megt90n000cb.img`, the USGS nomenclature shapefile). Their URLs are in docs/licensing.md. The scripts are
`scripts/build-data.ts`, `scripts/merge-extract.ts`, `scripts/place.ts` and `scripts/build-content.ts`.

Licence: code MIT; site text, translations and placements CC BY 4.0; the novels are in the public domain in the USA;
NASA and USGS data are in the public domain.
