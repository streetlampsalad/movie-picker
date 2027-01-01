// Requests to the app's own server. A failure is one of two kinds: worth trying again, or refused.

/** No answer, or the server failed. Sending again is safe. */
export class Unreachable extends Error {}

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
    data = await response.json()
  } catch {
    throw new Unreachable()
  }
  if (response.status >= 500) throw new Unreachable()
  if (!response.ok) throw new Refused(response.status, data)
  return data as T
}
