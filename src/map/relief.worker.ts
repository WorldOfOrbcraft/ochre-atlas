// Fetches, inflates and decodes the MOLA grid and computes its hillshade off the page's thread.
import { serveWorkerRpc } from '@dajiaohuang/orbcraft/render/worker'
import { fetchRelief, type ReliefArrays } from './relief-decode'

serveWorkerRpc<{ url: string }, ReliefArrays>(async ({ url }) => {
  const relief = await fetchRelief(url)
  return { values: relief.grid.values as Float32Array, shade: relief.shade.values as Float32Array }
}, { transfer: result => [(result as ReliefArrays).values.buffer, (result as ReliefArrays).shade.buffer] })
