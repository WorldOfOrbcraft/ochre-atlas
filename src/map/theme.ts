// The map's look: the library's dark-terrain preset (orbcraft 0.27 `./themes`) with Ochre's own colours laid over it.
// The ochre palette (rust sphere, cream names, gold cities, sea-green canals) is the site's; the library gives the
// structure and whatever the site does not set. The atlas is dark only, so the scheme is fixed.
import { mergeTheme, themeFor } from '@dajiaohuang/orbcraft/themes'

const HALO = 'rgba(20,10,8,0.85)'

export const OCHRE_THEME = mergeTheme(themeFor('darkTerrain', 'dark'), {
  name: 'ochre',
  background: '#0d0a0a',
  ocean: '#2a1712', // the planet's disc under the relief
  graticule: { stroke: 'rgba(255,240,220,0.13)', width: 0.7, label: { font: '10px system-ui, sans-serif', fill: 'rgba(255,240,220,0.6)', halo: HALO, haloWidth: 3 } },
  region: { stroke: { stroke: 'rgba(255,220,150,0.55)', width: 0.9 } },
  label: {
    place: { font: '600 12px system-ui, sans-serif', fill: '#fff4e2', halo: HALO, haloWidth: 3 },
    region: { font: 'italic 600 11px system-ui, sans-serif', fill: 'rgba(255,214,150,0.92)', halo: HALO, haloWidth: 3 },
  },
  line: { river: { stroke: 'rgba(110,214,200,0.85)', width: 1.2 } }, // the canals
  point: { fill: '#f3c560', selected: '#fff' }, // the novels' cities
})

/** What a theme has no field for: the scientific IAU names (a layer of their own) and the meridians of Horz. */
export const OCHRE_LAYERS = {
  iau: '#c9e3ff',
  iauFont: 'italic 11.5px system-ui, sans-serif',
  horz: 'rgba(240,196,90,0.55)',
}
