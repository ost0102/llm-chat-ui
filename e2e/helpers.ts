import AxeBuilder from '@axe-core/playwright'
import { expect, type Page, type TestInfo } from '@playwright/test'

// WCAG 2.0~2.2의 A·AA 규칙만 검사한다. (best-practice는 기준 위반이 아니라서 통과 조건에서 뺀다)
const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']

export async function expectNoA11yViolations(page: Page, testInfo: TestInfo) {
  const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()
  // 보고서에서 전체 결과(통과·검토 필요 포함)를 볼 수 있게 첨부한다.
  await testInfo.attach('axe-results.json', { body: JSON.stringify(results, null, 2), contentType: 'application/json' })

  const summary = results.violations.map((v) => ({
    rule: v.id,
    impact: v.impact,
    help: v.help,
    targets: v.nodes.map((n) => n.target.join(' ')),
  }))
  expect(summary, '접근성 위반이 없어야 한다').toEqual([])
}

export function latestAssistant(page: Page) {
  return page.locator('main article[id^="message-"]').last()
}

export async function sendMessage(page: Page, text: string) {
  const input = page.getByRole('textbox', { name: '메시지 입력' })
  await input.fill(text)
  await input.press('Enter')
}

/** 최신 응답의 화면 출력까지 끝날 때까지 기다린다 (aria-busy가 false가 되는 시점) */
export async function waitForLatestFinished(page: Page, timeout = 30_000) {
  await expect(latestAssistant(page)).toHaveAttribute('aria-busy', 'false', { timeout })
}

/** 서버 mock 순서와 상관없이 원하는 응답을 받도록 /api/chat을 가로채 SSE로 돌려준다 */
export async function mockChatResponse(page: Page, text: string) {
  const chunks = text.match(/[\s\S]{1,40}/g) ?? []
  const body =
    chunks.map((chunk) => `event: delta\ndata: ${JSON.stringify({ text: chunk })}\n\n`).join('') +
    `event: done\ndata: ${JSON.stringify({ finishReason: 'stop' })}\n\n`
  await page.route('**/api/chat*', (route) =>
    route.fulfill({ status: 200, headers: { 'Content-Type': 'text/event-stream; charset=utf-8' }, body }),
  )
}
