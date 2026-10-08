import apiClient from './client';

export interface RefundPolicyData {
  refund_policy_en?: string | null;
  refund_policy_ar?: string | null;
  refund_en?: string | null;
  refund_ar?: string | null;
  [key: string]: any;
}

export interface RefundPolicyResponse {
  success: boolean;
  data: RefundPolicyData;
  message?: string;
}

export const refundService = {
  getRefundPolicy: async (): Promise<RefundPolicyResponse> => {
    try {
      const response = await apiClient.get<RefundPolicyResponse>('/refund-policy');
      return response.data;
    } catch (error: any) {
      console.error('getRefundPolicy error:', error);
      throw error;
    }
  },
};
