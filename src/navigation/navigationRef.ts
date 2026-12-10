import { StyleSheet, Platform } from 'react-native';
import { createNavigationContainerRef } from '@react-navigation/native';

export const navigationRef = createNavigationContainerRef<any>();

/** Shared bottom-tab options with safe Android navigation bar inset. */
export function getTabScreenOptions(tabBarColor: string, borderColor: string, insetsBottom: number, baseHeight = 64) {
  const bottom = Platform.OS === 'android' ? Math.max(insetsBottom, 8) : insetsBottom;
  return {
    headerShown: false,
    tabBarShowLabel: false,
    tabBarItemStyle: { flex: 1, alignItems: 'center' as const, justifyContent: 'center' as const, paddingBottom: 0, paddingTop: 0 },
    tabBarIconStyle: { width: '100%' as const, height: 48, alignItems: 'center' as const, justifyContent: 'center' as const },
    tabBarStyle: {
      backgroundColor: tabBarColor,
      borderTopColor: borderColor,
      borderTopWidth: StyleSheet.hairlineWidth,
      paddingBottom: bottom,
      paddingTop: 4,
      height: baseHeight + bottom,
      elevation: 0,
      shadowColor: 'transparent',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0,
      shadowRadius: 0,
    },
  };
}
