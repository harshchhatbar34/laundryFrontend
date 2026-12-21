// FreshWash Design System — Unified Design Tokens

export const tokens = {
  colors: {
    // Primary & Core Brand (Ocean Breeze)
    deepNavy: '#06B5D4',
    deepNavyLight: '#38BDF8',
    deepNavyDark: '#0891B2',

    solarGold: '#06B5D4',
    solarGoldAccent: '#38BDF8',
    solarGoldLight: 'rgba(6, 181, 212, 0.08)',
    solarGoldDark: '#0891B2',

    electricBlue: '#06B5D4',
    electricBlueLight: '#38BDF8',
    electricBlueDark: '#0891B2',

    trustTeal: '#22C55E',
    trustTealLight: '#A7F3D0',
    trustTealDark: '#16A34A',

    // Surfaces & Canvas
    white: '#FFFFFF',
    backgroundLight: '#F8FAFC',
    backgroundDark: '#071923',

    // Borders & Dividers
    border: '#E5EEF5',
    borderLight: '#EEF4F9',
    borderGold: '#BAE6FD',
    divider: '#EEF4F9',

    // Typography Colors
    textPrimary: '#0F172A',
    textSecondary: '#64748B',
    textMuted: '#94A3B8',
    textInverse: '#FFFFFF',
  },

  radius: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,    // Signature card radius
    xxl: 24,   // Surface dialog / sheet radius
    pill: 9999,
  },

  motion: {
    durationFast: 180,
    durationNormal: 250,
    durationSlow: 350,
    springPhysics: {
      tension: 180,
      friction: 12,
      useNativeDriver: true,
    },
  },
} as const;

export type Tokens = typeof tokens;
