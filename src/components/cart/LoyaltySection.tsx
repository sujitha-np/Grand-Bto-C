import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { fs, sw, sh } from '../../utils/responsive';
import { Images } from '../../assets/images';
import { LoyaltyRedeemData } from '../../services/api/loyalty';

interface LoyaltySectionProps {
  colors: any;
  availablePoints: number;
  loadingPoints?: boolean;
  onRedeem: () => void;
  onRemove: () => void;
  isRedeeming?: boolean;
  isRedeemed: boolean;
  redeemedData?: LoyaltyRedeemData | null;
}

export default function LoyaltySection({
  colors,
  availablePoints,
  loadingPoints,
  onRedeem,
  onRemove,
  isRedeeming,
  isRedeemed,
  redeemedData,
}: LoyaltySectionProps) {
  const { t } = useTranslation();

  return (
    <View style={styles.container}>
      {/* Header Row */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Image
            source={Images.loyality}
            style={[styles.icon, { tintColor: colors.primary }]}
          />
          <Text
            style={[
              styles.title,
              { color: colors.text, fontFamily: colors.fontSemiBold },
            ]}
          >
            {t('checkout.loyaltyPoints', 'Loyalty Points')}
          </Text>
        </View>

        <View
          style={[
            styles.badge,
            {
              backgroundColor: colors.primaryLight || '#FFF8F2',
              borderColor: colors.primary ? `${colors.primary}33` : '#E2D3C7',
            },
          ]}
        >
          {loadingPoints ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Text
              style={[
                styles.badgeText,
                { color: colors.primary, fontFamily: colors.fontSemiBold },
              ]}
            >
              {availablePoints} {t('loyaltyPoints.points', 'Points')}
            </Text>
          )}
        </View>
      </View>

      {/* Main Content */}
      {isRedeemed && redeemedData ? (
        <View style={[styles.redeemedCard, { backgroundColor: '#F0F9F1', borderColor: '#B7E4C7' }]}>
          <View style={styles.redeemedLeft}>
            <View style={styles.checkCircle}>
              <Text style={styles.checkIcon}>✓</Text>
            </View>
            <View style={styles.redeemedInfo}>
              <Text style={[styles.redeemedTitle, { color: '#2D6A4F', fontFamily: colors.fontSemiBold }]}>
                {redeemedData.loyalty_points_redeemed} {t('loyaltyPoints.points', 'Points')} {t('checkout.redeemed', 'Redeemed')}
              </Text>
              <Text style={[styles.redeemedSubtitle, { color: '#40916C', fontFamily: colors.fontRegular }]}>
                {t('checkout.loyaltyDiscount', 'Discount')}: - QAR {redeemedData.loyalty_discount.toFixed(2)}
              </Text>
            </View>
          </View>
          <TouchableOpacity
            style={styles.removeBtn}
            onPress={onRemove}
            activeOpacity={0.7}
          >
            <Text style={[styles.removeText, { fontFamily: colors.fontSemiBold }]}>
              {t('checkout.remove', 'Remove')}
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View
          style={[
            styles.actionRow,
            {
              borderColor: colors.borderSubtle,
              backgroundColor: colors.card,
            },
          ]}
        >
          <View style={styles.infoCol}>
            <Text
              style={[
                styles.redeemHintTitle,
                { color: colors.text, fontFamily: colors.fontMedium },
              ]}
            >
              {availablePoints > 0
                ? t('checkout.redeemPoints', 'Redeem loyalty points')
                : t('checkout.noPointsTitle', 'No points available')}
            </Text>
            <Text
              style={[
                styles.redeemHintSub,
                { color: colors.textMuted, fontFamily: colors.fontRegular },
              ]}
            >
              {availablePoints > 0
                ? t('checkout.redeemHint', 'Get instant discount on this order')
                : t('checkout.noPointsHint', 'Earn points with every completed order')}
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.redeemBtn,
              {
                backgroundColor: availablePoints > 0 ? colors.primary : colors.borderSubtle,
                opacity: isRedeeming ? 0.7 : 1,
              },
            ]}
            onPress={onRedeem}
            disabled={availablePoints <= 0 || isRedeeming || loadingPoints}
            activeOpacity={0.8}
          >
            {isRedeeming ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text
                style={[
                  styles.redeemBtnText,
                  {
                    color: availablePoints > 0 ? '#FFFFFF' : colors.textMuted,
                    fontFamily: colors.fontSemiBold,
                  },
                ]}
              >
                {t('checkout.redeem', 'Redeem')}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {},
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: sh(14),
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: {
    width: sw(20),
    height: sw(20),
    resizeMode: 'contain',
    marginRight: sw(8),
  },
  title: {
    fontSize: fs(16),
  },
  badge: {
    paddingHorizontal: sw(10),
    paddingVertical: sh(4),
    borderRadius: sw(12),
    borderWidth: 1,
    minHeight: sh(24),
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeText: {
    fontSize: fs(12),
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: sw(10),
    paddingHorizontal: sw(14),
    paddingVertical: sh(12),
    minHeight: sh(56),
  },
  infoCol: {
    flex: 1,
    marginRight: sw(10),
  },
  redeemHintTitle: {
    fontSize: fs(14),
    marginBottom: sh(2),
  },
  redeemHintSub: {
    fontSize: fs(12),
  },
  redeemBtn: {
    paddingHorizontal: sw(16),
    paddingVertical: sh(9),
    borderRadius: sw(8),
    minWidth: sw(80),
    alignItems: 'center',
    justifyContent: 'center',
  },
  redeemBtnText: {
    fontSize: fs(14),
  },
  redeemedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: sw(10),
    paddingHorizontal: sw(14),
    paddingVertical: sh(12),
  },
  redeemedLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  checkCircle: {
    width: sw(26),
    height: sw(26),
    borderRadius: sw(13),
    backgroundColor: '#2D6A4F',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: sw(10),
  },
  checkIcon: {
    color: '#FFFFFF',
    fontSize: fs(14),
    fontWeight: '700',
  },
  redeemedInfo: {
    flex: 1,
  },
  redeemedTitle: {
    fontSize: fs(14),
  },
  redeemedSubtitle: {
    fontSize: fs(12),
    marginTop: sh(2),
  },
  removeBtn: {
    paddingHorizontal: sw(12),
    paddingVertical: sh(6),
    borderRadius: sw(6),
    borderWidth: 1,
    borderColor: '#E04141',
  },
  removeText: {
    fontSize: fs(12),
    color: '#E04141',
  },
});
