import AsyncStorage from '@react-native-async-storage/async-storage';
import { Images } from '../assets/images';

const READ_NOTIFS_KEY = 'read_notification_ids';
const SEEDED_PREFIX = 'notifications_seeded_';
let cachedReadIds: number[] | null = null;
let cachedSeededCustomerId: string | null = null;

export const getNotificationIcon = (type?: string) => {
  switch (type) {
    case 'order_placed':
    case 'order_status':
    case 'order_status_updated':
    case 'order_cancelled':
    case 'order':
      return Images.orderActive;
    case 'offer':
    case 'promo':
      return Images.coupon;
    default:
      return Images.notification;
  }
};

/**
 * Checks whether a notification item is read, handling boolean, numeric (0/1),
 * string ("0"/"1", "false"/"true"), and read_at timestamp values.
 */
export const isNotificationRead = (notification: {
  is_read?: unknown;
  read_at?: string | null;
}): boolean => {
  const val = notification?.is_read;
  if (val !== undefined && val !== null) {
    return val === true || val === 1 || val === '1' || val === 'true';
  }
  return Boolean(notification?.read_at);
};

export const getCachedReadNotificationIds = (): number[] => cachedReadIds || [];

export const getReadNotificationIds = async (): Promise<number[]> => {
  if (cachedReadIds !== null) {
    return cachedReadIds;
  }
  try {
    const raw = await AsyncStorage.getItem(READ_NOTIFS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    const normalized = Array.isArray(parsed)
      ? parsed.map(Number).filter(id => !isNaN(id))
      : [];
    cachedReadIds = normalized;
    return normalized;
  } catch {
    return [];
  }
};

export const markNotificationsAsRead = async (
  notificationIds: (number | string)[],
): Promise<number[]> => {
  try {
    const existing = await getReadNotificationIds();
    const incoming = notificationIds.map(Number).filter(id => !isNaN(id));
    const combined = Array.from(new Set([...existing, ...incoming]));
    cachedReadIds = combined;
    await AsyncStorage.setItem(READ_NOTIFS_KEY, JSON.stringify(combined));
    return combined;
  } catch (e) {
    console.error('Error marking notifications as read:', e);
    return cachedReadIds || [];
  }
};

export const isNotificationsSeededSync = (customerId?: string | number): boolean =>
  Boolean(customerId && cachedSeededCustomerId === String(customerId));

export const syncInitialReadNotifications = async (
  notifications:
    | Array<{
        id: number | string;
        is_read?: unknown;
        read_at?: string | null;
      }>
    | undefined,
  customerId?: string | number,
): Promise<number[]> => {
  const existingReadIds = await getReadNotificationIds();
  if (!customerId || notifications === undefined) {
    return existingReadIds;
  }

  const customerKey = String(customerId);
  if (cachedSeededCustomerId === customerKey) {
    return existingReadIds;
  }

  const seededKey = `${SEEDED_PREFIX}${customerKey}`;
  try {
    const alreadySeeded = await AsyncStorage.getItem(seededKey);
    if (alreadySeeded) {
      cachedSeededCustomerId = customerKey;
      return existingReadIds;
    }

    const maxExistingReadId =
      existingReadIds.length > 0 ? Math.max(...existingReadIds) : 0;

    const idsToSeed = notifications
      .filter(n => {
        const id = Number(n.id);
        if (isNaN(id)) return false;
        if (!isNotificationRead(n)) return false;
        return maxExistingReadId === 0 || id <= maxExistingReadId;
      })
      .map(n => Number(n.id));

    cachedSeededCustomerId = customerKey;
    await AsyncStorage.setItem(seededKey, '1');

    if (idsToSeed.length > 0) {
      return markNotificationsAsRead(idsToSeed);
    }
  } catch {
    // Ignore storage errors
  }

  return existingReadIds;
};

export const clearReadNotificationIds = async (): Promise<void> => {
  cachedReadIds = [];
  cachedSeededCustomerId = null;
  try {
    const keys = await AsyncStorage.getAllKeys();
    const seededKeys = keys.filter(k => k.startsWith(SEEDED_PREFIX));
    await AsyncStorage.multiRemove([READ_NOTIFS_KEY, ...seededKeys]);
  } catch {
    // Ignore storage errors
  }
};
