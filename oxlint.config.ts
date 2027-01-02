import { defineConfig } from 'oxlint'

export default defineConfig({
  // The scripts there stay as they were used.
  ignorePatterns: ['experiments/**'],
  plugins: ['typescript', 'eslint', 'import', 'unicorn', 'oxc'],
  categories: { correctness: 'error', suspicious: 'error' },
  rules: {
    curly: ['error', 'all'],
    'import/no-cycle': 'error',
    'no-shadow': ['error', { allow: ['_'] }],
    // Small helpers stay next to their only use, and code inside page.evaluate cannot move out at all.
    'unicorn/consistent-function-scoping': 'off',
  },
})
