import { defineConfig } from 'oxlint'

export default defineConfig({
  plugins: ['typescript', 'eslint', 'import', 'unicorn', 'oxc'],
  categories: { correctness: 'error', suspicious: 'error' },
  rules: {
    curly: ['error', 'all'],
    'import/no-cycle': 'error',
    'no-shadow': ['error', { allow: ['_'] }],
    // Browsers get the code as it is written, and toSorted / toReversed are missing on older tablets.
    'unicorn/no-array-sort': 'off',
    'unicorn/no-array-reverse': 'off',
    // Small helpers stay next to their only use, and code inside page.evaluate cannot move out at all.
    'unicorn/consistent-function-scoping': 'off',
  },
})
