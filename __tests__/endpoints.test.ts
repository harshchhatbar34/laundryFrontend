import {
  AUTH_LOGIN,
  AUTH_REGISTER,
  AUTH_VERIFY_OTP,
  AUTH_FORGOT_PASSWORD,
  BRANCHES_NEAREST,
  MASTERS,
  SERVICES,
  ORDERS,
  ORDER_DETAIL,
  ORDER_RESCHEDULE,
  HELPER_ORDERS,
  HELPER_ORDER_DETAIL,
  HELPER_BILL,
  OWNER_BRANCHES,
  OWNER_BRANCH_STATUS,
  OWNER_ORDERS,
  OWNER_ORDER,
  ADMIN_OWNERS,
  ADMIN_TENANTS,
} from '../src/api/endpoints';

describe('API Endpoints — Route Generator Tests (Positive & Negative)', () => {
  describe('Static Endpoints', () => {
    it('positive: correctly defines Auth endpoints', () => {
      expect(AUTH_LOGIN).toBe('/api/auth/login');
      expect(AUTH_REGISTER).toBe('/api/auth/register');
      expect(AUTH_VERIFY_OTP).toBe('/api/auth/verify-otp');
      expect(AUTH_FORGOT_PASSWORD).toBe('/api/auth/forgot-password');
    });

    it('positive: correctly defines Branch, Master, and Service endpoints', () => {
      expect(BRANCHES_NEAREST).toBe('/api/branches/nearest');
      expect(MASTERS).toBe('/api/masters');
      expect(SERVICES).toBe('/api/services');
    });

    it('positive: correctly defines Orders and Helper endpoints', () => {
      expect(ORDERS).toBe('/api/orders');
      expect(HELPER_ORDERS).toBe('/api/helper/orders');
      expect(OWNER_BRANCHES).toBe('/api/owner/branches');
      expect(OWNER_ORDERS).toBe('/api/owner/orders');
      expect(ADMIN_OWNERS).toBe('/api/superadmin/owners');
      expect(ADMIN_TENANTS).toBe('/api/superadmin/tenants');
    });
  });

  describe('Dynamic Parametric Endpoints', () => {
    it('positive: constructs valid ORDER_DETAIL url with id', () => {
      expect(ORDER_DETAIL('ord-999')).toBe('/api/orders/ord-999');
    });

    it('positive: constructs valid ORDER_RESCHEDULE url with id', () => {
      expect(ORDER_RESCHEDULE('ord-999')).toBe('/api/orders/ord-999/reschedule');
    });

    it('positive: constructs valid HELPER_ORDER_DETAIL and HELPER_BILL urls', () => {
      expect(HELPER_ORDER_DETAIL('ord-123')).toBe('/api/helper/orders/ord-123');
      expect(HELPER_BILL('ord-123')).toBe('/api/helper/bill/ord-123');
    });

    it('positive: constructs valid OWNER_BRANCH_STATUS and OWNER_ORDER urls', () => {
      expect(OWNER_BRANCH_STATUS('branch-55')).toBe('/api/owner/branches/branch-55/status');
      expect(OWNER_ORDER('ord-77')).toBe('/api/owner/orders/ord-77');
    });

    it('negative / edge case: handles empty string or unusual characters in IDs safely', () => {
      expect(ORDER_DETAIL('')).toBe('/api/orders/');
      expect(ORDER_DETAIL('ord 123')).toBe('/api/orders/ord 123');
    });
  });
});
