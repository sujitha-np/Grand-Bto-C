import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  FlatList,
  Image,
  ImageBackground,
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  RefreshControl,
  Modal,
  AppState,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useTheme } from '../hooks/useTheme';
import { useAppSelector } from '../store/hooks';
import { fs, sw, sh } from '../utils/responsive';
import { Images } from '../assets/images';
import { Category } from '../services/api/category';
import { Product } from '../services/api/product';
import {
  useDepartments,
  useProducts,
  useProductsByDepartment,
  useAddToCart,
  useDefaultAddress,
  useSearchProducts,
  useCategories,
  useOffers,
  useNotifications,
  useCart,
  useWishlist,
  useAddToWishlist,
  useRemoveFromWishlist,
} from '../hooks/queries';
import Toast from 'react-native-toast-message';
import { useQueryClient } from '@tanstack/react-query';
import {
  getCachedReadNotificationIds,
  isNotificationRead,
  isNotificationsSeededSync,
  markNotificationsAsRead,
  syncInitialReadNotifications,
} from '../utils/notifications';
import PromoBannersSection from '../components/home/PromoBannersSection';
import CategoriesSection from '../components/home/CategoriesSection';
import { ProductCard, ProductsListState } from '../components/home/ProductsSection';
import CategoriesCarousel from '../components/home/CategoriesCarousel';
import { prefetchProductsImages } from '../utils/imagePrefetch';
import { getCachedCustomerId } from '../utils/authStorage';
import { formatSavedAddressLine } from '../utils/addressUtils';

interface HomeScreenProps {
  customerId?: string | number;
  onSearch?: () => void;
  onShowCart?: () => void;
  onShowProductDetail?: (product: Product) => void;
  onShowOfferedProducts?: (offerId: number, offerName: string) => void;
  onShowCategoryProducts?: (categoryId: number, categoryName: string) => void;
  onShowWishlist?: () => void;
  onShowNotification?: () => void;
}

function HomeScreen({
  customerId: propCustomerId,
  onSearch: _onSearch,
  onShowCart,
  onShowProductDetail,
  onShowOfferedProducts,
  onShowCategoryProducts,
  onShowWishlist,
  onShowNotification,
}: HomeScreenProps) {
  const insets = useSafeAreaInsets();
  const { t, i18n } = useTranslation();
  const isArabic = Boolean(i18n.language?.startsWith('ar'));
  const colors = useTheme();
  const isDark = useAppSelector(state => state.theme.mode) === 'dark';
  const queryClient = useQueryClient();
  const [searchText, setSearchText] = useState('');
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<
    number | undefined
  >(undefined);
  const [refreshing, setRefreshing] = useState(false);
  const [customerId, setCustomerId] = useState<string | undefined>(
    propCustomerId ? String(propCustomerId) : undefined,
  );
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [readNotificationIds, setReadNotificationIds] = useState<number[]>(() =>
    getCachedReadNotificationIds(),
  );
  const [hasSyncedNotifications, setHasSyncedNotifications] = useState<boolean>(
    () => isNotificationsSeededSync(propCustomerId),
  );
  const { mutateAsync: addToCart } = useAddToCart();
  const { mutateAsync: addToWishlist } = useAddToWishlist();
  const { mutateAsync: removeFromWishlist } = useRemoveFromWishlist();

  const flatListRef = React.useRef<FlatList<Product>>(null);
  const [productsSectionY, setProductsSectionY] = useState(0);

  // Fetch default address
  const { data: defaultAddressData } = useDefaultAddress(customerId);
  const defaultAddress = defaultAddressData?.data;
  const locationLabel =
    defaultAddress?.label ||
    defaultAddress?.address_label ||
    (defaultAddress?.address_type
      ? defaultAddress.address_type.charAt(0).toUpperCase() +
        defaultAddress.address_type.slice(1)
      : 'Home');

  useEffect(() => {
    if (propCustomerId) {
      setCustomerId(String(propCustomerId));
    } else if (!customerId) {
      getCachedCustomerId().then(storedCustomerId => {
        if (storedCustomerId) {
          setCustomerId(storedCustomerId);
        }
      });
    }
  }, [propCustomerId, customerId]);

  const { data: departmentsData, refetch: refetchDepartments } =
    useDepartments();
  const { data: categoriesData, refetch: refetchCategories } = useCategories();
  const { data: offersData, refetch: refetchOffers } = useOffers();
  const {
    data: allProductsData,
    refetch: refetchProducts,
    isLoading: isLoadingAllProducts,
  } = useProducts();
  const {
    data: deptProductsData,
    refetch: refetchDeptProducts,
    isFetching: isFetchingDeptProducts,
  } = useProductsByDepartment(selectedDepartmentId);
  const {
    data: searchProductsData,
    refetch: refetchSearchProducts,
    isFetching: isFetchingSearchProducts,
  } = useSearchProducts(searchText);
  const { data: notificationsData, refetch: refetchNotifications } =
    useNotifications(customerId);

  const { data: cartResponse, refetch: refetchCart } = useCart(
    customerId,
  );
  const { data: wishlistData } = useWishlist(customerId);

  const cartItems: any[] = useMemo(() => {
    const cartData = (cartResponse?.data as any)?.cart;
    if (cartData?.items && Array.isArray(cartData.items)) {
      return cartData.items;
    }
    if (Array.isArray(cartResponse?.data)) {
      return cartResponse.data;
    }
    return [];
  }, [cartResponse]);

  const cartProductIds = useMemo(
    () => new Set(cartItems.map((item: any) => String(item.product_id))),
    [cartItems],
  );

  const wishlistItems = useMemo(() => {
    if (!wishlistData) return [];
    if (Array.isArray(wishlistData.data)) {
      return wishlistData.data;
    }
    if (wishlistData.data?.items && Array.isArray(wishlistData.data.items)) {
      return wishlistData.data.items;
    }
    return [];
  }, [wishlistData]);

  const wishlistProductIds = useMemo(
    () => new Set<number>(wishlistItems.map((item: any) => item.product_id)),
    [wishlistItems],
  );

  const cartProductCount = useMemo(() => {
    if (!cartResponse || (cartResponse as any).success === false) return 0;
    const directCount =
      (cartResponse?.data as any)?.total_product_count ??
      (cartResponse?.data as any)?.cart?.total_product_count ??
      (cartResponse as any)?.total_product_count;
    if (
      directCount !== undefined &&
      directCount !== null &&
      directCount !== ''
    ) {
      return Number(directCount);
    }
    if (Array.isArray(cartItems)) {
      return cartItems.reduce(
        (acc: number, item: any) => acc + (parseInt(item.quantity, 10) || 1),
        0,
      );
    }
    return 0;
  }, [cartResponse, cartItems]);

  const departments = useMemo(
    () => departmentsData?.data || [],
    [departmentsData],
  );
  const categories = categoriesData?.data || [];
  const offers = offersData?.data || [];
  const allNotifications = useMemo(
    () => notificationsData?.data?.notifications || [],
    [notificationsData],
  );

  useEffect(() => {
    let active = true;
    const syncReadIds = async () => {
      const apiNotifications = notificationsData?.data?.notifications;
      const ids = await syncInitialReadNotifications(
        apiNotifications,
        customerId,
      );
      if (active) {
        setReadNotificationIds(ids);
        if (customerId && apiNotifications !== undefined) {
          setHasSyncedNotifications(true);
        }
      }
    };
    syncReadIds();
    return () => {
      active = false;
    };
  }, [notificationsData, customerId]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextState => {
      if (nextState === 'active' && customerId) {
        refetchNotifications();
      }
    });
    return () => subscription.remove();
  }, [customerId, refetchNotifications]);

  const unreadNotificationCount =
    allNotifications.length > 0
      ? allNotifications.filter(n => {
          const isLocallyRead = readNotificationIds.includes(Number(n.id));
          if (isLocallyRead) return false;
          if (!hasSyncedNotifications) {
            return !isNotificationRead(n);
          }
          return true;
        }).length
      : Number(notificationsData?.data?.unread_count) || 0;

  // Determine which products to show based on search state
  const products: Product[] = useMemo(() => {
    if (searchText.trim().length >= 2) {
      return searchProductsData?.data || [];
    }
    if (selectedDepartmentId) {
      return deptProductsData?.products || deptProductsData?.data || [];
    }
    return allProductsData?.products || allProductsData?.data || [];
  }, [
    searchText,
    searchProductsData,
    selectedDepartmentId,
    deptProductsData,
    allProductsData,
  ]);

  const isProductsLoading =
    searchText.trim().length >= 2
      ? isFetchingSearchProducts
      : selectedDepartmentId
      ? isFetchingDeptProducts
      : isLoadingAllProducts;

  useEffect(() => {
    if (products && products.length > 0) {
      prefetchProductsImages(products, 6);
    }
  }, [products]);

  const styles = useMemo(
    () => createStyles(colors, insets, isDark),
    [colors, insets, isDark],
  );

  const handlePromoPress = useCallback(
    (offer: any) => {
      const offerName = isArabic
        ? offer.name_ar || offer.name_en
        : offer.name_en || offer.name_ar;
      if (onShowOfferedProducts && offer.id && offerName) {
        onShowOfferedProducts(offer.id, offerName);
      }
    },
    [isArabic, onShowOfferedProducts],
  );

  const handleCategoryBannerPress = useCallback(
    (category: Category) => {
      const categoryName = isArabic
        ? category.name_ar || category.name_en
        : category.name_en || category.name_ar;
      if (onShowCategoryProducts && category.id && categoryName) {
        onShowCategoryProducts(category.id, categoryName);
      }
    },
    [isArabic, onShowCategoryProducts],
  );

  const handleCategoryPress = useCallback(
    (index: number) => {
      const dept = departments[index];
      if (dept) {
        setSelectedDepartmentId(prev =>
          prev === dept.id ? undefined : dept.id,
        );
      }
    },
    [departments],
  );

  const handleNotificationPress = useCallback(async () => {
    if (allNotifications.length > 0) {
      const ids = allNotifications.map(n => n.id);
      const updated = await markNotificationsAsRead(ids);
      setReadNotificationIds(updated);
    }

    if (customerId) {
      queryClient.setQueryData(['notifications', customerId], (prev: any) => {
        if (!prev?.data) return prev;
        return {
          ...prev,
          data: {
            ...prev.data,
            unread_count: 0,
            notifications: (prev.data.notifications || []).map((n: any) => ({
              ...n,
              is_read: true,
            })),
          },
        };
      });
    }

    onShowNotification?.();
  }, [allNotifications, customerId, queryClient, onShowNotification]);

  const handleProductPress = useCallback(
    (product: Product) => {
      onShowProductDetail?.(product);
    },
    [onShowProductDetail],
  );

  const handleAddPress = useCallback(
    async (product: Product) => {
      const activeCustomerId = customerId || (await getCachedCustomerId());
      if (activeCustomerId) {
        try {
          await addToCart({
            customerId: activeCustomerId,
            productId: product.id.toString(),
            quantity: '1',
          });
        } catch (err: any) {
          Toast.show({
            type: 'error',
            text1: 'Add to cart failed',
            text2: err?.message || 'Unknown error',
            visibilityTime: 5000,
          });
        }
      }
    },
    [customerId, addToCart],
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

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([
      refetchDepartments(),
      refetchCategories(),
      refetchOffers(),
      refetchProducts(),
      refetchNotifications(),
      refetchCart(),
      selectedDepartmentId ? refetchDeptProducts() : Promise.resolve(),
      searchText.trim().length >= 2
        ? refetchSearchProducts()
        : Promise.resolve(),
    ]);
    setRefreshing(false);
  }, [
    refetchDepartments,
    refetchCategories,
    refetchOffers,
    refetchProducts,
    refetchNotifications,
    refetchCart,
    selectedDepartmentId,
    refetchDeptProducts,
    searchText,
    refetchSearchProducts,
  ]);

  const unavailableLabel = t('common.unavailable');
  const viewInCartLabel = t('home.viewInCart');

  const renderProductItem = useCallback(
    ({ item }: { item: Product }) => (
      <ProductCard
        product={item}
        isInWishlist={wishlistProductIds.has(item.id)}
        inCart={cartProductIds.has(String(item.id))}
        isArabic={isArabic}
        unavailableLabel={unavailableLabel}
        viewInCartLabel={viewInCartLabel}
        onProductPress={handleProductPress}
        onAddPress={handleAddPress}
        onShowCart={onShowCart}
        onWishlistToggle={handleWishlistToggle}
      />
    ),
    [
      wishlistProductIds,
      cartProductIds,
      isArabic,
      unavailableLabel,
      viewInCartLabel,
      handleProductPress,
      handleAddPress,
      onShowCart,
      handleWishlistToggle,
    ],
  );

  const keyExtractor = useCallback((item: Product) => String(item.id), []);

  // Pass as a JSX element (not an inline arrow function) so search TextInput keeps focus across renders
  const listHeader = (
    <View
      onLayout={event => {
        const { height } = event.nativeEvent.layout;
        if (height > 0 && height !== productsSectionY) {
          setProductsSectionY(height);
        }
      }}
      style={styles.headerWrapper}
    >
      {/* Orange Header Area */}
      <ImageBackground
        source={Images.homescreenBg}
        style={styles.headerArea}
        imageStyle={{
          borderBottomLeftRadius: sw(24),
          borderBottomRightRadius: sw(24),
        }}
      >
        {/* Top Bar */}
        <View style={styles.topBar}>
          <TouchableOpacity
            style={styles.locationChip}
            activeOpacity={0.7}
            onPress={() => setShowAddressModal(true)}
          >
            <View style={styles.locationIconCircle}>
              <Image
                source={Images.location}
                style={styles.locationIcon}
                resizeMode="contain"
              />
            </View>
            <Text style={styles.locationText}>{locationLabel}</Text>
            <Image
              source={Images.arrowRight}
              style={styles.arrowIcon}
              resizeMode="contain"
            />
          </TouchableOpacity>

          <View style={styles.headerIcons}>
            <TouchableOpacity
              style={styles.iconBtn}
              activeOpacity={0.7}
              onPress={onShowWishlist}
            >
              <Image
                source={Images.heart}
                style={styles.headerIcon}
                resizeMode="contain"
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.iconBtn}
              activeOpacity={0.7}
              onPress={handleNotificationPress}
            >
              <Image
                source={Images.notification}
                style={styles.headerIcon}
                resizeMode="contain"
              />
              {unreadNotificationCount > 0 ? (
                <View style={styles.notificationBadge}>
                  <Text style={styles.notificationBadgeText}>
                    {unreadNotificationCount > 99
                      ? '99+'
                      : unreadNotificationCount}
                  </Text>
                </View>
              ) : null}
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.iconBtn}
              activeOpacity={0.7}
              onPress={onShowCart}
            >
              <Image
                source={Images.bag}
                style={styles.headerIcon}
                resizeMode="contain"
              />
              {cartProductCount > 0 ? (
                <View style={styles.notificationBadge}>
                  <Text style={styles.notificationBadgeText}>
                    {cartProductCount > 99 ? '99+' : cartProductCount}
                  </Text>
                </View>
              ) : null}
            </TouchableOpacity>
          </View>
        </View>

        {/* Title */}
        <Text style={styles.headerTitle}>{t('home.mealTitle')}</Text>

        {/* Search Bar */}
        <View style={styles.searchBar}>
          <TouchableOpacity
            onPress={() => {
              if (searchText.trim().length >= 2 && productsSectionY > 0) {
                flatListRef.current?.scrollToOffset({
                  offset: productsSectionY,
                  animated: true,
                });
              }
            }}
            activeOpacity={0.7}
          >
            <Image
              source={Images.search}
              style={styles.searchIconImage}
              resizeMode="contain"
            />
          </TouchableOpacity>
          <TextInput
            style={styles.searchInput}
            placeholder={t('home.searchPlaceholder')}
            placeholderTextColor={colors.textPlaceholder}
            value={searchText}
            returnKeyType="search"
            onChangeText={text => {
              setSearchText(text);
              // Clear department selection when searching
              if (text.trim() !== '' && selectedDepartmentId) {
                setSelectedDepartmentId(undefined);
              }
            }}
            onSubmitEditing={() => {
              if (searchText.trim().length >= 2 && productsSectionY > 0) {
                flatListRef.current?.scrollToOffset({
                  offset: productsSectionY,
                  animated: true,
                });
              }
            }}
          />
          {searchText.length > 0 && (
            <TouchableOpacity
              onPress={() => {
                setSearchText('');
              }}
              style={styles.clearSearchButton}
              activeOpacity={0.7}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              accessibilityLabel="Clear search"
              accessibilityRole="button"
            >
              <Image
                source={Images.clear}
                style={styles.clearIconImage}
                resizeMode="contain"
              />
            </TouchableOpacity>
          )}
        </View>
      </ImageBackground>

      {/* Categories Carousel */}
      <View style={styles.categoriesSection}>
        <Text style={styles.sectionTitle}>{t('home.preBook')}</Text>
        <CategoriesCarousel
          categories={categories}
          onCategoryPress={handleCategoryBannerPress}
        />
      </View>

      {/* Promo Banners */}
      <PromoBannersSection offers={offers} onPromoPress={handlePromoPress} />

      {/* Categories Section */}
      <CategoriesSection
        departments={departments}
        onCategoryPress={handleCategoryPress}
        selectedDepartmentId={selectedDepartmentId}
      />
    </View>
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#FF8A00" />

      <FlatList
        ref={flatListRef}
        data={isProductsLoading ? [] : products}
        renderItem={renderProductItem}
        keyExtractor={keyExtractor}
        numColumns={2}
        columnWrapperStyle={styles.columnWrapper}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={<ProductsListState isLoading={isProductsLoading} />}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={5}
        removeClippedSubviews={Platform.OS === 'android'}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={['#FF8A00']}
            tintColor="#FF8A00"
          />
        }
      />

      {/* Address Details Modal */}
      <Modal
        visible={showAddressModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowAddressModal(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowAddressModal(false)}
        >
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <View style={styles.modalLocationRow}>
                <Image
                  source={Images.location}
                  style={styles.modalLocationIcon}
                  resizeMode="contain"
                />
                <Text style={styles.modalTitle}>
                  {defaultAddress?.label ||
                    defaultAddress?.address_label ||
                    (defaultAddress?.address_type
                      ? defaultAddress.address_type.charAt(0).toUpperCase() +
                        defaultAddress.address_type.slice(1)
                      : 'Location')}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowAddressModal(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Text style={styles.closeButton}>✕</Text>
              </TouchableOpacity>
            </View>

            {defaultAddress && (() => {
              const addressLine = formatSavedAddressLine(defaultAddress, {
                floor: t('orderHistory.floor'),
                apartment: t('orderHistory.apartment'),
              });
              return (
                <View style={styles.addressDetails}>
                  {defaultAddress.name && (
                    <Text style={styles.addressName}>{defaultAddress.name}</Text>
                  )}
                  {Boolean(addressLine) && (
                    <Text style={styles.addressLine}>{addressLine}</Text>
                  )}
                  {defaultAddress.phone_no && (
                    <Text style={styles.addressPhone}>
                      Phone: {defaultAddress.phone_no}
                    </Text>
                  )}
                </View>
              );
            })()}
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const createStyles = (colors: any, insets: any, isDark: boolean) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },
    scrollContent: {
      paddingBottom: insets.bottom + sh(20),
    },
    headerWrapper: {
      marginBottom: sh(20),
    },
    columnWrapper: {
      paddingHorizontal: sw(20),
      justifyContent: 'space-between',
    },
    headerArea: {
      paddingHorizontal: sw(20),
      paddingTop: insets.top + sh(10),
      paddingBottom: sh(20),
    },
    topBar: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: sh(20),
    },
    locationChip: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: isDark ? colors.card : '#FFDDB3',
      borderWidth: isDark ? 1 : 0,
      borderColor: colors.borderSubtle,
      paddingLeft: sw(6),
      paddingRight: sw(16),
      paddingVertical: sh(4),
      borderRadius: sw(28),
      gap: sw(8),
    },
    locationIconCircle: {
      width: sw(43),
      height: sw(43),
      borderRadius: sw(100),
      backgroundColor: colors.background,
      justifyContent: 'center',
      alignItems: 'center',
    },
    locationIcon: {
      width: sw(40),
      height: sw(40),
    },
    locationText: {
      fontSize: fs(14),
      color: colors.text,
      fontFamily: colors.fontMedium,
    },
    arrowIcon: {
      width: sw(12),
      height: sw(12),
      tintColor: colors.text,
    },
    headerIcons: {
      flexDirection: 'row',
      gap: sw(10),
    },
    iconBtn: {
      width: sw(40),
      height: sw(40),
      borderRadius: sw(20),
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: colors.card,
      position: 'relative',
    },
    notificationBadge: {
      position: 'absolute',
      top: -sw(2),
      right: -sw(2),
      backgroundColor: '#FF3B30',
      minWidth: sw(18),
      height: sw(18),
      borderRadius: sw(9),
      justifyContent: 'center',
      alignItems: 'center',
      paddingHorizontal: sw(4),
      borderWidth: 1.5,
      borderColor: '#FFFFFF',
      zIndex: 1,
    },
    notificationBadgeText: {
      color: '#FFFFFF',
      fontSize: fs(9),
      fontFamily: colors.fontBold,
      lineHeight: fs(11),
      textAlign: 'center',
    },
    headerIcon: {
      width: sw(20),
      height: sw(20),
      tintColor: colors.text,
    },
    headerTitle: {
      fontSize: fs(31),
      lineHeight: fs(36),
      color: colors.darkBrown,
      marginBottom: sh(10),
      fontFamily: colors.fontBold,
    },
    searchBar: {
      flexDirection: 'row',
      alignItems: 'center',
      borderRadius: sw(50),
      paddingHorizontal: sw(16),
      paddingVertical: sh(12),
      marginTop: sh(24),
      backgroundColor: colors.inputBackground || colors.card,
    },
    searchIconImage: {
      width: sw(18),
      height: sw(18),
      marginRight: sw(8),
      tintColor: colors.textSecondary,
    },
    searchInput: {
      flex: 1,
      fontSize: fs(14),
      padding: 0,
      color: colors.text,
      fontFamily: colors.fontRegular,
    },
    clearSearchButton: {
      padding: sw(4),
      marginLeft: sw(6),
      justifyContent: 'center',
      alignItems: 'center',
    },
    clearIconImage: {
      width: sw(18),
      height: sw(18),
      tintColor: colors.textSecondary,
    },
    modalOverlay: {
      flex: 1,
      backgroundColor: 'rgba(0, 0, 0, 0.5)',
      justifyContent: 'flex-start',
      paddingTop: insets.top + sh(60),
      paddingHorizontal: sw(20),
    },
    modalContent: {
      backgroundColor: colors.card,
      borderRadius: sw(16),
      padding: sw(20),
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.25,
      shadowRadius: 8,
      elevation: 5,
    },
    modalHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: sh(16),
    },
    modalLocationRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: sw(8),
    },
    modalLocationIcon: {
      width: sw(20),
      height: sw(20),
      tintColor: '#FF7B00',
    },
    modalTitle: {
      fontSize: fs(18),
      fontFamily: colors.fontSemiBold,
      color: colors.darkBrown,
    },
    closeButton: {
      fontSize: fs(24),
      color: colors.textSecondary,
      fontFamily: colors.fontRegular,
    },
    addressDetails: {
      gap: sh(8),
    },
    addressName: {
      fontSize: fs(16),
      fontFamily: colors.fontSemiBold,
      color: colors.darkBrown,
    },
    addressLine: {
      fontSize: fs(14),
      fontFamily: colors.fontRegular,
      color: colors.textSecondary,
      lineHeight: fs(20),
    },
    addressPhone: {
      fontSize: fs(14),
      fontFamily: colors.fontMedium,
      color: colors.textSecondary,
    },
    categoriesSection: {
      paddingHorizontal: sw(20),
      paddingTop: sh(12),
      paddingBottom: sh(8),
    },
    sectionTitle: {
      fontSize: fs(20),
      marginBottom: sh(16),
      color: colors.text,
      fontFamily: colors.fontBold,
      letterSpacing: 0.5,
    },
  });

export default HomeScreen;
