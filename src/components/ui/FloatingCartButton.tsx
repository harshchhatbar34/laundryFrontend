import React, { useEffect, useRef } from 'react';
import { Animated, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useDispatch, useSelector } from 'react-redux';
import * as Haptics from 'expo-haptics';
import { RootState } from '../../store';
import { clearCart } from '../../store/slices/orderSlice';
import { useTheme } from '../../theme/ThemeContext';
import { formatPrice } from '../../utils/helpers';

interface FloatingCartButtonProps {
  onPress: () => void;
  bottomOffset?: number;
  collapsedBottomOffset?: number;
}

export const FloatingCartButton: React.FC<FloatingCartButtonProps> = ({
  onPress,
  bottomOffset = 82,
  collapsedBottomOffset = 14,
}) => {
  const { theme, isDark } = useTheme();
  const dispatch = useDispatch();
  const cart = useSelector((s: RootState) => s.orders.cart);
  const selectedBranch = useSelector((s: RootState) => s.orders.selectedBranch);
  const tabBarHidden = useSelector((s: RootState) => s.orders.tabBarHidden);

  const cartItemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const cartTotal = cart.reduce((sum, item) => sum + (item.price || 0) * item.quantity, 0);

  const scaleAnim = useRef(new Animated.Value(1)).current;
  const shiftYAnim = useRef(new Animated.Value(tabBarHidden ? 0 : 28)).current;
  const opacityAnim = useRef(new Animated.Value(tabBarHidden ? 1 : 0)).current;
  const isFirstRender = useRef(true);

  useEffect(() => {
    Animated.parallel([
      Animated.spring(shiftYAnim, {
        toValue: tabBarHidden ? 0 : 28,
        tension: 130,
        friction: 16,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: tabBarHidden ? 1 : 0,
        duration: 180,
        useNativeDriver: true,
      }),
    ]).start();
  }, [tabBarHidden, shiftYAnim, opacityAnim]);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (cartItemCount > 0) {
      Animated.sequence([
        Animated.timing(scaleAnim, { toValue: 1.03, duration: 100, useNativeDriver: true }),
        Animated.spring(scaleAnim, { toValue: 1, friction: 5, tension: 180, useNativeDriver: true }),
      ]).start();
    }
  }, [cartItemCount, scaleAnim]);

  if (cartItemCount === 0) return null;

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
          bottom: collapsedBottomOffset ?? bottomOffset,
          opacity: opacityAnim,
          transform: [{ translateY: shiftYAnim }, { scale: scaleAnim }],
        },
      ]}
      pointerEvents={tabBarHidden ? 'box-none' : 'none'}
    >
      <View
        style={[
          styles.cartBar,
          {
            backgroundColor: isDark ? 'rgba(20, 24, 28, 0.58)' : 'rgba(255, 255, 255, 0.65)',
            borderColor: isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(6, 182, 212, 0.22)',
          },
        ]}
      >
        <TouchableOpacity style={styles.leftInfo} activeOpacity={0.8} onPress={handlePress}>
          <View
            style={[
              styles.iconBox,
              {
                backgroundColor: isDark ? 'rgba(6, 182, 212, 0.16)' : 'rgba(6, 182, 212, 0.12)',
              },
            ]}
          >
            <Ionicons name="bag-handle" size={18} color={theme.colors.tabBarActive} />
          </View>
          <View style={styles.textWrap}>
            <Text style={[styles.titleText, { color: theme.colors.textPrimary }]} numberOfLines={1}>
              {selectedBranch?.name || 'Laundry Cart'}
            </Text>
            <Text style={[styles.subText, { color: theme.colors.tabBarActive }]} numberOfLines={1}>
              {cartItemCount} {cartItemCount === 1 ? 'item' : 'items'} · {formatPrice(cartTotal)}
            </Text>
          </View>
        </TouchableOpacity>

        <TouchableOpacity activeOpacity={0.88} onPress={handlePress} style={styles.viewCartWrap}>
          <LinearGradient
            colors={['#06B6D4', '#38BDF8']}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.viewCartBtn}
          >
            <Text style={[styles.viewCartTitle, { color: theme.colors.textInverse }]}>View Cart</Text>
            <Ionicons name="chevron-forward" size={14} color={theme.colors.textInverse} />
          </LinearGradient>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => dispatch(clearCart())}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={[
            styles.closeBtn,
            {
              backgroundColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.06)',
            },
          ]}
        >
          <Ionicons name="close" size={15} color={theme.colors.textSecondary} />
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  floatingContainer: {
    position: 'absolute',
    left: 20,
    right: 20,
    alignItems: 'center',
    zIndex: 9999,
    elevation: 10,
  },
  cartBar: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    paddingLeft: 8,
    paddingRight: 10,
    paddingVertical: 7,
    borderRadius: 30,
    borderWidth: 1,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 8,
  },
  leftInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 8,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  textWrap: {
    flex: 1,
  },
  titleText: {
    fontSize: 13.5,
    fontWeight: '700',
    lineHeight: 17,
  },
  subText: {
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 15,
    marginTop: 1,
  },
  viewCartWrap: {
    borderRadius: 20,
    overflow: 'hidden',
  },
  viewCartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
  },
  viewCartTitle: {
    fontSize: 13,
    fontWeight: '800',
    lineHeight: 16,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },
});

export default React.memo(FloatingCartButton);
