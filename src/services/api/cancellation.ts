import apiClient from './client';

export interface CancellationPolicyData {
  cancellation_policy_en?: string | null;
  cancellation_policy_ar?: string | null;
  cancellation_en?: string | null;
  cancellation_ar?: string | null;
  [key: string]: any;
}

export interface CancellationPolicyResponse {
  success: boolean;
  data: CancellationPolicyData;
  message?: string;
}

export const cancellationService = {
  getCancellationPolicy: async (): Promise<CancellationPolicyResponse> => {
    try {
      const response = await apiClient.get<CancellationPolicyResponse>('/cancellation-policy');
      return response.data;
    } catch (error: any) {
      console.error('getCancellationPolicy error:', error);
      throw error;
    }
  },
};
