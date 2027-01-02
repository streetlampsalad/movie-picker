// What a phone is told: docs/technical-spec.md#the-view.
import type { Answer, Card } from './card.ts'

export type Phase = 'lobby' | 'picking' | 'preparing' | 'swiping' | 'no_match' | 'list'
export type BatchSize = 10 | 20

/** The release years suggestions come from, both ends included. Null is any year. */
export interface Years {
  from: number | null
  to: number | null
}

/** The earliest year a person can choose. */
export const OLDEST_YEAR = 1920

export interface Picks {
  genres: number[]
  themes: number[]
}

export interface MovieRef {
  movieId: number
  title: string
}

/** How a person wants an added movie used: in the batch, or only as an example. */
export type Tag = 'want' | 'like'

/** A movie a person named while picking. Only they are told. */
export interface AddedMovie {
  movieId: number
  title: string
  year?: number
  posterPath?: string
  genreIds: number[]
  tag: Tag
}

/** A movie found by searching. */
export type Found = Omit<AddedMovie, 'tag'>

/** The most movies one person can have tagged "want to watch". */
export const WANT_LIMIT = 5

export interface Me {
  name: string
  lastSeq: number
  picksDone: boolean
  nextReady: boolean
  picks: Picks
  superYes: MovieRef | null
  added: AddedMovie[]
}

/** What one person may know about the other. Never their picks, answers or Super Yes. */
export interface Partner {
  name: string
  picksDone: boolean
  nextReady: boolean
  answered: number
  sent: boolean
}

export interface Batch {
  number: number
  movies: Card[]
  answers: (Answer | null)[]
  sent: boolean
}

export interface Preparing {
  fromList: boolean
  delayed: boolean
  problem: 'busy' | 'unreachable' | null
}

export interface ListEntry {
  card: Card
  superBy: ('me' | 'partner')[]
  isNew: boolean
}

export interface SessionView {
  id: string
  phase: Phase
  batchSize: BatchSize
  years: Years
  me: Me
  partner: Partner | null
  batch: Batch | null
  preparing: Preparing | null
  askedMore: 'me' | 'partner' | null
  stayNotice: boolean
  noMoreMovies: boolean
  list: { entries: ListEntry[]; nothingNew: boolean } | null
}

export interface View {
  /** Changes when the database is new, so that a lower `rev` is then accepted. */
  storeId: string
  rev: number
  /** The open session, for a phone that is not in it. */
  open: { sessionId: string; startedBy: string; full: boolean } | null
  notice: { kind: 'replaced'; sessionId: string } | null
  session: SessionView | null
}

export interface AppConfig {
  imageBase: string
  /** The address to show the second phone, when it differs from the page's own. */
  publicUrl?: string
}

/** The longest name a person can give. */
export const NAME_LENGTH = 20
