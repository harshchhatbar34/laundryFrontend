// FreshWash — SearchableSelectModal Component
// Generic, reusable searchable selection modal with smooth filtering, theming, and empty states

import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  FlatList,
  TextInput,
  StyleSheet,
  Platform,
  StatusBar,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../theme/ThemeContext';

export interface SearchableSelectModalProps {
  label?: string;
  value?: string;
  placeholder?: string;
  modalTitle: string;
  searchPlaceholder?: string;
  iconName?: keyof typeof Ionicons.glyphMap;
  items: readonly string[] | string[];
  isLoading?: boolean;
  emptyMessage?: string;
  error?: string | null;
  disabledAlert?: { title: string; message: string };
  disabled?: boolean;
  keyboardType?: 'default' | 'numeric' | 'number-pad';
  allowCustomValue?: boolean;
  onSelect: (item: string) => void;
}

const SearchableSelectModal: React.FC<SearchableSelectModalProps> = ({
  label,
  value = '',
  placeholder = 'Select an option',
  modalTitle,
  searchPlaceholder = 'Search...',
  iconName = 'location-outline',
  items,
  isLoading = false,
  emptyMessage = 'No results found',
  error,
  disabledAlert,
  disabled = false,
  keyboardType = 'default',
  allowCustomValue = false,
  onSelect,
}) => {
  const { theme } = useTheme();
  const [modalVisible, setModalVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const filteredItems = useMemo(() => {
    if (!searchQuery.trim()) return items;
    const query = searchQuery.toLowerCase().trim();
    return items.filter((item) => item.toLowerCase().includes(query));
  }, [items, searchQuery]);

  const trimmedQuery = searchQuery.trim();
  const showCustomOption =
    (allowCustomValue || (keyboardType === 'numeric' && /^\d{6}$/.test(trimmedQuery))) &&
    trimmedQuery.length > 0 &&
    !items.some((i) => i.trim().toLowerCase() === trimmedQuery.toLowerCase());

  const handleOpen = () => {
    if (disabledAlert) {
      Alert.alert(disabledAlert.title, disabledAlert.message);
      return;
    }
    if (disabled) return;
    setModalVisible(true);
  };

  const handleSelect = (item: string) => {
    onSelect(item);
    setModalVisible(false);
    setSearchQuery('');
  };

  const handleClose = () => {
    setModalVisible(false);
    setSearchQuery('');
  };

  const borderColor = error
    ? theme.colors.error
    : modalVisible
    ? theme.colors.inputFocus
    : theme.colors.inputBorder;

  const bgColor = modalVisible ? theme.colors.surface : theme.colors.inputBg;

  return (
    <View style={styles.wrapper}>
      {/* Selector Trigger */}
      <View>
        {label && (
          <Text
            style={[
              styles.label,
              theme.typography.caption,
              {
                color: error
                  ? theme.colors.error
                  : modalVisible
                  ? theme.colors.primary
                  : theme.colors.textSecondary,
                backgroundColor: theme.colors.surface,
              },
            ]}
          >
            {label}
          </Text>
        )}
        <TouchableOpacity
          activeOpacity={0.7}
          onPress={handleOpen}
          style={[
            styles.selector,
            {
              borderColor,
              backgroundColor: bgColor,
              borderRadius: theme.radius.md,
              borderWidth: 1.5,
              opacity: disabled && !disabledAlert ? 0.6 : 1,
            },
          ]}
        >
          <Ionicons
            name={iconName}
            size={20}
            color={modalVisible ? theme.colors.primary : theme.colors.placeholder}
            style={styles.leftIcon}
          />
          <Text
            style={[
              theme.typography.body,
              styles.selectedValue,
              {
                color: value ? theme.colors.textPrimary : theme.colors.placeholder,
              },
            ]}
            numberOfLines={1}
          >
            {value || placeholder}
          </Text>
          <Ionicons
            name={modalVisible ? 'chevron-up' : 'chevron-down'}
            size={20}
            color={theme.colors.placeholder}
            style={styles.rightIcon}
          />
        </TouchableOpacity>
      </View>

      {error && (
        <View style={styles.errorRow}>
          <Ionicons name="alert-circle" size={14} color={theme.colors.error} />
          <Text
            style={[
              theme.typography.caption,
              styles.errorText,
              { color: theme.colors.error },
            ]}
          >
            {error}
          </Text>
        </View>
      )}

      {/* Modal Dialog */}
      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent={false}
        onRequestClose={handleClose}
      >
        <SafeAreaView
          style={[
            styles.modalContainer,
            { backgroundColor: theme.colors.surface },
          ]}
        >
          <StatusBar barStyle={Platform.OS === 'ios' ? 'dark-content' : 'default'} />

          {/* Modal Header */}
          <View style={[styles.header, { borderBottomColor: theme.colors.border }]}>
            <TouchableOpacity
              onPress={handleClose}
              hitSlop={theme.hitSlop}
              style={styles.closeButton}
            >
              <Ionicons name="close-outline" size={26} color={theme.colors.textPrimary} />
            </TouchableOpacity>
            <Text style={[theme.typography.h3, { color: theme.colors.textPrimary }]}>
              {modalTitle}
            </Text>
            <View style={{ width: 26 }} />
          </View>

          {/* Search Box */}
          <View style={styles.searchWrapper}>
            <View
              style={[
                styles.searchContainer,
                {
                  backgroundColor: theme.colors.inputBg,
                  borderColor: theme.colors.inputBorder,
                  borderRadius: theme.radius.md,
                },
              ]}
            >
              <Ionicons name="search" size={18} color={theme.colors.placeholder} style={styles.searchIcon} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={searchPlaceholder}
                placeholderTextColor={theme.colors.placeholder}
                style={[styles.searchInput, theme.typography.body, { color: theme.colors.textPrimary }]}
                autoCapitalize="words"
                keyboardType={keyboardType}
                clearButtonMode="while-editing"
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity
                  onPress={() => setSearchQuery('')}
                  hitSlop={theme.hitSlop}
                  style={styles.clearButton}
                >
                  <Ionicons name="close-circle" size={18} color={theme.colors.placeholder} />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* Item List or Loader */}
          {isLoading ? (
            <View style={styles.loaderContainer}>
              <ActivityIndicator size="large" color={theme.colors.primary} />
            </View>
          ) : (
            <FlatList
              data={filteredItems}
              keyExtractor={(item, index) => `${item}-${index}`}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              contentContainerStyle={styles.listContent}
              ListHeaderComponent={
                showCustomOption ? (
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => handleSelect(trimmedQuery)}
                    style={[
                      styles.customOptionRow,
                      {
                        backgroundColor: theme.colors.primaryLight || '#EEF2FF',
                        borderBottomColor: theme.colors.border,
                      },
                    ]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                      <Ionicons name="add-circle" size={22} color={theme.colors.primary} />
                      <Text
                        style={[
                          theme.typography.label,
                          { color: theme.colors.primary, marginLeft: 10, fontWeight: '600' },
                        ]}
                      >
                        Use "{trimmedQuery}"
                      </Text>
                    </View>
                    <Ionicons name="arrow-forward" size={18} color={theme.colors.primary} />
                  </TouchableOpacity>
                ) : undefined
              }
              renderItem={({ item }) => {
                const isSelected = item === value;
                return (
                  <TouchableOpacity
                    activeOpacity={0.6}
                    onPress={() => handleSelect(item)}
                    style={[
                      styles.itemRow,
                      { borderBottomColor: theme.colors.border },
                      isSelected && { backgroundColor: theme.colors.primaryLight },
                    ]}
                  >
                    <Text
                      style={[
                        theme.typography.body,
                        {
                          color: isSelected
                            ? theme.colors.primary
                            : theme.colors.textPrimary,
                          fontWeight: isSelected ? '600' : '400',
                        },
                      ]}
                    >
                      {item}
                    </Text>
                    {isSelected && (
                      <Ionicons name="checkmark" size={20} color={theme.colors.primary} />
                    )}
                  </TouchableOpacity>
                );
              }}
              ListEmptyComponent={
                <View style={styles.emptyContainer}>
                  <Ionicons name="alert-circle-outline" size={40} color={theme.colors.placeholder} />
                  <Text
                    style={[
                      theme.typography.body,
                      { color: theme.colors.textSecondary, marginTop: 8 },
                    ]}
                  >
                    {emptyMessage}
                  </Text>
                </View>
              }
            />
          )}
        </SafeAreaView>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: 16,
  },
  label: {
    position: 'absolute',
    left: 10,
    top: -8,
    paddingHorizontal: 6,
    zIndex: 1,
  },
  selector: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    height: 52,
  },
  leftIcon: {
    marginRight: 10,
  },
  selectedValue: {
    flex: 1,
  },
  rightIcon: {
    marginLeft: 10,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
    paddingHorizontal: 4,
  },
  errorText: {
    marginLeft: 4,
  },
  modalContainer: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 56,
    borderBottomWidth: 1,
  },
  closeButton: {
    padding: 4,
  },
  searchWrapper: {
    padding: 16,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 46,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    height: '100%',
    padding: 0,
  },
  clearButton: {
    marginLeft: 8,
    padding: 4,
  },
  loaderContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingBottom: 24,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
  },
  customOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
});

export default React.memo(SearchableSelectModal);
