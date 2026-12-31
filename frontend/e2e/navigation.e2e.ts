import { expect, test } from '@playwright/test'
import { registerAndLogin } from './helpers.js'

test('切换入口显示点击反馈，内容面板过渡不影响导航和减少动效设置', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => {
    document.addEventListener('animationstart', event => {
      if (event.animationName === 'navigation-click') document.documentElement.dataset.pulse = 'yes'
    })
    const animate = Element.prototype.animate
    Element.prototype.animate = function (frames, options) {
      if (typeof options === 'object' && options.duration === 210) this.setAttribute('data-transition-tested', 'yes')
      return animate.call(this, frames, options)
    }
  })
  await page.goto('/')
  const shortcut = page.locator('.primary-cta')
  await shortcut.hover()
  await expect(shortcut).toHaveCSS('translate', '0px -2px')
  await shortcut.click()
  await expect(page.locator('html')).toHaveAttribute('data-pulse', 'yes')
  await page.getByRole('tab', { name: '登录' }).click()
  await expect(page.locator('.auth-card form')).toHaveAttribute('data-transition-tested', 'yes')
  await registerAndLogin(page, 'nav' + Date.now(), 'Testing12345')
  const nav = page.locator('.app-sidebar__nav')
  await nav.getByText('学习搭子').click()
  await page.locator('.buddy-tabs button').nth(1).click()
  const panel = page.locator('.connection-panel')
  await expect(panel).toHaveAttribute('data-transition-tested', 'yes')
  await panel.evaluate(node => node.removeAttribute('data-transition-tested'))
  await page.locator('.buddy-tabs button').nth(2).click()
  await expect(panel).toHaveAttribute('data-transition-tested', 'yes')
  await nav.getByText('学习打卡').click()
  await expect(page.locator('.day-panel')).toHaveAttribute('data-transition-tested', 'yes')
  await page.setViewportSize({ width: 390, height: 844 })
  await page.locator('.mobile-bottom-nav').getByText('目标').click()
  await expect(page.locator('.mobile-bottom-nav .is-active')).toHaveCSS('animation-name', 'select-tab')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.locator('.mobile-bottom-nav').getByText('小组').click()
  await expect(page.locator('.groups-view')).toBeVisible()
  await expect(page.locator('.navigation-pulse')).toHaveCount(0)
  await expect(page.locator('.mobile-bottom-nav .is-active')).toHaveCSS('animation-name', 'none')
  expect(errors).toEqual([])
})
