import {
  formatPrice,
  formatPriceShort,
  formatDate,
  formatDateTime,
  getRelativeTime,
  getStatusColorKey,
  getStatusLabel,
  getInitials,
  truncate,
  getGreeting,
  isValidEmail,
  isValidPassword,
  isStrongPassword,
  calculateCartTotal,
  getDistanceKm,
} from '../src/utils/helpers';
import { ORDER_STATUSES } from '../src/utils/constants';

describe('FreshWash Helpers — Comprehensive Unit Tests (Positive & Negative)', () => {
  describe('formatPrice', () => {
    it('formats positive numbers as INR currency', () => {
      const res = formatPrice(150);
      expect(res).toContain('150.00');
    });

    it('formats decimal numbers properly', () => {
      const res = formatPrice(99.5);
      expect(res).toContain('99.50');
    });

    it('handles numeric strings', () => {
      const res = formatPrice('250');
      expect(res).toContain('250.00');
    });

    it('negative case: returns ₹0.00 for null, undefined, or empty string', () => {
      expect(formatPrice(null)).toBe('₹0.00');
      expect(formatPrice(undefined)).toBe('₹0.00');
      expect(formatPrice('')).toBe('₹0.00');
    });

    it('negative case: returns ₹0.00 for non-numeric strings', () => {
      expect(formatPrice('invalid_number')).toBe('₹0.00');
    });
  });

  describe('formatPriceShort', () => {
    it('formats positive integers without decimals', () => {
      const res = formatPriceShort(200);
      expect(res).toContain('200');
      expect(res).not.toContain('.00');
    });

    it('negative case: returns ₹0 for null, undefined, or NaN', () => {
      expect(formatPriceShort(null)).toBe('₹0');
      expect(formatPriceShort(undefined)).toBe('₹0');
      expect(formatPriceShort('abc')).toBe('₹0');
    });
  });

  describe('formatDate & formatDateTime', () => {
    const isoDate = '2026-11-16T10:00:00.000Z';

    it('formats valid ISO date string', () => {
      const formatted = formatDate(isoDate);
      expect(formatted).toBeTruthy();
      expect(formatted).toContain('2026');
    });

    it('negative case: formatDate returns empty string on null/undefined', () => {
      expect(formatDate(null)).toBe('');
      expect(formatDate(undefined)).toBe('');
      expect(formatDate('')).toBe('');
    });

    it('formats valid ISO datetime string', () => {
      const formatted = formatDateTime(isoDate);
      expect(formatted).toBeTruthy();
      expect(formatted).toContain('2026');
    });

    it('negative case: formatDateTime returns empty string on null/undefined', () => {
      expect(formatDateTime(null)).toBe('');
      expect(formatDateTime(undefined)).toBe('');
    });
  });

  describe('getRelativeTime', () => {
    it('returns "Just now" for current timestamp', () => {
      const now = new Date().toISOString();
      expect(getRelativeTime(now)).toBe('Just now');
    });

    it('returns minutes ago for 10 minutes past', () => {
      const tenMinsAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();
      expect(getRelativeTime(tenMinsAgo)).toBe('10m ago');
    });

    it('returns hours ago for 2 hours past', () => {
      const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString();
      expect(getRelativeTime(twoHoursAgo)).toBe('2h ago');
    });

    it('returns days ago for 3 days past', () => {
      const threeDaysAgo = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString();
      expect(getRelativeTime(threeDaysAgo)).toBe('3d ago');
    });

    it('negative case: returns empty string on null/undefined', () => {
      expect(getRelativeTime(null)).toBe('');
      expect(getRelativeTime(undefined)).toBe('');
    });
  });

  describe('getStatusColorKey', () => {
    it('returns matching color keys for all valid order statuses', () => {
      expect(getStatusColorKey(ORDER_STATUSES.PENDING)).toBe('statusPending');
      expect(getStatusColorKey(ORDER_STATUSES.ACCEPTED)).toBe('statusAccepted');
      expect(getStatusColorKey(ORDER_STATUSES.PICKED_UP)).toBe('statusPickedUp');
      expect(getStatusColorKey(ORDER_STATUSES.PROCESSING)).toBe('statusProcessing');
      expect(getStatusColorKey(ORDER_STATUSES.READY)).toBe('statusReady');
      expect(getStatusColorKey(ORDER_STATUSES.OUT_FOR_DELIVERY)).toBe('statusOutForDelivery');
      expect(getStatusColorKey(ORDER_STATUSES.DELIVERED)).toBe('statusDelivered');
      expect(getStatusColorKey(ORDER_STATUSES.COMPLETED)).toBe('statusCompleted');
      expect(getStatusColorKey(ORDER_STATUSES.CANCELLED)).toBe('statusCancelled');
      expect(getStatusColorKey(ORDER_STATUSES.FAILED_DELIVERY)).toBe('statusFailed');
    });

    it('negative case: returns textSecondary fallback for unknown status', () => {
      expect(getStatusColorKey('UNKNOWN_STATUS' as any)).toBe('textSecondary');
    });
  });

  describe('getStatusLabel', () => {
    it('returns readable status label for valid statuses', () => {
      expect(getStatusLabel(ORDER_STATUSES.PENDING)).toBe('Pending');
      expect(getStatusLabel(ORDER_STATUSES.COMPLETED)).toBe('Completed');
    });

    it('negative case: returns status code as fallback for unrecognized status', () => {
      expect(getStatusLabel('CUSTOM_STAGE' as any)).toBe('CUSTOM_STAGE');
    });
  });

  describe('getInitials', () => {
    it('returns two initials for full name', () => {
      expect(getInitials('John Doe')).toBe('JD');
    });

    it('returns single initial for single name', () => {
      expect(getInitials('John')).toBe('J');
    });

    it('handles multi-part names using first and last word', () => {
      expect(getInitials('John Middle Doe')).toBe('JD');
    });

    it('negative case: returns ? for null, undefined, or empty string', () => {
      expect(getInitials(null)).toBe('?');
      expect(getInitials(undefined)).toBe('?');
      expect(getInitials('')).toBe('?');
    });
  });

  describe('truncate', () => {
    it('preserves text shorter than maxLength', () => {
      expect(truncate('Hello', 10)).toBe('Hello');
    });

    it('truncates text exceeding maxLength with ellipsis', () => {
      expect(truncate('Hello World of Clean Laundry', 10)).toBe('Hello Worl...');
    });

    it('negative case: handles null, undefined, and empty string', () => {
      expect(truncate(null, 10)).toBe('');
      expect(truncate(undefined, 10)).toBe('');
      expect(truncate('', 10)).toBe('');
    });
  });

  describe('getGreeting', () => {
    it('returns a valid time-of-day greeting', () => {
      const greeting = getGreeting();
      expect(['Good Morning', 'Good Afternoon', 'Good Evening']).toContain(greeting);
    });
  });

  describe('isValidEmail', () => {
    it('positive: accepts valid standard email formats', () => {
      expect(isValidEmail('customer@qwasho.com')).toBe(true);
      expect(isValidEmail('john.doe@sub.domain.co.in')).toBe(true);
      expect(isValidEmail('user+tag@example.org')).toBe(true);
    });

    it('negative: rejects invalid emails', () => {
      expect(isValidEmail('not-an-email')).toBe(false);
      expect(isValidEmail('missing@domain')).toBe(false);
      expect(isValidEmail('@missinguser.com')).toBe(false);
      expect(isValidEmail('spaces in@email.com')).toBe(false);
      expect(isValidEmail('')).toBe(false);
      expect(isValidEmail(null)).toBe(false);
      expect(isValidEmail(undefined)).toBe(false);
    });
  });

  describe('isValidPassword', () => {
    it('positive: accepts passwords with 6 or more characters', () => {
      expect(isValidPassword('123456')).toBe(true);
      expect(isValidPassword('myStrongPassword123')).toBe(true);
    });

    it('negative: rejects passwords shorter than 6 characters or empty', () => {
      expect(isValidPassword('12345')).toBe(false);
      expect(isValidPassword('')).toBe(false);
      expect(isValidPassword(null)).toBe(false);
      expect(isValidPassword(undefined)).toBe(false);
    });
  });

  describe('isStrongPassword', () => {
    it('positive: accepts password meeting all complexity criteria', () => {
      expect(isStrongPassword('Qwasho@2026')).toBe(true);
      expect(isStrongPassword('Secure#Pass9')).toBe(true);
    });

    it('negative: rejects passwords missing uppercase', () => {
      expect(isStrongPassword('qwasho@2026')).toBe(false);
    });

    it('negative: rejects passwords missing lowercase', () => {
      expect(isStrongPassword('QWASHO@2026')).toBe(false);
    });

    it('negative: rejects passwords missing numbers', () => {
      expect(isStrongPassword('Qwasho@Pass')).toBe(false);
    });

    it('negative: rejects passwords missing special character', () => {
      expect(isStrongPassword('Qwasho2026Pass')).toBe(false);
    });

    it('negative: rejects passwords under 8 characters', () => {
      expect(isStrongPassword('Q@1a')).toBe(false);
      expect(isStrongPassword('')).toBe(false);
      expect(isStrongPassword(null)).toBe(false);
    });
  });

  describe('calculateCartTotal', () => {
    it('positive: correctly sums items total', () => {
      const items = [
        { price: 100, quantity: 2 },
        { price: 50, quantity: 3 },
      ];
      expect(calculateCartTotal(items)).toBe(350);
    });

    it('handles single item', () => {
      expect(calculateCartTotal([{ price: 89, quantity: 1 }])).toBe(89);
    });

    it('negative case: returns 0 for empty array, null, or undefined', () => {
      expect(calculateCartTotal([])).toBe(0);
      expect(calculateCartTotal(null)).toBe(0);
      expect(calculateCartTotal(undefined)).toBe(0);
    });

    it('edge case: handles zero quantity and zero price without errors', () => {
      const items = [
        { price: 100, quantity: 0 },
        { price: 0, quantity: 5 },
      ];
      expect(calculateCartTotal(items)).toBe(0);
    });
  });

  describe('getDistanceKm (Haversine Formula)', () => {
    it('positive: returns 0 for identical coordinates', () => {
      const dist = getDistanceKm(19.076, 72.8777, 19.076, 72.8777);
      expect(dist).toBeCloseTo(0, 1);
    });

    it('positive: calculates realistic distance between Mumbai and Pune (~120-150 km)', () => {
      const mumbaiLat = 19.076;
      const mumbaiLon = 72.8777;
      const puneLat = 18.5204;
      const puneLon = 73.8567;
      const dist = getDistanceKm(mumbaiLat, mumbaiLon, puneLat, puneLon);
      expect(dist).toBeGreaterThan(100);
      expect(dist).toBeLessThan(160);
    });

    it('edge case: calculates distance between opposite poles (~20000 km)', () => {
      const dist = getDistanceKm(90, 0, -90, 0);
      expect(dist).toBeGreaterThan(19900);
      expect(dist).toBeLessThan(20100);
    });
  });
});
