import { StyleSheet, Platform, Dimensions } from 'react-native';
import { createNavigationContainerRef } from '@react-navigation/native';

export const navigationRef = createNavigationContainerRef<any>();

const SCREEN_WIDTH = Dimensions.get('window').width;

/** Shared floating-pill bottom-tab options with modern spring-depth slide transition. */
export function getTabScreenOptions(tabBarColor: string, borderColor: string, insetsBottom: number, baseHeight = 64) {
  const bottom = Platform.OS === 'android' ? Math.max(insetsBottom, 12) : Math.max(insetsBottom, 14);
  return {
    headerShown: false,
    tabBarShowLabel: false,
    transitionSpec: {
      animation: 'spring' as const,
      config: {
        stiffness: 260,
        damping: 28,
        mass: 1,
        overshootClamping: true,
      },
    },
    sceneStyleInterpolator: ({ current }: { current: { progress: any } }) => ({
      sceneStyle: {
        opacity: current.progress.interpolate({
          inputRange: [-1, -0.2, 0, 0.2, 1],
          outputRange: [0, 0.85, 1, 0.85, 0],
        }),
        transform: [
          {
            translateX: current.progress.interpolate({
              inputRange: [-1, 0, 1],
              outputRange: [-SCREEN_WIDTH * 0.22, 0, SCREEN_WIDTH * 0.22],
            }),
          },
          {
            scale: current.progress.interpolate({
              inputRange: [-1, 0, 1],
              outputRange: [0.97, 1, 0.97],
            }),
          },
        ],
      },
    }),
    tabBarItemStyle: {
      flex: 1,
      height: baseHeight,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
      paddingBottom: 0,
      paddingTop: 0,
    },
    tabBarIconStyle: {
      width: '100%' as const,
      height: baseHeight - 10,
      alignItems: 'center' as const,
      justifyContent: 'center' as const,
    },
    tabBarStyle: {
      marginHorizontal: 12,
      marginBottom: bottom,
      height: baseHeight,
      borderRadius: 28,
      backgroundColor: tabBarColor,
      borderTopWidth: 1,
      borderWidth: 1,
      borderColor,
      borderTopColor: borderColor,
      paddingHorizontal: 8,
      paddingBottom: 0,
      paddingTop: 0,
      elevation: 6,
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.16,
      shadowRadius: 10,
    },
  };
}
