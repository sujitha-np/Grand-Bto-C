import AsyncStorage from '@react-native-async-storage/async-storage';
import { clearReadNotificationIds } from './notifications';

let cachedToken: string | null | undefined;
let cachedCustomerId: string | null | undefined;

const logAuthToken = (source: string, token: string | null | undefined): void => {
  if (__DEV__) {
    console.log(`🔑 [AUTH] Token (${source}):`, token || 'NOT FOUND');
  }
};

/**
 * Hydrates in-memory auth credentials from a startup multiGet batch
 * so subsequent API calls avoid AsyncStorage bridge round-trips.
 */
export const hydrateAuthStorage = (
  token: string | null,
  customerId: string | null,
): void => {
  cachedToken = token;
  cachedCustomerId = customerId;
  logAuthToken('startup', token);
};

export const getAuthToken = async (): Promise<string | null> => {
  if (cachedToken !== undefined) {
    return cachedToken;
  }
  try {
    const token = await AsyncStorage.getItem('userToken');
    cachedToken = token;
    logAuthToken('loaded', token);
    return token;
  } catch {
    return null;
  }
};

export const getCachedCustomerId = async (): Promise<string | null> => {
  if (cachedCustomerId !== undefined) {
    return cachedCustomerId;
  }
  try {
    const id = await AsyncStorage.getItem('customerId');
    cachedCustomerId = id;
    return id;
  } catch {
    return null;
  }
};

export const setAuthCredentials = async (
  customerId: string | number,
  token?: string | null,
): Promise<void> => {
  const idStr = String(customerId);
  cachedCustomerId = idStr;
  const writes: [string, string][] = [['customerId', idStr]];
  if (token) {
    cachedToken = token;
    writes.push(['userToken', token]);
    logAuthToken('saved', token);
  }
  await AsyncStorage.multiSet(writes);
};

export const clearAuthCredentials = async (): Promise<void> => {
  cachedToken = null;
  cachedCustomerId = null;
  await Promise.all([
    AsyncStorage.multiRemove(['customerId', 'userToken']),
    clearReadNotificationIds(),
  ]);
};
