import indexUrl from '../generated/atlas-index.json?url'
import type { AtlasIndex, EntryFile } from './types'

let index: Promise<AtlasIndex> | null = null
const entries = new Map<string, Promise<EntryFile | null>>()

async function json<T>(url: string): Promise<T> {
  const response = await fetch(url)
  if (!response.ok) throw Error(`${url}: HTTP ${response.status}`)
  return response.json() as Promise<T>
}
export const loadIndex = () => (index ??= json<AtlasIndex>(indexUrl))
/** One entry page's data; null when there is no such entry. */
export function loadEntry(id: string): Promise<EntryFile | null> {
  let p = entries.get(id)
  if (!p) {
    p = /^[a-z0-9-]+$/.test(id) ? json<EntryFile>(`/data/entries/${id}.json`).catch(() => null) : Promise.resolve(null)
    entries.set(id, p)
  }
  return p
}
