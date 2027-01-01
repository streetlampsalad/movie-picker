import { DatabaseSync } from 'node:sqlite'

const SCHEMA_VERSION = '1'

export interface Store {
  /** Throws if the database cannot be read. */
  ping(): void
  close(): void
}

/** Opens the database at `path`, creating it if needed. Use ':memory:' in tests. */
export function openStore(path: string): Store {
  const db = new DatabaseSync(path)
  db.exec('PRAGMA journal_mode = WAL')
  db.exec('CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)')
  db.prepare('INSERT OR IGNORE INTO meta (key, value) VALUES (?, ?)').run(
    'schema_version',
    SCHEMA_VERSION,
  )
  const readVersion = db.prepare('SELECT value FROM meta WHERE key = ?')

  return {
    ping() {
      readVersion.get('schema_version')
    },
    close() {
      db.close()
    },
  }
}
