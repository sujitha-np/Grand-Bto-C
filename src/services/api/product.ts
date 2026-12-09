import apiClient from './client';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { BASE_URL } from '../../constants/api';
import { prefetchProductsImages } from '../../utils/imagePrefetch';
import { getAuthToken } from '../../utils/authStorage';

export const PRODUCTS_CACHE_KEY = '@cache_home_products';

export interface Product {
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
  department_id: number;
  department: {
    id: number;
    name_en: string;
    name_ar: string;
    url_slug: string;
    image: string;
    status: number;
  };
  category: {
    id: number;
    department_id: number;
    name_en: string;
    name_ar: string;
    url_slug: string;
    status: number;
  };
  is_wishlisted: boolean;
  offer_price: string;
  status?: number;
  product_status?: number;
  preparation_time_minutes?: number;
  preparation_time_value?: number;
  preparation_time_unit?: string;
  preparation_time_formatted?: string;
  ingredients?: string | null;
  allergens?: string | null;
  calories?: string | null;
  nutritional_info?: string | null;
  portion_grammage?: string | null;
  offer?: {
    id: number;
    offer_id: number;
    product_id: number;
    offer_price: string;
    custom_price: string;
    status: number;
  } | null;
}

export interface ProductDetail extends Product {
  item_code: string | null;
  description: string | null;
  description_en: string | null;
  description_ar: string | null;
  pcs_unit_id: number | null;
  no_of_pcs_per_pack: number | null;
  unit_id: number | null;
  brand_id: number | null;
  manufacturing_date: string | null;
  shelf_life_days: number | null;
  destination: string | null;
  barcode: string | null;
  auto_barcode: string;
  min_order_quantity: number;
  hide_quantity: number;
  preparation_time_minutes: number;
  reserved_stock: number;
  inventory_type: string;
  is_complimentary: number;
  is_addon: number;
  is_manufactured: number;
  manufacturing_capacity_per_day: number | null;
  production_lead_time_hours: number;
  is_featured: number;
  product_status: number;
  type: string | null;
  coupon_code: string | null;
  no_of_coupons: number | null;
  quantity: number;
  status: number;
  created_by: number;
  updated_by: number;
  last_sync_on: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  ingredients: string | null;
  allergens: string | null;
  calories: string | null;
  nutritional_info: string | null;
  portion_grammage: string | null;
  expiry_date: string | null;
  tags: string | null;
  department_info: {
    id: number;
    name_en: string;
    name_ar: string;
  };
  subcategory: {
    id: number;
    name_en: string;
    url_slug: string;
    name_ar: string;
    image: string | null;
    category_type: number;
    parent_id: number;
    department_id: number | null;
    order_no: number;
    combo_meal: number;
    status: number;
  };
  images: any[];
  offer: any | null;
}

export const productService = {
  getProducts: async () => {
    try {
      const { data } = await apiClient.post('/products');

      if (data?.success === false || data?.error) {
        throw new Error('Failed to fetch products');
      }

      const productList = data?.products || data?.data;
      if (Array.isArray(productList)) {
        AsyncStorage.setItem(PRODUCTS_CACHE_KEY, JSON.stringify(data)).catch(
          () => {},
        );
        prefetchProductsImages(productList);
      }

      return data;
    } catch (error: any) {
      if (__DEV__) {
        console.log('Products API error:', error?.message || error);
      }
      try {
        const cached = await AsyncStorage.getItem(PRODUCTS_CACHE_KEY);
        if (cached) {
          const parsed = JSON.parse(cached);
          const list = parsed?.products || parsed?.data;
          if (Array.isArray(list) && list.length > 0) {
            return parsed;
          }
        }
      } catch {
        // ignore cache parse errors
      }
      if (error.response?.data) {
        throw new Error(
          error.response.data?.message || 'Failed to fetch products',
        );
      }
      throw error;
    }
  },
  getCachedProducts: async () => {
    try {
      const cached = await AsyncStorage.getItem(PRODUCTS_CACHE_KEY);
      if (cached) {
        return JSON.parse(cached);
      }
    } catch {
      // ignore
    }
    return null;
  },
  getProductsByDepartment: async (departmentId: number) => {
    try {
      const { data } = await apiClient.post(
        `/products/department/${departmentId}`,
      );

      if (data?.success === false || data?.error) {
        throw new Error('Failed to fetch products by department');
      }

      const productList = data?.products || data?.data;
      if (Array.isArray(productList)) {
        prefetchProductsImages(productList);
      }

      return data;
    } catch (error: any) {
      if (__DEV__) {
        console.log('ProductsByDepartment API error:', error?.message || error);
      }
      if (error.response?.data) {
        throw new Error(
          error.response.data?.message ||
            'Failed to fetch products by department',
        );
      }
      throw error;
    }
  },
  getProductsByCategory: async (categoryId: number) => {
    try {
      const { data } = await apiClient.post(
        `/products/category/${categoryId}`,
      );

      if (data?.success === false || data?.error) {
        throw new Error('Failed to fetch products by category');
      }

      const productList = data?.products || data?.data;
      if (Array.isArray(productList)) {
        prefetchProductsImages(productList);
      }

      return data;
    } catch (error: any) {
      if (__DEV__) {
        console.log('ProductsByCategory API error:', error?.message || error);
      }
      if (error.response?.data) {
        throw new Error(
          error.response.data?.message ||
            'Failed to fetch products by category',
        );
      }
      throw error;
    }
  },
  searchProducts: async (searchTerm: string) => {
    try {
      const token = await getAuthToken();
      const formData = new FormData();
      formData.append('search_term', searchTerm);

      const response = await fetch(`${BASE_URL}/api/customer/products/search`, {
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

      if (!response.ok || data?.success === false || data?.error) {
        throw new Error('Failed to search products');
      }

      if (data?.data && Array.isArray(data.data)) {
        prefetchProductsImages(data.data);
      }

      return data;
    } catch (error: any) {
      if (__DEV__) {
        console.log('Search products API error:', error?.message || error);
      }
      throw error;
    }
  },
};
