import { test, expect } from '@playwright/test'
import { registerAndLogin } from './helpers.js'

test('目标任务同步到工作台，跨日程分组并保存勾选状态', async ({ page }) => {
  await registerAndLogin(page, 'tasks_' + Date.now(), 'Testing12345')
  await page.goto('/goals')
  await page.getByRole('button', { name: '创建目标', exact: true }).first().click()
  await page.getByPlaceholder('输入学习目标名称').fill('编程复习')
  await page.getByRole('dialog').getByRole('button', { name: '创建目标', exact: true }).click()
  await page.locator('.goal-card .manage-tasks-button').click()
  await page.getByPlaceholder('任务名称', { exact: true }).fill('今天练习')
  await page.getByRole('button', { name: '添加', exact: true }).click()
  await expect(page.locator('.managed-task-list')).toContainText('今天练习')
  await page.getByRole('button', { name: '完成', exact: true }).click()
  await page.getByRole('button', { name: '学习工作台', exact: true }).click()
  const panel = page.locator('.today-panel')
  await expect(panel).toContainText('今天练习')
  await panel.locator('.el-checkbox').click()
  await expect(panel.locator('.today-progress')).toContainText('100%')
  await expect(page.locator('.focus-ring')).toHaveCSS('--study-angle', '360deg')
  await expect(panel.locator('.is-done .task-item__copy strong')).toHaveCSS('background-size', '100% 1px')
  await expect(page.locator('.stat-card').first()).toContainText('1/1')
  const goal = (await (await page.request.get('/api/v1/goals')).json()).data[0]
  for (const [title, dueDate] of [['未来练习', '2099-01-01'], ['逾期练习', '2000-01-01']]) {
    const res = await page.request.post('/api/v1/goals/' + goal.id + '/tasks', { data: { title, dueDate, estimatedMinutes: 30 } })
    expect(res.ok()).toBeTruthy()
  }
  await page.reload()
  await expect(panel.locator('.today-progress')).toContainText('100%')
  await expect(panel.locator('.task-list').filter({ hasText: '接下来' })).toContainText('未来练习')
  await expect(panel.locator('.task-list').filter({ hasText: '已逾期' })).toContainText('逾期练习')
})
