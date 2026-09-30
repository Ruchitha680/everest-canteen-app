import { getRazorpayKeyId, getRazorpayKeySecret } from '../config/env';
import {
  RAZORPAY_ORDERS_URL,
  RAZORPAY_PAYMENTS_URL,
  razorpayAuthHeader,
  razorpayCredentials,
} from './razorpayClient';

jest.mock('../config/env', () => ({
  getRazorpayKeyId: jest.fn(),
  getRazorpayKeySecret: jest.fn(),
}));

const mockKeyId = getRazorpayKeyId as jest.MockedFunction<
  typeof getRazorpayKeyId
>;
const mockKeySecret = getRazorpayKeySecret as jest.MockedFunction<
  typeof getRazorpayKeySecret
>;

beforeEach(() => {
  jest.clearAllMocks();
  mockKeyId.mockReturnValue('rzp_test_key');
  mockKeySecret.mockReturnValue('rzp_test_secret');
});

describe('Razorpay base URLs', () => {
  it('points at the live Razorpay v1 API', () => {
    expect(RAZORPAY_ORDERS_URL).toBe('https://api.razorpay.com/v1/orders');
    expect(RAZORPAY_PAYMENTS_URL).toBe('https://api.razorpay.com/v1/payments');
  });
});

describe('razorpayCredentials', () => {
  it('builds a Basic auth header from the key pair', async () => {
    await expect(razorpayCredentials()).resolves.toEqual({
      keyId: 'rzp_test_key',
      authHeader: `Basic ${Buffer.from('rzp_test_key:rzp_test_secret').toString('base64')}`,
    });
  });

  it('returns null instead of throwing when the key id is missing', async () => {
    mockKeyId.mockImplementation(() => {
      throw new Error('Missing required environment variable RAZORPAY_KEY_ID');
    });

    await expect(razorpayCredentials()).resolves.toBeNull();
  });

  it('returns null instead of throwing when the key secret is missing', async () => {
    mockKeySecret.mockImplementation(() => {
      throw new Error(
        'Missing required environment variable RAZORPAY_KEY_SECRET',
      );
    });

    await expect(razorpayCredentials()).resolves.toBeNull();
  });

  it('reads credentials per call, never at module load', async () => {
    mockKeyId.mockReturnValueOnce('rzp_test_first');
    await expect(razorpayCredentials()).resolves.toMatchObject({
      keyId: 'rzp_test_first',
    });

    // Credentials were absent when this module was first imported, yet a later
    // call still succeeds. Callers depend on that so a Functions cold start does
    // not capture env state at build time.
    await expect(razorpayCredentials()).resolves.toMatchObject({
      keyId: 'rzp_test_key',
    });
    expect(mockKeyId).toHaveBeenCalledTimes(2);
  });
});

describe('razorpayAuthHeader', () => {
  it('returns just the auth header', async () => {
    await expect(razorpayAuthHeader()).resolves.toBe(
      `Basic ${Buffer.from('rzp_test_key:rzp_test_secret').toString('base64')}`,
    );
  });

  it('returns null when credentials are unconfigured', async () => {
    mockKeyId.mockImplementation(() => {
      throw new Error('Missing required environment variable RAZORPAY_KEY_ID');
    });

    await expect(razorpayAuthHeader()).resolves.toBeNull();
  });
});
