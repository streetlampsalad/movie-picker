// Requests to the app's own server. A failure is one of two kinds: worth trying again, or refused.

/** No answer, or the server failed. Sending again is safe. */
export class Unreachable extends Error {
  /** What a server that did answer said, such as that TMDB is busy. */
  readonly body: unknown
  constructor(body?: unknown) {
    super('No answer')
    this.body = body
  }
}

/** The server said no. Sending again would not help. */
export class Refused extends Error {
  readonly status: number
  readonly body: unknown
  constructor(status: number, body: unknown) {
    super(`Refused with ${String(status)}`)
    this.status = status
    this.body = body
  }
}

const TIMEOUT_MS = 8000

export async function api<T>(
  method: 'GET' | 'POST' | 'DELETE',
  path: string,
  body?: unknown,
): Promise<T> {
  let response: Response
  let data: unknown
  try {
    response = await fetch(path, {
      method,
      signal: AbortSignal.timeout(TIMEOUT_MS),
      ...(method !== 'GET' && {
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body ?? {}),
      }),
    })
    // A refusal need not be JSON, such as "too large". Any other answer must be.
    data = await response.json().catch((error: unknown) => {
      if (response.status >= 400 && response.status < 500) return null
      throw error
    })
  } catch {
    throw new Unreachable()
  }
  if (response.status >= 500) throw new Unreachable(data)
  if (!response.ok) throw new Refused(response.status, data)
  return data as T
}
