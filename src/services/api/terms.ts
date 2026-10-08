import apiClient from './client';

export interface TermsData {
  terms_en?: string;
  terms_ar?: string;
  [key: string]: any;
}

export interface TermsResponse {
  success: boolean;
  data: TermsData;
  message?: string;
}

export const termsService = {
  getTerms: async (): Promise<TermsResponse> => {
    try {
      const response = await apiClient.get<TermsResponse>('/terms');
      return response.data;
    } catch (error: any) {
      console.error('getTerms error:', error);
      throw error;
    }
  },
};
