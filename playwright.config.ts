import { defineConfig, devices } from '@playwright/test'

// 개발 서버(8787, 5173)와 겹치지 않는 E2E 전용 포트. npm run dev가 켜져 있어도 같이 돌릴 수 있다.
const SERVER_PORT = 8799
const CLIENT_PORT = 5199

export default defineConfig({
  testDir: './e2e',
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: `http://localhost:${CLIENT_PORT}`,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  // 같은 테스트를 두 화면 폭에서 각각 실행한다.
  projects: [
    { name: 'mobile-375', use: { ...devices['Desktop Chrome'], viewport: { width: 375, height: 740 } } },
    { name: 'desktop-1280', use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } } },
  ],
  webServer: [
    {
      command: 'npx tsx src/index.ts',
      cwd: 'server',
      // .env 값과 상관없이 항상 데모 모드로 띄운다. (dotenv는 이미 있는 환경 변수를 덮어쓰지 않는다)
      env: { PORT: String(SERVER_PORT), DEMO_MODE: 'true' },
      url: `http://localhost:${SERVER_PORT}/api/health`,
      reuseExistingServer: false,
    },
    {
      // --bypass-lock: 같은 프로젝트의 개발 서버(5173)가 켜져 있어도 Vite가 두 번째 서버를 띄울 수 있게 한다.
      command: `npx vite --port ${CLIENT_PORT} --strictPort --bypass-lock`,
      cwd: 'client',
      env: { API_PROXY_TARGET: `http://localhost:${SERVER_PORT}` },
      url: `http://localhost:${CLIENT_PORT}`,
      reuseExistingServer: false,
    },
  ],
})
