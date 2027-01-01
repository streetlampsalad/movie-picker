// Setup help: asks TMDB whether the token in .env works. It prints a verdict and never the token.
//   docker compose run --rm app node src/server/tmdb/check-token.ts

export const TMDB_API_BASE = 'https://api.themoviedb.org/3'

export interface TokenVerdict {
  ok: boolean
  message: string
}

export async function checkToken(apiBase: string, token: string): Promise<TokenVerdict> {
  if (!token) {
    return { ok: false, message: 'No token found. Put TMDB_API_READ_TOKEN=... in the .env file.' }
  }
  let response: Response
  try {
    response = await fetch(`${apiBase}/configuration`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(10_000),
    })
  } catch {
    // The error is not printed: a badly formed token can appear in it.
    return { ok: false, message: 'Could not reach TMDB. Check the internet connection and .env.' }
  }
  if (response.ok) return { ok: true, message: 'TMDB accepted the token.' }
  if (response.status === 401) {
    return {
      ok: false,
      message:
        'TMDB refused the token. Use the long "API Read Access Token", not the short "API Key".',
    }
  }
  return { ok: false, message: `TMDB answered ${String(response.status)}. Try again later.` }
}

if (import.meta.main) {
  const verdict = await checkToken(
    process.env.TMDB_API_BASE || TMDB_API_BASE,
    (process.env.TMDB_API_READ_TOKEN ?? '').trim(),
  )
  console.log(verdict.message)
  process.exitCode = verdict.ok ? 0 : 1
}
