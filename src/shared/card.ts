// A movie as the phones are told about it: docs/technical-spec.md#the-view.

export interface Card {
  movieId: number
  title: string
  year?: number
  /** Minutes. */
  runtime?: number
  /** Australian classification. */
  rating?: string
  genres: string[]
  /** TMDB's score out of 10. */
  score?: number
  overview: string
  posterPath?: string
  /** True only when this person tagged it "want to watch". */
  addedByMe: boolean
}

export type Answer = 'yes' | 'no' | 'super'

/** What is fetched when a card is opened. */
export interface Details {
  director?: string
  cast: string[]
  trailerUrl?: string
}

export interface Service {
  name: string
  logoPath?: string
}

/** Where a movie on the shared list can be watched in Australia. Both empty: nowhere. */
export interface WatchOptions {
  stream: Service[]
  rentOrBuy: Service[]
  /** TMDB's page of these options. */
  link?: string
}
