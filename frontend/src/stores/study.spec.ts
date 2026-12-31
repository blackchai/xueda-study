import { createPinia } from 'pinia'
import { expect, test } from 'vitest'
import { useStudyStore } from './study'

test('周日统计本周，跨到周一时图表和时长一起更新', () => {
  const store = useStudyStore(createPinia())
  store.today = '2026-12-27'
  for (const date of ['2026-12-20', '2026-12-21', '2026-12-27', '2026-12-28']) {
    store.checkins.push({ id: date, date, duration: 35, content: '复习', mood: '专注在线', createdAt: date })
  }
  expect(store.weeklySeries.map(day => day.minutes)).toEqual([35, 0, 0, 0, 0, 0, 35])
  expect(store.weeklyMinutes).toBe(70)
  store.today = '2026-12-28'
  expect(store.weeklySeries.map(day => day.minutes)).toEqual([35, 0, 0, 0, 0, 0, 0])
  expect(store.weeklyMinutes).toBe(35)
  expect(store.streakDays).toBe(2)
})
