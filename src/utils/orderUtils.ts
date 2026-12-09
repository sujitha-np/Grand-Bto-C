import { Order, OrderItem } from '../services/api/order';
import { Product } from '../services/api/product';

export const getOrderDisplayStatus = (
  status?: string,
  isArabic: boolean = false,
): string => {
  if (!status) return '';
  const lower = status.toLowerCase().trim();
  if (
    lower === 'out for delivery' ||
    lower === 'out_for_delivery' ||
    lower.includes('out for delivery') ||
    lower.includes('خارج للتوصيل') ||
    lower.includes('خرج للتوصيل')
  ) {
    return isArabic ? 'جاهز' : 'Ready';
  }
  return status;
};

export const getOrderStatusColor = (
  status: string,
  colors: any,
  isArabic: boolean = false,
): string => {
  const displayStatus = getOrderDisplayStatus(status, isArabic).toLowerCase();
  if (displayStatus === 'completed' || displayStatus === 'delivered') {
    return colors.success;
  }
  if (displayStatus === 'cancelled') {
    return '#FF3B30';
  }
  if (displayStatus === 'ready' || displayStatus === 'جاهز') {
    return '#7ED321';
  }
  if (displayStatus.includes('delivery')) {
    return '#0288D1';
  }
  return '#FFA500';
};

export const getOrderStatusBgColor = (
  status: string,
  isArabic: boolean = false,
): string => {
  const displayStatus = getOrderDisplayStatus(status, isArabic).toLowerCase();
  if (displayStatus === 'completed' || displayStatus === 'delivered') {
    return '#E8F5E9';
  }
  if (displayStatus === 'cancelled') {
    return '#FFEBEE';
  }
  if (displayStatus === 'ready' || displayStatus === 'جاهز') {
    return '#F0F9EB';
  }
  if (displayStatus.includes('delivery')) {
    return '#E1F5FE';
  }
  return '#FFF3E0';
};

export const canCancelOrder = (order: Order): boolean => {
  const status = (order.tracking_status_text || '').toLowerCase().trim();
  if (!status) return false;

  const nonCancellable = [
    'cancelled',
    'delivered',
    'delivery',
    'out for delivery',
    'completed',
    'accepted',
    'processed',
    'processing',
    'ready',
    'dispatched',
    'shipped',
  ];

  return !nonCancellable.some(s => status.includes(s));
};

const LOCAL_DATE_TIME_REGEX =
  /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/;

const parseOrderDate = (
  rawDate?: string | null,
): { date: Date; hasTime: boolean } | null => {
  if (!rawDate) return null;
  const trimmed = rawDate.trim();
  if (!trimmed) return null;

  const localMatch = LOCAL_DATE_TIME_REGEX.exec(trimmed);
  if (localMatch) {
    const [, yearStr, monthStr, dayStr, hourStr, minStr, secStr] = localMatch;
    const hasTime = hourStr !== undefined && minStr !== undefined;
    const parsed = new Date(
      Number(yearStr),
      Number(monthStr) - 1,
      Number(dayStr),
      hasTime ? Number(hourStr) : 0,
      hasTime ? Number(minStr) : 0,
      hasTime && secStr !== undefined ? Number(secStr) : 0,
    );
    return isNaN(parsed.getTime()) ? null : { date: parsed, hasTime };
  }

  try {
    const iso = trimmed.includes('T') ? trimmed : trimmed.replace(' ', 'T');
    const parsed = new Date(iso);
    if (!isNaN(parsed.getTime())) {
      const hasTime = /\d{1,2}:\d{2}/.test(trimmed);
      return { date: parsed, hasTime };
    }
  } catch {
    // ignore parse error
  }
  return null;
};

export const formatOrderDateText = (rawDate?: string | null): string => {
  if (!rawDate) return '';
  const parsed = parseOrderDate(rawDate);
  if (parsed) {
    return parsed.date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }
  return rawDate;
};

export const formatOrderTimeText = (rawDate?: string | null): string => {
  const parsed = parseOrderDate(rawDate);
  if (!parsed || !parsed.hasTime) return '';
  return parsed.date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
};

export const buildProductFromOrderItem = (
  item: OrderItem,
  allProductsData?: any,
): Product | null => {
  const productId = item.product_id || item.product?.id;
  if (!productId) return null;

  const products: Product[] = Array.isArray(allProductsData?.data)
    ? allProductsData.data
    : Array.isArray(allProductsData?.products)
    ? allProductsData.products
    : Array.isArray(allProductsData)
    ? allProductsData
    : [];

  const matchedProduct = products.find((p: any) => p.id === productId);
  if (matchedProduct) {
    return matchedProduct;
  }

  return {
    id: productId,
    product_code: '',
    name_en: item.product?.name_en || item.item_name || '',
    name_ar: item.product?.name_ar || item.item_name || '',
    url_slug: '',
    category_id: 0,
    subcategory_id: 0,
    image: item.product?.image || '',
    price: item.item_rate || item.item_grand_total || '0',
    discount: item.item_discount || '0',
    net_price: item.item_rate || item.item_grand_total || '0',
    stock: 100,
    department_id: item.product?.department?.id || 0,
    department: {
      id: item.product?.department?.id || 0,
      name_en: item.product?.department?.name_en || '',
      name_ar: item.product?.department?.name_ar || '',
      url_slug: '',
      image: '',
      status: 1,
    },
    category: {
      id: 0,
      department_id: item.product?.department?.id || 0,
      name_en: '',
      name_ar: '',
      url_slug: '',
      status: 1,
    },
    is_wishlisted: false,
    offer_price: '',
    status: 1,
    product_status: 1,
  };
};
