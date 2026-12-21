import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Modal,
  Image,
  Alert,
  KeyboardAvoidingView,
  Platform,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import * as Clipboard from 'expo-clipboard';
import { useDispatch } from 'react-redux';
import ScreenWrapper from '../../components/ui/ScreenWrapper';
import Header from '../../components/ui/Header';
import Card from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import Toggle from '../../components/ui/Toggle';
import EmptyState from '../../components/ui/EmptyState';
import FadeSlideIn from '../../animations/FadeSlideIn';
import { useTheme } from '../../theme/ThemeContext';
import { showToast } from '../../store/slices/uiSlice';
import {
  getOwnerOffers,
  createOwnerOffer,
  updateOwnerOffer,
  toggleOwnerOffer,
  deleteOwnerOffer,
  OfferData,
} from '../../api/offers';
import { getServices } from '../../api/owner';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { OwnerSettingsStackParamList } from '../../navigation/OwnerTabs';

type Props = NativeStackScreenProps<OwnerSettingsStackParamList, any>;

const CATEGORY_TABS = [
  { key: 'all', label: 'All Offers', icon: 'pricetags-outline' },
  { key: 'welcome', label: 'Welcome (New)', icon: 'gift-outline' },
  { key: 'cart', label: 'Cart Discounts', icon: 'cart-outline' },
  { key: 'product', label: 'Service Offers', icon: 'shirt-outline' },
] as const;

export default function OwnerOffersScreen({ navigation }: Props) {
  const { theme, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const dispatch = useDispatch();

  const [activeTab, setActiveTab] = useState<string>('all');
  const [offers, setOffers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [services, setServices] = useState<any[]>([]);

  // Modal / Builder state
  const [builderVisible, setBuilderVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [servicePickerVisible, setServicePickerVisible] = useState(false);

  // Form State
  const [formCategory, setFormCategory] = useState<'welcome' | 'cart' | 'product'>('cart');
  const [formCode, setFormCode] = useState('');
  const [formTitle, setFormTitle] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formType, setFormType] = useState<'percentage' | 'flat'>('percentage');
  const [formValue, setFormValue] = useState('');
  const [formMaxDiscount, setFormMaxDiscount] = useState('');
  const [formMinOrderAmount, setFormMinOrderAmount] = useState('');
  const [formFirstOrders, setFormFirstOrders] = useState('1');
  const [formServiceId, setFormServiceId] = useState('');
  const [formServiceName, setFormServiceName] = useState('');
  const [formImageUrl, setFormImageUrl] = useState('');
  const [formIsBannerOffer, setFormIsBannerOffer] = useState(false);
  const [formShowInOffers, setFormShowInOffers] = useState(true);

  const fetchOffers = useCallback(async (category = activeTab, silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await getOwnerOffers(category);
      if (res?.data?.offers) {
        setOffers(res.data.offers);
      }
    } catch {
      dispatch(showToast({ type: 'error', message: 'Failed to fetch offers' }));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeTab, dispatch]);

  const fetchServicesList = useCallback(async () => {
    try {
      const res = await getServices();
      if (res?.data) {
        const list = Array.isArray(res.data) ? res.data : res.data.services || [];
        setServices(list);
      }
    } catch {
      // Non-critical
    }
  }, []);

  useEffect(() => {
    fetchOffers(activeTab);
    fetchServicesList();
  }, [activeTab, fetchOffers, fetchServicesList]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchOffers(activeTab, true);
  };

  // Quick Templates
  const applyTemplate = (tmpl: 'welcome' | 'flat100' | 'festive' | 'service') => {
    if (tmpl === 'welcome') {
      setFormCategory('welcome');
      setFormCode('WELCOME50');
      setFormTitle('50% OFF on First Order');
      setFormDescription('Special welcome offer for new customers on their 1st booking');
      setFormType('percentage');
      setFormValue('50');
      setFormMaxDiscount('100');
      setFormMinOrderAmount('199');
      setFormFirstOrders('1');
      setFormImageUrl('');
      setFormServiceId('');
      setFormServiceName('');
    } else if (tmpl === 'flat100') {
      setFormCategory('cart');
      setFormCode('FLAT100');
      setFormTitle('Flat ₹100 OFF');
      setFormDescription('Flat ₹100 discount on laundry orders above ₹499');
      setFormType('flat');
      setFormValue('100');
      setFormMaxDiscount('');
      setFormMinOrderAmount('499');
      setFormImageUrl('');
      setFormServiceId('');
      setFormServiceName('');
    } else if (tmpl === 'festive') {
      setFormCategory('cart');
      setFormCode('FESTIVE20');
      setFormTitle('Festive Season Sale');
      setFormDescription('Get 20% OFF on all laundry orders above ₹299');
      setFormType('percentage');
      setFormValue('20');
      setFormMaxDiscount('150');
      setFormMinOrderAmount('299');
      setFormImageUrl('');
      setFormServiceId('');
      setFormServiceName('');
    } else if (tmpl === 'service') {
      setFormCategory('product');
      setFormCode('WASH25');
      setFormTitle('25% OFF on Washing');
      setFormDescription('Special discount applied directly to selected laundry service');
      setFormType('percentage');
      setFormValue('25');
      setFormMaxDiscount('');
      setFormMinOrderAmount('0');
      setFormImageUrl('');
      if (services.length > 0) {
        setFormServiceId(services[0]._id || services[0].id);
        setFormServiceName(services[0].name);
      }
    }
    setFormIsBannerOffer(false);
    setFormShowInOffers(true);
    setBuilderVisible(true);
  };

  // Image Picker for Cart Discounts
  const handlePickBanner = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        dispatch(showToast({ type: 'warning', message: 'Gallery permission is required to upload banner' }));
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [16, 9],
        quality: 0.7,
        base64: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const asset = result.assets[0];
        if (asset.base64) {
          setFormImageUrl(`data:image/jpeg;base64,${asset.base64}`);
        } else if (asset.uri) {
          setFormImageUrl(asset.uri);
        }
      }
    } catch {
      dispatch(showToast({ type: 'error', message: 'Failed to pick image' }));
    }
  };

  // Toggle Offer Active Status
  const handleToggle = async (offer: any, val: boolean) => {
    try {
      await toggleOwnerOffer(offer._id, val);
      setOffers((prev) =>
        prev.map((o) => (o._id === offer._id ? { ...o, isActive: val } : o))
      );
      dispatch(showToast({ type: 'success', message: `Offer ${offer.code} ${val ? 'activated' : 'paused'}` }));
    } catch (e: any) {
      dispatch(showToast({ type: 'error', message: e?.response?.data?.message || 'Failed to update offer' }));
    }
  };

  const handleToggleVisibility = async (offer: any) => {
    const nextVal = offer.showInOffers === false;
    try {
      await updateOwnerOffer(offer._id, { showInOffers: nextVal });
      setOffers((prev) =>
        prev.map((o) => (o._id === offer._id ? { ...o, showInOffers: nextVal } : o))
      );
      dispatch(
        showToast({
          type: 'success',
          message: nextVal
            ? `${offer.code} is now visible in customer offers`
            : `${offer.code} hidden from customer offers list`,
        })
      );
    } catch (e: any) {
      dispatch(showToast({ type: 'error', message: e?.response?.data?.message || 'Failed to update visibility' }));
    }
  };

  // Delete Offer
  const handleDelete = (offer: any) => {
    Alert.alert(
      'Delete Offer',
      `Are you sure you want to delete coupon "${offer.code}"? ${
        offer.category === 'product' ? 'This will also restore original service pricing.' : ''
      }`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteOwnerOffer(offer._id);
              setOffers((prev) => prev.filter((o) => o._id !== offer._id));
              dispatch(showToast({ type: 'success', message: `Offer ${offer.code} deleted` }));
            } catch (e: any) {
              dispatch(showToast({ type: 'error', message: e?.response?.data?.message || 'Failed to delete offer' }));
            }
          },
        },
      ]
    );
  };

  // Copy Code
  const handleCopyCode = async (code: string) => {
    await Clipboard.setStringAsync(code);
    dispatch(showToast({ type: 'info', message: `Copied "${code}" to clipboard` }));
  };

  // Save / Create Offer
  const handleSaveOffer = async () => {
    const code = formCode.trim().toUpperCase();
    if (!code) {
      dispatch(showToast({ type: 'warning', message: 'Coupon code is required' }));
      return;
    }
    const val = Number(formValue);
    if (!val || val <= 0) {
      dispatch(showToast({ type: 'warning', message: 'Valid discount value is required' }));
      return;
    }
    if (formType === 'percentage' && val > 100) {
      dispatch(showToast({ type: 'warning', message: 'Percentage cannot exceed 100%' }));
      return;
    }
    if (formCategory === 'product' && !formServiceId) {
      dispatch(showToast({ type: 'warning', message: 'Please select a service for product offer' }));
      return;
    }
    if (formIsBannerOffer && !formImageUrl) {
      dispatch(showToast({ type: 'warning', message: 'Please upload a banner image for Banner Offer' }));
      return;
    }

    try {
      setSaving(true);
      const payload: OfferData = {
        code,
        title: formTitle.trim() || `${val}${formType === 'percentage' ? '% OFF' : '₹ OFF'}`,
        description: formDescription.trim(),
        category: formCategory,
        type: formType,
        value: val,
        maxDiscount: formMaxDiscount ? Number(formMaxDiscount) : null,
        minOrderAmount: formMinOrderAmount ? Number(formMinOrderAmount) : 0,
        applicableFirstOrders: formCategory === 'welcome' ? Number(formFirstOrders) || 1 : undefined,
        serviceId: formCategory === 'product' ? formServiceId : null,
        serviceName: formCategory === 'product' ? formServiceName : null,
        imageUrl: formIsBannerOffer ? formImageUrl : null,
        isActive: true,
        isBannerOffer: formIsBannerOffer,
        showInOffers: formShowInOffers,
      };

      const res = await createOwnerOffer(payload);
      if (res?.data?.offer) {
        setOffers((prev) => [res.data.offer, ...prev]);
        setBuilderVisible(false);
        dispatch(
          showToast({
            type: 'success',
            message: `Offer ${code} created & broadcasted to customers!`,
          })
        );
      }
    } catch (e: any) {
      dispatch(showToast({ type: 'error', message: e?.response?.data?.message || 'Failed to create offer' }));
    } finally {
      setSaving(false);
    }
  };

  const filteredOffers = offers.filter((o) => {
    if (activeTab === 'all') return true;
    return o.category === activeTab;
  });

  const liveCount = offers.filter((o) => o.isActive).length;
  const totalUses = offers.reduce((sum, o) => sum + (Number(o.usageCount) || 0), 0);

  return (
    <ScreenWrapper edges={[]}>
      <Header
        title="Offers & Discounts"
        showBack
        onBack={() => navigation.goBack()}
      />

      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[theme.colors.primary]} />
        }
      >
        {/* ── Summary Stats Strip ── */}
        <View style={styles.statsRow}>
          <View style={[styles.statTile, { backgroundColor: theme.colors.surface, borderColor: theme.colors.borderLight }]}>
            <Text style={[styles.statValue, { color: theme.colors.textPrimary }]}>{offers.length}</Text>
            <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Total Offers</Text>
          </View>
          <View style={[styles.statTile, { backgroundColor: theme.colors.surface, borderColor: theme.colors.borderLight }]}>
            <Text style={[styles.statValue, { color: theme.colors.success }]}>{liveCount}</Text>
            <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Live Now</Text>
          </View>
          <View style={[styles.statTile, { backgroundColor: theme.colors.surface, borderColor: theme.colors.borderLight }]}>
            <Text style={[styles.statValue, { color: theme.colors.primary }]}>{totalUses}</Text>
            <Text style={[styles.statLabel, { color: theme.colors.textSecondary }]}>Redemptions</Text>
          </View>
        </View>

        {/* ── Quick Templates Section ── */}
        <View style={styles.section}>
          <Text style={[theme.typography.label, { color: theme.colors.textPrimary, marginBottom: 8 }]}>
            Quick Templates
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.templatesRow}>
            {[
              { key: 'welcome' as const, icon: 'gift' as const, color: '#3B82F6', bg: isDark ? '#1E293B' : '#EFF6FF', title: 'Welcome', sub: '50% OFF 1st' },
              { key: 'flat100' as const, icon: 'cash' as const, color: '#10B981', bg: isDark ? '#1E293B' : '#ECFDF5', title: 'Flat ₹100', sub: 'Min ₹499' },
              { key: 'festive' as const, icon: 'sparkles' as const, color: '#F59E0B', bg: isDark ? '#1E293B' : '#FEF3C7', title: 'Festive', sub: '20% OFF' },
              { key: 'service' as const, icon: 'shirt' as const, color: '#8B5CF6', bg: isDark ? '#1E293B' : '#F5F3FF', title: 'Service', sub: '25% OFF' },
            ].map((t) => (
              <TouchableOpacity
                key={t.key}
                activeOpacity={0.8}
                onPress={() => applyTemplate(t.key)}
                style={[styles.templateCard, { backgroundColor: t.bg, borderColor: t.color + '40' }]}
              >
                <View style={[styles.templateIconBox, { backgroundColor: t.color + '20' }]}>
                  <Ionicons name={t.icon} size={16} color={t.color} />
                </View>
                <Text style={[styles.templateTitle, { color: theme.colors.textPrimary }]}>{t.title}</Text>
                <Text style={[styles.templateSub, { color: t.color }]}>{t.sub}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* ── Category Filter Tabs ── */}
        <View style={styles.tabsWrapper}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsRow}>
            {CATEGORY_TABS.map((tab) => {
              const selected = activeTab === tab.key;
              const count = tab.key === 'all' ? offers.length : offers.filter((o) => o.category === tab.key).length;
              return (
                <TouchableOpacity
                  key={tab.key}
                  onPress={() => setActiveTab(tab.key)}
                  style={[
                    styles.tabButton,
                    {
                      backgroundColor: selected ? theme.colors.primary : theme.colors.surfaceVariant,
                      borderColor: selected ? theme.colors.primary : theme.colors.borderLight,
                    },
                  ]}
                >
                  <Ionicons
                    name={tab.icon as any}
                    size={14}
                    color={selected ? '#FFFFFF' : theme.colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.tabText,
                      {
                        color: selected ? '#FFFFFF' : theme.colors.textSecondary,
                        fontWeight: selected ? '700' : '500',
                      },
                    ]}
                  >
                    {tab.label} ({count})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* ── Offers List ── */}
        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
            <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginTop: 10 }]}>
              Loading offers...
            </Text>
          </View>
        ) : filteredOffers.length === 0 ? (
          <EmptyState
            icon="pricetag-outline"
            title="No offers found"
            description={
              activeTab === 'all'
                ? 'Create your first marketing offer to attract and retain laundry customers!'
                : `No active ${activeTab} offers. Tap Quick Templates or "+" below.`
            }
          />
        ) : (
          filteredOffers.map((offer, index) => {
            const isWelcome = offer.category === 'welcome';
            const isCart = offer.category === 'cart';
            const isProduct = offer.category === 'product';

            const badgeColor = isWelcome ? '#3B82F6' : isCart ? '#10B981' : '#8B5CF6';
            const badgeBg = isWelcome ? 'rgba(59, 130, 246, 0.12)' : isCart ? 'rgba(16, 185, 129, 0.12)' : 'rgba(139, 92, 246, 0.12)';
            const badgeLabel = isWelcome ? 'Welcome' : isCart ? 'Cart Discount' : 'Service Offer';
            const discountHero = offer.type === 'percentage' ? `${offer.value}% OFF` : `₹${offer.value} OFF`;

            return (
              <FadeSlideIn key={offer._id || index} delay={index * 40}>
                <Card
                  padding="medium"
                  style={[
                    styles.offerCard,
                    { borderLeftColor: badgeColor, opacity: offer.isActive ? 1 : 0.72 },
                  ]}
                >
                  {/* Top Bar: Category Badge & Controls */}
                  <View style={styles.cardHeader}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <View style={[styles.categoryBadge, { backgroundColor: badgeBg }]}>
                        <Ionicons
                          name={isWelcome ? 'gift' : isCart ? 'cart' : 'shirt'}
                          size={13}
                          color={badgeColor}
                        />
                        <Text style={[styles.categoryBadgeText, { color: badgeColor }]}>{badgeLabel}</Text>
                      </View>
                      {offer.isBannerOffer ? (
                        <View style={[styles.categoryBadge, { backgroundColor: 'rgba(245, 158, 11, 0.14)' }]}>
                          <Ionicons name="image-outline" size={12} color="#D97706" />
                          <Text style={[styles.categoryBadgeText, { color: '#D97706' }]}>Banner</Text>
                        </View>
                      ) : null}
                      {offer.showInOffers === false ? (
                        <View style={[styles.categoryBadge, { backgroundColor: theme.colors.surfaceVariant }]}>
                          <Ionicons name="eye-off-outline" size={12} color={theme.colors.textSecondary} />
                          <Text style={[styles.categoryBadgeText, { color: theme.colors.textSecondary }]}>Hidden</Text>
                        </View>
                      ) : null}
                    </View>

                    <View style={styles.cardControls}>
                      <TouchableOpacity
                        onPress={() => handleToggleVisibility(offer)}
                        style={styles.deleteIconBtn}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Ionicons
                          name={offer.showInOffers === false ? 'eye-off-outline' : 'eye-outline'}
                          size={18}
                          color={offer.showInOffers === false ? theme.colors.textMuted : theme.colors.primary}
                        />
                      </TouchableOpacity>
                      <Toggle
                        value={Boolean(offer.isActive)}
                        onValueChange={(val) => handleToggle(offer, val)}
                      />
                      <TouchableOpacity
                        onPress={() => handleDelete(offer)}
                        style={styles.deleteIconBtn}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Ionicons name="trash-outline" size={18} color={theme.colors.error} />
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Hero Row: Coupon Code + Discount Callout */}
                  <View style={styles.heroRow}>
                    <TouchableOpacity
                      onPress={() => handleCopyCode(offer.code)}
                      activeOpacity={0.7}
                      style={[styles.codePill, { borderColor: badgeColor, backgroundColor: badgeColor + '10' }]}
                    >
                      <Text style={[styles.codeText, { color: badgeColor }]}>{offer.code}</Text>
                      <Ionicons name="copy-outline" size={14} color={badgeColor} style={{ marginLeft: 6 }} />
                    </TouchableOpacity>

                    <Text style={[styles.discountHeroText, { color: theme.colors.textPrimary }]}>
                      {discountHero}
                    </Text>
                  </View>

                  {/* Title & Description */}
                  <View style={styles.cardMain}>
                    <Text style={[theme.typography.h4, { color: theme.colors.textPrimary }]}>
                      {offer.title || discountHero}
                    </Text>

                    {offer.description ? (
                      <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginTop: 3 }]}>
                        {offer.description}
                      </Text>
                    ) : null}
                  </View>

                  {/* Conditions Chips */}
                  <View style={styles.conditionsWrap}>
                    {offer.maxDiscount ? (
                      <View style={[styles.conditionChip, { backgroundColor: theme.colors.surfaceVariant }]}>
                        <Ionicons name="arrow-up-circle-outline" size={12} color={theme.colors.textSecondary} />
                        <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginLeft: 4 }]}>
                          Max ₹{offer.maxDiscount}
                        </Text>
                      </View>
                    ) : null}

                    {offer.minOrderAmount > 0 ? (
                      <View style={[styles.conditionChip, { backgroundColor: theme.colors.surfaceVariant }]}>
                        <Ionicons name="cart-outline" size={12} color={theme.colors.textSecondary} />
                        <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginLeft: 4 }]}>
                          Min ₹{offer.minOrderAmount}
                        </Text>
                      </View>
                    ) : null}

                    {isWelcome ? (
                      <View style={[styles.conditionChip, { backgroundColor: 'rgba(59, 130, 246, 0.12)' }]}>
                        <Ionicons name="person-add-outline" size={12} color="#3B82F6" />
                        <Text style={[theme.typography.caption, { color: '#3B82F6', marginLeft: 4 }]}>
                          First {offer.applicableFirstOrders || 1} order(s)
                        </Text>
                      </View>
                    ) : null}

                    {isProduct && offer.serviceName ? (
                      <View style={[styles.conditionChip, { backgroundColor: 'rgba(139, 92, 246, 0.12)' }]}>
                        <Ionicons name="shirt-outline" size={12} color="#8B5CF6" />
                        <Text style={[theme.typography.caption, { color: '#8B5CF6', marginLeft: 4 }]}>
                          {offer.serviceName}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  {/* Banner Preview if uploaded */}
                  {offer.imageUrl ? (
                    <View style={styles.bannerPreviewBox}>
                      <Image source={{ uri: offer.imageUrl }} style={styles.bannerPreviewImg} resizeMode="cover" />
                      <View style={styles.bannerTag}>
                        <Ionicons name="home-outline" size={11} color="#FFF" />
                        <Text style={styles.bannerTagText}>Home Banner</Text>
                      </View>
                    </View>
                  ) : null}

                  {/* Footer Stats */}
                  <View style={[styles.cardFooter, { borderTopColor: theme.colors.divider }]}>
                    <Text style={[theme.typography.caption, { color: theme.colors.textMuted }]}>
                      Used {offer.usageCount || 0} times
                    </Text>
                    <View style={styles.statusPill}>
                      <View
                        style={[
                          styles.statusDot,
                          { backgroundColor: offer.isActive ? theme.colors.success : theme.colors.textMuted },
                        ]}
                      />
                      <Text
                        style={[
                          theme.typography.caption,
                          { color: offer.isActive ? theme.colors.success : theme.colors.textMuted, fontWeight: '600' },
                        ]}
                      >
                        {offer.isActive ? 'Live' : 'Paused'}
                      </Text>
                    </View>
                  </View>
                </Card>
              </FadeSlideIn>
            );
          })
        )}
      </ScrollView>

      {/* Bottom-right FAB — consistent with other management screens */}
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => {
          setFormCode('');
          setFormTitle('');
          setFormDescription('');
          setFormValue('');
          setFormMaxDiscount('');
          setFormMinOrderAmount('');
          setFormImageUrl('');
          setFormIsBannerOffer(false);
          setFormShowInOffers(true);
          setBuilderVisible(true);
        }}
        style={[
          styles.fab,
          { backgroundColor: theme.colors.primary, bottom: 84 + insets.bottom, right: 24 },
          theme.shadows.primary as any,
        ]}
      >
        <Ionicons name="add" size={28} color="#FFF" />
      </TouchableOpacity>

      {/* ── Custom Offer Builder Modal ── */}
      <Modal
        visible={builderVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setBuilderVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalBackdrop}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={[styles.modalCard, { backgroundColor: theme.colors.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={[theme.typography.h3, { color: theme.colors.textPrimary }]}>
                Create New Offer
              </Text>
              <TouchableOpacity onPress={() => setBuilderVisible(false)}>
                <Ionicons name="close" size={24} color={theme.colors.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView
              showsVerticalScrollIndicator={false}
              keyboardDismissMode="on-drag"
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 20 }}
            >
              {/* 1. Category Selector */}
              <Text style={[theme.typography.labelSmall, { color: theme.colors.textSecondary, marginBottom: 8 }]}>
                1. Select Discount Category *
              </Text>
              <View style={styles.categoryPickerRow}>
                <TouchableOpacity
                  onPress={() => setFormCategory('welcome')}
                  style={[
                    styles.catChoiceBtn,
                    {
                      backgroundColor: formCategory === 'welcome' ? theme.colors.primary + '18' : theme.colors.surfaceVariant,
                      borderColor: formCategory === 'welcome' ? theme.colors.primary : theme.colors.borderLight,
                    },
                  ]}
                >
                  <Ionicons name="gift-outline" size={18} color={formCategory === 'welcome' ? theme.colors.primary : theme.colors.textSecondary} />
                  <Text style={[styles.catChoiceText, { color: formCategory === 'welcome' ? theme.colors.primary : theme.colors.textPrimary }]}>
                    Welcome Offer
                  </Text>
                  <Text style={[theme.typography.caption, { color: theme.colors.textMuted, fontSize: 10, textAlign: 'center' }]}>
                    New Customers
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setFormCategory('cart')}
                  style={[
                    styles.catChoiceBtn,
                    {
                      backgroundColor: formCategory === 'cart' ? theme.colors.primary + '18' : theme.colors.surfaceVariant,
                      borderColor: formCategory === 'cart' ? theme.colors.primary : theme.colors.borderLight,
                    },
                  ]}
                >
                  <Ionicons name="cart-outline" size={18} color={formCategory === 'cart' ? theme.colors.primary : theme.colors.textSecondary} />
                  <Text style={[styles.catChoiceText, { color: formCategory === 'cart' ? theme.colors.primary : theme.colors.textPrimary }]}>
                    Cart Discount
                  </Text>
                  <Text style={[theme.typography.caption, { color: theme.colors.textMuted, fontSize: 10, textAlign: 'center' }]}>
                    Order Min Subtotal
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setFormCategory('product')}
                  style={[
                    styles.catChoiceBtn,
                    {
                      backgroundColor: formCategory === 'product' ? theme.colors.primary + '18' : theme.colors.surfaceVariant,
                      borderColor: formCategory === 'product' ? theme.colors.primary : theme.colors.borderLight,
                    },
                  ]}
                >
                  <Ionicons name="shirt-outline" size={18} color={formCategory === 'product' ? theme.colors.primary : theme.colors.textSecondary} />
                  <Text style={[styles.catChoiceText, { color: formCategory === 'product' ? theme.colors.primary : theme.colors.textPrimary }]}>
                    Service Offer
                  </Text>
                  <Text style={[theme.typography.caption, { color: theme.colors.textMuted, fontSize: 10, textAlign: 'center' }]}>
                    Direct on Service
                  </Text>
                </TouchableOpacity>
              </View>

              {/* 2. Code & Title */}
              <View style={{ marginTop: 14 }}>
                <Input
                  label="Coupon Code *"
                  value={formCode}
                  onChangeText={(v) => setFormCode(v.toUpperCase())}
                  placeholder="e.g. WELCOME50, FLAT100"
                  icon="pricetag-outline"
                  autoCapitalize="characters"
                />

                <Input
                  label="Offer Title"
                  value={formTitle}
                  onChangeText={setFormTitle}
                  placeholder="e.g. 50% OFF on First Order"
                  icon="sparkles-outline"
                />

                <Input
                  label="Description / Marketing Note"
                  value={formDescription}
                  onChangeText={setFormDescription}
                  placeholder="e.g. Applicable on orders above ₹299"
                  icon="document-text-outline"
                />
              </View>

              {/* 3. Discount Type & Value */}
              <View style={[styles.formRow, { alignItems: 'flex-end' }]}>
                <View style={{ flex: 1, marginRight: 8, marginBottom: 16 }}>
                  <Text style={[theme.typography.labelSmall, { color: theme.colors.textSecondary, marginBottom: 6 }]}>
                    Discount Type
                  </Text>
                  <View style={styles.typeToggleRow}>
                    <TouchableOpacity
                      onPress={() => setFormType('percentage')}
                      style={[
                        styles.typePill,
                        {
                          backgroundColor: formType === 'percentage' ? theme.colors.primary : theme.colors.surfaceVariant,
                        },
                      ]}
                    >
                      <Text style={{ color: formType === 'percentage' ? '#FFF' : theme.colors.textPrimary, fontWeight: '600' }}>
                        % Percent
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setFormType('flat')}
                      style={[
                        styles.typePill,
                        {
                          backgroundColor: formType === 'flat' ? theme.colors.primary : theme.colors.surfaceVariant,
                        },
                      ]}
                    >
                      <Text style={{ color: formType === 'flat' ? '#FFF' : theme.colors.textPrimary, fontWeight: '600' }}>
                        ₹ Flat
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <View style={{ flex: 1, marginLeft: 8 }}>
                  <Input
                    label={formType === 'percentage' ? 'Discount % *' : 'Discount ₹ *'}
                    value={formValue}
                    onChangeText={setFormValue}
                    keyboardType="numeric"
                    placeholder={formType === 'percentage' ? 'e.g. 20' : 'e.g. 100'}
                    icon="calculator-outline"
                  />
                </View>
              </View>

              {/* 4. Thresholds */}
              <View style={styles.formRow}>
                {formType === 'percentage' && (
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Input
                      label="Max Cap (₹)"
                      value={formMaxDiscount}
                      onChangeText={setFormMaxDiscount}
                      keyboardType="numeric"
                      placeholder="e.g. 100"
                      icon="shield-outline"
                    />
                  </View>
                )}

                <View style={{ flex: 1, marginLeft: formType === 'percentage' ? 8 : 0 }}>
                  <Input
                    label="Min Order (₹)"
                    value={formMinOrderAmount}
                    onChangeText={setFormMinOrderAmount}
                    keyboardType="numeric"
                    placeholder="e.g. 299"
                    icon="cart-outline"
                  />
                </View>
              </View>

              {/* 5. Welcome: First N orders */}
              {formCategory === 'welcome' && (
                <View style={{ marginTop: 6 }}>
                  <Input
                    label="Valid For First N Orders *"
                    value={formFirstOrders}
                    onChangeText={setFormFirstOrders}
                    keyboardType="numeric"
                    placeholder="e.g. 1 or 3"
                    icon="people-outline"
                  />
                  <Text style={[theme.typography.caption, { color: theme.colors.textMuted, marginTop: -8, marginBottom: 12 }]}>
                    System automatically verifies customer's past completed orders to prevent abuse.
                  </Text>
                </View>
              )}

              {/* 6. Product: Service Selector */}
              {formCategory === 'product' && (
                <View style={{ marginTop: 6, marginBottom: 16 }}>
                  <Text style={[theme.typography.labelSmall, { color: theme.colors.textSecondary, marginBottom: 6 }]}>
                    Select Target Service *
                  </Text>
                  <TouchableOpacity
                    onPress={() => setServicePickerVisible(true)}
                    style={[
                      styles.serviceSelectBtn,
                      { backgroundColor: theme.colors.inputBg, borderColor: theme.colors.border },
                    ]}
                  >
                    <Ionicons name="shirt-outline" size={18} color={theme.colors.primary} />
                    <Text style={[styles.serviceSelectText, { color: formServiceName ? theme.colors.textPrimary : theme.colors.placeholder }]}>
                      {formServiceName || 'Tap to select service'}
                    </Text>
                    <Ionicons name="chevron-down" size={16} color={theme.colors.textMuted} />
                  </TouchableOpacity>
                  <Text style={[theme.typography.caption, { color: theme.colors.textMuted, marginTop: 4 }]}>
                    When active, automatically sets {formValue || 0}% discount on this service in your catalog!
                  </Text>
                </View>
              )}

              {/* 7. Banner Offer Toggle (before Show in Customer Offers) */}
              <View style={[styles.visibilityRow, { backgroundColor: theme.colors.surfaceVariant, borderColor: theme.colors.borderLight }]}>
                <View style={{ flex: 1, marginRight: 12 }}>
                  <Text style={[theme.typography.labelSmall, { color: theme.colors.textPrimary, fontWeight: '700' }]}>
                    Banner Offer
                  </Text>
                  <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginTop: 2 }]}>
                    Show this offer image in the Home page top banner
                  </Text>
                </View>
                <Toggle value={formIsBannerOffer} onValueChange={setFormIsBannerOffer} />
              </View>

              {/* Upload Banner Image (when Banner Offer is enabled) */}
              {formIsBannerOffer && (
                <View style={{ marginTop: 10, marginBottom: 6 }}>
                  <Text style={[theme.typography.labelSmall, { color: theme.colors.textSecondary, marginBottom: 6 }]}>
                    Upload Banner Image *
                  </Text>
                  {formImageUrl ? (
                    <View style={styles.bannerImgWrap}>
                      <Image source={{ uri: formImageUrl }} style={styles.bannerImgPreview} resizeMode="cover" />
                      <View style={styles.bannerBtnRow}>
                        <TouchableOpacity onPress={handlePickBanner} style={[styles.imgActionBtn, { backgroundColor: theme.colors.surfaceVariant }]}>
                          <Ionicons name="camera-outline" size={14} color={theme.colors.primary} />
                          <Text style={[theme.typography.caption, { color: theme.colors.primary, marginLeft: 4 }]}>Change</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => setFormImageUrl('')} style={[styles.imgActionBtn, { backgroundColor: theme.colors.errorBg }]}>
                          <Ionicons name="trash-outline" size={14} color={theme.colors.error} />
                          <Text style={[theme.typography.caption, { color: theme.colors.error, marginLeft: 4 }]}>Remove</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : (
                    <TouchableOpacity
                      onPress={handlePickBanner}
                      style={[styles.bannerUploadBtn, { backgroundColor: theme.colors.surfaceVariant, borderColor: theme.colors.border }]}
                    >
                      <Ionicons name="image-outline" size={28} color={theme.colors.primary} />
                      <Text style={[theme.typography.labelSmall, { color: theme.colors.primary, marginTop: 6 }]}>
                        Tap to Upload Banner Image
                      </Text>
                      <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginTop: 2 }]}>
                        Appears on Customer Home Page Top Bar
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}

              {/* 8. Show in Customer Offers */}
              <View style={[styles.visibilityRow, { backgroundColor: theme.colors.surfaceVariant, borderColor: theme.colors.borderLight }]}>
                <View style={{ flex: 1, marginRight: 12 }}>
                  <Text style={[theme.typography.labelSmall, { color: theme.colors.textPrimary, fontWeight: '700' }]}>
                    Show in Customer Offers
                  </Text>
                  <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginTop: 2 }]}>
                    Off = hidden from list; usable only if customer types the code
                  </Text>
                </View>
                <Toggle value={formShowInOffers} onValueChange={setFormShowInOffers} />
              </View>

              {/* Action Buttons */}
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
                <Button
                  title="Cancel"
                  variant="outline"
                  onPress={() => setBuilderVisible(false)}
                  style={{ flex: 1 }}
                />
                <Button
                  title="Publish Offer"
                  onPress={handleSaveOffer}
                  loading={saving}
                  icon="paper-plane-outline"
                  style={{ flex: 1 }}
                />
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── Service Selector Modal ── */}
      <Modal
        visible={servicePickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setServicePickerVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalBackdrop}
          activeOpacity={1}
          onPress={() => setServicePickerVisible(false)}
        >
          <View style={[styles.pickerModalCard, { backgroundColor: theme.colors.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={[theme.typography.h4, { color: theme.colors.textPrimary }]}>Select Service</Text>
              <TouchableOpacity onPress={() => setServicePickerVisible(false)}>
                <Ionicons name="close" size={22} color={theme.colors.textMuted} />
              </TouchableOpacity>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {services.map((srv) => {
                const sId = srv._id || srv.id;
                const isSelected = formServiceId === sId;
                return (
                  <TouchableOpacity
                    key={sId}
                    onPress={() => {
                      setFormServiceId(sId);
                      setFormServiceName(srv.name);
                      setServicePickerVisible(false);
                    }}
                    style={[
                      styles.serviceOption,
                      {
                        backgroundColor: isSelected ? theme.colors.primary + '15' : 'transparent',
                        borderColor: isSelected ? theme.colors.primary : theme.colors.borderLight,
                      },
                    ]}
                  >
                    <Ionicons name="shirt-outline" size={18} color={isSelected ? theme.colors.primary : theme.colors.textSecondary} />
                    <Text style={[styles.serviceOptionText, { color: isSelected ? theme.colors.primary : theme.colors.textPrimary }]}>
                      {srv.name}
                    </Text>
                    {isSelected && <Ionicons name="checkmark-circle" size={18} color={theme.colors.primary} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    paddingBottom: 120,
  },
  fab: {
    position: 'absolute',
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
    elevation: 8,
  },
  center: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: {
    marginBottom: 14,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  statTile: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  templatesRow: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 2,
  },
  templateCard: {
    width: 104,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'flex-start',
  },
  templateIconBox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  templateTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  templateSub: {
    fontSize: 11,
    fontWeight: '700',
    marginTop: 1,
  },
  offerCard: {
    marginBottom: 14,
    borderLeftWidth: 4,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  discountHeroText: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  visibilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 6,
  },
  tabsWrapper: {
    marginBottom: 14,
  },
  tabsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  tabButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  tabText: {
    fontSize: 13,
    marginLeft: 6,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  categoryBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
  },
  categoryBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    marginLeft: 5,
  },
  cardControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  deleteIconBtn: {
    padding: 4,
  },
  cardMain: {
    marginBottom: 8,
  },
  codeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  codePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1.2,
    borderStyle: 'dashed',
  },
  codeText: {
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace',
    fontWeight: '800',
    fontSize: 15,
    letterSpacing: 1,
  },
  copyBtn: {
    padding: 4,
  },
  conditionsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginVertical: 8,
  },
  conditionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  bannerPreviewBox: {
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
    height: 100,
    marginVertical: 8,
  },
  bannerPreviewImg: {
    width: '100%',
    height: '100%',
  },
  bannerTag: {
    position: 'absolute',
    top: 6,
    left: 6,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  bannerTagText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '700',
    marginLeft: 4,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 10,
    marginTop: 4,
    borderTopWidth: 1,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  categoryPickerRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  catChoiceBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  catChoiceText: {
    fontSize: 12,
    fontWeight: '700',
    marginTop: 4,
    textAlign: 'center',
  },
  formRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  typeToggleRow: {
    flexDirection: 'row',
    height: 48,
    borderRadius: 8,
    overflow: 'hidden',
  },
  typePill: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  serviceSelectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  serviceSelectText: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
  },
  bannerUploadBtn: {
    height: 100,
    borderRadius: 10,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
  },
  bannerImgWrap: {
    borderRadius: 10,
    overflow: 'hidden',
  },
  bannerImgPreview: {
    width: '100%',
    height: 120,
    borderRadius: 10,
  },
  bannerBtnRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
    justifyContent: 'flex-end',
  },
  imgActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  pickerModalCard: {
    width: '90%',
    alignSelf: 'center',
    borderRadius: 16,
    padding: 20,
    maxHeight: '60%',
    marginBottom: 'auto',
    marginTop: 'auto',
  },
  serviceOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 8,
  },
  serviceOptionText: {
    flex: 1,
    marginLeft: 10,
    fontSize: 14,
    fontWeight: '600',
  },
});
