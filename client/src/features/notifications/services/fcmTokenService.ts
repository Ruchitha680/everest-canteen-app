import { apiDelete, apiPost } from '../../../services/api/apiClient';
import type { FCMTokenResponse } from '../types';

export async function registerFCMToken(
  token: string,
  authToken: string,
): Promise<FCMTokenResponse> {
  return apiPost<FCMTokenResponse>(
    '/api/v1/users/fcm-token',
    { token },
    { authToken },
  );
}

export async function removeFCMToken(
  token: string,
  authToken: string,
): Promise<FCMTokenResponse> {
  return apiDelete<FCMTokenResponse>('/api/v1/users/fcm-token', { authToken });
}
