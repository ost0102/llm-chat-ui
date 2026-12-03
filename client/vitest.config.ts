import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

// vite.config.ts의 별칭(@shared)을 그대로 쓰기 위해 합친다.
// 기본 환경은 node. DOM이 필요한 훅 테스트만 파일 첫 줄의 @vitest-environment jsdom 주석으로 바꾼다.
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'node',
      include: ['src/**/*.test.{ts,tsx}'],
      restoreMocks: true,
      unstubGlobals: true,
    },
  }),
)
