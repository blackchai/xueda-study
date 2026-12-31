import { expect, test } from '@playwright/test'
import { registerAndLogin } from './helpers.js'

test('检查交互动效、侧栏定位和减少动态效果设置', async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener('animationstart', event => {
      document.documentElement.dataset[event.animationName.replaceAll('-', '')] = 'started'
    })
  })
  await registerAndLogin(page, 'motion' + Date.now(), 'Testing12345')
  await expect(page.locator('.dashboard-view')).toHaveCSS('animation-name', 'page-enter')
  const card = page.locator('.stat-card').first()
  await card.hover()
  await expect(card).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, -3)')
  const avatar = page.locator('.sidebar-profile .avatar')
  await avatar.hover()
  await expect(avatar).toHaveCSS('scale', '1.06')
  const nav = page.locator('.app-sidebar__nav')
  await nav.getByText('目标管理').click()
  for (const width of [1440, 1024]) {
    await page.setViewportSize({ width, height: 900 })
    await expect.poll(() => nav.evaluate(node => {
      const selected = node.querySelector<HTMLElement>('.is-active')
      const marker = new DOMMatrix(getComputedStyle(node, '::before').transform)
      return selected?.offsetTop === marker.m42 && selected.offsetTop > 0
    })).toBe(true)
  }
  const create = page.getByRole('button', { name: '创建目标', exact: true }).first()
  await create.hover()
  await page.mouse.down()
  await expect(create).toHaveCSS('scale', '0.96')
  await page.mouse.up()
  await expect(page.locator('html')).toHaveAttribute('data-dialogopen', 'started')
  const input = page.locator('.el-dialog input').first()
  await input.focus()
  await expect(page.locator('.el-dialog .el-input__wrapper').first()).toHaveCSS('box-shadow', /4px/)
  await page.keyboard.press('Escape')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect(page.locator('.goals-view')).toHaveCSS('animation-name', 'none')
  await Promise.all([page.waitForEvent('load'), page.locator('.page-refresh').click()])
  await expect(page).toHaveURL(/\/goals$/)
})
