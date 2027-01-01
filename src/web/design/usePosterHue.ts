// Reads a poster's colour on the phone. TMDB's image server allows this (CORS); a poster that cannot
// be read leaves the house colour.
import { useEffect, useState } from 'react'
import { dominantHue, HOUSE_HUE, type PosterHue } from './colour.ts'

const SAMPLE = { width: 60, height: 90 }
const known = new Map<string, Promise<PosterHue>>()
const ready = new Map<string, PosterHue>()

async function sample(src: string): Promise<PosterHue> {
  const image = new Image()
  image.crossOrigin = 'anonymous'
  image.src = src
  await image.decode()
  const canvas = document.createElement('canvas')
  Object.assign(canvas, SAMPLE)
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) return HOUSE_HUE
  context.drawImage(image, 0, 0, SAMPLE.width, SAMPLE.height)
  return dominantHue(context.getImageData(0, 0, SAMPLE.width, SAMPLE.height).data)
}

/** Works out a poster's colour once. Call it early for posters that are about to be shown. */
export function loadPosterHue(src: string): Promise<PosterHue> {
  let hue = known.get(src)
  if (!hue) {
    hue = sample(src).then(
      (found) => {
        ready.set(src, found)
        return found
      },
      () => {
        // Try again next time: the network may have dropped.
        known.delete(src)
        return HOUSE_HUE
      },
    )
    known.set(src, hue)
  }
  return hue
}

/**
 * The colour for a poster. While it is being read the previous colour stays, so the screen does not
 * flash between two movies.
 */
export function usePosterHue(src: string | undefined): PosterHue & { pending: boolean } {
  const [loaded, setLoaded] = useState<{ src: string; hue: PosterHue } | null>(null)
  useEffect(() => {
    if (!src) return
    let current = true
    void loadPosterHue(src).then((hue) => {
      if (current) setLoaded({ src, hue })
    })
    return () => {
      current = false
    }
  }, [src])

  if (!src) return { ...HOUSE_HUE, pending: false }
  const now = ready.get(src) ?? (loaded?.src === src ? loaded.hue : undefined)
  return { ...(now ?? loaded?.hue ?? HOUSE_HUE), pending: !now }
}
