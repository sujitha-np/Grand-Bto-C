import apiClient from './client';

export interface WishlistItem {
  id: number;
  customer_id: number;
  product_id: number;
  added_at: string;
  product: {
    id: number;
    product_code: string;
    name_en: string;
    name_ar: string;
    image: string;
    price: string;
    discount: string;
    net_price: string;
    stock: number;
    department_id: number;
    offer_price: string;
  };
}

export const wishlistService = {
  addToWishlist: async (customerId: string, productId: string) => {
    try {
      const { data } = await apiClient.post(
        '/customer/wishlist/add',
        {
          customer_id: customerId,
          product_id: productId,
        },
      );

      if (data?.success === false || data?.error) {
        throw new Error(data?.message || 'Failed to add to wishlist');
      }

      return data;
    } catch (error: any) {
      if (__DEV__) {
        console.log('Add to wishlist error:', error?.message || error);
      }
      if (error.response?.data) {
        throw new Error(
          error.response.data?.message || 'Failed to add to wishlist',
        );
      }
      throw error;
    }
  },

  removeFromWishlist: async (customerId: string, productId: string) => {
    try {
      const { data } = await apiClient.post(
        '/customer/wishlist/remove',
        {
          customer_id: customerId,
          product_id: productId,
        },
      );

      if (data?.success === false || data?.error) {
        throw new Error(data?.message || 'Failed to remove from wishlist');
      }

      return data;
    } catch (error: any) {
      if (__DEV__) {
        console.log('Remove from wishlist error:', error?.message || error);
      }
      if (error.response?.data) {
        throw new Error(
          error.response.data?.message || 'Failed to remove from wishlist',
        );
      }
      throw error;
    }
  },

  getWishlist: async (customerId: string) => {
    try {
      const { data } = await apiClient.get(`/customer/wishlist/${customerId}`);

      if (data?.success === false || data?.error) {
        throw new Error(data?.message || 'Failed to fetch wishlist');
      }

      return data;
    } catch (error: any) {
      if (__DEV__) {
        console.log('Get wishlist error:', error?.message || error);
      }
      if (error.response?.data) {
        throw new Error(
          error.response.data?.message || 'Failed to fetch wishlist',
        );
      }
      throw error;
    }
  },
};
