import React, { useEffect, useRef } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSelector } from 'react-redux';
import * as Haptics from 'expo-haptics';
import { RootState } from '../../store';
import { useTheme } from '../../theme/ThemeContext';

interface FloatingCartButtonProps {
  onPress: () => void;
  bottomOffset?: number;
}

export const FloatingCartButton: React.FC<FloatingCartButtonProps> = ({
  onPress,
  bottomOffset = 82,
}) => {
  const { theme } = useTheme();
  const cart = useSelector((s: RootState) => s.orders.cart);
  const cartItemCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  const scaleAnim = useRef(new Animated.Value(1)).current;
  const isFirstRender = useRef(true);

  // Bounce animation when cart count changes
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    Animated.sequence([
      Animated.timing(scaleAnim, { toValue: 1.18, duration: 120, useNativeDriver: true }),
      Animated.spring(scaleAnim, { toValue: 1, friction: 3, tension: 200, useNativeDriver: true }),
    ]).start();
  }, [cartItemCount, scaleAnim]);

  const handlePress = () => {
    if (Platform.OS === 'ios') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }
    onPress();
  };

  return (
    <Animated.View
      style={[
        styles.floatingContainer,
        {
          bottom: bottomOffset,
          transform: [{ scale: scaleAnim }],
        },
      ]}
      pointerEvents="box-none"
    >
      <TouchableOpacity
        activeOpacity={0.88}
        onPress={handlePress}
        style={[
          styles.cartButton,
          {
            backgroundColor: theme.colors.primary,
          },
        ]}
      >
        <Ionicons name="cart" size={25} color="#FFFFFF" />

        {/* Item Count Badge */}
        {cartItemCount > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>
              {cartItemCount > 99 ? '99+' : String(cartItemCount)}
            </Text>
          </View>
        )}
      </TouchableOpacity>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  floatingContainer: {
    position: 'absolute',
    right: 18,
    zIndex: 9999,
    elevation: 10,
  },
  cartButton: {
    width: 54,
    height: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#06B5D4',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.38,
    shadowRadius: 8,
    elevation: 8,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    elevation: 4,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
    lineHeight: 12,
  },
});

export default React.memo(FloatingCartButton);
