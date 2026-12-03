import { expect, test } from '@playwright/test'
import { DEMO_EXAMPLES } from '../shared/demo'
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
    await expect(page.getByText('아래 예시 질문을 누르거나 직접 질문을 입력해 대화를 시작하세요.')).toBeVisible()
    // 데모라는 사실이 머리글 바로 아래에 보이고, 예시 질문이 펼쳐져 있다
    await expect(page.getByText('실제 AI 대신 미리 준비된 답변을 보여 줍니다.')).toBeVisible()
    await expect(page.getByRole('list', { name: '예시 질문' }).getByRole('button')).toHaveCount(5)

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

  // 추론형 모델처럼 첫 글자 전에 오래 생각하는 경우. 서버는 실제 시간으로 5초마다 "생각 중" 신호를 보내고,
  // 페이지 시계만 앞으로 돌려 30초를 훌쩍 넘겨도 타임아웃되지 않는지 확인한다.
  // (서버의 40초 생각 구간이 끝나기 전, 실제 시간 약 12초 안에 확인하고 중단한다)
  test('생각이 긴 응답 (thinking)', async ({ page }, testInfo) => {
    await page.clock.install()
    await page.goto('/')
    await page.getByLabel('데모 시나리오').selectOption('thinking')
    await sendMessage(page, '오래 생각해 봐')
    await expect(page.getByRole('status')).toHaveText('응답을 생성하고 있습니다.')

    // 생각 중 신호(실제 5초 간격)가 오는 동안 페이지 시간을 20초씩 두 번 앞으로 돌린다 → 페이지 시간 50초 이상
    for (let i = 0; i < 2; i++) {
      await page.waitForTimeout(6_000)
      await page.clock.fastForward('00:20')
    }
    const elapsed = await page.evaluate(() => performance.now())
    expect(elapsed, '페이지 시간이 30초를 넘었다').toBeGreaterThan(45_000)

    // 타임아웃 없이 여전히 생각하는 중이다
    await expect(latestAssistant(page)).toHaveAttribute('aria-busy', 'true')
    // 경과 시간은 사용자가 보는 글자로 찾는다. 페이지 시간이 50초 넘게 흘렀으니 숫자도 그만큼 올라가 있어야 한다.
    const elapsedText = latestAssistant(page).getByText(/^생각하는 중 · \d+초$/)
    await expect(elapsedText).toBeVisible()
    expect(Number((await elapsedText.textContent())!.match(/(\d+)초/)![1])).toBeGreaterThanOrEqual(45)
    await expect(latestAssistant(page).getByText('시간 초과:')).toHaveCount(0)
    // 생각 중 신호는 스크린리더에 다시 안내하지 않는다 (전송 직후 안내 한 번뿐)
    await expect(page.getByRole('status')).toHaveText('응답을 생성하고 있습니다.')
    await expect(page.locator('[aria-live="assertive"]')).toHaveText('')

    await expectNoA11yViolations(page, testInfo)
    await page.getByRole('button', { name: '응답 중단' }).click()
  })

  test('길이 제한으로 끊긴 응답 (length)', async ({ page }, testInfo) => {
    await page.goto('/')
    await page.getByLabel('데모 시나리오').selectOption('length')
    await sendMessage(page, '길게 써 줘')
    await waitForLatestFinished(page)

    await expect(latestAssistant(page).getByText('길이 제한:')).toBeVisible()
    await expect(latestAssistant(page)).toContainText('답변이 길이 제한으로 중간에 끊겼습니다.')
    await expect(page.getByRole('status')).toContainText('안내: 답변이 길이 제한으로 중간에 끊겼습니다.')
    // 끊긴 답이어도 완료된 답이라 피드백과 다시 생성은 그대로 쓸 수 있다
    await expect(latestAssistant(page).getByRole('group', { name: '응답 평가' })).toBeVisible()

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

test.describe('데모 모드: 질문에 맞는 답', () => {
  test('예시 질문 버튼 → 연결된 답, 목록이 접히고 포커스는 접기 버튼으로', async ({ page }, testInfo) => {
    await page.goto('/')
    const focusExample = DEMO_EXAMPLES[0]!
    // 키보드로 누른다
    await page.getByRole('button', { name: focusExample.label }).focus()
    await page.keyboard.press('Enter')
    await waitForLatestFinished(page)

    // 보낸 질문은 버튼 이름이 아니라 전체 질문이고, 답은 그 질문에 맞는 준비된 답이다
    await expect(page.locator('main article').first()).toContainText(focusExample.question)
    await expect(latestAssistant(page)).toContainText(':focus-visible')

    // 대화가 시작되어 목록이 접혔고, 포커스는 사라지지 않고 접기 버튼에 있다
    const summary = page.locator('summary', { hasText: '예시 질문' })
    await expect(summary).toBeFocused()
    await expect(page.getByRole('list', { name: '예시 질문' })).toBeHidden()
    await expectNoA11yViolations(page, testInfo)

    // 다시 펼쳐서 다른 예시를 고를 수 있다
    await page.keyboard.press('Enter')
    await page.getByRole('button', { name: DEMO_EXAMPLES[2]!.label }).click()
    await waitForLatestFinished(page)
    await expect(latestAssistant(page)).toContainText('polite')
  })

  test('관련 없는 질문 → 데모 안내 답변(예시 질문 목록 포함)', async ({ page }, testInfo) => {
    await page.goto('/')
    await sendMessage(page, '오늘 날씨 어때?')
    await waitForLatestFinished(page)

    await expect(latestAssistant(page)).toContainText('데모 모드에서는 예시 질문에 대한 답만 준비되어 있습니다.')
    // 안내 답변 안의 마크다운 번호 목록
    const items = latestAssistant(page).locator('ol > li')
    await expect(items).toHaveCount(DEMO_EXAMPLES.length)
    await expect(items.first()).toHaveText(DEMO_EXAMPLES[0]!.question)
    await expectNoA11yViolations(page, testInfo)
  })
})
