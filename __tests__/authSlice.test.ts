import authReducer, {
  clearAuthError,
  updateUser,
  loginSuccess,
  AuthState,
  User,
} from '../src/store/slices/authSlice';


describe('Auth Reducer — Comprehensive Unit Tests (Positive & Negative)', () => {
  const initialTestState: AuthState = {
    token: null,
    user: null,
    isLoggedIn: false,
    loading: false,
    error: null,
  };

  const sampleUser: User = {
    _id: 'usr-1001',
    name: 'Alice Customer',
    email: 'alice@qwasho.com',
    role: 'customer',
    isActive: true,
  };

  describe('Initial State', () => {
    it('initializes with unauthenticated defaults', () => {
      const state = authReducer(undefined, { type: '@@INIT' });
      expect(state.isLoggedIn).toBe(false);
      expect(state.token).toBeNull();
      expect(state.user).toBeNull();
      expect(state.error).toBeNull();
    });
  });

  describe('loginSuccess', () => {
    it('positive: sets token, user, and sets isLoggedIn to true', () => {
      const payload = {
        token: 'jwt-mock-token-xyz',
        user: sampleUser,
      };
      const result = authReducer(initialTestState, loginSuccess(payload));
      expect(result.isLoggedIn).toBe(true);
      expect(result.token).toBe('jwt-mock-token-xyz');
      expect(result.user).toEqual(sampleUser);
      expect(result.loading).toBe(false);
      expect(result.error).toBeNull();
    });

    it('positive: clears any prior error message upon successful login', () => {
      const stateWithError = {
        ...initialTestState,
        error: 'Invalid credentials entered previously',
      };
      const payload = {
        token: 'jwt-mock-token-xyz',
        user: sampleUser,
      };
      const result = authReducer(stateWithError, loginSuccess(payload));
      expect(result.error).toBeNull();
      expect(result.isLoggedIn).toBe(true);
    });
  });

  describe('updateUser', () => {
    it('positive: merges updated profile attributes into user profile', () => {
      const stateWithUser: AuthState = {
        ...initialTestState,
        user: sampleUser,
        isLoggedIn: true,
        token: 'token-123',
      };
      const result = authReducer(
        stateWithUser,
        updateUser({ name: 'Alice Walker', mobileNumber: '+919876543210' })
      );
      expect(result.user?.name).toBe('Alice Walker');
      expect(result.user?.mobileNumber).toBe('+919876543210');
      expect(result.user?.email).toBe('alice@qwasho.com');
    });

    it('negative case: does not crash when user is null', () => {
      const result = authReducer(initialTestState, updateUser({ name: 'Ghost' }));
      expect(result.user).toBeNull();
    });
  });

  describe('clearAuthError', () => {
    it('positive: clears existing auth error', () => {
      const stateWithError: AuthState = {
        ...initialTestState,
        error: 'Network connection failed',
      };
      const result = authReducer(stateWithError, clearAuthError());
      expect(result.error).toBeNull();
    });

    it('edge case: calling clearAuthError when error is already null preserves state', () => {
      const result = authReducer(initialTestState, clearAuthError());
      expect(result.error).toBeNull();
    });
  });
});
