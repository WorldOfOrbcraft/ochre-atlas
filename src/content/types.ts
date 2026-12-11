// What scripts/build-content.ts delivers (src/generated/*). Three kinds of statement are kept apart everywhere:
// 'scientific' (measured Mars: MOLA, IAU names), 'editorial' (what the 1912–1930 novels state, with book and line)
// and 'illustrative' (this site's own placement of the novels' places on the real planet).
import type { L } from '../i18n'

export type Nature = 'scientific' | 'editorial' | 'illustrative'
export type Basis = 'stated' | 'derived' | 'assumed'

export interface IndexEntry {
  id: string
  type: string
  name: L
  aliases?: string[]
  summary: L
  /** Which layer the entry is drawn on, if any. */
  layer?: 'authored' | 'science'
  /** Longitude east (IAU planetocentric, −180..180) and latitude, degrees. */
  point?: [number, number]
  /** How the point was arrived at (authored places only). */
  basis?: Basis
  /** Book ids the entry draws on. */
  books: string[]
  /** Map priority: lower draws its label first. */
  rank?: number
}

export interface Canal {
  id: string
  from: string
  to: string
  coords: [number, number][]
}

export interface AtlasIndex {
  /** IAU east longitude this site assigns to the prime meridian of Horz (illustrative). */
  horzLon: number
  entries: IndexEntry[]
  canals: Canal[]
}

export interface Fact {
  text: L
  nature: Nature
  /** Book id (pg62…) or data source id, with line number in the Project Gutenberg text and a short quote. */
  source: string
  line?: number
  quote?: string
}

export interface Placement {
  barsoom?: { lat: number; lonHorz: number }
  iau: [number, number]
  basis: Basis
  derivation: L
}

export interface Entry {
  id: string
  body: L
  facts: Fact[]
  placement?: Placement
  related: string[]
}

/** public/data/entries/<id>.json: everything one entry page needs. */
export interface EntryFile {
  meta: IndexEntry
  entry: Entry
  /** Names of the related entries, by id. */
  names: Record<string, L>
}

export interface Book { id: string; title: string; zh: string; serial: string; book: string; pg: number; status: L }
