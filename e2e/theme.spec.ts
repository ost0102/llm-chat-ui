import { expect, test, type Page } from '@playwright/test'
import { expectNoA11yViolations } from './helpers'

const themeGroup = (page: Page) => page.getByRole('group', { name: '화면 테마' })
const appliedTheme = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme)
const htmlStyle = (page: Page) =>
  page.evaluate(() => {
    const s = getComputedStyle(document.documentElement)
    return { background: s.backgroundColor, colorScheme: s.colorScheme }
  })

test.describe('테마 전환', () => {
  test('라디오 그룹을 키보드로 바꾸면 바로 적용되고, 새로고침해도 유지된다', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await page.goto('/')
    await expect(themeGroup(page).getByRole('radio', { name: '시스템' })).toBeChecked()
    expect(await appliedTheme(page)).toBe('light')

    // Tab으로 그룹에 들어가 화살표로 고른다 (기본 라디오 그룹 동작)
    await themeGroup(page).getByRole('radio', { name: '시스템' }).focus()
    await page.keyboard.press('ArrowRight') // 밝게
    await page.keyboard.press('ArrowRight') // 어둡게
    await expect(themeGroup(page).getByRole('radio', { name: '어둡게' })).toBeChecked()
    expect(await appliedTheme(page)).toBe('dark')
    expect((await htmlStyle(page)).colorScheme).toBe('dark') // 스크롤바·선택 상자도 다크

    await page.reload()
    await expect(themeGroup(page).getByRole('radio', { name: '어둡게' })).toBeChecked()
    expect(await appliedTheme(page)).toBe('dark')
  })

  test('"시스템"이면 OS 설정을 따른다', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/')
    expect(await appliedTheme(page)).toBe('dark')

    await page.emulateMedia({ colorScheme: 'light' })
    await expect.poll(() => appliedTheme(page)).toBe('light')
  })

  test('다크 모드 화면도 axe 위반이 없다 (테마 전환 컨트롤 포함)', async ({ page }, testInfo) => {
    await page.goto('/')
    await themeGroup(page).getByText('어둡게').click()
    await expectNoA11yViolations(page, testInfo)
  })
})

test.describe('첫 화면 깜빡임 방지', () => {
  // 메인 스크립트(React)를 막은 채 열어서, 인라인 스크립트만으로 첫 화면에 테마가 적용되는지 본다.
  // 막는 경로 /src/main.tsx는 개발 서버(Vite)에만 있다. 배포 주소는 빌드 결과(/assets/index-*.js)라
  // 아무것도 막히지 않고 React까지 실행된 뒤 검사하게 되어, 실패해야 할 상황에서도 통과할 수 있다.
  // 그래서 배포 주소(E2E_BASE_URL)로 실행할 때는 통과 대신 건너뜀으로 표시한다.
  // 배포 환경에서는 scripts/check-deployment.mjs가 인라인 스크립트 위치를 확인한다.
  test.skip(
    Boolean(process.env.E2E_BASE_URL),
    '배포 주소에는 개발 서버의 /src/main.tsx가 없어 메인 스크립트를 막을 수 없음 (로컬에서만 검사)',
  )

  test('저장된 "어둡게"는 React가 실행되기 전부터 다크이고, React 후와 바탕색이 같다', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'light' })
    await page.addInitScript(() => localStorage.setItem('theme', 'dark'))
    await page.route('**/src/main.tsx', (route) => route.abort())
    await page.goto('/')
    const beforeReact = await htmlStyle(page)
    expect(await appliedTheme(page)).toBe('dark')
    expect(beforeReact.colorScheme).toBe('dark')

    await page.unroute('**/src/main.tsx')
    await page.reload()
    await expect(page.getByRole('textbox', { name: '메시지 입력' })).toBeVisible()
    expect(await htmlStyle(page)).toEqual(beforeReact)
  })

  test('저장된 "밝게"는 OS가 다크여도 처음부터 라이트다', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.addInitScript(() => localStorage.setItem('theme', 'light'))
    await page.route('**/src/main.tsx', (route) => route.abort())
    await page.goto('/')

    expect(await appliedTheme(page)).toBe('light')
    expect((await htmlStyle(page)).colorScheme).toBe('light')
  })
})

test('저장소를 쓸 수 없어도 앱이 멈추지 않고 테마 전환이 동작한다', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(String(error)))
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('storage blocked')
      },
    })
  })
  await page.goto('/')

  expect(await appliedTheme(page)).toBe('dark') // OS 설정을 따른다
  await themeGroup(page).getByText('밝게').click()
  expect(await appliedTheme(page)).toBe('light')
  await expect(page.getByRole('textbox', { name: '메시지 입력' })).toBeVisible()
  expect(errors).toEqual([])
})

test('400% 화면에서는 테마 전환이 대화 목록 맨 위에 있고, 페이지 넘침 없이 대화 영역 기준을 지킨다', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 256 })
  await page.goto('/')

  const group = themeGroup(page)
  await expect(group).toHaveCount(1) // 머리글과 목록 중 한 곳에만 있다
  await expect(page.getByRole('region', { name: '대화 내용' }).getByRole('group', { name: '화면 테마' })).toHaveCount(1)
  const overflow = await page.evaluate(() => ({
    x: document.documentElement.scrollWidth - innerWidth,
    y: document.documentElement.scrollHeight - innerHeight,
  }))
  expect(overflow).toEqual({ x: 0, y: 0 })
  const logHeight = await page
    .getByRole('region', { name: '대화 내용' })
    .evaluate((el) => el.getBoundingClientRect().height)
  expect(logHeight).toBeGreaterThanOrEqual(120)

  // 기능은 숨기지 않았다: 머리글 다음 Tab 순서로 닿고, 화살표 키로 바꿀 수 있다.
  // 400%에서는 대화 목록에 스크롤이 생겨 목록 자체가 먼저 포커스를 받는다(키보드 스크롤용). 그다음이 테마 전환이다.
  const log = page.getByRole('region', { name: '대화 내용' })
  await expect(log).toHaveAttribute('tabindex', '0')
  await page.getByLabel('데모 시나리오').focus()
  await page.keyboard.press('Tab')
  await expect(log).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(group.getByRole('radio', { name: '시스템' })).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await expect(group.getByRole('radio', { name: '어둡게' })).toBeChecked()
  expect(await appliedTheme(page)).toBe('dark')
})
