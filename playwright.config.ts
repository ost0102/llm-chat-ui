import { defineConfig, devices } from '@playwright/test'

// 개발 서버(8787, 5173)와 겹치지 않는 E2E 전용 포트. npm run dev가 켜져 있어도 같이 돌릴 수 있다.
const SERVER_PORT = 8799
const CLIENT_PORT = 5199

// 배포된 주소로 실행할 때: E2E_BASE_URL=https://… npm run test:e2e
// 이때는 로컬 서버를 띄우지 않는다. Vercel 미리보기(Preview)처럼 보호된 주소는
// VERCEL_AUTOMATION_BYPASS_SECRET(프로젝트의 Protection Bypass for Automation 값)을 함께 주면 헤더로 통과한다.
const deployedUrl = process.env.E2E_BASE_URL
const bypassSecret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET

export default defineConfig({
  testDir: './e2e',
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: deployedUrl ?? `http://localhost:${CLIENT_PORT}`,
    extraHTTPHeaders: bypassSecret ? { 'x-vercel-protection-bypass': bypassSecret } : undefined,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  // 같은 테스트를 두 화면 폭에서 각각 실행한다.
  // 레이아웃 테스트는 화면 크기를 테스트 안에서 직접 바꾸므로 별도 프로젝트에서 한 번만 실행한다.
  // (두 화면 폭 프로젝트에 넣으면 같은 검사를 두 번 하게 되어, 예전에는 한쪽을 skip 처리했었다)
  projects: [
    {
      name: 'mobile-375',
      testIgnore: 'layout.spec.ts',
      use: { ...devices['Desktop Chrome'], viewport: { width: 375, height: 740 } },
    },
    {
      name: 'desktop-1280',
      testIgnore: 'layout.spec.ts',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
    { name: 'layout', testMatch: 'layout.spec.ts', use: { ...devices['Desktop Chrome'] } },
    // 다크 모드: OS 설정을 다크로 두면 앱이 "시스템" 테마로 다크를 적용한다. 화면별 axe 검사를 그대로 다시 돌린다.
    {
      name: 'mobile-375-dark',
      testMatch: 'a11y.spec.ts',
      use: { ...devices['Desktop Chrome'], viewport: { width: 375, height: 740 }, colorScheme: 'dark' },
    },
    {
      name: 'desktop-1280-dark',
      testMatch: 'a11y.spec.ts',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 }, colorScheme: 'dark' },
    },
  ],
  webServer: deployedUrl ? undefined : [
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
