import React, { useState, useMemo, useRef } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useDispatch, useSelector } from 'react-redux';
import * as Haptics from 'expo-haptics';
import ScreenWrapper from '../../components/ui/ScreenWrapper';
import Header from '../../components/ui/Header';
import Card from '../../components/ui/Card';
import { useTheme } from '../../theme/ThemeContext';
import { addToCart, updateCartQuantity, removeFromCart } from '../../store/slices/orderSlice';
import { showToast } from '../../store/slices/uiSlice';
import { formatPrice } from '../../utils/helpers';
import { SERVICE_ICONS } from '../../utils/constants';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { HomeStackParamList } from '../../navigation/CustomerTabs';
import { AppDispatch, RootState } from '../../store';

type Props = NativeStackScreenProps<HomeStackParamList, 'BranchCatalog'>;

export default function BranchCatalogScreen({ route, navigation }: Props) {
  const { theme } = useTheme();
  const dispatch = useDispatch<AppDispatch>();
  const { branch, masters } = route.params;

  const scrollRef = useRef<any>(null);
  const [selectedService, setSelectedService] = useState<any>(null);
  const [serviceDropdownOpen, setServiceDropdownOpen] = useState(false);

  // Redux Cart
  const cart = useSelector((s: RootState) => s.orders.cart);

  // Extract services and master items
  const services = useMemo(() => masters?.services || [], [masters]);
  const allMasterItems = useMemo(() => (masters?.items || []).filter((i: any) => i.isActive), [masters]);

  // Dynamically compute items available for the selected service
  const availableItems = useMemo(() => {
    if (!selectedService) return [];

    const discount = selectedService.discount || 0;

    // If service has specific items configured in its items array
    if (selectedService.items && Array.isArray(selectedService.items) && selectedService.items.length > 0) {
      return selectedService.items
        .filter((si: any) => si.isActive !== false)
        .map((si: any) => {
          const itemObj = si.item?._id
            ? si.item
            : allMasterItems.find((it: any) => it._id === (si.item?._id || si.item));
          const basePrice = si.price != null ? si.price : (itemObj?.price || 0);
          const finalPrice = discount > 0 ? Math.max(0, Math.round(basePrice * (1 - discount / 100))) : basePrice;

          return {
            _id: itemObj?._id || si.item,
            name: itemObj?.name || 'Item',
            price: finalPrice,
            basePrice,
            discount,
          };
        });
    }

    // Fallback: If service has no specific items configured, show all master items
    return allMasterItems.map((it: any) => {
      const basePrice = it.price || 0;
      const finalPrice = discount > 0 ? Math.max(0, Math.round(basePrice * (1 - discount / 100))) : basePrice;
      return {
        _id: it._id,
        name: it.name,
        price: finalPrice,
        basePrice,
        discount,
      };
    });
  }, [selectedService, allMasterItems]);

  // Check quantity of an item in the cart for the current selected service
  const getCartQuantity = (item: any) => {
    if (!selectedService) return 0;
    const match = cart.find(
      (c) =>
        (c.item === item._id || c.name === item.name) &&
        (c.service === selectedService._id || c.serviceName === selectedService.name)
    );
    return match ? match.quantity : 0;
  };

  // Add item directly to the Redux cart
  const handleAddToCart = (item: any) => {
    if (!selectedService) return;
    if (Platform.OS === 'ios') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }

    dispatch(
      addToCart({
        service: selectedService._id,
        serviceName: selectedService.name,
        item: item._id,
        itemName: item.name,
        name: item.name,
        quantity: 1,
        price: item.price,
        branchId: branch?._id,
        branchName: branch?.name,
      })
    );

    dispatch(
      showToast({
        type: 'success',
        message: `${item.name} added to cart`,
      })
    );
  };

  // Update item quantity directly in the Redux cart (+1 or -1)
  const handleUpdateQty = (item: any, delta: number) => {
    if (!selectedService) return;
    if (Platform.OS === 'ios') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }

    const index = cart.findIndex(
      (c) =>
        (c.item === item._id || c.name === item.name) &&
        (c.service === selectedService._id || c.serviceName === selectedService.name)
    );

    if (index === -1 && delta > 0) {
      handleAddToCart(item);
      return;
    }

    if (index !== -1) {
      const currentQty = cart[index].quantity;
      const newQty = currentQty + delta;
      if (newQty <= 0) {
        dispatch(removeFromCart(index));
        dispatch(
          showToast({
            type: 'info',
            message: `${item.name} removed from cart`,
          })
        );
      } else {
        dispatch(updateCartQuantity({ index, quantity: newQty }));
      }
    }
  };

  // Total cart count & price for badge / header cart button
  const totalCartCount = useMemo(() => {
    return cart.reduce((sum, c) => sum + (c.quantity || 1), 0);
  }, [cart]);

  return (
    <ScreenWrapper edges={[]}>      
      <Header
        title={branch?.name || 'Branch Catalog'}
        subtitle={`${branch?.addressLine || ''}, ${branch?.city || ''}`}
        showBack
        onBack={() => navigation.goBack()}
        rightAction={
          totalCartCount > 0 ? (
            <TouchableOpacity
              onPress={() => navigation.navigate('Cart')}
              style={styles.headerCartBtn}
              activeOpacity={0.8}
            >
              <Ionicons name="cart" size={20} color="#FFFFFF" />
              <View style={styles.headerBadge}>
                <Text style={styles.headerBadgeText}>{totalCartCount}</Text>
              </View>
            </TouchableOpacity>
          ) : undefined
        }
      />

      <ScrollView
        ref={scrollRef}
        style={{ flex: 1 }}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={true}
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled={true}
      >
        {/* Navigate to Branch Banner — scrolls with content, visible at top */}
        <TouchableOpacity
          style={[styles.navigateBanner, { backgroundColor: theme.colors.primary + '12', borderColor: theme.colors.primary + '30' }]}
          onPress={() => navigation.navigate('BranchNavigation', { branch })}
          activeOpacity={0.75}
        >
          <Ionicons name="navigate-circle" size={22} color={theme.colors.primary} />
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={[styles.navigateTitle, { color: theme.colors.primary }]}>Navigate to this branch</Text>
            <Text style={[styles.navigateSub, { color: theme.colors.textSecondary }]} numberOfLines={1}>
              {branch?.addressLine}, {branch?.city}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={theme.colors.primary} />
        </TouchableOpacity>
        
        {/* Service Section Header */}
        <View style={styles.sectionHeaderRow}>
          <Text style={[styles.sectionTitle, { color: theme.colors.textPrimary }]}>
            {selectedService ? 'Selected Service' : '1. Select Service'}
          </Text>
          {!selectedService ? (
            <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
              {services.length} services available
            </Text>
          ) : null}
        </View>

        {/* When a service is selected: Show Dropdown Selector */}
        {selectedService ? (
          <View style={{ marginBottom: 4 }}>
            <TouchableOpacity
              style={[
                styles.serviceDropdownTrigger,
                {
                  backgroundColor: theme.colors.surface,
                  borderColor: serviceDropdownOpen ? theme.colors.primary : theme.colors.border,
                },
              ]}
              onPress={() => setServiceDropdownOpen(!serviceDropdownOpen)}
              activeOpacity={0.8}
            >
              <View style={[styles.serviceEmojiCircle, { backgroundColor: theme.colors.primaryBg }]}>
                <Text style={styles.serviceEmoji}>
                  {(SERVICE_ICONS as any)[selectedService.name] || '🧺'}
                </Text>
              </View>

              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
                  Current Service
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 1 }}>
                  <Text style={[styles.selectedServiceName, { color: theme.colors.textPrimary }]}>
                    {selectedService.name}
                  </Text>
                  {Boolean(selectedService.discount && selectedService.discount > 0) ? (
                    <View style={[styles.discountTag, { backgroundColor: theme.colors.successBg }]}>
                      <Text style={[styles.discountTagText, { color: theme.colors.success }]}>
                        {selectedService.discount}% OFF
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>

              {/* Dropdown Chevron Icon */}
              <View style={[styles.dropdownIconCircle, { backgroundColor: theme.colors.primaryBg }]}>
                <Ionicons
                  name={serviceDropdownOpen ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={theme.colors.primary}
                />
              </View>
            </TouchableOpacity>

            {/* Expanded Dropdown Options to easily switch services */}
            {serviceDropdownOpen ? (
              <View
                style={[
                  styles.dropdownMenu,
                  { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                ]}
              >
                <Text style={[styles.dropdownMenuTitle, { color: theme.colors.textSecondary }]}>
                  Select another service:
                </Text>
                {services.map((s: any) => {
                  const isCurrent = selectedService?._id === s._id;
                  const emoji = (SERVICE_ICONS as any)[s.name] || (SERVICE_ICONS as any).default || '🧺';
                  const hasDiscount = s.discount && s.discount > 0;

                  return (
                    <TouchableOpacity
                      key={s._id}
                      style={[
                        styles.dropdownOptionRow,
                        isCurrent && { backgroundColor: theme.colors.primaryBg },
                      ]}
                      onPress={() => {
                        setSelectedService(s);
                        setServiceDropdownOpen(false);
                        setTimeout(() => {
                          scrollRef.current?.scrollTo({ y: 0, animated: true });
                        }, 50);
                      }}
                      activeOpacity={0.7}
                    >
                      <View style={[styles.optionEmojiCircle, { backgroundColor: theme.colors.surfaceVariant }]}>
                        <Text style={{ fontSize: 18 }}>{emoji}</Text>
                      </View>
                      <View style={{ flex: 1, marginLeft: 10 }}>
                        <Text
                          style={[
                            styles.dropdownOptionName,
                            {
                              color: isCurrent ? theme.colors.primary : theme.colors.textPrimary,
                              fontWeight: isCurrent ? '700' : '600',
                            },
                          ]}
                        >
                          {s.name}
                        </Text>
                        {Boolean(hasDiscount) ? (
                          <Text style={{ fontSize: 11, color: theme.colors.success, fontWeight: '700' }}>
                            {s.discount}% discount applied
                          </Text>
                        ) : null}
                      </View>
                      {isCurrent ? (
                        <Ionicons name="checkmark-circle" size={20} color={theme.colors.primary} />
                      ) : (
                        <Ionicons name="chevron-forward" size={16} color={theme.colors.textMuted} />
                      )}
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : null}
          </View>
        ) : (
          /* When NO service is selected: Keep the current Select Service grid */
          <View style={styles.serviceGrid}>
            {services.map((s: any) => {
              const emoji = (SERVICE_ICONS as any)[s.name] || (SERVICE_ICONS as any).default || '🧺';
              const hasDiscount = Boolean(s.discount && s.discount > 0);
              return (
                <TouchableOpacity
                  key={s._id}
                  style={[
                    styles.serviceCard,
                    { backgroundColor: theme.colors.surface, borderColor: theme.colors.border },
                  ]}
                  onPress={() => {
                    setSelectedService(s);
                    setServiceDropdownOpen(false);
                    setTimeout(() => {
                      scrollRef.current?.scrollTo({ y: 0, animated: true });
                    }, 50);
                  }}
                  activeOpacity={0.75}
                >
                  <View style={[styles.serviceEmojiCircle, { backgroundColor: theme.colors.primaryBg }]}>
                    <Text style={styles.serviceEmoji}>{emoji}</Text>
                  </View>
                  <Text style={[styles.serviceCardTitle, { color: theme.colors.textPrimary }]} numberOfLines={1}>
                    {s.name}
                  </Text>
                  {hasDiscount ? (
                    <View style={[styles.discountTag, { backgroundColor: theme.colors.successBg, marginTop: 4 }]}>
                      <Text style={[styles.discountTagText, { color: theme.colors.success }]}>
                        {s.discount}% OFF
                      </Text>
                    </View>
                  ) : (
                    <Text style={[styles.serviceCardHint, { color: theme.colors.textMuted }]}>
                      Tap to select
                    </Text>
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        {/* 2. Select Items — ONLY SHOWN WHEN A SERVICE IS SELECTED */}
        {selectedService ? (
          <View style={{ marginTop: 24 }}>
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.sectionTitle, { color: theme.colors.textPrimary }]}>
                2. Select Items
              </Text>
              <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
                {availableItems.length} items for {selectedService.name}
              </Text>
            </View>

            {availableItems.length === 0 ? (
              <Card style={{ marginTop: 8 }} padding="medium">
                <Text style={[theme.typography.bodySmall, { color: theme.colors.textMuted, textAlign: 'center' }]}>
                  No items configured for {selectedService.name}.
                </Text>
              </Card>
            ) : (
              <View style={styles.clothGrid}>
                {availableItems.map((item: any) => {
                  const qty = getCartQuantity(item);
                  const isInCart = qty > 0;

                  return (
                    <TouchableOpacity
                      key={item._id}
                      style={[
                        styles.clothCard,
                        {
                          backgroundColor: isInCart ? theme.colors.primaryBg : theme.colors.surface,
                          borderColor: isInCart ? theme.colors.primary : theme.colors.border,
                          borderWidth: isInCart ? 1.5 : 1,
                        },
                      ]}
                      onPress={() => {
                        if (!isInCart) {
                          handleAddToCart(item);
                        }
                      }}
                      activeOpacity={isInCart ? 1 : 0.75}
                    >
                      <View style={styles.clothHeader}>
                        <Text
                          style={[
                            styles.clothName,
                            {
                              color: isInCart ? theme.colors.primary : theme.colors.textPrimary,
                              fontWeight: isInCart ? '700' : '600',
                            },
                          ]}
                          numberOfLines={2}
                        >
                          {item.name}
                        </Text>
                      </View>

                      <View style={styles.clothActionRow}>
                        <View style={styles.clothPriceCol}>
                          <Text style={[styles.clothPrice, { color: theme.colors.primary }]}>
                            {formatPrice(item.price)}
                          </Text>
                          {Boolean(item.discount && item.discount > 0 && item.basePrice !== item.price) ? (
                            <Text style={styles.clothStrikePrice}>
                              ₹{item.basePrice}
                            </Text>
                          ) : null}
                        </View>

                        {/* In place of check mark: Quantity Stepper if in cart, or '+ Add' button */}
                        {isInCart ? (
                          <View
                            style={[
                              styles.inCardStepper,
                              {
                                backgroundColor: theme.colors.surface,
                                borderColor: theme.colors.primary,
                              },
                            ]}
                          >
                            <TouchableOpacity
                              onPress={() => handleUpdateQty(item, -1)}
                              style={styles.inCardStepBtn}
                              activeOpacity={0.7}
                              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                            >
                              <Ionicons
                                name={qty === 1 ? 'trash-outline' : 'remove'}
                                size={13}
                                color={qty === 1 ? theme.colors.error : theme.colors.textPrimary}
                              />
                            </TouchableOpacity>

                            <Text style={[styles.inCardStepQty, { color: theme.colors.primary }]}>
                              {qty}
                            </Text>

                            <TouchableOpacity
                              onPress={() => handleUpdateQty(item, 1)}
                              style={[styles.inCardStepBtn, { backgroundColor: theme.colors.primary }]}
                              activeOpacity={0.7}
                              hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                            >
                              <Ionicons name="add" size={13} color="#FFF" />
                            </TouchableOpacity>
                          </View>
                        ) : (
                          <TouchableOpacity
                            onPress={() => handleAddToCart(item)}
                            style={[
                              styles.inCardAddBtn,
                              {
                                backgroundColor: theme.colors.primaryBg,
                                borderColor: theme.colors.primary,
                              },
                            ]}
                            activeOpacity={0.75}
                          >
                            <Ionicons name="add" size={14} color={theme.colors.primary} />
                            <Text style={[styles.inCardAddText, { color: theme.colors.primary }]}>
                              Add
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>
        ) : null}
      </ScrollView>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 150 },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  navigateBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  navigateTitle: { fontSize: 13, fontWeight: '700' },
  navigateSub: { fontSize: 11, marginTop: 1 },

  // Service grid when choosing initially
  serviceGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  serviceCard: {
    width: '48%',
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    alignItems: 'center',
    marginBottom: 12,
  },
  serviceEmojiCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  serviceEmoji: {
    fontSize: 24,
  },
  serviceCardTitle: {
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  serviceCardHint: {
    fontSize: 11,
    marginTop: 4,
  },

  // Service Dropdown trigger card (replaces Deselect button)
  serviceDropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 12,
  },
  selectedServiceName: {
    fontSize: 16,
    fontWeight: '700',
  },
  dropdownIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
  },

  // Expanded Dropdown Menu
  dropdownMenu: {
    marginTop: 8,
    borderRadius: 16,
    borderWidth: 1,
    padding: 10,
    elevation: 3,
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
  },
  dropdownMenuTitle: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
    marginLeft: 4,
  },
  dropdownOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 12,
    marginVertical: 2,
  },
  optionEmojiCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdownOptionName: {
    fontSize: 14,
  },

  // Header Cart Button
  headerCartBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  headerBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#EF4444',
    borderRadius: 10,
    minWidth: 18,
    height: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  headerBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '800',
  },

  // Cloth / Item selection grid
  clothGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  clothCard: {
    width: '48%',
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
    justifyContent: 'space-between',
    minHeight: 96,
  },
  clothHeader: {
    marginBottom: 8,
  },
  clothName: {
    fontSize: 14,
    lineHeight: 18,
  },
  clothActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  clothPriceCol: {
    flex: 1,
    justifyContent: 'center',
    marginRight: 6,
  },
  clothPrice: {
    fontSize: 14,
    fontWeight: '800',
  },
  clothStrikePrice: {
    fontSize: 10,
    color: '#94A3B8',
    textDecorationLine: 'line-through',
    marginTop: 1,
  },
  inCardAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: 1,
    height: 28,
  },
  inCardAddText: {
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 3,
  },
  inCardStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 8,
    borderWidth: 1,
    overflow: 'hidden',
    height: 28,
  },
  inCardStepBtn: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inCardStepQty: {
    fontSize: 13,
    fontWeight: '700',
    minWidth: 20,
    textAlign: 'center',
  },

  // Common tags
  discountTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  discountTagText: {
    fontSize: 10,
    fontWeight: '700',
  },
});
