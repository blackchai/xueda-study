import { test, expect } from '@playwright/test'
import { registerAndLogin } from './helpers.js'

test('同一浏览器换号后，旧标签页的昵称和推荐同步切换', async ({ page, context }) => {
  const second = await context.newPage()
  const firstName = 'first' + Date.now(), secondName = 'second' + Date.now()
  const enable = async (name: string) => {
    const res = await context.request.put('/api/v1/profiles/me', {
      data: { name, publicProfile: true, allowInvites: true },
    })
    expect(res.ok()).toBeTruthy()
  }
  await registerAndLogin(page, firstName, 'Password1234')
  await enable(firstName)
  await page.goto('/buddies')
  await expect(page.locator('.sidebar-profile')).toContainText(firstName)
  await registerAndLogin(second, secondName, 'Password1234')
  await enable(secondName)
  await page.bringToFront()
  await expect(page.locator('.sidebar-profile')).toContainText(secondName)
  await expect(page.locator('.buddy-card').filter({hasText: firstName})).toHaveCount(1)
  await expect(page.locator('.buddy-card').filter({hasText: secondName})).toHaveCount(0)
  await page.getByPlaceholder('搜索公开昵称、方向或标签').fill(firstName)
  await page.getByRole('button', { name: '应用筛选' }).click()
  await expect(page.locator('.buddy-card')).toContainText(firstName)
})
