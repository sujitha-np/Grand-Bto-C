import React, { useMemo } from 'react';
import {
  Image,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import Header from '../components/common/Header';
import { AppImage } from '../components/common';
import { useTheme } from '../hooks/useTheme';
import { NotificationItem } from '../services/api/notification';
import { fs, sh, sw } from '../utils/responsive';
import { getNotificationIcon } from '../utils/notifications';
import {
  formatOrderDateText,
  formatOrderTimeText,
  getOrderDisplayStatus,
  getOrderStatusBgColor,
  getOrderStatusColor,
} from '../utils/orderUtils';

interface NotificationDetailScreenProps {
  notification: NotificationItem;
  onBack: () => void;
}

const NotificationDetailScreen: React.FC<NotificationDetailScreenProps> = ({
  notification,
  onBack,
}) => {
  const { t, i18n } = useTranslation();
  const isArabic = i18n.language?.startsWith('ar');
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(colors, insets), [colors, insets]);

  const order = notification.order;
  const currency = t('orderHistory.currency');

  const displayStatus = order
    ? getOrderDisplayStatus(order.tracking_status_text, isArabic)
    : '';
  const statusColor = order
    ? getOrderStatusColor(order.tracking_status_text || '', colors, isArabic)
    : colors.primary;
  const statusBgColor = order
    ? getOrderStatusBgColor(order.tracking_status_text || '', isArabic)
    : colors.primaryLight || '#FFF8F2';

  const subTotal = parseFloat(order?.sub_total || '0') || 0;
  const discount = parseFloat(order?.discount || '0') || 0;
  const tax = parseFloat(order?.tax || '0') || 0;
  const shippingCharge = parseFloat(order?.shipping_charge || '0') || 0;
  const grandTotal = parseFloat(order?.grand_total || '0') || 0;

  const address = order?.delivery_address;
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

  const createdDisplay =
    notification.created_time ||
    (notification.created_at
      ? formatOrderDateText(notification.created_at)
      : '');

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle={colors.statusBar}
        backgroundColor={colors.background}
      />
      <Header
        title={t('notifications.detailsTitle', 'Notification Details')}
        onBack={onBack}
        containerStyle={styles.headerContainer}
      />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Notification Message Card */}
        <View style={styles.card}>
          <View style={styles.notificationHeader}>
            <View style={styles.iconCircle}>
              <Image
                source={getNotificationIcon(notification.type)}
                style={styles.cardIcon}
                resizeMode="contain"
              />
            </View>
            <View style={styles.notificationMeta}>
              <Text style={styles.notificationTitle}>{notification.title}</Text>
              {Boolean(createdDisplay) && (
                <Text style={styles.notificationTime}>{createdDisplay}</Text>
              )}
            </View>
          </View>
          <Text style={styles.notificationMessage}>{notification.message}</Text>
        </View>

        {order ? (
          <>
            {/* Order Summary Card */}
            <View style={styles.card}>
              <View style={styles.orderHeaderRow}>
                <View style={styles.orderHeaderLeft}>
                  <Text style={styles.orderNumber}>
                    {t('orders.order')} #{order.unique_id}
                  </Text>
                  {Boolean(order.order_date) && (
                    <Text style={styles.orderDate}>
                      {formatOrderDateText(order.order_date)}
                      {formatOrderTimeText(order.order_date)
                        ? ` • ${formatOrderTimeText(order.order_date)}`
                        : ''}
                    </Text>
                  )}
                </View>
                {Boolean(displayStatus) && (
                  <View
                    style={[
                      styles.statusBadge,
                      {
                        borderColor: statusColor,
                        backgroundColor: statusBgColor,
                      },
                    ]}
                  >
                    <Text style={[styles.statusText, { color: statusColor }]}>
                      {displayStatus}
                    </Text>
                  </View>
                )}
              </View>

              {Boolean(order.delivery_date) && (
                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>
                    {t('orderHistory.deliveryDate')}
                  </Text>
                  <Text style={styles.metaValue}>
                    {formatOrderDateText(order.delivery_date)}
                  </Text>
                </View>
              )}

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
            {Array.isArray(order.items) && order.items.length > 0 && (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>
                  {t('orderHistory.orderItems')}
                </Text>
                {order.items.map((item, idx) => {
                  const isLast = idx === order.items.length - 1;
                  return (
                    <View
                      key={item.id}
                      style={[
                        styles.orderItem,
                        !isLast && styles.orderItemBorder,
                      ]}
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
                      </View>
                      <View style={styles.orderItemPriceContainer}>
                        <Text style={styles.orderItemPrice}>
                          {parseFloat(item.item_grand_total || '0').toFixed(2)}{' '}
                          {currency}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}

            {/* Delivery Address */}
            {address && (
              <View style={styles.card}>
                <Text style={styles.sectionTitle}>
                  {t('orderHistory.deliveryAddress')}
                </Text>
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
                          {(
                            address.address_type ||
                            address.type ||
                            ''
                          ).toUpperCase()}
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
              </View>
            )}

            {/* Payment Summary */}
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
                </Text>
                <Text
                  style={[
                    styles.summaryValue,
                    discount > 0 && styles.discountText,
                  ]}
                >
                  {discount > 0 ? '-' : ''}
                  {discount.toFixed(2)} {currency}
                </Text>
              </View>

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
                  <Text style={styles.summaryLabel}>
                    {t('orderHistory.tax')}
                  </Text>
                  <Text style={styles.summaryValue}>
                    {tax.toFixed(2)} {currency}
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
          </>
        ) : null}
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
    headerContainer: {
      backgroundColor: colors.background,
      paddingTop: insets.top + sh(12),
      paddingBottom: sh(16),
    },
    scrollView: {
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: sw(20),
      paddingTop: sh(12),
      paddingBottom: insets.bottom + sh(32),
    },
    card: {
      backgroundColor: colors.card,
      borderRadius: sw(14),
      padding: sw(16),
      marginBottom: sh(14),
      borderWidth: 1,
      borderColor: colors.borderSubtle || '#EEEEEE',
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.04,
      shadowRadius: 6,
      elevation: 2,
    },
    notificationHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: sw(12),
      marginBottom: sh(12),
    },
    iconCircle: {
      width: sw(44),
      height: sw(44),
      borderRadius: sw(22),
      backgroundColor: '#FFE9D5',
      justifyContent: 'center',
      alignItems: 'center',
    },
    cardIcon: {
      width: sw(22),
      height: sw(22),
      tintColor: colors.primary,
    },
    notificationMeta: {
      flex: 1,
    },
    notificationTitle: {
      fontSize: fs(16),
      fontFamily: colors.fontBold,
      color: colors.text,
      marginBottom: sh(2),
    },
    notificationTime: {
      fontSize: fs(12),
      fontFamily: colors.fontMedium,
      color: colors.textMuted || '#888888',
    },
    notificationMessage: {
      fontSize: fs(14),
      fontFamily: colors.fontRegular,
      color: colors.textSecondary,
      lineHeight: fs(21),
    },
    orderHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      marginBottom: sh(10),
    },
    orderHeaderLeft: {
      flex: 1,
      marginRight: sw(8),
    },
    orderNumber: {
      fontSize: fs(15),
      fontFamily: colors.fontSemiBold,
      color: colors.text,
      marginBottom: sh(3),
    },
    orderDate: {
      fontSize: fs(12),
      fontFamily: colors.fontRegular,
      color: colors.textMuted,
    },
    statusBadge: {
      paddingHorizontal: sw(10),
      paddingVertical: sh(4),
      borderRadius: sw(12),
      borderWidth: 0.5,
    },
    statusText: {
      fontSize: fs(12),
      fontFamily: colors.fontMedium,
    },
    metaRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingTop: sh(8),
      borderTopWidth: 1,
      borderTopColor: colors.borderSubtle || '#F0F0F0',
      marginTop: sh(8),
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
      marginBottom: sh(12),
    },
    orderItem: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: sh(10),
    },
    orderItemBorder: {
      borderBottomWidth: 1,
      borderBottomColor: colors.borderSubtle || '#F0F0F0',
    },
    orderItemImage: {
      width: sw(56),
      height: sw(56),
      borderRadius: sw(8),
      backgroundColor: colors.surface || '#F5F5F5',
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
    orderItemPriceContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: sw(6),
      marginLeft: sw(8),
    },
    orderItemPrice: {
      fontSize: fs(13),
      fontFamily: colors.fontSemiBold,
      color: colors.text,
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
      backgroundColor: '#FFF3E0',
      paddingHorizontal: sw(8),
      paddingVertical: sh(2),
      borderRadius: sw(6),
    },
    addressTypeText: {
      fontSize: fs(10),
      fontFamily: colors.fontMedium,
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
      color: colors.textSecondary,
      lineHeight: fs(18),
    },
    addressDirections: {
      fontSize: fs(12),
      fontFamily: colors.fontRegular,
      color: colors.textMuted,
      marginTop: sh(2),
    },
    summaryRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: sh(8),
    },
    summaryLabel: {
      fontSize: fs(13),
      fontFamily: colors.fontRegular,
      color: colors.textSecondary,
    },
    summaryValue: {
      fontSize: fs(13),
      fontFamily: colors.fontMedium,
      color: colors.text,
    },
    discountText: {
      color: '#4CD964',
    },
    totalDivider: {
      height: 1,
      backgroundColor: colors.borderSubtle || '#EEEEEE',
      marginVertical: sh(8),
    },
    totalRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    totalLabel: {
      fontSize: fs(15),
      fontFamily: colors.fontBold,
      color: colors.text,
    },
    totalValue: {
      fontSize: fs(16),
      fontFamily: colors.fontBold,
      color: colors.primary,
    },
  });

export default NotificationDetailScreen;
