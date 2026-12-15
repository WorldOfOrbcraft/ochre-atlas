// How the novels' places were put on real Mars, in the words of the map legend: Orbcraft's placement bases with this
// site's wording (`stated` is the library's basis; `derived` and `assumed` are this site's, as in scripts/build-content.ts).
import type { ContentRegistry, PlacementBasisDefinition } from '@dajiaohuang/orbcraft/content'

const BASES: PlacementBasisDefinition[] = [
  { id: 'stated', label: { en: 'Coordinates stated in the novels', zh: '原著给出坐标' }, nature: 'editorial', rank: 1 },
  { id: 'derived', label: { en: 'Derived from distances and bearings', zh: '由原著距离方位推得' }, nature: 'editorial', rank: 2 },
  { id: 'assumed', label: { en: 'Position assumed by this site', zh: '本站假定位置' }, nature: 'illustrative', rank: 3 },
]

export const PLACEMENT_REGISTRY: Pick<ContentRegistry, 'placementBases'> = { placementBases: new Map(BASES.map(b => [b.id, b])) }
export const PLACEMENT_BASES = BASES.map(b => b.id)
/** The map's own marks for each basis (a filled dot, a ring, a dotted ring), as the legend's and badges' glyphs. */
export const BASIS_GLYPHS: Record<string, string> = { stated: '●', derived: '○', assumed: '◌' }
