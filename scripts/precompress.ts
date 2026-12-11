// After the build (Vercel's build command): Brotli 11 copies of the scripts, stylesheets and JSON under dist/assets,
// moved to assets-br/ and assets-identity/ as vercel.json (scripts/vercel-config.ts) routes them. The binary assets
// (MOLA grid, realms) are stored gzipped already and stay in assets/.
import { precompressAssets } from '@dajiaohuang/orbcraft/bundler'

const result = await precompressAssets({ dir: 'dist/assets', include: /\.(?:js|css|json)$/ })
console.log(`precompress: ${result.files.length} files, ${result.bytes} → ${result.brotli} bytes`)
