// FreshWash Design System — Color Tokens (Ocean Breeze Palette)

export const palette = {
  // Brand Core - Ocean Breeze Theme
  ocean: '#06B6D4',
  oceanLight: '#38BDF8',
  oceanDark: '#0891B2',
  azure: '#06B6D4',
  azureLight: '#38BDF8',
  azureDark: '#0891B2',
  cyan: '#06B6D4',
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
  primary: '#06B6D4',
  primaryLight: '#38BDF8',
  primaryDark: '#0891B2',
  primaryBg: 'rgba(6, 182, 212, 0.08)',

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
  border: '#E5EEF5',
  borderLight: '#EEF4F9',
  borderGold: '#BAE6FD',
  divider: '#EEF4F9',

  // Input
  inputBg: '#F8FAFC',
  inputBorder: '#E5EEF5',
  inputFocus: '#06B6D4',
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
  // Backgrounds — Ocean Graphite (Neutral Graphite + Ocean Breeze Accents)
  background: '#121416',
  surface: '#202428',
  surfaceElevated: '#30363D',
  surfaceVariant: '#181B1E',

  // Primary actions
  primary: '#06B6D4',
  primaryLight: '#22D3EE',
  primaryDark: '#0891B2',
  primaryBg: '#143D43',

  // Secondary
  secondary: '#38BDF8',
  secondaryLight: '#7DD3FC',
  accent: '#A7F3D0',
  accentLight: '#254238',

  // Text
  textPrimary: '#F5F7FA',
  textSecondary: '#B8C0C8',
  textMuted: '#A1AAB4',
  textInverse: '#06232C',
  textGold: '#22D3EE',

  // Borders & Dividers
  border: '#343A40',
  borderLight: '#2B3035',
  borderGold: '#343A40',
  divider: '#2B3035',

  // Input
  inputBg: '#181B1E',
  inputBorder: '#343A40',
  inputFocus: '#06B6D4',
  placeholder: '#A1AAB4',
  disabled: '#68717A',

  // Status Colors
  success: '#22C55E',
  successBg: 'rgba(34, 197, 94, 0.16)',
  error: '#EF4444',
  errorBg: 'rgba(239, 68, 68, 0.16)',
  warning: '#F59E0B',
  warningBg: 'rgba(245, 158, 11, 0.16)',
  info: '#38BDF8',
  infoBg: '#173B4D',

  // Order Status
  statusPending: '#F59E0B',
  statusAccepted: '#22D3EE',
  statusPickedUp: '#38BDF8',
  statusProcessing: '#38BDF8',
  statusReady: '#06B6D4',
  statusOutForDelivery: '#38BDF8',
  statusDelivered: '#22C55E',
  statusCompleted: '#22C55E',
  statusCancelled: '#EF4444',
  statusFailed: '#DC2626',

  // Navigation
  tabBar: '#202428',
  tabBarActive: '#22D3EE',
  tabBarInactive: '#A1AAB4',
  headerBg: '#121416',
  headerText: '#F5F7FA',

  // Card
  card: '#202428',
  cardShadow: 'rgba(0, 0, 0, 0.28)',
  cardShadowGold: 'rgba(0, 0, 0, 0.28)',

  // Overlay
  overlay: 'rgba(18, 20, 22, 0.78)',
  shimmer: ['#202428', '#30363D', '#202428'] as string[],
};

export const gradients = {
  primary: ['#06B6D4', '#38BDF8'] as string[],
  primaryLight: ['#38BDF8', '#06B6D4'] as string[],
  ocean: ['#06B6D4', '#38BDF8', '#A7F3D0'] as string[],
  mint: ['#A7F3D0', '#22C55E'] as string[],
  coral: ['#EF4444', '#DC2626'] as string[],
  amber: ['#F59E0B', '#D97706'] as string[],
  purple: ['#06B5D4', '#38BDF8'] as string[],
  gold: ['#06B5D4', '#38BDF8'] as string[],
  teal: ['#06B5D4', '#A7F3D0'] as string[],
  surface: {
    light: ['#FFFFFF', '#F8FAFC'] as string[],
    dark: ['#202428', '#121416'] as string[],
  },
} as const;

export type Gradients = typeof gradients;
