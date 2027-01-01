import { TMDB_API_BASE } from './tmdb/check-token.ts'

export interface Config {
  port: number
  dataDir: string
  /** Where phones load posters from. */
  imageBase: string
  /** The address to show the second phone, if it is not the one the page was opened at. */
  publicUrl?: string
  tmdb: { apiBase: string; token?: string; maxPerSecond: number; maxInFlight: number }
  /** How long a batch may take before the phones say so. */
  notices: { delayMs: number; giveUpMs: number }
  /** Makes every batch repeatable. Only honoured in tests. */
  fixedSeed?: number
}

function whole(env: Record<string, string | undefined>, name: string, fallback: number) {
  const value = Number(env[name] || fallback)
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`${name} must be a number above 0, not "${env[name] ?? ''}"`)
  }
  return value
}

export function loadConfig(env: Record<string, string | undefined>): Config {
  const port = Number(env.PORT || 3000)
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`PORT must be a port number, not "${env.PORT ?? ''}"`)
  }
  // Left out where a proxy adds it, as in cloud agent sessions.
  const token = env.TMDB_API_READ_TOKEN?.trim()
  return {
    tmdb: {
      apiBase: env.TMDB_API_BASE || TMDB_API_BASE,
      ...(token && { token }),
      maxPerSecond: whole(env, 'TMDB_MAX_PER_SECOND', 20),
      maxInFlight: whole(env, 'TMDB_MAX_IN_FLIGHT', 4),
    },
    notices: {
      delayMs: whole(env, 'DELAY_NOTICE_MS', 2000),
      giveUpMs: whole(env, 'GIVE_UP_NOTICE_MS', 30_000),
    },
    ...(env.NODE_ENV === 'test' && env.FIXED_SEED && { fixedSeed: Number(env.FIXED_SEED) }),
    port,
    dataDir: env.DATA_DIR || '/data',
    imageBase: env.TMDB_IMAGE_BASE || 'https://image.tmdb.org/t/p',
    ...(env.PUBLIC_URL && { publicUrl: env.PUBLIC_URL }),
  }
}
