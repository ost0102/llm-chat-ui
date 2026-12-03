import { expect, test } from '@playwright/test'
import { MOCK_RESPONSES } from '../server/src/demo/mockResponses'
import {
  expectNoA11yViolations,
  latestAssistant,
  mockChatResponse,
  sendMessage,
  waitForLatestFinished,
} from './helpers'

const WIDE_TABLE_RESPONSE = MOCK_RESPONSES[3]!
const LONG_RESPONSE = MOCK_RESPONSES[4]!

test.describe('화면별 axe 검사 (WCAG 2.2 A·AA 위반 0개)', () => {
  test('첫 화면', async ({ page }, testInfo) => {
    await page.goto('/')
    await expect(page.getByText('질문을 입력해 대화를 시작하세요.')).toBeVisible()

    await expectNoA11yViolations(page, testInfo)
  })

  test('응답 완료', async ({ page }, testInfo) => {
    await page.goto('/')
    await sendMessage(page, '안녕')
    await waitForLatestFinished(page)
    await expect(latestAssistant(page).getByRole('group', { name: '응답 평가' })).toBeVisible()

    await expectNoA11yViolations(page, testInfo)
  })

  test('오류', async ({ page }, testInfo) => {
    await page.goto('/')
    await page.getByLabel('데모 시나리오').selectOption('error')
    await sendMessage(page, '오류를 내 줘')
    await waitForLatestFinished(page)
    await expect(latestAssistant(page).getByText('오류:')).toBeVisible()
    await expect(page.getByRole('button', { name: '다시 시도' })).toBeVisible()

    await expectNoA11yViolations(page, testInfo)
  })

  // 30초를 실제로 기다리지 않도록 Playwright의 가짜 시계를 쓴다.
  // 서버는 실제로 8개 청크를 보낸 뒤 멈추고(stall), 페이지 안의 시계만 30초 앞으로 돌려 무응답 타이머를 발동시킨다.
  test('타임아웃', async ({ page }, testInfo) => {
    await page.clock.install()
    await page.goto('/')
    await page.getByLabel('데모 시나리오').selectOption('stall')
    await sendMessage(page, '멈춰 봐')

    // 서버가 멈추기 전 청크를 다 받을 때까지는 실제 시간으로 기다리고, 그동안의 화면 프레임은 가짜 시계로 진행한다.
    await page.waitForTimeout(1000)
    await page.clock.runFor(1000)
    await expect(latestAssistant(page)).toHaveAttribute('aria-busy', 'true')

    await page.clock.fastForward('00:31')
    await page.clock.runFor(500) // 안내 영역을 다시 채우는 100ms 지연 등

    await expect(latestAssistant(page).getByText('시간 초과:')).toBeVisible()
    await expect(page.locator('[aria-live="assertive"]')).toHaveText(
      '응답이 30초 동안 없어 중단되었습니다. 질문을 다시 보낼 수 있습니다.',
    )
    await expectNoA11yViolations(page, testInfo)
  })

  test('넓은 표 (7열)', async ({ page }, testInfo) => {
    await mockChatResponse(page, WIDE_TABLE_RESPONSE)
    await page.goto('/')
    await sendMessage(page, '표를 보여 줘')
    await waitForLatestFinished(page)
    await expect(page.locator('table th')).toHaveCount(7)

    if (testInfo.project.name === 'mobile-375') {
      // 좁은 화면에서는 표가 넘쳐 키보드로 스크롤할 수 있는 영역이 된다.
      const region = page.getByRole('region', { name: '표, 가로 스크롤' })
      await expect(region).toHaveAttribute('tabindex', '0')
      await region.focus()
      await page.keyboard.press('ArrowRight')
      await expect.poll(() => region.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0)
    }

    await expectNoA11yViolations(page, testInfo)
  })

  test('긴 응답', async ({ page }, testInfo) => {
    await mockChatResponse(page, LONG_RESPONSE)
    await page.goto('/')
    await sendMessage(page, '길게 설명해 줘')
    await waitForLatestFinished(page)

    await expect(page.getByRole('status')).toHaveText(
      'AI 응답이 완료되었습니다. 내용이 길어 최신 응답으로 이동 버튼으로 처음부터 읽을 수 있습니다.',
    )
    await expect(page.getByRole('button', { name: '최신 응답으로 이동' })).toBeVisible()

    await expectNoA11yViolations(page, testInfo)
  })
})
