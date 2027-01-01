// How the phone reads its own server's answers: worth sending again, or refused.
import { afterEach, describe, expect, test, vi } from 'vitest'
import { api, Refused, Unreachable } from '../../src/web/data/api.ts'

const answer = (status: number, body: string) => {
  vi.stubGlobal('fetch', () => Promise.resolve(new Response(body, { status })))
}
afterEach(() => {
  vi.unstubAllGlobals()
})

describe('phone requests', () => {
  test('treats a refusal that is not JSON as a refusal, not as worth retrying', async () => {
    answer(413, 'Payload Too Large')
    const error = await api('POST', '/api/x').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(Refused)
    expect(error).toMatchObject({ status: 413, body: null })
  })

  test('retries a server error, and an answer that cannot be read', async () => {
    answer(502, '<html>')
    await expect(api('GET', '/api/x')).rejects.toBeInstanceOf(Unreachable)
    answer(200, '<html>')
    await expect(api('GET', '/api/x')).rejects.toBeInstanceOf(Unreachable)
  })

  test('passes on what was sent back', async () => {
    answer(200, '{"ok":true}')
    await expect(api('GET', '/api/x')).resolves.toEqual({ ok: true })
  })
})
