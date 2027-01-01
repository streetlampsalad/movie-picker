import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '../design/base.css'
import '../design/fonts.ts'
import { Gallery } from './Gallery.tsx'

const root = document.getElementById('root')
if (!root) throw new Error('gallery.html has no #root element')

createRoot(root).render(
  <StrictMode>
    <Gallery />
  </StrictMode>,
)
