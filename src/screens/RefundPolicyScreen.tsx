import React, { useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  StatusBar,
  I18nManager,
  ActivityIndicator,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../hooks/useTheme';
import { fs, sw, sh } from '../utils/responsive';
import Header from '../components/common/Header';
import PolicyContent from '../components/common/PolicyContent';
import { useRefundPolicy } from '../hooks/queries';

interface RefundPolicyScreenProps {
  onBack: () => void;
}

function RefundPolicyScreen({ onBack }: RefundPolicyScreenProps) {
  const insets = useSafeAreaInsets();
  const { t, i18n } = useTranslation();
  const colors = useTheme();
  const isArabic = i18n.language?.startsWith('ar') || I18nManager.isRTL;
  const styles = useMemo(
    () => createStyles(colors, insets, isArabic),
    [colors, insets, isArabic],
  );

  const {
    data: refundResponse,
    isLoading,
    isError,
    refetch,
    isRefetching,
  } = useRefundPolicy();

  const rawData: any = refundResponse?.data ?? refundResponse;
  const refundData = (Array.isArray(rawData) ? rawData[0] : rawData) || {};

  const enContent =
    refundData?.refund_policy_en || refundData?.refund_en || '';
  const arContent =
    refundData?.refund_policy_ar || refundData?.refund_ar || '';

  // Select content according to active language (Arabic vs English) with fallback
  const rawContent = isArabic
    ? arContent || enContent || ''
    : enContent || arContent || '';

  const hasContent = Boolean(rawContent && rawContent.trim());

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle={colors.statusBar}
        backgroundColor={colors.background}
      />

      <Header
        title={t('account.refundPolicy', 'Refund Policy')}
        onBack={onBack}
      />

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : isError ? (
        <View style={styles.stateContainer}>
          <Text style={styles.errorText}>
            {isArabic
              ? 'حدث خطأ أثناء تحميل البيانات'
              : 'Failed to load Refund Policy'}
          </Text>
          <TouchableOpacity
            style={styles.retryButton}
            activeOpacity={0.7}
            onPress={() => refetch()}
          >
            <Text style={styles.retryButtonText}>
              {isArabic ? 'إعادة المحاولة' : 'Try Again'}
            </Text>
          </TouchableOpacity>
        </View>
      ) : !hasContent ? (
        <View style={styles.stateContainer}>
          <Text style={styles.emptyText}>
            {isArabic ? 'لا توجد معلومات متاحة' : 'No information available'}
          </Text>
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          }
        >
          <PolicyContent content={rawContent} isArabic={isArabic} />
        </ScrollView>
      )}
    </View>
  );
}

const createStyles = (colors: any, insets: any, isArabic: boolean) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
      paddingTop: insets.top,
    },
    loadingContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
    },
    stateContainer: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: sw(24),
    },
    errorText: {
      fontSize: fs(14),
      fontFamily: colors.fontMedium || 'Manrope-Medium',
      color: colors.textMuted || '#888888',
      textAlign: 'center',
      marginBottom: sh(16),
      writingDirection: isArabic ? 'rtl' : 'ltr',
    },
    emptyText: {
      fontSize: fs(14),
      fontFamily: colors.fontMedium || 'Manrope-Medium',
      color: colors.textMuted || '#888888',
      textAlign: 'center',
      writingDirection: isArabic ? 'rtl' : 'ltr',
    },
    retryButton: {
      backgroundColor: colors.primary,
      paddingHorizontal: sw(24),
      paddingVertical: sh(10),
      borderRadius: sw(20),
    },
    retryButtonText: {
      fontSize: fs(14),
      fontFamily: colors.fontSemiBold || 'Manrope-SemiBold',
      color: '#FFFFFF',
    },
    scrollContent: {
      paddingHorizontal: sw(20),
      paddingTop: sh(16),
      paddingBottom: insets.bottom + sh(24),
    },
  });

export default RefundPolicyScreen;
