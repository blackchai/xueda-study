import { request, requestNoContent, setExpectedUser } from '@/services/httpClient'
import type { AuthenticatedUser } from '@/types/api'

const channel = typeof window !== 'undefined' && 'BroadcastChannel' in window
  ? new BroadcastChannel('studymate-session') : undefined

let cachedUser: AuthenticatedUser | undefined
let pendingRequest: Promise<AuthenticatedUser> | undefined
let revision = 0

if (channel) channel.onmessage = () => {
  if (cachedUser || pendingRequest) window.location.reload()
}

export async function getAuthenticatedUser(force = false): Promise<AuthenticatedUser> {
  if (!force && cachedUser) return cachedUser
  if (!force && pendingRequest) return pendingRequest

  const ticket = revision
  const current = request<AuthenticatedUser>('/auth/me')
    .then((response) => {
      if (ticket !== revision) throw new Error('登录状态已改变，请重新登录')
      setExpectedUser(response.data.userId)
      cachedUser = response.data
      return response.data
    })
    .finally(() => {
      if (pendingRequest === current) pendingRequest = undefined
    })
  pendingRequest = current
  return current
}

export function clearAuthenticatedUser(): void {
  revision++
  setExpectedUser()
  cachedUser = undefined
  pendingRequest = undefined
}

export function setAuthenticatedUser(user: AuthenticatedUser): void {
  revision++
  setExpectedUser(user.userId)
  channel?.postMessage('changed')
  cachedUser = user
  pendingRequest = undefined
}

export async function logoutAuthenticatedUser(): Promise<void> {
  await requestNoContent('/auth/logout', { method: 'POST' })
  clearAuthenticatedUser()
  channel?.postMessage('changed')
}

export async function logoutAllDevices(): Promise<void> {
  await requestNoContent('/auth/logout-all', { method: 'POST' })
  clearAuthenticatedUser()
  channel?.postMessage('changed')
}

export async function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  await requestNoContent('/auth/change-password', {
    method: 'POST', body: JSON.stringify({ currentPassword, newPassword }),
  })
  clearAuthenticatedUser()
  channel?.postMessage('changed')
}
