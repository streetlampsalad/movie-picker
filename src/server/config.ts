export interface Config {
  port: number
  dataDir: string
  /** Where phones load posters from. */
  imageBase: string
  /** The address to show the second phone, if it is not the one the page was opened at. */
  publicUrl?: string
}

export function loadConfig(env: Record<string, string | undefined>): Config {
  const port = Number(env.PORT || 3000)
  if (!Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error(`PORT must be a port number, not "${env.PORT ?? ''}"`)
  }
  return {
    port,
    dataDir: env.DATA_DIR || '/data',
    imageBase: env.TMDB_IMAGE_BASE || 'https://image.tmdb.org/t/p',
    ...(env.PUBLIC_URL && { publicUrl: env.PUBLIC_URL }),
  }
}
