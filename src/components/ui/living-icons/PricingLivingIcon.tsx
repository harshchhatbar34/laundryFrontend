/**
 * PricingLivingIcon — Living Bulleted Price List Icon
 *
 * Ultra-sleek bullet list & tag design inspired by the Services & Pricing reference UI.
 * Features animated staggered line reveals & soft fill when active.
 */

import React, { useEffect, useRef } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Path, Circle, G } from 'react-native-svg';

const AnimatedG = Animated.createAnimatedComponent(G as any);

interface LivingIconProps {
  focused: boolean;
  color: string;
  size?: number;
}

export const PricingLivingIcon: React.FC<LivingIconProps> = ({ focused, color, size = 24 }) => {
  const line1X = useRef(new Animated.Value(0)).current;
  const line2X = useRef(new Animated.Value(0)).current;
  const line3X = useRef(new Animated.Value(0)).current;
  const dotScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (focused) {
      Animated.parallel([
        Animated.sequence([
          Animated.timing(dotScale, { toValue: 1.3, duration: 120, useNativeDriver: true }),
          Animated.spring(dotScale, { toValue: 1, friction: 4, tension: 180, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.timing(line1X, { toValue: 2, duration: 80, useNativeDriver: true }),
          Animated.spring(line1X, { toValue: 0, friction: 4, tension: 160, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.delay(50),
          Animated.timing(line2X, { toValue: 2.5, duration: 80, useNativeDriver: true }),
          Animated.spring(line2X, { toValue: 0, friction: 4, tension: 160, useNativeDriver: true }),
        ]),
        Animated.sequence([
          Animated.delay(100),
          Animated.timing(line3X, { toValue: 2, duration: 80, useNativeDriver: true }),
          Animated.spring(line3X, { toValue: 0, friction: 4, tension: 160, useNativeDriver: true }),
        ]),
      ]).start();
    } else {
      line1X.setValue(0);
      line2X.setValue(0);
      line3X.setValue(0);
      dotScale.setValue(1);
    }
  }, [focused, line1X, line2X, line3X, dotScale]);

  // Idle Animation: Subtle shimmer on bullet lines
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const triggerIdle = () => {
      if (!focused) {
        Animated.sequence([
          Animated.timing(line2X, { toValue: 1.5, duration: 200, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(line2X, { toValue: 0, duration: 250, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        ]).start();
      }
      timer = setTimeout(triggerIdle, 5000 + Math.random() * 2000);
    };

    timer = setTimeout(triggerIdle, 3500);
    return () => clearTimeout(timer);
  }, [focused, line2X]);

  return (
    <View style={[styles.wrap, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        {/* Bullet Points */}
        <AnimatedG style={{ transform: [{ scale: dotScale }] }}>
          <Circle cx="4" cy="6" r="1.8" fill={color} />
          <Circle cx="4" cy="12" r="1.8" fill={color} />
          <Circle cx="4" cy="18" r="1.8" fill={color} />
        </AnimatedG>

        {/* Line 1 */}
        <AnimatedG style={{ transform: [{ translateX: line1X }] }}>
          <Path
            d="M8.5 6H20.5"
            stroke={color}
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </AnimatedG>

        {/* Line 2 */}
        <AnimatedG style={{ transform: [{ translateX: line2X }] }}>
          <Path
            d="M8.5 12H18.5"
            stroke={color}
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </AnimatedG>

        {/* Line 3 */}
        <AnimatedG style={{ transform: [{ translateX: line3X }] }}>
          <Path
            d="M8.5 18H20.5"
            stroke={color}
            strokeWidth="1.75"
            strokeLinecap="round"
          />
        </AnimatedG>
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
});
