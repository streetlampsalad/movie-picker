import { defineConfig, devices } from '@playwright/test'

// Run with scripts/check.sh browser. Screenshots are only comparable inside that image.
export default defineConfig({
  testDir: 'test/browser',
  outputDir: 'test-results/artifacts',
  snapshotPathTemplate: '{testDir}/__screenshots__/{testFileName}/{arg}{ext}',
  forbidOnly: true,
  retries: 0,
  reporter: [['list'], ['./test/support/no-skips-playwright.ts']],
  expect: { toHaveScreenshot: { threshold: 0, maxDiffPixels: 0 } },
  projects: [
    {
      name: 'phone',
      use: {
        ...devices['Pixel 7'],
        // Redrawing only part of a tile smooths rounded corners differently from run to run.
        launchOptions: { args: ['--disable-partial-raster'] },
      },
    },
  ],
})
