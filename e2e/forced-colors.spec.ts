import { expect, test, type Page } from '@playwright/test'
import { MOCK_RESPONSES } from '../server/src/demo/mockResponses'
import { latestAssistant, mockChatResponse, sendMessage, waitForLatestFinished } from './helpers'

// Windows 고대비 모드처럼 작성자 색을 시스템 색으로 덮어쓰는 상태를 흉내 낸다.
// 시스템 색의 실제 RGB 값은 테마마다 다르므로, 같은 페이지에서 키워드를 계산한 값과 비교한다.
async function systemColor(page: Page, keyword: string) {
  return page.evaluate((value) => {
    const probe = document.createElement('div')
    probe.style.color = value
    document.body.append(probe)
    const rgb = getComputedStyle(probe).color
    probe.remove()
    return rgb
  }, keyword)
}

test.describe('고대비 모드(forced-colors)', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ forcedColors: 'active' })
  })

  test('모든 버튼에 경계(테두리)가 보이고, 눌린 토글은 강조색 테두리다', async ({ page }) => {
    await mockChatResponse(page, MOCK_RESPONSES[0]!) // 코드 블록이 있어 코드 복사 버튼까지 나온다
    await page.goto('/')
    expect(await page.evaluate(() => matchMedia('(forced-colors: active)').matches)).toBe(true)

    await sendMessage(page, '질문')
    await waitForLatestFinished(page)
    await latestAssistant(page).getByRole('button', { name: '좋아요' }).click()

    const buttons = await page.locator('button').evaluateAll((elements) =>
      elements.map((el) => {
        const s = getComputedStyle(el)
        return {
          name: el.textContent?.trim(),
          border: `${s.borderTopStyle} ${s.borderTopWidth}`,
          borderColor: s.borderTopColor,
          pressed: el.getAttribute('aria-pressed') === 'true',
        }
      }),
    )
    expect(buttons.length).toBeGreaterThanOrEqual(6) // 코드 복사, 응답 복사, 다시 생성, 좋아요, 싫어요, 보내기

    for (const button of buttons) {
      expect(button.border, `${button.name} 버튼 테두리`).toBe('solid 1px')
    }
    const highlight = await systemColor(page, 'Highlight')
    const pressed = buttons.filter((b) => b.pressed)
    expect(pressed).toHaveLength(1)
    expect(pressed[0]!.borderColor, '눌린 좋아요 테두리').toBe(highlight)
  })

  test('비활성(aria-disabled) 버튼은 GrayText로 활성 버튼과 구분된다', async ({ page }) => {
    await page.goto('/')
    const grayText = await systemColor(page, 'GrayText')
    const send = page.getByRole('button', { name: '보내기' })

    // 빈 입력: 비활성
    await expect(send).toHaveAttribute('aria-disabled', 'true')
    expect(await send.evaluate((el) => getComputedStyle(el).color)).toBe(grayText)

    // 입력하면 활성: GrayText가 아니어야 한다
    await page.getByRole('textbox', { name: '메시지 입력' }).fill('질문')
    await expect(send).not.toHaveAttribute('aria-disabled')
    expect(await send.evaluate((el) => getComputedStyle(el).color)).not.toBe(grayText)
  })

  test('스트리밍 커서가 배경과 다른 색으로 보인다', async ({ page }) => {
    await page.goto('/')
    await page.getByLabel('데모 시나리오').selectOption('slow')
    await sendMessage(page, '천천히')

    const cursor = page.locator('[data-streaming-cursor]')
    await expect(cursor).toBeVisible()
    const background = await cursor.evaluate((el) => getComputedStyle(el).backgroundColor)
    expect(background).toBe(await systemColor(page, 'CanvasText'))
    expect(background).not.toBe(await systemColor(page, 'Canvas'))

    await page.getByRole('button', { name: '응답 중단' }).click()
  })
})
