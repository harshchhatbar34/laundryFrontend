import api from './client';
import { OWNER_OFFERS, CUSTOMER_OFFERS, VALIDATE_OFFER } from './endpoints';

export interface OfferData {
  _id?: string;
  code: string;
  title?: string;
  description?: string;
  category: 'welcome' | 'cart' | 'product';
  type: 'percentage' | 'flat';
  value: number;
  maxDiscount?: number | null;
  minOrderAmount?: number;
  applicableFirstOrders?: number;
  serviceId?: string | null;
  serviceName?: string | null;
  imageUrl?: string | null;
  maxUsage?: number | null;
  expiresAt?: string | null;
  isActive?: boolean;
  isBannerOffer?: boolean;
  showInOffers?: boolean;
}

// ── Owner Offer Operations ──────────────────────────────────────────

export const getOwnerOffers = async (category?: string): Promise<any> => {
  const response = await api.get(OWNER_OFFERS, {
    params: category && category !== 'all' ? { category } : undefined,
  });
  return response.data;
};

export const createOwnerOffer = async (data: OfferData): Promise<any> => {
  const response = await api.post(OWNER_OFFERS, data);
  return response.data;
};

export const updateOwnerOffer = async (id: string, data: Partial<OfferData>): Promise<any> => {
  const response = await api.patch(OWNER_OFFERS, { id, ...data });
  return response.data;
};

export const toggleOwnerOffer = async (id: string, isActive: boolean): Promise<any> => {
  const response = await api.patch(OWNER_OFFERS, { id, toggle: true, isActive });
  return response.data;
};

export const deleteOwnerOffer = async (id: string): Promise<any> => {
  const response = await api.delete(OWNER_OFFERS, { params: { id } });
  return response.data;
};

// ── Customer Offer Operations ────────────────────────────────────────

export const getCustomerOffers = async (params?: {
  subtotal?: number;
  tenantCode?: string;
}): Promise<any> => {
  const response = await api.get(CUSTOMER_OFFERS, { params });
  return response.data;
};

export const validateOffer = async (
  code: string,
  subtotal: number,
  tenantCode?: string
): Promise<any> => {
  const response = await api.post(VALIDATE_OFFER, {
    code: code.trim().toUpperCase(),
    subtotal,
    tenantCode,
  });
  return response.data;
};
