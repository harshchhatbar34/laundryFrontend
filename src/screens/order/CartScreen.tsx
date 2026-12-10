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
import { useSelector, useDispatch } from 'react-redux';
import * as Location from 'expo-location';
import { showToast } from '../../store/slices/uiSlice';
import ScreenWrapper from '../../components/ui/ScreenWrapper';
import Header from '../../components/ui/Header';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Chip from '../../components/ui/Chip';
import Divider from '../../components/ui/Divider';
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
  const dispatch = useDispatch<AppDispatch>();
  const cart = useSelector((s: RootState) => s.orders.cart);
  
  const [selectedSlot, setSelectedSlot] = useState<string>(PICKUP_SLOTS[0].value);
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<any>(null);
  const [appliedDiscount, setAppliedDiscount] = useState<number>(0);
  const [offersDrawerVisible, setOffersDrawerVisible] = useState(false);
  const [availableOffers, setAvailableOffers] = useState<any[]>([]);
  const [loadingOffers, setLoadingOffers] = useState(false);
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [addressId, setAddressId] = useState<string | null>(null);
  const [selectedAddress, setSelectedAddress] = useState<any>(null);
  const [resolvedBranch, setResolvedBranch] = useState<any>(null);
  const [tenantInfo, setTenantInfo] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [walletBalance, setWalletBalance] = useState<number>(0);
  const [useWallet, setUseWallet] = useState<boolean>(false);

  const subtotal = calculateCartTotal(cart);
  const deliveryEval = useMemo(
    () => evaluateDeliveryCharge(resolvedBranch, selectedAddress, subtotal, tenantInfo),
    [resolvedBranch, selectedAddress, subtotal, tenantInfo]
  );
  const deliveryFee = deliveryEval.deliveryFee;
  const afterCouponSubtotal = Math.max(0, subtotal - appliedDiscount + deliveryFee);
  const appliedWalletDiscount = useWallet ? Math.min(walletBalance, afterCouponSubtotal) : 0;
  const total = Math.max(0, afterCouponSubtotal - appliedWalletDiscount);

  // Resolve nearest branch on mount (non-blocking with 3s timeout)
  useEffect(() => {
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
        if (res?.data?.branch) {
          setResolvedBranch(res.data.branch);
        }
        if (res?.data?.tenant) {
          setTenantInfo(res.data.tenant);
        }
      } catch (err) {
        console.log('Error resolving branch:', err);
      }
    };
    resolveNearestBranch();
  }, []);

  // Fetch addresses on mount and auto-select default or first address
  useEffect(() => {
    const loadAddresses = async () => {
      try {
        const res = await getAddresses({ hideLoader: true });
        const list = Array.isArray(res.data) ? res.data : res.data?.addresses || [];
        if (list.length > 0) {
          const def = list.find((a: any) => a.isDefault) || list[0];
          setSelectedAddress(def);
          setAddressId(def._id);
        }
      } catch (err) {
        console.log('Error loading addresses in cart:', err);
      }
    };
    loadAddresses();
  }, []);

  // Fetch wallet balance
  useEffect(() => {
    getWallet()
      .then((res) => {
        if (res?.data?.walletBalance) {
          setWalletBalance(res.data.walletBalance);
        }
      })
      .catch(() => {});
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

  const handlePlaceOrder = async () => {
    if (cart.length === 0) {
      dispatch(showToast({ type: 'warning', message: 'Add items before placing order' }));
      return;
    }
    if (!resolvedBranch) {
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
    setLoading(true);
    try {
      const items = cart.map((c) => ({
        ...(c.material ? { material: c.material } : {}),
        item: c.item,
        service: c.service,
        quantity: c.quantity,
      }));
      const data = {
        branchId: resolvedBranch._id,
        addressId: addressId,
        scheduledPickup: { date: new Date().toISOString().split('T')[0], slot: selectedSlot },
        items,
        paymentMethod: 'cash', // Default to cash, payment will be handled at the time of delivery
        useWallet: useWallet && appliedWalletDiscount > 0,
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

  const renderCartItem = ({ item, index }: { item: any; index: number }) => (
    <Card style={{ marginBottom: 10 }} padding="medium" variant="outlined">
      <View style={styles.cartRow}>
        <View style={{ flex: 1 }}>
          <Text style={[theme.typography.label, { color: theme.colors.textPrimary }]}>{item.itemName || 'Item'}</Text>
          <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
            {item.materialName ? `${item.materialName} · ` : ''}{item.serviceName}
          </Text>
        </View>
        <View style={styles.stepper}>
          <TouchableOpacity onPress={() => item.quantity <= 1 ? dispatch(removeFromCart(index)) : dispatch(updateCartQuantity({ index, quantity: item.quantity - 1 }))}
            style={[styles.stepBtn, { backgroundColor: theme.colors.surfaceVariant }]}>
            <Ionicons name="remove" size={16} color={theme.colors.textPrimary} />
          </TouchableOpacity>
          <Text style={[theme.typography.label, styles.qtyText, { color: theme.colors.textPrimary }]}>{item.quantity}</Text>
          <TouchableOpacity onPress={() => dispatch(updateCartQuantity({ index, quantity: item.quantity + 1 }))}
            style={[styles.stepBtn, { backgroundColor: theme.colors.primary }]}>
            <Ionicons name="add" size={16} color="#FFF" />
          </TouchableOpacity>
        </View>
        <Text style={[theme.typography.priceSmall, { color: theme.colors.primary, marginLeft: 12, minWidth: 60, textAlign: 'right' }]}>
          {formatPrice(item.price * item.quantity)}
        </Text>
        <TouchableOpacity 
          onPress={() => dispatch(removeFromCart(index))} 
          style={styles.deleteBtn}
          hitSlop={theme.hitSlop}
        >
          <Ionicons name="trash-outline" size={18} color={theme.colors.error} />
        </TouchableOpacity>
      </View>
    </Card>
  );

  return (
    <ScreenWrapper edges={[]}>
      <Header title="My Cart" showBack onBack={() => navigation.goBack()} subtitle={`${cart.length} items`} />
      <FlatList data={cart} renderItem={renderCartItem} keyExtractor={(_, i) => String(i)}
        contentContainerStyle={{ padding: 16, paddingBottom: 200 }} showsVerticalScrollIndicator={false}
        ListFooterComponent={() => cart.length > 0 ? (
          <View>
            <Text style={[theme.typography.h4, { color: theme.colors.textPrimary, marginTop: 12, marginBottom: 8 }]}>Pickup Slot</Text>
            <View style={styles.chipWrap}>
              {PICKUP_SLOTS.map((s) => (
                <Chip
                  key={s.value}
                  label={s.label}
                  selected={selectedSlot === s.value}
                  onPress={() => setSelectedSlot(s.value)}
                  style={[styles.slotChip, { justifyContent: 'center' }]}
                />
              ))}
            </View>
            
            <Text style={[theme.typography.h4, { color: theme.colors.textPrimary, marginTop: 16, marginBottom: 8 }]}>Processing Branch</Text>
            <Card padding="medium" variant="outlined" style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 16 }}>
              <Ionicons name="storefront-outline" size={20} color={theme.colors.primary} />
              <View style={{ marginLeft: 10, flex: 1 }}>
                <Text style={[theme.typography.label, { color: theme.colors.textPrimary }]}>
                  {resolvedBranch ? resolvedBranch.name : 'Resolving nearest branch...'}
                </Text>
                <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginTop: 2 }]}>
                  {resolvedBranch ? `${resolvedBranch.addressLine}, ${resolvedBranch.city}` : 'Finding nearest shop...'}
                </Text>
              </View>
              {resolvedBranch?.isLive && (
                <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: theme.colors.success }} />
              )}
            </Card>

            <Text style={[theme.typography.h4, { color: theme.colors.textPrimary, marginTop: 8, marginBottom: 8 }]}>Delivery Address</Text>
            {selectedAddress ? (
              <Card padding="medium" variant="outlined" style={{ marginBottom: 16 }}>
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

            {/* Offers & Coupons */}
            <Text style={[theme.typography.h4, { color: theme.colors.textPrimary, marginTop: 8, marginBottom: 8 }]}>Offers & Coupons</Text>
            {appliedCoupon ? (
              <Card padding="medium" variant="outlined" style={{ marginBottom: 16, backgroundColor: '#ECFDF5', borderColor: '#10B981' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
                    <Ionicons name="pricetag" size={20} color="#059669" />
                    <View style={{ marginLeft: 10, flex: 1 }}>
                      <Text style={[theme.typography.label, { color: '#065F46', fontWeight: '700' }]}>
                        {appliedCoupon.code} Applied
                      </Text>
                      <Text style={[theme.typography.caption, { color: '#047857', marginTop: 2 }]}>
                        You saved ₹{appliedDiscount} with this coupon!
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity onPress={handleRemoveCoupon} style={styles.removeCouponBtn}>
                    <Text style={[theme.typography.labelSmall, { color: theme.colors.error, fontWeight: '700' }]}>REMOVE</Text>
                  </TouchableOpacity>
                </View>
              </Card>
            ) : (
              <Card padding="medium" variant="outlined" style={{ marginBottom: 16 }}>
                <View style={styles.couponInputRow}>
                  <TextInput
                    style={[styles.couponInput, { borderColor: theme.colors.border, color: theme.colors.textPrimary, backgroundColor: theme.colors.surfaceVariant }]}
                    placeholder="ENTER COUPON CODE"
                    placeholderTextColor={theme.colors.textMuted}
                    value={couponInput}
                    onChangeText={setCouponInput}
                    autoCapitalize="characters"
                  />
                  <TouchableOpacity
                    onPress={() => handleApplyCoupon()}
                    disabled={validatingCoupon || !couponInput.trim()}
                    style={[
                      styles.couponApplyBtn,
                      { backgroundColor: theme.colors.primary, opacity: validatingCoupon || !couponInput.trim() ? 0.6 : 1 }
                    ]}
                  >
                    {validatingCoupon ? (
                      <ActivityIndicator size="small" color="#FFF" />
                    ) : (
                      <Text style={[theme.typography.labelSmall, { color: '#FFF', fontWeight: '700' }]}>APPLY</Text>
                    )}
                  </TouchableOpacity>
                </View>
                <TouchableOpacity onPress={openOffersDrawer} style={styles.viewOffersBtn}>
                  <Ionicons name="gift-outline" size={16} color={theme.colors.primary} />
                  <Text style={[theme.typography.labelSmall, { color: theme.colors.primary, marginLeft: 6, fontWeight: '600' }]}>
                    View Available Offers
                  </Text>
                  <Ionicons name="chevron-forward" size={16} color={theme.colors.primary} style={{ marginLeft: 'auto' }} />
                </TouchableOpacity>
              </Card>
            )}

            {Boolean(walletBalance > 0) ? (
              <Card padding="medium" variant="outlined" style={{ marginBottom: 16, backgroundColor: useWallet ? (theme.colors.primaryBg || '#EEF2FF') : theme.colors.surface }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 }}>
                    <Ionicons name="wallet-outline" size={22} color={theme.colors.primary} />
                    <View style={{ marginLeft: 10, flex: 1 }}>
                      <Text style={[theme.typography.label, { color: theme.colors.textPrimary }]}>
                        Use Wallet Balance
                      </Text>
                      <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginTop: 2 }]}>
                        Available: ₹{walletBalance} · Saves ₹{Math.min(walletBalance, afterCouponSubtotal)}
                      </Text>
                    </View>
                  </View>
                  <Switch
                    value={useWallet}
                    onValueChange={setUseWallet}
                    trackColor={{ false: theme.colors.border, true: theme.colors.primary }}
                    thumbColor="#FFFFFF"
                  />
                </View>
              </Card>
            ) : null}

            <Divider />
            <View style={styles.priceRow}>
              <Text style={[theme.typography.body, { color: theme.colors.textSecondary }]}>Subtotal</Text>
              <Text style={[theme.typography.body, { color: theme.colors.textPrimary }]}>{formatPrice(subtotal)}</Text>
            </View>
            {Boolean(appliedDiscount > 0) ? (
              <View style={styles.priceRow}>
                <Text style={[theme.typography.body, { color: theme.colors.success }]}>
                  Coupon ({appliedCoupon?.code})
                </Text>
                <Text style={[theme.typography.body, { color: theme.colors.success, fontWeight: '700' }]}>
                  - {formatPrice(appliedDiscount)}
                </Text>
              </View>
            ) : null}
            {Boolean(useWallet && appliedWalletDiscount > 0) ? (
              <View style={styles.priceRow}>
                <Text style={[theme.typography.body, { color: theme.colors.success }]}>Wallet Credits</Text>
                <Text style={[theme.typography.body, { color: theme.colors.success }]}>- {formatPrice(appliedWalletDiscount)}</Text>
              </View>
            ) : null}
            {deliveryEval.enabled ? (
              <View style={styles.priceRow}>
                <Text style={[theme.typography.body, { color: theme.colors.textSecondary }]}>
                  Delivery Fee{deliveryEval.distanceKm != null ? ` (${deliveryEval.distanceKm.toFixed(1)} km)` : ''}
                </Text>
                <Text
                  style={[
                    theme.typography.body,
                    { color: deliveryFee === 0 ? theme.colors.success : theme.colors.textPrimary, fontWeight: '700' },
                  ]}
                >
                  {!deliveryEval.deliverable ? 'Unavailable' : deliveryFee === 0 ? 'FREE' : formatPrice(deliveryFee)}
                </Text>
              </View>
            ) : null}
            {!deliveryEval.deliverable && deliveryEval.reason ? (
              <View
                style={{
                  backgroundColor: theme.colors.errorBg,
                  borderColor: theme.colors.error,
                  borderWidth: 1,
                  borderRadius: 10,
                  padding: 10,
                  marginBottom: 10,
                }}
              >
                <Text style={[theme.typography.caption, { color: theme.colors.error }]}>
                  {deliveryEval.reason}
                </Text>
              </View>
            ) : null}
            <View style={styles.priceRow}>
              <Text style={[theme.typography.h3, { color: theme.colors.textPrimary }]}>Total</Text>
              <Text style={[theme.typography.price, { color: theme.colors.primary }]}>{formatPrice(total)}</Text>
            </View>
          </View>
        ) : null}
        ListEmptyComponent={() => (
          <View style={styles.empty}>
            <Text style={{ fontSize: 64 }}>🧺</Text>
            <Text style={[theme.typography.h3, { color: theme.colors.textPrimary, marginTop: 16 }]}>Cart is empty</Text>
            <Text style={[theme.typography.body, { color: theme.colors.textSecondary, marginTop: 8 }]}>Browse services to add items</Text>
          </View>
        )}
      />
      {Boolean(cart.length > 0) ? (
        <View style={[styles.bottomBar, { backgroundColor: theme.colors.surface, borderTopColor: theme.colors.border }, theme.shadows.lg as any]}>
          <Button
            title={!deliveryEval.deliverable ? 'Outside Delivery Range' : 'Place Order'}
            onPress={handlePlaceOrder}
            loading={loading}
            disabled={!deliveryEval.deliverable}
            icon="checkmark-circle-outline"
          />
        </View>
      ) : null}

      {/* Offers & Coupons Modal */}
      <Modal
        visible={offersDrawerVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setOffersDrawerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: theme.colors.surface }]}>
            <View style={styles.modalHeader}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Ionicons name="gift-outline" size={22} color={theme.colors.primary} />
                <Text style={[theme.typography.h3, { color: theme.colors.textPrimary, marginLeft: 8 }]}>Available Offers</Text>
              </View>
              <TouchableOpacity onPress={() => setOffersDrawerVisible(false)} hitSlop={theme.hitSlop}>
                <Ionicons name="close" size={24} color={theme.colors.textPrimary} />
              </TouchableOpacity>
            </View>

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
              <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
                {availableOffers.map((offer) => {
                  const isCurrent = appliedCoupon?.code === offer.code;
                  return (
                    <View
                      key={offer._id || offer.code}
                      style={[
                        styles.offerItemCard,
                        { borderColor: isCurrent ? theme.colors.success : theme.colors.border, backgroundColor: theme.colors.surface }
                      ]}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <View style={{ flex: 1, marginRight: 8 }}>
                          <View style={styles.offerBadgeRow}>
                            <View style={[styles.codePill, { backgroundColor: theme.colors.primaryBg || '#EEF2FF' }]}>
                              <Text style={[theme.typography.labelSmall, { color: theme.colors.primary, fontWeight: '700' }]}>
                                {offer.code}
                              </Text>
                            </View>
                            {offer.category === 'welcome' && (
                              <View style={[styles.typePill, { backgroundColor: '#FEF3C7' }]}>
                                <Text style={{ color: '#D97706', fontSize: 10, fontWeight: '700' }}>WELCOME</Text>
                              </View>
                            )}
                            {offer.category === 'cart' && (
                              <View style={[styles.typePill, { backgroundColor: '#EDE9FE' }]}>
                                <Text style={{ color: '#7C3AED', fontSize: 10, fontWeight: '700' }}>ORDER</Text>
                              </View>
                            )}
                            {offer.category === 'product' && (
                              <View style={[styles.typePill, { backgroundColor: '#DCFCE7' }]}>
                                <Text style={{ color: '#16A34A', fontSize: 10, fontWeight: '700' }}>SERVICE</Text>
                              </View>
                            )}
                          </View>

                          <Text style={[theme.typography.label, { color: theme.colors.textPrimary, marginTop: 6 }]}>
                            {offer.title || (offer.type === 'percentage' ? `${offer.value}% OFF` : `₹${offer.value} FLAT OFF`)}
                          </Text>
                          {offer.description ? (
                            <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginTop: 2 }]}>
                              {offer.description}
                            </Text>
                          ) : null}

                          <Text
                            style={[
                              theme.typography.caption,
                              {
                                color: offer.isEligible ? theme.colors.success : (theme.colors.warning || '#D97706'),
                                marginTop: 4,
                                fontWeight: '600',
                              }
                            ]}
                          >
                            {offer.message || (offer.isEligible ? 'Eligible for this order' : 'Not eligible')}
                          </Text>
                        </View>

                        {isCurrent ? (
                          <TouchableOpacity onPress={handleRemoveCoupon} style={styles.offerAppliedBtn}>
                            <Ionicons name="checkmark-circle" size={16} color={theme.colors.success} />
                            <Text style={[theme.typography.labelSmall, { color: theme.colors.success, marginLeft: 4, fontWeight: '700' }]}>
                              APPLIED
                            </Text>
                          </TouchableOpacity>
                        ) : (
                          <TouchableOpacity
                            onPress={() => handleApplyCoupon(offer.code)}
                            disabled={!offer.isEligible || validatingCoupon}
                            style={[
                              styles.offerApplyBtn,
                              {
                                backgroundColor: offer.isEligible ? theme.colors.primary : theme.colors.border,
                                opacity: offer.isEligible ? 1 : 0.6,
                              }
                            ]}
                          >
                            <Text style={[theme.typography.labelSmall, { color: offer.isEligible ? '#FFF' : theme.colors.textMuted, fontWeight: '700' }]}>
                              APPLY
                            </Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </View>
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
  slotChip: { width: '48.5%', marginBottom: 8, paddingHorizontal: 4 },
  addressBtn: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 12, borderWidth: 1, marginTop: 4 },
  changeBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 },
  empty: { alignItems: 'center', paddingTop: 80 },
  bottomBar: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 16, borderTopWidth: 1 },
  deleteBtn: { marginLeft: 12, padding: 4 },
  couponInputRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  couponInput: { flex: 1, borderWidth: 1, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, fontSize: 13, fontWeight: '600' },
  couponApplyBtn: { marginLeft: 8, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  viewOffersBtn: { flexDirection: 'row', alignItems: 'center', paddingTop: 4 },
  removeCouponBtn: { paddingHorizontal: 8, paddingVertical: 4 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 20, borderTopRightRadius: 20, padding: 20, maxHeight: '80%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  offerItemCard: { borderWidth: 1, borderRadius: 12, padding: 14, marginBottom: 10 },
  offerBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  codePill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6, borderWidth: 1, borderColor: '#C7D2FE', borderStyle: 'dashed' },
  typePill: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  offerApplyBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 8 },
  offerAppliedBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 6 },
});
