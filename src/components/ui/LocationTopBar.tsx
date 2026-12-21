import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSelector } from 'react-redux';
import { RootState } from '../../store';
import { useTheme } from '../../theme/ThemeContext';
import { navigationRef } from '../../navigation/navigationRef';

interface LocationTopBarProps {
  branch?: any;
  onPressLocation?: () => void;
  onPressNotifications?: () => void;
  onPressProfile?: () => void;
}

export default function LocationTopBar({
  branch,
  onPressLocation,
  onPressNotifications,
  onPressProfile,
}: LocationTopBarProps) {
  const { theme } = useTheme();
  const reduxBranch = useSelector((s: RootState) => s.orders.selectedBranch);
  const user = useSelector((s: RootState) => s.auth.user);
  const activeBranch = branch ?? reduxBranch;
  const initial = (user?.name?.trim()?.[0] || 'U').toUpperCase();

  const handleProfilePress = () => {
    if (onPressProfile) {
      onPressProfile();
    } else if (navigationRef.isReady()) {
      navigationRef.navigate('Profile', { screen: 'ProfileMain' });
    }
  };

  return (
    <View style={[styles.bar, { backgroundColor: theme.colors.background }]}>
      <TouchableOpacity
        style={styles.locationBlock}
        activeOpacity={0.7}
        onPress={onPressLocation}
        disabled={!onPressLocation}
      >
        <Ionicons name="location-sharp" size={18} color="#EF4444" style={styles.pinIcon} />
        <View style={{ flex: 1 }}>
          <View style={styles.branchRow}>
            <Text
              style={[theme.typography.label, styles.branchName, { color: theme.colors.textPrimary }]}
              numberOfLines={1}
            >
              {activeBranch ? activeBranch.name : 'Select Branch'}
            </Text>
            {onPressLocation ? (
              <Ionicons name="chevron-down" size={14} color={theme.colors.textPrimary} style={{ marginLeft: 4 }} />
            ) : null}
          </View>
          <Text
            style={[styles.addressText, { color: theme.colors.textSecondary }]}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {activeBranch
              ? `${activeBranch.addressLine || ''}${activeBranch.city ? `, ${activeBranch.city}` : ''}`
              : 'Tap to pick your branch outlet'}
          </Text>
        </View>
      </TouchableOpacity>

      <View style={styles.rightRow}>
        {onPressNotifications ? (
          <TouchableOpacity
            onPress={onPressNotifications}
            style={[styles.iconBtn, { backgroundColor: theme.colors.surfaceVariant }]}
            activeOpacity={0.75}
          >
            <Ionicons name="notifications-outline" size={18} color={theme.colors.textPrimary} />
          </TouchableOpacity>
        ) : null}

        <TouchableOpacity
          onPress={handleProfilePress}
          style={[styles.avatarBtn, { backgroundColor: theme.colors.primary }]}
          activeOpacity={0.8}
        >
          <Text style={[styles.avatarText, { color: theme.colors.textInverse }]}>{initial}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  locationBlock: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 10,
  },
  pinIcon: {
    marginRight: 8,
  },
  branchRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  branchName: {
    fontSize: 15,
    fontWeight: '700',
    flexShrink: 1,
  },
  addressText: {
    fontSize: 12,
    marginTop: 1,
  },
  rightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 15,
    fontWeight: '800',
  },
});
