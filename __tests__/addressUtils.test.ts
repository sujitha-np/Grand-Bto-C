import { formatSavedAddressLine } from '../src/utils/addressUtils';
import { SavedAddress } from '../src/services/api/address';

const makeAddress = (overrides: Partial<SavedAddress> = {}): SavedAddress => ({
  id: 1,
  customer_id: 10,
  address_type: 'house',
  label: 'Home',
  phone_no: '12345678',
  name: 'John',
  address_label: 'Home',
  phone: '12345678',
  building: 'Villa 12',
  street: 'Main St',
  zone: '1',
  apartment: '4',
  floor: '2',
  flat: '4',
  additional_directions: 'Near park',
  coordinates: '0,0',
  is_default: 1,
  status: 1,
  created_at: '',
  updated_at: '',
  deleted_at: null,
  formatted_address: null,
  ...overrides,
});

describe('formatSavedAddressLine', () => {
  it('appends floor and apartment when formatted_address omits them', () => {
    const addr = makeAddress({
      formatted_address: 'Zone 1, Main St, Villa 12',
      floor: '2',
      apartment: '4',
      flat: null,
    });
    expect(formatSavedAddressLine(addr)).toBe(
      'Zone 1, Main St, Villa 12, Floor: 2, Apt: 4',
    );
  });

  it('uses flat fallback when apartment is null and formatted_address omits it', () => {
    const addr = makeAddress({
      formatted_address: 'Zone 1, Main St, Villa 12',
      floor: '1',
      apartment: null,
      flat: '12',
    });
    expect(formatSavedAddressLine(addr)).toBe(
      'Zone 1, Main St, Villa 12, Floor: 1, Apt: 12',
    );
  });

  it('does not false-positive when floor or apartment digits appear in zone or building', () => {
    const addr = makeAddress({
      formatted_address: 'Zone 1, Main St, Villa 12',
      floor: '1',
      apartment: '12',
      flat: '12',
    });
    expect(formatSavedAddressLine(addr)).toBe(
      'Zone 1, Main St, Villa 12, Floor: 1, Apt: 12',
    );
  });

  it('does not duplicate floor or apartment when already labeled in formatted_address', () => {
    const addr = makeAddress({
      formatted_address: 'Main St, Villa 12, Floor: 2, Apt: 4',
      floor: '2',
      apartment: '4',
    });
    expect(formatSavedAddressLine(addr)).toBe(
      'Main St, Villa 12, Floor: 2, Apt: 4',
    );
  });

  it('supports Arabic labels and avoids duplication when already in Arabic formatted_address', () => {
    const addr = makeAddress({
      formatted_address: 'الشارع الرئيسي، فيلا 12، الطابق: 2، الشقة: 4',
      floor: '2',
      apartment: '4',
    });
    expect(
      formatSavedAddressLine(addr, { floor: 'الطابق', apartment: 'الشقة' }),
    ).toBe('الشارع الرئيسي، فيلا 12، الطابق: 2، الشقة: 4');
  });

  it('formats from structured fields without duplicating flat when formatted_address is null', () => {
    const addr = makeAddress({
      formatted_address: null,
      zone: '1',
      street: 'Main St',
      building: 'Villa 12',
      floor: '2',
      apartment: '4',
      flat: '4',
      additional_directions: 'Blue gate',
    });
    expect(formatSavedAddressLine(addr)).toBe(
      '1, Main St, Villa 12, Floor: 2, Apt: 4, Blue gate',
    );
  });
});
