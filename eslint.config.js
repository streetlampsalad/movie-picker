import js from '@eslint/js'
import reactHooks from 'eslint-plugin-react-hooks'
import { defineConfig, globalIgnores } from 'eslint/config'
import tseslint from 'typescript-eslint'

// The module boundaries in docs/technical-spec.md#shape.
const restrict = (files, patterns) => ({
  files,
  rules: { 'no-restricted-imports': ['error', { patterns }] },
})
const noTestCode = { group: ['**/test/**'], message: 'src/ must not import test code.' }

export default defineConfig(
  globalIgnores(['dist/', 'test-results/', 'coverage/', 'docs/']),
  js.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    extends: [tseslint.configs.recommendedTypeChecked],
    languageOptions: { parserOptions: { projectService: true } },
  },
  restrict(['src/**'], [noTestCode]),
  restrict(
    ['src/shared/**'],
    [
      noTestCode,
      {
        group: ['node:*', '**/server/**', '**/web/**'],
        message: 'shared does no input or output.',
      },
    ],
  ),
  restrict(
    ['src/web/**'],
    [noTestCode, { group: ['node:*', '**/server/**'], message: 'The phone has no server code.' }],
  ),
  {
    files: ['src/web/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended],
    rules: {
      'no-restricted-properties': [
        'error',
        {
          object: 'crypto',
          property: 'randomUUID',
          message: 'Missing over plain HTTP. Ids come from the server.',
        },
      ],
    },
  },
)
