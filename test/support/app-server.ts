// Starts the real server as its own process, on the built web app and a throwaway database.
import { spawn, type ChildProcess } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export interface AppServer {
  port: number
  /** Stops the server, keeping its database, as when the computer is turned off. */
  down(): Promise<void>
  /** Starts it again on the same port and database. */
  up(): Promise<void>
  restart(): Promise<void>
  /** Stops the server and deletes its database. */
  stop(): Promise<void>
}

export async function startAppServer(env: Record<string, string> = {}): Promise<AppServer> {
  const dataDir = await mkdtemp(join(tmpdir(), 'movie-picker-'))
  let child: ChildProcess
  let exited: Promise<void>
  let port = 0

  async function up() {
    const started = spawn(process.execPath, ['src/server/main.ts'], {
      env: { ...process.env, NODE_ENV: 'test', DATA_DIR: dataDir, ...env, PORT: String(port) },
      stdio: ['ignore', 'pipe', 'inherit'],
    })
    child = started
    exited = new Promise((done) => started.once('exit', () => done()))
    port = await new Promise<number>((done, fail) => {
      started.stdout.on('data', (chunk: Buffer) => {
        const found = /listening on port (\d+)/.exec(chunk.toString())
        if (found) done(Number(found[1]))
      })
      started.once('exit', (code) =>
        fail(new Error(`The server stopped with code ${String(code)}`)),
      )
    })
  }

  async function down() {
    child.kill('SIGTERM')
    await exited
  }

  await up()
  return {
    port,
    down,
    up,
    async restart() {
      await down()
      await up()
    },
    async stop() {
      await down()
      await rm(dataDir, { recursive: true, force: true })
    },
  }
}
