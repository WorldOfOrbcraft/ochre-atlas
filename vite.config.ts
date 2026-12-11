// splitModules builds d3 from a module per group of declarations, so chunks loaded on demand carry only the d3 they
// use; copySharedChunks copies small chunks shared only by on-demand chunks into each; firstScreenGuard fails the
// build when the first screen's chunks hold a module that only import() reaches (Orbcraft 0.15.6+, docs/bundling.md).
// The MOLA grid and the realms are binary assets stored gzipped by scripts (src/map/data, src/generated) and inflated
// by the page; Vite only hashes them.
import { copySharedChunks, firstScreenGuard, splitModules } from '@dajiaohuang/orbcraft/bundler'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [splitModules(), copySharedChunks(), firstScreenGuard()],
  build: { target: 'es2022', assetsInlineLimit: 0, reportCompressedSize: false, manifest: true },
})
