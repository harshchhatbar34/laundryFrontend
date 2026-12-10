// LaundroFlow — AddBranchScreen
// Interactive center-pin map picker with unified geocoding/search and GeoJSON Point storage.

import React, { useState, useRef, useCallback } from 'react';
import { Keyboard } from 'react-native';
import { useDispatch } from 'react-redux';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { showToast } from '../../store/slices/uiSlice';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import StateDropdown from '../../components/ui/StateDropdown';
import CityDropdown from '../../components/ui/CityDropdown';
import LocationPickerLayout, { Coords } from '../../components/map/LocationPickerLayout';
import { createBranch, updateBranch } from '../../api/owner';
import { OwnerBranchStackParamList } from '../../navigation/OwnerTabs';
import {
  DetailedAddress,
  DEFAULT_CITY,
  DEFAULT_STATE,
  DEFAULT_PINCODE,
  DEFAULT_COORDS,
} from '../../services/locationSearch';

type Props = NativeStackScreenProps<OwnerBranchStackParamList, 'AddBranch'>;

export default function AddBranchScreen({ route, navigation }: Props) {
  const dispatch = useDispatch();
  const expandDetailsRef = useRef<(() => void) | null>(null);

  const params = (route.params as any) || {};
  const initialBranch = params.branch || params.branchData;
  const editId = params.branchId || initialBranch?._id || initialBranch?.id;
  const isEditing = Boolean(editId);

  const rawLat = parseFloat(initialBranch?.location?.coordinates?.[1]);
  const rawLng = parseFloat(initialBranch?.location?.coordinates?.[0]);
  const initialCoords: Coords | undefined =
    isEditing && Number.isFinite(rawLat) && Number.isFinite(rawLng)
      ? { latitude: rawLat, longitude: rawLng }
      : undefined;

  const [coords, setCoords] = useState<Coords>(initialCoords || DEFAULT_COORDS);
  const [form, setForm] = useState({
    name: initialBranch?.name || '',
    addressLine: initialBranch?.addressLine || '',
    landmark: initialBranch?.landmark || '',
    city: initialBranch?.city || DEFAULT_CITY,
    state: initialBranch?.state || DEFAULT_STATE,
    pincode: initialBranch?.pincode || DEFAULT_PINCODE,
    phone: initialBranch?.phone || '',
  });
  const [loading, setLoading] = useState(false);

  const set = (k: keyof typeof form, v: string) => setForm((p) => ({ ...p, [k]: v }));

  const handleAddressResolved = useCallback((res: DetailedAddress) => {
    setForm((prev) => ({
      ...prev,
      addressLine: prev.addressLine || res.addressLine,
      landmark: prev.landmark || res.landmark,
      city: res.city || prev.city,
      state: res.state || prev.state,
      pincode: res.pincode || prev.pincode,
    }));
  }, []);

  const handleSave = async () => {
    Keyboard.dismiss();
    if (!form.name.trim() || !form.addressLine.trim() || !form.city.trim() || !form.phone.trim()) {
      dispatch(showToast({ type: 'warning', message: 'Please fill branch name, address, city, and phone' }));
      expandDetailsRef.current?.();
      return;
    }

    setLoading(true);
    try {
      const branchPayload = {
        name: form.name.trim(),
        addressLine: form.addressLine.trim(),
        landmark: form.landmark.trim(),
        city: form.city.trim(),
        state: form.state.trim() || undefined,
        pincode: form.pincode.trim() || undefined,
        phone: form.phone.trim(),
        location: {
          type: 'Point',
          coordinates: [coords.longitude, coords.latitude],
        },
      };

      if (isEditing) {
        await updateBranch(editId as string, branchPayload);
        dispatch(showToast({ type: 'success', message: 'Branch updated successfully' }));
      } else {
        await createBranch(branchPayload);
        dispatch(showToast({ type: 'success', message: 'Branch created successfully' }));
      }
      navigation.goBack();
    } catch (e: any) {
      const msg = e?.response?.data?.message || (isEditing ? 'Failed to update branch' : 'Failed to create branch');
      dispatch(showToast({ type: 'error', message: msg }));
    } finally {
      setLoading(false);
    }
  };

  const initialSummary = initialBranch?.addressLine
    ? [initialBranch.addressLine, initialBranch.city].filter(Boolean).join(', ')
    : undefined;

  return (
    <LocationPickerLayout
      initialCoords={initialCoords}
      initialFormattedAddress={initialSummary}
      activeState={form.state || DEFAULT_STATE}
      activeCity={form.city || DEFAULT_CITY}
      defaultTitle="Selected Branch Location"
      detailsTitle="Enter branch details"
      onBack={() => navigation.goBack()}
      onCoordsChange={setCoords}
      onAddressResolved={handleAddressResolved}
      onRegisterExpand={(fn) => {
        expandDetailsRef.current = fn;
      }}
      footer={
        <Button
          title={isEditing ? 'Update Branch' : 'Create Branch'}
          onPress={handleSave}
          loading={loading}
          icon={isEditing ? 'save-outline' : 'storefront-outline'}
        />
      }
    >
      <Input
        label="Branch Name *"
        value={form.name}
        onChangeText={(v) => set('name', v)}
        icon="storefront-outline"
      />
      <Input
        label="Shop / Street Address *"
        value={form.addressLine}
        onChangeText={(v) => set('addressLine', v)}
        icon="location-outline"
      />
      <Input
        label="Landmark (Optional)"
        value={form.landmark}
        onChangeText={(v) => set('landmark', v)}
        icon="flag-outline"
      />
      <StateDropdown
        label="State"
        selectedState={form.state}
        onSelect={(selected) => {
          set('state', selected);
          set('city', '');
        }}
      />
      <CityDropdown
        label="City"
        selectedState={form.state}
        selectedCity={form.city}
        onSelect={(selected) => set('city', selected)}
      />
      <Input
        label="Pincode (6 digits)"
        value={form.pincode}
        onChangeText={(v) => set('pincode', v.replace(/\D/g, '').slice(0, 6))}
        icon="mail-outline"
        keyboardType="numeric"
        maxLength={6}
      />
      <Input
        label="Phone *"
        value={form.phone}
        onChangeText={(v) => set('phone', v)}
        icon="call-outline"
        keyboardType="phone-pad"
      />
    </LocationPickerLayout>
  );
}
