// 루트 ESLint 설정: e2e 테스트와 Playwright 설정만 검사한다. (client는 client/eslint.config.js가 맡는다)
import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default defineConfig([
  globalIgnores(['client', 'server', 'shared', 'node_modules', 'playwright-report', 'test-results', 'blob-report']),
  {
    files: ['e2e/**/*.ts', 'playwright.config.ts'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
    languageOptions: {
      ecmaVersion: 2023,
      globals: globals.node,
    },
  },
])
