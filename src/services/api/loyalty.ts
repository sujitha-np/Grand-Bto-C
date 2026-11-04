import AsyncStorage from '@react-native-async-storage/async-storage';
import { BASE_URL } from '../../constants/api';

export interface PointHistory {
  id: number;
  customer_id: number;
  order_id?: number;
  order_amount?: string;
  points_earned: number;
  is_qualified?: number;
  is_expired?: number;
  expired_at?: string | null;
  transaction_type?: string;
  notes: string;
  created_at: string;
  updated_at?: string;
  deleted_at?: string | null;
  order?: {
    id: number;
    unique_id?: string;
    [key: string]: any;
  } | null;
}

export interface LoyaltyPointsResponse {
  success: boolean;
  data: {
    customer_id: string;
    total_loyalty_points: number;
    points_history: PointHistory[];
  };
  message?: string;
}

export interface LoyaltyRedeemRequest {
  customer_id: string | number;
  total_amount: number | string;
  amount_after_promo: number | string;
  use_loyalty: number;
}

export interface LoyaltyRedeemData {
  total_before_loyalty: number;
  available_loyalty_points: number;
  loyalty_points_redeemed: number;
  loyalty_discount: number;
  minimum_payable_amount: number;
  final_total: number;
  loyalty_redeem_points: number;
  loyalty_redeem_amount: number;
}

export interface LoyaltyRedeemResponse {
  success: boolean;
  message: string;
  data: LoyaltyRedeemData;
}

export const loyaltyService = {
  getLoyaltyPoints: async (
    customerId: string,
  ): Promise<LoyaltyPointsResponse> => {
    const token = await AsyncStorage.getItem('userToken');

    const response = await fetch(
      `${BASE_URL}/api/customer/loyalty-points/${customerId}`,
      {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `bearer ${token}`,
          bearer: `${token}`,
          token: `${token}`,
        },
      },
    );

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data?.message || 'Failed to fetch loyalty points');
    }

    return data;
  },

  redeemLoyalty: async (
    payload: LoyaltyRedeemRequest,
  ): Promise<LoyaltyRedeemResponse> => {
    const token = await AsyncStorage.getItem('userToken');

    const formData = new FormData();
    formData.append('customer_id', String(payload.customer_id));
    formData.append('total_amount', String(payload.total_amount));
    formData.append('amount_after_promo', String(payload.amount_after_promo));
    formData.append('use_loyalty', String(payload.use_loyalty));

    const response = await fetch(`${BASE_URL}/api/customer/loyalty-redeem`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        Authorization: `bearer ${token}`,
        bearer: `${token}`,
        token: `${token}`,
      },
      body: formData,
    });

    const data = await response.json();

    if (!response.ok || !data.success) {
      throw new Error(data?.message || 'Failed to redeem loyalty points');
    }

    return data;
  },
};

