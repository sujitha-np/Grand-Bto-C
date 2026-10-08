import apiClient from './client';

export interface PrivacyPolicyData {
  privacy_policy_en?: string | null;
  privacy_policy_ar?: string | null;
  privacy_en?: string | null;
  privacy_ar?: string | null;
  [key: string]: any;
}

export interface PrivacyPolicyResponse {
  success: boolean;
  data: PrivacyPolicyData;
  message?: string;
}

export const privacyService = {
  getPrivacyPolicy: async (): Promise<PrivacyPolicyResponse> => {
    try {
      const response = await apiClient.get<PrivacyPolicyResponse>('/privacy-policy');
      return response.data;
    } catch (error: any) {
      console.error('getPrivacyPolicy error:', error);
      throw error;
    }
  },
};
