// A screen's colour, worked out from its poster (docs/decisions/0011).
import { HOUSE_HUE, LIGHTNESS, MAX_GROUND_LUMINANCE, SATURATION_RANGE } from './tokens.ts'

export { HOUSE_HUE, SATURATION_RANGE }

export interface PosterHue {
  /** 0 to 359. */
  hue: number
  /** Percent. */
  sat: number
}

/** Red, green and blue from 0 to 1. */
export type Rgb = [number, number, number]

/** WCAG relative luminance. */
export function luminance([r, g, b]: Rgb): number {
  const linear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
}

function toHsl(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const range = max - min
  if (range === 0) return [0, 0, l]
  const s = range / (1 - Math.abs(2 * l - 1))
  const h =
    max === r ? ((g - b) / range + 6) % 6 : max === g ? (b - r) / range + 2 : (r - g) / range + 4
  return [h * 60, s, l]
}

function fromHsl(h: number, s: number, l: number): Rgb {
  const channel = (n: number) => {
    const k = (n + h / 30) % 12
    return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))
  }
  return [channel(0), channel(8), channel(4)]
}

const BANDS = 24

/**
 * The most common strong colour in some RGBA pixels. Dull, near black and near white pixels do not
 * count, so a mostly black poster takes its colour from what is drawn on it.
 */
export function dominantHue(pixels: Uint8ClampedArray): PosterHue {
  const bands = Array.from({ length: BANDS }, () => ({ weight: 0, hue: 0, sat: 0 }))
  for (let i = 0; i + 3 < pixels.length; i += 4) {
    const [h, s, l] = toHsl(
      (pixels[i] ?? 0) / 255,
      (pixels[i + 1] ?? 0) / 255,
      (pixels[i + 2] ?? 0) / 255,
    )
    if (s < 0.25 || l < 0.12 || l > 0.88) continue
    const band = bands[Math.floor((h / 360) * BANDS) % BANDS]
    if (!band) continue
    const weight = s * (1 - Math.abs(l - 0.5))
    band.weight += weight
    band.hue += h * weight
    band.sat += s * weight
  }
  const best = bands.reduce((a, b) => (b.weight > a.weight ? b : a))
  if (best.weight === 0) return HOUSE_HUE
  const [low, high] = SATURATION_RANGE
  return {
    hue: Math.round(best.hue / best.weight) % 360,
    sat: Math.round(Math.min(high, Math.max(low, (best.sat / best.weight) * 100))),
  }
}

/** The lightness to draw a hue at: as designed, or darker if white text would be hard to read. */
function readable({ hue, sat }: PosterHue, lightness: number): number {
  let result = lightness
  while (result > 0 && luminance(fromHsl(hue, sat / 100, result / 100)) > MAX_GROUND_LUMINANCE) {
    result -= 0.5
  }
  return result
}

export interface PosterTheme extends PosterHue {
  /** Lightness, in percent, of the top of the screen, sheets and dialogs, and the bottom. */
  top: number
  sheet: number
  bottom: number
}

export function posterTheme(colour: PosterHue): PosterTheme {
  return {
    ...colour,
    top: readable(colour, LIGHTNESS.top),
    sheet: readable(colour, LIGHTNESS.sheet),
    bottom: readable(colour, LIGHTNESS.bottom),
  }
}
