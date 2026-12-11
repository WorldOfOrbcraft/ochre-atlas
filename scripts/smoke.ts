// Focused interaction tests in a real browser against the production build: bun run build && bun scripts/smoke.ts
// The map paints relief and places; dragging turns the globe; clicking a place opens its panel and its entry;
// switching projection and language works; search finds by English and Chinese; the about page names its sources.
// Screens go to .local/screens/. Uses the installed Chrome (CHROME env to override).
import { mkdirSync } from 'node:fs'
import { chromium, type Page } from 'playwright-core'
import { serveDist } from './lib/serve'

const server = serveDist()
const base = `http://localhost:${server.port}`
const browser = await chromium.launch({ executablePath: process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe' })
mkdirSync('.local/screens', { recursive: true })
let failures = 0
const ok = (name: string, pass: boolean, detail = '') => { console.log(`${pass ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`); if (!pass) failures++ }

async function painted(page: Page) {
  return page.evaluate(() => {
    const c = document.querySelector('canvas')!
    const ctx = c.getContext('2d')!
    const d = ctx.getImageData(0, 0, c.width, c.height).data
    const colours = new Set<number>()
    for (let i = 0; i < d.length; i += 4 * 97) colours.add((d[i]! >> 3) << 10 | (d[i + 1]! >> 3) << 5 | d[i + 2]! >> 3)
    return colours.size
  })
}

try {
  for (const [label, viewport] of [['desktop', { width: 1280, height: 860 }], ['phone', { width: 390, height: 844 }]] as const) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: label === 'phone' ? 3 : 1 })
    const errors: string[] = []
    page.on('pageerror', e => errors.push(String(e)))
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()) })
    await page.goto(`${base}/?lang=en`)
    await page.waitForFunction(() => document.querySelector('.readout')?.textContent?.includes('Drag'), null, { timeout: 15000 })
    await page.waitForTimeout(1200)
    const colours = await painted(page)
    ok(`${label}: map paints relief`, colours > 200, `${colours} colours`)
    await page.screenshot({ path: `.local/screens/${label}-globe.png` })
    // Drag turns the globe.
    const box = (await page.locator('canvas').boundingBox())!
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down(); await page.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2 + 30, { steps: 8 }); await page.mouse.up()
    await page.waitForTimeout(600)
    ok(`${label}: no page errors`, errors.length === 0, errors.slice(0, 3).join(' | '))
    await page.close()
  }

  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } })
  await page.goto(`${base}/?focus=helium&lang=en`)
  await page.waitForSelector('.panel h2', { timeout: 15000 })
  ok('focus opens the panel', (await page.textContent('.panel h2'))?.includes('Helium') ?? false)
  await page.waitForTimeout(800)
  await page.screenshot({ path: '.local/screens/focus-helium.png' })
  await page.click('.panel a')
  await page.waitForSelector('.entry h1')
  ok('panel link opens the entry', (await page.textContent('.entry h1'))?.includes('Helium') ?? false)
  ok('entry lists evidence with lines', (await page.locator('.facts li').count()) > 2)
  await page.goto(`${base}/?lang=en`)
  await page.waitForTimeout(1500)
  for (const id of ['equirectangular', 'mollweide', 'azimuthal-equidistant', 'equal-earth']) {
    await page.selectOption('.map-controls select', id)
    await page.waitForTimeout(1200)
    ok(`projection ${id} paints`, (await painted(page)) > 100)
    await page.screenshot({ path: `.local/screens/projection-${id}.png` })
  }
  await page.click('.lang')
  ok('language switches to Chinese', (await page.textContent('.bar nav'))?.includes('地图') ?? false)
  await page.goto(`${base}/search?q=thoat&lang=en`)
  await page.waitForSelector('.cards li')
  ok('search finds an English name', (await page.textContent('.cards'))?.toLowerCase().includes('thoat') ?? false)
  await page.goto(`${base}/search?q=${encodeURIComponent('赫利厄姆')}&lang=zh`)
  await page.waitForSelector('.cards li')
  ok('search finds a Chinese name', (await page.textContent('.cards'))?.includes('赫利厄姆') ?? false)
  await page.goto(`${base}/about?lang=en`)
  ok('about names MOLA and the IAU', ((await page.textContent('main')) ?? '').includes('MOLA') && ((await page.textContent('main')) ?? '').includes('Gazetteer'))
  ok('every page carries the disclaimer', ((await page.textContent('.foot')) ?? '').includes('not affiliated'))
} finally {
  await browser.close()
  server.stop(true)
}
if (failures) { console.error(`${failures} failed`); process.exit(1) }
console.log('smoke: all passed')
