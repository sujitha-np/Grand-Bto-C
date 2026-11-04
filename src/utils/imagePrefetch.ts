import { Image } from 'react-native';
import { BASE_URL } from '../constants/api';
import { Category } from '../services/api/category';
import { Offer } from '../services/api/offer';
import { Department } from '../services/api/department';

// Cache of already prefetched URLs in the current session
const prefetchedUrls = new Set<string>();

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
 * Implements smart priority-based batching:
 * - High priority items (default first 8) are prefetched immediately in parallel
 * - Remaining items are scheduled in small background batches (size 3) with micro-delays
 *   to prevent socket starvation and maintain 60fps UI responsiveness.
 */
export const prefetchImageUrls = async (
  imageUrls: (string | null | undefined)[],
  highPriorityCount: number = 8,
): Promise<void> => {
  if (!imageUrls || imageUrls.length === 0) return;

  const validUrls = imageUrls
    .map(url => getFullImageUrl(url))
    .filter((url): url is string => Boolean(url && !prefetchedUrls.has(url)));

  if (validUrls.length === 0) return;

  // Mark all as queued
  validUrls.forEach(url => prefetchedUrls.add(url));

  const highPriority = validUrls.slice(0, highPriorityCount);
  const background = validUrls.slice(highPriorityCount);

  // Fetch high priority images immediately in parallel
  await Promise.allSettled(
    highPriority.map(url => Image.prefetch(url).catch(() => {})),
  );

  // Fetch remaining images in background batches of 3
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
 * Prefetches product images with high priority for the visible viewport.
 */
export const prefetchProductsImages = (
  products: Array<{ image?: string | null }>,
  priorityCount: number = 8,
): void => {
  if (!products || products.length === 0) return;
  const urls = products.map(p => p?.image).filter(Boolean);
  prefetchImageUrls(urls, priorityCount).catch(() => {});
};

/**
 * Prefetches all banner images from category items.
 */
export const prefetchCategoriesImages = (categories: Category[]): void => {
  if (!categories || categories.length === 0) return;
  const urls = categories.map(c => c.image).filter(Boolean);
  prefetchImageUrls(urls, 6).catch(() => {});
};

/**
 * Prefetches all banner images from offer items.
 */
export const prefetchOffersImages = (offers: Offer[]): void => {
  if (!offers || offers.length === 0) return;
  const urls: string[] = [];
  offers.forEach(o => {
    if (o.image_en) urls.push(o.image_en);
    if (o.image_ar) urls.push(o.image_ar);
  });
  prefetchImageUrls(urls, 4).catch(() => {});
};

/**
 * Prefetches all department images.
 * Department images can be very large raw camera uploads (20MB+), so they are fetched
 * sequentially in the background to avoid monopolizing network bandwidth for products.
 */
export const prefetchDepartmentsImages = (departments: Department[]): void => {
  if (!departments || departments.length === 0) return;
  const urls = departments.map(d => d.image).filter(Boolean);
  const validUrls = urls
    .map(url => getFullImageUrl(url))
    .filter((url): url is string => Boolean(url && !prefetchedUrls.has(url)));

  if (validUrls.length === 0) return;
  validUrls.forEach(url => prefetchedUrls.add(url));

  const processDepartmentsSequentially = async () => {
    // Delay slightly so lighter product and category images complete first
    await new Promise<void>(resolve => setTimeout(() => resolve(), 400));
    for (const url of validUrls) {
      try {
        await Image.prefetch(url);
      } catch (e) {
        // ignore
      }
      await new Promise<void>(resolve => setTimeout(() => resolve(), 200));
    }
  };

  processDepartmentsSequentially().catch(() => {});
};
