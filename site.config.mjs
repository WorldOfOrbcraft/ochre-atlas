// The site kit's configuration (orbcraft 0.17.0, @dajiaohuang/orbcraft/site): `orbcraft-site vercel` writes
// vercel.json from it, `precompress` Brotli-compresses /assets with the extensions vercel.json routes, `check` lints
// vercel.json against the build, .vercelignore and docs/licensing.md, `serve` serves dist/ as vercel.json says, and
// `smoke` runs the focused interaction tests below in headless Chrome (screens in .local/screens).
//
// The MOLA grid and the realms (.bin) are stored gzipped by the build scripts and inflated by the page, so .bin stays
// out of the precompressed extensions (Brotli would gain nothing and the page reads the gzip itself).
import { defineSite, PRECOMPRESS_EXTENSIONS } from '@dajiaohuang/orbcraft/site'

/** Distinct colours of the map canvas, sampled as the old smoke test did. */
const colours = page => page.evaluate(() => {
  const c = document.querySelector('canvas')
  const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
  const seen = new Set()
  for (let i = 0; i < d.length; i += 4 * 97) seen.add((d[i] >> 3) << 10 | (d[i + 1] >> 3) << 5 | d[i + 2] >> 3)
  return seen.size
})
const expect = (pass, message) => { if (!pass) throw Error(message) }

export default defineSite({
  routes: ['/', '/entries', '/entries/helium', '/search', '/about'],
  // `orbcraft-site size`: the entry, its static imports and the map page chunk (the first screen is the map) at Brotli
  // 11, printed (no budget: sizes do not block, 2026-12-15).
  firstScreen: { include: [/MapPage/] },
  vercel: { buildCommand: 'bun run build:vercel', extensions: PRECOMPRESS_EXTENSIONS, spa: ['/entries', '/entries/:id', '/search', '/about'] },
  smoke: {
    screenshots: '.local/screens',
    routes: [
      {
        // The map paints relief and places; dragging turns the globe without errors.
        path: '/?lang=en', name: 'globe', mark: 'map-drawn', canvas: { minColours: 200 },
        act: async page => {
          const box = await page.locator('canvas').boundingBox()
          await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
          await page.mouse.down()
          await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2 + 30, { steps: 8 })
          await page.mouse.up()
        },
      },
      {
        // Every projection paints; the language switch works.
        path: '/?lang=en', name: 'projections', mark: 'map-drawn', viewports: ['desktop'],
        act: async page => {
          for (const id of ['equirectangular', 'mollweide', 'azimuthal-equidistant', 'equal-earth', 'stereographic', 'interrupted-mollweide']) {
            await page.selectOption('.map-controls select', id)
            await page.waitForTimeout(1000)
            expect(await colours(page) > 100, `projection ${id} looks blank`)
          }
          await page.click('.lang')
          expect((await page.textContent('.oc-shell-nav'))?.includes('地图'), 'language did not switch to Chinese')
        },
      },
      {
        // ?focus centres Helium and opens its panel; closed, a tap on the place opens it again; its link opens the
        // entry with its evidence.
        path: '/?focus=helium&lang=en', name: 'focus-helium', selector: '.panel h2', text: 'Helium', mark: 'map-drawn', viewports: ['desktop'],
        act: async page => {
          await page.click('.panel .oc-map-card-close')
          const box = await page.locator('canvas').boundingBox()
          await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
          await page.waitForSelector('.panel h2', { timeout: 5000 })
          expect((await page.textContent('.panel h2'))?.includes('Helium'), 'a tap on Helium did not open its panel')
          await page.click('.panel a')
          await page.waitForSelector('.entry h1')
          expect((await page.textContent('.entry h1'))?.includes('Helium'), 'panel link did not open the entry')
          expect(await page.locator('.facts li').count() > 2, 'entry lists too few facts')
        },
      },
      {
        // The 3D globe (a lazy chunk with three) draws the MOLA relief and the places, turns under a drag and changes
        // its exaggeration; unchecked, the flat map comes back.
        path: '/?lang=en', name: 'globe-3d', mark: 'map-drawn', viewports: ['desktop'],
        act: async page => {
          await page.locator('.globe-toggle input').check()
          await page.waitForSelector('.globe-gl[data-ready="true"]', { timeout: 20000 })
          expect(Number(await page.getAttribute('.globe-gl', 'data-places')) > 5, 'the globe shows too few places')
          const box = await page.locator('.globe-host').boundingBox()
          await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
          await page.mouse.down()
          await page.mouse.move(box.x + box.width / 2 - 150, box.y + box.height / 2, { steps: 8 })
          await page.mouse.up()
          await page.selectOption('.globe-exaggeration select', '16')
          await page.waitForSelector('.globe-gl[data-exaggeration="16"]', { timeout: 5000 })
          await page.locator('.globe-toggle input').uncheck()
          expect(await page.locator('.globe').count() === 0, 'the globe did not close')
          expect(await colours(page) > 100, 'the flat map did not come back')
        },
      },
      { path: '/search?q=thoat&lang=en', name: 'search-en', selector: '.cards li', text: 'Thoat' },
      { path: `/search?q=${encodeURIComponent('赫利厄姆')}&lang=zh`, name: 'search-zh', selector: '.cards li', text: '赫利厄姆' },
      {
        // The placement filter lists the places whose coordinates the novels state, with an empty query; adding the scientific layer leaves none.
        path: '/search?lang=en', name: 'search-basis', selector: '.basis-filter fieldset[data-facet="placement"]', viewports: ['desktop'],
        act: async page => {
          await page.locator('.basis-filter fieldset[data-facet="placement"] label').first().locator('input').check()
          await page.waitForSelector('.cards li', { timeout: 5000 })
          const stated = await page.locator('.cards li').count()
          expect(stated > 0, 'the stated-coordinates filter lists nothing')
          await page.locator('.basis-filter fieldset[data-facet="layer"] label').filter({ hasText: 'Scientific' }).locator('input').check()
          expect(await page.locator('.cards li').count() === 0, 'a place of the novels is listed as scientific')
        },
      },
      // The about page names its sources; every page carries the disclaimer.
      { path: '/about?lang=en', name: 'about', text: ['MOLA', 'Gazetteer', 'not affiliated'] },
    ],
  },
})
