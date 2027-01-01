import { QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { queryClient, restorePending } from './data/client.ts'
import './design/base.css'
import './design/fonts.ts'

const root = document.getElementById('root')
if (!root) throw new Error('index.html has no #root element')

restorePending()

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
)
