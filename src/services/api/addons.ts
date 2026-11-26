import apiClient from './client';
import { getCachedCustomerId } from '../../utils/authStorage';

export interface Addon {
  id: number;
  product_code: string;
  name_en: string;
  name_ar: string;
  url_slug: string;
  category_id: number;
  subcategory_id: number;
  image: string;
  price: string;
  discount: string;
  net_price: string;
  stock: number;
  is_addon: number;
  offer_price: string;
  preparation_time_formatted: string;
  department_id: number;
}

export interface AddonsResponse {
  success: boolean;
  data: Addon[];
}

export const addonsService = {
  async getAddons(): Promise<AddonsResponse> {
    try {
      const customerId = await getCachedCustomerId();

      const response = await apiClient.post<AddonsResponse>(
        '/products/addons',
        {
          customer_id: customerId || '',
        },
      );

      return response.data;
    } catch (error) {
      console.error('Addons Service - Error:', error);
      throw error;
    }
  },
};
