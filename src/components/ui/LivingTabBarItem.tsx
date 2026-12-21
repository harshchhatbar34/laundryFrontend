import React, { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../theme/ThemeContext';

export type LivingIconType =
  | 'dashboard'
  | 'home'
  | 'profile'
  | 'branches'
  | 'services'
  | 'orders'
  | 'cart'
  | 'pricing'
  | 'reports'
  | 'settings';

export interface LivingTabBarItemProps {
  name: LivingIconType;
  label: string;
  focused: boolean;
  activeColor: string;
  inactiveColor: string;
  pillColor?: string;
  badgeCount?: number;
  horizontal?: boolean;
}

const ICON_MAP: Record<LivingIconType, { active: keyof typeof Ionicons.glyphMap; inactive: keyof typeof Ionicons.glyphMap }> = {
  home: { active: 'home', inactive: 'home-outline' },
  orders: { active: 'receipt', inactive: 'receipt-outline' },
  profile: { active: 'person', inactive: 'person-outline' },
  dashboard: { active: 'grid', inactive: 'grid-outline' },
  branches: { active: 'storefront', inactive: 'storefront-outline' },
  services: { active: 'shirt', inactive: 'shirt-outline' },
  cart: { active: 'cart', inactive: 'cart-outline' },
  pricing: { active: 'pricetag', inactive: 'pricetag-outline' },
  reports: { active: 'bar-chart', inactive: 'bar-chart-outline' },
  settings: { active: 'settings', inactive: 'settings-outline' },
};

export const LivingTabBarItem: React.FC<LivingTabBarItemProps> = ({
  name,
  label,
  focused,
  activeColor,
  inactiveColor,
  badgeCount,
  horizontal = false,
}) => {
  const { theme, isDark } = useTheme();
  const isFirstRender = useRef(true);
  const scaleAnim = useRef(new Animated.Value(focused ? 1.08 : 1)).current;
  const liftAnim = useRef(new Animated.Value(focused ? -1.5 : 0)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    if (focused && Platform.OS === 'ios') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }

    if (focused) {
      rotateAnim.setValue(0);
      Animated.parallel([
        Animated.sequence([
          Animated.timing(scaleAnim, { toValue: 1.24, duration: 100, useNativeDriver: true }),
          Animated.spring(scaleAnim, { toValue: 1.08, friction: 5, tension: 170, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.timing(liftAnim, { toValue: -5, duration: 100, useNativeDriver: true }),
          Animated.spring(liftAnim, { toValue: -1.5, friction: 5, tension: 170, useNativeDriver: true }),
        ]),
        name === 'settings'
          ? Animated.timing(rotateAnim, { toValue: 1, duration: 320, useNativeDriver: true })
          : Animated.sequence([
              Animated.timing(rotateAnim, { toValue: -0.15, duration: 70, useNativeDriver: true }),
              Animated.timing(rotateAnim, { toValue: 0.12, duration: 90, useNativeDriver: true }),
              Animated.spring(rotateAnim, { toValue: 0, friction: 5, tension: 180, useNativeDriver: true }),
            ]),
      ]).start();
    } else {
      Animated.parallel([
        Animated.spring(scaleAnim, { toValue: 1, friction: 7, tension: 160, useNativeDriver: true }),
        Animated.spring(liftAnim, { toValue: 0, friction: 7, tension: 160, useNativeDriver: true }),
      ]).start();
    }
  }, [focused, name, scaleAnim, liftAnim, rotateAnim]);

  const spin = rotateAnim.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: name === 'settings' ? ['-90deg', '0deg', '90deg'] : ['-45deg', '0deg', '45deg'],
  });

  const pair = ICON_MAP[name] || ICON_MAP.dashboard;
  const iconColor = focused ? activeColor : inactiveColor;
  const textColor = focused ? activeColor : (isDark ? theme.colors.textSecondary : inactiveColor);

  return (
    <View style={styles.container}>
      <View style={[styles.itemWrap, horizontal && styles.itemWrapRow]}>
        <Animated.View
          style={[
            styles.iconWrap,
            { transform: [{ translateY: liftAnim }, { scale: scaleAnim }, { rotate: spin }] },
          ]}
        >
          <Ionicons name={focused ? pair.active : pair.inactive} size={horizontal ? 19 : 22} color={iconColor} />

          {badgeCount !== undefined && badgeCount > 0 && (
            <View style={[styles.badge, { backgroundColor: theme.colors.primary }]}>
              <Text style={[styles.badgeText, { color: theme.colors.textInverse }]}>
                {badgeCount > 99 ? '99+' : String(badgeCount)}
              </Text>
            </View>
          )}
        </Animated.View>

        <Text
          style={[
            styles.label,
            horizontal && styles.labelRow,
            { color: textColor, fontWeight: focused ? '700' : '500' },
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
    flex: 1,
  },
  itemWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    width: '100%',
  },
  itemWrapRow: {
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 0,
  },
  iconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 24,
    height: 22,
  },
  label: {
    fontSize: 11,
    marginTop: 3,
    textAlign: 'center',
    width: '100%',
    letterSpacing: 0.1,
  },
  labelRow: {
    marginTop: 0,
    width: 'auto',
    fontSize: 12.5,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -8,
    minWidth: 15,
    height: 15,
    borderRadius: 7.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    zIndex: 10,
  },
  badgeText: {
    fontSize: 8.5,
    fontWeight: '800',
    lineHeight: 10,
  },
});
