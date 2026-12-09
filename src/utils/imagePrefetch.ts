import { Image } from 'react-native';
import { BASE_URL } from '../constants/api';
import { Category } from '../services/api/category';
import { Offer } from '../services/api/offer';
import { Department } from '../services/api/department';

// Cache of already prefetched/queued URLs in the current session
const prefetchedUrls = new Set<string>();
const completedDepartmentUrls = new Set<string>();
const departmentListeners = new Set<() => void>();

const notifyDepartmentImageReady = () => {
  departmentListeners.forEach(listener => {
    try {
      listener();
    } catch {
      // ignore
    }
  });
};

export const subscribeDepartmentImageReady = (
  listener: () => void,
): (() => void) => {
  departmentListeners.add(listener);
  return () => {
    departmentListeners.delete(listener);
  };
};

export const isDepartmentImageReady = (imagePath?: string | null): boolean => {
  const full = getFullImageUrl(imagePath);
  return full ? completedDepartmentUrls.has(full) : false;
};

export const markDepartmentImageReady = (imagePath?: string | null): void => {
  const full = getFullImageUrl(imagePath);
  if (full) {
    completedDepartmentUrls.add(full);
  }
};

/**
 * Normalizes an image path to a full URI and ensures exact URL matching
 * between prefetch cache keys and component render sources.
 */
export const getFullImageUrl = (imagePath?: string | null): string | null => {
  if (!imagePath || typeof imagePath !== 'string') return null;
  const trimmed = imagePath.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  const cleanPath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  return `${BASE_URL}${cleanPath}`;
};

/**
 * Checks whether a given URL has already been queued or prefetched.
 */
export const isUrlPrefetched = (url?: string | null): boolean => {
  if (!url) return false;
  const full = getFullImageUrl(url);
  return full ? prefetchedUrls.has(full) : false;
};

/**
 * Prefetches remote image URLs into native disk/memory cache.
 * - High priority items (default first 6) are prefetched immediately in parallel
 * - Remaining items (capped by maxPrefetch) are fetched in small background batches
 *   to prevent socket starvation.
 */
export const prefetchImageUrls = async (
  imageUrls: (string | null | undefined)[],
  highPriorityCount: number = 6,
  maxPrefetch: number = 16,
): Promise<void> => {
  if (!imageUrls || imageUrls.length === 0) return;

  const validUrls = imageUrls
    .map(url => getFullImageUrl(url))
    .filter((url): url is string => Boolean(url && !prefetchedUrls.has(url)))
    .slice(0, maxPrefetch);

  if (validUrls.length === 0) return;

  // Mark selected URLs as queued
  validUrls.forEach(url => prefetchedUrls.add(url));

  const highPriority = validUrls.slice(0, highPriorityCount);
  const background = validUrls.slice(highPriorityCount);

  await Promise.allSettled(
    highPriority.map(url => Image.prefetch(url).catch(() => {})),
  );

  if (background.length > 0) {
    const processBackground = async () => {
      const batchSize = 3;
      for (let i = 0; i < background.length; i += batchSize) {
        const batch = background.slice(i, i + batchSize);
        await Promise.allSettled(
          batch.map(url => Image.prefetch(url).catch(() => {})),
        );
        await new Promise<void>(resolve => setTimeout(() => resolve(), 80));
      }
    };

    processBackground().catch(() => {});
  }
};

/**
 * Prefetches initial above-the-fold and near-viewport product images.
 */
export const prefetchProductsImages = (
  products: Array<{ image?: string | null }>,
  priorityCount: number = 6,
): void => {
  if (!products || products.length === 0) return;
  const urls = products.slice(0, 16).map(p => p?.image).filter(Boolean);
  prefetchImageUrls(urls, priorityCount, 16).catch(() => {});
};

/**
 * Prefetches banner images from category items.
 */
export const prefetchCategoriesImages = (categories: Category[]): void => {
  if (!categories || categories.length === 0) return;
  const urls = categories.map(c => c.image).filter(Boolean);
  prefetchImageUrls(urls, 4, 10).catch(() => {});
};

/**
 * Prefetches banner images from offer items.
 */
export const prefetchOffersImages = (offers: Offer[]): void => {
  if (!offers || offers.length === 0) return;
  const urls: string[] = [];
  offers.forEach(o => {
    if (o.image_en) urls.push(o.image_en);
    if (o.image_ar) urls.push(o.image_ar);
  });
  prefetchImageUrls(urls, 4, 10).catch(() => {});
};

/**
 * Prefetches department images in parallel so visible and off-screen items load quickly.
 */
export const prefetchDepartmentsImages = (departments: Department[]): void => {
  if (!departments || departments.length === 0) return;
  const validUrls = departments
    .map(d => getFullImageUrl(d.image))
    .filter((url): url is string => Boolean(url && !prefetchedUrls.has(url)));

  if (validUrls.length === 0) return;
  validUrls.forEach(url => prefetchedUrls.add(url));

  const prefetchSingle = async (url: string) => {
    try {
      await Image.prefetch(url);
      completedDepartmentUrls.add(url);
      notifyDepartmentImageReady();
    } catch {
      // ignore prefetch errors; Image component will attempt/handle errors directly
    }
  };

  const highPriority = validUrls.slice(0, 6);
  const background = validUrls.slice(6);

  Promise.allSettled(highPriority.map(prefetchSingle))
    .then(async () => {
      const batchSize = 4;
      for (let i = 0; i < background.length; i += batchSize) {
        const batch = background.slice(i, i + batchSize);
        await Promise.allSettled(batch.map(prefetchSingle));
      }
    })
    .catch(() => {});
};
