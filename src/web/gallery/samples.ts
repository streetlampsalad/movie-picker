// Made-up movies for the gallery, with drawn posters. Their colours cover the awkward cases.
import type { Card, Details } from '../../shared/card.ts'
import type { Poster } from '../design/poster.ts'
import fog from './posters/fog.svg'
import harbour from './posters/harbour.svg'
import lantern from './posters/lantern.svg'
import lemon from './posters/lemon.svg'
import orchard from './posters/orchard.svg'

export interface Sample {
  card: Card
  poster: Poster
  details: Details
}

const sample = (
  movieId: number,
  poster: string | undefined,
  card: Partial<Card> & Pick<Card, 'title' | 'overview'>,
): Sample => ({
  card: {
    movieId,
    year: 2018,
    runtime: 112,
    rating: 'M',
    genres: ['Drama', 'Mystery'],
    score: 7.4,
    addedByMe: false,
    ...card,
  },
  poster: poster ? { src: poster } : {},
  details: {
    director: 'Robin Example',
    cast: ['Casey Placeholder', 'Jordan Sample', 'Morgan Madeup'],
    trailerUrl: 'https://www.youtube.com/',
  },
})

const BUILT_IN: Sample[] = [
  sample(1, harbour, {
    title: 'Night Harbour',
    overview:
      'A ferry pilot who only works after dark finds a suitcase addressed to herself, ten years in the future.',
  }),
  sample(2, lemon, {
    title: 'The Lemon Road',
    genres: ['Comedy', 'Adventure'],
    runtime: 98,
    rating: 'PG',
    overview:
      'Two estranged sisters drive a citrus truck across the country, and argue all the way.',
    addedByMe: true,
  }),
  sample(3, lantern, {
    title: 'Red Lantern',
    genres: ['Thriller'],
    overview: 'A festival, a missing lamp maker and one night to find out who switched the lights.',
  }),
  sample(4, orchard, {
    title: 'Green Orchard',
    genres: ['Romance'],
    runtime: 124,
    overview: 'A grafting contest in a small town turns into something neither grower expected.',
  }),
  sample(5, fog, {
    title: 'Fog Signal',
    genres: ['Horror'],
    rating: 'MA15+',
    overview: 'The lighthouse has been empty for years. Tonight it is answering.',
  }),
]

export const MISSING_FACTS: Sample = sample(6, lantern, {
  title: 'The Extraordinarily Long Title of a Film About Almost Nothing',
  runtime: undefined,
  rating: undefined,
  overview: 'This made-up description goes on and on, to show how a card cuts it off. '.repeat(8),
})

export const NO_POSTER: Sample = sample(7, undefined, {
  title: 'Nobody Drew This One',
  overview: 'TMDB has no poster for some little-known movies, so the title stands in.',
})

type Replacement = Partial<Card> & {
  movieId: number
  title: string
  poster: string
  details?: Details
}

declare global {
  interface Window {
    /** Lets a test, or a private preview, show the gallery with other movies. */
    gallerySamples?: Replacement[]
    /** A credit line under the list of components, for whoever supplies those movies. */
    galleryNote?: string
  }
}

export const SAMPLES: Sample[] =
  window.gallerySamples?.map(({ poster, details, ...card }) => ({
    ...sample(card.movieId, poster, { overview: 'A made-up story.', ...card }),
    details: details ?? { cast: [] },
  })) ?? BUILT_IN
