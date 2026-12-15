// Share images and the turntable of the real Mars (scientific): bun scripts/produce.ts
// orbcraft's production kit (`./production`, `./production/node`) renders the MOLA display grid (the scientific layer of this
// atlas: docs/data-provenance.md) as a lit, displaced sphere with the atlas's own colour ramp (`ochre-mars`), and
// writes public/share/{mars-share.png, mars-turntable.mp4, mars-turntable.webm} and public/share/manifest.json.
// Nothing here is the novels' layer or this site's placement: the pictures show the planet only, and the manifest says
// which data they come from and how much the relief is exaggerated. FFmpeg (libx264, libvpx-vp9) is needed on PATH.
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { elevationColor, sampleElevation } from '@dajiaohuang/orbcraft/terrain'
import { createRegistry } from '@dajiaohuang/orbcraft/production'
import { createProducer } from '@dajiaohuang/orbcraft/production/node'
import { decodeRelief } from '../src/map/relief-decode'
import { MARS_PALETTE } from '../src/map/palette'

const MARS_RADIUS_M = 3_389_500
// The lowest MOLA node is at about -8,200 m: with the sea level there, every node is land, the geometry stands on the
// reference sphere at the bottom of the basins, and the material reads the elevation back as height - 8200.
const FLOOR_M = -8200
const EXAGGERATION = 8
const relief = decodeRelief(new Uint8Array(gunzipSync(readFileSync('src/map/data/mola-0p5.bin'))))

const registry = createRegistry([
  { kind: 'source', id: 'mola-0p5', data: 'scientific', sampler: () => (lon, lat) => sampleElevation(relief.grid, lon, lat) },
  { kind: 'material', id: 'ochre-mars', color: height => {
    const [r, g, b] = elevationColor(MARS_PALETTE, height + FLOOR_M)
    return (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b)
  } },
])

const work = '.local/produce'
rmSync(work, { recursive: true, force: true })
const settings = { source: 'mola-0p5', palette: 'ochre-mars', radiusM: MARS_RADIUS_M, seaLevelM: FLOOR_M, exaggeration: EXAGGERATION, segments: 384, background: 'space' as const }
const run = createProducer(undefined, { plugins: registry })
// Share picture: the side of Mars with Tharsis, Olympus Mons and Valles Marineris; the turntable starts there.
await run([
  { name: 'share', settings: { ...settings, width: 1200, height: 630, longitude: -80, latitude: 8, fill: 0.92 }, formats: ['png'] },
  { name: 'turntable', settings: { ...settings, width: 480, height: 480, longitude: -80, latitude: 8, fill: 0.9, turns: 1, seconds: 16, fps: 24, segments: 256 }, formats: ['mp4', 'webm'] },
], work)

mkdirSync('public/share', { recursive: true })
copyFileSync(`${work}/share/planet.png`, 'public/share/mars-share.png')
copyFileSync(`${work}/turntable/planet.mp4`, 'public/share/mars-turntable.mp4')
copyFileSync(`${work}/turntable/planet.webm`, 'public/share/mars-turntable.webm')
writeFileSync('public/share/manifest.json', JSON.stringify({
  note: 'Pictures of the real Mars from the MOLA display grid. Scientific data only: the novels\' places, realms and canals are not in them.',
  data: 'scientific', source: 'MGS MOLA MEGDR (docs/data-provenance.md), the 0.5-degree display copy src/map/data/mola-0p5.bin',
  radiusM: MARS_RADIUS_M, verticalExaggeration: EXAGGERATION, rimLight: 'the blue glow at the limb is the renderer\'s rim light, not the Martian atmosphere', colours: 'ochre-mars ramp (src/map/palette.ts), by elevation above the areoid',
  generatedBy: 'scripts/produce.ts', files: ['mars-share.png', 'mars-turntable.mp4', 'mars-turntable.webm'],
}, null, 1) + '\n')
console.log('share images written to public/share/')
