// FreshWash — Button Component
// Primary, secondary, outline, ghost variants with loading state

import React from 'react';
import {
  TouchableOpacity,
  Text,
  View,
  ActivityIndicator,
  StyleSheet,
  StyleProp,
  ViewStyle,
  TextStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';

export interface ButtonProps {
  title: string;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'gold';
  size?: 'small' | 'medium' | 'large';
  icon?: keyof typeof Ionicons.glyphMap;
  iconPosition?: 'left' | 'right';
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  size = 'medium',
  icon,
  iconPosition = 'left',
  loading = false,
  disabled = false,
  fullWidth = true,
  style,
  textStyle,
}) => {
  const { theme, isDark } = useTheme();

  const isDisabled = disabled || loading;

  const sizeStyles = {
    small: { paddingVertical: 8, paddingHorizontal: 16, minHeight: 38 },
    medium: { paddingVertical: 14, paddingHorizontal: 24, minHeight: 50 },
    large: { paddingVertical: 18, paddingHorizontal: 32, minHeight: 58 },
  };

  const textSizes = {
    small: theme.typography.buttonSmall,
    medium: theme.typography.button,
    large: { ...theme.typography.button, fontSize: 18 },
  };

  const getVariantStyles = () => {
    switch (variant) {
      case 'primary':
        return {
          gradient: true,
          gradientColors: theme.gradients.primary,
          textColor: theme.colors.textInverse,
          shadow: theme.shadows.primary,
          backgroundColor: undefined,
          borderWidth: undefined,
          borderColor: undefined,
        };
      case 'gold':
        return {
          gradient: true,
          gradientColors: theme.gradients.gold,
          textColor: theme.colors.textInverse,
          shadow: theme.shadows.gold,
          backgroundColor: undefined,
          borderWidth: undefined,
          borderColor: undefined,
        };
      case 'secondary':
        return {
          gradient: false,
          gradientColors: undefined,
          backgroundColor: isDark ? theme.colors.surfaceElevated : theme.colors.primaryBg,
          textColor: isDark ? theme.colors.textPrimary : theme.colors.primary,
          borderWidth: isDark ? 1 : 0,
          borderColor: isDark ? theme.colors.border : undefined,
          shadow: undefined,
        };
      case 'outline':
        return {
          gradient: false,
          gradientColors: undefined,
          backgroundColor: 'transparent',
          textColor: theme.colors.primary,
          borderWidth: 1.5,
          borderColor: theme.colors.primary,
          shadow: undefined,
        };
      case 'ghost':
        return {
          gradient: false,
          gradientColors: undefined,
          backgroundColor: 'transparent',
          textColor: theme.colors.primary,
          borderWidth: 0,
          borderColor: undefined,
          shadow: undefined,
        };
      case 'danger':
        return {
          gradient: !isDark,
          gradientColors: isDark ? undefined : theme.gradients.coral,
          textColor: isDark ? theme.colors.error : '#FFFFFF',
          shadow: isDark ? undefined : theme.shadows.error,
          backgroundColor: isDark ? theme.colors.errorBg : undefined,
          borderWidth: isDark ? 1 : undefined,
          borderColor: isDark ? 'rgba(239, 68, 68, 0.35)' : undefined,
        };
      default:
        return {
          gradient: false,
          gradientColors: undefined,
          backgroundColor: undefined,
          textColor: '#000000',
          borderWidth: undefined,
          borderColor: undefined,
          shadow: undefined,
        };
    }
  };

  const variantStyle = getVariantStyles();
  const buttonSize = sizeStyles[size] || sizeStyles.medium;
  const textSize = textSizes[size] || textSizes.medium;

  const iconElement = icon && !loading ? (
    <Ionicons
      name={icon}
      size={size === 'small' ? 16 : 20}
      color={variantStyle.textColor}
      style={iconPosition === 'left' ? { marginRight: 8 } : { marginLeft: 8 }}
    />
  ) : null;

  const content = (
    <View style={[styles.content, buttonSize]}>
      {loading ? (
        <ActivityIndicator size="small" color={variantStyle.textColor} />
      ) : (
        <>
          {iconPosition === 'left' && iconElement}
          <Text
            style={[
              textSize,
              { color: variantStyle.textColor },
              isDisabled && { opacity: 0.6 },
              textStyle,
            ]}
          >
            {title}
          </Text>
          {iconPosition === 'right' && iconElement}
        </>
      )}
    </View>
  );

  const containerStyle = [
    styles.container,
    { borderRadius: 25 },
    !variantStyle.gradient && { backgroundColor: variantStyle.backgroundColor },
    variantStyle.borderWidth !== undefined && {
      borderWidth: variantStyle.borderWidth,
      borderColor: variantStyle.borderColor,
    },
    variantStyle.shadow as any,
    fullWidth && { width: '100%' },
    isDisabled && { opacity: 0.5 },
    style,
  ];

  if (variantStyle.gradient) {
    return (
      <TouchableOpacity
        onPress={onPress}
        disabled={isDisabled}
        activeOpacity={0.8}
        style={[fullWidth && { width: '100%' }, style] as any}
      >
        <LinearGradient
          colors={(isDisabled ? [theme.colors.disabled, theme.colors.disabled] : variantStyle.gradientColors) as any}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={[
            styles.container,
            { borderRadius: 25 },
            variantStyle.shadow as any,
          ]}
        >
          {content}
        </LinearGradient>
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isDisabled}
      activeOpacity={0.7}
      style={containerStyle as any}
    >
      {content}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default React.memo(Button);
