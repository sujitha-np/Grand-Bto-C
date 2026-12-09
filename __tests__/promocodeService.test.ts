import { promocodeService } from '../src/services/api/promocode';
import apiClient from '../src/services/api/client';
import { getCachedCustomerId } from '../src/utils/authStorage';

jest.mock('../src/services/api/client', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
  },
}));

jest.mock('../src/utils/authStorage', () => ({
  getAuthToken: jest.fn(),
  getCachedCustomerId: jest.fn(),
}));

describe('promocodeService.getPromocodes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('requests /promocodes/:customerId when customerId is provided', async () => {
    (apiClient.get as jest.Mock).mockResolvedValue({
      data: { success: true, data: [] },
    });

    const res = await promocodeService.getPromocodes('8');

    expect(apiClient.get).toHaveBeenCalledWith('/promocodes/8');
    expect(res).toEqual({ success: true, data: [] });
  });

  it('falls back to cached customerId when argument is omitted', async () => {
    (getCachedCustomerId as jest.Mock).mockResolvedValue('12');
    (apiClient.get as jest.Mock).mockResolvedValue({
      data: { success: true, data: [] },
    });

    await promocodeService.getPromocodes();

    expect(apiClient.get).toHaveBeenCalledWith('/promocodes/12');
  });
});
