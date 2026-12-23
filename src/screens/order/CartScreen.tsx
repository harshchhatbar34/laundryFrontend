import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  Switch,
  Modal,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import * as Location from 'expo-location';
import { showToast } from '../../store/slices/uiSlice';
import ScreenWrapper from '../../components/ui/ScreenWrapper';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Chip from '../../components/ui/Chip';
import Divider from '../../components/ui/Divider';
import CenteredLoader from '../../components/ui/CenteredLoader';
import { useTheme } from '../../theme/ThemeContext';
import { removeFromCart, updateCartQuantity, clearCart } from '../../store/slices/orderSlice';
import { createOrder } from '../../api/orders';
import { getNearestBranch } from '../../api/branches';
import { getAddresses, getWallet } from '../../api/user';
import { getCustomerOffers, validateOffer } from '../../api/offers';
import { formatPrice, calculateCartTotal } from '../../utils/helpers';
import { evaluateDeliveryCharge } from '../../utils/delivery';
import { DEFAULT_COORDS } from '../../services/locationSearch';
import { PICKUP_SLOTS } from '../../utils/constants';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { HomeStackParamList } from '../../navigation/CustomerTabs';
import { AppDispatch, RootState } from '../../store';

type Props = NativeStackScreenProps<HomeStackParamList, 'Cart'>;

export default function CartScreen({ route, navigation }: Props) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch<AppDispatch>();
  const cart = useSelector((s: RootState) => s.orders.cart);
  const reduxSelectedBranch = useSelector((s: RootState) => s.orders.selectedBranch);
  
  const currentHour = new Date().getHours();
  const hasTodaySlots = PICKUP_SLOTS.some((s) => s.startHour > currentHour);
  const [pickupDay, setPickupDay] = useState<'today' | 'tomorrow'>(hasTodaySlots ? 'today' : 'tomorrow');
  const availableSlots = useMemo(
    () => (pickupDay === 'today' ? PICKUP_SLOTS.filter((s) => s.startHour > currentHour) : PICKUP_SLOTS),
    [pickupDay, currentHour]
  );
  const [selectedSlot, setSelectedSlot] = useState<string>(availableSlots[0]?.value || PICKUP_SLOTS[0].value);

  useEffect(() => {
    if (!availableSlots.some((s) => s.value === selectedSlot)) {
      setSelectedSlot(availableSlots[0]?.value || '');
    }
  }, [availableSlots, selectedSlot]);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<any>(null);
  const [appliedDiscount, setAppliedDiscount] = useState<number>(0);
  const [offersDrawerVisible, setOffersDrawerVisible] = useState(false);
  const [availableOffers, setAvailableOffers] = useState<any[]>([]);
  const [loadingOffers, setLoadingOffers] = useState(false);
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [expandedOfferId, setExpandedOfferId] = useState<string | null>(null);
  const [addressId, setAddressId] = useState<string | null>(null);
  const [selectedAddress, setSelectedAddress] = useState<any>(null);
  const [resolvedBranch, setResolvedBranch] = useState<any>(null);
  const activeBranch = reduxSelectedBranch || resolvedBranch;
  const [tenantInfo, setTenantInfo] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(cart.length > 0);
  const [walletBalance, setWalletBalance] = useState<number>(0);
  const [useWallet, setUseWallet] = useState<boolean>(false);
  const [orderNote, setOrderNote] = useState<string>('');
  const [noteVisible, setNoteVisible] = useState<boolean>(false);

  const subtotal = calculateCartTotal(cart);
  const deliveryEval = useMemo(
    () => evaluateDeliveryCharge(activeBranch, selectedAddress, subtotal, tenantInfo),
    [activeBranch, selectedAddress, subtotal, tenantInfo]
  );
  const deliveryFee = deliveryEval.deliveryFee;
  const afterCouponSubtotal = Math.max(0, subtotal - appliedDiscount + deliveryFee);
  const appliedWalletDiscount = useWallet ? Math.min(walletBalance, afterCouponSubtotal) : 0;
  const total = Math.max(0, afterCouponSubtotal - appliedWalletDiscount);

  // Resolve nearest branch, addresses & wallet on mount
  useEffect(() => {
    let active = true;
    const resolveNearestBranch = async () => {
      try {
        let lat = DEFAULT_COORDS.latitude;
        let lng = DEFAULT_COORDS.longitude;
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          const posPromise = Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000));
          let loc = await Location.getLastKnownPositionAsync({}).catch(() => null);
          if (!loc) {
            loc = await Promise.race([posPromise, timeoutPromise]).catch(() => null);
          }
          if (loc) {
            lat = loc.coords.latitude;
            lng = loc.coords.longitude;
          }
        }
        const res = await getNearestBranch(lat, lng, undefined, { hideLoader: true }).catch(() => null);
        if (active && res?.data?.branch) setResolvedBranch(res.data.branch);
        if (active && res?.data?.tenant) setTenantInfo(res.data.tenant);
      } catch (err) {
        console.log('Error resolving branch:', err);
      }
    };

    const loadAddresses = async () => {
      try {
        const res = await getAddresses({ hideLoader: true });
        const list = Array.isArray(res.data) ? res.data : res.data?.addresses || [];
        if (active && list.length > 0) {
          const def = list.find((a: any) => a.isDefault) || list[0];
          setSelectedAddress(def);
          setAddressId(def._id);
        }
      } catch (err) {
        console.log('Error loading addresses in cart:', err);
      }
    };

    const loadWallet = () =>
      getWallet()
        .then((res) => {
          if (active && res?.data?.walletBalance) setWalletBalance(res.data.walletBalance);
        })
        .catch(() => {});

    Promise.all([resolveNearestBranch(), loadAddresses(), loadWallet()]).finally(() => {
      if (active) setInitialLoading(false);
    });
    return () => { active = false; };
  }, []);

  // Update selected address when passed back from AddressListScreen
  useEffect(() => {
    const params = route.params as any;
    if (params?.selectedAddress) {
      setSelectedAddress(params.selectedAddress);
      setAddressId(params.selectedAddress._id);
    }
  }, [route.params]);

  const handleApplyCoupon = async (codeToApply?: string) => {
    const code = (codeToApply || couponInput).trim().toUpperCase();
    if (!code) {
      dispatch(showToast({ type: 'warning', message: 'Enter a coupon code' }));
      return;
    }
    setValidatingCoupon(true);
    try {
      const res = await validateOffer(code, subtotal);
      if (res?.data?.valid) {
        setAppliedCoupon(res.data.offer);
        setAppliedDiscount(res.data.discount || 0);
        setCouponInput(code);
        setOffersDrawerVisible(false);
        dispatch(showToast({ type: 'success', message: `🎉 Coupon ${code} applied! Saved ₹${res.data.discount}` }));
      } else {
        dispatch(showToast({ type: 'error', message: res?.data?.message || 'Invalid coupon' }));
      }
    } catch (e: any) {
      dispatch(showToast({ type: 'error', message: e?.response?.data?.message || 'Invalid or ineligible coupon' }));
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setAppliedDiscount(0);
    setCouponInput('');
    dispatch(showToast({ type: 'info', message: 'Coupon removed' }));
  };

  const openOffersDrawer = async () => {
    setOffersDrawerVisible(true);
    setLoadingOffers(true);
    try {
      const res = await getCustomerOffers({ subtotal });
      if (res?.data?.offers) {
        setAvailableOffers(res.data.offers);
      }
    } catch (err) {
      console.log('Error fetching customer offers:', err);
    } finally {
      setLoadingOffers(false);
    }
  };

  useEffect(() => {
    if (subtotal <= 0) return;
    let active = true;
    getCustomerOffers({ subtotal })
      .then((res) => {
        if (active && res?.data?.offers) {
          setAvailableOffers(res.data.offers);
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [subtotal]);

  const handleAddItemsNav = () => {
    setOffersDrawerVisible(false);
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      (navigation as any).navigate('Home');
    }
  };

  const getOfferSaveLabel = (offer: any) => {
    if (offer.type === 'percentage') {
      return offer.maxDiscount ? `up to ₹${offer.maxDiscount}` : `${offer.value}% OFF`;
    }
    return `up to ₹${offer.value}`;
  };

  const getOfferNeedAmount = (offer: any) => {
    if (offer.amountNeeded > 0) return offer.amountNeeded;
    if (offer.minOrderAmount > subtotal) return offer.minOrderAmount - subtotal;
    return 0;
  };

  const unlockedCount = availableOffers.filter((o) => o.isEligible).length;
  const topOffers = availableOffers.slice(0, 2);

  const handlePlaceOrder = async () => {
    if (cart.length === 0) {
      dispatch(showToast({ type: 'warning', message: 'Add items before placing order' }));
      return;
    }
    if (!activeBranch) {
      dispatch(showToast({ type: 'error', message: 'No laundry branch found near your location. Cannot place order.' }));
      return;
    }
    if (!addressId) {
      dispatch(showToast({ type: 'warning', message: 'Please select a delivery address' }));
      return;
    }
    if (!deliveryEval.deliverable) {
      dispatch(showToast({ type: 'error', message: deliveryEval.reason || 'Address is outside delivery range' }));
      return;
    }
    if (!selectedSlot) {
      dispatch(showToast({ type: 'warning', message: 'Please select a pickup slot' }));
      return;
    }
    setLoading(true);
    try {
      const items = cart.map((c) => ({
        ...(c.material ? { material: c.material } : {}),
        item: c.item,
        service: c.service,
        quantity: c.quantity,
      }));
      const pickupDateObj = new Date();
      if (pickupDay === 'tomorrow') pickupDateObj.setDate(pickupDateObj.getDate() + 1);
      const pickupDate = `${pickupDateObj.getFullYear()}-${String(pickupDateObj.getMonth() + 1).padStart(2, '0')}-${String(pickupDateObj.getDate()).padStart(2, '0')}`;
      const data = {
        branchId: activeBranch._id,
        addressId: addressId,
        scheduledPickup: { date: pickupDate, slot: selectedSlot },
        items,
        paymentMethod: 'cash', // Default to cash, payment will be handled at the time of delivery
        useWallet: useWallet && appliedWalletDiscount > 0,
        ...(orderNote.trim() ? { notes: orderNote.trim() } : {}),
        ...(appliedCoupon?.code ? { couponCode: appliedCoupon.code } : {}),
      };
      await createOrder(data);
      dispatch(clearCart());
      (navigation as any).navigate('Orders', { screen: 'OrderList' });
    } catch (e) {
      console.log(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenWrapper edges={['top']}>
      {/* Compact Zomato-style top bar */}
      <View style={[styles.zHeader, { backgroundColor: theme.colors.background, borderBottomColor: theme.colors.divider }]}>
        <TouchableOpacity
          onPress={() => (navigation.canGoBack() ? navigation.goBack() : (navigation as any).navigate('Home'))}
          style={[styles.zBackBtn, { backgroundColor: theme.colors.surfaceVariant }]}
          hitSlop={theme.hitSlop}
        >
          <Ionicons name="arrow-back" size={20} color={theme.colors.textPrimary} />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={[theme.typography.label, { color: theme.colors.textPrimary, fontSize: 15 }]} numberOfLines={1}>
            {activeBranch?.name || 'Your Laundry Cart'}
          </Text>
          <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginTop: 1 }]} numberOfLines={1}>
            {selectedAddress ? `Pickup & Delivery to ${selectedAddress.label} · ${selectedAddress.city}` : `${cart.length} items in cart`}
          </Text>
        </View>
      </View>

      {appliedDiscount + appliedWalletDiscount > 0 ? (
        <View style={[styles.savingsBanner, { backgroundColor: theme.colors.primaryBg }]}>
          <Text style={[styles.savingsText, { color: theme.colors.tabBarActive }]}>
            🥳 You saved {formatPrice(appliedDiscount + appliedWalletDiscount)} on this order
          </Text>
        </View>
      ) : null}

      {cart.length === 0 ? (
        <View style={styles.empty}>
          <Text style={{ fontSize: 64 }}>🧺</Text>
          <Text style={[theme.typography.h3, { color: theme.colors.textPrimary, marginTop: 16 }]}>Cart is empty</Text>
          <Text style={[theme.typography.body, { color: theme.colors.textSecondary, marginTop: 8 }]}>Browse services to add items</Text>
        </View>
      ) : initialLoading ? (
        <CenteredLoader message="Loading cart..." />
      ) : (
        <ScrollView
          contentContainerStyle={{ padding: 16, paddingBottom: 110 + insets.bottom }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
         keyboardDismissMode="on-drag">
          {/* 1. ONE Grouped Cart Items Card (+ Add more items | Add a note) */}
          <Card padding="medium" style={{ marginBottom: 16, borderRadius: 20 }}>
            {cart.map((item: any, index: number) => (
              <View
                key={`${item.item}-${item.service}-${index}`}
                style={[
                  styles.groupedItemRow,
                  index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.colors.divider, paddingTop: 12, marginTop: 12 },
                ]}
              >
                <View style={{ flex: 1, marginRight: 10 }}>
                  <Text style={[theme.typography.label, { color: theme.colors.textPrimary }]} numberOfLines={2}>
                    {item.itemName || 'Item'}
                  </Text>
                  <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginTop: 2 }]}>
                    {item.materialName ? `${item.materialName} · ` : ''}{item.serviceName}
                  </Text>
                </View>

                <View style={{ alignItems: 'flex-end' }}>
                  <View
                    style={[
                      styles.zStepper,
                      {
                        backgroundColor: theme.colors.primaryBg,
                        borderColor: theme.colors.primary,
                      },
                    ]}
                  >
                    <TouchableOpacity
                      onPress={() => item.quantity <= 1 ? dispatch(removeFromCart(index)) : dispatch(updateCartQuantity({ index, quantity: item.quantity - 1 }))}
                      hitSlop={{ top: 6, bottom: 6, left: 6, right: 2 }}
                      style={styles.zStepHit}
                    >
                      <Ionicons name="remove" size={13} color={theme.colors.primary} />
                    </TouchableOpacity>
                    <Text style={[styles.zQtyText, { color: theme.colors.primary }]}>{item.quantity}</Text>
                    <TouchableOpacity
                      onPress={() => dispatch(updateCartQuantity({ index, quantity: item.quantity + 1 }))}
                      hitSlop={{ top: 6, bottom: 6, left: 2, right: 6 }}
                      style={styles.zStepHit}
                    >
                      <Ionicons name="add" size={13} color={theme.colors.primary} />
                    </TouchableOpacity>
                  </View>
                  <Text style={[theme.typography.labelSmall, { color: theme.colors.textPrimary, marginTop: 4, fontWeight: '700' }]}>
                    {formatPrice(item.price * item.quantity)}
                  </Text>
                </View>
              </View>
            ))}

            {/* Bottom action row inside items card: + Add more items | Add a note */}
            <View style={[styles.cardActionsRow, { borderTopColor: theme.colors.divider }]}>
              <TouchableOpacity
                onPress={() => (navigation.canGoBack() ? navigation.goBack() : (navigation as any).navigate('Home'))}
                activeOpacity={0.75}
                style={[styles.cardActionPill, { backgroundColor: theme.colors.surfaceVariant, borderColor: theme.colors.border }]}
              >
                <Ionicons name="add" size={16} color={theme.colors.primary} />
                <Text style={[styles.cardActionText, { color: theme.colors.primary }]}>Add more items</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setNoteVisible((v) => !v)}
                activeOpacity={0.75}
                style={[styles.cardActionPill, { backgroundColor: theme.colors.surfaceVariant, borderColor: theme.colors.border }]}
              >
                <Ionicons name="document-text-outline" size={15} color={theme.colors.textSecondary} />
                <Text style={[styles.cardActionText, { color: theme.colors.textSecondary }]}>
                  {orderNote ? 'Edit note' : 'Add a note'}
                </Text>
              </TouchableOpacity>
            </View>

            {noteVisible ? (
              <TextInput
                style={[styles.noteInput, { backgroundColor: theme.colors.inputBg, borderColor: theme.colors.border, color: theme.colors.textPrimary }]}
                placeholder="Add instructions (e.g., gentle wash, ring bell)..."
                placeholderTextColor={theme.colors.textMuted}
                value={orderNote}
                onChangeText={setOrderNote}
                multiline
              />
            ) : null}
          </Card>

          {/* 3. Pickup Slot */}
          <View style={styles.pickupHeaderRow}>
            <Text style={[theme.typography.h4, { color: theme.colors.textPrimary }]}>Pickup Slot</Text>
            <View style={[styles.daySegmented, { backgroundColor: theme.colors.surfaceVariant, borderColor: theme.colors.border }]}>
              {(['today', 'tomorrow'] as const).map((day) => {
                const active = pickupDay === day;
                return (
                  <TouchableOpacity
                    key={day}
                    onPress={() => setPickupDay(day)}
                    activeOpacity={0.8}
                    style={[
                      styles.daySegmentBtn,
                      active && { backgroundColor: theme.colors.surface, borderColor: theme.colors.primary, borderWidth: 1 },
                    ]}
                  >
                    <Text
                      style={[
                        styles.daySegmentText,
                        { color: active ? theme.colors.primary : theme.colors.textSecondary },
                      ]}
                    >
                      {day === 'today' ? 'Today' : 'Tomorrow'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
          {availableSlots.length > 0 ? (
            <View style={[styles.chipWrap, { marginBottom: 8 }]}>
              {availableSlots.map((s) => (
                <Chip
                  key={s.value}
                  label={s.label}
                  selected={selectedSlot === s.value}
                  onPress={() => setSelectedSlot(s.value)}
                  style={[styles.slotChip, { justifyContent: 'center' }]}
                />
              ))}
            </View>
          ) : (
            <Text style={[theme.typography.bodySmall, { color: theme.colors.textSecondary, marginBottom: 12 }]}>
              No pickup slots left for today. Please select Tomorrow.
            </Text>
          )}

          {/* 4. Delivery Address */}
          <Text style={[theme.typography.h4, { color: theme.colors.textPrimary, marginTop: 8, marginBottom: 8 }]}>Delivery Address</Text>
          {selectedAddress ? (
            <Card padding="medium" style={{ marginBottom: 16, borderRadius: 18 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="location" size={22} color={theme.colors.primary} />
                <View style={{ marginLeft: 10, flex: 1 }}>
                  <Text style={[theme.typography.label, { color: theme.colors.textPrimary }]}>
                    {selectedAddress.label}
                  </Text>
                  <Text style={[theme.typography.bodySmall, { color: theme.colors.textSecondary, marginTop: 2 }]}>
                    {selectedAddress.addressLine1}{selectedAddress.addressLine2 ? `, ${selectedAddress.addressLine2}` : ''}
                    {`\n`}{selectedAddress.city}, {selectedAddress.state} - {selectedAddress.pincode}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => (navigation as any).navigate('Profile', { screen: 'AddressList', params: { isSelecting: true } })}
                  style={[styles.changeBtn, { backgroundColor: theme.colors.surfaceVariant }]}
                >
                  <Text style={[theme.typography.labelSmall, { color: theme.colors.primary }]}>Change</Text>
                </TouchableOpacity>
              </View>
            </Card>
          ) : (
            <TouchableOpacity
              onPress={() => (navigation as any).navigate('Profile', { screen: 'AddressList', params: { isSelecting: true } })}
              style={[styles.addressBtn, { borderColor: theme.colors.border, marginBottom: 16 }]}
            >
              <Ionicons name="location-outline" size={20} color={theme.colors.primary} />
              <Text style={[theme.typography.body, { color: theme.colors.primary, marginLeft: 8 }]}>Select Delivery Address</Text>
              <Ionicons name="chevron-forward" size={18} color={theme.colors.textMuted} style={{ marginLeft: 'auto' }} />
            </TouchableOpacity>
          )}

          {/* 4. Savings & Rewards / Best Offer Card */}
          <View style={styles.savingsSectionHeader}>
            <View style={[styles.sectionHairline, { backgroundColor: theme.colors.border }]} />
            <Text style={[styles.savingsSectionTitle, { color: theme.colors.textSecondary }]}>Savings & Rewards</Text>
            <View style={[styles.sectionHairline, { backgroundColor: theme.colors.border }]} />
          </View>

          <Card padding="medium" style={{ marginBottom: 16, borderRadius: 18 }}>
            {appliedCoupon ? (
              <View style={[styles.appliedBannerBox, { backgroundColor: theme.colors.successBg, borderColor: theme.colors.success + '50' }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
                  <Ionicons name="checkmark-circle" size={20} color={theme.colors.success} />
                  <View style={{ marginLeft: 8, flex: 1 }}>
                    <Text style={[theme.typography.label, { color: theme.colors.textPrimary, fontWeight: '700' }]}>
                      {appliedCoupon.code} Applied
                    </Text>
                    <Text style={[theme.typography.caption, { color: theme.colors.success }]}>
                      You saved {formatPrice(appliedDiscount)} with this offer
                    </Text>
                  </View>
                </View>
                <TouchableOpacity onPress={handleRemoveCoupon} style={styles.removeCouponBtn}>
                  <Text style={[theme.typography.labelSmall, { color: theme.colors.error, fontWeight: '700' }]}>REMOVE</Text>
                </TouchableOpacity>
              </View>
            ) : null}

            <View style={styles.bestOfferHeader}>
              <Text style={[theme.typography.label, { color: theme.colors.textPrimary, fontWeight: '700' }]}>
                Best Offer
              </Text>
              {availableOffers.length > 0 ? (
                <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, fontWeight: '600' }]}>
                  {unlockedCount}/{availableOffers.length} Unlocked
                </Text>
              ) : null}
            </View>

            {topOffers.length === 0 ? (
              <TouchableOpacity onPress={openOffersDrawer} style={styles.emptyOfferInline}>
                <Ionicons name="pricetag-outline" size={16} color={theme.colors.primary} />
                <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginLeft: 8, flex: 1 }]}>
                  Have a coupon code? Tap to apply
                </Text>
                <Ionicons name="chevron-forward" size={16} color={theme.colors.primary} />
              </TouchableOpacity>
            ) : (
              topOffers.map((offer) => {
                const need = getOfferNeedAmount(offer);
                const isCurrent = appliedCoupon?.code === offer.code;
                const progress = offer.minOrderAmount > 0 ? Math.min(1, subtotal / offer.minOrderAmount) : 1;
                return (
                  <View
                    key={offer._id || offer.code}
                    style={[
                      styles.miniTicket,
                      { borderColor: isCurrent ? theme.colors.success : theme.colors.border, backgroundColor: theme.colors.surface },
                    ]}
                  >
                    {/* Ticket Side Notches */}
                    <View style={[styles.ticketNotchLeft, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]} />
                    <View style={[styles.ticketNotchRight, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]} />

                    <View style={styles.miniTicketTop}>
                      <View style={styles.miniTicketCodeGroup}>
                        <View style={styles.offTagBadge}>
                          <Ionicons name="pricetag" size={12} color="#1D4ED8" />
                        </View>
                        <View style={[styles.dashedCodeBox, { borderColor: theme.colors.border }]}>
                          <Text style={[styles.dashedCodeText, { color: theme.colors.textPrimary }]}>{offer.code}</Text>
                        </View>
                      </View>
                      <Text style={[styles.miniTicketSave, { color: theme.colors.textPrimary }]}>
                        Save {getOfferSaveLabel(offer)}
                      </Text>
                    </View>

                    <View style={styles.miniTicketBottom}>
                      <View style={styles.miniTicketStatusRow}>
                        <Ionicons
                          name={offer.isEligible ? 'lock-open-outline' : 'lock-closed-outline'}
                          size={14}
                          color={offer.isEligible ? theme.colors.success : theme.colors.textMuted}
                        />
                        <Text
                          numberOfLines={1}
                          style={[
                            theme.typography.caption,
                            {
                              color: offer.isEligible ? theme.colors.success : theme.colors.textSecondary,
                              marginLeft: 6,
                              flex: 1,
                            },
                          ]}
                        >
                          {offer.isEligible
                            ? (offer.message || 'Unlocked! Ready to apply')
                            : need > 0
                            ? `Add Items worth ₹${need.toFixed(0)} to unlock`
                            : (offer.message || 'Not eligible')}
                        </Text>
                      </View>

                      {isCurrent ? (
                        <TouchableOpacity onPress={handleRemoveCoupon} style={[styles.miniActionBtn, { borderColor: theme.colors.success }]}>
                          <Text style={[styles.miniActionText, { color: theme.colors.success }]}>Applied</Text>
                        </TouchableOpacity>
                      ) : offer.isEligible ? (
                        <TouchableOpacity
                          onPress={() => handleApplyCoupon(offer.code)}
                          disabled={validatingCoupon}
                          style={[styles.miniActionBtn, { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary }]}
                        >
                          <Text style={[styles.miniActionText, { color: '#FFF' }]}>Apply</Text>
                        </TouchableOpacity>
                      ) : (
                        <TouchableOpacity
                          onPress={handleAddItemsNav}
                          style={[styles.miniActionBtn, { borderColor: theme.colors.error }]}
                        >
                          <Text style={[styles.miniActionText, { color: theme.colors.error }]}>Add Items</Text>
                        </TouchableOpacity>
                      )}
                    </View>

                    {!offer.isEligible && offer.minOrderAmount > 0 ? (
                      <View style={[styles.unlockProgressTrack, { backgroundColor: theme.colors.borderLight }]}>
                        <View style={[styles.unlockProgressFill, { width: `${Math.round(progress * 100)}%`, backgroundColor: theme.colors.textSecondary }]} />
                      </View>
                    ) : null}
                  </View>
                );
              })
            )}

            {availableOffers.length > 0 ? (
              <TouchableOpacity onPress={openOffersDrawer} style={styles.viewAllOffersBtn} activeOpacity={0.7}>
                <Text style={[theme.typography.labelSmall, { color: theme.colors.textPrimary, fontWeight: '700' }]}>
                  View all {availableOffers.length} offers
                </Text>
                <Ionicons name="chevron-forward" size={15} color={theme.colors.textPrimary} style={{ marginLeft: 3 }} />
              </TouchableOpacity>
            ) : null}
          </Card>

          {/* 5. Unified Bill Summary & Checkout Card */}
          <Card padding="medium" style={{ borderRadius: 18 }}>
            <Text style={[theme.typography.label, { color: theme.colors.textPrimary, marginBottom: 12 }]}>Bill Summary</Text>
            <View style={styles.priceRow}>
              <Text style={[theme.typography.body, { color: theme.colors.textSecondary }]}>Subtotal</Text>
              <Text style={[theme.typography.body, { color: theme.colors.textPrimary }]}>{formatPrice(subtotal)}</Text>
            </View>
            {deliveryEval.enabled ? (
              <View style={styles.priceRow}>
                <Text style={[theme.typography.body, { color: theme.colors.textSecondary }]}>
                  Delivery Fee{deliveryEval.distanceKm != null ? ` (${deliveryEval.distanceKm.toFixed(1)} km)` : ''}
                </Text>
                <Text style={[theme.typography.body, { color: deliveryFee === 0 ? theme.colors.success : theme.colors.textPrimary, fontWeight: deliveryFee === 0 ? '700' : '400' }]}>
                  {!deliveryEval.deliverable ? 'Unavailable' : deliveryFee === 0 ? 'FREE' : formatPrice(deliveryFee)}
                </Text>
              </View>
            ) : null}
            {appliedDiscount > 0 ? (
              <View style={styles.priceRow}>
                <Text style={[theme.typography.body, { color: theme.colors.success }]}>Coupon ({appliedCoupon?.code})</Text>
                <Text style={[theme.typography.body, { color: theme.colors.success }]}>-{formatPrice(appliedDiscount)}</Text>
              </View>
            ) : null}
            {appliedWalletDiscount > 0 ? (
              <View style={styles.priceRow}>
                <Text style={[theme.typography.body, { color: theme.colors.primary }]}>Wallet Credit</Text>
                <Text style={[theme.typography.body, { color: theme.colors.primary }]}>-{formatPrice(appliedWalletDiscount)}</Text>
              </View>
            ) : null}
            {!deliveryEval.deliverable && deliveryEval.reason ? (
              <View style={{ backgroundColor: theme.colors.errorBg, borderColor: theme.colors.error, borderWidth: 1, borderRadius: 10, padding: 10, marginTop: 6 }}>
                <Text style={[theme.typography.caption, { color: theme.colors.error }]}>{deliveryEval.reason}</Text>
              </View>
            ) : null}

            {walletBalance > 0 ? (
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => setUseWallet(!useWallet)}
                style={[styles.walletStrip, { borderBottomColor: theme.colors.divider, borderTopColor: theme.colors.divider, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 10, marginTop: 4 }]}
              >
                <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
                  Wallet Balance: <Text style={{ color: theme.colors.textPrimary, fontWeight: '700' }}>{formatPrice(walletBalance)}</Text>
                </Text>
                <Text style={[theme.typography.caption, { color: useWallet ? theme.colors.success : theme.colors.primary, fontWeight: '700' }]}>
                  {useWallet ? 'Applied ✓' : 'Use Wallet ›'}
                </Text>
              </TouchableOpacity>
            ) : null}

            <View style={[styles.totalDividerRow, { borderTopColor: theme.colors.divider }]}>
              <View>
                <Text style={[theme.typography.label, { color: theme.colors.textPrimary }]}>To Pay</Text>
                <Text style={[theme.typography.caption, { color: theme.colors.textMuted }]}>Pay on Delivery · Cash / UPI</Text>
              </View>
              <Text style={[theme.typography.h3, { color: theme.colors.textPrimary }]}>{formatPrice(total)}</Text>
            </View>

            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handlePlaceOrder}
              disabled={loading || !deliveryEval.deliverable}
              style={[
                styles.placeOrderFullBtn,
                {
                  backgroundColor: !deliveryEval.deliverable ? theme.colors.disabled : theme.colors.primary,
                  opacity: loading ? 0.75 : 1,
                },
              ]}
            >
              {loading ? (
                <ActivityIndicator size="small" color={theme.colors.textInverse} />
              ) : (
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={[styles.placeActionText, { color: theme.colors.textInverse }]}>
                    {!deliveryEval.deliverable ? 'Out of Range' : `Place Order  •  ${formatPrice(total)}`}
                  </Text>
                  <Ionicons name="arrow-forward" size={16} color={theme.colors.textInverse} style={{ marginLeft: 8 }} />
                </View>
              )}
            </TouchableOpacity>
          </Card>
        </ScrollView>
      )}

      {/* Full-Screen Coupons Page Modal */}
      <Modal
        visible={offersDrawerVisible}
        animationType="slide"
        transparent={false}
        onRequestClose={() => setOffersDrawerVisible(false)}
      >
        <ScreenWrapper edges={['top', 'bottom']}>
          {/* Header */}
          <View style={[styles.couponsHeader, { borderBottomColor: theme.colors.borderLight }]}>
            <TouchableOpacity onPress={() => setOffersDrawerVisible(false)} style={styles.zBackBtn} hitSlop={theme.hitSlop}>
              <Ionicons name="arrow-back" size={22} color={theme.colors.textPrimary} />
            </TouchableOpacity>
            <View style={{ marginLeft: 8, flex: 1 }}>
              <Text style={[theme.typography.h3, { color: theme.colors.textPrimary }]}>Coupons</Text>
              <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
                Your cart value {formatPrice(subtotal)} + Charges
              </Text>
            </View>
          </View>

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
          >
            {/* Have an offer code? */}
            <Text style={[theme.typography.label, { color: theme.colors.textPrimary, fontWeight: '700', marginBottom: 8 }]}>
              Have an offer code?
            </Text>
            <View style={[styles.offerInputBox, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
              <TextInput
                style={[styles.offerCodeInput, { color: theme.colors.textPrimary }]}
                placeholder="Type offer code here..."
                placeholderTextColor={theme.colors.textMuted}
                value={couponInput}
                onChangeText={setCouponInput}
                autoCapitalize="characters"
              />
              <TouchableOpacity
                onPress={() => handleApplyCoupon()}
                disabled={validatingCoupon || !couponInput.trim()}
                style={[
                  styles.offerInputApplyBtn,
                  {
                    backgroundColor: couponInput.trim() ? theme.colors.primary : theme.colors.surfaceVariant,
                    opacity: validatingCoupon ? 0.6 : 1,
                  },
                ]}
              >
                {validatingCoupon ? (
                  <ActivityIndicator size="small" color="#FFF" />
                ) : (
                  <Text
                    style={[
                      theme.typography.labelSmall,
                      { color: couponInput.trim() ? '#FFF' : theme.colors.textMuted, fontWeight: '700' },
                    ]}
                  >
                    Apply
                  </Text>
                )}
              </TouchableOpacity>
            </View>

            <Text style={[theme.typography.label, { color: theme.colors.textPrimary, fontWeight: '700', marginTop: 20, marginBottom: 12 }]}>
              Offers
            </Text>

            {loadingOffers ? (
              <View style={{ padding: 40, alignItems: 'center' }}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
                <Text style={[theme.typography.bodySmall, { color: theme.colors.textSecondary, marginTop: 12 }]}>
                  Checking eligible offers...
                </Text>
              </View>
            ) : availableOffers.length === 0 ? (
              <View style={{ padding: 40, alignItems: 'center' }}>
                <Ionicons name="pricetags-outline" size={48} color={theme.colors.textMuted} />
                <Text style={[theme.typography.body, { color: theme.colors.textSecondary, marginTop: 12 }]}>
                  No active offers available right now.
                </Text>
              </View>
            ) : (
              availableOffers.map((offer) => {
                const offerId = String(offer._id || offer.code);
                const isCurrent = appliedCoupon?.code === offer.code;
                const isExpanded = expandedOfferId === offerId;
                const need = getOfferNeedAmount(offer);
                const desc =
                  offer.description ||
                  offer.title ||
                  (offer.type === 'percentage'
                    ? `${offer.value}% Off${offer.minOrderAmount > 0 ? ` on orders worth ₹${offer.minOrderAmount} or more` : ''}`
                    : `₹${offer.value} Off${offer.minOrderAmount > 0 ? ` on orders worth ₹${offer.minOrderAmount} or more` : ''}`);

                return (
                  <View key={offerId} style={styles.couponTicketWrapper}>
                    <View
                      style={[
                        styles.couponTicketCard,
                        {
                          backgroundColor: theme.colors.surface,
                          borderColor: isCurrent ? theme.colors.success : theme.colors.borderLight,
                        },
                      ]}
                    >
                      {/* Left Side */}
                      <View style={styles.couponTicketLeft}>
                        <View style={styles.miniTicketCodeGroup}>
                          <View style={styles.offTagBadge}>
                            <Ionicons name="pricetag" size={12} color="#1D4ED8" />
                          </View>
                          <View style={[styles.dashedCodeBox, { borderColor: theme.colors.border }]}>
                            <Text style={[styles.dashedCodeText, { color: theme.colors.textPrimary }]}>{offer.code}</Text>
                          </View>
                        </View>

                        <Text style={[theme.typography.bodySmall, { color: theme.colors.textSecondary, marginTop: 10, lineHeight: 18 }]}>
                          {desc}
                        </Text>

                        <TouchableOpacity
                          onPress={() => setExpandedOfferId(isExpanded ? null : offerId)}
                          style={styles.moreDetailsBtn}
                        >
                          <Text style={[theme.typography.caption, { color: theme.colors.primary, fontWeight: '700' }]}>
                            {isExpanded ? 'Hide details' : 'More details'}
                          </Text>
                          <Ionicons
                            name={isExpanded ? 'chevron-up' : 'chevron-down'}
                            size={13}
                            color={theme.colors.primary}
                            style={{ marginLeft: 3 }}
                          />
                        </TouchableOpacity>

                        {isExpanded ? (
                          <View style={[styles.detailsExpandBox, { borderTopColor: theme.colors.borderLight }]}>
                            <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
                              • {offer.message || (offer.isEligible ? 'Eligible for this order' : 'Minimum order or condition not met')}
                            </Text>
                            {offer.maxDiscount ? (
                              <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginTop: 2 }]}>
                                • Max discount cap: ₹{offer.maxDiscount}
                              </Text>
                            ) : null}
                            {offer.minOrderAmount > 0 ? (
                              <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginTop: 2 }]}>
                                • Minimum subtotal: ₹{offer.minOrderAmount}
                              </Text>
                            ) : null}
                          </View>
                        ) : null}
                      </View>

                      {/* Vertical Dashed Divider */}
                      <View style={[styles.ticketDashedDivider, { borderColor: theme.colors.border }]} />

                      {/* Right Side */}
                      <View style={styles.couponTicketRight}>
                        <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, textAlign: 'center' }]}>
                          Save
                        </Text>
                        <Text style={[styles.ticketRightSaveVal, { color: theme.colors.textPrimary }]}>
                          {getOfferSaveLabel(offer)}
                        </Text>
                        <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, textAlign: 'center', marginBottom: 10 }]}>
                          with this offer
                        </Text>

                        {isCurrent ? (
                          <TouchableOpacity
                            onPress={handleRemoveCoupon}
                            style={[styles.ticketApplyBtn, { backgroundColor: theme.colors.successBg, borderColor: theme.colors.success, borderWidth: 1 }]}
                          >
                            <Text style={[theme.typography.labelSmall, { color: theme.colors.success, fontWeight: '700' }]}>
                              Applied
                            </Text>
                          </TouchableOpacity>
                        ) : (
                          <TouchableOpacity
                            onPress={() => handleApplyCoupon(offer.code)}
                            disabled={!offer.isEligible || validatingCoupon}
                            style={[
                              styles.ticketApplyBtn,
                              {
                                backgroundColor: offer.isEligible ? theme.colors.primary : theme.colors.surfaceVariant,
                                opacity: offer.isEligible ? 1 : 0.7,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                theme.typography.labelSmall,
                                { color: offer.isEligible ? '#FFF' : theme.colors.textMuted, fontWeight: '700' },
                              ]}
                            >
                              Apply
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>

                    {/* Dark Bottom Unlock Strip when locked */}
                    {!offer.isEligible ? (
                      <View style={styles.lockedStrip}>
                        <Text style={styles.lockedStripText} numberOfLines={1}>
                          {need > 0 ? `Add Items worth ₹${need.toFixed(0)} to unlock` : (offer.message || 'Offer locked')}
                        </Text>
                        {need > 0 ? (
                          <TouchableOpacity onPress={handleAddItemsNav}>
                            <Text style={styles.lockedStripLink}>Add Items</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    ) : null}
                  </View>
                );
              })
            )}
          </ScrollView>
        </ScreenWrapper>
      </Modal>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  cartRow: { flexDirection: 'row', alignItems: 'center' },
  stepper: { flexDirection: 'row', alignItems: 'center' },
  stepBtn: { width: 28, height: 28, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  qtyText: { minWidth: 24, textAlign: 'center' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  pickupHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  daySegmented: { flexDirection: 'row', borderRadius: 10, borderWidth: 1, padding: 2, gap: 2 },
  daySegmentBtn: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 8 },
  daySegmentText: { fontSize: 12.5, fontWeight: '700' },
  slotChip: { width: '48.5%', marginBottom: 8, paddingHorizontal: 4 },
  addressBtn: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 12, borderWidth: 1, marginTop: 4 },
  changeBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  empty: { alignItems: 'center', paddingTop: 80 },
  bottomBar: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: 16, paddingTop: 10, paddingBottom: Platform.OS === 'ios' ? 24 : 14, borderTopWidth: 1 },
  zHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  zBackBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  savingsBanner: { paddingHorizontal: 16, paddingVertical: 8 },
  savingsText: { fontSize: 12.5, fontWeight: '700' },
  addMoreBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 11, borderRadius: 12, borderWidth: 1, marginBottom: 14 },
  walletStrip: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 8, marginBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  checkoutRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  payLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.6 },
  placeOrderBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14 },
  totalDividerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 12, marginTop: 8, marginBottom: 14, borderTopWidth: StyleSheet.hairlineWidth },
  placeOrderFullBtn: { paddingVertical: 14, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  placeTotal: { fontSize: 14, fontWeight: '800', lineHeight: 16 },
  placeTotalSub: { fontSize: 9.5, fontWeight: '700', opacity: 0.85, letterSpacing: 0.5 },
  offerCircleIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  groupedItemRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  zStepper: { flexDirection: 'row', alignItems: 'center', borderRadius: 8, borderWidth: 1, paddingHorizontal: 2, paddingVertical: 2 },
  zStepHit: { paddingHorizontal: 5, paddingVertical: 2 },
  zQtyText: { minWidth: 16, textAlign: 'center', fontSize: 12.5, fontWeight: '800' },
  cardActionsRow: { flexDirection: 'row', gap: 10, marginTop: 14, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  cardActionPill: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 9, borderRadius: 10, borderWidth: 1, gap: 6 },
  cardActionText: { fontSize: 12.5, fontWeight: '600' },
  noteInput: { marginTop: 10, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, fontSize: 13, minHeight: 44 },
  placeActionText: { fontSize: 14.5, fontWeight: '800' },
  deleteBtn: { marginLeft: 12, padding: 4 },
  couponInputRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  couponInput: { flex: 1, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, fontSize: 13, fontWeight: '600' },
  couponApplyBtn: { marginLeft: 8, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  viewOffersBtn: { flexDirection: 'row', alignItems: 'center', paddingTop: 4 },
  removeCouponBtn: { paddingHorizontal: 8, paddingVertical: 4 },
  savingsSectionHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 10 },
  sectionHairline: { flex: 1, height: StyleSheet.hairlineWidth },
  savingsSectionTitle: { fontSize: 12, fontWeight: '600' },
  appliedBannerBox: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 10, borderRadius: 12, borderWidth: 1, marginBottom: 12 },
  bestOfferHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  emptyOfferInline: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  miniTicket: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 10, position: 'relative', overflow: 'hidden' },
  ticketNotchLeft: { position: 'absolute', left: -7, top: '50%', marginTop: -6, width: 12, height: 12, borderRadius: 6, borderWidth: 1 },
  ticketNotchRight: { position: 'absolute', right: -7, top: '50%', marginTop: -6, width: 12, height: 12, borderRadius: 6, borderWidth: 1 },
  miniTicketTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  miniTicketCodeGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  offTagBadge: { width: 24, height: 24, borderRadius: 6, backgroundColor: '#DBEAFE', alignItems: 'center', justifyContent: 'center' },
  dashedCodeBox: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 6, borderWidth: 1, borderStyle: 'dashed' },
  dashedCodeText: { fontSize: 12.5, fontWeight: '800', letterSpacing: 0.6 },
  miniTicketSave: { fontSize: 13.5, fontWeight: '700' },
  miniTicketBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  miniTicketStatusRow: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  miniActionBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, borderWidth: 1 },
  miniActionText: { fontSize: 12, fontWeight: '700' },
  unlockProgressTrack: { height: 3, borderRadius: 2, marginTop: 10, overflow: 'hidden' },
  unlockProgressFill: { height: '100%', borderRadius: 2 },
  viewAllOffersBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingTop: 6 },
  couponsHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  offerInputBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, paddingLeft: 14, paddingRight: 6, paddingVertical: 6 },
  offerCodeInput: { flex: 1, fontSize: 14, fontWeight: '600', paddingVertical: 6 },
  offerInputApplyBtn: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 8 },
  couponTicketWrapper: { marginBottom: 14 },
  couponTicketCard: { flexDirection: 'row', borderWidth: 1, borderRadius: 14, overflow: 'hidden' },
  couponTicketLeft: { flex: 1, padding: 14 },
  moreDetailsBtn: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  detailsExpandBox: { marginTop: 8, paddingTop: 8, borderTopWidth: StyleSheet.hairlineWidth },
  ticketDashedDivider: { width: 1, borderLeftWidth: 1, borderStyle: 'dashed', marginVertical: 12 },
  couponTicketRight: { width: 118, padding: 12, alignItems: 'center', justifyContent: 'center' },
  ticketRightSaveVal: { fontSize: 15, fontWeight: '800', textAlign: 'center', marginVertical: 2 },
  ticketApplyBtn: { width: '100%', paddingVertical: 8, borderRadius: 8, alignItems: 'center' },
  lockedStrip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#22252A', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 8, marginTop: -4 },
  lockedStripText: { color: '#FFFFFF', fontSize: 12, fontWeight: '500', flex: 1, marginRight: 8 },
  lockedStripLink: { color: '#FFFFFF', fontSize: 12, fontWeight: '700', textDecorationLine: 'underline' },
});
