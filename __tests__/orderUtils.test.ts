import {
  formatOrderDateText,
  formatOrderTimeText,
} from '../src/utils/orderUtils';

describe('orderUtils date and time formatting', () => {
  it('formats date and time from order_date timestamp', () => {
    const orderDate = '2026-12-11 07:45:00';
    expect(formatOrderDateText(orderDate)).toBe('Dec 11, 2026');
    expect(formatOrderTimeText(orderDate)).toBe('7:45 AM');
  });

  it('formats afternoon time correctly', () => {
    const orderDate = '2026-12-11 16:30:00';
    expect(formatOrderDateText(orderDate)).toBe('Dec 11, 2026');
    expect(formatOrderTimeText(orderDate)).toBe('4:30 PM');
  });

  it('returns empty time when input has no time component', () => {
    const dateOnly = '2026-12-11';
    expect(formatOrderDateText(dateOnly)).toBe('Dec 11, 2026');
    expect(formatOrderTimeText(dateOnly)).toBe('');
  });

  it('handles null or empty values gracefully', () => {
    expect(formatOrderDateText(null)).toBe('');
    expect(formatOrderTimeText(null)).toBe('');
    expect(formatOrderTimeText('')).toBe('');
  });
});
