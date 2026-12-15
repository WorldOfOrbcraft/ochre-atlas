// splitModules builds d3 from a module per group of declarations, so chunks loaded on demand carry only the d3 they
// use; copySharedChunks copies small chunks shared only by on-demand chunks into each; firstScreenGuard fails the
// build when the first screen's chunks hold a module that only import() reaches (Orbcraft 0.15.6+, docs/bundling.md).
// The MOLA grid and the realms are binary assets stored gzipped by scripts (src/map/data, src/generated) and inflated
// by the page; Vite only hashes them.
import { copySharedChunks, firstScreenGuard, splitModules } from '@dajiaohuang/orbcraft/bundler'
import { defineConfig, type Plugin } from 'vite'

// Social cards need an absolute image address: where Vercel names the production domain, the share picture's is made
// absolute; elsewhere (a local build, a preview) it stays relative.
const shareImageAddress = (): Plugin => ({
  name: 'share-image-address',
  transformIndexHtml: html => {
    const host = process.env.VERCEL_PROJECT_PRODUCTION_URL
    return host ? html.replaceAll('content="/share/', `content="https://${host}/share/`) : html
  },
})

export default defineConfig({
  plugins: [splitModules(), copySharedChunks(), firstScreenGuard(), shareImageAddress()],
  build: { target: 'es2022', assetsInlineLimit: 0, reportCompressedSize: false, manifest: true },
})
