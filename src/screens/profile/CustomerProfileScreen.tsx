// FreshWash — Customer Profile Screen
// Rich profile with hero banner, editable info, addresses, appearance, and logout

import React, { useState, useCallback } from 'react';
import {
  ScrollView,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Share,
  Linking,
  Modal,
} from 'react-native';
import { useSelector, useDispatch } from 'react-redux';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';

import { useTheme } from '../../theme/ThemeContext';
import { RootState } from '../../store';
import { logout, updateUser } from '../../store/slices/authSlice';
import { showToast } from '../../store/slices/uiSlice';
import { getProfile, updateProfile, getAddresses, getWallet } from '../../api/user';

import ScreenWrapper from '../../components/ui/ScreenWrapper';
import Header from '../../components/ui/Header';
import Card from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import FadeSlideIn from '../../animations/FadeSlideIn';
import LogoutModal from '../../components/LogoutModal';

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface Props {
  navigation: any;
}

interface Address {
  _id: string;
  addressLine1?: string;
  line1?: string;
  city?: string;
  [key: string]: any;
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

const AVATAR_COLORS = ['#06B5D4', '#38BDF8', '#A7F3D0', '#22C55E', '#0891B2'];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getAvatarColor(initials: string): string {
  const idx = (initials.charCodeAt(0) || 0) % AVATAR_COLORS.length;
  return AVATAR_COLORS[idx];
}

function formatDate(dateStr?: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function getYear(dateStr?: string): string {
  if (!dateStr) return '—';
  return new Date(dateStr).getFullYear().toString();
}

// ─────────────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────────────

interface InfoRowProps {
  icon: keyof typeof Ionicons.glyphMap;
  iconColor: string;
  label: string;
  value: string;
}

function InfoRow({ icon, iconColor, label, value }: InfoRowProps) {
  const { theme } = useTheme();
  return (
    <View style={styles.infoRow}>
      <View style={[styles.infoIconBg, { backgroundColor: iconColor + '18' }]}>
        <Ionicons name={icon} size={16} color={iconColor} />
      </View>
      <Text style={[styles.infoLabel, { color: theme.colors.textMuted }]} numberOfLines={1}>
        {label}
      </Text>
      <Text
        style={[theme.typography.bodySmall, styles.infoValue, { color: theme.colors.textPrimary }]}
        numberOfLines={2}
      >
        {value || '—'}
      </Text>
    </View>
  );
}

interface SectionHeaderProps {
  icon: keyof typeof Ionicons.glyphMap;
  iconBg: string;
  title: string;
  subtitle?: string;
  onEdit?: () => void;
  editActive?: boolean;
}

function SectionHeader({ icon, iconBg, title, subtitle, onEdit, editActive }: SectionHeaderProps) {
  const { theme } = useTheme();
  return (
    <View style={styles.sectionHeader}>
      <View style={[styles.sectionIconBox, { backgroundColor: iconBg }]}>
        <Ionicons name={icon} size={20} color="#FFFFFF" />
      </View>
      <View style={{ flex: 1, marginLeft: 12 }}>
        <Text style={[theme.typography.h4, { color: theme.colors.textPrimary }]}>{title}</Text>
        {subtitle ? (
          <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginTop: 2 }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {onEdit ? (
        <TouchableOpacity
          onPress={onEdit}
          style={[
            styles.editPill,
            {
              backgroundColor: editActive ? theme.colors.primary : theme.colors.primaryBg,
              borderColor: theme.colors.primary,
            },
          ]}
          activeOpacity={0.75}
        >
          <Ionicons
            name={editActive ? 'close-outline' : 'create-outline'}
            size={13}
            color={editActive ? '#fff' : theme.colors.primary}
          />
          <Text
            style={[
              styles.editPillText,
              { color: editActive ? '#fff' : theme.colors.primary },
            ]}
          >
            {editActive ? 'Cancel' : 'Edit'}
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Screen
// ─────────────────────────────────────────────────────────────────────────────

export default function CustomerProfileScreen({ navigation }: Props) {
  const { theme } = useTheme();
  const isDark = theme.mode === 'dark';
  const dispatch = useDispatch();
  const user = useSelector((s: RootState) => s.auth.user);

  // Personal info edit state
  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState(user?.name || '');
  const [editPhone, setEditPhone] = useState(user?.mobileNumber || '');
  const [saving, setSaving] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = React.useState(false);

  // Addresses
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [loadingAddr, setLoadingAddr] = useState(false);

  // Wallet & Referral
  const [walletBalance, setWalletBalance] = useState<number>(user?.walletBalance || 0);
  const [referralCode, setReferralCode] = useState<string>(user?.referralCode || '');
  const [transactions, setTransactions] = useState<any[]>([]);
  const [showWalletLogs, setShowWalletLogs] = useState(false);

  // Help & Support
  const [supportSettings, setSupportSettings] = useState<Record<string, string>>({});
  const [policyModal, setPolicyModal] = useState<{ title: string; body: string } | null>(null);

  // Load addresses & wallet whenever screen focuses — cache-first approach
  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      const fetchAddresses = async (silent = false) => {
        // Only show loading indicator on first load (no cached data yet)
        if (!silent) setLoadingAddr(true);
        try {
          const data = await getAddresses(silent ? { hideLoader: true } : undefined);
          if (!cancelled) {
            let list: Address[] = [];
            if (Array.isArray(data)) {
              list = data;
            } else if (data) {
              if (Array.isArray(data.addresses)) {
                list = data.addresses;
              } else if (Array.isArray(data.data)) {
                list = data.data;
              } else if (data.data && Array.isArray(data.data.addresses)) {
                list = data.data.addresses;
              }
            }
            setAddresses(list);
          }
        } catch {
          // silently ignore
        } finally {
          if (!cancelled && !silent) setLoadingAddr(false);
        }
      };

      const fetchWallet = async () => {
        try {
          const res = await getWallet();
          if (!cancelled && res?.data) {
            setWalletBalance(res.data.walletBalance ?? 0);
            if (res.data.referralCode) setReferralCode(res.data.referralCode);
            if (Array.isArray(res.data.transactions)) setTransactions(res.data.transactions);
          }
        } catch {
          // silently ignore
        }
      };

      // Cache-first: if addresses already loaded, fetch silently in background
      const isFirstLoad = addresses.length === 0;
      fetchAddresses(!isFirstLoad);
      fetchWallet();
      getProfile()
        .then((res) => {
          if (!cancelled && res?.data?.supportSettings) {
            setSupportSettings(res.data.supportSettings);
          }
        })
        .catch(() => {});
      return () => {
        cancelled = true;
      };
    }, [addresses.length])
  );

  const activeReferralCode = referralCode || user?.referralCode || (user?._id ? user._id.slice(-6).toUpperCase() : '');
  const referralLink = activeReferralCode ? `https://laundrywala.in/invite?ref=${activeReferralCode}` : '';

  const handleCopyReferral = async () => {
    if (!referralLink) return;
    try {
      await Clipboard.setStringAsync(referralLink);
      dispatch(showToast({ message: 'Referral link copied to clipboard!', type: 'success' }) as any);
    } catch {
      dispatch(showToast({ message: 'Failed to copy link.', type: 'error' }) as any);
    }
  };

  const handleShareReferral = async () => {
    if (!referralLink) return;
    try {
      await Share.share({
        title: 'Invite to LaundryWala',
        message: `Join LaundryWala and get ₹50 off on your first order! Use my referral link: ${referralLink}`,
        url: referralLink,
      });
    } catch {
      // User dismissed share sheet
    }
  };

  // ── Derived values ──────────────────────────────────────────────────────────

  const name = user?.name || 'Guest';
  const email = user?.email || '';
  const phone = user?.mobileNumber || '';
  const isActive = user?.isActive ?? true;
  const createdAt = user?.createdAt;

  const initials = getInitials(name);
  const avatarColor = getAvatarColor(initials);
  const heroGradient = theme.gradients.ocean as [string, string, ...string[]];

  // ── Handlers ────────────────────────────────────────────────────────────────

  const handleEditToggle = () => {
    if (!editing) {
      setEditName(user?.name || '');
      setEditPhone(user?.mobileNumber || '');
    }
    setEditing((v) => !v);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateProfile({ name: editName, mobileNumber: editPhone });
      dispatch(updateUser({ name: editName, mobileNumber: editPhone }));
      dispatch(showToast({ message: 'Profile updated successfully!', type: 'success' }) as any);
      setEditing(false);
    } catch (err: any) {
      dispatch(
        showToast({
          message: err?.response?.data?.message || 'Failed to update profile.',
          type: 'error',
        }) as any
      );
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    setShowLogoutModal(true);
  };


  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <ScreenWrapper edges={[]} statusBarStyle="light-content">
      {/* ── Single Scrollable Page ───────────────────────────────────────────── */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ backgroundColor: theme.colors.background, paddingBottom: 100 }}
        showsVerticalScrollIndicator={false}
       keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      {/* ── Hero Banner ─────────────────────────────────────────────────────── */}
      <LinearGradient
        colors={heroGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.hero}
      >
        {/* Avatar */}
        <View style={[styles.avatarRing, { borderColor: 'rgba(255, 255, 255, 0.4)' }]}>
          <View style={[styles.avatarCircle, { backgroundColor: avatarColor }]}>
            <Text style={styles.avatarInitials}>{initials}</Text>
          </View>
        </View>

        {/* Name + email */}
        <Text style={styles.heroName}>{name}</Text>
        <Text style={styles.heroEmail}>{email}</Text>

        {/* Role badge */}
        <View style={styles.roleBadge}>
          <Ionicons name="person-circle-outline" size={13} color="rgba(255,255,255,0.9)" />
          <Text style={styles.roleBadgeText}>Customer</Text>
        </View>

        {/* Quick Stats Strip */}
        <View style={styles.statsStrip}>
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{addresses.length}</Text>
            <Text style={styles.statLabel}>Addresses</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <View style={[styles.statusDot, { backgroundColor: isActive ? '#22C55E' : '#EF4444' }]} />
            <Text style={styles.statLabel}>{isActive ? 'Active' : 'Inactive'}</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Text style={styles.statValue}>{getYear(createdAt)}</Text>
            <Text style={styles.statLabel}>Member Since</Text>
          </View>
        </View>
      </LinearGradient>

      {/* ── Scrollable Content ───────────────────────────────────────────────── */}
      <View style={[styles.scrollContent, { backgroundColor: theme.colors.background }]}>
        {/* ── Personal Information Card ──────────────────────────────────────── */}
        <FadeSlideIn delay={0} style={styles.fadeSlide}>
          <Card variant="elevated" padding="none" style={styles.card}>
            <View style={styles.cardInner}>
              <SectionHeader
                icon="person-outline"
                iconBg={theme.colors.primary}
                title="Personal Information"
                subtitle="Your account details"
                onEdit={handleEditToggle}
                editActive={editing}
              />

              <View style={styles.divider} />

              {editing ? (
                <View style={styles.editForm}>
                  <Input
                    label="Full Name"
                    value={editName}
                    onChangeText={setEditName}
                    icon="person-outline"
                    autoCapitalize="words"
                  />
                  <Input
                    label="Phone Number"
                    value={editPhone}
                    onChangeText={setEditPhone}
                    icon="call-outline"
                    keyboardType="phone-pad"
                    autoCapitalize="none"
                  />
                  <Button
                    title="Save Changes"
                    onPress={handleSave}
                    loading={saving}
                    icon="checkmark-outline"
                    size="medium"
                  />
                </View>
              ) : (
                <View style={styles.infoList}>
                  <InfoRow
                    icon="person-outline"
                    iconColor={theme.colors.primary}
                    label="Name"
                    value={name}
                  />
                  <InfoRow
                    icon="mail-outline"
                    iconColor={theme.colors.info}
                    label="Email"
                    value={email}
                  />
                  <InfoRow
                    icon="call-outline"
                    iconColor={theme.colors.success}
                    label="Phone"
                    value={phone || 'Not provided'}
                  />
                  <InfoRow
                    icon="shield-checkmark-outline"
                    iconColor={isActive ? theme.colors.success : theme.colors.error}
                    label="Status"
                    value={isActive ? 'Active Account' : 'Inactive'}
                  />
                  <InfoRow
                    icon="calendar-outline"
                    iconColor={theme.colors.warning}
                    label="Member Since"
                    value={formatDate(createdAt)}
                  />
                </View>
              )}
            </View>
          </Card>
        </FadeSlideIn>

        {/* ── Wallet & Referral Program Card ──────────────────────────────── */}
        <FadeSlideIn delay={40} style={styles.fadeSlide}>
          <Card variant="elevated" padding="none" style={styles.card}>
            <View style={styles.cardInner}>
              <SectionHeader
                icon="wallet-outline"
                iconBg={theme.colors.primary}
                title="Wallet & Referral Credits"
                subtitle="Use credits to pay for orders"
              />

              <View style={styles.divider} />

              {/* Wallet Balance Hero Box */}
              <LinearGradient
                colors={(theme.gradients.ocean || ['#0284C7', '#0EA5E9', '#06B6D4']) as any}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.walletHeroBox}
              >
                <View>
                  <Text style={styles.walletHeroLabel}>Available Balance</Text>
                  <Text style={styles.walletHeroAmount}>₹{walletBalance}</Text>
                </View>
              </LinearGradient>

              {/* Referral Link Box */}
              {Boolean(referralLink) ? (
                <View style={[styles.referralBox, { backgroundColor: theme.colors.surfaceVariant || '#F8FAFC', borderColor: theme.colors.border }]}>
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, textTransform: 'uppercase', letterSpacing: 0.5, fontWeight: '700' }]}>
                      Your Referral Link
                    </Text>
                    <Text
                      style={[styles.referralLinkText, { color: theme.colors.primary }]}
                      numberOfLines={1}
                      ellipsizeMode="middle"
                    >
                      {referralLink}
                    </Text>
                  </View>
                  <View style={styles.referralBtnGroup}>
                    <TouchableOpacity
                      onPress={handleShareReferral}
                      style={styles.referralIconBtn}
                      hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
                      activeOpacity={0.7}
                      accessibilityLabel="Share referral link"
                    >
                      <Ionicons name="share-social-outline" size={20} color={theme.colors.primary} />
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleCopyReferral}
                      style={styles.referralIconBtn}
                      hitSlop={{ top: 8, bottom: 8, left: 6, right: 8 }}
                      activeOpacity={0.7}
                      accessibilityLabel="Copy referral link"
                    >
                      <Ionicons name="copy-outline" size={20} color={theme.colors.primary} />
                    </TouchableOpacity>
                  </View>
                </View>
              ) : null}

              {/* Referral Info Description */}
              <View style={[styles.infoCallout, { backgroundColor: theme.colors.surfaceVariant }]}>
                <Ionicons name="gift-outline" size={16} color={theme.colors.primary} style={{ marginTop: 2 }} />
                <Text style={[styles.infoCalloutText, { color: theme.colors.textSecondary }]}>
                  Share your referral link! When friends join, you get flat credits. Plus, earn 1% cashback on all their orders!
                </Text>
              </View>

              {/* Dropdown Toggle for Credit History */}
              <TouchableOpacity
                onPress={() => setShowWalletLogs((v) => !v)}
                style={[
                  styles.dropdownToggle,
                  { borderTopWidth: 1, borderTopColor: theme.colors.divider }
                ]}
                activeOpacity={0.7}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Ionicons name="receipt-outline" size={18} color={theme.colors.primary} />
                  <Text style={[styles.dropdownTitle, { color: theme.colors.textPrimary }]}>
                    Credit & Referral History
                  </Text>
                  {Boolean(transactions.length > 0) ? (
                    <View style={[styles.countBadge, { backgroundColor: theme.colors.primaryBg }]}>
                      <Text style={[styles.countBadgeText, { color: theme.colors.primary }]}>{transactions.length}</Text>
                    </View>
                  ) : null}
                </View>
                <Ionicons
                  name={showWalletLogs ? 'chevron-up' : 'chevron-down'}
                  size={18}
                  color={theme.colors.textSecondary}
                />
              </TouchableOpacity>

              {/* Collapsible Dropdown Content */}
              {Boolean(showWalletLogs) ? (
                <View style={styles.transactionsList}>
                  {transactions.length === 0 ? (
                    <View style={styles.emptyTransactions}>
                      <Text style={[theme.typography.caption, { color: theme.colors.textMuted }]}>
                        No credit activity yet. Share your referral link to earn credits!
                      </Text>
                    </View>
                  ) : (
                    transactions.map((tx, idx) => {
                      const isCredit = tx.type === 'credit';
                      const fromUserName = tx.fromUser?.name || tx.fromUser?.email;
                      let label = tx.description;
                      if (!label) {
                        if (tx.reason === 'referral_signup') {
                          label = fromUserName ? `Referral Bonus (from ${fromUserName})` : 'Referral Bonus';
                        } else if (tx.reason === 'referral_order_commission') {
                          label = fromUserName ? `1% Cashback (${fromUserName}'s order)` : '1% Order Cashback';
                        } else if (tx.reason === 'order_payment') {
                          label = 'Order Payment';
                        } else {
                          label = tx.reason;
                        }
                      }
                      return (
                        <View
                          key={tx._id || idx}
                          style={[
                            styles.txRow,
                            idx < transactions.length - 1 && { borderBottomWidth: 1, borderBottomColor: theme.colors.divider },
                          ]}
                        >
                          <View
                            style={[
                              styles.txIconBg,
                              { backgroundColor: isCredit ? 'rgba(34, 197, 94, 0.12)' : 'rgba(239, 68, 68, 0.12)' },
                            ]}
                          >
                            <Ionicons
                              name={isCredit ? 'arrow-down' : 'arrow-up'}
                              size={15}
                              color={isCredit ? '#22C55E' : '#EF4444'}
                            />
                          </View>
                          <View style={{ flex: 1, marginHorizontal: 10 }}>
                            <Text
                              style={[theme.typography.bodySmall, { color: theme.colors.textPrimary, fontWeight: '600' }]}
                              numberOfLines={1}
                            >
                              {label}
                            </Text>
                            {Boolean(fromUserName) ? (
                              <Text style={[theme.typography.caption, { color: theme.colors.primary, marginTop: 1, fontWeight: '600' }]}>
                                From: {fromUserName}
                              </Text>
                            ) : null}
                            <Text style={[styles.txDate, { color: theme.colors.textMuted }]}>
                              {formatDate(tx.createdAt)}
                            </Text>
                          </View>
                          <View style={{ alignItems: 'flex-end' }}>
                            <Text
                              style={[
                                theme.typography.bodySmall,
                                {
                                  fontWeight: '700',
                                  color: isCredit ? '#22C55E' : '#EF4444',
                                },
                              ]}
                            >
                              {isCredit ? `+₹${tx.amount}` : `-₹${tx.amount}`}
                            </Text>
                            {tx.balanceAfter != null ? (
                              <Text style={[styles.txDate, { color: theme.colors.textMuted, marginTop: 2 }]}>
                                Bal: ₹{tx.balanceAfter}
                              </Text>
                            ) : null}
                          </View>
                        </View>
                      );
                    })
                  )}
                </View>
              ) : null}
            </View>
          </Card>
        </FadeSlideIn>

        {/* ── My Addresses Card ──────────────────────────────────────────────── */}
        <FadeSlideIn delay={80} style={styles.fadeSlide}>
          <Card variant="elevated" padding="none" style={styles.card}>
            <View style={styles.cardInner}>
              <SectionHeader
                icon="location-outline"
                iconBg={theme.colors.primary}
                title="My Addresses"
                subtitle={
                  addresses.length > 0
                    ? `${addresses.length} saved address${addresses.length > 1 ? 'es' : ''}`
                    : 'No addresses saved'
                }
              />

              <View style={styles.divider} />

              {loadingAddr ? (
                <View style={styles.emptyState}>
                  <Ionicons name="reload-outline" size={32} color={theme.colors.textMuted} />
                  <Text style={[theme.typography.bodySmall, { color: theme.colors.textMuted, marginTop: 8 }]}>
                    Loading addresses…
                  </Text>
                </View>
              ) : addresses.length === 0 ? (
                <View style={styles.emptyState}>
                  <View style={[styles.emptyIconBg, { backgroundColor: theme.colors.primaryBg }]}>
                    <Ionicons name="location-outline" size={32} color={theme.colors.primary} />
                  </View>
                  <Text style={[theme.typography.bodySmall, { color: theme.colors.textSecondary, marginTop: 12, textAlign: 'center' }]}>
                    No saved addresses yet.{'\n'}Add one for faster ordering!
                  </Text>
                  <Button
                    title="Add Address"
                    onPress={() => navigation.navigate('AddAddress')}
                    icon="add-outline"
                    size="small"
                    style={{ marginTop: 16 }}
                    fullWidth={false}
                  />
                </View>
              ) : (
                <>
                  {addresses.slice(0, 3).map((addr, idx) => (
                    <View
                      key={addr._id || idx}
                      style={[
                        styles.addressRow,
                        idx < Math.min(addresses.length, 3) - 1 && {
                          borderBottomWidth: 1,
                          borderBottomColor: theme.colors.divider,
                        },
                      ]}
                    >
                      <View style={[styles.addrIconBg, { backgroundColor: 'rgba(6, 181, 212, 0.12)' }]}>
                        <Ionicons name="location" size={16} color={theme.colors.primary} />
                      </View>
                      <View style={{ flex: 1, marginLeft: 12 }}>
                        <Text
                          style={[theme.typography.bodySmall, { color: theme.colors.textPrimary, fontWeight: '600' }]}
                          numberOfLines={1}
                        >
                          {addr.addressLine1 || addr.line1 || addr.address || 'Address'}
                        </Text>
                        {addr.city ? (
                          <Text
                            style={[theme.typography.caption, { color: theme.colors.textSecondary, marginTop: 2 }]}
                            numberOfLines={1}
                          >
                            {addr.city}
                          </Text>
                        ) : null}
                      </View>
                      <Ionicons name="chevron-forward" size={16} color={theme.colors.textMuted} />
                    </View>
                  ))}

                  <View style={styles.addrActions}>
                    {addresses.length > 3 && (
                      <TouchableOpacity
                        onPress={() => navigation.navigate('AddressList')}
                        style={[styles.addrBtn, { borderColor: theme.colors.border }]}
                        activeOpacity={0.7}
                      >
                        <Ionicons name="list-outline" size={16} color={theme.colors.primary} />
                        <Text style={[styles.addrBtnText, { color: theme.colors.primary }]}>
                          View All ({addresses.length})
                        </Text>
                      </TouchableOpacity>
                    )}
                    <TouchableOpacity
                      onPress={() => navigation.navigate('AddAddress')}
                      style={[styles.addrBtn, { backgroundColor: theme.colors.primaryBg, borderColor: 'transparent' }]}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="add-circle-outline" size={16} color={theme.colors.primary} />
                      <Text style={[styles.addrBtnText, { color: theme.colors.primary }]}>Add Address</Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </View>
          </Card>
        </FadeSlideIn>

        {/* ── Help & Support ────────────────────────────────────────────────── */}
        <FadeSlideIn delay={200} style={styles.fadeSlide}>
          <Card padding="none" style={styles.card}>
            <View style={{ paddingHorizontal: 18, paddingVertical: 6 }}>
              {[
                {
                  icon: 'call-outline' as const,
                  color: '#06B6D4',
                  title: 'Call Customer Support',
                  subtitle: supportSettings.phone || 'Support phone not added yet',
                  onPress: () => {
                    if (!supportSettings.phone) {
                      dispatch(showToast({ type: 'info', message: 'Support phone not configured yet' }));
                      return;
                    }
                    Linking.openURL(`tel:${supportSettings.phone.replace(/\s+/g, '')}`);
                  },
                },
                {
                  icon: 'logo-whatsapp' as const,
                  color: '#22C55E',
                  title: 'WhatsApp Chat Support',
                  subtitle: 'Instant chat assistance for orders',
                  onPress: () => {
                    const num = (supportSettings.whatsapp || '').replace(/[^0-9]/g, '');
                    if (!num) {
                      dispatch(showToast({ type: 'info', message: 'WhatsApp support not configured yet' }));
                      return;
                    }
                    Linking.openURL(`https://wa.me/${num}`);
                  },
                },
                {
                  icon: 'mail-outline' as const,
                  color: '#38BDF8',
                  title: 'Email Support',
                  subtitle: supportSettings.email || 'Support email not added yet',
                  onPress: () => {
                    if (!supportSettings.email) {
                      dispatch(showToast({ type: 'info', message: 'Support email not configured yet' }));
                      return;
                    }
                    Linking.openURL(`mailto:${supportSettings.email}`);
                  },
                },
                {
                  icon: 'help-circle-outline' as const,
                  color: '#F59E0B',
                  title: 'Laundry FAQs',
                  subtitle: 'Common ordering & service questions',
                  onPress: () => setPolicyModal({
                    title: 'Laundry FAQs',
                    body: supportSettings.faqs || 'No FAQs added yet. Contact customer support for help with pickup, wash, or delivery.',
                  }),
                },
                {
                  icon: 'information-circle-outline' as const,
                  color: '#F59E0B',
                  title: 'About Us',
                  subtitle: 'Story, philosophy & laundry standards',
                  onPress: () => setPolicyModal({
                    title: 'About Us',
                    body: supportSettings.aboutUs || 'Fresh, hygienic, and reliable laundry & dry cleaning delivered to your doorstep.',
                  }),
                },
                {
                  icon: 'document-text-outline' as const,
                  color: '#38BDF8',
                  title: 'Terms & Conditions',
                  subtitle: 'Laundry ordering & service policies',
                  onPress: () => setPolicyModal({
                    title: 'Terms & Conditions',
                    body: supportSettings.termsAndConditions || 'Standard laundry care and delivery policies apply to all orders.',
                  }),
                },
                {
                  icon: 'shield-checkmark-outline' as const,
                  color: '#22C55E',
                  title: 'Privacy Policy',
                  subtitle: 'Data security & customer privacy',
                  onPress: () => setPolicyModal({
                    title: 'Privacy Policy',
                    body: supportSettings.privacyPolicy || 'Your personal details and addresses are used solely to fulfill your laundry orders.',
                  }),
                },
              ].map((row, idx) => (
                <TouchableOpacity
                  key={row.title}
                  onPress={row.onPress}
                  activeOpacity={0.7}
                  style={[
                    styles.supportRow,
                    idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.colors.divider },
                  ]}
                >
                  <View style={[styles.supportIconBox, { backgroundColor: `${row.color}18`, borderColor: `${row.color}30` }]}>
                    <Ionicons name={row.icon} size={18} color={row.color} />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={[theme.typography.label, { color: theme.colors.textPrimary }]}>{row.title}</Text>
                    <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginTop: 1 }]} numberOfLines={1}>
                      {row.subtitle}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={theme.colors.textMuted} />
                </TouchableOpacity>
              ))}
            </View>
          </Card>
        </FadeSlideIn>

        {/* ── Logout Button ──────────────────────────────────────────────────── */}
        <FadeSlideIn delay={240} style={styles.fadeSlide}>
          <Button
            title="Logout"
            onPress={handleLogout}
            variant="danger"
            icon="log-out-outline"
            iconPosition="left"
            size="large"
            fullWidth
          />
        </FadeSlideIn>


      </View>
      </ScrollView>
      <LogoutModal
        visible={showLogoutModal}
        onConfirm={() => {
          setShowLogoutModal(false);
          dispatch(logout() as any);
        }}
        onCancel={() => setShowLogoutModal(false)}
      />

      <Modal
        visible={Boolean(policyModal)}
        transparent
        animationType="slide"
        onRequestClose={() => setPolicyModal(null)}
      >
        <View style={styles.policyModalOverlay}>
          <View style={[styles.policyModalCard, { backgroundColor: theme.colors.surface }]}>
            <View style={styles.policyModalHeader}>
              <Text style={[theme.typography.h4, { color: theme.colors.textPrimary, flex: 1 }]}>
                {policyModal?.title}
              </Text>
              <TouchableOpacity onPress={() => setPolicyModal(null)} hitSlop={theme.hitSlop}>
                <Ionicons name="close" size={22} color={theme.colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 380 }} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
              <Text style={[theme.typography.body, { color: theme.colors.textSecondary, lineHeight: 22 }]}>
                {policyModal?.body}
              </Text>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </ScreenWrapper>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Styles
// ─────────────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  // Hero
  hero: {
    paddingTop: 56,
    paddingBottom: 28,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  avatarRing: {
    width: 92,
    height: 92,
    borderRadius: 46,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  avatarCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    fontSize: 30,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 1,
  },
  heroName: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  heroEmail: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 4,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 999,
    paddingVertical: 4,
    paddingHorizontal: 12,
    marginTop: 10,
    gap: 5,
  },
  roleBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.95)',
    letterSpacing: 0.5,
  },
  // Stats Strip
  statsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 20,
    marginTop: 20,
    width: '100%',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  statLabel: {
    fontSize: 11,
    color: 'rgba(255,255,255,0.75)',
    marginTop: 3,
  },
  statDivider: {
    width: 1,
    height: 32,
    backgroundColor: 'rgba(255,255,255,0.3)',
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  // Scroll
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
    gap: 14,
  },
  fadeSlide: {
    marginBottom: 0,
  },
  // Card
  card: {
    overflow: 'hidden',
  },
  cardInner: {
    padding: 16,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(148,163,184,0.15)',
    marginVertical: 14,
  },
  // Section Header
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingVertical: 5,
    paddingHorizontal: 11,
    borderWidth: 1,
    gap: 4,
  },
  editPillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  // Info Rows
  infoList: {
    gap: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  infoIconBg: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  infoLabel: {
    fontSize: 12,
    fontWeight: '500',
    width: 80,
    flexShrink: 0,
  },
  infoValue: {
    flex: 1,
    fontWeight: '600',
  },
  // Edit form
  editForm: {
    gap: 4,
  },
  // Addresses
  emptyState: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  emptyIconBg: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  addrIconBg: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  addrActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  addrBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    borderWidth: 1,
    paddingVertical: 10,
    gap: 6,
  },
  addrBtnText: {
    fontSize: 13,
    fontWeight: '600',
  },
  // Theme
  themeRow: {
    flexDirection: 'row',
    gap: 10,
  },
  themeBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    gap: 6,
  },
  themeBtnText: {
    fontSize: 12,
    fontWeight: '600',
  },
  // Footer
  footerText: {
    textAlign: 'center',
    fontSize: 12,
    marginTop: 4,
  },
  // Wallet & Referral
  walletHeroBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 14,
    marginBottom: 12,
  },
  walletHeroLabel: {
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 12,
    fontWeight: '500',
  },
  walletHeroAmount: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '800',
    marginTop: 2,
  },
  walletBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    gap: 4,
  },
  walletBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  referralBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  referralLinkText: {
    fontSize: 12.5,
    fontWeight: '700',
    marginTop: 3,
  },
  referralBtnGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  referralIconBtn: {
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoCallout: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 12,
    borderRadius: 10,
    gap: 8,
    marginBottom: 12,
  },
  infoCalloutText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
  },
  dropdownToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 4,
  },
  dropdownTitle: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 8,
  },
  countBadge: {
    backgroundColor: 'rgba(6, 181, 212, 0.12)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    marginLeft: 8,
  },
  countBadgeText: {
    color: '#06B5D4',
    fontSize: 11,
    fontWeight: '700',
  },
  transactionsList: {
    paddingTop: 4,
  },
  emptyTransactions: {
    paddingVertical: 14,
    alignItems: 'center',
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  txIconBg: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  txDate: {
    fontSize: 11,
    marginTop: 2,
  },
  supportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  supportIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  policyModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  policyModalCard: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    padding: 20,
    paddingBottom: 32,
  },
  policyModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
});
