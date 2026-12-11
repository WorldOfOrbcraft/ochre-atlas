import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Shell } from './shell'
import { loadEntry } from './content/data'
import './style.css'

// Start an entry page's data alongside the lazy page chunk, not after it.
const entryPath = /^\/entries\/([^/]+)$/.exec(location.pathname)
if (entryPath) void loadEntry(decodeURIComponent(entryPath[1]!))

createRoot(document.getElementById('root')!).render(<StrictMode><Shell /></StrictMode>)
