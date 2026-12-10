// FreshWash Design System — Color Tokens (Ocean Breeze Palette)

export const palette = {
  // Brand Core - Ocean Breeze Theme
  ocean: '#06B5D4',
  oceanLight: '#38BDF8',
  oceanDark: '#0891B2',
  azure: '#06B5D4',
  azureLight: '#38BDF8',
  azureDark: '#0891B2',
  cyan: '#06B5D4',
  cyanLight: '#38BDF8',
  cyanDark: '#0891B2',
  mint: '#22C55E',
  mintLight: '#A7F3D0',
  mintDark: '#16A34A',
  coral: '#EF4444',
  coralLight: '#F87171',
  coralDark: '#DC2626',

  // Neutrals
  white: '#FFFFFF',
  gray50: '#F8FAFC',
  gray100: '#F1F5F9',
  gray200: '#E2E8F0',
  gray300: '#CBD5E1',
  gray400: '#94A3B8',
  gray500: '#64748B',
  gray600: '#475569',
  gray700: '#334155',
  gray800: '#1E293B',
  gray900: '#0F172A',
  black: '#000000',

  // Semantic
  amber: '#F59E0B',
  amberLight: '#FCD34D',
  purple: '#06B5D4',
  purpleLight: '#38BDF8',
  indigo: '#38BDF8',

  // Compatibility aliases
  navy: '#0891B2',
  navyLight: '#06B5D4',
  navyDark: '#0F172A',
  electric: '#06B5D4',
  electricLight: '#38BDF8',
  electricDark: '#0891B2',
  teal: '#06B5D4',
  tealLight: '#A7F3D0',
  tealDark: '#0891B2',
  gold: '#06B5D4',
  goldLight: '#ECFEFF',
  goldAccent: '#38BDF8',
  goldDark: '#0891B2',
} as const;

export const lightColors = {
  // Backgrounds
  background: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceElevated: '#FFFFFF',
  surfaceVariant: '#F1F5F9',

  // Primary actions
  primary: '#06B5D4',
  primaryLight: '#38BDF8',
  primaryDark: '#0891B2',
  primaryBg: 'rgba(6, 181, 212, 0.08)',

  // Secondary
  secondary: '#38BDF8',
  secondaryLight: '#7DD3FC',
  accent: '#A7F3D0',
  accentLight: 'rgba(167, 243, 208, 0.25)',

  // Text
  textPrimary: '#0F172A',
  textSecondary: '#64748B',
  textMuted: '#94A3B8',
  textInverse: '#FFFFFF',
  textGold: '#0891B2',

  // Borders & Dividers
  border: '#E2E8F0',
  borderLight: '#F1F5F9',
  borderGold: '#BAE6FD',
  divider: '#F1F5F9',

  // Input
  inputBg: '#F8FAFC',
  inputBorder: '#E2E8F0',
  inputFocus: '#06B5D4',
  placeholder: '#94A3B8',
  disabled: '#94A3B8',

  // Status Colors
  success: '#22C55E',
  successBg: 'rgba(34, 197, 94, 0.12)',
  error: '#EF4444',
  errorBg: '#FEF2F2',
  warning: '#F59E0B',
  warningBg: '#FFFBEB',
  info: '#06B5D4',
  infoBg: 'rgba(6, 181, 212, 0.08)',

  // Order Status
  statusPending: '#F59E0B',
  statusAccepted: '#06B5D4',
  statusPickedUp: '#38BDF8',
  statusProcessing: '#06B5D4',
  statusReady: '#22C55E',
  statusOutForDelivery: '#38BDF8',
  statusDelivered: '#22C55E',
  statusCompleted: '#22C55E',
  statusCancelled: '#EF4444',
  statusFailed: '#DC2626',

  // Navigation
  tabBar: '#FFFFFF',
  tabBarActive: '#06B5D4',
  tabBarInactive: '#64748B',
  headerBg: '#06B5D4',
  headerText: '#FFFFFF',

  // Card
  card: '#FFFFFF',
  cardShadow: 'rgba(6, 181, 212, 0.08)',
  cardShadowGold: 'rgba(6, 181, 212, 0.08)',

  // Overlay
  overlay: 'rgba(15, 23, 42, 0.5)',
  shimmer: ['#F1F5F9', '#E2E8F0', '#F1F5F9'] as string[],
};

export type Colors = {
  [K in keyof typeof lightColors]: (typeof lightColors)[K] extends string ? string : (typeof lightColors)[K];
};

export const darkColors: Colors = {
  // Backgrounds
  background: '#071923',
  surface: '#0E2C3B',
  surfaceElevated: '#153E52',
  surfaceVariant: '#1B3946',

  // Primary actions
  primary: '#06B5D4',
  primaryLight: '#38BDF8',
  primaryDark: '#0891B2',
  primaryBg: 'rgba(6, 181, 212, 0.15)',

  // Secondary
  secondary: '#38BDF8',
  secondaryLight: '#7DD3FC',
  accent: '#A7F3D0',
  accentLight: 'rgba(167, 243, 208, 0.2)',

  // Text
  textPrimary: '#F1F5F9',
  textSecondary: '#A8BBC7',
  textMuted: '#78909C',
  textInverse: '#0F172A',
  textGold: '#38BDF8',

  // Borders & Dividers
  border: '#244451',
  borderLight: '#1B3946',
  borderGold: '#244451',
  divider: '#1B3946',

  // Input
  inputBg: '#0B2633',
  inputBorder: '#244451',
  inputFocus: '#06B5D4',
  placeholder: '#78909C',
  disabled: '#45606B',

  // Status Colors
  success: '#22C55E',
  successBg: 'rgba(34, 197, 94, 0.15)',
  error: '#EF4444',
  errorBg: 'rgba(239, 68, 68, 0.15)',
  warning: '#F59E0B',
  warningBg: 'rgba(245, 158, 11, 0.15)',
  info: '#06B5D4',
  infoBg: 'rgba(6, 181, 212, 0.15)',

  // Order Status
  statusPending: '#F59E0B',
  statusAccepted: '#06B5D4',
  statusPickedUp: '#38BDF8',
  statusProcessing: '#06B5D4',
  statusReady: '#22C55E',
  statusOutForDelivery: '#38BDF8',
  statusDelivered: '#22C55E',
  statusCompleted: '#22C55E',
  statusCancelled: '#EF4444',
  statusFailed: '#DC2626',

  // Navigation
  tabBar: '#0E2C3B',
  tabBarActive: '#06B5D4',
  tabBarInactive: '#78909C',
  headerBg: '#0E2C3B',
  headerText: '#F1F5F9',

  // Card
  card: '#0E2C3B',
  cardShadow: 'rgba(0, 0, 0, 0.4)',
  cardShadowGold: 'rgba(0, 0, 0, 0.4)',

  // Overlay
  overlay: 'rgba(7, 25, 35, 0.75)',
  shimmer: ['#0E2C3B', '#153E52', '#0E2C3B'] as string[],
};

export const gradients = {
  primary: ['#06B5D4', '#38BDF8'] as string[],
  primaryLight: ['#38BDF8', '#06B5D4'] as string[],
  ocean: ['#06B5D4', '#38BDF8', '#A7F3D0'] as string[],
  mint: ['#A7F3D0', '#22C55E'] as string[],
  coral: ['#EF4444', '#DC2626'] as string[],
  amber: ['#F59E0B', '#D97706'] as string[],
  purple: ['#06B5D4', '#38BDF8'] as string[],
  gold: ['#06B5D4', '#38BDF8'] as string[],
  teal: ['#06B5D4', '#A7F3D0'] as string[],
  surface: {
    light: ['#FFFFFF', '#F8FAFC'] as string[],
    dark: ['#0E2C3B', '#071923'] as string[],
  },
} as const;

export type Gradients = typeof gradients;
