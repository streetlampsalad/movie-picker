// The design system's rules that need no browser (D2).
import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import {
  dominantHue,
  HOUSE_HUE,
  luminance,
  posterTheme,
  type Rgb,
  SATURATION_RANGE,
} from '../../src/web/design/colour.ts'
import { cardFacts, superBadge } from '../../src/web/design/labels.ts'
import { tmdbPoster } from '../../src/web/design/poster.ts'
import { swipeAnswer } from '../../src/web/design/swipe.ts'

const css = readFileSync(new URL('../../src/web/design/tokens.css', import.meta.url), 'utf8')

/** A fixed colour token, as written in tokens.css: `#rrggbb` or `rgb(r g b / a%)`. */
function token(name: string): { rgb: Rgb; alpha: number } {
  const value = new RegExp(`--colour-${name}:\\s*([^;]+);`).exec(css)?.[1]?.trim()
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(value ?? '')?.[1]
  if (hex) {
    const full = hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex
    const part = (i: number) => parseInt(full.slice(i, i + 2), 16) / 255
    return { rgb: [part(0), part(2), part(4)], alpha: 1 }
  }
  const rgb = /^rgb\((\d+) (\d+) (\d+) \/ (\d+)%\)$/.exec(value ?? '')
  if (!rgb) throw new Error(`--colour-${name} is not a plain colour: ${String(value)}`)
  const [, r, g, b, a] = rgb.map(Number) as [number, number, number, number, number]
  return { rgb: [r / 255, g / 255, b / 255], alpha: a / 100 }
}

function over(layer: { rgb: Rgb; alpha: number }, ground: Rgb): Rgb {
  const mix = (i: 0 | 1 | 2) => layer.rgb[i] * layer.alpha + ground[i] * (1 - layer.alpha)
  return [mix(0), mix(1), mix(2)]
}

function contrast(a: Rgb, b: Rgb): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (light + 0.05) / (dark + 0.05)
}

function hslToRgb(h: number, s: number, l: number): Rgb {
  const channel = (n: number) => {
    const k = (n + h / 30) % 12
    const a = (s / 100) * Math.min(l / 100, 1 - l / 100)
    return l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))
  }
  return [channel(0), channel(8), channel(4)]
}

test('design: Text is readable on every poster colour', () => {
  const failures: string[] = []
  for (let hue = 0; hue < 360; hue++) {
    for (let sat = SATURATION_RANGE[0]; sat <= SATURATION_RANGE[1]; sat++) {
      const theme = posterTheme({ hue, sat })
      for (const lightness of [theme.top, theme.sheet, theme.bottom]) {
        const ground = hslToRgb(hue, sat, lightness)
        const panel = over(token('overlay-soft'), ground)
        const pairs: [string, string, Rgb][] = [
          ['text', 'ground', ground],
          ['detail', 'ground', ground],
          ['text-muted', 'ground', ground],
          ['text-faint', 'ground', ground],
          ['text', 'button', over(token('overlay'), ground)],
          ['text', 'panel', panel],
          ['detail', 'panel', panel],
          ['text', 'badge on a panel', over(token('badge'), panel)],
        ]
        for (const [text, where, surface] of pairs) {
          const ratio = contrast(over(token(text), surface), surface)
          if (ratio < 4.5) failures.push(`${text} on ${where}, hue ${hue} sat ${sat}: ${ratio}`)
        }
      }
      // The Yes button is the other way round: poster-coloured words on white.
      const onSolid = contrast(token('solid').rgb, hslToRgb(hue, sat, 20))
      if (onSolid < 4.5) failures.push(`Yes button, hue ${hue} sat ${sat}: ${onSolid}`)
    }
  }
  expect(failures.slice(0, 5)).toEqual([])
})

describe('poster colour', () => {
  /** RGBA pixels, as a canvas gives them. */
  const pixels = (...colours: [number, number, number, number][]) =>
    new Uint8ClampedArray(
      colours.flatMap(([r, g, b, count]) => Array<number[]>(count).fill([r, g, b, 255]).flat()),
    )

  test("design: A poster's main colour is found", () => {
    const found = dominantHue(
      pixels([20, 40, 200, 60], [200, 30, 30, 30], [0, 0, 0, 500], [255, 255, 255, 500]),
    )
    expect(found.hue).toBeGreaterThan(220)
    expect(found.hue).toBeLessThan(240)
    expect(found.sat).toBe(SATURATION_RANGE[1])
  })

  test('design: A grey poster gets the house colour', () => {
    expect(dominantHue(pixels([128, 128, 130, 100], [0, 0, 0, 50]))).toEqual(HOUSE_HUE)
  })
})

test('design: Only a long or quick sideways drag answers', () => {
  const width = 300
  expect(swipeAnswer({ x: 106, y: 0 }, { x: 0, y: 0 }, width)).toBe('yes')
  expect(swipeAnswer({ x: -106, y: 0 }, { x: 0, y: 0 }, width)).toBe('no')
  expect(swipeAnswer({ x: 104, y: 0 }, { x: 0, y: 0 }, width)).toBeNull()
  expect(swipeAnswer({ x: 50, y: 0 }, { x: 501, y: 0 }, width)).toBe('yes')
  expect(swipeAnswer({ x: -50, y: 0 }, { x: -501, y: 0 }, width)).toBe('no')
  expect(swipeAnswer({ x: 50, y: 0 }, { x: 499, y: 0 }, width)).toBeNull()
  // A flick back towards the middle is a change of mind.
  expect(swipeAnswer({ x: 50, y: 0 }, { x: -900, y: 0 }, width)).toBeNull()
  expect(swipeAnswer({ x: 45, y: 300 }, { x: 600, y: 2000 }, width)).toBeNull()
})

test('design: Card facts leave out what is missing', () => {
  expect(cardFacts({ year: 2016, runtime: 129, rating: 'M', genres: ['Comedy', 'Drama'] })).toBe(
    '2016 · 2h 09m · M · Comedy',
  )
  expect(cardFacts({ year: 2016, runtime: 45, genres: [] })).toBe('2016 · 45m')
  expect(cardFacts({ genres: [] })).toBe('')
})

test('design: List badges say whose Super Yes it was', () => {
  expect(superBadge([], 'Sam')).toBe('Both said yes')
  expect(superBadge(['me'], 'Sam')).toBe('Your Super Yes')
  expect(superBadge(['partner'], 'Sam')).toBe('Sam’s Super Yes')
  expect(superBadge(['me', 'partner'], 'Sam')).toBe('Both Super Yes')
})

test('design: Posters are asked for at the right sizes', () => {
  expect(tmdbPoster('https://image.example/t/p', '/a.jpg', 'card')).toEqual({
    src: 'https://image.example/t/p/w500/a.jpg',
    srcSet: 'https://image.example/t/p/w500/a.jpg 500w, https://image.example/t/p/w780/a.jpg 780w',
    colourSrc: 'https://image.example/t/p/w92/a.jpg',
  })
  expect(tmdbPoster('https://image.example/t/p', '/a.jpg', 'tile').src).toBe(
    'https://image.example/t/p/w342/a.jpg',
  )
  expect(tmdbPoster('https://image.example/t/p', undefined, 'card')).toEqual({})
})
