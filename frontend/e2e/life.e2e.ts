import { expect, test } from '@playwright/test'
import { registerAndLogin } from './helpers.js'

test('装饰不遮挡操作，工作台从骨架切换到真实时长与柱形', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.floating-book')).toBeVisible()
  await page.locator('.primary-cta').hover()
  await expect.poll(() => page.locator('.primary-cta').evaluate(el => getComputedStyle(el, '::after').animationName)).toBe('glint')
  await page.locator('.primary-cta').click()
  await expect(page.locator('.auth-geometry')).toBeVisible()
  await registerAndLogin(page, 'life' + Date.now(), 'Testing12345')
  await expect(page.locator('.empty-notebook').first()).toBeVisible()
  const date = await page.evaluate(() => new Date().toLocaleDateString('sv-SE'))
  const response = await page.request.post('/api/v1/checkins', {
    data: { date, duration: 85, mood: '专注在线', content: '复习' },
  })
  expect(response.ok()).toBeTruthy()
  let release!: () => void
  const pending = new Promise<void>(resolve => { release = resolve })
  await page.route('**/api/v1/checkins', async route => { await pending; await route.continue() })
  await page.reload()
  await expect(page.locator('.study-loader .el-skeleton__item').first()).toHaveCSS('animation-name', 'glint')
  release()
  await expect(page.locator('.stat-card').nth(2)).toContainText('1h 25m')
  await expect(page.locator('.bar-track span')).toHaveCount(1)
  await expect(page.locator('.bar-track span')).toHaveCSS('animation-name', 'grow-column')
  await expect(page.locator('.focus-ring')).toHaveCSS('animation-name', 'draw-ring')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('.bar-track span')).toHaveCSS('animation-name', 'none')
  await expect(page.locator('.streak-flame')).toHaveCSS('animation-name', 'none')
})
