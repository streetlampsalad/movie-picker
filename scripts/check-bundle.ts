// Part of the build check: the JavaScript a phone downloads first stays within budget (0008).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'

export const BUDGET_BYTES = 180 * 1024

/** The scripts index.html loads before the app can start. */
export function initialScripts(html: string): string[] {
  return [...html.matchAll(/<(?:script|link)\b[^>]*>/g)].flatMap(([tag]) => {
    if (tag.startsWith('<link') && !/rel="modulepreload"/.test(tag)) return []
    const url = /\b(?:src|href)="([^"]+)"/.exec(tag)?.[1]
    return url ? [url] : []
  })
}

if (import.meta.main) {
  const root = 'dist/web'
  const scripts = initialScripts(readFileSync(join(root, 'index.html'), 'utf8'))
  if (scripts.length === 0) {
    console.error('bundle: index.html loads no scripts, so there is nothing to measure')
    process.exit(1)
  }
  const bytes = scripts.reduce(
    (total, url) => total + gzipSync(readFileSync(join(root, url))).byteLength,
    0,
  )
  const kb = (n: number) => `${(n / 1024).toFixed(1)} KB`
  console.log(`bundle: ${kb(bytes)} of initial JavaScript gzipped, budget ${kb(BUDGET_BYTES)}`)
  process.exit(bytes > BUDGET_BYTES ? 1 : 0)
}
