import themeReducer, {
  loadSavedTheme,
  setTheme,
  ThemeState,
} from '../src/store/slices/themeSlice';

describe('Theme Reducer — Unit Tests (Positive & Negative)', () => {
  const initialState: ThemeState = {
    preference: 'system',
  };

  it('positive: defaults to system preference', () => {
    const state = themeReducer(undefined, { type: '@@INIT' });
    expect(state.preference).toBe('system');
  });

  it('positive: updates preference to dark on setTheme.fulfilled', () => {
    const action = { type: setTheme.fulfilled.type, payload: 'dark' };
    const state = themeReducer(initialState, action);
    expect(state.preference).toBe('dark');
  });

  it('positive: updates preference to light on setTheme.fulfilled', () => {
    const action = { type: setTheme.fulfilled.type, payload: 'light' };
    const state = themeReducer({ preference: 'dark' }, action);
    expect(state.preference).toBe('light');
  });

  it('positive: updates preference on loadSavedTheme.fulfilled', () => {
    const action = { type: loadSavedTheme.fulfilled.type, payload: 'dark' };
    const state = themeReducer(initialState, action);
    expect(state.preference).toBe('dark');
  });
});
