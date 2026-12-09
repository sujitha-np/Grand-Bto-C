import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../hooks/useTheme';
import { fs, sh, sw } from '../utils/responsive';
import { Order, OrderItem } from '../services/api/order';
import { Product } from '../services/api/product';
import { useCancelOrder, useOrderHistory, useProducts } from '../hooks/queries';
import { AppImage } from '../components/common';
import { Images } from '../assets/images';
import { getFullImageUrl } from '../utils/imagePrefetch';
import {
  buildProductFromOrderItem,
  canCancelOrder,
  formatOrderDateText,
  formatOrderTimeText,
  getOrderDisplayStatus,
  getOrderStatusBgColor,
  getOrderStatusColor,
} from '../utils/orderUtils';

interface OrderHistoryDetailScreenProps {
  order: Order;
  customerId?: string;
  onBack: () => void;
  onShowProductDetail?: (product: Product) => void;
}

const OrderHistoryDetailScreen: React.FC<OrderHistoryDetailScreenProps> = ({
  order: initialOrder,
  customerId: propCustomerId,
  onBack,
  onShowProductDetail,
}) => {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language?.startsWith('ar');
  const colors = useTheme();
  const insets = useSafeAreaInsets();

  const [customerId, setCustomerId] = useState<string | undefined>(
    propCustomerId || undefined,
  );
  const [cancelledLocally, setCancelledLocally] = useState(false);
  const [previewImageVisible, setPreviewImageVisible] = useState(false);

  const { mutateAsync: cancelOrderMutation, isPending: isCancelling } =
    useCancelOrder();
  const { data: allProductsData } = useProducts();
  const { data: allOrdersResponse } = useOrderHistory(customerId);

  useEffect(() => {
    if (propCustomerId) {
      setCustomerId(propCustomerId);
      return;
    }
    AsyncStorage.getItem('customerId')
      .then(id => {
        if (id) setCustomerId(id);
      })
      .catch(() => {});
  }, [propCustomerId]);

  // Prefer fresher order data from query cache if available
  const order: Order = useMemo(() => {
    const list = allOrdersResponse?.data?.orders || [];
    const matched = list.find(
      o =>
        o.id === initialOrder.id ||
        String(o.id) === String(initialOrder.id) ||
        (initialOrder.unique_id && o.unique_id === initialOrder.unique_id),
    );
    const resolved = matched || initialOrder;
    if (cancelledLocally) {
      return { ...resolved, tracking_status_text: 'Cancelled' };
    }
    return resolved;
  }, [allOrdersResponse, initialOrder, cancelledLocally]);

  const styles = useMemo(() => createStyles(colors, insets), [colors, insets]);

  const currency = t('orderHistory.currency');
  const displayStatus = getOrderDisplayStatus(
    order.tracking_status_text,
    isArabic,
  );
  const statusColor = getOrderStatusColor(
    order.tracking_status_text || '',
    colors,
    isArabic,
  );
  const statusBgColor = getOrderStatusBgColor(
    order.tracking_status_text || '',
    isArabic,
  );
  const isCancelled = displayStatus.toLowerCase() === 'cancelled';

  const subTotal = parseFloat(order.sub_total || '0') || 0;
  const discount = parseFloat(order.discount || '0') || 0;
  const loyaltyDiscount = parseFloat(order.loyalty_discount || '0') || 0;
  const loyaltyPointsRedeemed = Number(order.loyalty_points_redeemed || 0);
  const tax = parseFloat(order.tax || '0') || 0;
  const shippingCharge = parseFloat(order.shipping_charge || '0') || 0;
  const allowanceAmount =
    order.allowance_amount != null
      ? parseFloat(String(order.allowance_amount)) || 0
      : 0;
  const grandTotal = parseFloat(order.grand_total || '0') || 0;

  const address = order.delivery_address;
  const addressParts = useMemo(() => {
    if (!address) return [];
    const parts: string[] = [];
    if (address.zone) parts.push(`${t('orderHistory.zone')}: ${address.zone}`);
    if (address.street) {
      parts.push(`${t('orderHistory.street')}: ${address.street}`);
    }
    if (address.building) {
      parts.push(`${t('orderHistory.building')}: ${address.building}`);
    }
    if (address.floor) {
      parts.push(`${t('orderHistory.floor')}: ${address.floor}`);
    }
    if (address.apartment) {
      parts.push(`${t('orderHistory.apartment')}: ${address.apartment}`);
    }
    return parts;
  }, [address, t]);

  const specialRequestText = order.special_requests?.trim() || '';
  const specialRequestImageUrl = getFullImageUrl(order.special_request_image);
  const hasSpecialRequest = Boolean(specialRequestText || specialRequestImageUrl);

  const handleItemPress = (item: OrderItem) => {
    if (!onShowProductDetail) return;
    const product = buildProductFromOrderItem(item, allProductsData);
    if (product) {
      onShowProductDetail(product);
    }
  };

  const handleCancelOrder = async () => {
    if (!customerId) return;
    try {
      await cancelOrderMutation({
        order_id: order.id,
        customer_id: customerId,
        cancel_reason: 'Cancelled by user',
      });
      setCancelledLocally(true);
    } catch (error) {
      console.error('Error cancelling order:', error);
    }
  };

  const promptCancelOrder = () => {
    Alert.alert(
      t('orders.cancelConfirmTitle'),
      t('orders.cancelConfirmMessage'),
      [
        { text: t('orders.no'), style: 'cancel' },
        {
          text: t('orders.yesCancel'),
          style: 'destructive',
          onPress: handleCancelOrder,
        },
      ],
      { cancelable: true },
    );
  };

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
        <Text style={styles.headerTitle}>{t('orderHistory.detailsTitle')}</Text>
        <View style={styles.headerRightPlaceholder} />
      </View>

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Order Header Info Card */}
        <View style={styles.card}>
          <View style={styles.orderHeaderRow}>
            <View style={styles.orderHeaderLeft}>
              <Text style={styles.orderNumber}>
                {t('orders.order')} #{order.unique_id}
              </Text>
              <Text style={styles.orderDate}>
                {order.formatted_date || formatOrderDateText(order.created_at)}
              </Text>
            </View>
            <View
              style={[
                styles.statusBadge,
                { borderColor: statusColor, backgroundColor: statusBgColor },
              ]}
            >
              <Text style={[styles.statusText, { color: statusColor }]}>
                {displayStatus}
              </Text>
            </View>
          </View>

          {(order.order_date || order.delivery_date) && (() => {
            const deliverySource = order.order_date || order.delivery_date;
            const deliveryTime =
              formatOrderTimeText(order.order_date) ||
              formatOrderTimeText(order.delivery_date);
            return (
              <>
                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>
                    {t('orderHistory.deliveryDate')}
                  </Text>
                  <Text style={styles.metaValue}>
                    {formatOrderDateText(deliverySource)}
                  </Text>
                </View>
                {Boolean(deliveryTime) && (
                  <View style={styles.metaRow}>
                    <Text style={styles.metaLabel}>
                      {t('orderHistory.deliveryTime')}
                    </Text>
                    <Text style={styles.metaValue}>{deliveryTime}</Text>
                  </View>
                )}
              </>
            );
          })()}

          {Boolean(order.payment_mode) && (
            <View style={styles.metaRow}>
              <Text style={styles.metaLabel}>
                {t('orderHistory.paymentMethod')}
              </Text>
              <Text style={styles.metaValue}>{order.payment_mode}</Text>
            </View>
          )}
        </View>

        {/* Order Items */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            {t('orderHistory.orderItems')}
          </Text>
          {(order.items || []).map((item, idx) => {
            const itemDiscount = parseFloat(item.item_discount || '0') || 0;
            const isLast = idx === (order.items?.length || 0) - 1;
            return (
              <TouchableOpacity
                key={item.id}
                style={[styles.orderItem, !isLast && styles.orderItemBorder]}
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
                  <Text style={styles.orderItemQuantity}>
                    x{item.item_quantity}
                    {item.item_unit ? ` (${item.item_unit})` : ''}
                  </Text>
                  {itemDiscount > 0 && (
                    <Text style={styles.itemDiscountText}>
                      {t('orderHistory.discount')}: -{itemDiscount.toFixed(2)}{' '}
                      {currency}
                    </Text>
                  )}
                </View>
                <View style={styles.orderItemPriceContainer}>
                  <Text
                    style={[
                      styles.orderItemPrice,
                      isCancelled && styles.orderItemPriceCancelled,
                    ]}
                  >
                    {parseFloat(item.item_grand_total || '0').toFixed(2)}{' '}
                    {currency}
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
          })}
        </View>

        {/* Delivery Address */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            {t('orderHistory.deliveryAddress')}
          </Text>
          {address ? (
            <View style={styles.addressBody}>
              <View style={styles.addressHeaderRow}>
                {Boolean(address.address_label) && (
                  <Text style={styles.addressLabel}>
                    {address.address_label}
                  </Text>
                )}
                {Boolean(address.address_type || address.type) && (
                  <View style={styles.addressTypeBadge}>
                    <Text style={styles.addressTypeText}>
                      {(address.address_type || address.type || '').toUpperCase()}
                    </Text>
                  </View>
                )}
              </View>
              {Boolean(address.name) && (
                <Text style={styles.addressName}>{address.name}</Text>
              )}
              {Boolean(address.phone) && (
                <Text style={styles.addressSubText}>{address.phone}</Text>
              )}
              {addressParts.length > 0 && (
                <Text style={styles.addressSubText}>
                  {addressParts.join(', ')}
                </Text>
              )}
              {Boolean(address.additional_directions) && (
                <Text style={styles.addressDirections}>
                  {address.additional_directions}
                </Text>
              )}
            </View>
          ) : (
            <Text style={styles.emptySectionText}>
              {t('orderHistory.noAddress')}
            </Text>
          )}
        </View>

        {/* Special Request */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            {t('orderHistory.specialRequest')}
          </Text>
          {hasSpecialRequest ? (
            <View style={styles.specialRequestBody}>
              {Boolean(specialRequestText) && (
                <Text style={styles.specialRequestText}>
                  {specialRequestText}
                </Text>
              )}
              {Boolean(specialRequestImageUrl) && (
                <TouchableOpacity
                  activeOpacity={0.85}
                  onPress={() => setPreviewImageVisible(true)}
                  style={styles.specialRequestImageWrapper}
                >
                  <AppImage
                    uri={specialRequestImageUrl}
                    style={styles.specialRequestImage}
                    resizeMode="cover"
                    showLoader
                  />
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <Text style={styles.emptySectionText}>
              {t('orderHistory.noSpecialRequest')}
            </Text>
          )}
        </View>

        {/* Payment & Discount Summary */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            {t('orderHistory.paymentSummary')}
          </Text>

          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>
              {t('orderHistory.subtotal')}
            </Text>
            <Text style={styles.summaryValue}>
              {subTotal.toFixed(2)} {currency}
            </Text>
          </View>

          <View style={styles.summaryRow}>
            <Text
              style={[
                styles.summaryLabel,
                discount > 0 && styles.discountText,
              ]}
            >
              {t('orderHistory.discount')}
              {order.promo_code ? ` (${order.promo_code})` : ''}
            </Text>
            <Text
              style={[
                styles.summaryValue,
                discount > 0 && styles.discountText,
              ]}
            >
              {discount > 0 ? `-` : ''}
              {discount.toFixed(2)} {currency}
            </Text>
          </View>

          {(loyaltyDiscount > 0 || loyaltyPointsRedeemed > 0) && (
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, styles.discountText]}>
                {t('orderHistory.loyaltyDiscount')}
                {loyaltyPointsRedeemed > 0
                  ? ` (${loyaltyPointsRedeemed} ${t('orderHistory.points')})`
                  : ''}
              </Text>
              <Text style={[styles.summaryValue, styles.discountText]}>
                -{loyaltyDiscount.toFixed(2)} {currency}
              </Text>
            </View>
          )}

          {shippingCharge > 0 && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>
                {t('orderHistory.deliveryCharge')}
              </Text>
              <Text style={styles.summaryValue}>
                {shippingCharge.toFixed(2)} {currency}
              </Text>
            </View>
          )}

          {tax > 0 && (
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>{t('orderHistory.tax')}</Text>
              <Text style={styles.summaryValue}>
                {tax.toFixed(2)} {currency}
              </Text>
            </View>
          )}

          {allowanceAmount > 0 && (
            <View style={styles.summaryRow}>
              <Text style={[styles.summaryLabel, styles.discountText]}>
                {t('orderHistory.allowance')}
              </Text>
              <Text style={[styles.summaryValue, styles.discountText]}>
                -{allowanceAmount.toFixed(2)} {currency}
              </Text>
            </View>
          )}

          <View style={styles.totalDivider} />

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>{t('orderHistory.total')}</Text>
            <Text style={styles.totalValue}>
              {grandTotal.toFixed(2)} {currency}
            </Text>
          </View>
        </View>

        {/* Cancel Button */}
        {canCancelOrder(order) && (
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={promptCancelOrder}
            disabled={isCancelling}
            activeOpacity={0.7}
          >
            {isCancelling ? (
              <ActivityIndicator size="small" color="#FF3B30" />
            ) : (
              <Text style={styles.cancelButtonText}>
                {t('orders.cancelOrder')}
              </Text>
            )}
          </TouchableOpacity>
        )}
      </ScrollView>

      {/* Special Request Full Image Preview Modal */}
      {Boolean(specialRequestImageUrl) && (
        <Modal
          visible={previewImageVisible}
          transparent
          animationType="fade"
          onRequestClose={() => setPreviewImageVisible(false)}
        >
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => setPreviewImageVisible(false)}
          >
            <Image
              source={{ uri: specialRequestImageUrl! }}
              style={styles.modalImage}
              resizeMode="contain"
            />
          </TouchableOpacity>
        </Modal>
      )}
    </View>
  );
};

const createStyles = (colors: any, insets: any) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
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
      shadowOffset: { width: 0, height: 2 },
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
      paddingBottom: insets.bottom + sh(32),
    },
    card: {
      backgroundColor: colors.card,
      borderRadius: sw(12),
      padding: sw(16),
      marginBottom: sh(14),
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 8,
      elevation: 2,
    },
    orderHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      paddingBottom: sh(12),
      marginBottom: sh(10),
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    orderHeaderLeft: {
      flex: 1,
      marginRight: sw(8),
    },
    orderNumber: {
      fontSize: fs(16),
      fontFamily: colors.fontSemiBold,
      color: colors.text,
      marginBottom: sh(2),
    },
    orderDate: {
      fontSize: fs(12),
      fontFamily: colors.fontRegular,
      color: colors.textMuted,
    },
    statusBadge: {
      paddingHorizontal: sw(12),
      paddingVertical: sh(4),
      borderRadius: sw(12),
      borderWidth: 0.5,
    },
    statusText: {
      fontSize: fs(11),
      fontFamily: colors.fontMedium,
    },
    metaRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: sh(4),
    },
    metaLabel: {
      fontSize: fs(13),
      fontFamily: colors.fontRegular,
      color: colors.textMuted,
    },
    metaValue: {
      fontSize: fs(13),
      fontFamily: colors.fontMedium,
      color: colors.text,
    },
    sectionTitle: {
      fontSize: fs(15),
      fontFamily: colors.fontSemiBold,
      color: colors.text,
      marginBottom: sh(10),
    },
    orderItem: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: sh(10),
    },
    orderItemBorder: {
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle,
    },
    orderItemImage: {
      width: sw(56),
      height: sw(56),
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
      marginBottom: sh(3),
    },
    orderItemQuantity: {
      fontSize: fs(12),
      fontFamily: colors.fontRegular,
      color: colors.textMuted,
    },
    itemDiscountText: {
      fontSize: fs(11),
      fontFamily: colors.fontMedium,
      color: '#2E7D32',
      marginTop: sh(2),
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
    orderItemPriceCancelled: {
      textDecorationLine: 'line-through',
      color: colors.textMuted,
    },
    orderItemArrow: {
      width: sw(12),
      height: sw(12),
      marginTop: sh(4),
    },
    addressBody: {
      gap: sh(4),
    },
    addressHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: sw(8),
      marginBottom: sh(2),
    },
    addressLabel: {
      fontSize: fs(14),
      fontFamily: colors.fontSemiBold,
      color: colors.text,
    },
    addressTypeBadge: {
      paddingHorizontal: sw(8),
      paddingVertical: sh(2),
      borderRadius: sw(6),
      backgroundColor: colors.primary + '15',
    },
    addressTypeText: {
      fontSize: fs(10),
      fontFamily: colors.fontSemiBold,
      color: colors.primary,
    },
    addressName: {
      fontSize: fs(13),
      fontFamily: colors.fontMedium,
      color: colors.text,
    },
    addressSubText: {
      fontSize: fs(13),
      fontFamily: colors.fontRegular,
      color: colors.textMuted,
      lineHeight: fs(19),
    },
    addressDirections: {
      fontSize: fs(12),
      fontFamily: colors.fontRegular,
      color: colors.textMuted,
      marginTop: sh(2),
    },
    emptySectionText: {
      fontSize: fs(13),
      fontFamily: colors.fontRegular,
      color: colors.textMuted,
    },
    specialRequestBody: {
      gap: sh(10),
    },
    specialRequestText: {
      fontSize: fs(13),
      fontFamily: colors.fontRegular,
      color: colors.text,
      lineHeight: fs(20),
    },
    specialRequestImageWrapper: {
      alignSelf: 'flex-start',
      borderRadius: sw(10),
      overflow: 'hidden',
    },
    specialRequestImage: {
      width: sw(120),
      height: sw(120),
      borderRadius: sw(10),
    },
    summaryRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: sh(5),
    },
    summaryLabel: {
      fontSize: fs(13),
      fontFamily: colors.fontRegular,
      color: colors.textMuted,
    },
    summaryValue: {
      fontSize: fs(13),
      fontFamily: colors.fontMedium,
      color: colors.text,
    },
    discountText: {
      color: '#2E7D32',
    },
    totalDivider: {
      height: 1,
      backgroundColor: colors.borderSubtle,
      marginVertical: sh(10),
    },
    totalRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    totalLabel: {
      fontSize: fs(15),
      fontFamily: colors.fontSemiBold,
      color: colors.text,
    },
    totalValue: {
      fontSize: fs(17),
      fontFamily: colors.fontBold,
      color: colors.primary,
    },
    cancelButton: {
      backgroundColor: '#FFF1F0',
      borderWidth: 1,
      borderColor: '#FFA39E',
      borderRadius: sw(12),
      paddingVertical: sh(12),
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: sh(4),
    },
    cancelButtonText: {
      fontSize: fs(14),
      color: '#FF4D4F',
      fontFamily: colors.fontSemiBold,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.85)',
      justifyContent: 'center',
      alignItems: 'center',
      padding: sw(20),
    },
    modalImage: {
      width: '100%',
      height: '80%',
    },
  });

export default OrderHistoryDetailScreen;
