import { test, expect } from '@playwright/test'
import { registerAndLogin } from './helpers.js'

test('组内交流、明日任务、提醒、打卡评价和共同自习', async ({ browser, baseURL }) => {
  const a = await browser.newPage({ baseURL, timezoneId: 'Asia/Shanghai' })
  const b = await browser.newPage({ baseURL, timezoneId: 'Asia/Shanghai', viewport: { width: 390, height: 850 } })
  const stamp = Date.now()
  const errors: string[] = []
  for (const page of [a,b]) page.on('pageerror', e => errors.push(e.message))
  try {
    await registerAndLogin(a, 'owner' + stamp, 'Testing12345')
    await registerAndLogin(b, 'guest' + stamp, 'Testing12345')
    const gid = (await (await a.request.post('/api/v1/groups', { data: {
      name: '英语自习', category: '考研', description: '阅读练习', requiresApproval: false,
    }})).json()).data.id
    const path = '/groups/' + gid
    expect((await b.request.post('/api/v1' + path + '/join')).ok()).toBeTruthy()
    await Promise.all([a.goto(path), b.goto(path)])
    await a.getByRole('tab', { name: /成员/ }).click()
    await a.getByText('提醒打卡', {exact:true}).click()
    await expect(a.getByText('今日已提醒')).toBeVisible()
    await a.getByRole('tab', { name: '群聊' }).click()
    await b.getByRole('tab', { name: '群聊' }).click()
    await b.getByPlaceholder('给全组发消息').fill('几点复习？')
    await b.getByText('发送消息', {exact:true}).click()
    await expect(a.getByText('几点复习？')).toBeVisible({ timeout: 13000 })
    await a.getByRole('tab', { name: '全组任务' }).click()
    await a.getByPlaceholder('任务内容与完成标准').fill('完成阅读一篇')
    await expect(a.getByLabel('任务日期')).toHaveValue(await a.evaluate(() => new Date(Date.now()+86400000).toLocaleDateString('sv-SE')))
    await a.getByText('发布全组任务', {exact:true}).click()
    await expect(a.getByText('完成阅读一篇')).toBeVisible()
    await b.goto('/notifications')
    const notice = b.locator('.connection-item').filter({hasText:'组长发布了全组任务'})
    await notice.getByText('查看相关列表').click()
    await expect(b.getByText('完成阅读一篇')).toBeVisible()
    await b.getByText('标记完成', {exact:true}).click()
    await expect(b.getByText('1/2 人完成')).toBeVisible()
    await a.getByRole('tab', { name: '共同自习' }).click()
    await a.getByPlaceholder('自习主题、地点或线上方式').fill('在线背单词')
    await a.getByLabel('自习开始时间').fill(new Date(Date.now()+10*3600000).toISOString().slice(0,16))
    await a.getByText('发起自习', {exact:true}).click()
    await expect(a.getByText('在线背单词')).toBeVisible()
    await b.getByRole('tab', { name: '共同自习' }).click()
    await b.getByText('报名自习').click()
    await expect(b.getByText(/2 人参加/)).toBeVisible()
    expect(await b.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
    const date = await a.evaluate(() => new Date().toLocaleDateString('sv-SE'))
    const id = (await (await a.request.post('/api/v1/checkins', { data: {date, duration: 30, mood:'专注在线', content:'阅读小结'} })).json()).data.id
    expect((await a.request.put('/api/v1/checkins/' + id + path, {data:{shareContent:true}})).ok()).toBeTruthy()
    await b.goto(path)
    await b.getByText('查看与发表评价').click()
    await b.getByPlaceholder('写下具体的建议或鼓励').fill('总结很清晰')
    await b.getByText('发表评价', {exact:true}).click()
    await expect(b.getByText('总结很清晰')).toBeVisible()
    await a.reload()
    await a.getByText('查看与发表评价').click()
    await expect(a.getByText('总结很清晰')).toBeVisible()
    expect(errors).toEqual([])
  } finally { await a.close(); await b.close() }
})
