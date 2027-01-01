// A phone is told apart by a random token in a cookie (docs/technical-spec.md#identity). Only its
// hash is stored. No `Secure`, because the app is served over plain HTTP at home.
import { createHash, randomBytes } from 'node:crypto'
import { createMiddleware } from 'hono/factory'
import { getCookie, setCookie } from 'hono/cookie'

const COOKIE = 'device'
const YEAR_SECONDS = 365 * 24 * 60 * 60

export type DeviceEnv = { Variables: { device: string } }

export const device = createMiddleware<DeviceEnv>(async (c, next) => {
  let token = getCookie(c, COOKIE)
  if (!token) {
    token = randomBytes(16).toString('base64url')
    setCookie(c, COOKIE, token, {
      httpOnly: true,
      sameSite: 'Lax',
      path: '/',
      maxAge: YEAR_SECONDS,
    })
  }
  c.set('device', createHash('sha256').update(token).digest('hex'))
  await next()
})
