import { test, expect } from '@playwright/test'
import { registerAndLogin } from './helpers.js'

test('账号安全、重试与会话恢复', async ({ page }) => {
  const name = 'session_' + Date.now()
  const password = 'Testing12345'
  await registerAndLogin(page, name, password)
  const cookie = async () => (await page.context().cookies()).find(c => c.name === 'studymate_session')
  expect((await cookie())?.expires).toBe(-1)
  await page.goto('/profile')
  await expect(page.getByText('绑定邮箱 · ' + name + '@example.com')).toBeVisible()
  await page.getByRole('button', { name: '修改密码' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('当前密码', { exact: true }).fill(password)
  await dialog.getByLabel('新密码', { exact: true }).fill(password + 'x')
  await dialog.getByLabel('确认新密码', { exact: true }).fill(password + 'x')
  await dialog.getByRole('button', { name: '确认修改' }).click()
  await expect(page).toHaveURL(/\/auth$/)
  await page.goto('/goals?from=account#tasks')
  await page.getByPlaceholder('输入用户名或邮箱').fill(name)
  await page.getByPlaceholder('至少 8 位，包含字母和数字').fill(password + 'x')
  await page.getByText('记住我', { exact: false }).click()
  let count = 0
  await page.route('**/api/v1/auth/login', async route => {
    count++
    if (count === 1) await route.abort()
    else await route.continue()
  })
  await page.getByPlaceholder('至少 8 位，包含字母和数字').press('Enter')
  await page.getByRole('button', { name: '重试', exact: true }).click()
  await expect(page).toHaveURL(/\/goals\?from=account#tasks$/)
  expect(count).toBe(2)
  expect((await cookie())!.expires).toBeGreaterThan(Date.now() / 1000)
  await page.context().clearCookies()
  await page.getByRole('button', { name: '学习小组', exact: true }).click()
  await expect(page).toHaveURL(/auth\?redirect=.*groups.*expired=1/)
  for (const [path, title] of [['terms', '用户协议'], ['privacy', '隐私说明']] as const) {
    await page.goto('/' + path)
    await expect(page.getByRole('heading', { name: title })).toBeVisible()
  }
})
