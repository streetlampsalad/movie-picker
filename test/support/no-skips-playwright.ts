// The browser check fails if any test is skipped (docs/decisions/0008).
import type { FullResult, Reporter, TestCase, TestResult } from '@playwright/test/reporter'

export default class NoSkips implements Reporter {
  private skipped: string[] = []

  onTestEnd(test: TestCase, result: TestResult) {
    if (result.status === 'skipped') this.skipped.push(test.title)
  }

  onEnd(): Promise<{ status?: FullResult['status'] }> {
    if (this.skipped.length === 0) return Promise.resolve({})
    console.error(`Skipped tests are not allowed:\n  ${this.skipped.join('\n  ')}`)
    return Promise.resolve({ status: 'failed' })
  }

  printsToStdio() {
    return false
  }
}
