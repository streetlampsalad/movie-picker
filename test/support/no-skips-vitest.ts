// The unit check fails if any test is skipped or left as a todo (docs/decisions/0008).
import type { Reporter, TestModule } from 'vitest/node'

export default class NoSkips implements Reporter {
  onTestRunEnd(testModules: ReadonlyArray<TestModule>) {
    const skipped = testModules.flatMap((module) =>
      [...module.children.allTests('skipped')].map((test) => test.fullName),
    )
    if (skipped.length > 0) {
      console.error(`Skipped tests are not allowed:\n  ${skipped.join('\n  ')}`)
      process.exitCode = 1
    }
  }
}
