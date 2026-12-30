import { test, expect } from '@playwright/test'
import { registerAndLogin } from './helpers.js'

test('双人私信、打卡提醒与约学计划', async ({ browser }) => {
  const a = await browser.newPage(), b = await browser.newPage()
  try {
    for (const [i, page] of [a,b].entries()) await registerAndLogin(page, 'pair' + i + Date.now(), 'Secure2026abc')
    const profile = (await (await b.request.get('/api/v1/profiles/me')).json()).data
    await b.request.put('/api/v1/profiles/me', { data: {name: '同学乙', publicProfile: true, allowInvites: true} })
    const req = (await (await a.request.post('/api/v1/buddy-requests', { data: {recipientId: profile.id} })).json()).data
    await b.request.post('/api/v1/buddy-requests/' + req.id + '/accept')
    await a.goto('/buddies?tab=mine')
    await a.getByText('共学空间', {exact:true}).click()
    await a.getByPlaceholder('给搭子发消息').fill('晚上一块学习吗')
    await a.locator('.space').getByText('发送', {exact:true}).click()
    await expect(a.locator('.stream')).toContainText('晚上一块学习吗')
    await b.goto('/notifications')
    await b.locator('.connection-item').filter({hasText:'搭子发来新消息'}).getByText('查看相关列表').click()
    await expect(b.locator('.stream')).toContainText('晚上一块学习吗')
    await b.locator('.space .el-switch__core').click()
    await expect(b.locator('.space .el-switch')).toHaveClass(/is-checked/)
    await b.getByText('提醒打卡', {exact:true}).click()
    await expect(a.locator('.stream')).toContainText('今天也记得', {timeout:12000})
    await expect(a.locator('.stats')).toContainText('对方 · 未打卡')
    for (const name of ['约一起学习','共同计划']) {
      await a.locator('.space').getByText(name, {exact:true}).click()
      await a.locator('.space > .el-input input').fill(name + '复习')
      await a.locator('input[type=datetime-local]').fill('2099-10-20T18:00')
      await a.getByText('发给搭子确认').click()
      const row = b.locator('.plan').filter({hasText:name+'复习'})
      await row.getByText('接受', {exact:true}).click()
      await row.getByText('标记完成', {exact:true}).click()
      await expect(a.locator('.plan').filter({hasText:name+'复习'})).toContainText('对方 · 已完成', {timeout:12000})
    }
  } finally { await a.close(); await b.close() }
})
