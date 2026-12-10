import React, { useEffect, useState, useRef, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Linking,
  AppState,
  AppStateStatus,
  Platform,
  Image,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../hooks/useTheme';
import { fs, sw, sh } from '../utils/responsive';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  useCart,
  useCheckout,
  useApplyPromocode,
  useCheckoutDetails,
  useRedeemLoyalty,
  useLoyaltyPoints,
} from '../hooks/queries';
import Header from '../components/common/Header';
import CouponSection from '../components/cart/CouponSection';
import LoyaltySection from '../components/cart/LoyaltySection';
import { Images } from '../assets/images';
import { SavedAddress } from '../services/api/address';
import { orderService } from '../services/api/order';
import { cartService } from '../services/api/cart';
import { LoyaltyRedeemData } from '../services/api/loyalty';
import { useQueryClient } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';
import { WebView } from 'react-native-webview';
import OrderSuccessView from '../components/checkout/OrderSuccessView';
import PaymentFailedView from '../components/checkout/PaymentFailedView';

interface CheckoutScreenProps {
  onBack: () => void;
  selectedAddress: SavedAddress;
  cartId: string;
  preorderDate: string;
  onViewAllPromos: () => void;
  preFilledPromoCode?: string;
  onClearPromoCode?: () => void;
  onOrderPlaced?: () => void;
  onGoToHome?: () => void;
  onGoToOrders?: (preorderDate?: string) => void;
}

const CheckoutScreen: React.FC<CheckoutScreenProps> = ({
  onBack,
  selectedAddress,
  cartId,
  preorderDate,
  onViewAllPromos,
  preFilledPromoCode,
  onClearPromoCode,
  onOrderPlaced,
  onGoToHome,
  onGoToOrders,
}) => {
  const { t, i18n } = useTranslation();
  const colors = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();

  const invalidatePostOrderQueries = () => {
    queryClient.invalidateQueries({ queryKey: ['cart'] });
    queryClient.invalidateQueries({ queryKey: ['orders'] });
    queryClient.invalidateQueries({ queryKey: ['loyaltyPoints'] });
    queryClient.removeQueries({ queryKey: ['promocodes'] });
    queryClient.invalidateQueries({ queryKey: ['promocodes'] });
    queryClient.invalidateQueries({ queryKey: ['notifications'] });
  };

  const [customerId, setCustomerId] = useState<string | undefined>(undefined);
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'online'>('cash');
  const [promoDiscount, setPromoDiscount] = useState<number>(0);
  const [discountedTotal, setDiscountedTotal] = useState<number | null>(null);
  const [appliedPromoCode, setAppliedPromoCode] = useState<string>('');
  const [specialRequest, setSpecialRequest] = useState<string>('');

  // Loyalty states
  const [loyaltyDiscount, setLoyaltyDiscount] = useState<number>(0);
  const [loyaltyData, setLoyaltyData] = useState<LoyaltyRedeemData | null>(null);
  const [isLoyaltyApplied, setIsLoyaltyApplied] = useState<boolean>(false);

  // Online payment helper states
  const [createdOrderId, setCreatedOrderId] = useState<number | string | null>(null);
  const [paymentUrl, setPaymentUrl] = useState<string>('');
  const [isVerifyingPayment, setIsVerifyingPayment] = useState(false);
  const [paymentLoading, setPaymentLoading] = useState(true);
  const [successOrderId, setSuccessOrderId] = useState<string | null>(null);
  const [createdOrderUniqueId, setCreatedOrderUniqueId] = useState<string | null>(null);
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [webViewKey, setWebViewKey] = useState<number>(0);
  const appState = useRef(AppState.currentState);
  const hasHttpErrorRef = useRef<boolean>(false);
  const paymentCompletedRef = useRef<boolean>(false);
  const currentUrlRef = useRef<string>('');
  const webViewRef = useRef<any>(null);

  const { data: cartResponse, isLoading: loadingCart } = useCart(
    customerId,
  );

  const deliveryDate = preorderDate ? preorderDate.split(' ')[0] : '';
  const deliveryTime = (preorderDate && preorderDate.split(' ').length > 1)
    ? preorderDate.split(' ')[1].substring(0, 5)
    : '';

  const formattedDeliveryDate = useMemo(() => {
    if (!deliveryDate) return '';
    try {
      const parts = deliveryDate.trim().split('-');
      if (parts.length === 3) {
        const year = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10) - 1;
        const day = parseInt(parts[2], 10);
        const d = new Date(year, month, day);
        if (!isNaN(d.getTime())) {
          return d.toLocaleDateString(i18n.language === 'ar' ? 'ar-QA' : 'en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          });
        }
      }
      return deliveryDate;
    } catch {
      return deliveryDate;
    }
  }, [deliveryDate, i18n.language]);

  const formattedDeliveryTime = useMemo(() => {
    if (!deliveryTime) return '';
    try {
      const parts = deliveryTime.trim().split(':');
      if (parts.length >= 2) {
        const hour = parseInt(parts[0], 10);
        const minute = parts[1];
        const ampm = hour >= 12 && hour < 24 ? 'PM' : 'AM';
        const displayHour = hour === 0 || hour === 24 ? 12 : hour > 12 ? hour - 12 : hour;
        return `${displayHour}:${minute} ${ampm}`;
      }
      return deliveryTime;
    } catch {
      return deliveryTime;
    }
  }, [deliveryTime]);

  const { data: checkoutDetailsResponse, isLoading: loadingCheckout } = useCheckoutDetails(
    customerId,
    cartId,
    deliveryDate,
    deliveryTime,
  );

  const { mutate: placeOrder, isPending: placingOrder } = useCheckout();
  const { mutate: applyPromocode, isPending: applyingPromo } =
    useApplyPromocode();
  const { mutate: redeemLoyalty, isPending: redeemingLoyalty } =
    useRedeemLoyalty();

  const { data: loyaltyPointsResponse, isLoading: loadingLoyaltyPoints } =
    useLoyaltyPoints(customerId);
  const availableLoyaltyPoints =
    loyaltyPointsResponse?.data?.total_loyalty_points ?? 0;

  const cartData = (cartResponse?.data as any)?.cart;
  const checkoutData = checkoutDetailsResponse?.data;

  const items = checkoutData?.cart_items || cartData?.items || [];
  const subtotal = checkoutData?.subtotal ?? cartData?.subtotal ?? 0;
  const totalAmount = checkoutData?.total_amount ?? cartData?.total_amount ?? 0;

  const baseAmountAfterPromo =
    promoDiscount > 0
      ? (discountedTotal ?? Math.max(0, totalAmount - promoDiscount))
      : totalAmount;

  const finalPayableTotal =
    isLoyaltyApplied && loyaltyData?.final_total !== undefined
      ? loyaltyData.final_total
      : Math.max(0, baseAmountAfterPromo - loyaltyDiscount);

  useEffect(() => {
    const fetchCustomer = async () => {
      const id = await AsyncStorage.getItem('customerId');
      if (id) {
        setCustomerId(id);
      }
    };
    fetchCustomer();
  }, []);

  useEffect(() => {
    const loadSpecialRequest = async () => {
      try {
        const persisted = await AsyncStorage.getItem(`special_request_${cartId}`);
        setSpecialRequest(persisted !== null ? persisted : '');
      } catch (e) {
        console.error('Failed to load persisted special request in checkout', e);
      }
    };
    loadSpecialRequest();
  }, [cartId]);

  // Listen to AppState changes to auto-verify payment status when returning to app
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextAppState: AppStateStatus) => {
      if (
        appState.current.match(/inactive|background/) &&
        nextAppState === 'active'
      ) {
        // App returned to foreground
        if (createdOrderId || createdOrderUniqueId) {
          handleVerifyPayment(createdOrderId, createdOrderUniqueId, true);
        }
      }
      appState.current = nextAppState;
    });

    return () => {
      subscription.remove();
    };
  }, [createdOrderId, createdOrderUniqueId]);


  const clearSpecialRequestData = async () => {
    try {
      if (customerId && cartId) {
        cartService.specialRequest(cartId, customerId, '', null).catch((e: any) => {
          console.log('[CheckoutScreen] clearSpecialRequest error on backend:', e);
        });
      }
      const allKeys = await AsyncStorage.getAllKeys();
      const specialReqKeys = allKeys.filter(
        k => k.startsWith('special_request_') || k.startsWith('special_request'),
      );
      if (specialReqKeys.length > 0) {
        await AsyncStorage.multiRemove(specialReqKeys);
      }
      queryClient.setQueryData(['cart', customerId], null);
    } catch (err) {
      console.error('Failed to clear special request data:', err);
    }
  };

  // Helper: Evaluate isPaid
  const evaluateIsPaid = (order: any): boolean => {
    const condA = order.payment_status === 2;
    const condB = order.payment_status_text?.toLowerCase() === 'paid';
    const condC = order.payment_status_text?.toLowerCase() === 'success';
    return condA || condB || condC;
  };

  const handleVerifyPayment = async (
    orderId: number | string | null,
    uniqueId: string | null = null,
    isSilent = false
  ): Promise<boolean> => {
    if (!customerId) return false;
    if (!isSilent) {
      setIsVerifyingPayment(true);
    }
    try {
      let isPaid = false;
      let order = null;
      const maxAttempts = 5;
      const delayMs = 3000;

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        const response = await orderService.getOrderHistory(customerId);
        const orders = response.data?.orders || [];

        order = orders.find((o: any) => 
          (orderId !== null && (o.id === orderId || String(o.id) === String(orderId) || o.unique_id === String(orderId))) || 
          (uniqueId !== null && (o.unique_id === uniqueId || String(o.id) === String(uniqueId)))
        );

        if (order) {
          isPaid = evaluateIsPaid(order);
          if (isPaid) {
            break;
          }
        }

        if (attempt < maxAttempts && !isPaid) {
          await new Promise<void>(resolve => setTimeout(resolve, delayMs));
        }
      }

      if (order && isPaid) {
        Toast.show({
          type: 'success',
          text1: 'Order Placed',
          text2: 'Your order has been placed successfully!',
        });
        invalidatePostOrderQueries();
        
        clearSpecialRequestData();
        setAppliedPromoCode('');
        setPromoDiscount(0);
        setDiscountedTotal(null);
        onClearPromoCode?.();

        setCreatedOrderId(null);
        setCreatedOrderUniqueId(null);
        setSuccessOrderId(order.unique_id);
        return true;
      } else if (order && !isPaid) {
        if (!isSilent) {
          Toast.show({
            type: 'info',
            text1: 'Payment Pending',
            text2: 'We could not verify your payment. Please try again if you completed the payment.',
          });
        }
      } else {
        if (!isSilent) {
          Toast.show({
            type: 'error',
            text1: 'Error',
            text2: 'Order details not found.',
          });
        }
      }
      return false;
    } catch (err: any) {
      console.error('Error verifying payment status:', err);
      if (!isSilent) {
        Toast.show({
          type: 'error',
          text1: 'Error',
          text2: err.message || 'Failed to verify payment status.',
        });
      }
      return false;
    } finally {
      if (!isSilent) {
        setIsVerifyingPayment(false);
      }
    }
  };

  const handleRedeemLoyalty = () => {
    if (!customerId) return;
    const currentAmountAfterPromo =
      promoDiscount > 0
        ? (discountedTotal ?? Math.max(0, totalAmount - promoDiscount))
        : totalAmount;

    redeemLoyalty(
      {
        customer_id: customerId,
        total_amount: totalAmount,
        amount_after_promo: currentAmountAfterPromo,
        use_loyalty: 1,
      },
      {
        onSuccess: res => {
          if (res.data) {
            setLoyaltyData(res.data);
            setLoyaltyDiscount(res.data.loyalty_discount ?? 0);
            setIsLoyaltyApplied(true);
          }
        },
      },
    );
  };

  const handleRemoveLoyalty = () => {
    setIsLoyaltyApplied(false);
    setLoyaltyDiscount(0);
    setLoyaltyData(null);
    Toast.show({
      type: 'info',
      text1: t('checkout.loyaltyPoints', 'Loyalty Points'),
      text2: 'Loyalty points redemption removed.',
    });
  };

  const handlePlaceOrder = () => {
    if (!customerId) return;

    const isRedeemed = Boolean(
      isLoyaltyApplied &&
        (loyaltyDiscount > 0 || (loyaltyData?.loyalty_points_redeemed ?? 0) > 0),
    );

    const orderPayload = {
      customer_id: customerId,
      cart_id: cartId,
      address_id: String(selectedAddress.id),
      use_wallet: 0,
      payment_type: paymentMethod === 'cash' ? 1 : 2,
      promo_code: appliedPromoCode || undefined,
      use_loyalty: isRedeemed ? 1 : 0,
    };

    console.log('🛒 [CheckoutScreen] handlePlaceOrder called with payload:', orderPayload);

    placeOrder(
      orderPayload,
      {
        onSuccess: response => {
          console.log('✅ [CheckoutScreen] placeOrder onSuccess:', response);
          if (response.requires_payment && response.data?.payment_url) {
            const rawOrderId = response.data.order_id || null;
            const rawUniqueId =
              response.data.unique_id ||
              (response.data as any).temp_order_id ||
              (typeof rawOrderId === 'string' && rawOrderId.startsWith('GRND')
                ? rawOrderId
                : null);

            setCreatedOrderId(rawOrderId);
            setCreatedOrderUniqueId(rawUniqueId);
            setPaymentError(null);
            setPaymentLoading(true);
            hasHttpErrorRef.current = false;
            paymentCompletedRef.current = false;
            setWebViewKey(prev => prev + 1);
            setPaymentUrl(response.data.payment_url);
            console.log(
              '💳 [CheckoutScreen] Opening payment WebView:',
              response.data.payment_url,
              'OrderId:',
              rawOrderId,
              'UniqueId:',
              rawUniqueId,
            );
          } else {
            invalidatePostOrderQueries();
            
            clearSpecialRequestData();
            setAppliedPromoCode('');
            setPromoDiscount(0);
            setDiscountedTotal(null);
            onClearPromoCode?.();

            Toast.show({
              type: 'success',
              text1: t('checkout.orderPlaced', 'Order Placed'),
              text2: response.message || 'Your order has been placed successfully!',
            });

            const displayId = response.data?.unique_id || (response.data?.order_id ? String(response.data.order_id) : 'success');
            setSuccessOrderId(displayId);
          }
        },
        onError: error => {
          console.error('❌ [CheckoutScreen] Failed to place order:', error);
        },
      },
    );
  };

  if (paymentUrl) {
    if (paymentError) {
      return (
        <PaymentFailedView
          paymentError={paymentError}
          createdOrderUniqueId={createdOrderUniqueId}
          createdOrderId={createdOrderId}
          onRetryPayment={() => {
            setPaymentLoading(true);
            hasHttpErrorRef.current = false;
            paymentCompletedRef.current = false;
            setWebViewKey(prev => prev + 1);
            setPaymentError(null);
          }}
          onBackToCheckout={() => {
            setPaymentError(null);
            setPaymentLoading(true);
            hasHttpErrorRef.current = false;
            paymentCompletedRef.current = false;
            setPaymentUrl('');
          }}
        />
      );
    }

    const injectedScript = `
      (function() {
        var logoUrl = "https://grandbakeryb2c.preview.gingertechnologies.app/assets/images/brand/logo.png";

        function applyPaymentStyles() {
          try {
            // 1. Ensure viewport meta tag exists
            if (!document.querySelector('meta[name="viewport"]')) {
              var meta = document.createElement('meta');
              meta.name = 'viewport';
              meta.content = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no';
              if (document.head) document.head.appendChild(meta);
            }

            // 2. Inject CSS rules for merchant header, logo, and text truncation fixes
            if (!document.getElementById('custom-payment-page-fixes')) {
              var style = document.createElement('style');
              style.id = 'custom-payment-page-fixes';
              style.innerHTML = \`
                * {
                  word-break: normal !important;
                  word-wrap: normal !important;
                  overflow-wrap: normal !important;
                  hyphens: none !important;
                  -webkit-hyphens: none !important;
                }
                /* Prevent text truncation or premature clipping in header and titles */
                .merchant-name, .merchant-title, .header-title, [class*="merchant"], [class*="title"], [class*="name"], [class*="header"] {
                  word-break: keep-all !important;
                  overflow-wrap: normal !important;
                  white-space: normal !important;
                  text-overflow: clip !important;
                  max-width: none !important;
                  overflow: visible !important;
                }
                /* Ensure logo image / placeholder has adequate dimensions and is visible */
                img[src*="logo"], [class*="logo"] img, .merchant-logo, .brand-logo, [class*="logo"] {
                  max-width: 140px !important;
                  max-height: 80px !important;
                  object-fit: contain !important;
                }
              \`;
              if (document.head) document.head.appendChild(style);
            }

            // 3. Fix broken or missing logo images and placeholders
            var imgs = document.querySelectorAll('img, svg, [class*="logo"], [class*="image"], [class*="avatar"]');
            imgs.forEach(function(el) {
              if (el.tagName && el.tagName.toLowerCase() === 'img') {
                var src = (el.getAttribute('src') || '').toLowerCase();
                var alt = (el.getAttribute('alt') || '').toLowerCase();
                var cls = (el.className || '').toLowerCase();
                var parentCls = (el.parentElement && el.parentElement.className || '').toLowerCase();
                var isLogo = !src || src.includes('logo') || alt.includes('logo') || alt.includes('baker') || cls.includes('logo') || parentCls.includes('logo');

                if (isLogo) {
                  if (!el.src || el.complete && (el.naturalWidth === 0 || el.naturalHeight === 0)) {
                    el.src = logoUrl;
                  }
                  el.onerror = function() {
                    this.onerror = null;
                    this.src = logoUrl;
                  };
                }
              }
            });

            // 4. Also inspect image placeholder boxes (e.g., SVG/div placeholder displayed before image loads)
            var placeholders = document.querySelectorAll('[class*="placeholder"], [class*="thumbnail"], [class*="avatar"], [class*="logo"]');
            placeholders.forEach(function(el) {
              var text = (el.innerText || '').toLowerCase();
              if (el.tagName.toLowerCase() !== 'img' && (text.length === 0 || text.includes('logo') || text.includes('baker'))) {
                var existingImg = el.querySelector('img');
                if (!existingImg) {
                  var newImg = document.createElement('img');
                  newImg.src = logoUrl;
                  newImg.style.width = '100%';
                  newImg.style.height = '100%';
                  newImg.style.objectFit = 'contain';
                  newImg.style.display = 'block';
                  el.innerHTML = '';
                  el.appendChild(newImg);
                } else if (!existingImg.src || existingImg.complete && existingImg.naturalWidth === 0) {
                  existingImg.src = logoUrl;
                }
              }
            });

            // 5. Fix truncated text: "Grand Central Baker" -> "Grand Central Bakery" & "Bake ry" -> "Bakery"
            var textNodes = document.querySelectorAll('h1, h2, h3, h4, h5, span, p, div, a, label');
            for (var i = 0; i < textNodes.length; i++) {
              var node = textNodes[i];
              if (node.children.length === 0 && node.innerText) {
                var raw = node.innerText;
                if (/Grand\\s+Central\\s+Baker(?!y)/i.test(raw)) {
                  node.innerText = raw.replace(/Grand\\s+Central\\s+Baker(?!y)/gi, 'Grand Central Bakery');
                  node.style.whiteSpace = 'nowrap';
                  node.style.overflow = 'visible';
                } else if (/Bake\\s+ry/i.test(raw)) {
                  node.innerText = raw.replace(/Bake\\s+ry/gi, 'Bakery');
                  node.style.whiteSpace = 'nowrap';
                  node.style.overflow = 'visible';
                }
              }
            }
          } catch(e) {}
        }

        applyPaymentStyles();
        if (document.readyState === 'loading') {
          document.addEventListener('DOMContentLoaded', applyPaymentStyles);
        }
        var count = 0;
        var interval = setInterval(function() {
          applyPaymentStyles();
          count++;
          if (count > 30) clearInterval(interval);
        }, 400);
        true;
      })();
    `;

    const handlePaymentSuccess = (
      orderId: number | string | null,
      uniqueId: string | null = null,
    ) => {
      console.log('🎉 [CheckoutScreen] handlePaymentSuccess called:', { orderId, uniqueId });
      paymentCompletedRef.current = true;
      setPaymentUrl('');
      setPaymentError(null);
      Toast.show({
        type: 'success',
        text1: 'Order Placed',
        text2: 'Your order has been placed successfully!',
      });
      invalidatePostOrderQueries();

      clearSpecialRequestData();
      setAppliedPromoCode('');
      setPromoDiscount(0);
      setDiscountedTotal(null);
      onClearPromoCode?.();

      const displayId =
        uniqueId ||
        (orderId && orderId === createdOrderId ? createdOrderUniqueId : null) ||
        (orderId ? String(orderId) : null) ||
        createdOrderUniqueId ||
        'success';

      setCreatedOrderId(null);
      setCreatedOrderUniqueId(null);
      setSuccessOrderId(displayId);
    };

    const handlePaymentFailure = (message?: string, source?: string) => {
      const errMsg = message || 'The payment process was unsuccessful or canceled.';
      console.log(
        `❌ [CheckoutScreen] handlePaymentFailure called [Source: ${source || 'unknown'}]:`,
        errMsg,
        'currentUrl:',
        currentUrlRef.current,
      );
      paymentCompletedRef.current = true;
      setPaymentError(errMsg);
      Toast.show({
        type: 'error',
        text1: 'Payment Failed',
        text2: errMsg,
      });
    };

    const onMessageHandler = (event: any) => {
      try {
        const rawData = event.nativeEvent.data;
        console.log('📩 [CheckoutScreen] onMessageHandler received:', rawData);
        let d: any;
        try {
          d = JSON.parse(rawData);
        } catch (error) {
          return;
        }

        if (d && typeof d === 'object') {
          const innerData = d.data;
          if (
            innerData &&
            typeof innerData === 'object' &&
            ('status' in innerData || 'payment_status' in innerData)
          ) {
            const statusVal = (
              innerData.status ||
              innerData.payment_status ||
              ''
            )
              .toString()
              .toLowerCase();
            const orderUniqueId =
              innerData.order_unique_id ||
              innerData.unique_id ||
              createdOrderUniqueId;
            const orderIdNum =
              innerData.order_id || innerData.id || createdOrderId;

            if (statusVal === 'paid' || statusVal === 'success') {
              handlePaymentSuccess(orderIdNum, orderUniqueId);
            } else if (
              statusVal === 'failed' ||
              statusVal === 'cancelled' ||
              statusVal === 'canceled'
            ) {
              handlePaymentFailure(
                d.message ||
                  `Payment status: ${
                    innerData.status || innerData.payment_status
                  }`,
                'onMessage innerData statusVal',
              );
            }
          } else if (d.status === 'success') {
            const orderUniqueId = d.data?.order_id || d.unique_id || null;
            const orderIdNum = d.order_id || d.data?.order_id || createdOrderId;
            handlePaymentSuccess(
              orderIdNum,
              orderUniqueId || createdOrderUniqueId,
            );
          } else if (d.status === 'failed') {
            handlePaymentFailure(
              d.message || 'Payment failed',
              'onMessage d.status failed',
            );
          } else if (d.success === true && !d.status) {
            const orderIdNum = d.order_id || createdOrderId;
            const uniqueId = d.unique_id || null;
            handlePaymentSuccess(orderIdNum, uniqueId || createdOrderUniqueId);
          } else if (d.success === false) {
            handlePaymentFailure(
              d.message || d.error,
              'onMessage d.success false',
            );
          }
        }
      } catch (error) {
        console.error('Error in message handler:', error);
      }
    };

    const handleNavigationStateChange = async (navState: any) => {
      const { url } = navState;
      currentUrlRef.current = url;
      console.log('🧭 [WebView] Navigation State Change:', url, 'Loading:', navState.loading);

      // Strip query parameters that might contain "error", "cancel" or "fail" as parameter NAMES (like errorUrl=... or cancelUrl=...)
      const cleanedUrl = url.replace(/[?&](?:errorUrl|cancelUrl|failedUrl|error_url|cancel_url)=[^&#]*/gi, '');

      const isFailure =
        cleanedUrl.includes('/payment/fail') ||
        cleanedUrl.includes('/payment/cancel') ||
        cleanedUrl.includes('/payment/error') ||
        cleanedUrl.includes('/fail') ||
        cleanedUrl.includes('/cancel') ||
        cleanedUrl.includes('/decline') ||
        cleanedUrl.includes('success=false') ||
        cleanedUrl.includes('status=failed') ||
        cleanedUrl.includes('status=cancelled') ||
        cleanedUrl.includes('status=canceled') ||
        cleanedUrl.includes('payment_status=failed') ||
        cleanedUrl.includes('result=failed');

      if (isFailure && !navState.loading) {
        console.log('❌ [WebView] Navigation detected failure URL:', url);
        const reasonMatch = url.match(/[?&](?:message|error|reason)=([^&#]*)/);
        const reason = reasonMatch ? decodeURIComponent(reasonMatch[1]) : undefined;
        handlePaymentFailure(reason, 'handleNavigationStateChange');
      }
    };

    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Header
          title={t('checkout.title')}
          onBack={() => {
            setPaymentError(null);
            setPaymentLoading(true);
            hasHttpErrorRef.current = false;
            paymentCompletedRef.current = false;
            setPaymentUrl('');
          }}
          containerStyle={{
            backgroundColor: colors.background,
            paddingBottom: sh(16),
            paddingTop: insets.top + sh(12),
          }}
        />
        <WebView
          ref={webViewRef}
          key={webViewKey}
          style={{ flex: 1 }}
          source={{ uri: paymentUrl }}
          injectedJavaScript={injectedScript}
          injectedJavaScriptBeforeContentLoaded={injectedScript}
          userAgent={
            Platform.OS === 'ios'
              ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
              : 'Mozilla/5.0 (Linux; Android 14; Mobile) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Mobile Safari/537.36'
          }
          javaScriptEnabled={true}
          domStorageEnabled={true}
          thirdPartyCookiesEnabled={true}
          sharedCookiesEnabled={true}
          cacheEnabled={true}
          mixedContentMode="always"
          originWhitelist={['*']}
          javaScriptCanOpenWindowsAutomatically={true}
          setSupportMultipleWindows={false}
          allowsInlineMediaPlayback={true}
          startInLoadingState={false}
          onLoadStart={() => {
            console.log('🌐 [WebView] onLoadStart');
            setPaymentLoading(true);
            hasHttpErrorRef.current = false;
          }}
          onLoadEnd={() => {
            console.log('🌐 [WebView] onLoadEnd for URL:', currentUrlRef.current);
            setPaymentLoading(false);

            if (webViewRef.current) {
              webViewRef.current.injectJavaScript(injectedScript);
            }

            const currentUrl = currentUrlRef.current;
            const isCallback =
              (currentUrl.includes('/success') || currentUrl.includes('success=true') || currentUrl.includes('/callback')) &&
              !currentUrl.includes('fail') && !currentUrl.includes('error') && !currentUrl.includes('cancel');

            if (isCallback && webViewRef.current) {
              console.log('🎯 [WebView] Callback URL detected! Injecting listener and verifying payment...');
              webViewRef.current.injectJavaScript(`
                setTimeout(function() {
                  window.ReactNativeWebView.postMessage(document.body.innerText);
                }, 500);
                true;
              `);

              // Fallback if JSON parsing fails or backend is slow
              setTimeout(async () => {
                if (!paymentCompletedRef.current && !hasHttpErrorRef.current) {
                  const verified = await handleVerifyPayment(createdOrderId, createdOrderUniqueId, true);
                  if (verified) {
                    handlePaymentSuccess(createdOrderId, createdOrderUniqueId);
                  } else {
                    hasHttpErrorRef.current = true;
                    handlePaymentFailure('The payment process was unsuccessful or canceled.', 'onLoadEnd fallback');
                  }
                }
              }, 4000);
            }
          }}
          onMessage={onMessageHandler}
          onNavigationStateChange={handleNavigationStateChange}
          onError={(syntheticEvent) => {
            const { nativeEvent } = syntheticEvent;
            console.log('⚠️ [WebView] onError:', nativeEvent);
            // Ignore NSURLErrorCancelled (-999 on iOS is standard on navigation redirects)
            // and 102 (WebKit frame load interrupted)
            if (nativeEvent.code === -999 || nativeEvent.code === 102) {
              return;
            }
            hasHttpErrorRef.current = true;
            handlePaymentFailure(nativeEvent.description || 'The payment process was unsuccessful or canceled.', 'onError');
          }}
          onHttpError={async (syntheticEvent) => {
            const { nativeEvent } = syntheticEvent;
            const errorUrl = nativeEvent.url || '';
            const statusCode = nativeEvent.statusCode;
            console.log('⚠️ [WebView] onHttpError status:', statusCode, 'url:', errorUrl);

            // ONLY handle HTTP error if it happened on the callback URL!
            // Never fail payment on subresources (fonts, favicons, analytics, 403 challenge, etc.)
            const isCallbackUrl =
              errorUrl.includes('/success') ||
              errorUrl.includes('success=true') ||
              errorUrl.includes('/callback');

            if (statusCode >= 400 && isCallbackUrl) {
              console.log('⚠️ [WebView] HTTP Error on callback URL! Verifying order status...');
              hasHttpErrorRef.current = true; // prevent default success flow
              setPaymentLoading(true);
              const verified = await handleVerifyPayment(createdOrderId, createdOrderUniqueId, true);
              if (verified) {
                handlePaymentSuccess(createdOrderId, createdOrderUniqueId);
                return;
              } else {
                handlePaymentFailure('The payment process was unsuccessful or canceled.', 'onHttpError callback');
              }
            }
          }}
        />
        {paymentLoading && (
          <View
            pointerEvents="none"
            style={[StyleSheet.absoluteFill, { justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(255,255,255,0.3)' }]}
          >
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        )}
      </View>
    );
  }

  if (successOrderId !== null) {
    return (
      <OrderSuccessView
        successOrderId={successOrderId}
        preorderDate={preorderDate}
        onGoToOrders={onGoToOrders}
        onOrderPlaced={onOrderPlaced}
        onBack={onBack}
        onGoToHome={onGoToHome}
      />
    );
  }

  if (loadingCart || loadingCheckout) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Header
          title={t('checkout.title')}
          onBack={onBack}
          containerStyle={{
            backgroundColor: colors.background,
            paddingBottom: sh(16),
            paddingTop: insets.top + sh(12),
          }}
        />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <Header
        title={t('checkout.title')}
        onBack={onBack}
        containerStyle={{
          backgroundColor: colors.background,
          paddingBottom: sh(16),
          paddingTop: insets.top + sh(12),
        }}
      />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: insets.bottom + sh(100) },
        ]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Delivery Address Section */}
        <View style={[styles.section, { backgroundColor: colors.card }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {t('checkout.deliveryAddress')}
          </Text>
          <View style={styles.addressContainer}>
            {selectedAddress.label || selectedAddress.address_label ? (
              <Text style={[styles.addressName, { color: colors.text }]}>
                {selectedAddress.label || selectedAddress.address_label}
              </Text>
            ) : null}
            {selectedAddress.name ? (
              <Text
                style={[
                  styles.addressText,
                  { color: colors.text, fontFamily: colors.fontMedium },
                ]}
              >
                {selectedAddress.name}
              </Text>
            ) : null}
            <Text style={[styles.addressText, { color: colors.textMuted }]}>
              {[
                selectedAddress.apartment || selectedAddress.flat
                  ? `${t('orderHistory.apartment')}: ${selectedAddress.apartment || selectedAddress.flat}`
                  : '',
                selectedAddress.floor
                  ? `${t('orderHistory.floor')}: ${selectedAddress.floor}`
                  : '',
                selectedAddress.building,
                selectedAddress.street,
                selectedAddress.zone,
              ]
                .filter(Boolean)
                .join(', ')}
            </Text>
            {selectedAddress.additional_directions && (
              <Text style={[styles.addressText, { color: colors.textMuted }]}>
                {selectedAddress.additional_directions}
              </Text>
            )}
            <Text style={[styles.addressPhone, { color: colors.textMuted }]}>
              {selectedAddress.phone_no || selectedAddress.phone}
            </Text>
          </View>
        </View>

        {/* Delivery Date & Time Section */}
        {preorderDate ? (
          <View style={[styles.section, { backgroundColor: colors.card }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              {t('checkout.deliverySchedule')}
            </Text>
            <View style={styles.deliveryScheduleContainer}>
              <View
                style={[
                  styles.deliveryScheduleIconContainer,
                  { backgroundColor: colors.primary + '15' },
                ]}
              >
                <Image
                  source={Images.calendar}
                  style={[
                    styles.deliveryScheduleIcon,
                    { tintColor: colors.primary },
                  ]}
                  resizeMode="contain"
                />
              </View>
              <View style={styles.deliveryScheduleDetails}>
                <Text
                  style={[
                    styles.deliveryScheduleDate,
                    { color: colors.text },
                  ]}
                >
                  {formattedDeliveryDate || deliveryDate}
                </Text>
                {formattedDeliveryTime ? (
                  <Text
                    style={[
                      styles.deliveryScheduleTime,
                      { color: colors.primary },
                    ]}
                  >
                    {formattedDeliveryTime}
                  </Text>
                ) : null}
              </View>
            </View>
          </View>
        ) : null}

        {/* Promo Code Section */}
        <View style={[styles.section, { backgroundColor: colors.card }]}>
          <CouponSection
            colors={colors}
            applying={applyingPromo}
            onViewAll={onViewAllPromos}
            preFilledCode={preFilledPromoCode}
            onApply={code => {
              const trimmed = (code || '').trim();
              if (!trimmed) {
                Toast.show({
                  type: 'error',
                  text1: t('checkout.promoCode', 'Promo Code'),
                  text2: t('checkout.promoCodeRequired', 'Please enter a promo code'),
                });
                return;
              }
              if (customerId) {
                applyPromocode(
                  {
                    grandTotal: totalAmount,
                    customerId,
                    promoCode: trimmed,
                    cartId,
                  },
                  {
                    onSuccess: res => {
                      const newDiscount = res.discount ?? 0;
                      const newDiscountedTotal =
                        res.grand_total_after_discount ?? null;
                      setPromoDiscount(newDiscount);
                      setDiscountedTotal(newDiscountedTotal);
                      setAppliedPromoCode(code);

                      // If loyalty is already applied, recalculate loyalty with new amount_after_promo
                      if (isLoyaltyApplied) {
                        const newAmountAfterPromo =
                          newDiscountedTotal ??
                          Math.max(0, totalAmount - newDiscount);
                        redeemLoyalty(
                          {
                            customer_id: customerId,
                            total_amount: totalAmount,
                            amount_after_promo: newAmountAfterPromo,
                            use_loyalty: 1,
                          },
                          {
                            onSuccess: loyRes => {
                              if (loyRes.data) {
                                setLoyaltyData(loyRes.data);
                                setLoyaltyDiscount(
                                  loyRes.data.loyalty_discount ?? 0,
                                );
                              }
                            },
                          },
                        );
                      }
                    },
                  },
                );
              }
            }}
          />
        </View>

        {/* Loyalty Points Section */}
        <View style={[styles.section, { backgroundColor: colors.card }]}>
          <LoyaltySection
            colors={colors}
            availablePoints={availableLoyaltyPoints}
            loadingPoints={loadingLoyaltyPoints}
            onRedeem={handleRedeemLoyalty}
            onRemove={handleRemoveLoyalty}
            isRedeeming={redeemingLoyalty}
            isRedeemed={isLoyaltyApplied}
            redeemedData={loyaltyData}
          />
        </View>

        {/* Order Summary Section */}
        <View style={[styles.section, { backgroundColor: colors.card }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {t('checkout.orderSummary')}
          </Text>
          {items.map((item: any, index: number) => (
            <View key={index} style={styles.orderItem}>
              <Text
                style={[styles.orderItemName, { color: colors.text }]}
                numberOfLines={1}
              >
                {item.product_name}
              </Text>
              <Text style={[styles.orderItemQty, { color: colors.textMuted }]}>
                x{item.quantity}
              </Text>
              <Text style={[styles.orderItemPrice, { color: colors.text }]}>
                QAR {item.total.toFixed(2)}
              </Text>
            </View>
          ))}
          <View
            style={[styles.divider, { backgroundColor: colors.borderSubtle }]}
          />
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabel, { color: colors.textMuted }]}>
              {t('checkout.subtotal')}
            </Text>
            <Text style={[styles.summaryValue, { color: colors.text }]}>
              QAR {subtotal.toFixed(2)}
            </Text>
          </View>
          {promoDiscount > 0 && (
            <View style={styles.summaryRow}>
              <Text
                style={[
                  styles.summaryLabel,
                  { color: colors.success || '#2E7D32' },
                ]}
              >
                Promo Discount
              </Text>
              <Text
                style={[
                  styles.summaryValue,
                  { color: colors.success || '#2E7D32' },
                ]}
              >
                - QAR {promoDiscount.toFixed(2)}
              </Text>
            </View>
          )}
          {isLoyaltyApplied && loyaltyDiscount > 0 && (
            <View style={styles.summaryRow}>
              <Text
                style={[
                  styles.summaryLabel,
                  { color: colors.success || '#2E7D32' },
                ]}
              >
                {t('checkout.loyaltyDiscount', 'Loyalty Discount')}
                {loyaltyData?.loyalty_points_redeemed
                  ? ` (${loyaltyData.loyalty_points_redeemed} pts)`
                  : ''}
              </Text>
              <Text
                style={[
                  styles.summaryValue,
                  { color: colors.success || '#2E7D32' },
                ]}
              >
                - QAR {loyaltyDiscount.toFixed(2)}
              </Text>
            </View>
          )}
          <View style={styles.summaryRow}>
            <Text style={[styles.summaryLabelBold, { color: colors.text }]}>
              {t('checkout.total')}
            </Text>
            <Text style={[styles.summaryValueBold, { color: colors.primary }]}>
              QAR {finalPayableTotal.toFixed(2)}
            </Text>
          </View>
        </View>

        {/* Special Request Section */}
        {!!specialRequest && (
          <View style={[styles.section, { backgroundColor: colors.card }]}>
            <Text style={[styles.sectionTitle, { color: colors.text }]}>
              Special Request
            </Text>
            <View style={styles.addressContainer}>
              <Text style={[styles.addressText, { color: colors.text }]}>
                {specialRequest}
              </Text>
            </View>
          </View>
        )}

        {/* Payment Method Section */}
        <View style={[styles.section, { backgroundColor: colors.card }]}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            {t('checkout.paymentMethod')}
          </Text>
          <TouchableOpacity
            style={[
              styles.paymentOption,
              { borderColor: colors.border },
              paymentMethod === 'cash' && {
                borderColor: colors.primary,
                backgroundColor: colors.primaryLight || '#FFF8F2',
              },
            ]}
            onPress={() => setPaymentMethod('cash')}
            activeOpacity={0.7}
          >
            <View
              style={[
                styles.radioOuter,
                { borderColor: colors.border },
                paymentMethod === 'cash' && { borderColor: colors.primary },
              ]}
            >
              {paymentMethod === 'cash' && (
                <View
                  style={[
                    styles.radioInner,
                    { backgroundColor: colors.primary },
                  ]}
                />
              )}
            </View>
            <Text style={[styles.paymentText, { color: colors.text }]}>
              {t('checkout.cashOnDelivery')}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.paymentOption,
              { borderColor: colors.border },
              paymentMethod === 'online' && {
                borderColor: colors.primary,
                backgroundColor: colors.primaryLight || '#FFF8F2',
              },
            ]}
            onPress={() => setPaymentMethod('online')}
            activeOpacity={0.7}
          >
            <View
              style={[
                styles.radioOuter,
                { borderColor: colors.border },
                paymentMethod === 'online' && { borderColor: colors.primary },
              ]}
            >
              {paymentMethod === 'online' && (
                <View
                  style={[
                    styles.radioInner,
                    { backgroundColor: colors.primary },
                  ]}
                />
              )}
            </View>
            <Text style={[styles.paymentText, { color: colors.text }]}>
              {t('checkout.payOnline')}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Place Order Button */}
      <View
        style={[
          styles.placeOrderContainer,
          {
            paddingBottom: insets.bottom + sh(20),
            backgroundColor: colors.card,
            borderTopColor: colors.borderSubtle,
          },
        ]}
      >
        <TouchableOpacity
          style={[
            styles.placeOrderButton,
            { backgroundColor: colors.primary },
            placingOrder && { opacity: 0.6 },
          ]}
          onPress={handlePlaceOrder}
          disabled={placingOrder}
          activeOpacity={0.8}
        >
          {placingOrder ? (
            <ActivityIndicator size="small" color={colors.white} />
          ) : (
            <Text style={styles.placeOrderButtonText}>
              {t('checkout.placeOrder')}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

const createStyles = (colors: any) => StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: sw(20),
  },
  section: {
    borderRadius: sw(16),
    padding: sw(20),
    marginBottom: sh(16),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: fs(18),
    fontFamily: colors.fontSemiBold,
    marginBottom: sh(16),
  },
  addressContainer: {
    gap: sh(8),
  },
  addressName: {
    fontSize: fs(16),
    fontFamily: colors.fontSemiBold,
  },
  addressText: {
    fontSize: fs(14),
    lineHeight: fs(20),
    fontFamily: colors.fontRegular,
  },
  addressPhone: {
    fontSize: fs(14),
    fontFamily: colors.fontRegular,
  },
  deliveryScheduleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  deliveryScheduleIconContainer: {
    width: sw(44),
    height: sw(44),
    borderRadius: sw(12),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: sw(12),
  },
  deliveryScheduleIcon: {
    width: sw(22),
    height: sw(22),
  },
  deliveryScheduleDetails: {
    flex: 1,
    justifyContent: 'center',
    gap: sh(2),
  },
  deliveryScheduleDate: {
    fontSize: fs(15),
    fontFamily: colors.fontSemiBold,
  },
  deliveryScheduleTime: {
    fontSize: fs(14),
    fontFamily: colors.fontSemiBold,
  },
  orderItem: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: sh(12),
  },
  orderItemName: {
    flex: 1,
    fontSize: fs(14),
    fontFamily: colors.fontMedium,
  },
  orderItemQty: {
    fontSize: fs(14),
    fontFamily: colors.fontRegular,
    marginHorizontal: sw(12),
    flexShrink: 0,
  },
  orderItemPrice: {
    fontSize: fs(14),
    fontFamily: colors.fontSemiBold,
    flexShrink: 0,
  },
  divider: {
    height: 1,
    marginVertical: sh(12),
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: sh(8),
  },
  summaryLabel: {
    fontSize: fs(14),
    fontFamily: colors.fontRegular,
    flexShrink: 1,
    marginRight: sw(12),
  },
  summaryValue: {
    fontSize: fs(14),
    fontFamily: colors.fontRegular,
    flexShrink: 0,
  },
  summaryLabelBold: {
    fontSize: fs(16),
    fontFamily: colors.fontBold,
    flexShrink: 1,
    marginRight: sw(12),
  },
  summaryValueBold: {
    fontSize: fs(18),
    fontFamily: colors.fontBold,
    flexShrink: 0,
  },
  paymentOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: sw(16),
    borderRadius: sw(12),
    borderWidth: 1.5,
    marginBottom: sh(12),
  },
  radioOuter: {
    width: sw(22),
    height: sw(22),
    borderRadius: sw(11),
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: sw(12),
  },
  radioInner: {
    width: sw(12),
    height: sw(12),
    borderRadius: sw(6),
  },
  checkboxOuter: {
    width: sw(22),
    height: sw(22),
    borderRadius: sw(4),
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: sw(12),
  },
  checkmark: {
    color: '#FFFFFF',
    fontSize: fs(14),
    fontFamily: colors.fontBold,
  },
  paymentText: {
    fontSize: fs(15),
    fontFamily: colors.fontMedium,
  },
  placeOrderContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: sw(20),
    borderTopWidth: 1,
  },
  placeOrderButton: {
    height: sh(52),
    borderRadius: sw(26),
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeOrderButtonText: {
    color: '#FFFFFF',
    fontSize: fs(16),
    fontFamily: colors.fontSemiBold,
  },
  waitingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: sw(32),
  },
  waitingTitle: {
    fontSize: fs(22),
    fontFamily: colors.fontBold,
    marginBottom: sh(12),
    textAlign: 'center',
  },
  waitingDescription: {
    fontSize: fs(14),
    fontFamily: colors.fontRegular,
    textAlign: 'center',
    lineHeight: fs(22),
    marginBottom: sh(32),
  },
  verifyingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: sw(8),
    marginBottom: sh(20),
  },
  verifyingText: {
    fontSize: fs(14),
    fontFamily: colors.fontMedium,
  },
  waitingButton: {
    width: '100%',
    height: sh(52),
    borderRadius: sw(26),
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: sh(12),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  waitingButtonText: {
    color: '#FFFFFF',
    fontSize: fs(16),
    fontFamily: colors.fontSemiBold,
  },
  waitingButtonSecondary: {
    width: '100%',
    height: sh(52),
    borderRadius: sw(26),
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: sh(24),
  },
  waitingButtonSecondaryText: {
    fontSize: fs(16),
    fontFamily: colors.fontSemiBold,
  },
  cancelWaitingButton: {
    paddingVertical: sh(8),
  },
  cancelWaitingButtonText: {
    fontSize: fs(15),
    fontFamily: colors.fontMedium,
    textDecorationLine: 'underline',
  },
});

export default CheckoutScreen;
