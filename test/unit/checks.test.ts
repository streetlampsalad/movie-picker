// The gates' own rules, so that a change which weakens one is caught.
import { describe, expect, test } from 'vitest'
import { BUDGET_BYTES, initialScripts } from '../../scripts/check-bundle.ts'
import { rawColourLines } from '../../scripts/check-colours.ts'
import { findProblems, scenarioNames } from '../../scripts/check-scenarios.ts'
import vitestConfig from '../../vitest.config.ts'

describe('static check', () => {
  test.each([
    'color: #fff;',
    'background: #1db954;',
    'border: 1px solid red;',
    'box-shadow: 0 0 4px rgb(0 0 0 / 20%);',
    "style={{ backgroundColor: 'tomato' }}",
    'fill: oklch(70% 0.1 200);',
  ])('finds the raw colour in %s', (line) => {
    expect(rawColourLines(line)).toEqual([1])
  })

  test.each([
    'color: var(--text);',
    'background: transparent;',
    'color-scheme: light dark;',
    'white-space: nowrap;',
    'border-color: currentColor;',
    "const title = 'The Red Lantern'",
  ])('allows %s', (line) => {
    expect(rawColourLines(line)).toEqual([])
  })
})

describe('spec check', () => {
  const spec = '### Requirement: A\n\n#### Scenario: Both send\n\n#### Scenario: One match\n'
  const scenarios = scenarioNames('results', spec)

  test('names each scenario after its capability', () => {
    expect(scenarios).toEqual(['results: Both send', 'results: One match'])
  })

  test('fails a scenario that has no test and is not on the manual list', () => {
    expect(findProblems(scenarios, ['results: Both send'], [])).toEqual([
      'No test for "results: One match"',
    ])
  })

  test('passes when every scenario has a test or is checked by hand', () => {
    expect(findProblems(scenarios, ['results: Both send'], ['results: One match'])).toEqual([])
  })

  test('fails a manual list entry that matches no scenario', () => {
    expect(findProblems([], [], ['results: Gone'])).toHaveLength(1)
  })
})

describe('build check', () => {
  test('measures scripts and preloaded modules, and nothing else', () => {
    const html = [
      '<link rel="icon" href="data:,">',
      '<script type="module" crossorigin src="/assets/index-a.js"></script>',
      '<link rel="modulepreload" crossorigin href="/assets/vendor-b.js">',
      '<link rel="stylesheet" href="/assets/index-c.css">',
    ].join('\n')
    expect(initialScripts(html)).toEqual(['/assets/index-a.js', '/assets/vendor-b.js'])
  })

  test('keeps the budget agreed in decision 0008', () => {
    expect(BUDGET_BYTES).toBe(180 * 1024)
  })
})

describe('unit check', () => {
  test('keeps line coverage at 80% or more', () => {
    expect(vitestConfig.test?.coverage?.thresholds).toEqual({ lines: 80 })
  })
})
