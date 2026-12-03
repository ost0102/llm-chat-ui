import { expect, test, type Page } from '@playwright/test'
import { expectNoA11yViolations, latestAssistant, mockChatResponse, sendMessage, waitForLatestFinished } from './helpers'

const TS_CODE = [
  'type User = { name: string }',
  '// 인사말을 만든다',
  'export function greet(user: User): string {',
  "  return '안녕하세요, ' + user.name + '님' // <b>는 글자 그대로",
  '}',
].join('\n')
const PY_CODE = 'print("지원하지 않는 언어")'
const ANSWER = ['예시 코드입니다.', '', '```ts', TS_CODE, '```', '', '```python', PY_CODE, '```', '', '끝.'].join('\n')

// 강조 모듈(동적 import)과 그 의존성. 개발 서버에서는 원본 경로, 빌드에서는 highlighter-*.js 조각으로 요청된다.
const HIGHLIGHTER_REQUEST = /highlighter|lowlight|highlight\.js/

const codeOf = (page: Page, language: string) =>
  latestAssistant(page).locator('pre').filter({ has: page.locator('code') }).nth(language === 'ts' ? 0 : 1)

async function askForCode(page: Page) {
  await sendMessage(page, '코드 예시')
  await waitForLatestFinished(page)
}

test.describe('문법 강조', () => {
  test.beforeEach(async ({ page }) => {
    await mockChatResponse(page, ANSWER)
  })

  test('첫 화면에서는 강조 모듈을 받지 않고, 코드 블록이 나온 뒤에 받아 강조한다', async ({ page }) => {
    const requests: string[] = []
    page.on('request', (request) => requests.push(request.url()))
    await page.goto('/')
    await expect(page.getByRole('textbox', { name: '메시지 입력' })).toBeVisible()
    await page.waitForLoadState('networkidle')
    expect(requests.filter((url) => HIGHLIGHTER_REQUEST.test(url))).toEqual([])

    await askForCode(page)
    const ts = codeOf(page, 'ts')
    await expect(ts.locator('.hljs-keyword').first()).toBeVisible()
    expect(requests.some((url) => HIGHLIGHTER_REQUEST.test(url))).toBe(true)
    // 강조해도 글자는 원문과 같다 (HTML처럼 보이는 글자도 요소가 되지 않음)
    expect(await ts.textContent()).toBe(TS_CODE)
    await expect(ts.locator('b')).toHaveCount(0)
    // 지원하지 않는 언어는 단색
    await expect(codeOf(page, 'python').locator('span')).toHaveCount(0)
  })

  test('강조 모듈을 불러오지 못해도 코드는 단색으로 정상 표시되고 오류가 없다', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(String(error)))
    await page.route(HIGHLIGHTER_REQUEST, (route) => route.abort())
    await page.goto('/')
    await askForCode(page)

    const ts = codeOf(page, 'ts')
    await expect(ts).toBeVisible()
    expect(await ts.textContent()).toBe(TS_CODE)
    await expect(ts.locator('span')).toHaveCount(0)
    expect(errors).toEqual([])
  })

  test('강조 span이 있어도 접근성 트리의 코드 내용은 단색일 때와 같다 (스크린리더가 쪼개 읽지 않음)', async ({
    page,
    context,
  }) => {
    await page.goto('/')
    await askForCode(page)
    await expect(codeOf(page, 'ts').locator('.hljs-keyword').first()).toBeVisible()
    const highlighted = await codeOf(page, 'ts').ariaSnapshot()

    const plainPage = await context.newPage()
    await mockChatResponse(plainPage, ANSWER)
    await plainPage.route(HIGHLIGHTER_REQUEST, (route) => route.abort())
    await plainPage.goto('/')
    await askForCode(plainPage)
    await expect(codeOf(plainPage, 'ts').locator('span')).toHaveCount(0)
    const plain = await codeOf(plainPage, 'ts').ariaSnapshot()

    expect(highlighted).toBe(plain)
  })

  test('코드 복사 버튼은 강조와 상관없이 원문 코드만 복사한다', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'])
    // 앱이 클립보드에 넘긴 문자열을 그대로 기록한다.
    await page.addInitScript(() => {
      const written: string[] = []
      Object.assign(window, { __clipboardWrites: written })
      const writeText = navigator.clipboard.writeText.bind(navigator.clipboard)
      navigator.clipboard.writeText = (text: string) => {
        written.push(text)
        return writeText(text)
      }
    })
    await page.goto('/')
    await askForCode(page)
    await expect(codeOf(page, 'ts').locator('.hljs-keyword').first()).toBeVisible()

    await latestAssistant(page).getByRole('button', { name: 'ts 코드 복사' }).click()
    await expect(latestAssistant(page).getByRole('button', { name: 'ts 코드 복사됨' })).toBeVisible()
    expect(await page.evaluate(() => (window as unknown as { __clipboardWrites: string[] }).__clipboardWrites)).toEqual([
      TS_CODE,
    ])
    // 실제 클립보드에서도 같은 글자다. Windows 클립보드는 줄바꿈을 \r\n으로 바꿔 돌려주므로 줄바꿈만 맞춰 비교한다.
    const pasted = await page.evaluate(() => navigator.clipboard.readText())
    expect(pasted.replace(/\r\n/g, '\n')).toBe(TS_CODE)
  })

  for (const theme of ['light', 'dark'] as const) {
    test(`${theme} 테마: 강조된 코드 블록에 axe 위반(대비 포함)이 없다`, async ({ page }, testInfo) => {
      await page.emulateMedia({ colorScheme: theme })
      await page.goto('/')
      await askForCode(page)
      await expect(codeOf(page, 'ts').locator('.hljs-keyword').first()).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe(theme)
      await expectNoA11yViolations(page, testInfo)
    })
  }

  test('강제 색상 모드에서는 모든 토큰이 시스템 글자색(CanvasText)이라 그대로 읽힌다', async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' })
    await page.goto('/')
    await askForCode(page)
    const ts = codeOf(page, 'ts')
    await expect(ts.locator('.hljs-keyword').first()).toBeVisible()

    const canvasText = await page.evaluate(() => {
      const probe = document.createElement('div')
      probe.style.color = 'CanvasText'
      document.body.append(probe)
      const rgb = getComputedStyle(probe).color
      probe.remove()
      return rgb
    })
    const colors = await ts.locator('span').evaluateAll((spans) => spans.map((el) => getComputedStyle(el).color))
    expect(colors.length).toBeGreaterThan(0)
    expect(new Set(colors)).toEqual(new Set([canvasText]))
  })
})
