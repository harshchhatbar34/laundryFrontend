import api from './client';
import { AxiosRequestConfig } from 'axios';
import { BRANCHES_NEAREST } from './endpoints';

export const getNearestBranch = async (
  lat: number,
  lng: number,
  tenantCode?: string,
  config?: AxiosRequestConfig
): Promise<any> => {
  try {
    const params: Record<string, any> = { lat, lng };
    if (tenantCode) {
      params.tenantCode = tenantCode;
    }
    const response = await api.get(BRANCHES_NEAREST, { params, ...config });
    return response.data;
  } catch (error) {
    throw error;
  }
};
