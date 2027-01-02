// SQLite, as in docs/technical-spec.md#data-model. It holds no game rules.
import { randomUUID } from 'node:crypto'
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import type { Answer } from '../../shared/card.ts'
import type { Decade } from '../../shared/decades.ts'
import type { AddedMovie, BatchSize, Phase, Picks } from '../../shared/view.ts'
import type { BatchCard } from '../deck/builder.ts'

const SCHEMA_VERSION = '1'

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS session (
    id TEXT PRIMARY KEY,
    status TEXT NOT NULL CHECK (status IN ('open', 'ended')),
    phase TEXT NOT NULL,
    batch_size INTEGER NOT NULL,
    seed INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    last_activity_at INTEGER NOT NULL,
    ended_reason TEXT,
    no_more_movies INTEGER NOT NULL DEFAULT 0,
    more_asked_by TEXT,
    stay_notice_for TEXT,
    decades TEXT
  );
  CREATE UNIQUE INDEX IF NOT EXISTS one_open_session ON session (status) WHERE status = 'open';
  CREATE TABLE IF NOT EXISTS participant (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL REFERENCES session (id),
    device_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    seat INTEGER NOT NULL CHECK (seat IN (1, 2)),
    picks_done INTEGER NOT NULL DEFAULT 0,
    next_ready INTEGER NOT NULL DEFAULT 0,
    last_seq INTEGER NOT NULL DEFAULT 0,
    UNIQUE (session_id, seat),
    UNIQUE (session_id, device_hash)
  );
  CREATE TABLE IF NOT EXISTS pick (
    participant_id TEXT NOT NULL REFERENCES participant (id),
    kind TEXT NOT NULL CHECK (kind IN ('genre', 'theme')),
    ref INTEGER NOT NULL,
    PRIMARY KEY (participant_id, kind, ref)
  );
  CREATE TABLE IF NOT EXISTS added_movie (
    participant_id TEXT NOT NULL REFERENCES participant (id),
    movie_id INTEGER NOT NULL,
    tag TEXT NOT NULL CHECK (tag IN ('want', 'like')),
    title TEXT NOT NULL,
    year INTEGER,
    poster_path TEXT,
    genre_ids TEXT NOT NULL,
    PRIMARY KEY (participant_id, movie_id)
  );
  CREATE TABLE IF NOT EXISTS batch (
    id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL REFERENCES session (id),
    number INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    UNIQUE (session_id, number)
  );
  CREATE TABLE IF NOT EXISTS batch_movie (
    batch_id TEXT NOT NULL REFERENCES batch (id),
    session_id TEXT NOT NULL REFERENCES session (id),
    position INTEGER NOT NULL,
    movie_id INTEGER NOT NULL,
    card TEXT NOT NULL,
    added_by TEXT NOT NULL,
    PRIMARY KEY (batch_id, position),
    UNIQUE (session_id, movie_id)
  );
  CREATE TABLE IF NOT EXISTS vote (
    batch_id TEXT NOT NULL REFERENCES batch (id),
    position INTEGER NOT NULL,
    participant_id TEXT NOT NULL REFERENCES participant (id),
    answer TEXT NOT NULL CHECK (answer IN ('yes', 'no', 'super')),
    PRIMARY KEY (batch_id, position, participant_id)
  );
  CREATE UNIQUE INDEX IF NOT EXISTS one_super_yes ON vote (participant_id) WHERE answer = 'super';
  CREATE TABLE IF NOT EXISTS sent (
    batch_id TEXT NOT NULL REFERENCES batch (id),
    participant_id TEXT NOT NULL REFERENCES participant (id),
    PRIMARY KEY (batch_id, participant_id)
  );
`

export type EndedReason = 'ended' | 'replaced' | 'expired'

export interface SessionRow {
  id: string
  status: 'open' | 'ended'
  phase: Phase
  batchSize: BatchSize
  seed: number
  createdAt: number
  lastActivityAt: number
  endedReason: EndedReason | null
  /** The last search for a batch found nothing left. */
  noMoreMovies: boolean
  /** The participant waiting for the other to agree to find more. */
  moreAskedBy: string | null
  /** The participant to tell that the other chose to stay on the list. */
  stayNoticeFor: string | null
  /** The decades suggestions come from. None is any year. */
  decades: Decade[]
}

export interface ParticipantRow {
  id: string
  sessionId: string
  deviceHash: string
  name: string
  seat: 1 | 2
  picksDone: boolean
  nextReady: boolean
  lastSeq: number
}

export interface StoredMovie {
  card: BatchCard
  /** The people who asked to watch it, by participant id. */
  addedBy: string[]
}

export interface BatchRow {
  id: string
  number: number
  /** In the order both phones show them. */
  movies: StoredMovie[]
}

export interface VoteRow {
  participantId: string
  position: number
  answer: Answer
}

export interface Store {
  /** Identifies this database, so that a phone can tell when it has been replaced. */
  readonly id: string
  /** Throws if the database cannot be read. */
  ping(): void
  close(): void
  /** Runs `fn` so that all of its changes happen, or none. */
  transaction<T>(fn: () => T): T
  /** The number that rises with every change. */
  rev(): number
  bumpRev(): void
  session(id: string): SessionRow | null
  openSession(): SessionRow | null
  insertSession(row: SessionRow): void
  updateSession(id: string, changes: Partial<SessionRow>): void
  /** In seat order. */
  participants(sessionId: string): ParticipantRow[]
  insertParticipant(row: ParticipantRow): void
  updateParticipant(id: string, changes: Partial<ParticipantRow>): void
  picks(participantId: string): Picks
  setPicks(participantId: string, picks: Picks): void
  /** In the order they were first added. */
  added(participantId: string): AddedMovie[]
  /** Replaces everything a person has added. */
  setAdded(participantId: string, movies: AddedMovie[]): void
  /** Stored complete or not at all: call it inside a transaction. */
  insertBatch(sessionId: string, movies: StoredMovie[], now: number): void
  latestBatch(sessionId: string): BatchRow | null
  /** Every batch of a session, oldest first. */
  batches(sessionId: string): BatchRow[]
  batchCount(sessionId: string): number
  shownMovies(sessionId: string): Set<number>
  votes(batchId: string): VoteRow[]
  /** The movie this person has given their Super Yes to, if they have. */
  superYes(participantId: string): BatchCard | null
  addVote(batchId: string, vote: VoteRow): void
  removeVote(batchId: string, participantId: string, position: number): void
  /** The participants who have sent their answers to a batch. */
  sentBy(batchId: string): string[]
  markSent(batchId: string, participantId: string): void
  /** Deletes everything a session held but who was in it, so that no TMDB data outlives it. */
  clearSessionData(sessionId: string): void
  /** How many rows a table holds, for tests and for looking into a problem. */
  count(table: string): number
  /** The newest session this device has been in. */
  latestSessionOf(deviceHash: string): SessionRow | null
}

/** Columns added since the first version, which a database made before then lacks. */
const LATER_COLUMNS = [
  ['session', 'more_asked_by', 'TEXT'],
  ['session', 'stay_notice_for', 'TEXT'],
  ['session', 'decades', 'TEXT'],
] as const

type Row = Record<string, unknown>

const column = (key: string) => key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)

/** A list is kept as JSON. */
const toSql = (value: unknown): SQLInputValue => {
  if (Array.isArray(value)) return JSON.stringify(value)
  return typeof value === 'boolean' ? Number(value) : (value as SQLInputValue)
}

function sessionRow(row: Row): SessionRow {
  return {
    id: row.id as string,
    status: row.status as SessionRow['status'],
    phase: row.phase as Phase,
    batchSize: row.batch_size as BatchSize,
    seed: row.seed as number,
    createdAt: row.created_at as number,
    lastActivityAt: row.last_activity_at as number,
    endedReason: row.ended_reason as EndedReason | null,
    noMoreMovies: row.no_more_movies === 1,
    moreAskedBy: row.more_asked_by as string | null,
    stayNoticeFor: row.stay_notice_for as string | null,
    decades: row.decades === null ? [] : (JSON.parse(row.decades as string) as Decade[]),
  }
}

function participantRow(row: Row): ParticipantRow {
  return {
    id: row.id as string,
    sessionId: row.session_id as string,
    deviceHash: row.device_hash as string,
    name: row.name as string,
    seat: row.seat as 1 | 2,
    picksDone: row.picks_done === 1,
    nextReady: row.next_ready === 1,
    lastSeq: row.last_seq as number,
  }
}

/** Opens the database at `path`, creating it if needed. Use ':memory:' in tests. */
export function openStore(path: string): Store {
  const db = new DatabaseSync(path)
  db.exec('PRAGMA journal_mode = WAL')
  db.exec('PRAGMA foreign_keys = ON')
  db.exec(SCHEMA)
  for (const [table, name, type] of LATER_COLUMNS) {
    const found = db.prepare('SELECT 1 FROM pragma_table_info(?) WHERE name = ?').get(table, name)
    if (!found) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`)
  }
  const remember = db.prepare('INSERT OR IGNORE INTO meta (key, value) VALUES (?, ?)')
  remember.run('schema_version', SCHEMA_VERSION)
  remember.run('store_id', randomUUID())
  remember.run('rev', '0')
  const readMeta = db.prepare('SELECT value FROM meta WHERE key = ?')
  const meta = (key: string) => (readMeta.get(key) as { value: string }).value

  const insert = (table: string, row: object) => {
    const keys = Object.keys(row)
    db.prepare(
      `INSERT INTO ${table} (${keys.map(column).join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`,
    ).run(...Object.values(row).map(toSql))
  }
  // The keys come from the row types above, never from a request.
  const update = (table: string, id: string, changes: object) => {
    const keys = Object.keys(changes)
    if (keys.length === 0) return
    db.prepare(
      `UPDATE ${table} SET ${keys.map((k) => `${column(k)} = ?`).join(', ')} WHERE id = ?`,
    ).run(...Object.values(changes).map(toSql), id)
  }
  const batchCount = (sessionId: string) =>
    (
      db.prepare('SELECT COUNT(*) AS n FROM batch WHERE session_id = ?').get(sessionId) as {
        n: number
      }
    ).n
  const batches = (sessionId: string): BatchRow[] => {
    const movies = db.prepare(
      'SELECT card, added_by FROM batch_movie WHERE batch_id = ? ORDER BY position',
    )
    return db
      .prepare('SELECT id, number FROM batch WHERE session_id = ? ORDER BY number')
      .all(sessionId)
      .map((batch) => ({
        id: batch.id as string,
        number: batch.number as number,
        movies: movies.all(batch.id as string).map((row) => ({
          card: JSON.parse(row.card as string) as BatchCard,
          addedBy: JSON.parse(row.added_by as string) as string[],
        })),
      }))
  }
  const one = <T>(sql: string, map: (row: Row) => T, ...values: SQLInputValue[]): T | null => {
    const row = db.prepare(sql).get(...values)
    return row ? map(row) : null
  }

  return {
    id: meta('store_id'),
    ping() {
      meta('schema_version')
    },
    close() {
      db.close()
    },
    transaction(fn) {
      db.exec('BEGIN IMMEDIATE')
      try {
        const result = fn()
        db.exec('COMMIT')
        return result
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
    },
    rev: () => Number(meta('rev')),
    bumpRev() {
      db.prepare("UPDATE meta SET value = CAST(value AS INTEGER) + 1 WHERE key = 'rev'").run()
    },
    session: (id) => one('SELECT * FROM session WHERE id = ?', sessionRow, id),
    openSession: () => one("SELECT * FROM session WHERE status = 'open'", sessionRow),
    insertSession: (row) => {
      insert('session', row)
    },
    updateSession: (id, changes) => {
      update('session', id, changes)
    },
    participants: (sessionId) =>
      db
        .prepare('SELECT * FROM participant WHERE session_id = ? ORDER BY seat')
        .all(sessionId)
        .map(participantRow),
    insertParticipant: (row) => {
      insert('participant', row)
    },
    updateParticipant: (id, changes) => {
      update('participant', id, changes)
    },
    picks(participantId) {
      const rows = db
        .prepare('SELECT kind, ref FROM pick WHERE participant_id = ? ORDER BY rowid')
        .all(participantId)
      const of = (kind: string) => rows.filter((r) => r.kind === kind).map((r) => r.ref as number)
      return { genres: of('genre'), themes: of('theme') }
    },
    setPicks(participantId, picks) {
      db.prepare('DELETE FROM pick WHERE participant_id = ?').run(participantId)
      const add = db.prepare('INSERT INTO pick (participant_id, kind, ref) VALUES (?, ?, ?)')
      for (const id of picks.genres) add.run(participantId, 'genre', id)
      for (const id of picks.themes) add.run(participantId, 'theme', id)
    },
    added: (participantId) =>
      db
        .prepare('SELECT * FROM added_movie WHERE participant_id = ? ORDER BY rowid')
        .all(participantId)
        .map((row) => ({
          movieId: row.movie_id as number,
          tag: row.tag as AddedMovie['tag'],
          title: row.title as string,
          ...(row.year !== null && { year: row.year as number }),
          ...(row.poster_path !== null && { posterPath: row.poster_path as string }),
          genreIds: JSON.parse(row.genre_ids as string) as number[],
        })),
    setAdded(participantId, movies) {
      db.prepare('DELETE FROM added_movie WHERE participant_id = ?').run(participantId)
      for (const { movieId, tag, title, year, posterPath, genreIds } of movies) {
        insert('added_movie', {
          participantId,
          movieId,
          tag,
          title,
          year: year ?? null,
          posterPath: posterPath ?? null,
          genreIds: JSON.stringify(genreIds),
        })
      }
    },
    insertBatch(sessionId, movies, now) {
      const number = batchCount(sessionId) + 1
      const id = randomUUID()
      insert('batch', { id, sessionId, number, createdAt: now })
      movies.forEach(({ card, addedBy }, position) => {
        insert('batch_movie', {
          batchId: id,
          sessionId,
          position,
          movieId: card.movieId,
          card: JSON.stringify(card),
          addedBy: JSON.stringify(addedBy),
        })
      })
    },
    latestBatch(sessionId) {
      return batches(sessionId).at(-1) ?? null
    },
    batches,
    batchCount,
    shownMovies: (sessionId) =>
      new Set(
        db
          .prepare('SELECT movie_id FROM batch_movie WHERE session_id = ?')
          .all(sessionId)
          .map((row) => row.movie_id as number),
      ),
    votes: (batchId) =>
      db
        .prepare('SELECT participant_id, position, answer FROM vote WHERE batch_id = ?')
        .all(batchId)
        .map((row) => ({
          participantId: row.participant_id as string,
          position: row.position as number,
          answer: row.answer as Answer,
        })),
    superYes: (participantId) =>
      one(
        `SELECT batch_movie.card FROM vote
         JOIN batch_movie ON batch_movie.batch_id = vote.batch_id AND batch_movie.position = vote.position
         WHERE vote.participant_id = ? AND vote.answer = 'super'`,
        (row) => JSON.parse(row.card as string) as BatchCard,
        participantId,
      ),
    addVote(batchId, vote) {
      insert('vote', { batchId, ...vote })
    },
    removeVote(batchId, participantId, position) {
      db.prepare('DELETE FROM vote WHERE batch_id = ? AND participant_id = ? AND position = ?').run(
        batchId,
        participantId,
        position,
      )
    },
    sentBy: (batchId) =>
      db
        .prepare('SELECT participant_id FROM sent WHERE batch_id = ?')
        .all(batchId)
        .map((row) => row.participant_id as string),
    markSent(batchId, participantId) {
      insert('sent', { batchId, participantId })
    },
    clearSessionData(sessionId) {
      const mine = '(SELECT id FROM participant WHERE session_id = ?)'
      const batches = '(SELECT id FROM batch WHERE session_id = ?)'
      // Children first, as the foreign keys require.
      for (const sql of [
        `DELETE FROM pick WHERE participant_id IN ${mine}`,
        `DELETE FROM added_movie WHERE participant_id IN ${mine}`,
        `DELETE FROM vote WHERE batch_id IN ${batches}`,
        `DELETE FROM sent WHERE batch_id IN ${batches}`,
        'DELETE FROM batch_movie WHERE session_id = ?',
        'DELETE FROM batch WHERE session_id = ?',
      ]) {
        db.prepare(sql).run(sessionId)
      }
    },
    count(table) {
      const known = db
        .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?")
        .get(table)
      if (!known) throw new Error(`No table called ${table}`)
      return (db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n
    },
    latestSessionOf: (deviceHash) =>
      one(
        `SELECT session.* FROM session JOIN participant ON participant.session_id = session.id
         WHERE participant.device_hash = ? ORDER BY session.rowid DESC LIMIT 1`,
        sessionRow,
        deviceHash,
      ),
  }
}
