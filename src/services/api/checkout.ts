import AsyncStorage from '@react-native-async-storage/async-storage';
import { BASE_URL } from '../../constants/api';

export interface CheckoutRequest {
  customer_id: string;
  cart_id: string;
  address_id: string;
  use_wallet?: number;
  payment_type: number; // 1 = cash on delivery, 2 = online
  promo_code?: string;
  use_loyalty?: number;
}

export interface CheckoutResponse {
  success: boolean;
  message: string;
  requires_payment?: boolean;
  payment_initiated?: boolean;
  data: {
    order_id: number | string;
    unique_id?: string;
    invoice_id?: number | string;
    remaining_amount?: number;
    subtotal?: number;
    grand_total_after_discount?: number;
    discount?: number;
    wallet_used?: number;
    payment_gateway?: string;
    payment_url?: string;
  };
}

export interface NonDeliverableProduct {
  product_name: string;
  preparation_time: string;
  earliest_delivery: string;
}

export interface CartCheckoutResponse {
  success: boolean;
  message: string;
  error_code?: string;
  non_deliverable_products?: NonDeliverableProduct[];
  requested_delivery?: string;
  suggestion?: string;
  data?: {
    cart_id: number;
    preorder_date: string | null;
    delivery_date: string;
    delivery_time: string;
    special_request: string | null;
    cart_items: {
      product_id: string;
      product_name: string;
      product_name_ar: string;
      price: string;
      quantity: number;
      total: number;
      image: string;
    }[];
    subtotal: number;
    total_amount: number;
  };
}

export interface CartCheckoutRequest {
  customer_id: string;
  cart_id: string;
  delivery_date: string;
  delivery_time: string;
}

export const checkoutService = {
  placeOrder: async (
    checkoutData: CheckoutRequest,
  ): Promise<CheckoutResponse> => {
    try {
      const token = await AsyncStorage.getItem('userToken');
      console.log('\n======================================================');
      console.log('📦 [PLACE ORDER API] REQUEST INITIATED');
      console.log('🌐 URL:', `${BASE_URL}/api/customer/place-order`);
      console.log('🔑 [DEVELOPER] AUTH TOKEN:', token);
      console.log('📄 Payload Data:', JSON.stringify(checkoutData, null, 2));

      const formData = new FormData();
      formData.append('customer_id', checkoutData.customer_id);
      formData.append('cart_id', checkoutData.cart_id);
      formData.append('address_id', checkoutData.address_id);
      formData.append('payment_type', String(checkoutData.payment_type));
      if (checkoutData.use_wallet !== undefined) {
        formData.append('use_wallet', String(checkoutData.use_wallet));
      }
      if (checkoutData.promo_code !== undefined && checkoutData.promo_code !== '') {
        formData.append('promo_code', checkoutData.promo_code);
      }
      formData.append(
        'use_loyalty',
        checkoutData.use_loyalty === 1 ? '1' : '0',
      );

      console.log('📋 FormData contents:');
      if (typeof (formData as any).getParts === 'function') {
        for (let pair of (formData as any).getParts()) {
          console.log(`  ${pair.fieldName}: ${pair.string}`);
        }
      }
      console.log('======================================================\n');

      const response = await fetch(`${BASE_URL}/api/customer/place-order`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          Authorization: `bearer ${token}`,
          bearer: `${token}`,
          token: `${token}`,
        },
        body: formData,
      });

      console.log('📦 [PLACE ORDER API] Status:', response.status, response.statusText);
      const data = await response.json();
      console.log('\n======================================================');
      console.log('📦 [PLACE ORDER API] RESPONSE DATA:');
      console.log(JSON.stringify(data, null, 2));
      console.log('======================================================\n');

      if (!response.ok) {
        console.error('❌ [PLACE ORDER API] Server Error Response:', data);
        throw new Error(
          data?.message || `Request failed with status ${response.status}`,
        );
      }

      return data;
    } catch (error: any) {
      console.error('❌ [PLACE ORDER API] Exception:', error);
      throw error;
    }
  },

  cartCheckout: async (
    payload: CartCheckoutRequest,
  ): Promise<CartCheckoutResponse> => {
    const token = await AsyncStorage.getItem('userToken');

    const formData = new FormData();
    formData.append('customer_id', payload.customer_id);
    formData.append('cart_id', payload.cart_id);
    formData.append('delivery_date', payload.delivery_date);
    formData.append('delivery_time', payload.delivery_time);

    const response = await fetch(`${BASE_URL}/api/customer/checkout`, {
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

    if (!response.ok) {
      const error: any = new Error(
        data?.message || `Request failed with status ${response.status}`,
      );
      error.data = data;
      throw error;
    }

    return data;
  },
};
