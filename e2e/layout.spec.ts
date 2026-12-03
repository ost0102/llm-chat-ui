import { expect, test, type Page } from '@playwright/test'
import { MOCK_RESPONSES } from '../server/src/demo/mockResponses'
import { expectNoA11yViolations, latestAssistant, mockChatResponse, sendMessage, waitForLatestFinished } from './helpers'

// 화면 크기를 테스트 안에서 직접 정하므로 한 프로젝트에서만 실행한다.
test.beforeEach(() => {
  test.skip(test.info().project.name !== 'desktop-1280', '화면 크기를 직접 지정하는 테스트')
})

const SHORT_ANSWER = '짧은 응답입니다.'
const LONG_ANSWER = MOCK_RESPONSES[4]!
// 400% 확대에서 확보해야 하는 대화 영역 높이. "최신 응답으로 이동" 버튼이 있든 없든 같은 기준이다.
// (수정 전 48px, 압축 후 버튼 없음 134px. 버튼이 별도 줄일 때는 90px였어서 입력창 줄로 옮겼다)
const MIN_LOG_HEIGHT_AT_400 = 120

const chatLog = (page: Page) => page.getByRole('region', { name: '대화 내용' })
const jumpButton = (page: Page) => page.getByRole('button', { name: '최신 응답으로 이동' })
const logHeight = (page: Page) => chatLog(page).evaluate((el) => el.getBoundingClientRect().height)

test.describe('400% 확대 (1280×1024 → 320×256, WCAG 1.4.10)', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 256 })
  })

  test('이동 버튼이 없을 때: 대화 영역 기준 이상, 가로 스크롤 없음', async ({ page }, testInfo) => {
    await mockChatResponse(page, SHORT_ANSWER)
    await page.goto('/')
    await sendMessage(page, '질문')
    await waitForLatestFinished(page)

    await expect(jumpButton(page)).toHaveCount(0)
    expect(await logHeight(page)).toBeGreaterThanOrEqual(MIN_LOG_HEIGHT_AT_400)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '가로 스크롤 없음').toBe(true)

    // 화면에서 숨긴 안내도 스크린리더 설명으로는 그대로 연결돼 있다.
    await expect(page.getByLabel('데모 시나리오')).toHaveAccessibleDescription('다음 질문부터 적용됩니다.')
    await expect(page.getByRole('textbox', { name: '메시지 입력' })).toHaveAccessibleDescription(
      'Enter로 보내기, Shift+Enter로 줄바꿈',
    )
    await expectNoA11yViolations(page, testInfo)
  })

  test('이동 버튼이 보일 때: 버튼은 입력창 줄에 하나만 있고, 대화 영역은 같은 기준 이상', async ({ page }, testInfo) => {
    await mockChatResponse(page, LONG_ANSWER)
    await page.goto('/')
    await sendMessage(page, '길게 설명해 줘')
    await waitForLatestFinished(page)

    // 별도 줄이 아니라 입력창 줄(form 안)에 있고, 같은 이름의 버튼은 하나뿐이다.
    await expect(jumpButton(page)).toHaveCount(1)
    await expect(page.locator('form').getByRole('button', { name: '최신 응답으로 이동' })).toBeVisible()
    expect(await logHeight(page)).toBeGreaterThanOrEqual(MIN_LOG_HEIGHT_AT_400)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), '가로 스크롤 없음').toBe(true)
    await expectNoA11yViolations(page, testInfo)

    // 눌러도 일반 높이와 똑같이 최신 응답으로 포커스가 옮겨진다.
    await jumpButton(page).click()
    await expect(latestAssistant(page)).toBeFocused()
    await expect(jumpButton(page)).toHaveCount(0)
  })
})

test('일반 높이에서는 압축 레이아웃이 적용되지 않는다', async ({ page }) => {
  for (const [width, height] of [
    [640, 512],
    [375, 740],
    [1280, 800],
  ] as const) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await expect(page.getByText('다음 질문부터 적용됩니다.'), `${width}×${height}`).toBeVisible()
    await expect(page.getByText('Enter로 보내기, Shift+Enter로 줄바꿈'), `${width}×${height}`).toBeVisible()
    await expect(page.getByText('데모 모드'), `${width}×${height}`).toBeVisible()
  }
})

test('일반 높이에서는 이동 버튼이 입력창 줄이 아니라 목록 아래 줄에 하나만 있다', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 740 })
  await mockChatResponse(page, LONG_ANSWER)
  await page.goto('/')
  await sendMessage(page, '길게 설명해 줘')
  await waitForLatestFinished(page)

  await expect(jumpButton(page)).toHaveCount(1)
  await expect(jumpButton(page)).toBeVisible()
  await expect(page.locator('form').getByRole('button', { name: '최신 응답으로 이동' })).toHaveCount(0)
})
