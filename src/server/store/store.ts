// SQLite, as in docs/technical-spec.md#data-model. It holds no game rules.
import { randomUUID } from 'node:crypto'
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import type { BatchSize, Phase, Picks } from '../../shared/view.ts'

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
    ended_reason TEXT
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
  /** Deletes everything a session held but who was in it, so that no TMDB data outlives it. */
  clearSessionData(sessionId: string): void
  /** The newest session this device has been in. */
  latestSessionOf(deviceHash: string): SessionRow | null
}

type Row = Record<string, unknown>

const column = (key: string) => key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`)

const toSql = (value: unknown): SQLInputValue =>
  typeof value === 'boolean' ? Number(value) : (value as SQLInputValue)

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
    clearSessionData(sessionId) {
      db.prepare(
        'DELETE FROM pick WHERE participant_id IN (SELECT id FROM participant WHERE session_id = ?)',
      ).run(sessionId)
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
