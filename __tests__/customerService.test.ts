import { customerService } from '../src/services/api/customer';
import { BASE_URL } from '../src/constants/api';
import { getAuthToken } from '../src/utils/authStorage';

jest.mock('../src/utils/authStorage', () => ({
  getAuthToken: jest.fn(),
}));

describe('customerService.deleteAccount', () => {
  const mockFetch = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (globalThis as any).fetch = mockFetch;
    (getAuthToken as jest.Mock).mockResolvedValue('test-token');
  });

  it('posts to /api/customer/delete-account/:customerId with auth headers', async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        success: true,
        message: 'Your account has been deleted.',
      }),
    });

    const result = await customerService.deleteAccount('8');

    expect(mockFetch).toHaveBeenCalledWith(
      `${BASE_URL}/api/customer/delete-account/8`,
      {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          Authorization: 'bearer test-token',
          bearer: 'test-token',
          token: 'test-token',
        },
      },
    );
    expect(result).toEqual({
      success: true,
      message: 'Your account has been deleted.',
    });
  });

  it('throws error message when API returns failure', async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({
        success: false,
        message: 'Unable to delete account.',
      }),
    });

    await expect(customerService.deleteAccount('8')).rejects.toThrow(
      'Unable to delete account.',
    );
  });
});
