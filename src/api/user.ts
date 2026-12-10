import api from './client';
import { AxiosRequestConfig } from 'axios';
import { USER_PROFILE, USER_ADDRESSES, USER_ADDRESS, CUSTOMER_WALLET } from './endpoints';

// ── Profile ──────────────────────────────────────────────────────────

export const getProfile = async (): Promise<any> => {
  try {
    const response = await api.get(USER_PROFILE);
    return response.data;
  } catch (error) {
    throw error;
  }
};

export const updateProfile = async (data: any): Promise<any> => {
  try {
    const response = await api.patch(USER_PROFILE, data);
    return response.data;
  } catch (error) {
    throw error;
  }
};

// ── Addresses ────────────────────────────────────────────────────────

export const getAddresses = async (config?: AxiosRequestConfig): Promise<any> => {
  try {
    const response = await api.get(USER_ADDRESSES, config);
    return response.data;
  } catch (error) {
    throw error;
  }
};

export const addAddress = async (data: any): Promise<any> => {
  try {
    const response = await api.post(USER_ADDRESSES, data);
    return response.data;
  } catch (error) {
    throw error;
  }
};

export const updateAddress = async (id: string, data: any): Promise<any> => {
  try {
    const response = await api.patch(USER_ADDRESS(id), data);
    return response.data;
  } catch (error) {
    throw error;
  }
};

export const deleteAddress = async (id: string): Promise<any> => {
  try {
    const response = await api.delete(USER_ADDRESS(id));
    return response.data;
  } catch (error) {
    throw error;
  }
};

// ── Wallet ───────────────────────────────────────────────────────────

export const getWallet = async (config?: AxiosRequestConfig): Promise<any> => {
  try {
    const response = await api.get(CUSTOMER_WALLET, {
      hideLoader: true,
      hideErrorToast: true,
      ...config,
    });
    return response.data;
  } catch (error) {
    // Graceful fallback for environments where wallet API is not yet deployed
    return null;
  }
};

