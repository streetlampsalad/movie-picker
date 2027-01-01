// Each phone's view as a stream (docs/technical-spec.md#keeping-the-phones-in-step). Every message is
// the whole view, so there is nothing to replay after a lost connection.
import type { Context } from 'hono'
import { streamSSE } from 'hono/streaming'
import type { Clock } from '../clock.ts'
import type { Game } from '../game/game.ts'
import type { DeviceEnv } from './device.ts'

/** A comment would not do: the browser does not show comments to the page. */
export const PING_MS = 10_000

export function viewStream(c: Context<DeviceEnv>, game: Game, clock: Clock) {
  const device = c.get('device')
  return streamSSE(c, async (stream) => {
    let last = ''
    let writing = Promise.resolve()
    const write = (event: string, data: string) => {
      // One at a time, so that messages cannot overtake each other.
      writing = writing.then(() => stream.writeSSE({ event, data })).catch(() => undefined)
    }
    const send = () => {
      const view = game.view(device)
      // `rev` rises for changes this phone cannot see, which need not be sent.
      const seen = JSON.stringify({ ...view, rev: 0 })
      if (seen === last) return
      last = seen
      write('view', JSON.stringify(view))
    }
    let cancelPing = () => {}
    const ping = () => {
      cancelPing = clock.setTimeout(() => {
        write('ping', '')
        ping()
      }, PING_MS)
    }
    const stop = game.onChange(send)
    send()
    ping()
    await new Promise<void>((done) => {
      stream.onAbort(done)
    })
    stop()
    cancelPing()
  })
}
