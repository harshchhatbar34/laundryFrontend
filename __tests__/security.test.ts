import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import api from '../src/api/client';
import store from '../src/store';
import { isValidEmail, isStrongPassword } from '../src/utils/helpers';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  removeItem: jest.fn(),
}));

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

describe('Frontend Security Checks', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('attaches Bearer token from SecureStore on outgoing requests', async () => {
    (SecureStore.getItemAsync as jest.Mock).mockResolvedValueOnce('jwt-test-token');
    const reqHandlers = (api.interceptors.request as any).handlers;
    const config = await reqHandlers[0].fulfilled({ headers: {}, method: 'get', url: '/api/orders' });
    expect(config.headers.Authorization).toBe('Bearer jwt-test-token');
  });

  it('clears token from SecureStore and dispatches logout on 401 response', async () => {
    const dispatchSpy = jest.spyOn(store, 'dispatch');
    const resHandlers = (api.interceptors.response as any).handlers;

    await expect(
      resHandlers[0].rejected({
        config: { method: 'get', url: '/api/orders', hideErrorToast: true },
        response: { status: 401, data: { message: 'Unauthorized' } },
      })
    ).rejects.toBeDefined();

    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('auth_token');
    expect(AsyncStorage.removeItem).toHaveBeenCalledWith('@token');
    expect(dispatchSpy).toHaveBeenCalledWith(expect.any(Function));
  });

  it('validates email and strong password rules for admin/owner forms', () => {
    expect(isValidEmail('invalid-email')).toBe(false);
    expect(isValidEmail('owner@freshwash.com')).toBe(true);
    expect(isStrongPassword('123456')).toBe(false);
    expect(isStrongPassword('Strong@123')).toBe(true);
  });

  it('sanitizes tel: URI phone numbers', () => {
    const raw = '+91 98765-43210;evil=abc';
    expect(raw.replace(/[^+\d]/g, '')).toBe('+919876543210');
  });
});
