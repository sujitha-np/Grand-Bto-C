import apiClient from './client';
import { BASE_URL } from '../../constants/api';
import { getAuthToken, getCachedCustomerId } from '../../utils/authStorage';

export interface Promocode {
  id: number;
  name_en: string;
  name_ar: string;
  promo_code: string;
  offer_type: number;
  offer_value: string;
  min_product_price: string;
  start_date: string;
  end_date: string;
}

export const promocodeService = {
  getPromocodes: async (customerId?: string | number) => {
    try {
      const resolvedCustomerId =
        customerId !== undefined && customerId !== null && String(customerId).trim() !== ''
          ? String(customerId).trim()
          : await getCachedCustomerId();
      const endpoint = resolvedCustomerId
        ? `/promocodes/${resolvedCustomerId}`
        : '/promocodes';
      const { data } = await apiClient.get(endpoint);

      if (data?.success === false || data?.error) {
        throw new Error(data?.message || 'Failed to fetch promocodes');
      }

      return data;
    } catch (error: any) {
      console.log('Get promocodes error:', error);
      if (error.response?.data) {
        throw new Error(
          error.response.data?.message || 'Failed to fetch promocodes',
        );
      }
      throw error;
    }
  },

  applyPromocode: async (
    grandTotal: string | number,
    customerId: string,
    promoCode: string,
    cartId?: string | number,
  ) => {
    const token = await getAuthToken();
    const formData = new FormData();
    formData.append('grand_total', String(grandTotal));
    formData.append('customer_id', customerId);
    formData.append('promo_code', promoCode);
    if (cartId !== undefined && cartId !== null && cartId !== '') {
      formData.append('cart_id', String(cartId));
    }

    const response = await fetch(`${BASE_URL}/api/customer/validate-promo-code`, {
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

    if (!response.ok || data?.success === false) {
      throw new Error(data?.message || 'Failed to apply promocode');
    }

    return data;
  },
};
