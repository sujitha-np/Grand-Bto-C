import React, { useState, useEffect, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  StatusBar,
  RefreshControl,
  Alert,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../hooks/useTheme';
import { fs, sw, sh } from '../utils/responsive';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useOrderHistory, useOrders, useCancelOrder, useProducts } from '../hooks/queries';
import { Order } from '../services/api/order';
import { Product } from '../services/api/product';
import { BASE_URL } from '../constants/api';
import { Images } from '../assets/images';
import { AppImage } from '../components/common';

interface OrderHistoryScreenProps {
  onBack?: () => void;
  onShowProductDetail?: (product: Product) => void;
  initialDate?: string;
  initialOrderId?: number | string;
  initialOrder?: Order;
}

const OrderHistoryScreen: React.FC<OrderHistoryScreenProps> = ({
  onBack,
  onShowProductDetail,
  initialDate,
  initialOrderId,
  initialOrder,
}) => {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language?.startsWith('ar');
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const [customerId, setCustomerId] = useState<string | undefined>(undefined);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedDate, setSelectedDate] = useState<string | undefined>(
    initialDate || undefined,
  );
  const [activeOrderId, setActiveOrderId] = useState<number | string | undefined>(
    initialOrder?.id || initialOrderId || undefined,
  );
  const [cancellingOrderId, setCancellingOrderId] = useState<number | null>(null);
  const { mutateAsync: cancelOrderMutation, isPending: isCancellingOrder } =
    useCancelOrder();

  useEffect(() => {
    setSelectedDate(initialDate || undefined);
  }, [initialDate]);

  useEffect(() => {
    setActiveOrderId(initialOrder?.id || initialOrderId || undefined);
  }, [initialOrder, initialOrderId]);

  const styles = React.useMemo(
    () => createStyles(colors, insets),
    [colors, insets],
  );

  useEffect(() => {
    const fetchCustomer = async () => {
      const id = await AsyncStorage.getItem('customerId');
      if (id) {
        setCustomerId(id);
      }
    };
    fetchCustomer();
  }, []);

  // Use different hooks based on whether date is selected
  const {
    data: allOrdersResponse,
    isLoading: isLoadingAll,
    refetch: refetchAll,
    isRefetching: isRefetchingAll,
  } = useOrderHistory(customerId);

  const {
    data: dateOrdersResponse,
    isLoading: isLoadingDate,
    refetch: refetchDate,
    isRefetching: isRefetchingDate,
  } = useOrders(customerId, selectedDate);

  // Use date-filtered orders if date is selected, otherwise use all orders
  const ordersResponse = selectedDate ? dateOrdersResponse : allOrdersResponse;
  const isLoading = selectedDate ? isLoadingDate : isLoadingAll;
  const isRefetching = selectedDate ? isRefetchingDate : isRefetchingAll;
  const refetch = selectedDate ? refetchDate : refetchAll;

  const allOrders = useMemo(() => {
    const list = ordersResponse?.data?.orders || [];
    if (
      initialOrder &&
      !list.some(
        o =>
          o.id === initialOrder.id ||
          o.unique_id === initialOrder.unique_id ||
          String(o.id) === String(initialOrder.id),
      )
    ) {
      return [initialOrder, ...list];
    }
    return list;
  }, [ordersResponse, initialOrder]);

  const { data: allProductsData } = useProducts();

  const handleItemPress = (item: any) => {
    if (!onShowProductDetail) return;
    const productId = item.product_id || item.product?.id;
    if (!productId) return;

    const products: Product[] = Array.isArray(allProductsData?.data)
      ? allProductsData.data
      : Array.isArray(allProductsData?.products)
      ? allProductsData.products
      : Array.isArray(allProductsData)
      ? allProductsData
      : [];

    const matchedProduct = products.find((p: any) => p.id === productId);

    if (matchedProduct) {
      onShowProductDetail(matchedProduct);
    } else {
      const fallbackProduct: Product = {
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
      onShowProductDetail(fallbackProduct);
    }
  };

  // Filter orders based on activeOrderId
  const filteredOrders = useMemo(() => {
    let list = allOrders;

    if (activeOrderId) {
      const match = list.filter(
        order =>
          order.id === activeOrderId ||
          order.unique_id === activeOrderId ||
          String(order.id) === String(activeOrderId) ||
          String(order.unique_id) === String(activeOrderId),
      );
      if (match.length > 0) {
        list = match;
      } else if (
        initialOrder &&
        (initialOrder.id === activeOrderId ||
          initialOrder.unique_id === activeOrderId ||
          String(initialOrder.id) === String(activeOrderId) ||
          String(initialOrder.unique_id) === String(activeOrderId))
      ) {
        list = [initialOrder];
      } else {
        list = [];
      }
    }

    return list;
  }, [allOrders, activeOrderId, initialOrder]);

  // Group orders by date
  const ordersByDate = useMemo(() => {
    const grouped: { [key: string]: Order[] } = {};

    filteredOrders.forEach(order => {
      const orderDate = new Date(order.order_date);
      const dateKey = orderDate
        .toLocaleDateString('en-GB', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
        })
        .replace(/\//g, '-');

      if (!grouped[dateKey]) {
        grouped[dateKey] = [];
      }
      grouped[dateKey].push(order);
    });

    return grouped;
  }, [filteredOrders]);

  const onRefresh = async () => {
    setRefreshing(true);
    setSelectedDate(undefined);
    setActiveOrderId(undefined);
    try {
      if (refetchAll) {
        await refetchAll();
      }
    } catch (error) {
      console.error('Error refreshing orders:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const getStatusColor = (status: string) => {
    const statusLower = status.toLowerCase();
    if (statusLower === 'completed' || statusLower === 'delivered') {
      return colors.success;
    }
    if (statusLower === 'cancelled') {
      return '#FF3B30';
    }
    return '#FFA500';
  };

  const getStatusBgColor = (status: string) => {
    const statusLower = status.toLowerCase();
    if (statusLower === 'completed' || statusLower === 'delivered') {
      return '#E8F5E9';
    }
    if (statusLower === 'cancelled') {
      return '#FFEBEE';
    }
    return '#FFF3E0';
  };

  const renderOrderItem = (item: any, status: string) => {
    const isCompleted =
      status.toLowerCase() === 'completed' ||
      status.toLowerCase() === 'delivered';
    const isCancelled = status.toLowerCase() === 'cancelled';

    return (
      <TouchableOpacity
        key={item.id}
        style={styles.orderItem}
        onPress={() => handleItemPress(item)}
        activeOpacity={0.7}
      >
        <AppImage
          uri={item.product?.image}
          style={styles.orderItemImage}
        />
        <View style={styles.orderItemDetails}>
          <Text style={styles.orderItemName}>
            {isArabic
              ? item.product?.name_ar || item.item_name
              : item.item_name || item.product?.name_en}
          </Text>
          <Text style={styles.orderItemQuantity}>x{item.item_quantity}</Text>
          {isCompleted && (
            <View
              style={[
                styles.statusBadge,
                {
                  borderColor: getStatusColor('completed'),
                  backgroundColor: getStatusBgColor('completed'),
                },
              ]}
            >
              <Text
                style={[
                  styles.statusText,
                  { color: getStatusColor('completed') },
                ]}
              >
                {t('orderHistory.completed')}
              </Text>
            </View>
          )}
          {isCancelled && (
            <View
              style={[
                styles.statusBadge,
                {
                  borderColor: getStatusColor('cancelled'),
                  backgroundColor: getStatusBgColor('cancelled'),
                },
              ]}
            >
              <Text
                style={[
                  styles.statusText,
                  { color: getStatusColor('cancelled') },
                ]}
              >
                {t('orderHistory.cancelled')}
              </Text>
            </View>
          )}
        </View>
        <View style={styles.orderItemPriceContainer}>
          <Text
            style={[
              styles.orderItemPrice,
              isCancelled && styles.orderItemPriceCancelled,
            ]}
          >
            {parseFloat(item.item_grand_total).toFixed(2)}{' '}
            {t('orderHistory.currency')}
          </Text>
          <Image
            source={Images.arrowRight}
            style={[
              styles.orderItemArrow,
              {
                tintColor: colors.textMuted,
                transform: [{ scaleX: isArabic ? -1 : 1 }],
              },
            ]}
            resizeMode="contain"
          />
        </View>
      </TouchableOpacity>
    );
  };

  const canCancelOrder = (order: Order) => {
    const status = (order.tracking_status_text || '').toLowerCase().trim();
    if (!status) return false;

    const nonCancellable = [
      'cancelled',
      'delivered',
      'completed',
      'approved',
      'accepted',
      'processed',
      'processing',
      'ready',
    ];

    return !nonCancellable.some(s => status.includes(s));
  };

  const handleCancelOrder = async (order: Order) => {
    if (!customerId) return;
    setCancellingOrderId(order.id);
    try {
      await cancelOrderMutation({
        order_id: order.id,
        customer_id: customerId,
        cancel_reason: 'Cancelled by user',
      });
      refetch();
    } catch (error) {
      console.error('Error cancelling order:', error);
    } finally {
      setCancellingOrderId(null);
    }
  };

  const promptCancelOrder = (order: Order) => {
    Alert.alert(
      t('orders.cancelConfirmTitle'),
      t('orders.cancelConfirmMessage'),
      [
        {
          text: t('orders.no'),
          style: 'cancel',
        },
        {
          text: t('orders.yesCancel'),
          style: 'destructive',
          onPress: () => handleCancelOrder(order),
        },
      ],
      { cancelable: true },
    );
  };

  const renderOrder = (order: Order) => {
    const total = parseFloat(order.grand_total);
    const statusColor = getStatusColor(order.tracking_status_text);

    return (
      <View key={order.id} style={styles.orderCard}>
        <View style={styles.orderCardHeader}>
          <View style={styles.orderCardHeaderLeft}>
            <Text style={styles.orderCardNumber}>
              {t('orders.order')} #{order.unique_id}
            </Text>
            {order.formatted_date ? (
              <Text style={styles.orderCardDate}>{order.formatted_date}</Text>
            ) : order.created_at ? (
              <Text style={styles.orderCardDate}>
                {new Date(order.created_at).toLocaleDateString('en-US', {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </Text>
            ) : null}
          </View>
          <View
            style={[
              styles.statusBadge,
              {
                borderColor: statusColor,
                backgroundColor: getStatusBgColor(order.tracking_status_text),
              },
            ]}
          >
            <Text style={[styles.statusText, { color: statusColor }]}>
              {order.tracking_status_text}
            </Text>
          </View>
        </View>

        {order.items.map(item =>
          renderOrderItem(item, order.tracking_status_text),
        )}

        <View style={styles.orderTotal}>
          <Text style={styles.orderTotalLabel}>{t('orderHistory.total')}</Text>
          <Text style={styles.orderTotalAmount}>
            {total.toFixed(2)} {t('orderHistory.currency')}
          </Text>
        </View>

        {canCancelOrder(order) && (
          <View style={styles.cancelButtonContainer}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={() => promptCancelOrder(order)}
              disabled={isCancellingOrder && cancellingOrderId === order.id}
              activeOpacity={0.7}
            >
              {isCancellingOrder && cancellingOrderId === order.id ? (
                <ActivityIndicator size="small" color="#FF3B30" />
              ) : (
                <Text style={styles.cancelButtonText}>{t('orders.cancelOrder')}</Text>
              )}
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  if ((isLoading || isRefetching) && !refreshing && allOrders.length === 0) {
    return (
      <View style={[styles.container, styles.centerContent]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle={colors.statusBar}
        backgroundColor={colors.background}
      />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={onBack}
          style={styles.backButton}
          activeOpacity={0.7}
        >
          <Text style={styles.backIcon}>{'<'}</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>{t('orderHistory.title')}</Text>
        <View style={styles.headerRightPlaceholder} />
      </View>

      {/* Orders List */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
      >
        {Object.keys(ordersByDate).length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyStateText}>
              {t('orderHistory.noOrders')}
            </Text>
          </View>
        ) : (
          Object.entries(ordersByDate).map(([date, orders]) => (
            <View key={date} style={styles.dateGroup}>
              <Text style={styles.dateHeader}>{date}</Text>
              {orders.map(order => renderOrder(order))}
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
};

const createStyles = (colors: any, insets: any) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    centerContent: {
      justifyContent: 'center',
      alignItems: 'center',
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: sw(16),
      paddingTop: insets.top + sh(10),
      paddingBottom: sh(16),
      backgroundColor: colors.background,
    },
    backButton: {
      width: sw(40),
      height: sw(40),
      borderRadius: sw(20),
      backgroundColor: colors.card,
      justifyContent: 'center',
      alignItems: 'center',
      shadowColor: '#000',
      shadowOffset: {
        width: 0,
        height: 2,
      },
      shadowOpacity: 0.1,
      shadowRadius: 4,
      elevation: 3,
    },
    backIcon: {
      fontSize: fs(24),
      fontFamily: colors.fontRegular,
      color: colors.text,
    },
    headerTitle: {
      fontSize: fs(18),
      fontFamily: colors.fontSemiBold,
      color: colors.text,
      flex: 1,
      textAlign: 'center',
    },
    headerRightPlaceholder: {
      width: sw(40),
      height: sw(40),
    },
    scrollView: {
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: sw(20),
      paddingBottom: sh(40),
    },
    dateGroup: {
      marginBottom: sh(24),
    },
    dateHeader: {
      fontSize: fs(14),
      fontFamily: colors.fontSemiBold,
      color: colors.text,
      marginBottom: sh(12),
    },
    orderCard: {
      backgroundColor: colors.card,
      borderRadius: sw(12),
      padding: sw(16),
      marginBottom: sh(12),
      shadowColor: '#000',
      shadowOffset: {
        width: 0,
        height: 2,
      },
      shadowOpacity: 0.05,
      shadowRadius: 8,
      elevation: 2,
    },
    orderCardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingBottom: sh(10),
      marginBottom: sh(8),
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    orderCardHeaderLeft: {
      flex: 1,
    },
    orderCardNumber: {
      fontSize: fs(15),
      fontFamily: colors.fontSemiBold,
      color: colors.text,
      marginBottom: sh(2),
    },
    orderCardDate: {
      fontSize: fs(12),
      fontFamily: colors.fontRegular,
      color: colors.textMuted,
    },
    orderItem: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: sh(12),
    },
    orderItemImage: {
      width: sw(60),
      height: sw(60),
      borderRadius: sw(8),
      backgroundColor: colors.surface,
    },
    orderItemDetails: {
      flex: 1,
      marginLeft: sw(12),
    },
    orderItemName: {
      fontSize: fs(14),
      fontFamily: colors.fontMedium,
      color: colors.text,
      marginBottom: sh(4),
    },
    orderItemQuantity: {
      fontSize: fs(12),
      fontFamily: colors.fontRegular,
      color: colors.textMuted,
    },
    statusBadge: {
      paddingHorizontal: sw(12),
      paddingVertical: sh(4),
      borderRadius: sw(12),
      alignSelf: 'flex-start',
      marginTop: sh(4),
    },
    statusText: {
      fontSize: fs(11),
      fontFamily: colors.fontMedium,
    },
    orderItemPriceContainer: {
      alignItems: 'flex-end',
      justifyContent: 'center',
      marginLeft: sw(8),
    },
    orderItemPrice: {
      fontSize: fs(14),
      fontFamily: colors.fontSemiBold,
      color: colors.text,
    },
    orderItemArrow: {
      width: sw(12),
      height: sw(12),
      marginTop: sh(4),
    },
    orderItemPriceCancelled: {
      textDecorationLine: 'line-through',
      color: colors.textMuted,
    },
    orderTotal: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingTop: sh(12),
      marginTop: sh(8),
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    orderTotalLabel: {
      fontSize: fs(14),
      fontFamily: colors.fontSemiBold,
      color: colors.text,
    },
    orderTotalAmount: {
      fontSize: fs(16),
      fontFamily: colors.fontBold,
      color: colors.text,
    },
    cancelButtonContainer: {
      paddingTop: sh(10),
      marginTop: sh(10),
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle,
    },
    cancelButton: {
      backgroundColor: '#FFF1F0',
      borderWidth: 1,
      borderColor: '#FFA39E',
      borderRadius: sw(10),
      paddingVertical: sh(10),
      alignItems: 'center',
      justifyContent: 'center',
    },
    cancelButtonText: {
      fontSize: fs(14),
      color: '#FF4D4F',
      fontFamily: colors.fontSemiBold,
    },
    emptyState: {
      paddingVertical: sh(60),
      alignItems: 'center',
    },
    emptyStateText: {
      fontSize: fs(14),
      fontFamily: colors.fontMedium,
      color: colors.textMuted,
    },
  });

export default OrderHistoryScreen;
