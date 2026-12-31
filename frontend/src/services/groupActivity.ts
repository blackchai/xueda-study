import { request } from './httpClient'

export type ActivityKind = 'chat' | 'review' | 'task' | 'session'
export type Action = 'join' | 'withdraw' | 'arrive' | 'done' | 'undo' | 'remove'
interface Participant { name: string; mine: boolean; status: 'joined' | 'present' | 'done' }
export interface Post {
  id: string
  name: string
  mine: boolean
  body: string
  at: string
  day: string | null
  starts: string | null
  minutes: number | null
  people: Participant[]
}
interface Result { items: Post[]; more: boolean; today: string; now: string }
const base = (group: string) => `/groups/${group}/activity`

export const activityApi = {
  async list(group: string, kind: ActivityKind, page: number, checkinId?: string) {
    const query = new URLSearchParams({ kind, page: String(page) })
    if (checkinId) query.set('checkinId', checkinId)
    return (await request<Result>(base(group) + '?' + query)).data
  },
  publish(group: string, data: { kind: ActivityKind; body: string; checkinId?: string; day?: string; starts?: string; minutes?: number }) {
    return request<{ id: string }>(base(group), { method: 'POST', body: JSON.stringify(data) })
  },
  respond(group: string, id: string, action: Action) {
    return request(base(group) + '/' + id + '/' + action, { method: 'POST' })
  },
  remind(group: string, member: string) {
    return request(base(group) + '/remind/' + member, { method: 'POST' })
  },
}
