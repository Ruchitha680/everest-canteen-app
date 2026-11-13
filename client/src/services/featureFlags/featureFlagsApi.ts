import { apiGet } from '../../services/api/apiClient';

export interface FeatureFlags {
  refundFeature: boolean;
}

export interface FeatureFlagsResponse {
  flags: Partial<FeatureFlags>;
}

export function fetchFeatureFlags(
  authToken: string,
): Promise<FeatureFlagsResponse> {
  return apiGet<FeatureFlagsResponse>('/api/v1/config/features', {
    authToken,
  });
}
