import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Image,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useDispatch } from 'react-redux';
import ScreenWrapper from '../../components/ui/ScreenWrapper';
import Header from '../../components/ui/Header';
import Card from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import Toggle from '../../components/ui/Toggle';
import FadeSlideIn from '../../animations/FadeSlideIn';
import { useTheme } from '../../theme/ThemeContext';
import { showToast } from '../../store/slices/uiSlice';
import { getClosingNotice, saveClosingNotice, getBranches } from '../../api/owner';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { OwnerSettingsStackParamList } from '../../navigation/OwnerTabs';

type Props = NativeStackScreenProps<OwnerSettingsStackParamList, any>;

const formatDateYMD = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export default function ClosingNoticeScreen({ navigation }: Props) {
  const { theme, isDark } = useTheme();
  const dispatch = useDispatch();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [branches, setBranches] = useState<any[]>([]);

  // Form State
  const [isActive, setIsActive] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [branchId, setBranchId] = useState('ALL');
  const [branchName, setBranchName] = useState('All Branches');
  const [imageUrl, setImageUrl] = useState('');

  // Modals
  const [dateModalType, setDateModalType] = useState<'from' | 'to' | null>(null);
  const [tempDate, setTempDate] = useState('');
  const [branchPickerVisible, setBranchPickerVisible] = useState(false);

  const fetchNoticeData = useCallback(async () => {
    try {
      setLoading(true);
      const [noticeRes, branchesRes] = await Promise.all([
        getClosingNotice().catch(() => null),
        getBranches().catch(() => null),
      ]);

      if (noticeRes?.data) {
        const n = noticeRes.data;
        setIsActive(Boolean(n.isActive));
        setTitle(n.title || '');
        setDescription(n.description || '');
        setFromDate(n.fromDate || '');
        setToDate(n.toDate || '');
        setBranchId(n.branchId || 'ALL');
        setBranchName(n.branchName || 'All Branches');
        setImageUrl(n.imageUrl || '');
      }

      if (branchesRes?.data) {
        const list = Array.isArray(branchesRes.data)
          ? branchesRes.data
          : branchesRes.data.branches || [];
        setBranches(list);
      }
    } catch {
      dispatch(showToast({ type: 'error', message: 'Failed to load notice settings' }));
    } finally {
      setLoading(false);
    }
  }, [dispatch]);

  useEffect(() => {
    fetchNoticeData();
  }, [fetchNoticeData]);

  // Image Picker
  const handlePickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        dispatch(showToast({ type: 'warning', message: 'Permission to access gallery is required' }));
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
          setImageUrl(`data:image/jpeg;base64,${asset.base64}`);
        } else if (asset.uri) {
          setImageUrl(asset.uri);
        }
      }
    } catch {
      dispatch(showToast({ type: 'error', message: 'Failed to pick image' }));
    }
  };

  const handleRemoveImage = () => {
    setImageUrl('');
  };

  // Date Modal handlers
  const openDateModal = (type: 'from' | 'to') => {
    setTempDate(type === 'from' ? fromDate : toDate);
    setDateModalType(type);
  };

  const saveDateModal = () => {
    const trimmed = tempDate.trim();
    if (dateModalType === 'from') {
      setFromDate(trimmed);
    } else if (dateModalType === 'to') {
      setToDate(trimmed);
    }
    setDateModalType(null);
  };

  // Save Notice
  const handleSave = async () => {
    if (isActive) {
      if (!toDate.trim()) {
        dispatch(showToast({ type: 'warning', message: '"To Date" is required when notice is enabled' }));
        return;
      }
      if (!title.trim()) {
        dispatch(showToast({ type: 'warning', message: 'Notice title is required' }));
        return;
      }
    }

    try {
      setSaving(true);
      await saveClosingNotice({
        isActive,
        title: title.trim(),
        description: description.trim(),
        fromDate: fromDate.trim(),
        toDate: toDate.trim(),
        branchId,
        branchName,
        imageUrl,
      });
      dispatch(showToast({ type: 'success', message: 'Closing notice saved successfully!' }));
    } catch (e: any) {
      dispatch(showToast({ type: 'error', message: e?.response?.data?.message || 'Failed to save closing notice' }));
    } finally {
      setSaving(false);
    }
  };

  // Calculate if notice is currently active today
  const todayStr = formatDateYMD(new Date());
  const isCurrentlyShowing = isActive && Boolean(toDate) && toDate >= todayStr;

  if (loading) {
    return (
      <ScreenWrapper edges={[]}>
        <Header title="Closing Notice" showBack onBack={() => navigation.goBack()} />
        <View style={styles.center}>
          <ActivityIndicator size="large" color={theme.colors.primary} />
          <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginTop: 12 }]}>
            Loading notice settings...
          </Text>
        </View>
      </ScreenWrapper>
    );
  }

  return (
    <ScreenWrapper edges={[]}>
      <Header title="Prior Closing Notice" showBack onBack={() => navigation.goBack()} />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        {/* Status Card */}
        <FadeSlideIn delay={0}>
          <Card padding="medium" style={{ marginBottom: 16 }}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1, paddingRight: 12 }}>
                <Text style={[theme.typography.h4, { color: theme.colors.textPrimary }]}>
                  Enable Closing Notice
                </Text>
                <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginTop: 4 }]}>
                  Display this notice to customers after splash screen until the specified "To Date".
                </Text>
              </View>
              <Toggle value={isActive} onValueChange={setIsActive} />
            </View>

            <View
              style={[
                styles.statusBanner,
                {
                  backgroundColor: isCurrentlyShowing
                    ? isDark ? 'rgba(34, 197, 94, 0.15)' : '#DCFCE7'
                    : isDark ? 'rgba(239, 68, 68, 0.12)' : '#FEE2E2',
                  borderColor: isCurrentlyShowing ? '#22C55E' : '#EF4444',
                },
              ]}
            >
              <Ionicons
                name={isCurrentlyShowing ? 'checkmark-circle' : 'alert-circle-outline'}
                size={18}
                color={isCurrentlyShowing ? '#16A34A' : '#DC2626'}
              />
              <Text
                style={[
                  theme.typography.caption,
                  {
                    color: isCurrentlyShowing ? (isDark ? '#4ADE80' : '#15803D') : (isDark ? '#F87171' : '#B91C1C'),
                    marginLeft: 8,
                    flex: 1,
                    fontWeight: '600',
                  },
                ]}
              >
                {isCurrentlyShowing
                  ? `Notice is LIVE for customers until ${toDate}`
                  : isActive
                  ? `Notice is enabled but expired (To Date: ${toDate || 'not set'})`
                  : 'Notice is currently DISABLED'}
              </Text>
            </View>
          </Card>
        </FadeSlideIn>

        {/* Date Configuration */}
        <FadeSlideIn delay={60}>
          <Card padding="medium" style={{ marginBottom: 16 }}>
            <Text style={[theme.typography.h4, { color: theme.colors.textPrimary, marginBottom: 4 }]}>
              📅 Closure Duration
            </Text>
            <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginBottom: 14 }]}>
              Notice will be shown to users after splash screen until the "To Date".
            </Text>

            <View style={styles.row}>
              {/* From Date */}
              <View style={{ flex: 1, marginRight: 8 }}>
                <Text style={[theme.typography.labelSmall, { color: theme.colors.textSecondary, marginBottom: 6 }]}>
                  From Date
                </Text>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => openDateModal('from')}
                  style={[
                    styles.dateBtn,
                    {
                      backgroundColor: theme.colors.inputBg,
                      borderColor: theme.colors.border,
                    },
                  ]}
                >
                  <Ionicons name="calendar-outline" size={16} color={theme.colors.primary} />
                  <Text
                    style={[
                      theme.typography.bodySmall,
                      { color: fromDate ? theme.colors.textPrimary : theme.colors.placeholder, marginLeft: 8 },
                    ]}
                  >
                    {fromDate || 'YYYY-MM-DD'}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* To Date */}
              <View style={{ flex: 1, marginLeft: 8 }}>
                <Text style={[theme.typography.labelSmall, { color: theme.colors.textSecondary, marginBottom: 6 }]}>
                  To Date (Notice Ends) *
                </Text>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => openDateModal('to')}
                  style={[
                    styles.dateBtn,
                    {
                      backgroundColor: theme.colors.inputBg,
                      borderColor: toDate ? theme.colors.primary : theme.colors.border,
                    },
                  ]}
                >
                  <Ionicons name="calendar-outline" size={16} color={theme.colors.primary} />
                  <Text
                    style={[
                      theme.typography.bodySmall,
                      { color: toDate ? theme.colors.textPrimary : theme.colors.placeholder, marginLeft: 8 },
                    ]}
                  >
                    {toDate || 'YYYY-MM-DD'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </Card>
        </FadeSlideIn>

        {/* Affected Branch */}
        <FadeSlideIn delay={120}>
          <Card padding="medium" style={{ marginBottom: 16 }}>
            <Text style={[theme.typography.h4, { color: theme.colors.textPrimary, marginBottom: 4 }]}>
              📍 Outlet / Branch Affected
            </Text>
            <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginBottom: 14 }]}>
              Select whether all branches or a specific outlet will be closed.
            </Text>

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => setBranchPickerVisible(true)}
              style={[
                styles.branchSelectBtn,
                {
                  backgroundColor: theme.colors.inputBg,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <Ionicons
                name={branchId === 'ALL' ? 'business' : 'storefront-outline'}
                size={20}
                color={theme.colors.primary}
              />
              <Text
                style={[
                  theme.typography.body,
                  { color: theme.colors.textPrimary, flex: 1, marginLeft: 10, fontWeight: '500' },
                ]}
              >
                {branchName}
              </Text>
              <Ionicons name="chevron-down" size={18} color={theme.colors.textMuted} />
            </TouchableOpacity>
          </Card>
        </FadeSlideIn>

        {/* Notice Details */}
        <FadeSlideIn delay={180}>
          <Card padding="medium" style={{ marginBottom: 16 }}>
            <Text style={[theme.typography.h4, { color: theme.colors.textPrimary, marginBottom: 12 }]}>
              📝 Notice Content
            </Text>

            <Input
              label="Notice Title *"
              value={title}
              onChangeText={setTitle}
              placeholder="e.g. Temporary Laundry Closure Notice"
              icon="megaphone-outline"
            />

            <View style={{ marginTop: 12 }}>
              <Text style={[theme.typography.labelSmall, { color: theme.colors.textSecondary, marginBottom: 6 }]}>
                Notice Message / Reason
              </Text>
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="e.g. We will remain closed for scheduled deep cleaning and machine maintenance. Pickups will resume on..."
                placeholderTextColor={theme.colors.placeholder}
                multiline
                numberOfLines={4}
                style={[
                  styles.textArea,
                  {
                    backgroundColor: theme.colors.inputBg,
                    borderColor: theme.colors.border,
                    color: theme.colors.textPrimary,
                  },
                ]}
              />
            </View>
          </Card>
        </FadeSlideIn>

        {/* Image Upload */}
        <FadeSlideIn delay={240}>
          <Card padding="medium" style={{ marginBottom: 20 }}>
            <Text style={[theme.typography.h4, { color: theme.colors.textPrimary, marginBottom: 4 }]}>
              🖼️ Notice Image / Banner (Optional)
            </Text>
            <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginBottom: 14 }]}>
              Upload a banner or poster image to display on the notice screen.
            </Text>

            {imageUrl ? (
              <View style={styles.imagePreviewWrapper}>
                <Image source={{ uri: imageUrl }} style={styles.imagePreview} resizeMode="cover" />
                <View style={styles.imageActionRow}>
                  <TouchableOpacity
                    onPress={handlePickImage}
                    style={[styles.smallBtn, { backgroundColor: theme.colors.surfaceVariant }]}
                  >
                    <Ionicons name="camera-outline" size={14} color={theme.colors.primary} />
                    <Text style={[theme.typography.caption, { color: theme.colors.primary, marginLeft: 4 }]}>
                      Change Image
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleRemoveImage}
                    style={[styles.smallBtn, { backgroundColor: theme.colors.errorBg }]}
                  >
                    <Ionicons name="trash-outline" size={14} color={theme.colors.error} />
                    <Text style={[theme.typography.caption, { color: theme.colors.error, marginLeft: 4 }]}>
                      Remove
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={handlePickImage}
                style={[
                  styles.uploadPlaceholder,
                  {
                    backgroundColor: theme.colors.surfaceVariant,
                    borderColor: theme.colors.border,
                  },
                ]}
              >
                <Ionicons name="image-outline" size={36} color={theme.colors.primary} />
                <Text style={[theme.typography.label, { color: theme.colors.primary, marginTop: 8 }]}>
                  Upload Notice Image
                </Text>
                <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginTop: 4 }]}>
                  PNG, JPG from your gallery
                </Text>
              </TouchableOpacity>
            )}
          </Card>
        </FadeSlideIn>

        {/* Save Button */}
        <FadeSlideIn delay={300}>
          <Button
            title="Save Closing Notice"
            onPress={handleSave}
            loading={saving}
            icon="checkmark-circle-outline"
            style={{ marginBottom: 40 }}
          />
        </FadeSlideIn>
      </ScrollView>

      {/* ── Date Modal (From / To) ─────────────────────────── */}
      <Modal
        visible={dateModalType !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setDateModalType(null)}
      >
        <KeyboardAvoidingView
          style={styles.modalOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <View style={[styles.dialogModal, { backgroundColor: theme.colors.surface }]}>
            <View style={styles.dialogHeader}>
              <Text style={[theme.typography.h4, { color: theme.colors.textPrimary }]}>
                {dateModalType === 'from' ? 'Select "From" Date' : 'Select "To" Date (Notice End)'}
              </Text>
              <TouchableOpacity onPress={() => setDateModalType(null)}>
                <Ionicons name="close" size={22} color={theme.colors.textMuted} />
              </TouchableOpacity>
            </View>

            <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginBottom: 12 }]}>
              Enter date in YYYY-MM-DD format:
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
              value={tempDate}
              onChangeText={setTempDate}
              keyboardType="numbers-and-punctuation"
              maxLength={10}
              autoFocus
            />

            {/* Quick shortcuts */}
            <View style={{ flexDirection: 'row', gap: 8, marginVertical: 12, flexWrap: 'wrap' }}>
              <TouchableOpacity
                onPress={() => setTempDate(formatDateYMD(new Date()))}
                style={[styles.modalQuickBtn, { backgroundColor: theme.colors.surfaceVariant }]}
              >
                <Text style={[theme.typography.caption, { color: theme.colors.textPrimary }]}>Today</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  const t = new Date();
                  t.setDate(t.getDate() + 1);
                  setTempDate(formatDateYMD(t));
                }}
                style={[styles.modalQuickBtn, { backgroundColor: theme.colors.surfaceVariant }]}
              >
                <Text style={[theme.typography.caption, { color: theme.colors.textPrimary }]}>Tomorrow</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  const t = new Date();
                  t.setDate(t.getDate() + 3);
                  setTempDate(formatDateYMD(t));
                }}
                style={[styles.modalQuickBtn, { backgroundColor: theme.colors.surfaceVariant }]}
              >
                <Text style={[theme.typography.caption, { color: theme.colors.textPrimary }]}>+3 Days</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => {
                  const t = new Date();
                  t.setDate(t.getDate() + 7);
                  setTempDate(formatDateYMD(t));
                }}
                style={[styles.modalQuickBtn, { backgroundColor: theme.colors.surfaceVariant }]}
              >
                <Text style={[theme.typography.caption, { color: theme.colors.textPrimary }]}>+7 Days</Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setTempDate('')}
                style={[styles.modalQuickBtn, { backgroundColor: theme.colors.surfaceVariant }]}
              >
                <Text style={[theme.typography.caption, { color: theme.colors.error }]}>Clear</Text>
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 8 }}>
              <Button
                title="Cancel"
                variant="outline"
                onPress={() => setDateModalType(null)}
                style={{ flex: 1 }}
              />
              <Button
                title="Done"
                onPress={saveDateModal}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ── Branch Selector Modal ──────────────────────────── */}
      <Modal
        visible={branchPickerVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setBranchPickerVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setBranchPickerVisible(false)}
        >
          <View style={[styles.dialogModal, { backgroundColor: theme.colors.surface, maxHeight: '80%' }]}>
            <View style={styles.dialogHeader}>
              <Text style={[theme.typography.h4, { color: theme.colors.textPrimary }]}>
                Select Affected Outlet
              </Text>
              <TouchableOpacity onPress={() => setBranchPickerVisible(false)}>
                <Ionicons name="close" size={22} color={theme.colors.textMuted} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
              {/* Option 1: ALL BRANCHES */}
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={() => {
                  setBranchId('ALL');
                  setBranchName('All Branches');
                  setBranchPickerVisible(false);
                }}
                style={[
                  styles.branchOptionItem,
                  {
                    backgroundColor: branchId === 'ALL' ? theme.colors.primary + '15' : 'transparent',
                    borderColor: branchId === 'ALL' ? theme.colors.primary : theme.colors.borderLight,
                  },
                ]}
              >
                <View style={styles.branchOptionLeft}>
                  <Ionicons name="business" size={22} color={branchId === 'ALL' ? theme.colors.primary : theme.colors.textMuted} />
                  <View style={{ marginLeft: 12 }}>
                    <Text
                      style={[
                        theme.typography.label,
                        { color: branchId === 'ALL' ? theme.colors.primary : theme.colors.textPrimary, fontWeight: '700' },
                      ]}
                    >
                      🌟 All Branches / Outlets
                    </Text>
                    <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginTop: 2 }]}>
                      Notice applies to entire laundry network
                    </Text>
                  </View>
                </View>
                {branchId === 'ALL' && <Ionicons name="checkmark-circle" size={20} color={theme.colors.primary} />}
              </TouchableOpacity>

              {/* Individual Branches */}
              {branches.map((b) => {
                const bId = b._id || b.id;
                const isSelected = branchId === bId;
                return (
                  <TouchableOpacity
                    key={bId}
                    activeOpacity={0.7}
                    onPress={() => {
                      setBranchId(bId);
                      setBranchName(b.name || 'Branch');
                      setBranchPickerVisible(false);
                    }}
                    style={[
                      styles.branchOptionItem,
                      {
                        backgroundColor: isSelected ? theme.colors.primary + '15' : 'transparent',
                        borderColor: isSelected ? theme.colors.primary : theme.colors.borderLight,
                      },
                    ]}
                  >
                    <View style={styles.branchOptionLeft}>
                      <Ionicons name="storefront-outline" size={20} color={isSelected ? theme.colors.primary : theme.colors.textMuted} />
                      <View style={{ marginLeft: 12, flex: 1 }}>
                        <Text
                          style={[
                            theme.typography.label,
                            { color: isSelected ? theme.colors.primary : theme.colors.textPrimary },
                          ]}
                        >
                          {b.name}
                        </Text>
                        <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginTop: 2 }]} numberOfLines={1}>
                          {[b.addressLine, b.city].filter(Boolean).join(', ')}
                        </Text>
                      </View>
                    </View>
                    {isSelected && <Ionicons name="checkmark-circle" size={20} color={theme.colors.primary} />}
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
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 60,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    marginTop: 14,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  branchSelectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  textArea: {
    minHeight: 80,
    borderRadius: 8,
    borderWidth: 1,
    padding: 12,
    textAlignVertical: 'top',
    fontSize: 14,
  },
  uploadPlaceholder: {
    height: 120,
    borderRadius: 10,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  imagePreviewWrapper: {
    borderRadius: 10,
    overflow: 'hidden',
  },
  imagePreview: {
    width: '100%',
    height: 160,
    borderRadius: 10,
  },
  imageActionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
    justifyContent: 'flex-end',
  },
  smallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  dialogModal: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 16,
    padding: 20,
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
  },
  dialogHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  dateTextInput: {
    height: 46,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  modalQuickBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
  },
  branchOptionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 10,
  },
  branchOptionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
});
