// Loads every poster of a batch before the first card is shown, so that moving to the next movie
// never waits for a picture.
import { useEffect, useState } from 'react'
import { CARD_SIZES, type Poster } from '../design/poster.ts'
import { loadPosterHue } from '../design/usePosterHue.ts'

/** A poster that has not arrived by now does not hold the others up. It carries on loading. */
const GIVE_UP_MS = 8000

/** Held on to, so that the browser keeps the decoded pictures of the current batch. */
let held: HTMLImageElement[] = []

/** The batch last waited for. Coming back to its cards, as after an undo, does not wait again. */
let waitedFor = ''

function load(poster: Poster): Promise<unknown> {
  if (!poster.src) return Promise.resolve()
  const image = new Image()
  // The same request as the card makes, so that the card finds it already there.
  image.crossOrigin = 'anonymous'
  if (poster.srcSet) {
    image.sizes = CARD_SIZES
    image.srcset = poster.srcSet
  }
  image.src = poster.src
  held.push(image)
  // A poster that cannot be loaded is shown as its title, so there is nothing to wait for.
  return Promise.all([
    image.decode().catch(() => undefined),
    poster.colourSrc && loadPosterHue(poster.colourSrc),
  ])
}

/** False until the batch named `batch` has its posters. Give no posters until they are known. */
export function usePostersReady(batch: string, posters: Poster[] | undefined): boolean {
  const [ready, setReady] = useState(waitedFor)
  const wanted = posters && JSON.stringify(posters)

  useEffect(() => {
    if (!wanted) return
    let current = true
    const done = () => {
      if (!current) return
      waitedFor = batch
      setReady(batch)
    }
    held = []
    const timer = window.setTimeout(done, GIVE_UP_MS)
    void Promise.all((JSON.parse(wanted) as Poster[]).map(load)).then(done)
    return () => {
      current = false
      window.clearTimeout(timer)
    }
  }, [batch, wanted])

  return ready === batch
}
