import orderReducer, {
  addToCart,
  removeFromCart,
  updateCartQuantity,
  clearCart,
  setCart,
  setOrders,
  setCurrentOrder,
  setOrdersLoading,
  OrderState,
  CartItem,
} from '../src/store/slices/orderSlice';

describe('Order & Cart Reducer — Comprehensive Unit Tests (Positive & Negative)', () => {
  const initialTestState: OrderState = {
    cart: [],
    orders: [],
    currentOrder: null,
    loading: false,
  };

  const sampleItem1: CartItem = {
    item: 'item-shirt-001',
    service: 'service-dryclean',
    name: 'Cotton Shirt',
    price: 120,
    quantity: 2,
  };

  const sampleItem2: CartItem = {
    item: 'item-trousers-002',
    service: 'service-steamiron',
    name: 'Formal Trousers',
    price: 80,
    quantity: 1,
  };

  describe('addToCart', () => {
    it('positive: adds an item to an empty cart', () => {
      const state = orderReducer(initialTestState, addToCart(sampleItem1));
      expect(state.cart).toHaveLength(1);
      expect(state.cart[0]).toEqual(sampleItem1);
    });

    it('positive: appends multiple distinct items sequentially', () => {
      let state = orderReducer(initialTestState, addToCart(sampleItem1));
      state = orderReducer(state, addToCart(sampleItem2));
      expect(state.cart).toHaveLength(2);
      expect(state.cart[0].name).toBe('Cotton Shirt');
      expect(state.cart[1].name).toBe('Formal Trousers');
    });

    it('edge case: handles adding item with 0 quantity or 0 price without crashing', () => {
      const freeItem: CartItem = {
        item: 'item-hanger',
        service: 'service-promo',
        name: 'Complimentary Hanger',
        price: 0,
        quantity: 0,
      };
      const state = orderReducer(initialTestState, addToCart(freeItem));
      expect(state.cart).toHaveLength(1);
      expect(state.cart[0].price).toBe(0);
    });
  });

  describe('removeFromCart', () => {
    it('positive: removes item at valid index', () => {
      const stateWithTwo = {
        ...initialTestState,
        cart: [sampleItem1, sampleItem2],
      };
      const result = orderReducer(stateWithTwo, removeFromCart(0));
      expect(result.cart).toHaveLength(1);
      expect(result.cart[0].name).toBe('Formal Trousers');
    });

    it('positive: removes the last remaining item leaving cart empty', () => {
      const stateWithOne = {
        ...initialTestState,
        cart: [sampleItem1],
      };
      const result = orderReducer(stateWithOne, removeFromCart(0));
      expect(result.cart).toHaveLength(0);
    });

    it('negative case: splice on empty cart does not throw error', () => {
      const result = orderReducer(initialTestState, removeFromCart(5));
      expect(result.cart).toHaveLength(0);
    });
  });

  describe('updateCartQuantity', () => {
    it('positive: updates quantity of an existing item', () => {
      const stateWithItem = {
        ...initialTestState,
        cart: [{ ...sampleItem1, quantity: 2 }],
      };
      const result = orderReducer(
        stateWithItem,
        updateCartQuantity({ index: 0, quantity: 5 })
      );
      expect(result.cart[0].quantity).toBe(5);
    });

    it('negative case: ignores update for non-existent out-of-bounds index', () => {
      const stateWithItem = {
        ...initialTestState,
        cart: [{ ...sampleItem1, quantity: 2 }],
      };
      const result = orderReducer(
        stateWithItem,
        updateCartQuantity({ index: 99, quantity: 10 })
      );
      expect(result.cart[0].quantity).toBe(2);
    });
  });

  describe('clearCart', () => {
    it('positive: empties populated cart', () => {
      const stateWithItems = {
        ...initialTestState,
        cart: [sampleItem1, sampleItem2],
      };
      const result = orderReducer(stateWithItems, clearCart());
      expect(result.cart).toEqual([]);
    });

    it('edge case: clearing an already empty cart leaves it empty without errors', () => {
      const result = orderReducer(initialTestState, clearCart());
      expect(result.cart).toEqual([]);
    });
  });

  describe('setCart', () => {
    it('positive: replaces whole cart with provided items array', () => {
      const newItems = [sampleItem2];
      const result = orderReducer(initialTestState, setCart(newItems));
      expect(result.cart).toEqual(newItems);
    });

    it('edge case: sets cart to empty array', () => {
      const stateWithItems = { ...initialTestState, cart: [sampleItem1] };
      const result = orderReducer(stateWithItems, setCart([]));
      expect(result.cart).toEqual([]);
    });
  });

  describe('setOrders & setCurrentOrder', () => {
    it('positive: populates orders list', () => {
      const mockOrders = [{ _id: 'ord-101', status: 'pending' }, { _id: 'ord-102', status: 'ready' }];
      const result = orderReducer(initialTestState, setOrders(mockOrders));
      expect(result.orders).toEqual(mockOrders);
    });

    it('positive: sets active currentOrder', () => {
      const mockOrder = { _id: 'ord-202', status: 'processing', total: 450 };
      const result = orderReducer(initialTestState, setCurrentOrder(mockOrder));
      expect(result.currentOrder).toEqual(mockOrder);
    });

    it('positive: sets currentOrder to null when cleared', () => {
      const stateWithOrder = {
        ...initialTestState,
        currentOrder: { _id: 'ord-202' },
      };
      const result = orderReducer(stateWithOrder, setCurrentOrder(null));
      expect(result.currentOrder).toBeNull();
    });
  });

  describe('setOrdersLoading', () => {
    it('positive: toggles loading flag to true and false', () => {
      let state = orderReducer(initialTestState, setOrdersLoading(true));
      expect(state.loading).toBe(true);

      state = orderReducer(state, setOrdersLoading(false));
      expect(state.loading).toBe(false);
    });
  });
});
