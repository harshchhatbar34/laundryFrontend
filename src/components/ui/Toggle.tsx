import React from 'react';
import { Switch, SwitchProps, Platform } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';

export interface ToggleProps extends Omit<SwitchProps, 'trackColor' | 'thumbColor' | 'ios_backgroundColor'> {
  value: boolean;
  onValueChange: (val: boolean) => void;
  activeColor?: string;
  inactiveColor?: string;
  size?: 'small' | 'medium';
}

export const Toggle: React.FC<ToggleProps> = ({
  value,
  onValueChange,
  activeColor,
  inactiveColor,
  size = 'medium',
  style,
  disabled,
  ...rest
}) => {
  const { theme, isDark } = useTheme();

  const onColor = activeColor || theme.colors.success; // #22C55E
  const offColor = inactiveColor || (isDark ? '#334155' : '#CBD5E1');
  const thumbColor = Platform.OS === 'android' ? (value ? '#FFFFFF' : '#F1F5F9') : '#FFFFFF';

  const scale = size === 'small' ? [{ scaleX: 0.8 }, { scaleY: 0.8 }] : undefined;

  return (
    <Switch
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      trackColor={{ false: offColor, true: onColor }}
      thumbColor={thumbColor}
      ios_backgroundColor={offColor}
      style={[scale ? { transform: scale } : undefined, style]}
      {...rest}
    />
  );
};

export default React.memo(Toggle);
