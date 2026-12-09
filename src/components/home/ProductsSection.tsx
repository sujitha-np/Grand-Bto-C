import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  ActivityIndicator,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../../hooks/useTheme';
import { fs, sw, sh } from '../../utils/responsive';
import { Product } from '../../services/api/product';
import {
  useWishlist,
  useAddToWishlist,
  useRemoveFromWishlist,
  useCart,
} from '../../hooks/queries';
import { getCachedCustomerId } from '../../utils/authStorage';
import { formatPreparationTime } from '../../utils/preparationTime';
import { AppImage } from '../common';

import { Images } from '../../assets/images';

export interface ProductCardProps {
  product: Product;
  isInWishlist: boolean;
  inCart: boolean;
  isArabic: boolean;
  unavailableLabel: string;
  viewInCartLabel: string;
  onProductPress?: (product: Product) => void;
  onAddPress?: (product: Product) => void;
  onShowCart?: () => void;
  onWishlistToggle: (productId: number) => void;
}

export const ProductCard = React.memo(
  ({
    product,
    isInWishlist,
    inCart,
    isArabic,
    unavailableLabel,
    viewInCartLabel,
    onProductPress,
    onAddPress,
    onShowCart,
    onWishlistToggle,
  }: ProductCardProps) => {
    const colors = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const isOutOrInactive =
      product.status === 0 || product.product_status === 0;
    const disabled = isOutOrInactive;

    const hasOffer =
      product.offer != null &&
      product.offer.offer_price != null &&
      product.offer.offer_price !== '';

    let priceContent: React.ReactNode;
    if (hasOffer) {
      const offerPrice = product.offer!.offer_price;
      const originalPrice = product.price;
      const isDiscounted = parseFloat(offerPrice) < parseFloat(originalPrice);
      if (isDiscounted) {
        priceContent = (
          <>
            <Text
              style={[
                styles.productPrice,
                disabled && styles.productPriceDisabled,
              ]}
            >
              {parseFloat(offerPrice).toFixed(2).replace(/\.00$/, '')} QAR
            </Text>
            <Text style={styles.originalPrice}>
              {parseFloat(originalPrice).toFixed(2).replace(/\.00$/, '')} QAR
            </Text>
          </>
        );
      } else {
        priceContent = (
          <Text
            style={[
              styles.productPrice,
              disabled && styles.productPriceDisabled,
            ]}
          >
            {parseFloat(offerPrice).toFixed(2).replace(/\.00$/, '')} QAR
          </Text>
        );
      }
    } else {
      priceContent = (
        <Text
          style={[styles.productPrice, disabled && styles.productPriceDisabled]}
        >
          {parseFloat(product.price).toFixed(2).replace(/\.00$/, '')} QAR
        </Text>
      );
    }

    return (
      <TouchableOpacity
        style={[styles.productCard, disabled && styles.productCardDisabled]}
        activeOpacity={disabled ? 0.95 : 0.8}
        disabled={isOutOrInactive}
        onPress={() => {
          if (isOutOrInactive) {
            return;
          }
          onProductPress?.(product);
        }}
      >
        <View style={styles.imageWrapper}>
          <AppImage
            uri={product.image}
            style={[
              styles.productImage,
              disabled && styles.productImageDisabled,
            ]}
            resizeMode="cover"
          />
          {disabled && (
            <View style={styles.closedImageOverlay}>
              <View style={styles.closedOverlayTag}>
                <Text style={styles.closedOverlayTagText}>
                  {unavailableLabel}
                </Text>
              </View>
            </View>
          )}
          <TouchableOpacity
            style={styles.heartIconBtn}
            onPress={() => onWishlistToggle(product.id)}
            activeOpacity={0.7}
          >
            <Image
              source={isInWishlist ? Images.heartFilled : Images.heart}
              style={[
                styles.heartIcon,
                isInWishlist && styles.heartIconFilled,
              ]}
              resizeMode="contain"
            />
          </TouchableOpacity>
        </View>
        <View style={styles.productInfo}>
          <Text
            style={[styles.productName, disabled && styles.productNameDisabled]}
            numberOfLines={1}
          >
            {isArabic
              ? product.name_ar || product.name_en
              : product.name_en || product.name_ar}
          </Text>
          <Text style={styles.productCategory}>
            {isArabic
              ? product.department?.name_ar || product.department?.name_en || ''
              : product.department?.name_en ||
                product.department?.name_ar ||
                'Category'}
          </Text>
          {(() => {
            const preparationTimeLabel = formatPreparationTime(product, isArabic);
            if (!preparationTimeLabel) return null;
            return (
              <View style={styles.preparationTimeRow}>
                <Text style={styles.timerIcon}>⏱</Text>
                <Text style={styles.preparationTimeText}>
                  {preparationTimeLabel}
                </Text>
              </View>
            );
          })()}
          <View style={styles.priceRow}>
            <View style={styles.priceWrapper}>{priceContent}</View>
            <TouchableOpacity
              style={[
                styles.addButton,
                disabled && styles.addButtonDisabled,
                inCart && styles.viewCartButton,
              ]}
              disabled={disabled}
              onPress={() => {
                if (isOutOrInactive) {
                  return;
                }
                if (inCart) {
                  onShowCart?.();
                } else if (onAddPress) {
                  onAddPress(product);
                }
              }}
            >
              <Text
                style={[
                  styles.addButtonText,
                  disabled && styles.addButtonTextDisabled,
                  inCart && styles.viewCartButtonText,
                ]}
              >
                {inCart ? viewInCartLabel : '+'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    );
  },
);

export const ProductsListState = React.memo(
  ({ isLoading }: { isLoading?: boolean }) => {
    const { t } = useTranslation();
    const colors = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    if (isLoading) {
      return (
        <View style={[styles.container, styles.centerContainer]}>
          <ActivityIndicator size="small" color={colors.primary} />
        </View>
      );
    }

    return (
      <View style={styles.container}>
        <View style={styles.emptyContainer}>
          <Image
            source={Images.bag}
            style={styles.emptyIcon}
            resizeMode="contain"
          />
          <Text style={styles.emptyTitle}>
            {t('home.noProductsTitle', 'No Products Available')}
          </Text>
          <Text style={styles.emptyText}>
            {t(
              'home.noProductsDesc',
              'There are no products found in this category at the moment.',
            )}
          </Text>
        </View>
      </View>
    );
  },
);

interface ProductsSectionProps {
  products: Product[];
  customerId?: string;
  isLoading?: boolean;
  onProductPress?: (product: Product) => void;
  onAddPress?: (product: Product) => void;
  onShowCart?: () => void;
}

function ProductsSection({
  products,
  customerId: propCustomerId,
  isLoading,
  onProductPress,
  onAddPress,
  onShowCart,
}: ProductsSectionProps) {
  const { t, i18n } = useTranslation();
  const isArabic = Boolean(i18n.language?.startsWith('ar'));
  const colors = useTheme();
  const styles = React.useMemo(() => createStyles(colors), [colors]);
  const [customerId, setCustomerId] = useState<string | undefined>(
    propCustomerId,
  );
  const today = useMemo(() => new Date().toISOString().split('T')[0], []);

  useEffect(() => {
    if (propCustomerId) {
      setCustomerId(propCustomerId);
    } else {
      getCachedCustomerId().then(id => {
        if (id) setCustomerId(id);
      });
    }
  }, [propCustomerId]);

  const { data: wishlistData } = useWishlist(customerId);
  const { mutateAsync: addToWishlist } = useAddToWishlist();
  const { mutateAsync: removeFromWishlist } = useRemoveFromWishlist();
  const { data: cartResponse } = useCart(customerId);

  const cartItems: any[] = React.useMemo(() => {
    const cartData = (cartResponse?.data as any)?.cart;
    if (cartData?.items && Array.isArray(cartData.items)) {
      return cartData.items;
    }
    if (Array.isArray(cartResponse?.data)) {
      return cartResponse.data;
    }
    return [];
  }, [cartResponse]);

  const cartProductIds = React.useMemo(
    () => new Set(cartItems.map((item: any) => String(item.product_id))),
    [cartItems],
  );

  const wishlistItems = React.useMemo(() => {
    if (!wishlistData) return [];

    if (Array.isArray(wishlistData.data)) {
      return wishlistData.data;
    }

    if (wishlistData.data?.items && Array.isArray(wishlistData.data.items)) {
      return wishlistData.data.items;
    }

    return [];
  }, [wishlistData]);

  const wishlistProductIds = React.useMemo(
    () => new Set<number>(wishlistItems.map((item: any) => item.product_id)),
    [wishlistItems],
  );

  const handleWishlistToggle = useCallback(
    async (productId: number) => {
      if (!customerId) {
        return;
      }

      const isInWishlist = wishlistProductIds.has(productId);
      try {
        if (isInWishlist) {
          await removeFromWishlist({
            customerId,
            productId: productId.toString(),
          });
        } else {
          await addToWishlist({
            customerId,
            productId: productId.toString(),
          });
        }
      } catch {
        // Error toast is handled by the mutation hooks
      }
    },
    [customerId, wishlistProductIds, removeFromWishlist, addToWishlist],
  );

  if (isLoading || products.length === 0) {
    return <ProductsListState isLoading={isLoading} />;
  }

  const unavailableLabel = t('common.unavailable');
  const viewInCartLabel = t('home.viewInCart');

  return (
    <View style={styles.container}>
      <View style={styles.gridContainer}>
        {products.map(product => (
          <ProductCard
            key={product.id}
            product={product}
            isInWishlist={wishlistProductIds.has(product.id)}
            inCart={cartProductIds.has(String(product.id))}
            isArabic={isArabic}
            unavailableLabel={unavailableLabel}
            viewInCartLabel={viewInCartLabel}
            onProductPress={onProductPress}
            onAddPress={onAddPress}
            onShowCart={onShowCart}
            onWishlistToggle={handleWishlistToggle}
          />
        ))}
      </View>
    </View>
  );
}

const createStyles = (colors: any) =>
  StyleSheet.create({
    container: {
      paddingHorizontal: sw(20),
      paddingTop: sh(20),
      paddingBottom: sh(20),
    },
    closedBanner: {
      backgroundColor: '#FFF4E5',
      borderRadius: sw(16),
      paddingHorizontal: sw(16),
      paddingVertical: sh(14),
      marginBottom: sh(20),
      borderWidth: 1,
      borderColor: '#FFE0B2',
    },
    closedBannerContent: {
      flex: 1,
    },
    closedBadgePill: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      backgroundColor: '#E65100',
      paddingHorizontal: sw(10),
      paddingVertical: sh(3),
      borderRadius: sw(12),
      marginBottom: sh(6),
      gap: sw(6),
    },
    closedDot: {
      width: sw(6),
      height: sw(6),
      borderRadius: sw(3),
      backgroundColor: '#FFFFFF',
    },
    closedPillText: {
      color: '#FFFFFF',
      fontSize: fs(11),
      fontFamily: colors.fontBold,
    },
    closedBannerTitle: {
      fontSize: fs(13),
      color: '#5D4037',
      fontFamily: colors.fontMedium,
      lineHeight: fs(18),
    },
    gridContainer: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      gap: sw(12),
    },
    productCard: {
      width: '48%',
      marginBottom: sh(24),
    },
    productCardDisabled: {
      opacity: 0.65,
    },
    imageWrapper: {
      width: '100%',
      height: sw(155),
      borderRadius: sw(24),
      overflow: 'hidden',
      marginBottom: sh(12),
      backgroundColor: colors.card || '#F2F2F4',
    },
    productImage: {
      width: '100%',
      height: '100%',
    },
    productImageDisabled: {
      opacity: 0.85,
    },
    closedImageOverlay: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      backgroundColor: 'rgba(0, 0, 0, 0.32)',
      justifyContent: 'flex-end',
      alignItems: 'center',
      paddingBottom: sh(10),
    },
    closedOverlayTag: {
      backgroundColor: 'rgba(0, 0, 0, 0.72)',
      paddingHorizontal: sw(10),
      paddingVertical: sh(4),
      borderRadius: sw(12),
    },
    closedOverlayTagText: {
      color: '#FFFFFF',
      fontSize: fs(10),
      fontFamily: colors.fontSemiBold,
    },
    heartIconBtn: {
      position: 'absolute',
      right: sw(12),
      top: sh(12),
    },
    heartIcon: {
      width: sw(20),
      height: sw(20),
      tintColor: colors.white,
    },
    heartIconFilled: {
      tintColor: colors.primary,
    },
    productInfo: {
      paddingHorizontal: sw(6),
    },
    productName: {
      fontSize: fs(15),
      color: colors.text,
      fontFamily: colors.fontSemiBold,
    },
    productNameDisabled: {
      color: colors.textSecondary || '#888888',
    },
    productCategory: {
      fontSize: fs(12),
      color: colors.textMuted,
      marginBottom: sh(4),
      fontFamily: colors.fontRegular,
    },
    preparationTimeRow: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: sh(6),
    },
    timerIcon: {
      fontSize: fs(12),
      color: colors.primary,
      marginRight: sw(4),
    },
    preparationTimeText: {
      fontSize: fs(11),
      color: colors.textSecondary,
      fontFamily: colors.fontMedium,
    },
    productPrice: {
      fontSize: fs(15),
      color: colors.success,
      fontFamily: colors.fontInterSemiBold,
    },
    productPriceDisabled: {
      color: colors.textSecondary || '#888888',
    },
    originalPrice: {
      fontSize: fs(12),
      color: colors.textMuted,
      textDecorationLine: 'line-through',
      fontFamily: colors.fontRegular,
    },
    priceWrapper: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: sw(6),
    },
    priceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    addButton: {
      backgroundColor: colors.primary,
      width: sw(24),
      height: sw(24),
      borderRadius: sw(12),
      justifyContent: 'center',
      alignItems: 'center',
    },
    addButtonDisabled: {
      backgroundColor: '#CCCCCC',
    },
    addButtonText: {
      color: colors.white,
      fontSize: fs(16),
      fontFamily: colors.fontSemiBold,
      marginTop: -sh(2),
    },
    addButtonTextDisabled: {
      color: '#8E8E93',
    },
    viewCartButton: {
      width: 'auto',
      height: 'auto',
      paddingHorizontal: sw(8),
      paddingVertical: sh(4),
      borderRadius: sw(8),
    },
    viewCartButtonText: {
      fontSize: fs(10),
      marginTop: 0,
      fontFamily: colors.fontBold,
    },
    emptyContainer: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: sh(48),
      paddingHorizontal: sw(32),
      backgroundColor: colors.card,
      borderRadius: sw(16),
      marginVertical: sh(10),
    },
    emptyIcon: {
      width: sw(60),
      height: sw(60),
      tintColor: colors.primary,
      marginBottom: sh(14),
      opacity: 0.85,
    },
    emptyTitle: {
      fontSize: fs(16),
      color: colors.text,
      fontFamily: colors.fontBold,
      marginBottom: sh(6),
      textAlign: 'center',
    },
    emptyText: {
      fontSize: fs(13),
      color: colors.textSecondary || colors.textMuted || '#888888',
      fontFamily: colors.fontRegular,
      textAlign: 'center',
      lineHeight: fs(18),
    },
    centerContainer: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: sh(40),
    },
  });

export default ProductsSection;
