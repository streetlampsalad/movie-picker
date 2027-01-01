export interface Config {
  port: number
  dataDir: string
}

export function loadConfig(env: Record<string, string | undefined>): Config {
  const port = Number(env.PORT || 3000)
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`PORT must be a port number, not "${env.PORT ?? ''}"`)
  }
  return { port, dataDir: env.DATA_DIR || '/data' }
}
