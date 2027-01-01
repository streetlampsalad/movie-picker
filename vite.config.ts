import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const page = (name: string) => resolve(import.meta.dirname, 'src/web', name)

export default defineConfig({
  root: 'src/web',
  plugins: [react()],
  build: {
    outDir: '../../dist/web',
    emptyOutDir: true,
    // The app, and the design system's gallery beside it.
    rolldownOptions: { input: [page('index.html'), page('gallery.html')] },
  },
})
