/**
 * Tests for the 3-Way Offer Engine & Cart Coupon Redemption
 */

export interface Offer {
  code: string;
  category: 'welcome' | 'cart' | 'product';
  type: 'percentage' | 'flat';
  value: number;
  minOrderAmount?: number;
  maxDiscount?: number;
  applicableFirstOrders?: number;
}

export function evaluateOfferEligibility(
  offer: Offer,
  context: { subtotal: number; pastCompletedOrders: number }
): { isEligible: boolean; discount: number; message: string } {
  const { subtotal, pastCompletedOrders } = context;

  if (offer.category === 'welcome') {
    const allowed = offer.applicableFirstOrders || 1;
    const remaining = Math.max(0, allowed - pastCompletedOrders);
    if (remaining <= 0) {
      return {
        isEligible: false,
        discount: 0,
        message: `Valid only for first ${allowed} orders (You have ${pastCompletedOrders} completed orders)`,
      };
    }
  }

  if (offer.category === 'cart') {
    const min = offer.minOrderAmount || 0;
    if (subtotal < min) {
      return {
        isEligible: false,
        discount: 0,
        message: `Add ₹${min - subtotal} more to unlock`,
      };
    }
  }

  // Calculate discount
  let discount = 0;
  if (offer.type === 'percentage') {
    discount = (subtotal * offer.value) / 100;
    if (offer.maxDiscount && offer.maxDiscount > 0) {
      discount = Math.min(discount, offer.maxDiscount);
    }
  } else {
    discount = Math.min(offer.value, subtotal);
  }

  return {
    isEligible: true,
    discount: Math.round(discount),
    message: 'Coupon is eligible',
  };
}

export function computeCartFinalTotal(params: {
  subtotal: number;
  couponDiscount: number;
  walletBalance: number;
  useWallet: boolean;
}) {
  const { subtotal, couponDiscount, walletBalance, useWallet } = params;
  const afterCoupon = Math.max(0, subtotal - couponDiscount);
  const appliedWallet = useWallet ? Math.min(walletBalance, afterCoupon) : 0;
  const total = Math.max(0, afterCoupon - appliedWallet);
  return {
    subtotal,
    couponDiscount,
    afterCoupon,
    appliedWallet,
    total,
  };
}

describe('3-Way Offer Engine Tests', () => {
  describe('Welcome Offers (New Customers)', () => {
    const welcomeOffer: Offer = {
      code: 'WELCOME50',
      category: 'welcome',
      type: 'percentage',
      value: 50,
      maxDiscount: 100,
      applicableFirstOrders: 1,
    };

    it('allows a brand new customer (0 past orders) to get 50% discount capped at ₹100', () => {
      const res = evaluateOfferEligibility(welcomeOffer, { subtotal: 300, pastCompletedOrders: 0 });
      expect(res.isEligible).toBe(true);
      expect(res.discount).toBe(100); // 50% of 300 is 150, capped at 100
    });

    it('rejects a customer with 1 or more past completed orders', () => {
      const res = evaluateOfferEligibility(welcomeOffer, { subtotal: 300, pastCompletedOrders: 1 });
      expect(res.isEligible).toBe(false);
      expect(res.discount).toBe(0);
      expect(res.message).toContain('Valid only for first 1 orders');
    });

    it('allows customer on their 2nd order if applicableFirstOrders is 3', () => {
      const offerFirst3: Offer = {
        ...welcomeOffer,
        applicableFirstOrders: 3,
      };
      const res = evaluateOfferEligibility(offerFirst3, { subtotal: 200, pastCompletedOrders: 2 });
      expect(res.isEligible).toBe(true);
      expect(res.discount).toBe(100);
    });
  });

  describe('Cart / Order Discounts', () => {
    const flatCartOffer: Offer = {
      code: 'FLAT50',
      category: 'cart',
      type: 'flat',
      value: 50,
      minOrderAmount: 299,
    };

    it('rejects cart discount if subtotal is below minimum threshold and reports exact shortfall', () => {
      const res = evaluateOfferEligibility(flatCartOffer, { subtotal: 250, pastCompletedOrders: 5 });
      expect(res.isEligible).toBe(false);
      expect(res.discount).toBe(0);
      expect(res.message).toBe('Add ₹49 more to unlock');
    });

    it('applies flat ₹50 discount when subtotal meets threshold', () => {
      const res = evaluateOfferEligibility(flatCartOffer, { subtotal: 300, pastCompletedOrders: 5 });
      expect(res.isEligible).toBe(true);
      expect(res.discount).toBe(50);
    });

    it('applies percentage cart discount with cap correctly', () => {
      const percentCartOffer: Offer = {
        code: 'SAVE20',
        category: 'cart',
        type: 'percentage',
        value: 20,
        minOrderAmount: 500,
        maxDiscount: 150,
      };

      const res = evaluateOfferEligibility(percentCartOffer, { subtotal: 1000, pastCompletedOrders: 0 });
      expect(res.isEligible).toBe(true);
      expect(res.discount).toBe(150); // 20% of 1000 is 200, capped at 150
    });
  });

  describe('Cart Redemption & Final Total Breakdown', () => {
    it('correctly calculates total with both coupon discount and wallet balance', () => {
      const calc = computeCartFinalTotal({
        subtotal: 500,
        couponDiscount: 100,
        walletBalance: 150,
        useWallet: true,
      });

      expect(calc.subtotal).toBe(500);
      expect(calc.couponDiscount).toBe(100);
      expect(calc.afterCoupon).toBe(400);
      expect(calc.appliedWallet).toBe(150);
      expect(calc.total).toBe(250);
    });

    it('clamps wallet deduction so total never goes below ₹0', () => {
      const calc = computeCartFinalTotal({
        subtotal: 200,
        couponDiscount: 150,
        walletBalance: 100,
        useWallet: true,
      });

      expect(calc.afterCoupon).toBe(50);
      expect(calc.appliedWallet).toBe(50); // capped at remaining afterCoupon
      expect(calc.total).toBe(0);
    });

    it('ignores wallet balance when useWallet is false', () => {
      const calc = computeCartFinalTotal({
        subtotal: 500,
        couponDiscount: 100,
        walletBalance: 200,
        useWallet: false,
      });

      expect(calc.appliedWallet).toBe(0);
      expect(calc.total).toBe(400);
    });
  });
});
