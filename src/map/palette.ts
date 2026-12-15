// The MOLA colour ramp of the atlas, registered as `ochre-mars` (orbcraft `registerElevationPalette`), so that every
// terrain view of the library can use it: the map's palette render, the Three globe and the share images. No DOM and no
// bundler imports, so that scripts/produce.ts reads it too.
import { registerElevationPalette } from '@dajiaohuang/orbcraft/terrain'

/** Elevation stops in metres (above the MOLA areoid) and colours: deep basins dark rust, plains ochre, highlands pale,
 * volcano summits white. */
export const MARS_PALETTE = registerElevationPalette('ochre-mars', [
  [-8000, [62, 24, 16]], [-4000, [112, 44, 24]], [-2000, [156, 70, 36]], [0, [190, 104, 54]], [2000, [210, 134, 76]],
  [4000, [222, 158, 98]], [8000, [232, 186, 134]], [14000, [242, 212, 176]], [21000, [252, 238, 222]],
])
