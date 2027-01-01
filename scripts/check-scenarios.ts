// Part of the spec check (docs/decisions/0007): every scenario in openspec/specs/ has a test named
// `<capability>: <Scenario>`, or is listed in openspec/manual-scenarios.txt for a person to check.
import { execFileSync } from 'node:child_process'
import { existsSync, globSync, readFileSync } from 'node:fs'
import { basename, dirname } from 'node:path'

const MANUAL_LIST = 'openspec/manual-scenarios.txt'

export function scenarioNames(capability: string, spec: string): string[] {
  return [...spec.matchAll(/^####\s+Scenario:\s*(.+?)\s*$/gm)].map(
    (match) => `${capability}: ${match[1] ?? ''}`,
  )
}

export function findProblems(scenarios: string[], tests: string[], manual: string[]): string[] {
  const tested = new Set(tests)
  const byHand = new Set(manual)
  const known = new Set(scenarios)
  return [
    ...scenarios.filter((s) => !tested.has(s) && !byHand.has(s)).map((s) => `No test for "${s}"`),
    ...manual
      .filter((s) => !known.has(s))
      .map((s) => `${MANUAL_LIST} lists "${s}", which no spec has`),
  ]
}

function toolOutput(args: string[]): string {
  return execFileSync(process.execPath, args, {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'inherit'],
    maxBuffer: 32 * 1024 * 1024,
  })
}

function vitestNames(): string[] {
  const output = toolOutput(['node_modules/vitest/vitest.mjs', 'list', '--json'])
  const tests = JSON.parse(output) as { name: string }[]
  // A name inside describe() blocks arrives as "outer > inner > test".
  return tests.map((test) => test.name.split(' > ').at(-1) ?? test.name)
}

interface Suite {
  specs?: { title: string }[]
  suites?: Suite[]
}

function playwrightNames(): string[] {
  const output = toolOutput([
    'node_modules/@playwright/test/cli.js',
    'test',
    '--list',
    '--reporter=json',
  ])
  const titles = (suite: Suite): string[] => [
    ...(suite.specs ?? []).map((spec) => spec.title),
    ...(suite.suites ?? []).flatMap(titles),
  ]
  return (JSON.parse(output) as { suites: Suite[] }).suites.flatMap(titles)
}

if (import.meta.main) {
  const scenarios = globSync('openspec/specs/*/spec.md').flatMap((file) =>
    scenarioNames(basename(dirname(file)), readFileSync(file, 'utf8')),
  )
  const manual = existsSync(MANUAL_LIST)
    ? readFileSync(MANUAL_LIST, 'utf8')
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line && !line.startsWith('#'))
    : []
  const problems = findProblems(scenarios, [...vitestNames(), ...playwrightNames()], manual)
  if (problems.length > 0) {
    console.error(problems.join('\n'))
    process.exit(1)
  }
  console.log(`spec: ${String(scenarios.length)} built scenarios, all covered`)
}
