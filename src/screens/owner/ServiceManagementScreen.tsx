import React, { useState, useEffect } from 'react';
import { View, Text, FlatList, TouchableOpacity, Alert, StyleSheet, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getServiceVisual } from '../../utils/helpers';
import ScreenWrapper from '../../components/ui/ScreenWrapper';
import Header from '../../components/ui/Header';
import Card from '../../components/ui/Card';
import Chip from '../../components/ui/Chip';
import EmptyState from '../../components/ui/EmptyState';
import CenteredLoader from '../../components/ui/CenteredLoader';
import { useTheme } from '../../theme/ThemeContext';
import { getServices as getOwnerServices, deleteServiceElement } from '../../api/owner';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { OwnerServiceStackParamList } from '../../navigation/OwnerTabs';

import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Props = NativeStackScreenProps<OwnerServiceStackParamList, 'ServiceManagement'>;

const TABS = ['Services', 'Items'];

export default function ServiceManagementScreen({ navigation }: Props) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState('Services');
  const [data, setData] = useState<{ services: any[]; items: any[] }>({ services: [], items: [] });
  const [initialLoading, setInitialLoading] = useState(true);

  const fetch = async (isSilent = false) => {
    try {
      const r = await getOwnerServices(isSilent ? { hideLoader: true } : { showLoader: true });
      if (r?.data) setData(r.data);
    } catch (e) {
      console.log(e);
    } finally {
      setInitialLoading(false);
    }
  };

  useEffect(() => {
    const hasData = data.services.length > 0 || data.items.length > 0;
    fetch(hasData);
    const u = navigation.addListener('focus', () => {
      fetch(true); // silent fetch on menu focus
    });
    return u;
  }, [navigation]);

  const handleDelete = (id: string, type: string) => {
    Alert.alert('Delete', 'Are you sure?', [
      { text: 'No' },
      { text: 'Delete', style: 'destructive', onPress: async () => { await deleteServiceElement(id, type); fetch(); } },
    ]);
  };

  const currentData = tab === 'Services' ? data.services : data.items;
  const type = (tab === 'Services' ? 'service' : 'item') as 'service' | 'item';

  const renderItem = ({ item }: { item: any }) => (
    <Card
      style={{ marginBottom: 10 }}
      padding="medium"
      onPress={() => navigation.navigate('AddServiceElement', { type, editItem: item })}
    >
      <View style={styles.row}>
        {(() => {
          const visual = getServiceVisual(item.name || item.serviceName || item.itemName || '', theme.mode === 'dark');
          return tab === 'Services' && (item.imageUrl || item.image) ? (
            <Image
              source={{ uri: item.imageUrl || item.image }}
              style={{ width: 48, height: 48, borderRadius: 16, marginRight: 12 }}
              resizeMode="cover"
            />
          ) : (
            <View
              style={{
                width: 48,
                height: 48,
                borderRadius: 16,
                backgroundColor: visual.bg,
                alignItems: 'center',
                justifyContent: 'center',
                marginRight: 12,
              }}
            >
              <Ionicons
                name={tab === 'Services' ? visual.icon : tab === 'Materials' ? 'layers-outline' : 'shirt-outline'}
                size={24}
                color={visual.color}
              />
            </View>
          );
        })()}
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Text style={[theme.typography.label, { color: theme.colors.textPrimary }]}>{item.name || item.serviceName || item.itemName}</Text>
            {tab === 'Services' && item.discount > 0 && (
              <View style={{ backgroundColor: theme.colors.success + '20', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 }}>
                <Text style={{ color: theme.colors.success, fontSize: 11, fontWeight: '700' }}>{item.discount}% OFF</Text>
              </View>
            )}
          </View>
          {item.description && <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>{item.description}</Text>}
          {tab === 'Services' && item.items && item.items.length > 0 && (
            <Text style={[theme.typography.captionSmall, { color: theme.colors.textMuted, marginTop: 2 }]}>
              {item.items.length} {item.items.length === 1 ? 'item' : 'items'} configured in table
            </Text>
          )}
          {tab !== 'Services' && item.price != null && (
            <Text style={[theme.typography.priceSmall, { color: theme.colors.primary, marginTop: 4 }]}>
              ₹{item.price}
            </Text>
          )}
        </View>
        <TouchableOpacity onPress={() => handleDelete(item._id, type)} style={{ padding: 8 }}>
          <Ionicons name="trash-outline" size={20} color={theme.colors.error} />
        </TouchableOpacity>
      </View>
    </Card>
  );

  if (initialLoading && data.services.length === 0 && data.items.length === 0) {
    return (
      <ScreenWrapper edges={[]}>
        <Header title="Services & Pricing" showBack onBack={() => navigation.goBack()} />
        <CenteredLoader message="Loading services..." />
      </ScreenWrapper>
    );
  }

  return (
    <ScreenWrapper edges={[]}>
      <Header title="Services & Pricing" showBack onBack={() => navigation.goBack()} />
      <FlatList
        data={currentData || []}
        renderItem={renderItem}
        keyExtractor={(i, index) => i._id || `srv-mgmt-${tab}-${index}`}
        style={{ flex: 1 }}
        ListHeaderComponent={
          <View style={[styles.tabRow, { paddingHorizontal: 0, paddingTop: 0 }]}>
            {TABS.map((t) => <Chip key={t} label={t} selected={tab === t} onPress={() => setTab(t)} style={{ marginRight: 8 }} />)}
          </View>
        }
        contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
        ListEmptyComponent={<EmptyState icon="layers-outline" title={`No ${tab.toLowerCase()}`} />}
      />
      <TouchableOpacity onPress={() => navigation.navigate('AddServiceElement', { type })}
        style={[styles.fab, { backgroundColor: theme.colors.primary, bottom: 84 + insets.bottom, right: 24 }, theme.shadows.primary as any]}>
        <Ionicons name="add" size={28} color="#FFF" />
      </TouchableOpacity>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  tabRow: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 8 },
  row: { flexDirection: 'row', alignItems: 'center' },
  fab: { position: 'absolute', right: 24, width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center', zIndex: 999, elevation: 8 },
});
