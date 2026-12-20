import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Shell } from './shell'
import { loadEntry } from './content/data'
import '@dajiaohuang/orbcraft/styles/tokens.css'
import '@dajiaohuang/orbcraft/styles/base.css'
import '@dajiaohuang/orbcraft/styles/components.css'
import '@dajiaohuang/orbcraft/styles/ui.css'
import '@dajiaohuang/orbcraft/styles/kit.css'
import './style.css'

// Start an entry page's data alongside the lazy page chunk, not after it.
const entryPath = /^\/entries\/([^/]+)$/.exec(location.pathname)
if (entryPath) void loadEntry(decodeURIComponent(entryPath[1]!))

createRoot(document.getElementById('root')!).render(<StrictMode><Shell /></StrictMode>)
