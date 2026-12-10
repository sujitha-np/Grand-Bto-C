import React, { useEffect, useState, useRef } from 'react';
import {
  BackHandler,
  I18nManager,
  Image,
  ImageSourcePropType,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Provider } from 'react-redux';
import { store } from './src/store';
import { useTranslation } from 'react-i18next';
import i18n, { Language, LANGUAGE_STORAGE_KEY } from './src/i18n';
import { setLanguage } from './src/store/languageSlice';
import { setTheme, THEME_STORAGE_KEY, ThemeMode } from './src/store/themeSlice';
import SplashScreen from './src/screens/SplashScreen';
import WelcomeScreen from './src/screens/WelcomeScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import RegisterScreen from './src/screens/RegisterScreen';
import LoginScreen from './src/screens/LoginScreen';
import OTPScreen from './src/screens/OTPScreen';
import HomeScreen from './src/screens/HomeScreen';
import OrdersScreen from './src/screens/OrdersScreen';
import AccountScreen from './src/screens/AccountScreen';
import AccountInfoScreen from './src/screens/AccountInfoScreen';
import ResetPasswordScreen from './src/screens/ResetPasswordScreen';
import ForgotPasswordScreen from './src/screens/ForgotPasswordScreen';
import FeedbackScreen from './src/screens/FeedbackScreen';
import OrderHistoryScreen from './src/screens/OrderHistoryScreen';
import OrderHistoryDetailScreen from './src/screens/OrderHistoryDetailScreen';
import AboutScreen from './src/screens/AboutScreen';
import HelpScreen from './src/screens/HelpScreen';
import LoyaltyPointsScreen from './src/screens/LoyaltyPointsScreen';
import CartScreen from './src/screens/CartScreen';
import CalendarScreen from './src/screens/CalendarScreen';
import SavedAddressScreen from './src/screens/SavedAddressScreen';
import NewAddressScreen from './src/screens/NewAddressScreen';
import CheckoutScreen from './src/screens/CheckoutScreen';
import ProductDetailScreen from './src/screens/ProductDetailScreen';
import OfferedProductsScreen from './src/screens/OfferedProductsScreen';
import CategoryProductsScreen from './src/screens/CategoryProductsScreen';
import NotificationScreen from './src/screens/NotificationScreen';
import NotificationDetailScreen from './src/screens/NotificationDetailScreen';
import WishlistScreen from './src/screens/WishlistScreen';
import CouponScreen from './src/screens/CouponScreen';
import PromoCodesScreen from './src/screens/PromoCodesScreen';
import TermsAndConditionsScreen from './src/screens/TermsAndConditionsScreen';
import PrivacyPolicyScreen from './src/screens/PrivacyPolicyScreen';
import RefundPolicyScreen from './src/screens/RefundPolicyScreen';
import CancellationPolicyScreen from './src/screens/CancellationPolicyScreen';
import { SavedAddress } from './src/services/api/address';
import { Product } from './src/services/api/product';
import { Order } from './src/services/api/order';
import { NotificationItem } from './src/services/api/notification';
import { CATEGORIES_CACHE_KEY } from './src/services/api/category';
import { OFFERS_CACHE_KEY } from './src/services/api/offer';
import { DEPARTMENTS_CACHE_KEY } from './src/services/api/department';
import { PRODUCTS_CACHE_KEY } from './src/services/api/product';
import { useTheme } from './src/hooks/useTheme';
import { useAddToCart } from './src/hooks/queries';
import { fs, sw, sh } from './src/utils/responsive';
import Toast, { BaseToast, ErrorToast } from 'react-native-toast-message';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authEvents } from './src/services/api/authEvents';
import {
  clearAuthCredentials,
  getAuthToken,
  hydrateAuthStorage,
} from './src/utils/authStorage';

// Wrap global fetch to intercept 401 Unauthorized responses
const originalFetch = (globalThis as any).fetch;
(globalThis as any).fetch = async (input: any, init?: any) => {
  try {
    const response = await originalFetch(input, init);
    if (response && response.status === 401) {
      const urlStr = typeof input === 'string' ? input : input?.url || '';
      const isAuthEndpoint =
        urlStr.includes('/login') ||
        urlStr.includes('/register') ||
        urlStr.includes('/send-otp') ||
        urlStr.includes('/verify-otp') ||
        urlStr.includes('/forgot-password') ||
        urlStr.includes('/reset-password');

      const token = await getAuthToken();
      if (token && !isAuthEndpoint) {
        authEvents.emitUnauthorized();
      }
    }
    return response;
  } catch (error) {
    throw error;
  }
};

const toastConfig = {
  success: (props: any) => (
    <BaseToast
      {...props}
      style={{ borderLeftColor: '#FF7B00' }}
      contentContainerStyle={{ paddingHorizontal: 15 }}
      text1Style={{ fontSize: 16, fontWeight: '600' }}
      text1NumberOfLines={0}
      text2Style={{ fontSize: 14 }}
      text2NumberOfLines={0}
    />
  ),
  error: (props: any) => (
    <ErrorToast
      {...props}
      style={{ borderLeftColor: '#FF0000' }}
      contentContainerStyle={{ paddingHorizontal: 15 }}
      text1Style={{ fontSize: 16, fontWeight: '600' }}
      text1NumberOfLines={0}
      text2Style={{ fontSize: 14 }}
      text2NumberOfLines={0}
    />
  ),
};

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

type Screen =
  | 'splash'
  | 'welcome'
  | 'settings'
  | 'register'
  | 'login'
  | 'otp'
  | 'home'
  | 'forgotPassword'
  | 'terms'
  | 'privacy'
  | 'refund'
  | 'cancellation';

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Provider store={store}>
        <SafeAreaProvider>
          <AppContent />
          <Toast config={toastConfig} />
        </SafeAreaProvider>
      </Provider>
    </QueryClientProvider>
  );
}

function AppContent() {
  const [screen, setScreen] = useState<Screen>('splash');
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [customerId, setCustomerId] = useState<number | null>(null);
  const screenRef = useRef(screen);
  const colors = useTheme();

  useEffect(() => {
    screenRef.current = screen;
  }, [screen]);

  useEffect(() => {
    const unsubscribe = authEvents.subscribe(() => {
      if (screenRef.current === 'home') {
        setCustomerId(null);
        setScreen('welcome');
        queryClient.clear();
        Toast.show({
          type: 'error',
          text1: 'Session Expired',
          text2: 'Please log in again.',
        });
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    let isMounted = true;
    const bootstrapApp = async () => {
      try {
        const entries = await AsyncStorage.multiGet([
          LANGUAGE_STORAGE_KEY,
          THEME_STORAGE_KEY,
          'customerId',
          'userToken',
          CATEGORIES_CACHE_KEY,
          OFFERS_CACHE_KEY,
          DEPARTMENTS_CACHE_KEY,
          PRODUCTS_CACHE_KEY,
        ]);

        if (!isMounted) return;

        const map = new Map(entries);
        const storedLang = map.get(LANGUAGE_STORAGE_KEY) as Language | null;
        if (storedLang === 'ar' || storedLang === 'en') {
          const isRTL = storedLang === 'ar';
          I18nManager.allowRTL(true);
          I18nManager.forceRTL(isRTL);
          i18n.changeLanguage(storedLang);
          store.dispatch(setLanguage(storedLang));
        } else {
          I18nManager.allowRTL(true);
        }

        const storedTheme = map.get(THEME_STORAGE_KEY) as ThemeMode | null;
        if (storedTheme === 'dark' || storedTheme === 'light') {
          store.dispatch(setTheme(storedTheme));
        }

        const storedId = map.get('customerId') ?? null;
        const storedToken = map.get('userToken') ?? null;
        hydrateAuthStorage(storedToken, storedId);

        const hydrateCachedQuery = (
          key: string[],
          raw: string | null | undefined,
        ) => {
          if (!raw) return;
          try {
            const parsed = JSON.parse(raw);
            const list = parsed?.products || parsed?.data;
            if (Array.isArray(list) && list.length > 0 && !queryClient.getQueryData(key)) {
              // updatedAt: 1 renders cached data immediately while still triggering a background refresh
              queryClient.setQueryData(key, parsed, { updatedAt: 1 });
            }
          } catch {
            // ignore corrupted cache entries
          }
        };

        hydrateCachedQuery(['categories'], map.get(CATEGORIES_CACHE_KEY));
        hydrateCachedQuery(['offers'], map.get(OFFERS_CACHE_KEY));
        hydrateCachedQuery(['departments'], map.get(DEPARTMENTS_CACHE_KEY));
        hydrateCachedQuery(['products'], map.get(PRODUCTS_CACHE_KEY));

        if (storedId) {
          setCustomerId(Number(storedId));
          setScreen('home');
        }
      } catch {
        // ignore storage errors
      } finally {
        if (isMounted) {
          setIsBootstrapping(false);
        }
      }
    };

    bootstrapApp();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    const handleBackPress = () => {
      if (screen === 'settings' || screen === 'register' || screen === 'login') {
        setScreen('welcome');
        return true;
      }
      if (
        screen === 'terms' ||
        screen === 'privacy' ||
        screen === 'refund' ||
        screen === 'cancellation'
      ) {
        setScreen('settings');
        return true;
      }
      if (screen === 'otp') {
        setScreen('login');
        return true;
      }
      if (screen === 'forgotPassword') {
        setScreen('login');
        return true;
      }
      return false;
    };

    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      handleBackPress
    );

    return () => subscription.remove();
  }, [screen]);

  if (isBootstrapping) {
    return (
      <View
        style={[styles.bootstrapContainer, { backgroundColor: colors.background }]}
      />
    );
  }

  if (screen === 'splash') {
    return <SplashScreen onGetStarted={() => setScreen('welcome')} />;
  }

  if (screen === 'settings') {
    return (
      <SettingsScreen
        customerId={customerId ? String(customerId) : undefined}
        onBack={() => setScreen('welcome')}
        onTerms={() => setScreen('terms')}
        onPrivacy={() => setScreen('privacy')}
        onRefundPolicy={() => setScreen('refund')}
        onCancellationPolicy={() => setScreen('cancellation')}
      />
    );
  }

  if (screen === 'terms') {
    return (
      <TermsAndConditionsScreen
        onBack={() => setScreen('settings')}
      />
    );
  }

  if (screen === 'privacy') {
    return (
      <PrivacyPolicyScreen
        onBack={() => setScreen('settings')}
      />
    );
  }

  if (screen === 'refund') {
    return (
      <RefundPolicyScreen
        onBack={() => setScreen('settings')}
      />
    );
  }

  if (screen === 'cancellation') {
    return (
      <CancellationPolicyScreen
        onBack={() => setScreen('settings')}
      />
    );
  }

  if (screen === 'register') {
    return (
      <RegisterScreen
        onBack={() => setScreen('welcome')}
        onNext={() => setScreen('login')}
      />
    );
  }

  if (screen === 'login') {
    return (
      <LoginScreen
        onBack={() => setScreen('welcome')}
        onLogin={(id: number) => {
          setCustomerId(id);
          setScreen('otp');
        }}
        onForgotPassword={() => setScreen('forgotPassword')}
      />
    );
  }

  if (screen === 'forgotPassword') {
    return (
      <ForgotPasswordScreen
        onBack={() => setScreen('login')}
      />
    );
  }

  if (screen === 'otp') {
    return (
      <OTPScreen
        customerId={customerId}
        onBack={() => setScreen('login')}
        onContinue={() => setScreen('home')}
      />
    );
  }

  if (screen === 'home') {
    return (
      <MainApp
        customerId={customerId}
        onLogout={() => {
          clearAuthCredentials().catch(() => {});
          setCustomerId(null);
          queryClient.clear();
          setScreen('welcome');
        }}
      />
    );
  }

  return (
    <WelcomeScreen
      onLogin={() => setScreen('login')}
      onRegister={() => setScreen('register')}
      onSettings={() => setScreen('settings')}
    />
  );
}

type Tab = 'home' | 'orders' | 'account';

function MainApp({ onLogout, customerId }: { onLogout: () => void; customerId: number | null }) {
  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [subScreen, setSubScreen] = useState<string | null>(null);
  const [cartTotal, setCartTotal] = useState<number>(0);
  const [selectedDeliveryDate, setSelectedDeliveryDate] = useState<string>('');
  const [ordersSelectedDate, setOrdersSelectedDate] = useState<string | undefined>(undefined);
  const [editAddress, setEditAddress] = useState<SavedAddress | undefined>();
  const [selectedAddress, setSelectedAddress] = useState<
    SavedAddress | undefined
  >();
  const [cartIdForCheckout, setCartIdForCheckout] = useState<string>('');
  const [selectedPromoCode, setSelectedPromoCode] = useState<string>('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [previousSubScreen, setPreviousSubScreen] = useState<string | null>(null);
  const [savedAddressOrigin, setSavedAddressOrigin] = useState<'calendar' | 'settings'>('calendar');
  const [selectedOrderForHistory, setSelectedOrderForHistory] = useState<Order | undefined>(undefined);
  const [orderHistorySelectedDate, setOrderHistorySelectedDate] = useState<string | undefined>(undefined);
  const [selectedOrderForDetail, setSelectedOrderForDetail] = useState<Order | null>(null);
  const [orderDetailBackTarget, setOrderDetailBackTarget] = useState<'orderHistory' | null>(null);
  const [selectedNotification, setSelectedNotification] = useState<NotificationItem | null>(null);
  const [selectedOffer, setSelectedOffer] = useState<{
    offerId: number;
    offerName: string;
  } | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<{
    categoryId: number;
    categoryName: string;
  } | null>(null);
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const colors = useTheme();
  const { mutateAsync: addToCart } = useAddToCart();

  useEffect(() => {
    const handleBackPress = () => {
      if (subScreen === 'orderHistoryDetail') {
        setSelectedOrderForDetail(null);
        setSubScreen(orderDetailBackTarget);
        setOrderDetailBackTarget(null);
        return true;
      }
      if (subScreen === 'orderHistory') {
        setSelectedOrderForHistory(undefined);
        setOrderHistorySelectedDate(undefined);
        setSubScreen(null);
        return true;
      }
      if (
        subScreen === 'accountInfo' ||
        subScreen === 'settings' ||
        subScreen === 'feedback' ||
        subScreen === 'about' ||
        subScreen === 'help' ||
        subScreen === 'terms' ||
        subScreen === 'privacy' ||
        subScreen === 'refund' ||
        subScreen === 'cancellation' ||
        subScreen === 'loyaltyPoints' ||
        subScreen === 'wishlist' ||
        subScreen === 'cart' ||
        subScreen === 'resetPassword'
      ) {
        setSubScreen(null);
        return true;
      }
      if (subScreen === 'offeredProducts') {
        setSelectedOffer(null);
        setSubScreen(null);
        return true;
      }
      if (subScreen === 'categoryProducts') {
        setSelectedCategory(null);
        setSubScreen(null);
        return true;
      }
      if (subScreen === 'notificationDetail') {
        setSelectedNotification(null);
        setSubScreen('notifications');
        return true;
      }
      if (subScreen === 'notifications') {
        setSubScreen(null);
        return true;
      }
      if (subScreen === 'coupons') {
        setSubScreen(null);
        return true;
      }
      if (subScreen === 'promoCodes') {
        setSubScreen('checkout');
        return true;
      }
      if (subScreen === 'productDetail') {
        setSelectedProduct(null);
        setSubScreen(previousSubScreen || null);
        setPreviousSubScreen(null);
        return true;
      }
      if (subScreen === 'calendar') {
        setSubScreen('cart');
        return true;
      }
      if (subScreen === 'savedAddress') {
        setSubScreen(savedAddressOrigin);
        return true;
      }
      if (subScreen === 'newAddress') {
        setEditAddress(undefined);
        setSubScreen('savedAddress');
        return true;
      }
      if (subScreen === 'checkout') {
        setSelectedPromoCode('');
        setSubScreen('savedAddress');
        return true;
      }

      if (subScreen === null && activeTab !== 'home') {
        setActiveTab('home');
        return true;
      }

      return false;
    };

    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      handleBackPress
    );

    return () => subscription.remove();
  }, [subScreen, selectedAddress, activeTab, savedAddressOrigin, orderDetailBackTarget, previousSubScreen]);

  if (subScreen === 'accountInfo') {
    return <AccountInfoScreen onBack={() => setSubScreen(null)} />;
  }

  if (subScreen === 'resetPassword') {
    return <ResetPasswordScreen onBack={() => setSubScreen(null)} />;
  }

  if (subScreen === 'settings') {
    return (
      <SettingsScreen
        customerId={customerId ? String(customerId) : undefined}
        onBack={() => setSubScreen(null)}
        onNavigateToAddresses={() => {
          setSavedAddressOrigin('settings');
          setSubScreen('savedAddress');
        }}
        onTerms={() => setSubScreen('terms')}
        onPrivacy={() => setSubScreen('privacy')}
        onRefundPolicy={() => setSubScreen('refund')}
        onCancellationPolicy={() => setSubScreen('cancellation')}
      />
    );
  }

  if (subScreen === 'terms') {
    return (
      <TermsAndConditionsScreen
        onBack={() => setSubScreen(null)}
      />
    );
  }

  if (subScreen === 'privacy') {
    return (
      <PrivacyPolicyScreen
        onBack={() => setSubScreen(null)}
      />
    );
  }

  if (subScreen === 'refund') {
    return (
      <RefundPolicyScreen
        onBack={() => setSubScreen(null)}
      />
    );
  }

  if (subScreen === 'cancellation') {
    return (
      <CancellationPolicyScreen
        onBack={() => setSubScreen(null)}
      />
    );
  }

  if (subScreen === 'feedback') {
    return <FeedbackScreen onBack={() => setSubScreen(null)} />;
  }

  if (subScreen === 'orderHistoryDetail' && selectedOrderForDetail) {
    return (
      <OrderHistoryDetailScreen
        order={selectedOrderForDetail}
        customerId={customerId ? String(customerId) : undefined}
        onBack={() => {
          setSelectedOrderForDetail(null);
          setSubScreen(orderDetailBackTarget);
          setOrderDetailBackTarget(null);
        }}
        onShowProductDetail={product => {
          setSelectedProduct(product);
          setPreviousSubScreen('orderHistoryDetail');
          setSubScreen('productDetail');
        }}
      />
    );
  }

  if (subScreen === 'orderHistory') {
    const rawDate =
      orderHistorySelectedDate ||
      selectedOrderForHistory?.order_date ||
      selectedOrderForHistory?.created_at;
    const orderDate = rawDate
      ? rawDate.split(' ')[0].split('T')[0]
      : undefined;

    return (
      <OrderHistoryScreen
        customerId={customerId ? String(customerId) : undefined}
        onBack={() => {
          setSelectedOrderForHistory(undefined);
          setOrderHistorySelectedDate(undefined);
          setSubScreen(null);
        }}
        initialOrder={selectedOrderForHistory}
        initialOrderId={selectedOrderForHistory?.id}
        initialDate={orderDate}
        onSelectOrder={order => {
          setSelectedOrderForDetail(order);
          setOrderDetailBackTarget('orderHistory');
          setSubScreen('orderHistoryDetail');
        }}
        onShowProductDetail={product => {
          setSelectedProduct(product);
          setPreviousSubScreen('orderHistory');
          setSubScreen('productDetail');
        }}
      />
    );
  }

  if (subScreen === 'about') {
    return <AboutScreen onBack={() => setSubScreen(null)} />;
  }

  if (subScreen === 'help') {
    return <HelpScreen onBack={() => setSubScreen(null)} />;
  }

  if (subScreen === 'loyaltyPoints') {
    console.log('Rendering LoyaltyPointsScreen');
    return (
      <LoyaltyPointsScreen
        onBack={() => setSubScreen(null)}
        customerId={customerId ? String(customerId) : undefined}
      />
    );
  }

  if (subScreen === 'offeredProducts' && selectedOffer) {
    return (
      <OfferedProductsScreen
        offerId={selectedOffer.offerId}
        offerName={selectedOffer.offerName}
        onBack={() => {
          setSelectedOffer(null);
          setSubScreen(null);
        }}
        onShowProductDetail={product => {
          setSelectedProduct(product);
          setPreviousSubScreen('offeredProducts');
          setSubScreen('productDetail');
        }}
        onShowCart={() => setSubScreen('cart')}
      />
    );
  }

  if (subScreen === 'categoryProducts' && selectedCategory) {
    return (
      <CategoryProductsScreen
        categoryId={selectedCategory.categoryId}
        categoryName={selectedCategory.categoryName}
        onBack={() => {
          setSelectedCategory(null);
          setSubScreen(null);
        }}
        onShowProductDetail={product => {
          setSelectedProduct(product);
          setPreviousSubScreen('categoryProducts');
          setSubScreen('productDetail');
        }}
        onShowCart={() => setSubScreen('cart')}
      />
    );
  }

  if (subScreen === 'notificationDetail' && selectedNotification) {
    return (
      <NotificationDetailScreen
        notification={selectedNotification}
        onBack={() => {
          setSelectedNotification(null);
          setSubScreen('notifications');
        }}
      />
    );
  }

  if (subScreen === 'notifications') {
    return (
      <NotificationScreen
        customerId={customerId ? String(customerId) : undefined}
        onBack={() => setSubScreen(null)}
        onSelectNotification={notification => {
          setSelectedNotification(notification);
          setSubScreen('notificationDetail');
        }}
      />
    );
  }

  if (subScreen === 'wishlist') {
    return (
      <WishlistScreen
        onBack={() => setSubScreen(null)}
        onShowProductDetail={productId => {
          const allProductsData: any = queryClient.getQueryData(['products']);
          const products =
            allProductsData?.products || allProductsData?.data || [];
          const matchedProduct = products.find((p: any) => p.id === productId);
          if (matchedProduct) {
            setSelectedProduct(matchedProduct);
            setPreviousSubScreen('wishlist');
            setSubScreen('productDetail');
          } else {
            Toast.show({
              type: 'error',
              text1: 'Error',
              text2: 'Product details not found',
            });
          }
        }}
      />
    );
  }

  if (subScreen === 'coupons') {
    return (
      <CouponScreen
        customerId={customerId ? String(customerId) : undefined}
        onBack={() => setSubScreen(null)}
      />
    );
  }

  if (subScreen === 'promoCodes') {
    return (
      <PromoCodesScreen
        customerId={customerId ? String(customerId) : undefined}
        onBack={() => setSubScreen('checkout')}
        onSelectPromo={code => {
          setSelectedPromoCode(code);
          setSubScreen('checkout');
        }}
      />
    );
  }

  if (subScreen === 'productDetail' && selectedProduct) {
    return (
      <ProductDetailScreen
        product={selectedProduct as any}
        onBack={() => {
          setSelectedProduct(null);
          setSubScreen(previousSubScreen || null);
          setPreviousSubScreen(null);
        }}
        onShowCart={() => {
          setSelectedProduct(null);
          setPreviousSubScreen(null);
          setSubScreen('cart');
        }}
        onAddToCart={async (productId: number, quantity: number) => {
          if (customerId) {
            try {
              await addToCart({
                customerId: String(customerId),
                productId: productId.toString(),
                quantity: quantity.toString(),
              });
              Toast.show({
                type: 'success',
                text1: 'Added to Cart',
                text2: `${quantity}x ${selectedProduct.name_en}`,
              });
            } catch (err: any) {
              Toast.show({
                type: 'error',
                text1: 'Failed to add to cart',
                text2: err?.message || 'Unknown error',
              });
            }
          }
        }}
      />
    );
  }

  if (subScreen === 'calendar') {
    return (
      <CalendarScreen
        onBack={() => setSubScreen('cart')}
        totalAmount={cartTotal}
        cartId={cartIdForCheckout}
        customerId={customerId ? String(customerId) : undefined}
        onCheckout={selectedDate => {
          setSelectedDeliveryDate(selectedDate);
          setSavedAddressOrigin('calendar');
          setSubScreen('savedAddress');
        }}
      />
    );
  }

  if (subScreen === 'savedAddress') {
    return (
      <SavedAddressScreen
        onBack={() => setSubScreen(savedAddressOrigin)}
        totalAmount={cartTotal}
        selectedDate={selectedDeliveryDate}
        selectedAddress={selectedAddress}
        onAddNew={() => {
          setEditAddress(undefined);
          setSubScreen('newAddress');
        }}
        onEditAddress={address => {
          setEditAddress(address);
          setSubScreen('newAddress');
        }}
        onProceedToCheckout={
          savedAddressOrigin === 'calendar'
            ? address => {
                setSelectedPromoCode('');
                setSelectedAddress(address);
                setSubScreen('checkout');
              }
            : undefined
        }
      />
    );
  }

  if (subScreen === 'newAddress') {
    return (
      <NewAddressScreen
        onBack={() => {
          setEditAddress(undefined);
          setSubScreen('savedAddress');
        }}
        editAddress={editAddress}
        onAddNew={() => {
          setEditAddress(undefined);
        }}
        onSave={addressData => {
          console.log('Address saved:', addressData);
          setEditAddress(undefined);
          setSubScreen('savedAddress');
        }}
      />
    );
  }

  if (subScreen === 'checkout') {
    if (!selectedAddress) {
      setSubScreen('savedAddress');
      return null;
    }

    return (
      <CheckoutScreen
        onBack={() => {
          setSelectedPromoCode('');
          setSubScreen('savedAddress');
        }}
        selectedAddress={selectedAddress}
        cartId={cartIdForCheckout}
        preorderDate={selectedDeliveryDate}
        onViewAllPromos={() => setSubScreen('promoCodes')}
        preFilledPromoCode={selectedPromoCode}
        onClearPromoCode={() => setSelectedPromoCode('')}
        onGoToHome={() => {
          setSelectedPromoCode('');
          setSubScreen(null);
          setActiveTab('home');
        }}
        onGoToOrders={(preorderDate) => {
          setSelectedPromoCode('');
          if (preorderDate) {
            setOrdersSelectedDate(preorderDate);
          }
          setSubScreen(null);
          setActiveTab('orders');
        }}
      />
    );
  }

  if (subScreen === 'cart') {
    return (
      <CartScreen
        onBack={() => setSubScreen(null)}
        onSelectDate={(total, cartId) => {
          setCartTotal(total);
          setCartIdForCheckout(cartId);
          setSubScreen('calendar');
        }}
      />
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>
        {activeTab === 'home' && (
          <HomeScreen
            customerId={customerId ? String(customerId) : undefined}
            onShowCart={() => setSubScreen('cart')}
            onShowProductDetail={product => {
              setSelectedProduct(product);
              setSubScreen('productDetail');
            }}
            onShowOfferedProducts={(offerId, offerName) => {
              setSelectedOffer({ offerId, offerName });
              setSubScreen('offeredProducts');
            }}
            onShowCategoryProducts={(categoryId, categoryName) => {
              setSelectedCategory({ categoryId, categoryName });
              setSubScreen('categoryProducts');
            }}
            onShowWishlist={() => setSubScreen('wishlist')}
            onShowNotification={() => setSubScreen('notifications')}
          />
        )}
        {activeTab === 'orders' && (
          <OrdersScreen
            customerId={customerId ? String(customerId) : undefined}
            initialDate={ordersSelectedDate}
            onDateChange={date => setOrdersSelectedDate(date || undefined)}
            onShowOrderHistory={order => {
              if (order) {
                setSelectedOrderForDetail(order);
                setOrderDetailBackTarget(null);
                setSubScreen('orderHistoryDetail');
                return;
              }
              const rawDate = ordersSelectedDate;
              const orderDate = rawDate
                ? rawDate.split(' ')[0].split('T')[0]
                : undefined;
              setSelectedOrderForHistory(undefined);
              setOrderHistorySelectedDate(orderDate);
              setSubScreen('orderHistory');
            }}
            onShowProductDetail={product => {
              setSelectedProduct(product);
              setPreviousSubScreen(null);
              setSubScreen('productDetail');
            }}
          />
        )}
        {activeTab === 'account' && (
          <AccountScreen
            customerId={customerId ? String(customerId) : undefined}
            onLogout={onLogout}
            onAccountInfo={() => setSubScreen('accountInfo')}
            onSettings={() => setSubScreen('settings')}
            onFeedback={() => setSubScreen('feedback')}
            onOrderHistory={() => {
              setSelectedOrderForHistory(undefined);
              setOrderHistorySelectedDate(undefined);
              setSubScreen('orderHistory');
            }}
            onLoyaltyPoints={() => {
              console.log('onLoyaltyPoints called in App.tsx');
              setSubScreen('loyaltyPoints');
            }}
            onCoupons={() => setSubScreen('coupons')}
            onResetPassword={() => setSubScreen('resetPassword')}
            onAbout={() => setSubScreen('about')}
            onHelp={() => setSubScreen('help')}
            onTerms={() => setSubScreen('terms')}
            onPrivacy={() => setSubScreen('privacy')}
            onRefundPolicy={() => setSubScreen('refund')}
            onCancellationPolicy={() => setSubScreen('cancellation')}
          />
        )}
      </View>

      {/* Bottom Tab Bar */}
      <View
        style={[
          styles.tabBar,
          {
            backgroundColor: colors.card,
            paddingBottom: insets.bottom,
            borderTopColor: colors.borderSubtle,
          },
        ]}
      >
        <TabItem
          label={t('home.homeTab')}
          icon={require('./src/assets/images/home.png')}
          activeIcon={require('./src/assets/images/home_active.png')}
          isActive={activeTab === 'home'}
          onPress={() => setActiveTab('home')}
          colors={colors}
        />
        <TabItem
          label={t('home.ordersTab')}
          icon={require('./src/assets/images/order.png')}
          activeIcon={require('./src/assets/images/order_active.png')}
          isActive={activeTab === 'orders'}
          onPress={() => {
            setOrdersSelectedDate(undefined);
            setActiveTab('orders');
          }}
          colors={colors}
        />
        <TabItem
          label={t('home.accountTab')}
          icon={require('./src/assets/images/account.png')}
          activeIcon={require('./src/assets/images/account_active.png')}
          isActive={activeTab === 'account'}
          onPress={() => setActiveTab('account')}
          colors={colors}
        />
      </View>
    </View>
  );
}

function TabItem({
  label,
  icon,
  activeIcon,
  isActive,
  onPress,
  colors,
}: {
  label: string;
  icon: ImageSourcePropType;
  activeIcon: ImageSourcePropType;
  isActive: boolean;
  onPress: () => void;
  colors: any;
}) {
  return (
    <TouchableOpacity
      style={styles.tabItem}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <Image
        source={isActive ? activeIcon : icon}
        style={[
          styles.tabIconImage,
          !isActive && { tintColor: colors.textSecondary },
        ]}
        resizeMode="contain"
      />
      <Text
        style={[
          styles.tabLabel,
          {
            color: isActive ? colors.primary : colors.textSecondary,
            fontFamily: colors.fontSemiBold,
          },
        ]}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  bootstrapContainer: {
    flex: 1,
  },
  tabBar: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    paddingTop: sh(10),
    borderTopWidth: 1,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: sw(12),
    paddingVertical: sh(4),
  },
  tabIconImage: {
    width: sw(40),
    height: sw(40),
    marginBottom: sh(2),
  },
  tabLabel: {
    fontSize: fs(11),
  },
});

export default App;
