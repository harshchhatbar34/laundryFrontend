import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, FlatList, TouchableOpacity, RefreshControl, StyleSheet, ActivityIndicator } from 'react-native';
import { useDispatch } from 'react-redux';
import { showToast } from '../../store/slices/uiSlice';
import { Ionicons } from '@expo/vector-icons';
import ScreenWrapper from '../../components/ui/ScreenWrapper';
import Header from '../../components/ui/Header';
import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';
import Toggle from '../../components/ui/Toggle';
import PulseGlow from '../../animations/PulseGlow';
import FadeSlideIn from '../../animations/FadeSlideIn';
import { useTheme } from '../../theme/ThemeContext';
import { getBranches, toggleBranchStatus } from '../../api/owner';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { OwnerBranchStackParamList } from '../../navigation/OwnerTabs';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Props = NativeStackScreenProps<OwnerBranchStackParamList, 'BranchList'>;

export default function BranchListScreen({ navigation }: Props) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();
  const [branches, setBranches] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [openingBranchId, setOpeningBranchId] = useState<string | null>(null);

  const fetch = useCallback(async (isSilent = false) => {
    try {
      const r = await getBranches(isSilent ? { hideLoader: true } : undefined);
      if (r?.data) setBranches(Array.isArray(r.data) ? r.data : r.data.branches || []);
    } catch (e) {
      console.log(e);
    }
  }, []);

  useEffect(() => {
    fetch(branches.length > 0);
    const u = navigation.addListener('focus', () => {
      setOpeningBranchId(null);
      fetch(true);
    });
    return u;
  }, [navigation, fetch]);
  const onRefresh = async () => { setRefreshing(true); await fetch(); setRefreshing(false); };

  const handleToggle = async (id: string, val: boolean) => {
    try { await toggleBranchStatus(id, val); fetch(); }
    catch (e) { dispatch(showToast({ type: 'error', message: 'Failed to update status' })); }
  };

  const renderItem = ({ item, index }: { item: any; index: number }) => {
    const isOpening = openingBranchId === (item._id || item.id);
    return (
      <FadeSlideIn delay={index * 60}>
        <Card style={{ marginBottom: 12 }} padding="medium">
          <View style={styles.row}>
            <TouchableOpacity
              style={{ flex: 1, paddingRight: 10, paddingVertical: 4 }}
              activeOpacity={0.7}
              onPress={() => {
                setOpeningBranchId(item._id || item.id);
                navigation.navigate('AddBranch', { branch: item, branchId: item._id || item.id });
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={[theme.typography.label, { color: theme.colors.textPrimary, flexShrink: 1 }]}>
                  {item.name}
                </Text>
                {isOpening && (
                  <ActivityIndicator size="small" color={theme.colors.primary} style={{ marginLeft: 8 }} />
                )}
              </View>
              <Text style={[theme.typography.bodySmall, { color: theme.colors.textSecondary, marginTop: 2 }]}>
                {[item.addressLine, item.landmark, item.city, item.pincode].filter(Boolean).join(', ')}
              </Text>
              {Boolean(item.phone) ? (
                <Text style={[theme.typography.caption, { color: theme.colors.textMuted, marginTop: 2 }]}>
                  📞 {item.phone}
                </Text>
              ) : null}
            </TouchableOpacity>
          <View style={{ alignItems: 'center', justifyContent: 'center' }}>
            {Boolean(item.isLive) ? <PulseGlow size={8} color={theme.colors.success} /> : null}
            <Toggle value={item.isLive} onValueChange={(v) => handleToggle(item._id || item.id, v)} />
            <Text style={[theme.typography.caption, { color: item.isLive ? theme.colors.success : theme.colors.textMuted, marginTop: 2 }]}>
              {item.isLive ? 'Live' : 'Closed'}
            </Text>
          </View>
        </View>
      </Card>
    </FadeSlideIn>
  );
};

  return (
    <ScreenWrapper edges={[]}>
      <Header title="Branches" showBack onBack={() => navigation.goBack()} />
      <FlatList data={branches} renderItem={renderItem} keyExtractor={(i) => i._id}
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[theme.colors.primary]} />}
        ListEmptyComponent={<EmptyState icon="storefront-outline" title="No branches" description="Add your first branch" />}
      />
      <TouchableOpacity onPress={() => navigation.navigate('AddBranch')}
        style={[styles.fab, { backgroundColor: theme.colors.primary, bottom: 84 + insets.bottom, right: 24 }, theme.shadows.primary as any]}>
        <Ionicons name="add" size={28} color="#FFF" />
      </TouchableOpacity>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  fab: { position: 'absolute', right: 24, width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', zIndex: 999, elevation: 8 },
});
