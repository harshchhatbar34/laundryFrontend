// LaundroFlow — Shared Interactive Map & Location Picker Layout
// Matches cloudkitchenfrontend's fixed center-pin, 2-stage expandable map/form,
// keyboard-aware mini-map, GPS lock fallback, and full-screen search modal.

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Dimensions,
  Keyboard,
  Animated,
  PanResponder,
  FlatList,
  Modal,
} from 'react-native';
import MapView, { PROVIDER_GOOGLE } from 'react-native-maps';
import { Ionicons } from '@expo/vector-icons';
import { useDispatch } from 'react-redux';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ScreenWrapper from '../ui/ScreenWrapper';
import { useTheme } from '../../theme/ThemeContext';
import { showToast } from '../../store/slices/uiSlice';
import {
  searchPlaces,
  reverseGeocodeCoords,
  getCurrentGPSLocation,
  getNearbyPlaces,
  PlaceResult,
  DetailedAddress,
  DEFAULT_CITY,
  DEFAULT_STATE,
  DEFAULT_COORDS,
} from '../../services/locationSearch';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const HEADER_HEIGHT = 62;
const AVAILABLE_HEIGHT = SCREEN_HEIGHT - 90;
const MAP_EXPANDED_HEIGHT = Math.round(AVAILABLE_HEIGHT * 0.55);
const MAP_COLLAPSED_HEIGHT = Math.round(AVAILABLE_HEIGHT * 0.2);
const MAP_KEYBOARD_HEIGHT = 65;

export interface Coords {
  latitude: number;
  longitude: number;
}

interface LocationPickerLayoutProps {
  /** Initial coordinates when editing an existing record, or undefined for create mode */
  initialCoords?: Coords;
  /** Initial formatted address summary shown in the sheet header */
  initialFormattedAddress?: string;
  /** Active state string used to bias search & nearby results */
  activeState?: string;
  /** Active city string used to bias search & nearby results */
  activeCity?: string;
  /** Optional accent color override; defaults to theme.colors.primary */
  accentColor?: string;
  /** Placeholder text for the top search bar */
  searchPlaceholder?: string;
  /** Fallback title when formattedAddress has no segments */
  defaultTitle?: string;
  /** Section title shown when details sheet is expanded */
  detailsTitle?: string;
  /** Called on back arrow press */
  onBack: () => void;
  /** Called whenever coordinates change */
  onCoordsChange: (coords: Coords) => void;
  /** Called when reverse geocoding resolves structured address fields */
  onAddressResolved: (address: DetailedAddress) => void;
  /** Expose expandDetails callback to parent (e.g., on validation failure) */
  onRegisterExpand?: (expandFn: () => void) => void;
  /** Form content rendered inside the scrollable bottom sheet */
  children: React.ReactNode;
  /** Sticky footer button rendered at the bottom of the expanded sheet */
  footer: React.ReactNode;
}

export default function LocationPickerLayout({
  initialCoords,
  initialFormattedAddress,
  activeState = DEFAULT_STATE,
  activeCity = DEFAULT_CITY,
  accentColor,
  searchPlaceholder,
  defaultTitle = 'Selected Location',
  detailsTitle = 'Enter complete address',
  onBack,
  onCoordsChange,
  onAddressResolved,
  onRegisterExpand,
  children,
  footer,
}: LocationPickerLayoutProps) {
  const { theme } = useTheme();
  const accent = accentColor || theme.colors.primary;
  const dispatch = useDispatch();
  const insets = useSafeAreaInsets();
  const mapRef = useRef<MapView>(null);

  const [coords, setCoords] = useState<Coords>(initialCoords || DEFAULT_COORDS);
  const [formattedAddress, setFormattedAddress] = useState(
    initialFormattedAddress || 'Locating...'
  );

  // Search Modal state
  const [isSearchModalVisible, setIsSearchModalVisible] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<PlaceResult[]>([]);
  const [nearbyLocations, setNearbyLocations] = useState<PlaceResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [loadingNearby, setLoadingNearby] = useState(false);
  const searchTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Map / Geocoding state
  const [locating, setLocating] = useState(false);
  const [geocoding, setGeocoding] = useState(false);
  const [isMapMoving, setIsMapMoving] = useState(false);
  const geocodeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stateRef = useRef(activeState);
  const cityRef = useRef(activeCity);
  const onCoordsChangeRef = useRef(onCoordsChange);
  const onAddressResolvedRef = useRef(onAddressResolved);
  useEffect(() => {
    stateRef.current = activeState;
    cityRef.current = activeCity;
    onCoordsChangeRef.current = onCoordsChange;
    onAddressResolvedRef.current = onAddressResolved;
  }, [activeState, activeCity, onCoordsChange, onAddressResolved]);

  // 2-Stage expandable sheet animations
  const [isExpanded, setIsExpanded] = useState(false);
  const [expandAnim] = useState(() => new Animated.Value(0));
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
  const [keyboardMapAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, () => {
      setIsKeyboardVisible(true);
      Animated.timing(keyboardMapAnim, {
        toValue: 1,
        duration: Platform.OS === 'ios' ? 250 : 200,
        useNativeDriver: false,
      }).start();
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      setIsKeyboardVisible(false);
      Animated.timing(keyboardMapAnim, {
        toValue: 0,
        duration: Platform.OS === 'ios' ? 250 : 200,
        useNativeDriver: false,
      }).start();
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [keyboardMapAnim]);

  const expandDetails = useCallback(() => {
    setIsExpanded(true);
    Animated.spring(expandAnim, {
      toValue: 1,
      tension: 65,
      friction: 11,
      useNativeDriver: false,
    }).start();
  }, [expandAnim]);

  const collapseDetails = useCallback(() => {
    Keyboard.dismiss();
    setIsExpanded(false);
    Animated.spring(expandAnim, {
      toValue: 0,
      tension: 65,
      friction: 11,
      useNativeDriver: false,
    }).start();
  }, [expandAnim]);

  useEffect(() => {
    onRegisterExpand?.(expandDetails);
  }, [onRegisterExpand, expandDetails]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dy) > 5,
        onPanResponderRelease: (_, gesture) => {
          if (gesture.dy < -25) {
            expandDetails();
          } else if (gesture.dy > 25) {
            collapseDetails();
          }
        },
      }),
    [expandDetails, collapseDetails]
  );

  const handleLocationChange = useCallback((newCoords: Coords, animate = true) => {
    Keyboard.dismiss();
    setCoords(newCoords);
    onCoordsChangeRef.current(newCoords);

    if (animate) {
      mapRef.current?.animateToRegion(
        {
          latitude: newCoords.latitude,
          longitude: newCoords.longitude,
          latitudeDelta: 0.0022,
          longitudeDelta: 0.0022,
        },
        400
      );
    }

    if (geocodeTimeoutRef.current) clearTimeout(geocodeTimeoutRef.current);
    setGeocoding(true);
    geocodeTimeoutRef.current = setTimeout(async () => {
      try {
        const res = await reverseGeocodeCoords(newCoords.latitude, newCoords.longitude);
        setFormattedAddress(res.formattedAddress);
        onAddressResolvedRef.current(res);
      } finally {
        setGeocoding(false);
      }
    }, 350);
  }, []);

  // Initial load: reverse-geocode existing coords in edit mode, otherwise acquire GPS
  useEffect(() => {
    if (initialCoords) {
      reverseGeocodeCoords(initialCoords.latitude, initialCoords.longitude).then((res) => {
        setFormattedAddress(res.formattedAddress);
        onAddressResolvedRef.current(res);
      });
      return;
    }

    let cancelled = false;
    (async () => {
      setLocating(true);
      try {
        const loc = await getCurrentGPSLocation();
        if (!cancelled) {
          handleLocationChange(loc || DEFAULT_COORDS, true);
        }
      } finally {
        if (!cancelled) setLocating(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // Run once on mount for initial positioning
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openSearchModal = () => {
    setIsSearchModalVisible(true);
    if (nearbyLocations.length === 0) {
      setLoadingNearby(true);
      getNearbyPlaces(coords, stateRef.current || DEFAULT_STATE, cityRef.current || DEFAULT_CITY)
        .then((list) => setNearbyLocations(list))
        .finally(() => setLoadingNearby(false));
    }
  };

  const handleSearchChange = (text: string) => {
    setSearchQuery(text);
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);

    if (text.trim().length < 2) {
      setSearchResults([]);
      setSearching(false);
      return;
    }

    setSearching(true);
    searchTimeoutRef.current = setTimeout(async () => {
      try {
        const list = await searchPlaces(
          text,
          coords,
          stateRef.current || DEFAULT_STATE,
          cityRef.current || DEFAULT_CITY
        );
        setSearchResults(list);
      } finally {
        setSearching(false);
      }
    }, 320);
  };

  const handleSelectPrediction = (item: PlaceResult) => {
    Keyboard.dismiss();
    setSearchQuery(item.title);
    setIsSearchModalVisible(false);
    handleLocationChange({ latitude: item.latitude, longitude: item.longitude }, true);
    collapseDetails();
  };

  const handleUseCurrentLocation = async () => {
    Keyboard.dismiss();
    setIsSearchModalVisible(false);
    setLocating(true);
    try {
      const loc = await getCurrentGPSLocation();
      if (loc) {
        handleLocationChange(loc, true);
        dispatch(showToast({ type: 'success', message: 'Centered to GPS location' }));
      } else {
        dispatch(showToast({ type: 'warning', message: 'Could not fetch current GPS location' }));
      }
    } catch {
      dispatch(showToast({ type: 'error', message: 'Failed to access device location' }));
    } finally {
      setLocating(false);
    }
  };

  const addressParts = formattedAddress
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  const primaryTitle = addressParts[0] || defaultTitle;
  const secondarySubtitle =
    addressParts.length > 1 ? addressParts.slice(1).join(', ') : formattedAddress;

  const baseMapHeight = expandAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [MAP_EXPANDED_HEIGHT, MAP_COLLAPSED_HEIGHT],
  });

  const keyboardOffset = keyboardMapAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, Math.max(0, MAP_COLLAPSED_HEIGHT - MAP_KEYBOARD_HEIGHT)],
  });

  const mapHeight = Animated.subtract(
    baseMapHeight,
    Animated.multiply(expandAnim, keyboardOffset)
  );

  const isTypingQuery = searchQuery.trim().length >= 2;
  const modalList = isTypingQuery ? searchResults : nearbyLocations;

  return (
    <ScreenWrapper edges={['top']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top : 0}
      >
        <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
          {/* 1. Top Integrated Header */}
          <View
            style={[
              styles.header,
              {
                backgroundColor: theme.colors.surface,
                borderBottomColor: theme.colors.border,
              },
            ]}
          >
            <TouchableOpacity
              onPress={onBack}
              style={styles.backBtn}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="arrow-back" size={24} color={theme.colors.textPrimary} />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={openSearchModal}
              activeOpacity={0.85}
              style={[
                styles.searchBar,
                {
                  backgroundColor: theme.colors.surfaceVariant,
                  borderColor: theme.colors.border,
                },
              ]}
            >
              <Ionicons name="search" size={17} color={accent} style={{ marginRight: 8 }} />
              <Text
                style={[styles.searchBarPlaceholder, { color: theme.colors.textSecondary }]}
                numberOfLines={1}
              >
                {searchQuery ||
                  searchPlaceholder ||
                  `Search area/street in ${activeCity || DEFAULT_CITY}...`}
              </Text>
              {searchQuery ? (
                <TouchableOpacity
                  onPress={(e) => {
                    e.stopPropagation();
                    setSearchQuery('');
                    setSearchResults([]);
                  }}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons name="close-circle" size={18} color={theme.colors.textSecondary} />
                </TouchableOpacity>
              ) : null}
            </TouchableOpacity>
          </View>

          {/* 2. Dynamic Map Container */}
          <Animated.View style={[styles.mapContainer, { height: mapHeight }]}>
            <MapView
              ref={mapRef}
              provider={Platform.OS === 'android' ? PROVIDER_GOOGLE : undefined}
              style={StyleSheet.absoluteFill}
              initialRegion={{
                latitude: coords.latitude,
                longitude: coords.longitude,
                latitudeDelta: 0.0022,
                longitudeDelta: 0.0022,
              }}
              onRegionChange={() => {
                if (!isMapMoving) setIsMapMoving(true);
              }}
              onRegionChangeComplete={(region) => {
                setIsMapMoving(false);
                if (
                  Math.abs(region.latitude - coords.latitude) > 0.00004 ||
                  Math.abs(region.longitude - coords.longitude) > 0.00004
                ) {
                  handleLocationChange(
                    { latitude: region.latitude, longitude: region.longitude },
                    false
                  );
                }
              }}
              onPanDrag={() => Keyboard.dismiss()}
              showsUserLocation
              showsMyLocationButton={false}
            />

            {/* Fixed Center Pin */}
            <View pointerEvents="none" style={styles.centerPinWrapper}>
              <View style={styles.pinMarker}>
                <Ionicons
                  name="location"
                  size={isKeyboardVisible ? 32 : 44}
                  color={accent}
                />
                <View
                  style={[
                    styles.pinInnerDot,
                    { backgroundColor: theme.colors.textInverse },
                    isKeyboardVisible && { width: 6, height: 6, top: 11 },
                  ]}
                />
              </View>
              <View style={styles.pinGroundShadow} />
            </View>

            {/* Floating "Use current location" Button (visible in Map Focus mode) */}
            {!isExpanded && (
              <View style={styles.currentLocationFloating}>
                <TouchableOpacity
                  onPress={handleUseCurrentLocation}
                  disabled={locating}
                  activeOpacity={0.88}
                  style={[
                    styles.currentLocationBtn,
                    {
                      backgroundColor: theme.colors.surface,
                      borderColor: theme.colors.border,
                      shadowColor: theme.palette.black,
                    },
                  ]}
                >
                  {locating ? (
                    <ActivityIndicator size="small" color={accent} />
                  ) : (
                    <>
                      <Ionicons name="locate" size={17} color={accent} />
                      <Text
                        style={[styles.currentLocationText, { color: theme.colors.textPrimary }]}
                      >
                        Use current location
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            )}

            {/* Mini-map "Tap to view full map" badge when details are expanded */}
            {isExpanded && !isKeyboardVisible && (
              <TouchableOpacity
                onPress={collapseDetails}
                activeOpacity={0.85}
                style={[
                  styles.miniMapPill,
                  {
                    backgroundColor: theme.palette.gray900,
                    borderColor: accent,
                  },
                ]}
              >
                <Ionicons
                  name="expand-outline"
                  size={14}
                  color={theme.colors.textInverse}
                  style={{ marginRight: 5 }}
                />
                <Text style={[styles.miniMapPillText, { color: theme.colors.textInverse }]}>
                  Tap to view full map
                </Text>
              </TouchableOpacity>
            )}
          </Animated.View>

          {/* 3. Dynamically Resizing Details Section */}
          <View
            style={[
              styles.detailsContainer,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
                shadowColor: theme.palette.black,
              },
            ]}
          >
            {/* Drag Handle & Header Area */}
            <View {...panResponder.panHandlers} style={styles.sheetHandleArea}>
              <View style={[styles.handleBar, { backgroundColor: theme.colors.border }]} />

              {!isExpanded ? (
                /* Mode A: Map Focus — Show detected address card + "Confirm location" CTA */
                <View style={styles.collapsedContent}>
                  <TouchableOpacity
                    activeOpacity={0.88}
                    onPress={expandDetails}
                    style={[
                      styles.detectedAddressCard,
                      {
                        backgroundColor: theme.colors.surfaceVariant,
                        borderColor: theme.colors.border,
                      },
                    ]}
                  >
                    <View
                      style={[styles.detectedIconWrap, { backgroundColor: theme.colors.primaryBg }]}
                    >
                      <Ionicons name="location" size={20} color={accent} />
                    </View>
                    <View style={{ flex: 1, paddingHorizontal: 10 }}>
                      <Text
                        style={[styles.detectedPrimaryTitle, { color: theme.colors.textPrimary }]}
                        numberOfLines={1}
                      >
                        {geocoding ? 'Detecting address...' : primaryTitle}
                      </Text>
                      <Text
                        style={[styles.detectedSubtitle, { color: theme.colors.textSecondary }]}
                        numberOfLines={2}
                      >
                        {geocoding ? 'Fetching area & street...' : secondarySubtitle}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.changeBadge,
                        {
                          backgroundColor: theme.colors.primaryBg,
                          borderColor: theme.colors.borderGold,
                        },
                      ]}
                    >
                      <Text style={[styles.changeBadgeText, { color: accent }]}>Change</Text>
                    </View>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={expandDetails}
                    activeOpacity={0.88}
                    style={[
                      styles.confirmLocationBtn,
                      { backgroundColor: accent, shadowColor: accent },
                    ]}
                  >
                    <Text style={[styles.confirmLocationBtnText, { color: theme.colors.textInverse }]}>
                      Confirm location & enter details
                    </Text>
                    <Ionicons
                      name="arrow-forward"
                      size={18}
                      color={theme.colors.textInverse}
                      style={{ marginLeft: 8 }}
                    />
                  </TouchableOpacity>
                </View>
              ) : (
                /* Mode B: Details Focus — Section Title + "View map" button */
                <View style={styles.expandedHeaderRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.sheetSectionTitle, { color: theme.colors.textPrimary }]}>
                      {detailsTitle}
                    </Text>
                    <Text
                      style={[styles.sheetSectionSub, { color: theme.colors.textSecondary }]}
                      numberOfLines={1}
                    >
                      {geocoding ? 'Locating...' : primaryTitle}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={collapseDetails}
                    style={[
                      styles.viewMapBtn,
                      {
                        backgroundColor: theme.colors.primaryBg,
                        borderColor: theme.colors.borderGold,
                      },
                    ]}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="map-outline"
                      size={15}
                      color={accent}
                      style={{ marginRight: 4 }}
                    />
                    <Text style={[styles.viewMapBtnText, { color: accent }]}>View map</Text>
                    <Ionicons name="chevron-down" size={15} color={accent} />
                  </TouchableOpacity>
                </View>
              )}
            </View>

            {/* Mode B: Form Scroll Area + Sticky Footer */}
            {isExpanded && (
              <>
                <ScrollView
                  style={{ flex: 1 }}
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.sheetScroll}
                  keyboardShouldPersistTaps="handled"
                  keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
                >
                  {children}
                </ScrollView>

                <View
                  style={[
                    styles.footer,
                    {
                      borderTopColor: theme.colors.border,
                      paddingBottom: Math.max(insets.bottom, 12),
                    },
                  ]}
                >
                  {footer}
                </View>
              </>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>

      {/* 4. Full-Screen Location Search Modal */}
      <Modal
        visible={isSearchModalVisible}
        animationType="slide"
        onRequestClose={() => setIsSearchModalVisible(false)}
      >
        <ScreenWrapper edges={['top', 'bottom']}>
          <View style={[styles.modalContainer, { backgroundColor: theme.colors.background }]}>
            <View style={{ paddingHorizontal: 16, paddingTop: 8 }}>
              {/* Modal Top Bar */}
              <View style={styles.modalHeaderRow}>
                <TouchableOpacity
                  onPress={() => setIsSearchModalVisible(false)}
                  style={styles.modalBackBtn}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons name="chevron-down" size={26} color={theme.colors.textPrimary} />
                </TouchableOpacity>
                <Text style={[styles.modalTitle, { color: theme.colors.textPrimary }]}>
                  Select a location
                </Text>
              </View>

              {/* Modal Search Input */}
              <View
                style={[
                  styles.modalSearchBox,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.border,
                  },
                ]}
              >
                <Ionicons name="search" size={18} color={accent} style={{ marginRight: 8 }} />
                <TextInput
                  autoFocus
                  value={searchQuery}
                  onChangeText={handleSearchChange}
                  placeholder={
                    `Search area, landmark in ${activeCity || DEFAULT_CITY}...`
                  }
                  placeholderTextColor={theme.colors.textSecondary}
                  style={[styles.modalSearchInput, { color: theme.colors.textPrimary }]}
                  autoCorrect={false}
                  spellCheck={false}
                  returnKeyType="search"
                  onSubmitEditing={Keyboard.dismiss}
                />
                {searching ? (
                  <ActivityIndicator size="small" color={accent} />
                ) : searchQuery ? (
                  <TouchableOpacity
                    onPress={() => {
                      setSearchQuery('');
                      setSearchResults([]);
                    }}
                    hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                  >
                    <Ionicons name="close-circle" size={18} color={theme.colors.textSecondary} />
                  </TouchableOpacity>
                ) : null}
              </View>

              {/* "Use current location" Card */}
              <TouchableOpacity
                onPress={handleUseCurrentLocation}
                style={[
                  styles.modalGpsCard,
                  {
                    backgroundColor: theme.colors.surface,
                    borderColor: theme.colors.border,
                  },
                ]}
                activeOpacity={0.8}
              >
                <View style={[styles.modalGpsIconWrap, { backgroundColor: theme.colors.primaryBg }]}>
                  <Ionicons name="locate" size={20} color={accent} />
                </View>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={[styles.modalGpsTitle, { color: accent }]}>
                    Use current location
                  </Text>
                  <Text
                    style={[styles.modalGpsSub, { color: theme.colors.textSecondary }]}
                    numberOfLines={1}
                  >
                    {geocoding ? 'Detecting address...' : formattedAddress}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={theme.colors.textSecondary} />
              </TouchableOpacity>

              {/* Section Header */}
              <View style={styles.modalSectionHeaderRow}>
                <Text style={[styles.modalSectionHeader, { color: theme.colors.textSecondary }]}>
                  {isTypingQuery ? 'SEARCH RESULTS' : 'NEARBY LOCATIONS'}
                </Text>
                {activeState ? (
                  <View
                    style={[
                      styles.modalStateBadge,
                      {
                        backgroundColor: theme.colors.primaryBg,
                        borderColor: theme.colors.borderGold,
                      },
                    ]}
                  >
                    <Text style={[styles.modalStateTag, { color: accent }]}>{activeState}</Text>
                  </View>
                ) : null}
              </View>
            </View>

            <FlatList
              data={modalList}
              keyExtractor={(item) => item.id}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              showsVerticalScrollIndicator={false}
              style={{ flex: 1 }}
              contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 30 }}
              ItemSeparatorComponent={() => (
                <View style={[styles.modalSeparator, { backgroundColor: theme.colors.border }]} />
              )}
              ListEmptyComponent={
                loadingNearby || searching ? (
                  <View style={styles.modalLoadingWrap}>
                    <ActivityIndicator size="small" color={accent} />
                    <Text style={[styles.modalLoadingText, { color: theme.colors.textSecondary }]}>
                      {searching ? 'Searching places...' : 'Finding nearby locations...'}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.modalLoadingWrap}>
                    <Text style={[styles.modalLoadingText, { color: theme.colors.textSecondary }]}>
                      {isTypingQuery
                        ? 'No locations found. Try another search term.'
                        : 'No nearby locations found. Try searching above.'}
                    </Text>
                  </View>
                )
              }
              renderItem={({ item }) => (
                <TouchableOpacity
                  onPress={() => handleSelectPrediction(item)}
                  style={styles.modalItemRow}
                  activeOpacity={0.7}
                >
                  <View style={styles.modalItemLeft}>
                    <Ionicons name="location-outline" size={20} color={accent} />
                    {item.distance ? (
                      <Text style={[styles.modalItemDistance, { color: theme.colors.textSecondary }]}>
                        {item.distance}
                      </Text>
                    ) : null}
                  </View>
                  <View style={styles.modalItemRight}>
                    <Text
                      style={[styles.modalItemTitle, { color: theme.colors.textPrimary }]}
                      numberOfLines={1}
                    >
                      {item.title}
                    </Text>
                    <Text
                      style={[styles.modalItemSubtitle, { color: theme.colors.textSecondary }]}
                      numberOfLines={2}
                    >
                      {item.subtitle}
                    </Text>
                  </View>
                </TouchableOpacity>
              )}
            />
          </View>
        </ScreenWrapper>
      </Modal>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },

  /* Header */
  header: {
    height: HEADER_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    zIndex: 100,
  },
  backBtn: {
    marginRight: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 42,
    borderRadius: 21,
    borderWidth: 1.2,
  },
  searchBarPlaceholder: {
    flex: 1,
    fontSize: 13.5,
  },

  /* Dynamic Map Section */
  mapContainer: {
    width: '100%',
    position: 'relative',
    overflow: 'hidden',
  },
  centerPinWrapper: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
    marginBottom: 20,
  },
  pinMarker: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinInnerDot: {
    position: 'absolute',
    top: 12,
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  pinGroundShadow: {
    width: 14,
    height: 5,
    borderRadius: 7,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    marginTop: -4,
  },
  currentLocationFloating: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 12,
    alignItems: 'center',
    zIndex: 25,
  },
  currentLocationBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 22,
    borderWidth: 1.2,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 6,
  },
  currentLocationText: {
    fontSize: 13,
    fontWeight: '700',
    marginLeft: 6,
  },
  miniMapPill: {
    position: 'absolute',
    bottom: 10,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 14,
    zIndex: 20,
  },
  miniMapPillText: {
    fontSize: 11.5,
    fontWeight: '700',
  },

  /* Dynamic Details Section */
  detailsContainer: {
    flex: 1,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1.5,
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 12,
  },
  sheetHandleArea: {
    paddingTop: 8,
    paddingBottom: 6,
    paddingHorizontal: 16,
    alignItems: 'center',
    width: '100%',
  },
  handleBar: {
    width: 42,
    height: 4.5,
    borderRadius: 3,
    marginBottom: 8,
  },

  /* Mode A: Collapsed Content */
  collapsedContent: {
    width: '100%',
    paddingTop: 2,
    paddingBottom: 4,
  },
  detectedAddressCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1.2,
    marginBottom: 10,
  },
  detectedIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detectedPrimaryTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  detectedSubtitle: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16,
  },
  changeBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  changeBadgeText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  confirmLocationBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
    borderRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 8,
    elevation: 6,
  },
  confirmLocationBtnText: {
    fontSize: 14.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },

  /* Mode B: Expanded Content */
  expandedHeaderRow: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    paddingHorizontal: 2,
  },
  sheetSectionTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    letterSpacing: 0.1,
  },
  sheetSectionSub: {
    fontSize: 12,
    marginTop: 1,
  },
  viewMapBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
  },
  viewMapBtnText: {
    fontSize: 12,
    fontWeight: '700',
    marginRight: 2,
  },
  sheetScroll: {
    paddingHorizontal: 18,
    paddingTop: 4,
    paddingBottom: 20,
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: 1,
  },

  /* Search Modal */
  modalContainer: { flex: 1 },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalBackBtn: {
    marginRight: 10,
    padding: 2,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
  },
  modalSearchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 46,
    borderRadius: 12,
    borderWidth: 1.2,
    marginBottom: 12,
  },
  modalSearchInput: {
    flex: 1,
    fontSize: 14,
  },
  modalGpsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 14,
  },
  modalGpsIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  modalGpsTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
  modalGpsSub: {
    fontSize: 12,
    marginTop: 2,
  },
  modalSectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  modalSectionHeader: {
    fontSize: 11.5,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  modalStateBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  modalStateTag: {
    fontSize: 11,
    fontWeight: '700',
  },
  modalSeparator: {
    height: 1,
    opacity: 0.5,
  },
  modalLoadingWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    gap: 8,
  },
  modalLoadingText: {
    fontSize: 13,
    textAlign: 'center',
  },
  modalItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
  },
  modalItemLeft: {
    width: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  modalItemDistance: {
    fontSize: 10.5,
    fontWeight: '600',
    marginTop: 3,
  },
  modalItemRight: {
    flex: 1,
  },
  modalItemTitle: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  modalItemSubtitle: {
    fontSize: 12,
    marginTop: 2,
    lineHeight: 16,
  },
});
