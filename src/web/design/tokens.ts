// Values that code needs, not just stylesheets. Colours live in tokens.css.

/** How light the poster's colour is drawn, before it is darkened for contrast. */
export const LIGHTNESS = { top: 30, sheet: 20, bottom: 13 } as const

/** Saturation taken from a poster is held in this range. */
export const SATURATION_RANGE = [35, 70] as const

/**
 * The brightest a poster colour may be, as WCAG relative luminance. Yellows and greens look much
 * lighter than blues at the same lightness, and are darkened to this so that text stays readable.
 */
export const MAX_GROUND_LUMINANCE = 0.085

/** The colour of screens with no poster, and of grey posters. */
export const HOUSE_HUE = { hue: 250, sat: 45 } as const

/** A drag answers past this share of the card's width, or faster than this many pixels a second. */
export const SWIPE = { share: 0.35, velocity: 500 } as const

/** Seconds a card takes to leave, and to fade when the phone asks for reduced motion. */
export const CARD_SECONDS = { fly: 0.26, fade: 0.15 } as const
