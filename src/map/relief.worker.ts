// Fetches, inflates and decodes the MOLA grid and computes its hillshade off the page's thread.
import { fetchRelief } from './relief-decode'

self.onmessage = async (event: MessageEvent<string>) => {
  try {
    const relief = await fetchRelief(event.data)
    const values = relief.grid.values as Float32Array, shade = relief.shade.values as Float32Array
    ;(self as unknown as Worker).postMessage({ values, shade }, [values.buffer, shade.buffer])
  } catch (error) {
    ;(self as unknown as Worker).postMessage({ error: String(error) })
  }
}
