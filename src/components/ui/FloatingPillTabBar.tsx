import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useDispatch, useSelector } from 'react-redux';
import { RootState } from '../../store';
import { setTabBarHidden } from '../../store/slices/orderSlice';
import { useTheme } from '../../theme/ThemeContext';

export default function FloatingPillTabBar({ state, descriptors, navigation, insets }: BottomTabBarProps) {
  const { theme, isDark } = useTheme();
  const dispatch = useDispatch();
  const tabBarHidden = useSelector((s: RootState) => s.orders.tabBarHidden);
  const [barWidth, setBarWidth] = useState(0);

  const translateX = useRef(new Animated.Value(0)).current;
  const pillScaleX = useRef(new Animated.Value(1)).current;
  const rippleScale = useRef(new Animated.Value(0.3)).current;
  const rippleOpacity = useRef(new Animated.Value(0)).current;
  const hideTranslateY = useRef(new Animated.Value(0)).current;
  const hideOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(hideTranslateY, {
        toValue: tabBarHidden ? 110 : 0,
        tension: 130,
        friction: 16,
        useNativeDriver: true,
      }),
      Animated.timing(hideOpacity, {
        toValue: tabBarHidden ? 0 : 1,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start();
  }, [tabBarHidden, hideTranslateY, hideOpacity]);

  useEffect(() => {
    if (tabBarHidden) dispatch(setTabBarHidden(false));
  }, [state.index]);

  const visibleRoutes = state.routes.filter((r) => r.name !== 'Profile');
  const activeVisibleIndex = visibleRoutes.findIndex((r) => r.key === state.routes[state.index]?.key);
  const count = visibleRoutes.length || 1;
  const isCompactBar = count <= 3;
  const barHeight = isCompactBar ? 52 : 64;
  const barRadius = barHeight / 2;
  const horizontalPad = isCompactBar ? 4 : 8;
  const sideInset = isCompactBar ? 36 : 12;
  const slotWidth = barWidth > 0 ? (barWidth - horizontalPad * 2) / count : 0;

  useEffect(() => {
    if (slotWidth <= 0 || activeVisibleIndex < 0) return;

    // Reset water ripple at target slot
    rippleScale.setValue(0.35);
    rippleOpacity.setValue(0.55);

    Animated.parallel([
      // 1. Glide active capsule to target tab
      Animated.spring(translateX, {
        toValue: activeVisibleIndex * slotWidth,
        tension: 120,
        friction: 12,
        useNativeDriver: true,
      }),
      // 2. Elastic liquid stretch on capsule
      Animated.sequence([
        Animated.timing(pillScaleX, { toValue: 1.18, duration: 95, useNativeDriver: true }),
        Animated.spring(pillScaleX, { toValue: 1, tension: 150, friction: 10, useNativeDriver: true }),
      ]),
      // 3. Water ripple burst on tab switch
      Animated.parallel([
        Animated.timing(rippleScale, { toValue: 1.75, duration: 380, useNativeDriver: true }),
        Animated.timing(rippleOpacity, { toValue: 0, duration: 380, useNativeDriver: true }),
      ]),
    ]).start();
  }, [activeVisibleIndex, slotWidth, translateX, pillScaleX, rippleScale, rippleOpacity]);

  const bottom = Platform.OS === 'android' ? Math.max(insets.bottom, 12) : Math.max(insets.bottom, 14);

  if (state.routes[state.index]?.name === 'Cart') return null;

  return (
    <Animated.View
      pointerEvents={tabBarHidden ? 'none' : 'auto'}
      onLayout={(e) => setBarWidth(e.nativeEvent.layout.width)}
      style={[
        styles.bar,
        {
          bottom,
          left: sideInset,
          right: sideInset,
          height: barHeight,
          borderRadius: barRadius,
          backgroundColor: isDark ? 'rgba(20, 24, 28, 0.58)' : 'rgba(255, 255, 255, 0.65)',
          borderColor: isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(6, 182, 212, 0.22)',
          paddingHorizontal: horizontalPad,
          opacity: hideOpacity,
          transform: [{ translateY: hideTranslateY }],
        },
      ]}
    >
      {slotWidth > 0 && activeVisibleIndex >= 0 && (
        <View pointerEvents="none" style={[styles.clipLayer, { borderRadius: barRadius }]}>
          <Animated.View
            style={[
              styles.activeSlotWrap,
              {
                width: slotWidth,
                left: horizontalPad,
                transform: [{ translateX }],
              },
            ]}
          >
            {/* Water ripple ring */}
            <Animated.View
              style={[
                styles.ripple,
                {
                  borderColor: theme.colors.tabBarActive,
                  opacity: rippleOpacity,
                  transform: [{ scale: rippleScale }],
                },
              ]}
            />

            {/* Elastic gliding capsule */}
            <Animated.View
              style={[
                styles.activePill,
                {
                  borderRadius: barRadius - 5,
                  backgroundColor: isDark ? 'rgba(255, 255, 255, 0.14)' : 'rgba(6, 182, 212, 0.12)',
                  borderColor: isDark ? 'rgba(255, 255, 255, 0.24)' : 'rgba(6, 182, 212, 0.3)',
                  transform: [{ scaleX: pillScaleX }],
                },
              ]}
            />
          </Animated.View>
        </View>
      )}

      {visibleRoutes.map((route) => {
        const index = state.routes.findIndex((r) => r.key === route.key);
        const { options } = descriptors[route.key];
        const focused = state.index === index;

        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) {
            navigation.navigate(route.name, route.params);
          }
        };

        const onLongPress = () => {
          navigation.emit({ type: 'tabLongPress', target: route.key });
        };

        return (
          <Pressable
            key={route.key}
            accessibilityRole="button"
            accessibilityState={focused ? { selected: true } : {}}
            accessibilityLabel={options.tabBarAccessibilityLabel}
            testID={options.tabBarButtonTestID}
            onPress={onPress}
            onLongPress={onLongPress}
            style={[styles.tabItem, { height: barHeight }]}
          >
            {options.tabBarIcon?.({
              focused,
              color: focused ? theme.colors.tabBarActive : theme.colors.tabBarInactive,
              size: 22,
            })}
          </Pressable>
        );
      })}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    height: 64,
    borderRadius: 32,
    borderWidth: 1,
    elevation: 6,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 10,
  },
  clipLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 32,
    overflow: 'hidden',
  },
  activeSlotWrap: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activePill: {
    position: 'absolute',
    top: 6,
    bottom: 6,
    left: 3,
    right: 3,
    borderRadius: 26,
    borderWidth: 1,
  },
  ripple: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
  },
  tabItem: {
    flex: 1,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
