import { SavedAddress } from '../services/api/address';

export interface AddressFormatLabels {
  floor?: string;
  apartment?: string;
}

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const hasLabeledValue = (
  text: string,
  labels: string[],
  value: string,
): boolean => {
  const escapedVal = escapeRegex(value);
  const labelGroup = labels.join('|');
  const boundaryStart = '(?:^|[^\\p{L}\\p{N}_])';
  const boundaryEnd = '(?:$|[^\\p{L}\\p{N}_])';

  const prefixPattern = new RegExp(
    `${boundaryStart}(?:${labelGroup})[\\s.:#-]*${escapedVal}${boundaryEnd}`,
    'iu',
  );
  const suffixPattern = new RegExp(
    `${boundaryStart}${escapedVal}(?:st|nd|rd|th)?[\\s.:#-]+(?:${labelGroup})${boundaryEnd}`,
    'iu',
  );

  return prefixPattern.test(text) || suffixPattern.test(text);
};

/**
 * Formats a saved address into a single display line, ensuring floor and
 * apartment numbers are included even when backend `formatted_address` omits them.
 */
export const formatSavedAddressLine = (
  address: SavedAddress,
  labels?: AddressFormatLabels,
): string => {
  const floorLabel = labels?.floor || 'Floor';
  const apartmentLabel = labels?.apartment || 'Apt';
  const floor = (address.floor || '').trim();
  const apartment = (address.apartment || address.flat || '').trim();
  const formatted = (address.formatted_address || '').trim();

  if (formatted) {
    const extraParts: string[] = [];
    if (
      floor &&
      !hasLabeledValue(formatted, ['floor', 'flr', 'طابق', 'الطابق'], floor)
    ) {
      extraParts.push(`${floorLabel}: ${floor}`);
    }
    if (
      apartment &&
      !hasLabeledValue(
        formatted,
        ['apt', 'apartment', 'flat', 'unit', 'شقة', 'الشقة', 'رقم الشقة'],
        apartment,
      )
    ) {
      extraParts.push(`${apartmentLabel}: ${apartment}`);
    }

    return extraParts.length > 0
      ? `${formatted}, ${extraParts.join(', ')}`
      : formatted;
  }

  return [
    address.zone,
    address.street,
    address.building,
    floor ? `${floorLabel}: ${floor}` : '',
    apartment ? `${apartmentLabel}: ${apartment}` : '',
    address.additional_directions,
  ]
    .filter(Boolean)
    .join(', ');
};
