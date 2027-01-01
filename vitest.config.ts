import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    allowOnly: false,
    coverage: {
      // Screens are covered by the browser tests. main.ts only wires the server together.
      include: ['src/server/**/*.ts', 'src/shared/**/*.ts'],
      exclude: ['src/server/main.ts'],
      thresholds: { lines: 80 },
    },
    projects: [
      { extends: true, test: { name: 'unit', include: ['test/unit/**/*.test.ts'] } },
      { extends: true, test: { name: 'api', include: ['test/api/**/*.test.ts'] } },
    ],
  },
})
