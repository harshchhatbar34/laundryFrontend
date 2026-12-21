// LaundroFlow — AddAddressScreen
// Interactive center-pin map picker with unified geocoding/search and GeoJSON Point storage.

import React, { useState, useRef, useCallback } from 'react';
import { View, Text, Keyboard } from 'react-native';
import { useDispatch } from 'react-redux';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { showToast } from '../../store/slices/uiSlice';
import Input from '../../components/ui/Input';
import Chip from '../../components/ui/Chip';
import StateDropdown from '../../components/ui/StateDropdown';
import CityDropdown from '../../components/ui/CityDropdown';
import PincodeDropdown from '../../components/ui/PincodeDropdown';
import Button from '../../components/ui/Button';
import LocationPickerLayout, { Coords } from '../../components/map/LocationPickerLayout';
import { useTheme } from '../../theme/ThemeContext';
import { addAddress, updateAddress } from '../../api/user';
import { ProfileStackParamList } from '../../navigation/CustomerTabs';
import {
  DetailedAddress,
  DEFAULT_CITY,
  DEFAULT_STATE,
  DEFAULT_PINCODE,
  DEFAULT_COORDS,
  searchPlaces,
} from '../../services/locationSearch';

type Props = NativeStackScreenProps<ProfileStackParamList, 'AddAddress'>;

const LABEL_OPTIONS = [
  { id: 'Home', icon: 'home-outline' as const },
  { id: 'Office', icon: 'briefcase-outline' as const },
  { id: 'Other', icon: 'location-outline' as const },
];

export default function AddAddressScreen({ route, navigation }: Props) {
  const { theme } = useTheme();
  const dispatch = useDispatch();
  const expandDetailsRef = useRef<(() => void) | null>(null);

  const params = (route.params as any) || {};
  const initialAddress = params.address || params.addressData;
  const editId = params.addressId || initialAddress?._id;
  const isEditing = Boolean(editId);

  const rawLat = parseFloat(initialAddress?.location?.coordinates?.[1]);
  const rawLng = parseFloat(initialAddress?.location?.coordinates?.[0]);
  const initialCoords: Coords | undefined =
    isEditing && Number.isFinite(rawLat) && Number.isFinite(rawLng)
      ? { latitude: rawLat, longitude: rawLng }
      : undefined;

  const [coords, setCoords] = useState<Coords>(initialCoords || DEFAULT_COORDS);
  const [form, setForm] = useState({
    label: initialAddress?.label || 'Home',
    addressLine1: initialAddress?.addressLine1 || '',
    addressLine2: initialAddress?.addressLine2 || '',
    city: initialAddress?.city || DEFAULT_CITY,
    state: initialAddress?.state || DEFAULT_STATE,
    pincode: initialAddress?.pincode || DEFAULT_PINCODE,
  });
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{
    addressLine1?: string;
    city?: string;
    state?: string;
    pincode?: string;
  }>({});

  const set = (k: keyof typeof form, v: string) => {
    setForm((p) => ({ ...p, [k]: v }));
    if (errors[k as keyof typeof errors]) {
      setErrors((e) => ({ ...e, [k]: undefined }));
    }
  };

  const handleAddressResolved = useCallback((res: DetailedAddress) => {
    setForm((prev) => ({
      ...prev,
      addressLine1: prev.addressLine1 || res.addressLine,
      addressLine2: prev.addressLine2 || res.landmark,
      city: res.city || prev.city,
      state: res.state || prev.state,
      pincode: res.pincode || prev.pincode,
    }));
  }, []);

  const handleSave = async () => {
    Keyboard.dismiss();
    const e: typeof errors = {};
    if (!form.addressLine1.trim()) e.addressLine1 = 'Required';
    if (!form.city.trim()) e.city = 'Required';
    if (!form.state.trim()) e.state = 'Required';
    if (!form.pincode.trim()) e.pincode = 'Required';
    setErrors(e);
    if (Object.keys(e).length) {
      expandDetailsRef.current?.();
      return;
    }

    setLoading(true);
    try {
      let finalCoords = coords;
      const isFallback =
        (Math.abs(coords.latitude - DEFAULT_COORDS.latitude) < 0.0001 &&
          Math.abs(coords.longitude - DEFAULT_COORDS.longitude) < 0.0001) ||
        (Math.abs(coords.latitude - 23.0225) < 0.0001 &&
          Math.abs(coords.longitude - 72.5714) < 0.0001);
      if (isFallback) {
        const matches = await searchPlaces(`${form.addressLine1.trim()} ${form.city.trim()} ${form.pincode.trim()}`).catch(() => []);
        if (matches?.[0]?.latitude && matches?.[0]?.longitude) {
          finalCoords = { latitude: matches[0].latitude, longitude: matches[0].longitude };
        }
      }

      const payload = {
        label: form.label,
        addressLine1: form.addressLine1.trim(),
        addressLine2: form.addressLine2.trim(),
        city: form.city.trim(),
        state: form.state.trim(),
        pincode: form.pincode.trim(),
        location: {
          type: 'Point',
          coordinates: [finalCoords.longitude, finalCoords.latitude],
        },
      };

      if (isEditing) {
        await updateAddress(editId as string, payload);
        dispatch(showToast({ type: 'success', message: 'Address updated successfully' }));
      } else {
        await addAddress(payload);
        dispatch(showToast({ type: 'success', message: 'Address saved successfully' }));
      }
      navigation.goBack();
    } catch (err: any) {
      dispatch(
        showToast({
          type: 'error',
          message:
            err?.response?.data?.message ||
            (isEditing ? 'Failed to update address' : 'Failed to save address'),
        })
      );
    } finally {
      setLoading(false);
    }
  };

  const initialSummary = initialAddress?.addressLine1
    ? [initialAddress.addressLine1, initialAddress.addressLine2, initialAddress.city]
        .filter(Boolean)
        .join(', ')
    : undefined;

  return (
    <LocationPickerLayout
      initialCoords={initialCoords}
      initialFormattedAddress={initialSummary}
      activeState={form.state || DEFAULT_STATE}
      activeCity={form.city || DEFAULT_CITY}
      defaultTitle="Selected Delivery Location"
      onBack={() => navigation.goBack()}
      onCoordsChange={setCoords}
      onAddressResolved={handleAddressResolved}
      onRegisterExpand={(fn) => {
        expandDetailsRef.current = fn;
      }}
      footer={
        <Button
          title={isEditing ? 'Save Changes' : 'Save Address'}
          onPress={handleSave}
          loading={loading}
          icon={isEditing ? 'save-outline' : 'checkmark-outline'}
        />
      }
    >
      <Text
        style={[
          theme.typography.labelSmall,
          { color: theme.colors.textSecondary, marginBottom: 8, marginLeft: 4 },
        ]}
      >
        Save address as
      </Text>
      <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
        {LABEL_OPTIONS.map((opt) => (
          <Chip
            key={opt.id}
            label={opt.id}
            selected={form.label === opt.id}
            onPress={() => set('label', opt.id)}
            icon={opt.icon}
          />
        ))}
      </View>

      <Input
        label="House / Flat / Building / Street *"
        value={form.addressLine1}
        onChangeText={(v) => set('addressLine1', v)}
        icon="location-outline"
        error={errors.addressLine1}
      />
      <Input
        label="Landmark / Area (Optional)"
        value={form.addressLine2}
        onChangeText={(v) => set('addressLine2', v)}
        icon="flag-outline"
      />

      <StateDropdown
        label="State"
        selectedState={form.state}
        onSelect={(selected) => {
          set('state', selected);
          set('city', '');
        }}
        error={errors.state}
      />

      <CityDropdown
        label="City"
        selectedState={form.state}
        selectedCity={form.city}
        onSelect={(selected) => {
          set('city', selected);
          set('pincode', '');
        }}
        error={errors.city}
      />

      <PincodeDropdown
        label="Pincode"
        selectedCity={form.city}
        selectedPincode={form.pincode}
        onSelect={(selected) => set('pincode', selected)}
        error={errors.pincode}
      />
    </LocationPickerLayout>
  );
}
