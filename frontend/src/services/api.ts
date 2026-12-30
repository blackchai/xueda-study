import type {
  ApiResponse,
  AuthenticatedUser,
  LoginPayload,
  RegisterPayload,
  StudyMateApi,
} from '@/types/api'
import { request } from '@/services/httpClient'

class StudyMateGateway implements StudyMateApi {
  login(payload: LoginPayload): Promise<ApiResponse<AuthenticatedUser>> {
    return request<AuthenticatedUser>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  }

  register(payload: RegisterPayload): Promise<ApiResponse<AuthenticatedUser>> {
    return request<AuthenticatedUser>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  }

}

export const studyMateApi: StudyMateApi = new StudyMateGateway()
