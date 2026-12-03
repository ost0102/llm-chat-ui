import { expect, test, type Page } from '@playwright/test'
import { MOCK_RESPONSES } from '../server/src/demo/mockResponses'
import { expectNoA11yViolations, latestAssistant, mockChatResponse, sendMessage, waitForLatestFinished } from './helpers'

// 화면 크기를 테스트 안에서 직접 정한다. playwright.config.ts의 'layout' 프로젝트에서 한 번만 실행된다.

const SHORT_ANSWER = '짧은 응답입니다.'
const LONG_ANSWER = MOCK_RESPONSES[4]!
// 400% 확대에서 확보해야 하는 대화 영역 높이. "최신 응답으로 이동" 버튼이 있든 없든 같은 기준이다.
// (수정 전 48px, 압축 후 버튼 없음 134px. 버튼이 별도 줄일 때는 90px였어서 입력창 줄로 옮겼다)
const MIN_LOG_HEIGHT_AT_400 = 120

const chatLog = (page: Page) => page.getByRole('region', { name: '대화 내용' })
const jumpButton = (page: Page) => page.getByRole('button', { name: '최신 응답으로 이동' })
const logHeight = (page: Page) => chatLog(page).evaluate((el) => el.getBoundingClientRect().height)

/** 페이지(문서) 자체에는 가로·세로 스크롤이 없어야 한다. 스크롤은 대화 목록 안에서만 일어난다. */
async function expectNoPageScroll(page: Page, label = '') {
  const overflow = await page.evaluate(() => ({
    x: document.documentElement.scrollWidth - innerWidth,
    y: document.documentElement.scrollHeight - innerHeight,
  }))
  expect(overflow, `${label} 페이지 넘침(px)`).toEqual({ x: 0, y: 0 })
}

test.describe('400% 확대 (1280×1024 → 320×256, WCAG 1.4.10)', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 256 })
  })

  // 400%에서 이동 버튼이 없는 상태는 대화 전(예시 질문이 펼쳐진 첫 화면)뿐이다.
  // 대화가 시작되면 목록 맨 아래의 예시 질문(접힌 상태)이 있어, 한 줄짜리 답이라도 시작 부분이 위로 밀려
  // 이동 버튼이 나온다(아래 테스트). 예시 질문을 400%에서만 숨기면 저시력 사용자만 기능을 잃으므로(WCAG 1.4.10)
  // 숨기지 않고, 두 상태 모두 같은 높이 기준을 지키는지 검사한다.
  test('대화 전 (이동 버튼 없음): 대화 영역 기준 이상, 페이지 스크롤 없음', async ({ page }, testInfo) => {
    await page.goto('/')

    await expect(jumpButton(page)).toHaveCount(0)
    await expect(page.getByRole('list', { name: '예시 질문' })).toBeVisible()
    expect(await logHeight(page)).toBeGreaterThanOrEqual(MIN_LOG_HEIGHT_AT_400)
    await expectNoPageScroll(page)

    // 화면에서 숨긴 안내도 스크린리더 설명으로는 그대로 연결돼 있다.
    await expect(page.getByLabel('데모 시나리오')).toHaveAccessibleDescription('다음 질문부터 적용됩니다.')
    await expect(page.getByRole('textbox', { name: '메시지 입력' })).toHaveAccessibleDescription(
      '실제 AI 대신 미리 준비된 답변을 보여 줍니다. Enter로 보내기, Shift+Enter로 줄바꿈',
    )
    await expectNoA11yViolations(page, testInfo)
  })

  test('짧은 답 하나여도 아래의 예시 질문 때문에 시작이 밀리면, 이동 버튼은 입력창 줄에 나오고 대화 영역은 기준 이상', async ({
    page,
  }) => {
    await mockChatResponse(page, SHORT_ANSWER)
    await page.goto('/')
    await sendMessage(page, '질문')
    await waitForLatestFinished(page)

    await expect(page.locator('form').getByRole('button', { name: '최신 응답으로 이동' })).toBeVisible()
    expect(await logHeight(page)).toBeGreaterThanOrEqual(MIN_LOG_HEIGHT_AT_400)
    await expectNoPageScroll(page)
    // 예시 질문은 400%에서도 사라지지 않고 접힌 채로 남아 있다
    await expect(page.locator('summary', { hasText: '예시 질문' })).toBeVisible()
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
    await expectNoPageScroll(page)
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
    await expect(page.getByText('실제 AI 대신 미리 준비된 답변을 보여 줍니다.'), `${width}×${height}`).toBeVisible()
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

// sr-only 요소(메시지 제목, 복사 버튼의 숨김 텍스트)는 메시지마다 늘어나므로, 대화가 길어질수록 문제가 커졌었다.
test('응답 5개 이상 쌓여도 어떤 화면 크기에서든 페이지 자체는 스크롤되지 않는다', async ({ page }) => {
  // 코드 블록(복사 버튼 2개)이 있는 응답과 긴 응답을 번갈아 돌려준다.
  let requests = 0
  await page.route('**/api/chat*', (route) => {
    const text = MOCK_RESPONSES[requests++ % 2 === 0 ? 0 : 4]!
    const body =
      (text.match(/[\s\S]{1,40}/g) ?? []).map((c) => `event: delta\ndata: ${JSON.stringify({ text: c })}\n\n`).join('') +
      `event: done\ndata: ${JSON.stringify({ finishReason: 'stop' })}\n\n`
    return route.fulfill({ status: 200, headers: { 'Content-Type': 'text/event-stream; charset=utf-8' }, body })
  })

  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/')
  for (let i = 1; i <= 6; i++) {
    await sendMessage(page, `질문 ${i}`)
    await waitForLatestFinished(page)
  }
  await expect(page.locator('main article[id^="message-"]')).toHaveCount(6)
  expect(await page.locator('main .sr-only').count(), '검사 대상 sr-only 요소').toBeGreaterThan(20)

  // 같은 대화 상태에서 화면 크기만 바꿔 가며 확인한다.
  for (const [width, height] of [
    [1280, 800],
    [375, 740],
    [640, 512],
    [320, 256],
  ] as const) {
    await page.setViewportSize({ width, height })
    await expectNoPageScroll(page, `${width}×${height}`)
    // 대화 목록은 자기 안에서 스크롤된다.
    expect(await chatLog(page).evaluate((el) => el.scrollHeight > el.clientHeight), `${width}×${height} 목록 스크롤`).toBe(true)
  }
})

// 답변 본문은 한글을 띄어쓰기에서만 줄바꿈하되(break-keep), 띄어쓰기 없는 긴 문자열은 강제로 줄을 바꿔
// 좁은 화면에서도 넘치지 않아야 한다. 긴 URL·긴 인라인 코드·긴 영어 이름을 문단·목록·표 칸에 넣는다.
const LONG_STRINGS_ANSWER = [
  '자세한 내용은 https://developer.mozilla.org/ko/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-live?utm_source=very-long-tracking-parameter-value 문서를 참고하세요.',
  '설정 이름은 `experimentalStreamingResponseRenderingConfigurationOptionWithFallback`이고, 컴포넌트 이름은 SuperLongAccessibleStreamingMarkdownRendererComponentName입니다.',
  '',
  '- 목록 안의 긴 주소: https://example.com/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
  '- 목록 안의 긴 코드: `useStreamingAccessibleMarkdownRendererWithKeyboardScrollableRegions`',
  '',
  '| 항목 | 값 |',
  '| --- | --- |',
  '| 주소 | https://example.com/bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb |',
  '| 코드 | `anotherExtremelyLongIdentifierNameWithoutAnySpacesInIt` |',
  '',
  '```ts',
  'const 코드블록은_줄바꿈하지_않고_가로로_스크롤한다 = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"',
  '```',
].join('\n')

test('긴 URL·긴 인라인 코드가 있어도 375px·400%에서 가로로 넘치지 않는다 (본문 break-keep + 강제 줄바꿈)', async ({ page }) => {
  await mockChatResponse(page, LONG_STRINGS_ANSWER)

  for (const [width, height] of [
    [375, 740],
    [320, 256],
  ] as const) {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await sendMessage(page, '긴 문자열')
    await waitForLatestFinished(page)

    await expectNoPageScroll(page, `${width}×${height}`)
    const answer = page.locator('main article[id^="message-"]').last()
    const report = await answer.evaluate((article) => {
      const textBlocks = [...article.querySelectorAll('p, li, th, td')]
      return {
        // 자기 폭을 넘는 본문 요소 (1px 반올림 오차 허용)
        overflowing: textBlocks
          .filter((el) => el.scrollWidth > el.clientWidth + 1)
          .map((el) => `${el.tagName.toLowerCase()}: ${el.textContent?.slice(0, 30)}`),
        notKeepAll: textBlocks.filter((el) => getComputedStyle(el).wordBreak !== 'keep-all').map((el) => el.tagName),
        articleOverflow: article.scrollWidth - article.clientWidth,
        codeWordBreak: getComputedStyle(article.querySelector('pre')!).wordBreak,
      }
    })
    expect(report.overflowing, `${width}×${height} 넘친 본문 요소`).toEqual([])
    expect(report.notKeepAll, `${width}×${height} keep-all이 아닌 본문 요소`).toEqual([])
    expect(report.articleOverflow, `${width}×${height} 답변 카드 넘침`).toBe(0)
    expect(report.codeWordBreak, '코드 블록은 적용 대상이 아니다').not.toBe('keep-all')
  }
})
