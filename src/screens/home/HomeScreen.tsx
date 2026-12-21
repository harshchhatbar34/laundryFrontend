import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  Animated,
  View,
  Text,
  TouchableOpacity,
  RefreshControl,
  ScrollView,
  Linking,
  StyleSheet,
  Platform,
  Dimensions,
  TextInput,
  ActivityIndicator,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSelector, useDispatch } from 'react-redux';
import * as Location from 'expo-location';
import * as Haptics from 'expo-haptics';
import { getServiceVisual } from '../../utils/helpers';
import * as Clipboard from 'expo-clipboard';
import ScreenWrapper from '../../components/ui/ScreenWrapper';
import Card from '../../components/ui/Card';
import LocationTopBar from '../../components/ui/LocationTopBar';
import CenteredLoader from '../../components/ui/CenteredLoader';
import SlideUpModal from '../../animations/SlideUpModal';
import { useTheme } from '../../theme/ThemeContext';
import { getNearestBranch } from '../../api/branches';
import { getServices, getMasters } from '../../api/services';
import { getAddresses } from '../../api/user';
import { getActiveClosingNotice } from '../../api/owner';
import { getCustomerOffers } from '../../api/offers';
import { addToCart, updateCartQuantity, removeFromCart, setSelectedBranch as setReduxSelectedBranch, setTabBarHidden } from '../../store/slices/orderSlice';
import { showToast } from '../../store/slices/uiSlice';
import { formatPrice } from '../../utils/helpers';
import { SERVICE_ICONS } from '../../utils/constants';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { HomeStackParamList } from '../../navigation/CustomerTabs';
import { AppDispatch, RootState } from '../../store';

const { height: SCREEN_HEIGHT, width: SCREEN_WIDTH } = Dimensions.get('window');
const SERVICE_CARD_WIDTH = Math.floor((SCREEN_WIDTH - 32 - 20) / 2.65);
const FEATURE_CARD_WIDTH = Math.floor((SCREEN_WIDTH - 32 - 12) / 2);

const SERVICE_TAGLINES: Record<string, string> = {
  'Laundry by Kg': 'Wash • Dry • Fold',
  'Wash & Fold': 'Wash • Dry • Fold',
  'Wash and Fold': 'Wash • Dry • Fold',
  'Dry Clean': 'Gentle care',
  'Dry Cleaning': 'Gentle care',
  'Shoe Clean': 'Deep • Fresh',
  'Shoe Cleaning': 'Deep • Fresh',
  'Steam Iron': 'Crisp • Perfect',
  'Ironing': 'Crisp • Perfect',
  'Steam Ironing': 'Crisp • Perfect',
  'Sofa Cleaning': 'Deep • Hygienic',
  'Carpet Cleaning': 'Deep • Hygienic',
};

const getServiceTagline = (name: string): string => {
  if (SERVICE_TAGLINES[name]) return SERVICE_TAGLINES[name];
  const n = name.toLowerCase();
  for (const [key, val] of Object.entries(SERVICE_TAGLINES)) {
    if (n.includes(key.toLowerCase())) return val;
  }
  return 'Deep • Hygienic';
};

function WaterServiceBox({
  style,
  rippleColor,
  onPress,
  children,
}: {
  style: any;
  rippleColor: string;
  onPress: () => void;
  children: React.ReactNode;
}) {
  const rippleScale = useRef(new Animated.Value(0.25)).current;
  const rippleOpacity = useRef(new Animated.Value(0)).current;

  const triggerWater = () => {
    rippleScale.setValue(0.25);
    rippleOpacity.setValue(0.42);
    Animated.parallel([
      Animated.timing(rippleScale, { toValue: 2.2, duration: 420, useNativeDriver: true }),
      Animated.timing(rippleOpacity, { toValue: 0, duration: 420, useNativeDriver: true }),
    ]).start();
  };

  return (
    <TouchableOpacity
      style={[style, { overflow: 'hidden' }]}
      onPressIn={triggerWater}
      onPress={onPress}
      activeOpacity={0.78}
    >
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          width: 72,
          height: 72,
          borderRadius: 36,
          borderWidth: 2,
          borderColor: rippleColor,
          backgroundColor: rippleColor + '18',
          opacity: rippleOpacity,
          transform: [{ scale: rippleScale }],
        }}
      />
      {children}
    </TouchableOpacity>
  );
}

type Props = NativeStackScreenProps<HomeStackParamList, 'HomeMain'>;

export default function HomeScreen({ navigation }: Props) {
  const { theme } = useTheme();
  const isDark = theme.mode === 'dark';
  const dispatch = useDispatch<AppDispatch>();
  const cart = useSelector((s: RootState) => s.orders.cart);

  const [branches, setBranches] = useState<any[]>([]);
  const [selectedBranch, setSelectedBranch] = useState<any>(null);

  useEffect(() => {
    if (selectedBranch) {
      dispatch(setReduxSelectedBranch(selectedBranch));
    }
  }, [selectedBranch, dispatch]);
  const [branchModalVisible, setBranchModalVisible] = useState(false);
  const [savedAddresses, setSavedAddresses] = useState<any[]>([]);
  const [locationSearchQuery, setLocationSearchQuery] = useState('');
  const [showAllAddresses, setShowAllAddresses] = useState(false);
  const [locating, setLocating] = useState(false);

  const [services, setServices] = useState<any[]>([]);
  const [initialLoading, setInitialLoading] = useState(true);
  const [selectedService, setSelectedService] = useState<any>(null);
  const [serviceDropdownOpen, setServiceDropdownOpen] = useState(false);

  const getServiceCategory = useCallback((s: any): string => {
    if (s?.category && s.category !== 'General') return s.category;
    const n = (s?.name || '').toLowerCase();
    if (n.includes('dry')) return 'Dry Clean';
    if (n.includes('iron') || n.includes('steam') || n.includes('press')) return 'Iron & Steam';
    if (n.includes('shoe') || n.includes('bag')) return 'Shoe & Bag';
    if (n.includes('sofa') || n.includes('carpet') || n.includes('bed')) return 'Home & Linen';
    return 'Wash & Fold';
  }, []);

  const categories = useMemo(() => {
    const set = new Set<string>();
    services.forEach((s) => set.add(getServiceCategory(s)));
    return Array.from(set);
  }, [services, getServiceCategory]);
  const [masters, setMasters] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [userLocation, setUserLocation] = useState({ latitude: 23.0225, longitude: 72.5714 });
  const [activeNotice, setActiveNotice] = useState<any>(null);
  const hasNavigatedNoticeRef = useRef(false);
  const lastScrollYRef = useRef(0);
  const [offerBanners, setOfferBanners] = useState<any[]>([]);

  const handleMainScroll = useCallback((e: any) => {
    const y = e.nativeEvent.contentOffset.y;
    const diff = y - lastScrollYRef.current;
    if (y > 40 && diff > 6) {
      dispatch(setTabBarHidden(true));
    } else if (y <= 20 || diff < -6) {
      dispatch(setTabBarHidden(false));
    }
    lastScrollYRef.current = y;
  }, [dispatch]);

  const getDistanceKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371;
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * (Math.PI / 180)) *
        Math.cos(lat2 * (Math.PI / 180)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const formatDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const dist = getDistanceKm(lat1, lon1, lat2, lon2);
    if (dist < 1) {
      return `${Math.round(dist * 1000)}m`;
    }
    return `${dist.toFixed(0)} km`;
  };

  const formatAddressDistance = (addr: any) => {
    const aLat = addr?.location?.coordinates?.[1] ?? addr?.latitude;
    const aLng = addr?.location?.coordinates?.[0] ?? addr?.longitude;
    if (aLat && aLng && userLocation.latitude && userLocation.longitude) {
      const dist = getDistanceKm(userLocation.latitude, userLocation.longitude, aLat, aLng);
      return `${Math.round(dist)} km`;
    }
    return '';
  };

  const openDirections = (b: any) => {
    const lat = b?.location?.coordinates?.[1];
    const lng = b?.location?.coordinates?.[0];
    const label = encodeURIComponent(b?.name || 'Laundry Branch');
    const address = encodeURIComponent(`${b?.addressLine || ''}, ${b?.city || ''}`);

    let url = '';
    if (lat && lng) {
      url = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&destination_place_id=${label}&travelmode=driving`;
    } else {
      url = `https://www.google.com/maps/search/?api=1&query=${address}`;
    }

    Linking.canOpenURL(url)
      .then((supported) => {
        if (supported) return Linking.openURL(url);
        const geoUrl = lat && lng ? `geo:${lat},${lng}?q=${lat},${lng}(${label})` : `geo:0,0?q=${address}`;
        return Linking.openURL(geoUrl);
      })
      .catch((err) => console.log('Error opening maps:', err));
  };

  const handleUseCurrentLocation = async () => {
    try {
      setLocating(true);
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        dispatch(
          showToast({
            type: 'error',
            message: 'Location permission was denied. Please allow location in settings.',
          })
        );
        setLocating(false);
        return;
      }
      const posPromise = Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000));
      let loc: Location.LocationObject | null = await Location.getLastKnownPositionAsync({}).catch(() => null);
      if (!loc) {
        loc = await Promise.race([posPromise, timeoutPromise]).catch(() => null);
      }
      if (loc) {
        const lat = loc.coords.latitude;
        const lng = loc.coords.longitude;
        setUserLocation({ latitude: lat, longitude: lng });
        const res = await getNearestBranch(lat, lng, undefined, { hideLoader: true }).catch(() => null);
        if (res?.data) {
          const rawBranches = res.data.branches || (res.data.branch ? [res.data.branch] : []);
          const sorted = [...rawBranches].sort((a, b) => {
            const aLat = a.location?.coordinates?.[1] ?? 0;
            const aLng = a.location?.coordinates?.[0] ?? 0;
            const bLat = b.location?.coordinates?.[1] ?? 0;
            const bLng = b.location?.coordinates?.[0] ?? 0;
            return getDistanceKm(lat, lng, aLat, aLng) - getDistanceKm(lat, lng, bLat, bLng);
          });
          setBranches(sorted);
          if (sorted.length > 0) {
            setSelectedBranch(sorted[0]);
            dispatch(
              showToast({
                type: 'success',
                message: `Nearest branch found: ${sorted[0].name}`,
              })
            );
          }
        }
        setBranchModalVisible(false);
      }
    } catch (err) {
      console.log('Error getting current location:', err);
      dispatch(showToast({ type: 'error', message: 'Could not fetch current GPS location' }));
    } finally {
      setLocating(false);
    }
  };

  const handleSelectSavedAddress = (addr: any) => {
    const aLat = addr?.location?.coordinates?.[1] ?? addr?.latitude;
    const aLng = addr?.location?.coordinates?.[0] ?? addr?.longitude;
    if (aLat && aLng && branches.length > 0) {
      const sorted = [...branches].sort((a, b) => {
        const a1Lat = a.location?.coordinates?.[1] ?? 0;
        const a1Lng = a.location?.coordinates?.[0] ?? 0;
        const b1Lat = b.location?.coordinates?.[1] ?? 0;
        const b1Lng = b.location?.coordinates?.[0] ?? 0;
        return getDistanceKm(aLat, aLng, a1Lat, a1Lng) - getDistanceKm(aLat, aLng, b1Lat, b1Lng);
      });
      setSelectedBranch(sorted[0]);
    } else if (addr.city && branches.length > 0) {
      const matched = branches.find(
        (b) => b.city?.toLowerCase() === addr.city?.toLowerCase()
      );
      if (matched) setSelectedBranch(matched);
    }
    setBranchModalVisible(false);
    dispatch(
      showToast({
        type: 'info',
        message: `Delivery location set: ${addr.label || addr.addressLine1}`,
      })
    );
  };

  const filteredBranches = useMemo(() => {
    if (!locationSearchQuery.trim()) return branches;
    const q = locationSearchQuery.toLowerCase();
    return branches.filter((b) =>
      b.name?.toLowerCase().includes(q) ||
      b.city?.toLowerCase().includes(q) ||
      b.addressLine?.toLowerCase().includes(q) ||
      b.pincode?.toString().includes(q)
    );
  }, [branches, locationSearchQuery]);

  const displayedAddresses = useMemo(() => {
    if (showAllAddresses) return savedAddresses;
    return savedAddresses.slice(0, 3);
  }, [savedAddresses, showAllAddresses]);

  const fetchData = useCallback(async () => {
    try {
      let lat = 23.0225;
      let lng = 72.5714;
      try {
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
            setUserLocation({ latitude: lat, longitude: lng });
          }
        }
      } catch (err) {
        console.log('Error getting location:', err);
      }

      const [branchRes, servicesRes, mastersRes, addressesRes, noticeRes, offersRes] = await Promise.all([
        getNearestBranch(lat, lng, undefined, { hideLoader: true }).catch(() => null),
        getServices().catch(() => null),
        getMasters().catch(() => null),
        getAddresses({ hideLoader: true }).catch(() => null),
        getActiveClosingNotice().catch(() => null),
        getCustomerOffers().catch(() => null),
      ]);

      if (noticeRes?.data?.active && noticeRes?.data?.notice) {
        const n = noticeRes.data.notice;
        setActiveNotice(n);
        if (!hasNavigatedNoticeRef.current) {
          hasNavigatedNoticeRef.current = true;
          navigation.navigate('ClosingNotice', { notice: n });
        }
      } else {
        setActiveNotice(null);
      }

      if (offersRes?.data?.banners) {
        setOfferBanners(offersRes.data.banners);
      }

      if (branchRes?.data) {
        const rawBranches = branchRes.data.branches || (branchRes.data.branch ? [branchRes.data.branch] : []);
        // Sort by distance from current user coordinates
        const sorted = [...rawBranches].sort((a, b) => {
          const aLat = a.location?.coordinates?.[1] ?? 0;
          const aLng = a.location?.coordinates?.[0] ?? 0;
          const bLat = b.location?.coordinates?.[1] ?? 0;
          const bLng = b.location?.coordinates?.[0] ?? 0;
          return getDistanceKm(lat, lng, aLat, aLng) - getDistanceKm(lat, lng, bLat, bLng);
        });
        setBranches(sorted);
        // Automatically select the nearest branch if not manually chosen
        setSelectedBranch((prev: any) => {
          if (prev) {
            const found = sorted.find((x) => x._id === prev._id);
            return found || sorted[0] || null;
          }
          return sorted[0] || null;
        });
      }

      if (servicesRes?.data?.services) {
        const srvs = servicesRes.data.services;
        setServices(srvs);
        setSelectedService((prev: any) => {
          if (prev) {
            const found = srvs.find((x: any) => x._id === prev._id);
            return found || null;
          }
          return null;
        });
      }

      if (mastersRes?.data) {
        setMasters(mastersRes.data);
      }

      if (addressesRes?.data) {
        const addrList = Array.isArray(addressesRes.data)
          ? addressesRes.data
          : addressesRes.data.addresses || [];
        setSavedAddresses(addrList);
      }
    } catch (e) {
      console.log('fetchData error:', e);
    } finally {
      setInitialLoading(false);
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

  // Extract master items for calculating available items
  const allMasterItems = useMemo(() => (masters?.items || []).filter((i: any) => i.isActive), [masters]);

  // Compute available items for selected service & apply discounts
  const availableItems = useMemo(() => {
    if (!selectedService) return [];
    const discount = selectedService.discount || 0;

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

  // Check quantity of an item in the cart for the current selected service & branch
  const getCartQuantity = (item: any) => {
    if (!selectedService) return 0;
    const match = cart.find(
      (c) =>
        (c.item === item._id || c.name === item.name) &&
        (c.service === selectedService._id || c.serviceName === selectedService.name)
    );
    return match ? match.quantity : 0;
  };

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
        branchId: selectedBranch?._id,
        branchName: selectedBranch?.name,
      })
    );

    dispatch(
      showToast({
        type: 'success',
        message: `${item.name} added to cart`,
      })
    );
  };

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

  const renderHighlights = () => (
    <View style={{ marginTop: 20 }}>
      {/* ── Express Booking Card ── */}
      <View style={{ paddingHorizontal: 16 }}>
        <TouchableOpacity
          style={[
            styles.expressCard,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
              borderWidth: 1.2,
            },
          ]}
          activeOpacity={0.88}
          onPress={() => {
            if (services.length > 0 && !selectedService) {
              setSelectedService(services[0]);
            } else {
              (navigation as any).navigate('Orders');
            }
          }}
        >
          <View style={styles.expressLeft}>
            <View style={[styles.timerEmblem, { backgroundColor: 'rgba(6, 181, 212, 0.12)', borderColor: 'rgba(6, 181, 212, 0.3)' }]}>
              <Ionicons name="timer-outline" size={26} color={theme.colors.primary} />
            </View>
            <View style={{ flex: 1, marginLeft: 12, marginRight: 8 }}>
              <Text style={[styles.expressTitle, { color: theme.colors.textPrimary }]}>Express Booking</Text>
              <Text style={[styles.expressHighlight, { color: theme.colors.primary }]}>We'll pick up in 60 mins</Text>
              <Text style={[styles.expressSubtitle, { color: theme.colors.textSecondary }]}>On-demand pickup at your convenience.</Text>
            </View>
          </View>
          <View style={[styles.bookNowPill, { backgroundColor: theme.colors.primary }]}>
            <Text style={[styles.bookNowText, { color: '#FFFFFF' }]}>Book Now</Text>
            <Ionicons name="chevron-forward-circle" size={16} color="#FFFFFF" style={{ marginLeft: 3 }} />
          </View>
        </TouchableOpacity>
      </View>

      {/* ── Refer & Earn and Need Help Cards (2 Columns) ── */}
      <View style={styles.promoCardsRow}>
        {/* Refer & Earn */}
        <TouchableOpacity
          style={[
            styles.promoCard,
            {
              backgroundColor: isDark ? 'rgba(6, 181, 212, 0.08)' : theme.colors.surface,
              borderColor: isDark ? 'rgba(6, 181, 212, 0.25)' : theme.colors.border,
            },
          ]}
          activeOpacity={0.8}
          onPress={() => (navigation as any).navigate('Profile', { screen: 'ProfileMain' })}
        >
          <View style={[styles.promoIconContainer, { backgroundColor: 'rgba(6, 181, 212, 0.12)' }]}>
            <Ionicons name="gift-outline" size={26} color={theme.colors.primary} />
          </View>
          <View style={{ marginTop: 10 }}>
            <Text style={[styles.promoTitle, { color: theme.colors.textPrimary }]}>Refer & Earn</Text>
            <Text style={[styles.promoDesc, { color: theme.colors.textSecondary }]}>
              Refer a friend and earn WashKing credits!
            </Text>
          </View>
          <View style={styles.promoLinkRow}>
            <Text style={[styles.promoLinkText, { color: theme.colors.primary }]}>Refer Now</Text>
            <Ionicons name="chevron-forward" size={13} color={theme.colors.primary} />
          </View>
        </TouchableOpacity>

        {/* Need Help? */}
        <TouchableOpacity
          style={[
            styles.promoCard,
            {
              backgroundColor: isDark ? 'rgba(56, 189, 248, 0.08)' : theme.colors.surface,
              borderColor: isDark ? 'rgba(56, 189, 248, 0.25)' : theme.colors.border,
            },
          ]}
          activeOpacity={0.8}
          onPress={() => {
            const safePhone = selectedBranch?.phone?.replace(/[^+\d]/g, '');
            if (safePhone) {
              Linking.openURL(`tel:${safePhone}`).catch(() => {});
            } else {
              dispatch(showToast({ type: 'info', message: 'Support available: support@freshwash.com' }));
            }
          }}
        >
          <View style={[styles.promoIconContainer, { backgroundColor: 'rgba(56, 189, 248, 0.12)' }]}>
            <Ionicons name="headset-outline" size={26} color={theme.colors.secondary} />
          </View>
          <View style={{ marginTop: 10 }}>
            <Text style={[styles.promoTitle, { color: theme.colors.textPrimary }]}>Need Help?</Text>
            <Text style={[styles.promoDesc, { color: theme.colors.textSecondary }]}>
              Chat with our support team, we're here to help!
            </Text>
          </View>
          <View style={styles.promoLinkRow}>
            <Text style={[styles.promoLinkText, { color: theme.colors.secondary }]}>Contact Support</Text>
            <Ionicons name="chevron-forward" size={13} color={theme.colors.secondary} />
          </View>
        </TouchableOpacity>
      </View>

      {/* ── WHY CHOOSE LAUNDROFLOW ── */}
      <View style={styles.whySectionContainer}>
        <Text style={[styles.whySectionTitle, { color: theme.colors.textPrimary }]}>
          WHY CHOOSE WASHKING
        </Text>

        <View style={styles.whyGrid}>
          {/* Feature 1 */}
          <View
            style={[
              styles.whyCard,
              {
                width: FEATURE_CARD_WIDTH,
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <View style={[styles.whyIconBox, { backgroundColor: 'rgba(6, 181, 212, 0.12)' }]}>
              <Ionicons name="car-outline" size={22} color={theme.colors.primary} />
            </View>
            <Text style={[styles.whyCardTitle, { color: theme.colors.textPrimary }]}>
              Free Pickup & Delivery
            </Text>
            <Text style={[styles.whyCardDesc, { color: theme.colors.textSecondary }]}>
              We pick up and deliver at your doorstep for complete convenience.
            </Text>
          </View>

          {/* Feature 2 */}
          <View
            style={[
              styles.whyCard,
              {
                width: FEATURE_CARD_WIDTH,
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <View style={[styles.whyIconBox, { backgroundColor: 'rgba(167, 243, 208, 0.25)' }]}>
              <Ionicons name="shield-checkmark" size={22} color={theme.colors.success} />
            </View>
            <Text style={[styles.whyCardTitle, { color: theme.colors.textPrimary }]}>
              Expert Fabric Care
            </Text>
            <Text style={[styles.whyCardDesc, { color: theme.colors.textSecondary }]}>
              Trained specialists & premium products for every type of fabric.
            </Text>
          </View>

          {/* Feature 3 */}
          <View
            style={[
              styles.whyCard,
              {
                width: FEATURE_CARD_WIDTH,
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <View style={[styles.whyIconBox, { backgroundColor: 'rgba(56, 189, 248, 0.12)' }]}>
              <Ionicons name="shield-outline" size={22} color={theme.colors.secondary} />
            </View>
            <Text style={[styles.whyCardTitle, { color: theme.colors.textPrimary }]}>
              Hygienic Cleaning
            </Text>
            <Text style={[styles.whyCardDesc, { color: theme.colors.textSecondary }]}>
              Advanced machines and eco-safe solutions for 99.9% cleanliness.
            </Text>
          </View>

          {/* Feature 4 */}
          <View
            style={[
              styles.whyCard,
              {
                width: FEATURE_CARD_WIDTH,
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <View style={[styles.whyIconBox, { backgroundColor: 'rgba(6, 181, 212, 0.12)' }]}>
              <Ionicons name="time-outline" size={22} color={theme.colors.primary} />
            </View>
            <Text style={[styles.whyCardTitle, { color: theme.colors.textPrimary }]}>
              On-Time Service
            </Text>
            <Text style={[styles.whyCardDesc, { color: theme.colors.textSecondary }]}>
              Punctual, reliable and committed to your valuable time.
            </Text>
          </View>
        </View>
      </View>

      {/* ── Live Order Tracking Card ── */}
      <View style={{ paddingHorizontal: 16, marginTop: 14, marginBottom: 8 }}>
        <TouchableOpacity
          style={[
            styles.trackingCard,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
          activeOpacity={0.8}
          onPress={() => (navigation as any).navigate('Orders')}
        >
          <View style={[styles.trackingIconCircle, { backgroundColor: 'rgba(6, 181, 212, 0.12)' }]}>
            <Ionicons name="location" size={20} color={theme.colors.primary} />
          </View>
          <View style={{ flex: 1, marginLeft: 12, marginRight: 8 }}>
            <Text style={[styles.trackingTitle, { color: theme.colors.textPrimary }]}>
              Live Order Tracking
            </Text>
            <Text style={[styles.trackingSubtitle, { color: theme.colors.textSecondary }]}>
              Track your order in real-time from pickup to delivery.
            </Text>
          </View>
          <View style={[styles.trackingArrowBtn, { backgroundColor: theme.colors.primary }]}>
            <Ionicons name="chevron-forward" size={16} color="#FFFFFF" />
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );

  if (initialLoading && services.length === 0) {
    return (
      <ScreenWrapper edges={['top']}>
        <LocationTopBar
          branch={selectedBranch}
          onPressLocation={() => setBranchModalVisible(true)}
          onPressNotifications={() => navigation.navigate('Notifications')}
        />
        <CenteredLoader message="Loading services..." />
      </ScreenWrapper>
    );
  }

  return (
    <ScreenWrapper edges={['top']}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onScroll={handleMainScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: 100 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[theme.colors.primary]} />}
        showsVerticalScrollIndicator={false}
      >
        {/* ── [0] SCROLLABLE LOCATION + VISIT BRANCH (scrolls away together) ── */}
        <View>
          <LocationTopBar
            branch={selectedBranch}
            onPressLocation={() => setBranchModalVisible(true)}
            onPressNotifications={() => navigation.navigate('Notifications')}
          />
          {selectedBranch ? (
            <TouchableOpacity
              style={[
                styles.directionsBar,
                {
                  backgroundColor: theme.colors.surfaceVariant,
                  borderColor: theme.colors.border,
                  marginTop: 4,
                  marginBottom: 8,
                },
              ]}
              onPress={() => openDirections(selectedBranch)}
              activeOpacity={0.8}
            >
              <Ionicons name="navigate-circle-outline" size={18} color={theme.colors.primary} />
              <Text style={[styles.directionsBarText, { color: theme.colors.textPrimary }]}>
                Visit {selectedBranch.name} • Get Directions
              </Text>
              <Ionicons name="chevron-forward" size={16} color={theme.colors.textMuted} />
            </TouchableOpacity>
          ) : null}
        </View>
        {/* ── Closing Notice Banner ── */}
        {activeNotice ? (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => navigation.navigate('ClosingNotice', { notice: activeNotice })}
            style={[
              styles.noticeBanner,
              {
                backgroundColor: isDark ? 'rgba(245, 158, 11, 0.15)' : '#FEF3C7',
                borderColor: '#F59E0B',
              },
            ]}
          >
            <View style={styles.noticeBannerIcon}>
              <Ionicons name="megaphone" size={18} color="#D97706" />
            </View>
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text
                style={[styles.noticeBannerTitle, { color: isDark ? '#FBBF24' : '#B45309' }]}
                numberOfLines={1}
              >
                {activeNotice.title || 'Notice: Temporary Branch Closure'}
              </Text>
              <Text
                style={[styles.noticeBannerSub, { color: isDark ? '#FCD34D' : '#92400E' }]}
                numberOfLines={1}
              >
                {activeNotice.fromDate && activeNotice.toDate
                  ? `Closed: ${activeNotice.fromDate} to ${activeNotice.toDate}`
                  : activeNotice.toDate
                  ? `Closed until ${activeNotice.toDate}`
                  : 'Closure Notice'} • {activeNotice.branchName || 'All Outlets'}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color="#D97706" />
          </TouchableOpacity>
        ) : null}

        {/* ── Cart Discount Banners (Home Top Bar) ── */}
        {offerBanners && offerBanners.length > 0 ? (
          <View style={styles.offerBannersWrapper}>
            <ScrollView
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.offerBannersScroll}
             keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
              {offerBanners.map((b: any, idx: number) => (
                <TouchableOpacity
                  key={b._id || idx}
                  activeOpacity={0.9}
                  onPress={async () => {
                    await Clipboard.setStringAsync(b.code);
                    dispatch(
                      showToast({
                        type: 'success',
                        message: `Coupon "${b.code}" copied! Tap cart to apply.`,
                      })
                    );
                  }}
                  style={styles.offerBannerCard}
                >
                  <Image source={{ uri: b.imageUrl }} style={styles.offerBannerImg} resizeMode="cover" />
                  <LinearGradient
                    colors={['transparent', 'rgba(0,0,0,0.75)']}
                    style={styles.offerBannerOverlay}
                  />
                  <View style={styles.offerBannerContent}>
                    <View style={styles.offerBadgePill}>
                      <Ionicons name="pricetag" size={11} color="#FFF" />
                      <Text style={styles.offerBadgeCode}>{b.code}</Text>
                      <Text style={styles.offerBadgeDiscount}>
                        {b.value}{b.type === 'percentage' ? '% OFF' : '₹ OFF'}
                      </Text>
                    </View>
                    <Text style={styles.offerBannerTitle} numberOfLines={1}>
                      {b.title || 'Special Laundry Discount'}
                    </Text>
                    {b.description ? (
                      <Text style={styles.offerBannerSubtitle} numberOfLines={1}>
                        {b.description}
                      </Text>
                    ) : null}
                  </View>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {/* ── Services Section Header ── */}
        <View style={[styles.sectionHeader, { marginTop: selectedBranch ? 12 : 16 }]}>
          <View>
            <Text style={[theme.typography.h3, { color: theme.colors.textPrimary, fontWeight: '800' }]}>
              Our Services
            </Text>
            {Boolean(selectedService) ? (
              <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginTop: 2 }]}>
                Tap to switch • {availableItems.length} items
              </Text>
            ) : null}
          </View>
          <View style={styles.viewAllBtn}>
            <Text style={[styles.viewAllText, { color: theme.colors.textSecondary }]}>
              {services.length} services
            </Text>
          </View>
        </View>

        {/* ── When a service is selected: Show Dropdown Selector Card ── */}
        {selectedService ? (
          <View style={{ paddingHorizontal: 16, marginBottom: 4 }}>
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
              <View
                style={[
                  styles.serviceDropdownVisualBox,
                  { backgroundColor: getServiceVisual(selectedService.name).bg, overflow: 'hidden' },
                ]}
              >
                {selectedService.imageUrl || selectedService.image ? (
                  <Image
                    source={{ uri: selectedService.imageUrl || selectedService.image }}
                    style={{ width: '100%', height: '100%', borderRadius: 14 }}
                    resizeMode="cover"
                  />
                ) : (
                  <Ionicons
                    name={getServiceVisual(selectedService.name).icon}
                    size={24}
                    color={getServiceVisual(selectedService.name).color}
                  />
                )}
              </View>

              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
                  Selected Service
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginTop: 1 }}>
                  <Text style={[styles.selectedServiceName, { color: theme.colors.textPrimary }]}>
                    {selectedService.name}
                  </Text>
                  {Boolean(selectedService.discount && selectedService.discount > 0) ? (
                    <View style={[styles.itemDiscountBadge, { backgroundColor: theme.colors.successBg }]}>
                      <Text style={[styles.itemDiscountText, { color: theme.colors.success }]}>
                        {selectedService.discount}% OFF
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>

              {/* Right-pointed icon to return to all services */}
              <TouchableOpacity
                onPress={() => {
                  setSelectedService(null);
                  setServiceDropdownOpen(false);
                }}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                activeOpacity={0.75}
                style={[styles.dropdownIconCircle, { backgroundColor: theme.colors.primaryBg }]}
              >
                <Ionicons name="chevron-forward" size={18} color={theme.colors.primary} />
              </TouchableOpacity>
            </TouchableOpacity>

            {/* Expanded Dropdown Menu: List of all services to easily switch */}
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
                  const visual = getServiceVisual(s.name);
                  const hasDiscount = Boolean(s.discount && s.discount > 0);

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
                      }}
                      activeOpacity={0.7}
                    >
                      <View style={[styles.optionIconCircle, { backgroundColor: visual.bg, overflow: 'hidden' }]}>
                        {s.imageUrl || s.image ? (
                          <Image
                            source={{ uri: s.imageUrl || s.image }}
                            style={{ width: '100%', height: '100%', borderRadius: 10 }}
                            resizeMode="cover"
                          />
                        ) : (
                          <Ionicons name={visual.icon} size={18} color={visual.color} />
                        )}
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
                        {hasDiscount ? (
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
          /* When NO service is selected: Horizontal scrolling services grouped by category */
          <View>
            {categories.map((cat) => {
              const catServices = services.filter((s: any) => getServiceCategory(s) === cat);
              if (catServices.length === 0) return null;
              return (
                <View key={cat} style={{ marginTop: 12 }}>
                  <Text
                    style={[
                      theme.typography.label,
                      { color: theme.colors.textSecondary, paddingHorizontal: 16, marginBottom: 8 },
                    ]}
                  >
                    {cat}
                  </Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={[styles.servicesGridContainer, { flexWrap: 'nowrap', marginTop: 0, paddingBottom: 4 }]}
                   keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
                    {catServices.map((s: any) => {
                      const isSelected = selectedService?._id === s._id;
                      const visual = getServiceVisual(s.name, isDark);
                      const hasDiscount = Boolean(s.discount && s.discount > 0);

                      return (
                        <WaterServiceBox
                          key={s._id}
                          rippleColor={visual.color}
                          style={[
                            styles.serviceGridCard,
                            {
                              width: SERVICE_CARD_WIDTH,
                              backgroundColor: isSelected
                                ? (isDark ? 'rgba(6, 182, 212, 0.18)' : 'rgba(6, 182, 212, 0.12)')
                                : (isDark ? 'rgba(20, 24, 28, 0.62)' : 'rgba(255, 255, 255, 0.68)'),
                              borderColor: isSelected
                                ? theme.colors.primary
                                : (isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(6, 182, 212, 0.22)'),
                              borderWidth: isSelected ? 1.5 : 1,
                            },
                          ]}
                          onPress={() => {
                            setSelectedService(s);
                            setServiceDropdownOpen(false);
                          }}
                        >
                          {hasDiscount ? (
                            <View style={[styles.gridDiscountBadge, { backgroundColor: theme.colors.successBg }]}>
                              <Text style={[styles.gridDiscountText, { color: theme.colors.success }]}>
                                {s.discount}%
                              </Text>
                            </View>
                          ) : null}

                          <View style={[styles.gridIconCircle, { backgroundColor: visual.bg, overflow: 'hidden' }]}>
                            {s.imageUrl || s.image ? (
                              <Image
                                source={{ uri: s.imageUrl || s.image }}
                                style={{ width: '100%', height: '100%', borderRadius: 24 }}
                                resizeMode="cover"
                              />
                            ) : (
                              <Ionicons name={visual.icon} size={30} color={visual.color} />
                            )}
                          </View>

                          <View style={styles.serviceTextGroup}>
                            <Text
                              style={[
                                styles.gridServiceName,
                                {
                                  color: isSelected ? theme.colors.primary : theme.colors.textPrimary,
                                  fontWeight: '700',
                                },
                              ]}
                              numberOfLines={2}
                            >
                              {s.name}
                            </Text>
                          </View>
                        </WaterServiceBox>
                      );
                    })}
                  </ScrollView>
                </View>
              );
            })}
          </View>
        )}

        {/* ── Items Available for Selected Service (shown once any service selected) ── */}
        {Boolean(selectedService) ? (
          <View style={{ marginTop: 22, paddingHorizontal: 16 }}>
            <View style={styles.itemsHeaderRow}>
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={[theme.typography.label, { color: theme.colors.textPrimary, fontWeight: '800' }]}>
                    {selectedService.name} Items ({availableItems.length})
                  </Text>
                  {Boolean(selectedService.discount && selectedService.discount > 0) ? (
                    <View style={[styles.itemDiscountBadge, { backgroundColor: theme.colors.successBg, marginLeft: 8 }]}>
                      <Text style={[styles.itemDiscountText, { color: theme.colors.success }]}>
                        {selectedService.discount}% OFF
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginTop: 2 }]}>
                  Prices for {selectedBranch?.name || 'selected branch'}
                </Text>
              </View>
            </View>

            {availableItems.length === 0 ? (
              <View style={[styles.emptyItemsBox, { backgroundColor: theme.colors.surface }]}>
                <Ionicons name="basket-outline" size={32} color={theme.colors.textMuted} />
                <Text style={[theme.typography.bodySmall, { color: theme.colors.textMuted, marginTop: 8 }]}>
                  No items listed for {selectedService.name} yet.
                </Text>
              </View>
            ) : (
              availableItems.map((item: any) => {
                const qty = getCartQuantity(item);
                const hasDiscount = item.discount > 0 && item.basePrice > item.price;

                return (
                  <Card key={item._id} style={styles.itemCard} padding="medium">
                    <View style={styles.itemRow}>
                      {/* Left: Item Info */}
                      <View style={{ flex: 1, marginRight: 12 }}>
                        <Text style={[styles.itemName, { color: theme.colors.textPrimary }]}>
                          {item.name}
                        </Text>
                        <View style={styles.priceRow}>
                          <Text style={[styles.finalPrice, { color: theme.colors.primary }]}>
                            {formatPrice(item.price)}
                          </Text>
                          {hasDiscount ? (
                            <Text style={[styles.strikethroughPrice, { color: theme.colors.textMuted }]}>
                              {formatPrice(item.basePrice)}
                            </Text>
                          ) : null}
                          {hasDiscount ? (
                            <View style={[styles.itemDiscountBadge, { backgroundColor: theme.colors.successBg }]}>
                              <Text style={[styles.itemDiscountText, { color: theme.colors.success }]}>
                                {item.discount}% OFF
                              </Text>
                            </View>
                          ) : null}
                        </View>
                      </View>

                      {/* Right: Stepper or ADD Button */}
                      {qty > 0 ? (
                        <View
                          style={[
                            styles.stepperContainer,
                            {
                              backgroundColor: theme.colors.primaryBg,
                              borderColor: theme.colors.primary,
                            },
                          ]}
                        >
                          <TouchableOpacity
                            onPress={() => handleUpdateQty(item, -1)}
                            style={styles.stepperBtn}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          >
                            <Ionicons name="remove" size={16} color={theme.colors.primary} />
                          </TouchableOpacity>
                          <Text style={[styles.stepperQtyText, { color: theme.colors.primary }]}>
                            {qty}
                          </Text>
                          <TouchableOpacity
                            onPress={() => handleUpdateQty(item, 1)}
                            style={styles.stepperBtn}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          >
                            <Ionicons name="add" size={16} color={theme.colors.primary} />
                          </TouchableOpacity>
                        </View>
                      ) : (
                        <TouchableOpacity
                          style={[
                            styles.addBtn,
                            {
                              backgroundColor: theme.colors.primaryBg,
                              borderColor: theme.colors.primary,
                            },
                          ]}
                          onPress={() => handleAddToCart(item)}
                          activeOpacity={0.8}
                        >
                          <Ionicons name="add" size={15} color={theme.colors.primary} />
                          <Text style={[styles.addBtnText, { color: theme.colors.primary }]}>
                            ADD
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                  </Card>
                );
              })
            )}
          </View>
        ) : null}

        {/* ── Highlights: Express Booking, Refer & Earn, Why Choose Us, Tracking (shown at end of page) ── */}
        {renderHighlights()}

      </ScrollView>

      {/* ── BRANCH & DELIVERY LOCATION SWITCHER MODAL (Matching Reference Image) ── */}
      <SlideUpModal
        visible={branchModalVisible}
        onClose={() => setBranchModalVisible(false)}
        height={Math.min(SCREEN_HEIGHT * 0.92, 760)}
        dragZoneHeight={0}
      >
        <View style={[styles.locationModalContainer, { backgroundColor: theme.colors.surface }]}>
          {/* 1. Header with Back Arrow and Search Input */}
          <View style={styles.locationModalHeader}>
            <TouchableOpacity
              onPress={() => setBranchModalVisible(false)}
              style={styles.locationModalBackBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="arrow-back" size={24} color={theme.colors.textPrimary} />
            </TouchableOpacity>

            <View
              style={[
                styles.locationSearchBox,
                {
                  backgroundColor: theme.colors.inputBg,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <TextInput
                style={[styles.locationSearchInput, { color: theme.colors.textPrimary }]}
                placeholder="Search for your delivery location"
                placeholderTextColor={theme.colors.placeholder}
                value={locationSearchQuery}
                onChangeText={setLocationSearchQuery}
                autoCorrect={false}
              />
              {Boolean(locationSearchQuery) ? (
                <TouchableOpacity onPress={() => setLocationSearchQuery('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                  <Ionicons name="close-circle" size={18} color={theme.colors.textMuted} />
                </TouchableOpacity>
              ) : (
                <Ionicons name="search-outline" size={20} color={theme.colors.placeholder} />
              )}
            </View>
          </View>

          {/* 2. Blue Exact Location Banner ("Use current location") */}
          <View style={[styles.currentLocationBanner, { backgroundColor: isDark ? theme.colors.surfaceElevated : '#0284C7' }]}>
            <View style={styles.currentLocationPinCircle}>
              <Ionicons name="location-sharp" size={18} color="#FFFFFF" />
            </View>

            <Text style={styles.currentLocationBannerText} numberOfLines={2}>
              Give us your exact location for seamless delivery
            </Text>

            <TouchableOpacity
              style={styles.useCurrentLocationBtn}
              onPress={handleUseCurrentLocation}
              disabled={locating}
              activeOpacity={0.8}
            >
              {locating ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.useCurrentLocationBtnText}>Use current location</Text>
              )}
            </TouchableOpacity>
          </View>

          {/* Scrollable Content: Saved Addresses & Branches List */}
          <ScrollView style={{ flex: 1 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
            {/* 3. Saved Addresses Section */}
            {savedAddresses.length > 0 && !locationSearchQuery ? (
              <View style={styles.modalSection}>
                <Text style={[styles.modalSectionTitle, { color: theme.colors.textPrimary }]}>
                  Saved Addresses
                </Text>

                {displayedAddresses.map((addr) => {
                  const distStr = formatAddressDistance(addr);
                  const isHome = addr.label?.toLowerCase().includes('home');
                  const isWork = addr.label?.toLowerCase().includes('work');
                  const iconName = isHome ? 'home-outline' : isWork ? 'briefcase-outline' : 'location-outline';

                  return (
                    <TouchableOpacity
                      key={addr._id}
                      style={[styles.addressItemRow, { borderBottomColor: theme.colors.divider }]}
                      onPress={() => handleSelectSavedAddress(addr)}
                      activeOpacity={0.7}
                    >
                      <View style={styles.itemLeftCol}>
                        <Ionicons name={iconName} size={22} color={theme.colors.textSecondary} />
                        {Boolean(distStr) && (
                          <Text style={[styles.itemDistanceText, { color: theme.colors.textMuted }]}>
                            {distStr}
                          </Text>
                        )}
                      </View>

                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text style={[styles.itemTitle, { color: theme.colors.textPrimary }]}>
                          {addr.label || 'Saved Location'}
                        </Text>
                        <Text
                          style={[styles.itemSubtitle, { color: theme.colors.textSecondary }]}
                          numberOfLines={2}
                        >
                          {addr.addressLine1}
                          {addr.city ? `, ${addr.city}` : ''}
                          {addr.pincode ? ` - ${addr.pincode}` : ''}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}

                {savedAddresses.length > 3 && (
                  <TouchableOpacity
                    onPress={() => setShowAllAddresses((prev) => !prev)}
                    style={styles.viewMoreRow}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.viewMoreText, { color: theme.colors.primary }]}>
                      {showAllAddresses ? 'View Less' : 'View More'}
                    </Text>
                    <Ionicons
                      name={showAllAddresses ? 'chevron-up' : 'chevron-down'}
                      size={14}
                      color={theme.colors.primary}
                      style={{ marginLeft: 4 }}
                    />
                  </TouchableOpacity>
                )}
              </View>
            ) : null}

            {/* Separator block between saved addresses and branches */}
            {savedAddresses.length > 0 && !locationSearchQuery ? (
              <View style={[styles.sectionDividerBlock, { backgroundColor: theme.colors.surfaceVariant }]} />
            ) : null}

            {/* 4. Recently Searched / Available Outlets Section */}
            <View style={styles.modalSection}>
              <View style={styles.modalSectionHeaderRow}>
                <Text style={[styles.modalSectionTitle, { color: theme.colors.textPrimary }]}>
                  {locationSearchQuery ? 'Matching Outlets' : 'Recently Searched'}
                </Text>
                {Boolean(locationSearchQuery) && (
                  <TouchableOpacity onPress={() => setLocationSearchQuery('')}>
                    <Text style={[styles.clearText, { color: theme.colors.primary }]}>Clear</Text>
                  </TouchableOpacity>
                )}
              </View>

              {filteredBranches.length === 0 ? (
                <View style={{ padding: 24, alignItems: 'center' }}>
                  <Ionicons name="business-outline" size={32} color={theme.colors.textMuted} />
                  <Text style={[styles.emptyBranchesText, { color: theme.colors.textSecondary }]}>
                    No laundry outlets found matching "{locationSearchQuery}"
                  </Text>
                </View>
              ) : (
                filteredBranches.map((b) => {
                  const isCurrent = selectedBranch?._id === b._id;
                  const bLat = b.location?.coordinates?.[1] || 0;
                  const bLng = b.location?.coordinates?.[0] || 0;
                  const distanceStr = formatDistance(
                    userLocation.latitude,
                    userLocation.longitude,
                    bLat,
                    bLng
                  );

                  return (
                    <TouchableOpacity
                      key={b._id}
                      style={[
                        styles.addressItemRow,
                        {
                          borderBottomColor: theme.colors.divider,
                          backgroundColor: isCurrent ? theme.colors.primaryBg : 'transparent',
                        },
                      ]}
                      onPress={() => {
                        setSelectedBranch(b);
                        setBranchModalVisible(false);
                        dispatch(
                          showToast({
                            type: 'info',
                            message: `Switched to ${b.name}`,
                          })
                        );
                      }}
                      activeOpacity={0.7}
                    >
                      <View style={styles.itemLeftCol}>
                        <Ionicons
                          name={locationSearchQuery ? 'location-outline' : 'time-outline'}
                          size={20}
                          color={theme.colors.textSecondary}
                        />
                        <Text style={[styles.itemDistanceText, { color: theme.colors.textMuted }]}>
                          {distanceStr}
                        </Text>
                      </View>

                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                          <Text
                            style={[
                              styles.itemTitle,
                              {
                                color: isCurrent ? theme.colors.primary : theme.colors.textPrimary,
                                fontWeight: isCurrent ? '800' : '700',
                              },
                            ]}
                          >
                            {b.name}
                          </Text>
                          {Boolean(b.isLive) && (
                            <View style={styles.liveBadge}>
                              <View style={styles.liveDot} />
                              <Text style={styles.liveText}>Live</Text>
                            </View>
                          )}
                        </View>
                        <Text
                          style={[styles.itemSubtitle, { color: theme.colors.textSecondary }]}
                          numberOfLines={2}
                        >
                          {b.addressLine}, {b.city}
                        </Text>
                      </View>

                      {isCurrent ? (
                        <Ionicons name="checkmark-circle" size={22} color={theme.colors.primary} />
                      ) : (
                        <Ionicons name="chevron-forward" size={16} color={theme.colors.textMuted} />
                      )}
                    </TouchableOpacity>
                  );
                })
              )}
            </View>
          </ScrollView>
        </View>
      </SlideUpModal>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  // Top Location Header Bar (matching user reference screenshot)
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  locationBlock: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    marginRight: 12,
  },
  pinIcon: {
    marginRight: 8,
  },
  branchNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  branchNameText: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  branchAddressText: {
    fontSize: 12,
    marginTop: 2,
    fontWeight: '500',
  },
  rightActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconCircleBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Hero Card
  heroCard: {
    borderRadius: 18,
    padding: 16,
    overflow: 'hidden',
    shadowColor: '#06B5D4',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 3,
  },
  heroContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  heroEmblem: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  heroSubtitle: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.88)',
    marginTop: 3,
    lineHeight: 16,
  },

  // Section Header
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    marginTop: 20,
    marginBottom: 10,
  },
  activeServiceTag: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  activeServiceTagText: {
    fontSize: 12,
    fontWeight: '700',
  },
  viewAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 4,
  },
  viewAllText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  viewAllArrowCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#06B5D4',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // 3-In-A-Row Services Grid (Tall portrait cards)
  servicesGridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    gap: 10,
    marginTop: 8,
  },
  serviceGridCard: {
    height: 120,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 8,
    paddingVertical: 12,
    position: 'relative',
  },
  gridIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stickySearchWrap: {
    paddingTop: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  catStrip: {
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 18,
  },
  catItem: {
    alignItems: 'center',
    minWidth: 58,
  },
  catIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catLabel: {
    fontSize: 11.5,
    marginTop: 5,
  },
  catActiveBar: {
    height: 2.5,
    width: '80%',
    borderRadius: 2,
    marginTop: 5,
  },
  serviceTextGroup: {
    alignItems: 'center',
    width: '100%',
    paddingHorizontal: 2,
  },
  gridServiceName: {
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 17,
  },
  gridServiceTagline: {
    fontSize: 10.5,
    textAlign: 'center',
    marginTop: 3,
    letterSpacing: 0.2,
  },
  gridDiscountBadge: {
    position: 'absolute',
    top: 6,
    right: 6,
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 6,
  },
  gridDiscountText: {
    fontSize: 9,
    fontWeight: '800',
  },
  gridSelectedBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Items
  itemsHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  emptyItemsBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    borderRadius: 16,
    marginTop: 8,
  },
  itemCard: {
    marginBottom: 10,
    borderRadius: 16,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  itemName: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 4,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  finalPrice: {
    fontSize: 15,
    fontWeight: '800',
  },
  strikethroughPrice: {
    fontSize: 12,
    textDecorationLine: 'line-through',
  },
  itemDiscountBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  itemDiscountText: {
    fontSize: 10,
    fontWeight: '800',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1.5,
  },
  addBtnText: {
    fontSize: 13,
    fontWeight: '800',
    marginLeft: 3,
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderRadius: 10,
    paddingHorizontal: 4,
    paddingVertical: 3,
  },
  stepperBtn: {
    width: 26,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperQtyText: {
    fontSize: 14,
    fontWeight: '800',
    minWidth: 22,
    textAlign: 'center',
  },

  // Express Booking Card
  expressCard: {
    borderRadius: 18,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  expressLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  timerEmblem: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  expressTitle: {
    fontSize: 16,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  expressHighlight: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  expressSubtitle: {
    fontSize: 11,
    marginTop: 2,
    lineHeight: 14,
  },
  bookNowPill: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 6,
  },
  bookNowText: {
    fontSize: 12,
    fontWeight: '800',
  },

  // Promo Cards (Refer & Earn / Need Help)
  promoCardsRow: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: 16,
    marginTop: 14,
  },
  promoCard: {
    flex: 1,
    borderRadius: 18,
    borderWidth: 1.2,
    padding: 14,
    minHeight: 145,
    justifyContent: 'space-between',
  },
  promoIconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promoTitle: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  promoDesc: {
    fontSize: 11,
    marginTop: 4,
    lineHeight: 15,
  },
  promoLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    gap: 2,
  },
  promoLinkText: {
    fontSize: 12,
    fontWeight: '700',
  },

  // Why Choose Section
  whySectionContainer: {
    marginTop: 24,
  },
  whySectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.8,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  whyGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    gap: 12,
  },
  whyCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    minHeight: 140,
  },
  whyIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  whyCardTitle: {
    fontSize: 13,
    fontWeight: '800',
    marginBottom: 4,
  },
  whyCardDesc: {
    fontSize: 11,
    lineHeight: 15,
  },

  // Live Tracking Card
  trackingCard: {
    borderRadius: 18,
    borderWidth: 1,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  trackingIconCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trackingTitle: {
    fontSize: 14,
    fontWeight: '800',
  },
  trackingSubtitle: {
    fontSize: 11,
    marginTop: 2,
    lineHeight: 15,
  },
  trackingArrowBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Directions Bar
  directionsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 18,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
  },
  directionsBarText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    marginLeft: 8,
  },

  // Location & Branch Switcher Modal (Matching Reference)
  locationModalContainer: {
    flex: 1,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
  },
  locationModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    gap: 12,
  },
  locationModalBackBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  locationSearchBox: {
    flex: 1,
    height: 44,
    borderRadius: 10,
    borderWidth: 1.2,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  locationSearchInput: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
    height: '100%',
  },
  currentLocationBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  currentLocationPinCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  currentLocationBannerText: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
    marginHorizontal: 12,
  },
  useCurrentLocationBtn: {
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: 'transparent',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 130,
  },
  useCurrentLocationBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  modalSection: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 8,
  },
  modalSectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  modalSectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 8,
  },
  clearText: {
    fontSize: 12,
    fontWeight: '700',
  },
  addressItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  itemLeftCol: {
    width: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemDistanceText: {
    fontSize: 10,
    fontWeight: '600',
    marginTop: 3,
    textAlign: 'center',
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  itemSubtitle: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16,
  },
  viewMoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
  },
  viewMoreText: {
    fontSize: 13,
    fontWeight: '700',
  },
  sectionDividerBlock: {
    height: 8,
    width: '100%',
  },
  emptyBranchesText: {
    fontSize: 13,
    marginTop: 8,
    textAlign: 'center',
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    marginLeft: 8,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
    marginRight: 4,
  },
  liveText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#15803D',
  },

  // Service Dropdown Selector
  serviceDropdownTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: 1.5,
    padding: 12,
  },
  serviceDropdownVisualBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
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
  optionIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdownOptionName: {
    fontSize: 14,
  },
  noticeBanner: {
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 4,
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  noticeBannerIcon: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(245, 158, 11, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeBannerTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  noticeBannerSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  offerBannersWrapper: {
    marginTop: 10,
    marginBottom: 4,
  },
  offerBannersScroll: {
    paddingHorizontal: 16,
    gap: 12,
  },
  offerBannerCard: {
    width: 280,
    height: 130,
    borderRadius: 14,
    overflow: 'hidden',
    position: 'relative',
    elevation: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
  },
  offerBannerImg: {
    width: '100%',
    height: '100%',
  },
  offerBannerOverlay: {
    ...StyleSheet.absoluteFill as any,
  },
  offerBannerContent: {
    position: 'absolute',
    bottom: 10,
    left: 12,
    right: 12,
  },
  offerBadgePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#10B981',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    marginBottom: 4,
    gap: 4,
  },
  offerBadgeCode: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  offerBadgeDiscount: {
    color: '#D1FAE5',
    fontSize: 10,
    fontWeight: '700',
  },
  offerBannerTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  offerBannerSubtitle: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 11,
    fontWeight: '500',
    marginTop: 1,
  },
});
