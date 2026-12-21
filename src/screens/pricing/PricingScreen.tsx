import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useDispatch, useSelector } from 'react-redux';
import * as Haptics from 'expo-haptics';
import ScreenWrapper from '../../components/ui/ScreenWrapper';
import LocationTopBar from '../../components/ui/LocationTopBar';
import SearchBar from '../../components/ui/SearchBar';
import CenteredLoader from '../../components/ui/CenteredLoader';
import { useTheme } from '../../theme/ThemeContext';
import { getServices, getMasters } from '../../api/services';
import { addToCart, updateCartQuantity, removeFromCart, setTabBarHidden } from '../../store/slices/orderSlice';
import { showToast } from '../../store/slices/uiSlice';
import { formatPrice } from '../../utils/helpers';
import { RootState, AppDispatch } from '../../store';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { CustomerTabParamList } from '../../navigation/CustomerTabs';

interface PricingScreenProps {
  navigation: any;
  route: any;
}

// Helper to determine the best service icon / emoji matching the reference UI
const getServiceEmoji = (name: string, defaultIcon?: string): string => {
  const n = (name || '').toLowerCase();
  if (n.includes('women') || n.includes('lady') || n.includes('saree') || n.includes('dress') || n.includes('choli') || n.includes('lehnga')) {
    return '👗';
  }
  if (n.includes('men') || n.includes('shirt') || n.includes('suit') || n.includes('trouser')) {
    return '👕';
  }
  if (n.includes('household') || n.includes('sofa') || n.includes('curtain') || n.includes('carpet') || n.includes('rug')) {
    return '🛋️';
  }
  if (n.includes('wash & iron') || n.includes('iron') || n.includes('press') || n.includes('steam')) {
    return '♨️';
  }
  if (n.includes('wash & fold') || n.includes('fold') || n.includes('laundry')) {
    return '🧺';
  }
  if (n.includes('shoe') || n.includes('boot') || n.includes('footwear')) {
    return '👟';
  }
  if (n.includes('bag') || n.includes('backpack') || n.includes('suitcase')) {
    return '🎒';
  }
  if (n.includes('blanket') || n.includes('duvet') || n.includes('bed')) {
    return '🛏️';
  }
  if (n.includes('leather') || n.includes('suede')) {
    return '👜';
  }
  if (n.includes('dry clean')) {
    return '🧥';
  }
  if (n.includes('stain')) {
    return '✨';
  }
  if (n.includes('eco')) {
    return '🌱';
  }
  return defaultIcon || '🧺';
};

export default function PricingScreen({ navigation }: PricingScreenProps) {
  const { theme, isDark } = useTheme();
  const dispatch = useDispatch<AppDispatch>();

  const [services, setServices] = useState<any[]>([]);
  const [masters, setMasters] = useState<any>({ items: [], materials: [] });
  const [selectedService, setSelectedService] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const cart = useSelector((s: RootState) => s.orders.cart);

  const fetchData = useCallback(async () => {
    try {
      const [servicesRes, mastersRes] = await Promise.all([
        getServices().catch(() => null),
        getMasters().catch(() => null),
      ]);

      const sList = Array.isArray(servicesRes?.data?.services)
        ? servicesRes.data.services
        : Array.isArray(servicesRes?.data)
        ? servicesRes.data
        : [];
      const mData = mastersRes?.data || { items: [] };

      setServices(sList);
      setMasters(mData);

      if (sList.length > 0) {
        setSelectedService((prev: any) => prev || sList[0]);
      }
    } catch (e) {
      console.log('Error fetching pricing data:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  const allMasterItems = useMemo(
    () => (masters?.items || []).filter((i: any) => i.isActive !== false),
    [masters]
  );

  // Compute available items for the selected service
  const currentItems = useMemo(() => {
    if (!selectedService) return [];

    const discount = selectedService.discount || 0;
    let itemsList: any[] = [];

    if (
      selectedService.items &&
      Array.isArray(selectedService.items) &&
      selectedService.items.length > 0
    ) {
      itemsList = selectedService.items
        .filter((si: any) => si.isActive !== false)
        .map((si: any, idx: number) => {
          const itemObj = si.item?._id
            ? si.item
            : allMasterItems.find((it: any) => it._id === (si.item?._id || si.item));
          const basePrice = si.price != null ? si.price : itemObj?.price || 0;
          const finalPrice =
            discount > 0 ? Math.max(0, Math.round(basePrice * (1 - discount / 100))) : basePrice;

          return {
            _id: itemObj?._id || (typeof si.item === 'string' ? si.item : `pricing-item-${idx}`),
            name: itemObj?.name || 'Item',
            price: finalPrice,
            basePrice,
            discount,
            serviceId: selectedService._id,
            serviceName: selectedService.name,
          };
        });
    } else {
      itemsList = allMasterItems.map((it: any) => {
        const basePrice = it.price || 0;
        const finalPrice =
          discount > 0 ? Math.max(0, Math.round(basePrice * (1 - discount / 100))) : basePrice;
        return {
          _id: it._id,
          name: it.name,
          price: finalPrice,
          basePrice,
          discount,
          serviceId: selectedService._id,
          serviceName: selectedService.name,
        };
      });
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const filtered = itemsList.filter((it: any) => it.name.toLowerCase().includes(q));
      // If current service has matches, return them
      if (filtered.length > 0) return filtered;

      // Otherwise search across all services so user isn't stuck
      const allResults: any[] = [];
      services.forEach((s: any) => {
        const sDisc = s.discount || 0;
        if (s.items && Array.isArray(s.items)) {
          s.items.forEach((si: any) => {
            const itemObj = si.item?._id
              ? si.item
              : allMasterItems.find((it: any) => it._id === (si.item?._id || si.item));
            if (itemObj?.name?.toLowerCase().includes(q)) {
              const bPrice = si.price != null ? si.price : itemObj?.price || 0;
              const fPrice =
                sDisc > 0 ? Math.max(0, Math.round(bPrice * (1 - sDisc / 100))) : bPrice;
              allResults.push({
                _id: itemObj._id,
                name: itemObj.name,
                price: fPrice,
                basePrice: bPrice,
                discount: sDisc,
                serviceId: s._id,
                serviceName: s.name,
              });
            }
          });
        }
      });
      return allResults;
    }

    return itemsList;
  }, [selectedService, allMasterItems, searchQuery, services]);

  // Handle adding an item to the cart
  const handleAddToCart = (item: any) => {
    if (Platform.OS === 'ios') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }

    dispatch(
      addToCart({
        service: item.serviceId || selectedService?._id || 'general',
        serviceName: item.serviceName || selectedService?.name || 'Laundry Service',
        item: item._id || 'item',
        itemName: item.name,
        name: item.name,
        quantity: 1,
        price: item.price,
      })
    );

    dispatch(
      showToast({
        message: `${item.name} added to cart`,
        type: 'success',
      })
    );
  };

  // Find if item is already in cart
  const getCartQuantity = (item: any) => {
    const sId = item.serviceId || selectedService?._id;
    const match = cart.find(
      (c) =>
        (c.item === item._id || c.name === item.name) &&
        (!sId || c.service === sId)
    );
    return match ? match.quantity : 0;
  };

  const handleUpdateQty = (item: any, delta: number) => {
    if (Platform.OS === 'ios') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    const sId = item.serviceId || selectedService?._id;
    const index = cart.findIndex(
      (c) =>
        (c.item === item._id || c.name === item.name) &&
        (!sId || c.service === sId)
    );
    if (index === -1 && delta > 0) {
      handleAddToCart(item);
      return;
    }
    if (index !== -1) {
      const currentQty = cart[index].quantity;
      if (currentQty + delta <= 0) {
        dispatch(removeFromCart(index));
      } else {
        dispatch(updateCartQuantity({ index, quantity: currentQty + delta }));
      }
    }
  };

  const lastScrollYRef = React.useRef(0);
  const handleScroll = React.useCallback((e: any) => {
    const y = e.nativeEvent.contentOffset.y;
    const diff = y - lastScrollYRef.current;
    if (y > 40 && diff > 6) {
      dispatch(setTabBarHidden(true));
    } else if (y <= 20 || diff < -6) {
      dispatch(setTabBarHidden(false));
    }
    lastScrollYRef.current = y;
  }, [dispatch]);

  if (loading) {
    return (
      <ScreenWrapper edges={['top']}>
        <LocationTopBar
          onPressLocation={() => navigation.getParent()?.navigate('Home')}
          onPressNotifications={() => navigation.navigate('Notifications')}
        />
        <CenteredLoader message="Loading pricing..." />
      </ScreenWrapper>
    );
  }

  return (
    <ScreenWrapper edges={['top']}>
      <LocationTopBar
        onPressLocation={() => navigation.getParent()?.navigate('Home')}
        onPressNotifications={() => navigation.navigate('Notifications')}
      />

      {/* Search Bar Container */}
      <View
        style={[
          styles.searchContainer,
          {
            backgroundColor: theme.colors.background,
            borderBottomColor: theme.colors.border,
          },
        ]}
      >
        <SearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search services..."
        />
      </View>

      {/* Split-View: Left Services Sidebar + Right Available Items */}
      <View style={styles.splitBody}>
        {/* Left Side: Services List */}
        <View
          style={[
            styles.leftSidebar,
            {
              backgroundColor: isDark ? theme.colors.card : '#F8FAFC',
              borderRightColor: theme.colors.border,
            },
          ]}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={styles.sidebarContent}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
          >
            {services.map((service) => {
              const isSelected = selectedService?._id === service._id;
              const emoji = getServiceEmoji(service.name, service.icon);

              return (
                <TouchableOpacity
                  key={service._id}
                  activeOpacity={0.7}
                  onPress={() => {
                    setSelectedService(service);
                    setSearchQuery('');
                  }}
                  style={[
                    styles.serviceTab,
                    isSelected && [
                      styles.serviceTabSelected,
                      {
                        backgroundColor: isDark ? theme.colors.surface : '#FFFFFF',
                      },
                    ],
                  ]}
                >
                  {/* Left Active Indicator Bar */}
                  {isSelected ? (
                    <View
                      style={[
                        styles.activeBar,
                        { backgroundColor: theme.colors.primary },
                      ]}
                    />
                  ) : null}

                  {/* Service Icon Container */}
                  <View
                    style={[
                      styles.iconCircle,
                      {
                        backgroundColor: isSelected
                          ? theme.colors.primary + '15'
                          : isDark
                          ? 'rgba(255,255,255,0.05)'
                          : '#F1F5F9',
                      },
                    ]}
                  >
                    <Text style={styles.iconEmoji}>{emoji}</Text>
                  </View>

                  {/* Service Name */}
                  <Text
                    style={[
                      styles.serviceName,
                      {
                        color: isSelected
                          ? theme.colors.textPrimary
                          : theme.colors.textSecondary,
                        fontWeight: isSelected ? '700' : '500',
                      },
                    ]}
                    numberOfLines={2}
                  >
                    {service.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Right Side: Available Items */}
        <View
          style={[
            styles.rightContent,
            { backgroundColor: theme.colors.background },
          ]}
        >
          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            onScroll={handleScroll}
            scrollEventThrottle={16}
            contentContainerStyle={styles.itemsScrollContent}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
            }
          >
            {currentItems.length === 0 ? (
              <View style={styles.emptyContainer}>
                <Ionicons
                  name="file-tray-outline"
                  size={42}
                  color={theme.colors.textMuted}
                />
                <Text
                  style={[
                    styles.emptyTitle,
                    { color: theme.colors.textPrimary },
                  ]}
                >
                  No items found
                </Text>
                <Text
                  style={[
                    styles.emptySub,
                    { color: theme.colors.textSecondary },
                  ]}
                >
                  {searchQuery
                    ? `No matches for "${searchQuery}"`
                    : 'No items configured for this service yet'}
                </Text>
              </View>
            ) : (
              currentItems.map((item, idx) => {
                const qty = getCartQuantity(item);

                return (
                  <View
                    key={item._id ? `${item._id}-${idx}` : String(idx)}
                    style={[
                      styles.itemCard,
                      {
                        backgroundColor: theme.colors.surface,
                        borderColor: theme.colors.border,
                      },
                      theme.shadows.sm as any,
                    ]}
                  >
                    {/* Item Information */}
                    <View style={styles.itemInfo}>
                      <Text
                        style={[
                          styles.itemName,
                          { color: theme.colors.textPrimary },
                        ]}
                        numberOfLines={2}
                      >
                        {item.name}
                      </Text>

                      {/* Service Tag if different from selected */}
                      {Boolean(item.serviceName && selectedService && item.serviceName !== selectedService.name) ? (
                        <Text
                          style={[
                            styles.serviceSubTag,
                            { color: theme.colors.primary },
                          ]}
                        >
                          {item.serviceName}
                        </Text>
                      ) : null}

                      {/* Price Display */}
                      <View style={styles.priceRow}>
                        <Text
                          style={[
                            styles.itemPrice,
                            { color: theme.colors.textPrimary },
                          ]}
                        >
                          {formatPrice(item.price)}
                        </Text>

                        {/* Discount strikethrough if applicable */}
                        {Boolean(item.discount && item.discount > 0 && item.basePrice > item.price) ? (
                          <Text style={styles.strikethroughPrice}>
                            {formatPrice(item.basePrice)}
                          </Text>
                        ) : null}
                      </View>
                    </View>

                    {/* Add to Cart / Quantity Stepper */}
                    <View style={styles.actionContainer}>
                      {qty > 0 ? (
                        <View
                          style={[
                            styles.stepperContainer,
                            {
                              backgroundColor: theme.colors.primary + '15',
                              borderColor: theme.colors.primary + '35',
                            },
                          ]}
                        >
                          <TouchableOpacity
                            onPress={() => handleUpdateQty(item, -1)}
                            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                            style={styles.stepperBtn}
                          >
                            <Ionicons
                              name="remove"
                              size={16}
                              color={theme.colors.primary}
                            />
                          </TouchableOpacity>

                          <Text
                            style={[
                              styles.stepperText,
                              { color: theme.colors.primary },
                            ]}
                          >
                            {qty}
                          </Text>

                          <TouchableOpacity
                            onPress={() => handleUpdateQty(item, 1)}
                            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                            style={styles.stepperBtn}
                          >
                            <Ionicons
                              name="add"
                              size={16}
                              color={theme.colors.primary}
                            />
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <TouchableOpacity
                          activeOpacity={0.8}
                          onPress={() => handleAddToCart(item)}
                          style={[
                            styles.addButton,
                            {
                              borderColor: theme.colors.primary,
                              backgroundColor: isDark
                                ? theme.colors.primary + '20'
                                : theme.colors.primaryBg,
                            },
                          ]}
                        >
                          <Ionicons
                            name="add"
                            size={14}
                            color={theme.colors.primary}
                            style={{ marginRight: 2 }}
                          />
                          <Text
                            style={[
                              styles.addButtonText,
                              { color: theme.colors.primary },
                            ]}
                          >
                            Add
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </View>
                );
              })
            )}

            {/* Bottom spacer so items aren't obscured by floating cart or bottom bar */}
            <View style={{ height: 100 }} />
          </ScrollView>
        </View>
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  searchContainer: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  splitBody: {
    flex: 1,
    flexDirection: 'row',
  },
  leftSidebar: {
    width: 98,
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  sidebarContent: {
    paddingBottom: 90,
  },
  serviceTab: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 6,
    position: 'relative',
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(0,0,0,0.04)',
  },
  serviceTabSelected: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 3,
    elevation: 2,
  },
  activeBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 3.5,
    borderTopRightRadius: 2,
    borderBottomRightRadius: 2,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  iconEmoji: {
    fontSize: 22,
  },
  serviceName: {
    fontSize: 10.5,
    textAlign: 'center',
    lineHeight: 13.5,
    paddingHorizontal: 2,
  },
  rightContent: {
    flex: 1,
  },
  itemsScrollContent: {
    paddingTop: 10,
    paddingBottom: 80,
    paddingHorizontal: 10,
  },
  itemCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 14,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 9,
  },
  itemInfo: {
    flex: 1,
    marginRight: 10,
  },
  itemName: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.1,
    marginBottom: 4,
  },
  serviceSubTag: {
    fontSize: 10.5,
    fontWeight: '600',
    marginBottom: 2,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  itemPrice: {
    fontSize: 13,
    fontWeight: '600',
  },
  strikethroughPrice: {
    fontSize: 11.5,
    color: '#94A3B8',
    textDecorationLine: 'line-through',
  },
  actionContainer: {
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1.2,
  },
  addButtonText: {
    fontSize: 12,
    fontWeight: '700',
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 4,
    paddingVertical: 2,
  },
  stepperBtn: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperText: {
    fontSize: 13,
    fontWeight: '700',
    paddingHorizontal: 6,
    minWidth: 18,
    textAlign: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 16,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 10,
  },
  emptySub: {
    fontSize: 12,
    marginTop: 4,
    textAlign: 'center',
  },
});
