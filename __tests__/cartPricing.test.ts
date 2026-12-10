/**
 * Domain pricing calculations mirroring PricingScreen and CartScreen business logic
 */
export function calculateItemPrice(basePrice: number, discountPercent: number): number {
  if (basePrice <= 0 || isNaN(basePrice)) return 0;
  if (discountPercent <= 0 || isNaN(discountPercent)) return basePrice;
  if (discountPercent >= 100) return 0;
  return Math.max(0, Math.round(basePrice * (1 - discountPercent / 100)));
}

export function calculateBillBreakdown(params: {
  items: Array<{ price: number; quantity: number }>;
  deliveryFee?: number;
  walletBalance?: number;
  useWallet?: boolean;
  minOrderValue?: number;
}) {
  const {
    items,
    deliveryFee = 0,
    walletBalance = 0,
    useWallet = false,
    minOrderValue = 199,
  } = params;

  const subtotal = items.reduce((acc, item) => {
    const q = Math.max(0, item.quantity || 0);
    const p = Math.max(0, item.price || 0);
    return acc + p * q;
  }, 0);

  const meetsMinimum = subtotal >= minOrderValue;
  const shortfall = meetsMinimum ? 0 : minOrderValue - subtotal;
  const grandTotalBeforeWallet = subtotal + (deliveryFee > 0 ? deliveryFee : 0);

  let walletDeduction = 0;
  let finalPayable = grandTotalBeforeWallet;

  if (useWallet && walletBalance > 0) {
    walletDeduction = Math.min(walletBalance, grandTotalBeforeWallet);
    finalPayable = Math.max(0, grandTotalBeforeWallet - walletDeduction);
  }

  return {
    subtotal,
    deliveryFee,
    meetsMinimum,
    shortfall,
    grandTotalBeforeWallet,
    walletDeduction,
    finalPayable,
  };
}

describe('Pricing & Bill Calculations — Comprehensive Tests (Positive & Negative)', () => {
  describe('calculateItemPrice', () => {
    it('positive: calculates standard 20% discount on ₹200', () => {
      expect(calculateItemPrice(200, 20)).toBe(160);
    });

    it('positive: rounds fractional discounted prices properly', () => {
      // 150 * (1 - 0.15) = 127.5 -> 128
      expect(calculateItemPrice(150, 15)).toBe(128);
    });

    it('boundary: 0% discount returns exact base price', () => {
      expect(calculateItemPrice(350, 0)).toBe(350);
    });

    it('boundary: 100% discount returns 0', () => {
      expect(calculateItemPrice(500, 100)).toBe(0);
    });

    it('boundary: discount > 100% returns 0 (no negative pricing)', () => {
      expect(calculateItemPrice(200, 150)).toBe(0);
    });

    it('negative case: negative base price returns 0', () => {
      expect(calculateItemPrice(-50, 10)).toBe(0);
    });

    it('negative case: negative discount returns base price without inflation', () => {
      expect(calculateItemPrice(100, -20)).toBe(100);
    });
  });

  describe('calculateBillBreakdown', () => {
    it('positive: calculates standard cart with items and delivery fee', () => {
      const bill = calculateBillBreakdown({
        items: [
          { price: 100, quantity: 2 },
          { price: 50, quantity: 1 },
        ],
        deliveryFee: 40,
        minOrderValue: 200,
      });

      expect(bill.subtotal).toBe(250);
      expect(bill.meetsMinimum).toBe(true);
      expect(bill.shortfall).toBe(0);
      expect(bill.grandTotalBeforeWallet).toBe(290);
      expect(bill.finalPayable).toBe(290);
    });

    it('negative: flags cart failing minimum order value', () => {
      const bill = calculateBillBreakdown({
        items: [{ price: 80, quantity: 1 }],
        minOrderValue: 200,
      });

      expect(bill.subtotal).toBe(80);
      expect(bill.meetsMinimum).toBe(false);
      expect(bill.shortfall).toBe(120);
    });

    it('positive: applies wallet balance when useWallet is true', () => {
      const bill = calculateBillBreakdown({
        items: [{ price: 150, quantity: 2 }],
        deliveryFee: 30,
        walletBalance: 100,
        useWallet: true,
      });

      expect(bill.subtotal).toBe(300);
      expect(bill.grandTotalBeforeWallet).toBe(330);
      expect(bill.walletDeduction).toBe(100);
      expect(bill.finalPayable).toBe(230);
    });

    it('boundary: wallet balance covers full bill amount', () => {
      const bill = calculateBillBreakdown({
        items: [{ price: 100, quantity: 2 }],
        walletBalance: 500,
        useWallet: true,
      });

      expect(bill.subtotal).toBe(200);
      expect(bill.walletDeduction).toBe(200);
      expect(bill.finalPayable).toBe(0);
    });

    it('negative: does not apply wallet when useWallet is false', () => {
      const bill = calculateBillBreakdown({
        items: [{ price: 200, quantity: 1 }],
        walletBalance: 100,
        useWallet: false,
      });

      expect(bill.walletDeduction).toBe(0);
      expect(bill.finalPayable).toBe(200);
    });

    it('edge case: empty items array returns 0 subtotal safely', () => {
      const bill = calculateBillBreakdown({
        items: [],
        deliveryFee: 40,
      });

      expect(bill.subtotal).toBe(0);
      expect(bill.finalPayable).toBe(40);
    });
  });
});
