export interface PreparationTimeSource {
  preparation_time_value?: number | string | null;
  preparation_time_unit?: string | null;
  preparation_time_formatted?: string | null;
  preparation_time_minutes?: number | null;
  preparation_time?: string | null;
}

export interface EarliestDeliverySlot {
  date: Date;
  minutesFromMidnight: number;
  inclusive: boolean;
}

const UNIT_PATTERN = /\b(hours?|hrs?|minutes?|mins?|days?)\b/gi;
const FORMATTED_UNIT_PATTERN = /(\d+(?:\.\d+)?\s*)?\b(hours?|hrs?|minutes?|mins?|days?)\b/gi;

const translateUnitToArabic = (unitWord: string, value?: number): string => {
  const lower = unitWord.toLowerCase();
  const useSingular = value === 1 || (value !== undefined && value >= 11);

  if (lower.startsWith('hour') || lower.startsWith('hr')) {
    return useSingular ? 'ساعة' : 'ساعات';
  }
  if (lower.startsWith('minute') || lower.startsWith('min')) {
    return useSingular ? 'دقيقة' : 'دقائق';
  }
  if (lower.startsWith('day')) {
    return useSingular ? 'يوم' : 'أيام';
  }
  return unitWord;
};

/**
 * Translates English preparation time unit words (Hours, Minutes, Days) inside a string
 * into Arabic when isArabic is true.
 */
export const formatPreparationTimeText = (
  text?: string | null,
  isArabic: boolean = false,
): string | null => {
  if (!text || typeof text !== 'string') return null;
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (!isArabic) return trimmed;

  return trimmed.replace(
    FORMATTED_UNIT_PATTERN,
    (_match, numPart = '', unitWord: string) => {
      const numericValue = numPart ? parseFloat(numPart) : undefined;
      return `${numPart}${translateUnitToArabic(unitWord, numericValue)}`;
    },
  );
};

/**
 * Formats a product's preparation/cooking time, translating Hours, Minutes, and Days
 * from preparation_time_unit (or preparation_time_formatted) into Arabic when isArabic is true.
 */
export const formatPreparationTime = (
  source?: PreparationTimeSource | null,
  isArabic: boolean = false,
): string | null => {
  if (!source) return null;

  const hasValue =
    source.preparation_time_value !== undefined &&
    source.preparation_time_value !== null &&
    String(source.preparation_time_value).trim() !== '';
  const unit = source.preparation_time_unit?.trim();
  const formatted = source.preparation_time_formatted?.trim();

  if (hasValue && unit) {
    const rawValue = String(source.preparation_time_value).trim();
    const numericValue = Number(rawValue);
    const parsedNum = isNaN(numericValue) ? undefined : numericValue;

    if (parsedNum === undefined || parsedNum > 0) {
      if (isArabic) {
        UNIT_PATTERN.lastIndex = 0;
        if (UNIT_PATTERN.test(unit)) {
          UNIT_PATTERN.lastIndex = 0;
          const translatedUnit = unit.replace(UNIT_PATTERN, word =>
            translateUnitToArabic(word, parsedNum),
          );
          return `${rawValue} ${translatedUnit}`;
        }
      } else {
        return formatted || `${rawValue} ${unit}`;
      }
    }
  }

  if (formatted) {
    return formatPreparationTimeText(formatted, isArabic);
  }

  if (
    source.preparation_time_minutes !== undefined &&
    source.preparation_time_minutes !== null &&
    source.preparation_time_minutes > 0
  ) {
    const mins = source.preparation_time_minutes;
    return isArabic
      ? `${mins} ${translateUnitToArabic('minutes', mins)}`
      : `${mins} mins`;
  }

  return null;
};

const convertUnitValueToMinutes = (value: number, unit: string): number => {
  const lower = unit.trim().toLowerCase();
  if (lower.startsWith('day')) {
    return value * 24 * 60;
  }
  if (lower.startsWith('hour') || lower.startsWith('hr')) {
    return value * 60;
  }
  if (lower.startsWith('min')) {
    return value;
  }
  return 0;
};

/**
 * Extracts a preparation time duration in minutes from any supported product/cart fields.
 */
export const getPreparationTimeMinutes = (
  source?: PreparationTimeSource | null,
): number => {
  if (!source) return 0;

  if (
    source.preparation_time_minutes !== undefined &&
    source.preparation_time_minutes !== null
  ) {
    const mins = Number(source.preparation_time_minutes);
    if (Number.isFinite(mins) && mins > 0) {
      return Math.round(mins);
    }
  }

  const hasValue =
    source.preparation_time_value !== undefined &&
    source.preparation_time_value !== null &&
    String(source.preparation_time_value).trim() !== '';
  const unit = source.preparation_time_unit?.trim();

  if (hasValue && unit) {
    const parsed = parseFloat(String(source.preparation_time_value).trim());
    if (Number.isFinite(parsed) && parsed > 0) {
      const converted = convertUnitValueToMinutes(parsed, unit);
      if (converted > 0) {
        return Math.round(converted);
      }
    }
  }

  const text = source.preparation_time_formatted || source.preparation_time;
  if (text && typeof text === 'string') {
    const tokenPattern = /(\d+(?:\.\d+)?)\s*(days?|hours?|hrs?|minutes?|mins?)/gi;
    let total = 0;
    let match: RegExpExecArray | null;
    while ((match = tokenPattern.exec(text)) !== null) {
      const num = parseFloat(match[1]);
      if (Number.isFinite(num) && num > 0) {
        total += convertUnitValueToMinutes(num, match[2]);
      }
    }
    if (total > 0) {
      return Math.round(total);
    }
  }

  return 0;
};

/**
 * Returns the maximum preparation time in minutes across all cart items,
 * falling back to a catalog product lookup map when cart items omit prep fields.
 */
export const getMaxCartPreparationMinutes = (
  cartItems: Array<PreparationTimeSource & { product_id?: string | number }>,
  catalogLookup?: Map<string, PreparationTimeSource>,
): number => {
  if (!Array.isArray(cartItems) || cartItems.length === 0) return 0;

  let maxMinutes = 0;
  for (const item of cartItems) {
    const directMinutes = getPreparationTimeMinutes(item);
    let itemMinutes = directMinutes;
    if (itemMinutes <= 0 && catalogLookup && item.product_id !== undefined) {
      const catalogItem = catalogLookup.get(String(item.product_id));
      itemMinutes = getPreparationTimeMinutes(catalogItem);
    }
    if (itemMinutes > maxMinutes) {
      maxMinutes = itemMinutes;
    }
  }
  return maxMinutes;
};

/**
 * Formats a duration in minutes into a human-readable string (e.g. "12 hrs", "1 hr 30 mins").
 */
export const formatMinutesAsDuration = (
  totalMinutes: number,
  isArabic: boolean = false,
): string => {
  if (!Number.isFinite(totalMinutes) || totalMinutes <= 0) return '';
  const rounded = Math.round(totalMinutes);
  const hours = Math.floor(rounded / 60);
  const mins = rounded % 60;

  const parts: string[] = [];
  if (hours > 0) {
    if (isArabic) {
      parts.push(`${hours} ${translateUnitToArabic('hours', hours)}`);
    } else {
      parts.push(`${hours} ${hours === 1 ? 'hr' : 'hrs'}`);
    }
  }
  if (mins > 0) {
    if (isArabic) {
      parts.push(`${mins} ${translateUnitToArabic('minutes', mins)}`);
    } else {
      parts.push(`${mins} ${mins === 1 ? 'min' : 'mins'}`);
    }
  }
  return parts.join(' ');
};

/**
 * Calculates the earliest delivery date and time-of-day (minutes from midnight)
 * by accumulating `prepMinutes` strictly within daily working hours
 * (`workStartMinutes` .. `workEndMinutes`), carrying remaining time into future days.
 */
export const calculateEarliestDeliverySlot = (
  now: Date,
  workStartMinutes: number,
  workEndMinutes: number,
  prepMinutes: number,
): EarliestDeliverySlot => {
  const todayStart = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  );
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  if (prepMinutes <= 0) {
    return {
      date: todayStart,
      minutesFromMidnight: nowMinutes,
      inclusive: false,
    };
  }

  const dailyWorkingMinutes = workEndMinutes - workStartMinutes;
  if (dailyWorkingMinutes <= 0) {
    const totalMinutes = nowMinutes + prepMinutes;
    const daysToAdd = Math.floor(totalMinutes / 1440);
    const targetDate = new Date(todayStart);
    targetDate.setDate(targetDate.getDate() + daysToAdd);
    return {
      date: targetDate,
      minutesFromMidnight: totalMinutes % 1440,
      inclusive: true,
    };
  }

  const cursorDate = new Date(todayStart);
  let cursorMinutes: number;

  if (nowMinutes < workStartMinutes) {
    cursorMinutes = workStartMinutes;
  } else if (nowMinutes < workEndMinutes) {
    cursorMinutes = nowMinutes;
  } else {
    cursorDate.setDate(cursorDate.getDate() + 1);
    cursorMinutes = workStartMinutes;
  }

  let remaining = prepMinutes;
  while (remaining > 0) {
    const availableInDay = workEndMinutes - cursorMinutes;
    if (remaining <= availableInDay) {
      return {
        date: cursorDate,
        minutesFromMidnight: cursorMinutes + remaining,
        inclusive: true,
      };
    }
    remaining -= availableInDay;
    cursorDate.setDate(cursorDate.getDate() + 1);
    cursorMinutes = workStartMinutes;
  }

  return {
    date: cursorDate,
    minutesFromMidnight: cursorMinutes,
    inclusive: true,
  };
};

/**
 * Returns true if the given `(selectedDate, hour, minute)` slot falls inside
 * the disabled past/preparation-time window before `earliestSlot`.
 */
export const isTimeSlotDisabled = (
  selectedDate: Date,
  hour: number,
  minute: number,
  earliestSlot: EarliestDeliverySlot,
): boolean => {
  const selectedDayStart = new Date(
    selectedDate.getFullYear(),
    selectedDate.getMonth(),
    selectedDate.getDate(),
  ).getTime();
  const earliestDayStart = new Date(
    earliestSlot.date.getFullYear(),
    earliestSlot.date.getMonth(),
    earliestSlot.date.getDate(),
  ).getTime();

  if (selectedDayStart < earliestDayStart) {
    return true;
  }
  if (selectedDayStart > earliestDayStart) {
    return false;
  }

  const slotMinutes = hour * 60 + minute;
  return earliestSlot.inclusive
    ? slotMinutes < earliestSlot.minutesFromMidnight
    : slotMinutes <= earliestSlot.minutesFromMidnight;
};

/**
 * Finds the first 15-minute working-hour slot on or after `earliestSlot`
 * that is enabled (not disabled).
 */
export const findFirstBookableSlot = (
  earliestSlot: EarliestDeliverySlot,
  startHour: number,
  startMinute: number,
  endHour: number,
  endMinute: number,
  maxDate?: Date,
): { date: Date; hour: number; minute: number } | null => {
  const MAX_LOOKAHEAD_DAYS = 60;
  for (let dayOffset = 0; dayOffset <= MAX_LOOKAHEAD_DAYS; dayOffset++) {
    const candidateDate = new Date(
      earliestSlot.date.getFullYear(),
      earliestSlot.date.getMonth(),
      earliestSlot.date.getDate() + dayOffset,
    );
    if (maxDate && candidateDate > maxDate) {
      return null;
    }

    for (let h = startHour; h <= endHour; h++) {
      for (const m of [0, 15, 30, 45]) {
        if (h === startHour && m < startMinute) continue;
        if (h === endHour && m > endMinute) continue;
        if (!isTimeSlotDisabled(candidateDate, h, m, earliestSlot)) {
          return { date: candidateDate, hour: h, minute: m };
        }
      }
    }
  }
  return null;
};
