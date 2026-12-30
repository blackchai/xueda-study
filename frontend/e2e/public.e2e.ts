import { test, expect } from '@playwright/test'
import { registerAndLogin } from './helpers.js'

test('首页和空白账号只显示实际数据', async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/')
    await expect(page.locator('.start-panel a')).toHaveCount(4)
    await expect(page.locator('body')).not.toContainText(/原型|林小满|陈知行|数据仅存本机/)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  }
  await registerAndLogin(page, 'public' + Date.now(), 'Testing12345')
  await expect(page.locator('.today-panel')).toContainText('暂无待安排的任务')
  await expect(page.locator('.focus-card')).not.toContainText('今日任务已完成')
  await page.goto('/buddies')
  await expect(page.getByText('暂时没有可推荐的搭子')).toBeVisible()
  await expect(page.locator('.buddy-card')).toHaveCount(0)
  await page.goto('/groups')
  await expect(page.getByText('还没有找到学习小组')).toBeVisible()
})
