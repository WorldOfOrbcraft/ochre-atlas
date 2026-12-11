// Realms of the novels as this site draws them (illustrative), delivered as orbcraft.records/v1: the regions overlap
// and leave most of the planet unclaimed, so they are records, not a partition.
import { decodeRecordLayers, type RegionLayer } from '@dajiaohuang/orbcraft/content'
import { readMaybeGzip } from '@dajiaohuang/orbcraft/data/stream'
import regionsUrl from '../generated/regions.bin?url'

let pending: Promise<RegionLayer> | null = null
export function loadRegions(): Promise<RegionLayer> {
  pending ??= (async () => {
    const response = await fetch(regionsUrl)
    if (!response.ok) throw Error(`regions: HTTP ${response.status}`)
    const bytes = await readMaybeGzip(response.body, { maximumEncodedBytes: 4 << 20, maximumBytes: 16 << 20 })
    const layer = decodeRecordLayers(bytes)[0]
    if (!layer) throw Error('regions: no layer')
    return layer
  })()
  return pending
}
