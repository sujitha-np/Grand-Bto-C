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
import { useCancellationPolicy } from '../hooks/queries';

interface CancellationPolicyScreenProps {
  onBack: () => void;
}

const decodeHtmlEntities = (text: string): string => {
  return text
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&#39;/gi, "'")
    .replace(/&#039;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&ldquo;/gi, '“')
    .replace(/&rdquo;/gi, '”')
    .replace(/&lsquo;/gi, '‘')
    .replace(/&rsquo;/gi, '’')
    .replace(/&ndash;/gi, '–')
    .replace(/&mdash;/gi, '—')
    .replace(/&hellip;/gi, '…')
    .replace(/&#(\d+);/g, (_, dec) => {
      try {
        return String.fromCharCode(parseInt(dec, 10));
      } catch {
        return _;
      }
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      try {
        return String.fromCharCode(parseInt(hex, 16));
      } catch {
        return _;
      }
    });
};

const parseParagraphs = (htmlOrText?: string | null): string[] => {
  if (!htmlOrText || typeof htmlOrText !== 'string') return [];

  const trimmed = htmlOrText.trim();
  if (!trimmed) return [];

  // If content contains HTML tags (e.g. <p>...</p>, <br>, <div>...</div>)
  if (/<[a-z][\s\S]*>/i.test(trimmed)) {
    const normalized = trimmed
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p>/gi, '\n\n')
      .replace(/<\/div>/gi, '\n\n')
      .replace(/<\/h[1-6]>/gi, '\n\n')
      .replace(/<\/li>/gi, '\n');

    const rawParagraphs = normalized.split(/\n+/);

    return rawParagraphs
      .map(p => {
        const stripped = p.replace(/<[^>]+>/g, '');
        const decoded = decodeHtmlEntities(stripped);
        return decoded.trim();
      })
      .filter(p => p.length > 0 && p !== '&nbsp;');
  }

  // If plain text, split by newlines
  return trimmed
    .split(/\n\s*\n/)
    .map(p => decodeHtmlEntities(p).trim())
    .filter(p => p.length > 0);
};

function CancellationPolicyScreen({ onBack }: CancellationPolicyScreenProps) {
  const insets = useSafeAreaInsets();
  const { t, i18n } = useTranslation();
  const colors = useTheme();
  const isArabic = i18n.language?.startsWith('ar') || I18nManager.isRTL;
  const styles = useMemo(
    () => createStyles(colors, insets, isArabic),
    [colors, insets, isArabic],
  );

  const {
    data: cancellationResponse,
    isLoading,
    isError,
    refetch,
    isRefetching,
  } = useCancellationPolicy();

  const rawData: any = cancellationResponse?.data ?? cancellationResponse;
  const cancellationData =
    (Array.isArray(rawData) ? rawData[0] : rawData) || {};

  const enContent =
    cancellationData?.cancellation_policy_en ||
    cancellationData?.cancellation_en ||
    '';
  const arContent =
    cancellationData?.cancellation_policy_ar ||
    cancellationData?.cancellation_ar ||
    '';

  // Select content according to active language (Arabic vs English) with fallback
  const rawContent = isArabic
    ? arContent || enContent || ''
    : enContent || arContent || '';

  const paragraphs = useMemo(
    () => parseParagraphs(rawContent),
    [rawContent],
  );

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle={colors.statusBar}
        backgroundColor={colors.background}
      />

      <Header
        title={t('account.cancellationPolicy', 'Cancellation Policy')}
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
              : 'Failed to load Cancellation Policy'}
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
      ) : paragraphs.length === 0 ? (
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
          {paragraphs.map((paragraph, index) => (
            <Text key={index} style={styles.paragraph}>
              {paragraph}
            </Text>
          ))}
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
    paragraph: {
      fontSize: fs(14),
      fontFamily: colors.fontRegular || 'Manrope-Regular',
      color: colors.text,
      lineHeight: fs(24),
      textAlign: isArabic ? 'right' : 'left',
      writingDirection: isArabic ? 'rtl' : 'ltr',
      marginBottom: sh(16),
    },
  });

export default CancellationPolicyScreen;
