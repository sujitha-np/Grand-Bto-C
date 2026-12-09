import {
  getPreparationTimeMinutes,
  getMaxCartPreparationMinutes,
  formatMinutesAsDuration,
  calculateEarliestDeliverySlot,
  isTimeSlotDisabled,
  findFirstBookableSlot,
} from '../src/utils/preparationTime';

describe('preparationTime calculation helpers', () => {
  describe('getPreparationTimeMinutes', () => {
    it('reads preparation_time_minutes when present', () => {
      expect(getPreparationTimeMinutes({ preparation_time_minutes: 720 })).toBe(
        720,
      );
    });

    it('converts preparation_time_value and unit in hours, minutes, and days', () => {
      expect(
        getPreparationTimeMinutes({
          preparation_time_value: 12,
          preparation_time_unit: 'Hours',
        }),
      ).toBe(720);
      expect(
        getPreparationTimeMinutes({
          preparation_time_value: '45',
          preparation_time_unit: 'mins',
        }),
      ).toBe(45);
      expect(
        getPreparationTimeMinutes({
          preparation_time_value: 1,
          preparation_time_unit: 'day',
        }),
      ).toBe(1440);
    });

    it('parses formatted strings when numeric fields are absent', () => {
      expect(
        getPreparationTimeMinutes({ preparation_time_formatted: '12 hours' }),
      ).toBe(720);
      expect(
        getPreparationTimeMinutes({ preparation_time: '1 hr 30 mins' }),
      ).toBe(90);
    });

    it('returns 0 for missing or zero values', () => {
      expect(getPreparationTimeMinutes(null)).toBe(0);
      expect(getPreparationTimeMinutes({ preparation_time_minutes: 0 })).toBe(
        0,
      );
    });
  });

  describe('getMaxCartPreparationMinutes', () => {
    it('returns the maximum preparation time across cart items and catalog fallback', () => {
      const cartItems = [
        { product_id: '101', preparation_time_minutes: 30 },
        { product_id: '102' },
        { product_id: '103', preparation_time_value: 2, preparation_time_unit: 'hours' },
      ];
      const catalog = new Map([
        ['102', { preparation_time_value: 12, preparation_time_unit: 'Hours' }],
      ]);

      expect(getMaxCartPreparationMinutes(cartItems, catalog)).toBe(720);
    });

    it('returns 0 for an empty cart', () => {
      expect(getMaxCartPreparationMinutes([])).toBe(0);
    });
  });

  describe('formatMinutesAsDuration', () => {
    it('formats hours and minutes cleanly in English and Arabic', () => {
      expect(formatMinutesAsDuration(720, false)).toBe('12 hrs');
      expect(formatMinutesAsDuration(90, false)).toBe('1 hr 30 mins');
      expect(formatMinutesAsDuration(720, true)).toBe('12 ساعة');
    });
  });

  describe('working-hours accumulation and disabled slots', () => {
    const WORK_START = 7 * 60; // 7:00 AM
    const WORK_END = 22 * 60; // 10:00 PM (15 working hrs/day)

    it('calculates 12 hr within the same day when enough working hours remain', () => {
      const now = new Date(2026, 11, 9, 9, 0, 0); // Dec 9, 9:00 AM
      const earliest = calculateEarliestDeliverySlot(
        now,
        WORK_START,
        WORK_END,
        12 * 60,
      );

      expect(earliest.date.getDate()).toBe(9);
      expect(earliest.minutesFromMidnight).toBe(21 * 60); // 9:00 PM

      const dec9 = new Date(2026, 11, 9);
      expect(isTimeSlotDisabled(dec9, 20, 45, earliest)).toBe(true);
      expect(isTimeSlotDisabled(dec9, 21, 0, earliest)).toBe(false);
      expect(isTimeSlotDisabled(dec9, 22, 0, earliest)).toBe(false);

      const dec10 = new Date(2026, 11, 10);
      expect(isTimeSlotDisabled(dec10, 7, 0, earliest)).toBe(false);
    });

    it('carries remaining working hours into the next day when crossing closing time', () => {
      const now = new Date(2026, 11, 9, 14, 0, 0); // Dec 9, 2:00 PM (8h left today)
      const earliest = calculateEarliestDeliverySlot(
        now,
        WORK_START,
        WORK_END,
        12 * 60,
      );

      // 8h today (2 PM -> 10 PM) + 4h tomorrow (7 AM -> 11 AM)
      expect(earliest.date.getFullYear()).toBe(2026);
      expect(earliest.date.getMonth()).toBe(11);
      expect(earliest.date.getDate()).toBe(10);
      expect(earliest.minutesFromMidnight).toBe(11 * 60); // 11:00 AM

      const dec9 = new Date(2026, 11, 9);
      expect(isTimeSlotDisabled(dec9, 7, 0, earliest)).toBe(true);
      expect(isTimeSlotDisabled(dec9, 22, 0, earliest)).toBe(true);

      const dec10 = new Date(2026, 11, 10);
      expect(isTimeSlotDisabled(dec10, 7, 0, earliest)).toBe(true);
      expect(isTimeSlotDisabled(dec10, 10, 45, earliest)).toBe(true);
      expect(isTimeSlotDisabled(dec10, 11, 0, earliest)).toBe(false);
      expect(isTimeSlotDisabled(dec10, 15, 30, earliest)).toBe(false);
    });

    it('starts counting from opening time when current time is before working hours', () => {
      const now = new Date(2026, 11, 9, 5, 30, 0); // Dec 9, 5:30 AM
      const earliest = calculateEarliestDeliverySlot(
        now,
        WORK_START,
        WORK_END,
        12 * 60,
      );

      expect(earliest.date.getDate()).toBe(9);
      expect(earliest.minutesFromMidnight).toBe(19 * 60); // 7:00 AM + 12h = 7:00 PM
    });

    it('starts counting from next day opening time when current time is after closing time', () => {
      const now = new Date(2026, 11, 9, 23, 0, 0); // Dec 9, 11:00 PM
      const earliest = calculateEarliestDeliverySlot(
        now,
        WORK_START,
        WORK_END,
        12 * 60,
      );

      expect(earliest.date.getDate()).toBe(10);
      expect(earliest.minutesFromMidnight).toBe(19 * 60); // 7:00 PM on Dec 10
    });

    it('handles multi-day preparation time across multiple working days', () => {
      const now = new Date(2026, 11, 9, 14, 0, 0); // Dec 9, 2:00 PM
      const earliest = calculateEarliestDeliverySlot(
        now,
        WORK_START,
        WORK_END,
        24 * 60,
      );

      // 8h Dec 9 + 15h Dec 10 + 1h Dec 11 => Dec 11, 8:00 AM
      expect(earliest.date.getDate()).toBe(11);
      expect(earliest.minutesFromMidnight).toBe(8 * 60);
    });

    it('disables past slots on today when preparation time is 0', () => {
      const now = new Date(2026, 11, 9, 10, 20, 0); // 10:20 AM
      const earliest = calculateEarliestDeliverySlot(
        now,
        WORK_START,
        WORK_END,
        0,
      );

      const dec9 = new Date(2026, 11, 9);
      expect(isTimeSlotDisabled(dec9, 10, 15, earliest)).toBe(true);
      expect(isTimeSlotDisabled(dec9, 10, 30, earliest)).toBe(false);

      const dec10 = new Date(2026, 11, 10);
      expect(isTimeSlotDisabled(dec10, 7, 0, earliest)).toBe(false);
    });

    it('finds the first bookable 15-minute slot on or after earliestSlot', () => {
      const now = new Date(2026, 11, 9, 14, 5, 0); // 2:05 PM -> +12h in 7AM-10PM = Dec 10 11:05 AM
      const earliest = calculateEarliestDeliverySlot(
        now,
        WORK_START,
        WORK_END,
        12 * 60,
      );
      const bookable = findFirstBookableSlot(earliest, 7, 0, 22, 0);

      expect(bookable).not.toBeNull();
      expect(bookable?.date.getDate()).toBe(10);
      expect(bookable?.hour).toBe(11);
      expect(bookable?.minute).toBe(15);
    });

    it('calculates from 10:00 AM up to closing working hour rather than from opening hour', () => {
      // Example: working hours 5:00 AM - 7:00 PM (14h/day), current time 10:00 AM, prep = 12h
      // From 10:00 AM to 7:00 PM = 9h today; remaining 3h on next day from 5:00 AM -> 8:00 AM
      const now = new Date(2026, 11, 9, 10, 0, 0);
      const earliest = calculateEarliestDeliverySlot(
        now,
        5 * 60,
        19 * 60,
        12 * 60,
      );

      expect(earliest.date.getDate()).toBe(10);
      expect(earliest.minutesFromMidnight).toBe(8 * 60); // 8:00 AM next day (not 5:00 PM today)
    });
  });
});
