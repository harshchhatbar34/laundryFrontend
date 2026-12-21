import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  RefreshControl,
  StyleSheet,
  Modal,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import ScreenWrapper from '../../components/ui/ScreenWrapper';
import Header from '../../components/ui/Header';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import CenteredLoader from '../../components/ui/CenteredLoader';
import FadeSlideIn from '../../animations/FadeSlideIn';
import { useTheme } from '../../theme/ThemeContext';
import { respondToOrder, getOwnerOrders, getBranches } from '../../api/owner';
import { formatPrice, formatDate } from '../../utils/helpers';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { OwnerOrderStackParamList } from '../../navigation/OwnerTabs';

type Props = NativeStackScreenProps<OwnerOrderStackParamList, 'OwnerOrderList'>;

const STATUS_OPTIONS = [
  { label: 'All Statuses', value: 'all' },
  { label: 'Pending', value: 'pending' },
  { label: 'Accepted', value: 'accepted' },
  { label: 'Rejected', value: 'rejected' },
  { label: 'Pickup', value: 'pickup' },
  { label: 'Picked Up', value: 'picked_up' },
  { label: 'Processing', value: 'processing' },
  { label: 'Ready', value: 'ready' },
  { label: 'Out for Delivery', value: 'out_for_delivery' },
  { label: 'Failed Delivery', value: 'failed_delivery' },
  { label: 'Delivered', value: 'delivered' },
  { label: 'Completed', value: 'completed' },
  { label: 'Cancelled', value: 'cancelled' },
];

const PAYMENT_MODE_OPTIONS = [
  { label: 'All Payment Modes', value: 'all' },
  { label: 'Cash on Delivery', value: 'cash' },
  { label: 'Online UPI', value: 'upi' },
  { label: 'Wallet', value: 'wallet' },
];

const formatDateYMD = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export default function OwnerOrderListScreen({ navigation }: Props) {
  const { theme, isDark } = useTheme();
  const insets = useSafeAreaInsets();

  const [orders, setOrders] = useState<any[]>([]);
  const ordersRef = useRef(orders);
  ordersRef.current = orders;

  const [branches, setBranches] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [filtersCollapsed, setFiltersCollapsed] = useState(true);

  // Filter States (Draft vs Applied)
  const [draftFromDate, setDraftFromDate] = useState('');
  const [draftToDate, setDraftToDate] = useState('');
  const [draftStatus, setDraftStatus] = useState('all');
  const [draftBranch, setDraftBranch] = useState('all');
  const [draftPaymentMode, setDraftPaymentMode] = useState('all');
  const [activePreset, setActivePreset] = useState<'today' | 'yesterday' | 'last7' | 'month' | null>(null);

  const [appliedFromDate, setAppliedFromDate] = useState('');
  const [appliedToDate, setAppliedToDate] = useState('');
  const [appliedStatus, setAppliedStatus] = useState('all');
  const [appliedBranch, setAppliedBranch] = useState('all');
  const [appliedPaymentMode, setAppliedPaymentMode] = useState('all');

  // Modals
  const [pickerModalType, setPickerModalType] = useState<'from' | 'to' | 'status' | 'branch' | 'payment' | null>(null);
  const [tempDateInput, setTempDateInput] = useState('');

  // Rejection modal state
  const [rejectModalVisible, setRejectModalVisible] = useState(false);
  const [rejectOrderId, setRejectOrderId] = useState('');
  const [rejectReason, setRejectReason] = useState('');
  const [rejectLoading, setRejectLoading] = useState(false);

  // Fetch branches on mount
  useEffect(() => {
    (async () => {
      try {
        const res = await getBranches({ hideLoader: true });
        const list = Array.isArray(res?.data) ? res.data : res?.data?.branches || [];
        setBranches(list);
      } catch (e) {
        console.log('Failed to fetch branches in orders screen', e);
      }
    })();
  }, []);

  // Fetch orders from API
  const fetch = useCallback(async (isSilent = false) => {
    try {
      const params: any = { limit: 100 };
      if (appliedStatus !== 'all') params.status = appliedStatus;
      if (appliedBranch !== 'all') params.branchId = appliedBranch;
      if (appliedPaymentMode !== 'all') params.paymentMode = appliedPaymentMode;
      if (appliedFromDate) params.startDate = appliedFromDate;
      if (appliedToDate) params.endDate = appliedToDate;

      const r = await getOwnerOrders(params, isSilent ? { hideLoader: true } : { showLoader: true });
      if (r?.data) {
        setOrders(Array.isArray(r.data) ? r.data : r.data.orders || []);
      }
    } catch (e) {
      console.log('fetch owner orders error:', e);
    } finally {
      setInitialLoading(false);
    }
  }, [appliedStatus, appliedBranch, appliedPaymentMode, appliedFromDate, appliedToDate]);

  useFocusEffect(
    useCallback(() => {
      const hasData = ordersRef.current.length > 0;
      fetch(hasData);
      const interval = setInterval(() => fetch(true), 15000);
      return () => clearInterval(interval);
    }, [fetch])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await fetch(false);
    setRefreshing(false);
  };

  // Preset Date Buttons Handler
  const applyPreset = (preset: 'today' | 'yesterday' | 'last7' | 'month') => {
    const now = new Date();
    if (preset === 'today') {
      const d = formatDateYMD(now);
      setDraftFromDate(d);
      setDraftToDate(d);
    } else if (preset === 'yesterday') {
      const y = new Date(now);
      y.setDate(y.getDate() - 1);
      const d = formatDateYMD(y);
      setDraftFromDate(d);
      setDraftToDate(d);
    } else if (preset === 'last7') {
      const past = new Date(now);
      past.setDate(past.getDate() - 6);
      setDraftFromDate(formatDateYMD(past));
      setDraftToDate(formatDateYMD(now));
    } else if (preset === 'month') {
      const first = new Date(now.getFullYear(), now.getMonth(), 1);
      setDraftFromDate(formatDateYMD(first));
      setDraftToDate(formatDateYMD(now));
    }
    setActivePreset(preset);
  };

  // Apply Filter Action
  const handleApplyFilters = () => {
    setAppliedFromDate(draftFromDate);
    setAppliedToDate(draftToDate);
    setAppliedStatus(draftStatus);
    setAppliedBranch(draftBranch);
    setAppliedPaymentMode(draftPaymentMode);
  };

  // Reset Filter Action
  const handleResetFilters = () => {
    setDraftFromDate('');
    setDraftToDate('');
    setDraftStatus('all');
    setDraftBranch('all');
    setDraftPaymentMode('all');
    setActivePreset(null);

    setAppliedFromDate('');
    setAppliedToDate('');
    setAppliedStatus('all');
    setAppliedBranch('all');
    setAppliedPaymentMode('all');
  };

  // Open Date Modal
  const openDateModal = (type: 'from' | 'to') => {
    setTempDateInput(type === 'from' ? draftFromDate : draftToDate);
    setPickerModalType(type);
  };

  const handleSaveDateInput = () => {
    const trimmed = tempDateInput.trim();
    if (pickerModalType === 'from') {
      setDraftFromDate(trimmed);
    } else if (pickerModalType === 'to') {
      setDraftToDate(trimmed);
    }
    setActivePreset(null);
    setPickerModalType(null);
  };

  // Order Accept / Reject actions
  const handleRespond = async (id: string, action: string) => {
    if (action === 'reject') {
      setRejectOrderId(id);
      setRejectReason('');
      setRejectModalVisible(true);
    } else {
      await respondToOrder(id, 'accept');
      fetch(true);
    }
  };

  const handleConfirmReject = async () => {
    setRejectLoading(true);
    try {
      await respondToOrder(rejectOrderId, 'reject', rejectReason.trim() || undefined);
      setRejectModalVisible(false);
      fetch(true);
    } catch (e) {
      console.log(e);
    } finally {
      setRejectLoading(false);
    }
  };

  // Filtered Orders (client-side guarantee)
  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      // Status
      if (appliedStatus !== 'all') {
        if (appliedStatus === 'completed' && !['delivered', 'completed'].includes(o.status)) return false;
        if (appliedStatus !== 'completed' && o.status !== appliedStatus) return false;
      }
      // Branch
      if (appliedBranch !== 'all') {
        const bId = o.branch?._id || o.branch;
        if (bId !== appliedBranch) return false;
      }
      // Payment Mode
      if (appliedPaymentMode !== 'all') {
        const pm = (o.paymentMethod || 'cash').toLowerCase();
        if (pm !== appliedPaymentMode.toLowerCase()) return false;
      }
      // Date range
      if (appliedFromDate || appliedToDate) {
        if (!o.createdAt) return false;
        const oYMD = formatDateYMD(new Date(o.createdAt));
        if (appliedFromDate && oYMD < appliedFromDate) return false;
        if (appliedToDate && oYMD > appliedToDate) return false;
      }
      return true;
    });
  }, [orders, appliedStatus, appliedBranch, appliedPaymentMode, appliedFromDate, appliedToDate]);

  // Dynamic Revenue computation
  const { totalRevenue, totalOrdersCount, todayRevenue, todayOrdersCount } = useMemo(() => {
    const todayYMD = formatDateYMD(new Date());
    let totRev = 0;
    let totCount = 0;
    let todRev = 0;
    let todCount = 0;

    filteredOrders.forEach((o) => {
      const amt = Number(o.pricing?.total) || 0;
      totRev += amt;
      totCount += 1;

      if (o.createdAt) {
        const oYMD = formatDateYMD(new Date(o.createdAt));
        if (oYMD === todayYMD) {
          todRev += amt;
          todCount += 1;
        }
      }
    });

    return {
      totalRevenue: totRev,
      totalOrdersCount: totCount,
      todayRevenue: todRev,
      todayOrdersCount: todCount,
    };
  }, [filteredOrders]);

  // Group orders by creation date
  const groupedOrders = useMemo(() => {
    const groups: { [key: string]: { dateLabel: string; orders: any[] } } = {};
    filteredOrders.forEach((o) => {
      const d = new Date(o.createdAt || Date.now());
      const key = formatDateYMD(d);
      const label = d.toLocaleDateString('en-GB', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      });
      if (!groups[key]) {
        groups[key] = { dateLabel: label, orders: [] };
      }
      groups[key].orders.push(o);
    });
    return Object.entries(groups).map(([key, g]) => ({
      dateKey: key,
      dateLabel: g.dateLabel,
      orders: g.orders,
    }));
  }, [filteredOrders]);

  // Display labels
  const selectedStatusLabel = STATUS_OPTIONS.find((s) => s.value === draftStatus)?.label || 'All Statuses';
  const selectedPaymentLabel = PAYMENT_MODE_OPTIONS.find((p) => p.value === draftPaymentMode)?.label || 'All Payment Modes';
  const selectedBranchLabel = draftBranch === 'all'
    ? 'All Branches'
    : branches.find((b) => (b._id || b.id) === draftBranch)?.name || 'All Branches';

  // Render Header Component containing Filters + Revenue Cards
  const renderHeader = () => (
    <View style={styles.headerContainer}>
      {/* ── Collapsible ORDER FILTERS Header ───────────────────────── */}
      <TouchableOpacity
        activeOpacity={0.7}
        onPress={() => setFiltersCollapsed((prev) => !prev)}
        style={[
          styles.filtersToggleHeader,
          {
            backgroundColor: isDark ? theme.colors.surface : theme.colors.primaryBg,
            borderColor: theme.colors.border,
          },
        ]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Ionicons name="funnel-outline" size={17} color={theme.colors.primary} />
          <Text style={[theme.typography.label, { color: theme.colors.primary, marginLeft: 8, letterSpacing: 0.8 }]}>
            ORDER FILTERS
          </Text>
        </View>
        <Ionicons
          name={filtersCollapsed ? 'chevron-down' : 'chevron-up'}
          size={20}
          color={theme.colors.primary}
        />
      </TouchableOpacity>

      {/* ── Filter Form Panel ────────────────────────────────────────── */}
      {!filtersCollapsed && (
        <View
          style={[
            styles.filterBox,
            {
              backgroundColor: theme.colors.surface,
              borderColor: theme.colors.border,
            },
          ]}
        >
          {/* 1. From & 2. To Date Inputs */}
          <View style={styles.twoColRow}>
            {/* From */}
            <View style={{ flex: 1 }}>
              <Text style={[styles.inputLabel, { color: theme.colors.textSecondary }]}>1. From</Text>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => openDateModal('from')}
                style={[
                  styles.dropdownInput,
                  {
                    backgroundColor: isDark ? '#071923' : theme.colors.inputBg,
                    borderColor: draftFromDate ? theme.colors.primary : theme.colors.border,
                  },
                ]}
              >
                <Ionicons name="calendar-outline" size={18} color={draftFromDate ? theme.colors.primary : theme.colors.textMuted} />
                <Text
                  style={[
                    styles.dropdownText,
                    { color: draftFromDate ? theme.colors.textPrimary : theme.colors.textMuted },
                  ]}
                  numberOfLines={1}
                >
                  {draftFromDate || 'YYYY-MM-DD'}
                </Text>
                <Ionicons name="chevron-down" size={16} color={theme.colors.textMuted} />
              </TouchableOpacity>
            </View>

            {/* To */}
            <View style={{ flex: 1 }}>
              <Text style={[styles.inputLabel, { color: theme.colors.textSecondary }]}>2. To</Text>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => openDateModal('to')}
                style={[
                  styles.dropdownInput,
                  {
                    backgroundColor: isDark ? '#071923' : theme.colors.inputBg,
                    borderColor: draftToDate ? theme.colors.primary : theme.colors.border,
                  },
                ]}
              >
                <Ionicons name="flag-outline" size={18} color={draftToDate ? theme.colors.primary : theme.colors.textMuted} />
                <Text
                  style={[
                    styles.dropdownText,
                    { color: draftToDate ? theme.colors.textPrimary : theme.colors.textMuted },
                  ]}
                  numberOfLines={1}
                >
                  {draftToDate || 'YYYY-MM-DD'}
                </Text>
                <Ionicons name="chevron-down" size={16} color={theme.colors.textMuted} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Quick Date Presets Row */}
          <View style={styles.presetsRow}>
            {(['today', 'yesterday', 'last7', 'month'] as const).map((preset) => {
              const label =
                preset === 'today'
                  ? 'Today'
                  : preset === 'yesterday'
                  ? 'Yesterday'
                  : preset === 'last7'
                  ? 'Last 7 Days'
                  : 'This Month';
              const isSelected = activePreset === preset;
              return (
                <TouchableOpacity
                  key={preset}
                  activeOpacity={0.7}
                  onPress={() => applyPreset(preset)}
                  style={[
                    styles.presetPill,
                    {
                      backgroundColor: isSelected
                        ? theme.colors.primary
                        : isDark
                        ? '#071923'
                        : theme.colors.surfaceVariant,
                      borderColor: isSelected
                        ? theme.colors.primary
                        : isDark
                        ? '#1B3946'
                        : theme.colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      theme.typography.caption,
                      {
                        color: isSelected ? '#FFFFFF' : theme.colors.textSecondary,
                        fontWeight: isSelected ? '700' : '500',
                      },
                    ]}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* 3. Status & 4. Branch */}
          <View style={[styles.twoColRow, { marginTop: 12 }]}>
            {/* Status */}
            <View style={{ flex: 1 }}>
              <Text style={[styles.inputLabel, { color: theme.colors.textSecondary }]}>3. Status</Text>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setPickerModalType('status')}
                style={[
                  styles.dropdownInput,
                  {
                    backgroundColor: theme.colors.inputBg,
                    borderColor: draftStatus !== 'all' ? theme.colors.primary : theme.colors.inputBorder,
                  },
                ]}
              >
                <Ionicons name="layers-outline" size={18} color={theme.colors.primary} />
                <Text style={[styles.dropdownText, { color: theme.colors.textPrimary }]} numberOfLines={1}>
                  {selectedStatusLabel}
                </Text>
                <Ionicons name="chevron-down" size={16} color={theme.colors.textMuted} />
              </TouchableOpacity>
            </View>

            {/* Branch */}
            <View style={{ flex: 1 }}>
              <Text style={[styles.inputLabel, { color: theme.colors.textSecondary }]}>4. Branch</Text>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => setPickerModalType('branch')}
                style={[
                  styles.dropdownInput,
                  {
                    backgroundColor: theme.colors.inputBg,
                    borderColor: draftBranch !== 'all' ? theme.colors.primary : theme.colors.inputBorder,
                  },
                ]}
              >
                <Ionicons name="business-outline" size={18} color="#06B5D4" />
                <Text style={[styles.dropdownText, { color: theme.colors.textPrimary }]} numberOfLines={1}>
                  {selectedBranchLabel}
                </Text>
                <Ionicons name="chevron-down" size={16} color={theme.colors.textMuted} />
              </TouchableOpacity>
            </View>
          </View>

          {/* 5. Payment Mode (User explicitly asked: in place of type filter add payment mode filter) */}
          <View style={{ marginTop: 12 }}>
            <Text style={[styles.inputLabel, { color: theme.colors.textSecondary }]}>5. Payment Mode</Text>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => setPickerModalType('payment')}
              style={[
                styles.dropdownInput,
                {
                  backgroundColor: theme.colors.inputBg,
                  borderColor: draftPaymentMode !== 'all' ? theme.colors.primary : theme.colors.inputBorder,
                },
              ]}
            >
              <Ionicons name="card-outline" size={18} color="#22C55E" />
              <Text style={[styles.dropdownText, { color: theme.colors.textPrimary }]} numberOfLines={1}>
                {selectedPaymentLabel}
              </Text>
              <Ionicons name="chevron-down" size={16} color={theme.colors.textMuted} />
            </TouchableOpacity>
          </View>

          {/* Buttons: Reset & Apply Filters */}
          <View style={styles.actionBtnRow}>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={handleResetFilters}
              style={[
                styles.resetBtn,
                {
                  backgroundColor: theme.colors.surfaceVariant,
                  borderColor: theme.colors.borderLight,
                },
              ]}
            >
              <Ionicons name="refresh-outline" size={16} color={theme.colors.textSecondary} />
              <Text style={[theme.typography.labelSmall, { color: theme.colors.textSecondary, marginLeft: 6 }]}>
                Reset
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.8}
              onPress={handleApplyFilters}
              style={[styles.applyBtn, { backgroundColor: theme.colors.primary }]}
            >
              <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
              <Text style={[theme.typography.labelSmall, { color: '#FFFFFF', marginLeft: 6, fontWeight: '700' }]}>
                Apply Filters
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* ── Revenue Summary Cards (Dynamically Updated as per filter) ── */}
      <View style={styles.revenueCardsRow}>
        {/* Total Revenue */}
        <View
          style={[
            styles.revenueCard,
            {
              backgroundColor: theme.colors.card,
              borderColor: theme.colors.borderLight,
            },
          ]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
            <View style={[styles.revenueIconWrap, { backgroundColor: theme.colors.primaryBg }]}>
              <Ionicons name="cash-outline" size={18} color={theme.colors.primary} />
            </View>
            <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginLeft: 8, fontWeight: '600' }]}>
              Total Revenue
            </Text>
          </View>
          <Text style={[styles.revenueAmountText, { color: isDark ? theme.colors.primaryLight : theme.colors.textPrimary }]}>
            {formatPrice(totalRevenue)}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
            <Ionicons name="receipt-outline" size={12} color={theme.colors.textMuted} />
            <Text style={[theme.typography.caption, { color: theme.colors.textMuted, marginLeft: 4 }]}>
              {totalOrdersCount} {totalOrdersCount === 1 ? 'order' : 'orders'}
            </Text>
          </View>
        </View>

        {/* Today Revenue */}
        <View
          style={[
            styles.revenueCard,
            {
              backgroundColor: theme.colors.card,
              borderColor: theme.colors.borderLight,
            },
          ]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
            <View style={[styles.revenueIconWrap, { backgroundColor: 'rgba(56, 189, 248, 0.15)' }]}>
              <Ionicons name="calendar-outline" size={18} color="#38BDF8" />
            </View>
            <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginLeft: 8, fontWeight: '600' }]}>
              Today Revenue
            </Text>
          </View>
          <Text style={[styles.revenueAmountText, { color: '#38BDF8' }]}>
            {formatPrice(todayRevenue)}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 4 }}>
            <Ionicons name="receipt-outline" size={12} color={theme.colors.textMuted} />
            <Text style={[theme.typography.caption, { color: theme.colors.textMuted, marginLeft: 4 }]}>
              {todayOrdersCount} orders today
            </Text>
          </View>
        </View>
      </View>
    </View>
  );

  // Render a Single Group of Orders (grouped by date)
  const renderDateGroup = ({ item: group, index }: { item: { dateKey: string; dateLabel: string; orders: any[] }; index: number }) => (
    <FadeSlideIn delay={index * 50}>
      <View style={{ marginBottom: 16 }}>
        {/* Date Section Header Badge */}
        <View style={styles.groupHeaderRow}>
          <View
            style={[
              styles.dateHeaderBadge,
              {
                backgroundColor: isDark ? theme.colors.surface : theme.colors.primaryBg,
                borderColor: theme.colors.borderLight,
              },
            ]}
          >
            <Ionicons name="calendar" size={13} color={theme.colors.primary} />
            <Text style={[theme.typography.caption, { color: theme.colors.textPrimary, fontWeight: '700', marginLeft: 6 }]}>
              {group.dateLabel}
            </Text>
          </View>
          <View
            style={[
              styles.countPill,
              {
                backgroundColor: theme.colors.primaryBg,
                borderColor: theme.colors.borderLight,
              },
            ]}
          >
            <Text style={[theme.typography.caption, { color: theme.colors.primary, fontWeight: '600' }]}>
              {group.orders.length} {group.orders.length === 1 ? 'order' : 'orders'}
            </Text>
          </View>
        </View>

        {/* Orders in this date group */}
        {group.orders.map((order) => {
          const paymentTag =
            order.paymentMethod === 'upi'
              ? '📱 UPI'
              : order.paymentMethod === 'wallet'
              ? '👛 Wallet'
              : '💵 Cash';

          return (
            <TouchableOpacity
              key={order._id}
              activeOpacity={0.85}
              onPress={() => navigation.navigate('OwnerOrderDetail', { orderId: order._id })}
              style={[
                styles.orderCard,
                {
                  backgroundColor: theme.colors.card,
                  borderColor: theme.colors.borderLight,
                },
                theme.shadows.sm as any,
              ]}
            >
              {/* Card Header Row: Order Number, Payment Tag, Status Badge */}
              <View style={styles.orderCardHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 1, gap: 8 }}>
                  <Text style={[theme.typography.label, { color: theme.colors.textPrimary, fontWeight: '700' }]}>
                    {order.orderNumber || `#${order._id?.slice(-6)}`}
                  </Text>
                  <View style={[styles.paymentBadge, { backgroundColor: theme.colors.surfaceVariant }]}>
                    <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, fontSize: 11 }]}>
                      {paymentTag}
                    </Text>
                  </View>
                </View>
                <Badge status={order.status} size="small" />
              </View>

              {/* Customer & Branch Details */}
              <View style={{ marginTop: 8 }}>
                <Text style={[theme.typography.bodySmall, { color: theme.colors.textPrimary, fontWeight: '500' }]}>
                  {order.customer?.name || 'Customer'}
                  <Text style={{ color: theme.colors.textSecondary, fontWeight: '400' }}>
                    {' '}· {formatDate(order.createdAt)}
                  </Text>
                </Text>
                {Boolean(order.branch?.name) && (
                  <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginTop: 3 }]}>
                    📍 {order.branch?.name}
                  </Text>
                )}
                {Array.isArray(order.items) && order.items.length > 0 && (
                  <Text style={[theme.typography.caption, { color: theme.colors.textMuted, marginTop: 3 }]}>
                    👕 {order.items.length} {order.items.length === 1 ? 'item' : 'items'}
                    {order.items[0]?.service?.name ? ` · ${order.items[0].service.name}` : ''}
                  </Text>
                )}
              </View>

              {/* Footer: Price + Quick Actions */}
              <View style={[styles.orderCardFooter, { borderTopColor: theme.colors.divider }]}>
                <View>
                  <Text style={[theme.typography.caption, { color: theme.colors.textMuted }]}>Total Amount</Text>
                  <Text style={[theme.typography.priceSmall, { color: theme.colors.primary, fontWeight: '700' }]}>
                    {formatPrice(order.pricing?.total || 0)}
                  </Text>
                </View>

                {order.status === 'pending' ? (
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <Button
                      title="Accept"
                      onPress={() => handleRespond(order._id, 'accept')}
                      size="small"
                      fullWidth={false}
                    />
                    <Button
                      title="Reject"
                      onPress={() => handleRespond(order._id, 'reject')}
                      size="small"
                      variant="danger"
                      fullWidth={false}
                    />
                  </View>
                ) : (
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Text style={[theme.typography.caption, { color: theme.colors.textMuted, marginRight: 2 }]}>
                      Details
                    </Text>
                    <Ionicons name="chevron-forward" size={14} color={theme.colors.textMuted} />
                  </View>
                )}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </FadeSlideIn>
  );

  if (initialLoading && orders.length === 0) {
    return (
      <ScreenWrapper edges={[]}>
        <Header
          title="My Orders"
          showBack
          onBack={() => navigation.goBack()}
          rightIcon={filtersCollapsed ? 'funnel-outline' : 'funnel'}
          onRightPress={() => setFiltersCollapsed((prev) => !prev)}
        />
        <CenteredLoader message="Loading orders..." />
      </ScreenWrapper>
    );
  }

  return (
    <ScreenWrapper edges={[]}>
      {/* Screen Header with Filter Toggle Button */}
      <Header
        title="My Orders"
        showBack
        onBack={() => navigation.goBack()}
        rightIcon={filtersCollapsed ? 'funnel-outline' : 'funnel'}
        onRightPress={() => setFiltersCollapsed((prev) => !prev)}
      />

      {/* Main Orders FlatList with Collapsible Filter & Revenue Header */}
      <FlatList
        data={groupedOrders}
        renderItem={renderDateGroup}
        keyExtractor={(item) => item.dateKey}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        ListHeaderComponent={renderHeader}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100 + insets.bottom }}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[theme.colors.primary]} />
        }
        ListEmptyComponent={
          <EmptyState
            icon="receipt-outline"
            title="No orders found"
            description="Try adjusting your filters or date range"
          />
        }
      />

      {/* ── Date Picker Modal (From / To) ─────────────────────────── */}
      <Modal
        visible={pickerModalType === 'from' || pickerModalType === 'to'}
        transparent
        animationType="fade"
        onRequestClose={() => setPickerModalType(null)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={[styles.dialogModal, { backgroundColor: theme.colors.surface }]}>
            <View style={styles.dialogHeader}>
              <Text style={[theme.typography.h4, { color: theme.colors.textPrimary }]}>
                {pickerModalType === 'from' ? 'Select "From" Date' : 'Select "To" Date'}
              </Text>
              <TouchableOpacity onPress={() => setPickerModalType(null)}>
                <Ionicons name="close" size={22} color={theme.colors.textMuted} />
              </TouchableOpacity>
            </View>

            <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginBottom: 12 }]}>
              Enter or select a date in YYYY-MM-DD format:
            </Text>

            <TextInput
              style={[
                styles.dateTextInput,
                {
                  backgroundColor: theme.colors.inputBg,
                  borderColor: theme.colors.border,
                  color: theme.colors.textPrimary,
                },
              ]}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={theme.colors.placeholder}
              value={tempDateInput}
              onChangeText={setTempDateInput}
              keyboardType="numbers-and-punctuation"
              maxLength={10}
              autoFocus
            />

            {/* Quick shortcuts inside modal */}
            <View style={{ flexDirection: 'row', gap: 8, marginVertical: 12 }}>
              <TouchableOpacity
                onPress={() => setTempDateInput(formatDateYMD(new Date()))}
                style={[styles.modalQuickBtn, { backgroundColor: theme.colors.surfaceVariant }]}
              >
                <Text style={[theme.typography.caption, { color: theme.colors.textPrimary }]}>Today</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => {
                  const y = new Date();
                  y.setDate(y.getDate() - 1);
                  setTempDateInput(formatDateYMD(y));
                }}
                style={[styles.modalQuickBtn, { backgroundColor: theme.colors.surfaceVariant }]}
              >
                <Text style={[theme.typography.caption, { color: theme.colors.textPrimary }]}>Yesterday</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setTempDateInput('')}
                style={[styles.modalQuickBtn, { backgroundColor: theme.colors.surfaceVariant }]}
              >
                <Text style={[theme.typography.caption, { color: theme.colors.error }]}>Clear</Text>
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
              <Button
                title="Cancel"
                onPress={() => setPickerModalType(null)}
                variant="outline"
                style={{ flex: 1 }}
              />
              <Button
                title="Set Date"
                onPress={handleSaveDateInput}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── Dropdown Selection Modal (Status, Branch, Payment Mode) ─── */}
      <Modal
        visible={pickerModalType === 'status' || pickerModalType === 'branch' || pickerModalType === 'payment'}
        transparent
        animationType="slide"
        onRequestClose={() => setPickerModalType(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.bottomSheetModal, { backgroundColor: theme.colors.surface }]}>
            <View style={styles.dialogHeader}>
              <Text style={[theme.typography.h3, { color: theme.colors.textPrimary }]}>
                {pickerModalType === 'status'
                  ? 'Select Status'
                  : pickerModalType === 'branch'
                  ? 'Select Branch'
                  : 'Select Payment Mode'}
              </Text>
              <TouchableOpacity onPress={() => setPickerModalType(null)}>
                <Ionicons name="close" size={24} color={theme.colors.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 380 }} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
              {pickerModalType === 'status' &&
                STATUS_OPTIONS.map((opt) => {
                  const isSelected = draftStatus === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      activeOpacity={0.7}
                      onPress={() => {
                        setDraftStatus(opt.value);
                        setPickerModalType(null);
                      }}
                      style={[
                        styles.optionRow,
                        { borderBottomColor: theme.colors.divider },
                        isSelected && { backgroundColor: theme.colors.primaryBg },
                      ]}
                    >
                      <Text
                        style={[
                          theme.typography.body,
                          {
                            color: isSelected ? theme.colors.primary : theme.colors.textPrimary,
                            fontWeight: isSelected ? '700' : '400',
                          },
                        ]}
                      >
                        {opt.label}
                      </Text>
                      {isSelected && <Ionicons name="checkmark" size={20} color={theme.colors.primary} />}
                    </TouchableOpacity>
                  );
                })}

              {pickerModalType === 'branch' && [
                <TouchableOpacity
                  key="all"
                  activeOpacity={0.7}
                  onPress={() => {
                    setDraftBranch('all');
                    setPickerModalType(null);
                  }}
                  style={[
                    styles.optionRow,
                    { borderBottomColor: theme.colors.divider },
                    draftBranch === 'all' && { backgroundColor: theme.colors.primaryBg },
                  ]}
                >
                  <Text
                    style={[
                      theme.typography.body,
                      {
                        color: draftBranch === 'all' ? theme.colors.primary : theme.colors.textPrimary,
                        fontWeight: draftBranch === 'all' ? '700' : '400',
                      },
                    ]}
                  >
                    All Branches
                  </Text>
                  {draftBranch === 'all' && <Ionicons name="checkmark" size={20} color={theme.colors.primary} />}
                </TouchableOpacity>,
                ...branches.map((b) => {
                  const id = b._id || b.id;
                  const isSelected = draftBranch === id;
                  return (
                    <TouchableOpacity
                      key={id}
                      activeOpacity={0.7}
                      onPress={() => {
                        setDraftBranch(id);
                        setPickerModalType(null);
                      }}
                      style={[
                        styles.optionRow,
                        { borderBottomColor: theme.colors.divider },
                        isSelected && { backgroundColor: theme.colors.primaryBg },
                      ]}
                    >
                      <View>
                        <Text
                          style={[
                            theme.typography.body,
                            {
                              color: isSelected ? theme.colors.primary : theme.colors.textPrimary,
                              fontWeight: isSelected ? '700' : '400',
                            },
                          ]}
                        >
                          {b.name}
                        </Text>
                        {Boolean(b.city) && (
                          <Text style={[theme.typography.caption, { color: theme.colors.textMuted }]}>
                            {b.city}
                          </Text>
                        )}
                      </View>
                      {isSelected && <Ionicons name="checkmark" size={20} color={theme.colors.primary} />}
                    </TouchableOpacity>
                  );
                }),
              ]}

              {pickerModalType === 'payment' &&
                PAYMENT_MODE_OPTIONS.map((opt) => {
                  const isSelected = draftPaymentMode === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      activeOpacity={0.7}
                      onPress={() => {
                        setDraftPaymentMode(opt.value);
                        setPickerModalType(null);
                      }}
                      style={[
                        styles.optionRow,
                        { borderBottomColor: theme.colors.divider },
                        isSelected && { backgroundColor: theme.colors.primaryBg },
                      ]}
                    >
                      <Text
                        style={[
                          theme.typography.body,
                          {
                            color: isSelected ? theme.colors.primary : theme.colors.textPrimary,
                            fontWeight: isSelected ? '700' : '400',
                          },
                        ]}
                      >
                        {opt.label}
                      </Text>
                      {isSelected && <Ionicons name="checkmark" size={20} color={theme.colors.primary} />}
                    </TouchableOpacity>
                  );
                })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* ── Rejection Reason Modal ─────────────────────────────────── */}
      <Modal
        visible={rejectModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setRejectModalVisible(false)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={[styles.bottomSheetModal, { backgroundColor: theme.colors.surface }]}>
            <View style={styles.dialogHeader}>
              <View style={[styles.rejectIconBg, { backgroundColor: '#FEE2E2' }]}>
                <Ionicons name="close-circle" size={24} color="#EF4444" />
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={[theme.typography.h3, { color: theme.colors.textPrimary }]}>Reject Order</Text>
                <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginTop: 2 }]}>
                  The customer will be notified with your reason.
                </Text>
              </View>
              <TouchableOpacity onPress={() => setRejectModalVisible(false)}>
                <Ionicons name="close" size={22} color={theme.colors.textMuted} />
              </TouchableOpacity>
            </View>

            <Text style={[theme.typography.label, { color: theme.colors.textPrimary, marginBottom: 8, marginTop: 4 }]}>
              Reason for rejection <Text style={{ color: theme.colors.textMuted, fontWeight: '400' }}>(optional)</Text>
            </Text>
            <TextInput
              style={[
                styles.rejectInput,
                {
                  backgroundColor: theme.colors.surfaceVariant,
                  borderColor: theme.colors.borderLight,
                  color: theme.colors.textPrimary,
                },
              ]}
              placeholder="e.g. Out of service area, fully booked, item not accepted..."
              placeholderTextColor={theme.colors.textMuted}
              value={rejectReason}
              onChangeText={setRejectReason}
              multiline
              numberOfLines={3}
              maxLength={300}
              textAlignVertical="top"
            />
            <Text style={[theme.typography.caption, { color: theme.colors.textMuted, textAlign: 'right', marginBottom: 16 }]}>
              {rejectReason.length}/300
            </Text>

            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Button
                title="Cancel"
                onPress={() => setRejectModalVisible(false)}
                variant="outline"
                style={{ flex: 1 }}
              />
              <Button
                title="Confirm Reject"
                onPress={handleConfirmReject}
                variant="danger"
                loading={rejectLoading}
                icon="close-circle-outline"
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    paddingTop: 12,
    marginBottom: 8,
  },
  filtersToggleHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
  filterBox: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    marginBottom: 12,
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 10,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
  },
  dropdownInput: {
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    justifyContent: 'space-between',
  },
  dropdownText: {
    fontSize: 13,
    flex: 1,
    marginHorizontal: 8,
  },
  presetsRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 10,
    flexWrap: 'wrap',
  },
  presetPill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
  },
  actionBtnRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 16,
  },
  resetBtn: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyBtn: {
    flex: 1.6,
    height: 42,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  revenueCardsRow: {
    flexDirection: 'row',
    gap: 10,
    marginVertical: 8,
  },
  revenueCard: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
  },
  revenueIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  revenueAmountText: {
    fontSize: 19,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  groupHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 10,
  },
  dateHeaderBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
    borderWidth: 1,
  },
  countPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  orderCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    marginBottom: 10,
  },
  orderCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  paymentBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  orderCardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'flex-end',
  },
  dialogModal: {
    margin: 20,
    borderRadius: 20,
    padding: 20,
    marginBottom: 40,
  },
  dialogHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  dateTextInput: {
    height: 48,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 15,
  },
  modalQuickBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  bottomSheetModal: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 36,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
  },
  rejectIconBg: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rejectInput: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    minHeight: 90,
    fontSize: 14,
    marginBottom: 6,
  },
});
