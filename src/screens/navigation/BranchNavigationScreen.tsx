// LaundroFlow — BranchNavigationScreen
// Shows a navigation map from the user's current location to a branch.
// Used by customers from the BranchCatalogScreen.

import React from 'react';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { HomeStackParamList } from '../../navigation/CustomerTabs';
import NavigationMapView from '../../components/map/NavigationMapView';

type Props = NativeStackScreenProps<HomeStackParamList, 'BranchNavigation'>;

export default function BranchNavigationScreen({ route, navigation }: Props) {
  const { branch } = route.params;

  // Branch location is stored as GeoJSON [lng, lat]
  const rawLat = branch?.location?.coordinates?.[1] ?? branch?.latitude;
  const rawLng = branch?.location?.coordinates?.[0] ?? branch?.longitude;
  const lat = Number(rawLat);
  const lng = Number(rawLng);

  const destination = {
    latitude: Number.isFinite(lat) && lat !== 0 ? lat : 23.0225,
    longitude: Number.isFinite(lng) && lng !== 0 ? lng : 72.5714,
  };

  return (
    <NavigationMapView
      destination={destination}
      destinationLabel={branch?.name || 'Branch'}
      destinationSubLabel={[branch?.addressLine, branch?.city, branch?.pincode].filter(Boolean).join(', ')}
      onBack={() => navigation.goBack()}
    />
  );
}
