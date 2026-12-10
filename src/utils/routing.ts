// LaundroFlow — Routing Utilities
// Provides OSRM route fetching, Nominatim geocoding, and Google Maps deep linking

import { Linking, Platform } from 'react-native';
import axios from 'axios';

export interface Coords {
  latitude: number;
  longitude: number;
}

export interface RouteInfo {
  polylineCoords: Coords[];
  distanceMeters: number;
  durationSeconds: number;
}

/**
 * Fetches a driving route from OSRM (free, no API key required).
 */
export async function getRoute(origin: Coords, destination: Coords): Promise<RouteInfo | null> {
  try {
    const url =
      `https://router.project-osrm.org/route/v1/driving/` +
      `${origin.longitude},${origin.latitude};${destination.longitude},${destination.latitude}` +
      `?overview=full&geometries=geojson`;

    const res = await axios.get(url, { timeout: 12000 });
    const route = res.data?.routes?.[0];
    if (!route) return null;

    const polylineCoords: Coords[] = route.geometry.coordinates.map(
      ([lng, lat]: [number, number]) => ({ latitude: lat, longitude: lng })
    );

    return {
      polylineCoords,
      distanceMeters: route.distance,
      durationSeconds: route.duration,
    };
  } catch (e) {
    if (__DEV__) console.warn('[Routing] OSRM route fetch failed:', e);
    return null;
  }
}

import * as Location from 'expo-location';

export async function geocodeAddress(address: string): Promise<Coords | null> {
  try {
    // 1. Native device geocoder (Google Play Services on Android, Apple Geocoder on iOS)
    try {
      const nativePromise = Location.geocodeAsync(address);
      const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 3500));
      const res: any = await Promise.race([nativePromise, timeoutPromise]);
      if (Array.isArray(res) && res.length > 0 && res[0].latitude && res[0].longitude) {
        return { latitude: res[0].latitude, longitude: res[0].longitude };
      }
    } catch (nativeErr) {
      if (__DEV__) console.log('[Geocoding] Native geocode failed, trying fallbacks:', nativeErr);
    }

    // 2. Google Geocoding API if key is available
    const googleKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY;
    if (googleKey) {
      try {
        const googleUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${googleKey}`;
        const res = await axios.get(googleUrl, { timeout: 3500 });
        const loc = res.data?.results?.[0]?.geometry?.location;
        if (loc?.lat && loc?.lng) {
          return { latitude: loc.lat, longitude: loc.lng };
        }
      } catch (err) {}
    }

    // 3. Fallback to single quick Nominatim query with 3.5s timeout
    try {
      const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(address)}&format=json&limit=1&countrycodes=in`;
      const res = await axios.get(url, {
        headers: { 'User-Agent': 'LaundroFlow-App/1.0' },
        timeout: 3500,
      });
      const result = res.data?.[0];
      if (result?.lat && result?.lon) {
        return { latitude: parseFloat(result.lat), longitude: parseFloat(result.lon) };
      }
    } catch (err) {}

    return null;
  } catch (e) {
    if (__DEV__) console.warn('[Routing] Geocoding failed:', e);
    return null;
  }
}

/**
 * Builds a single address string from an address object for geocoding.
 */
export function buildAddressString(address: {
  addressLine1?: string;
  addressLine2?: string;
  city?: string;
  state?: string;
  pincode?: string;
}): string {
  return [
    address.addressLine1,
    address.addressLine2,
    address.city,
    address.state,
    address.pincode,
    'India',
  ]
    .filter(Boolean)
    .join(', ');
}

/** Formats meters to a human-readable distance string. */
export function formatDistance(meters: number): string {
  if (meters < 1000) return `${Math.round(meters)} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

/** Formats seconds to a human-readable duration string. */
export function formatDuration(seconds: number): string {
  const mins = Math.round(seconds / 60);
  if (mins < 60) return `${mins} min`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem > 0 ? `${hrs}h ${rem}m` : `${hrs}h`;
}

/**
 * Opens Google Maps (or Apple Maps on iOS) with turn-by-turn navigation / location search.
 * Uses native geo: scheme on Android and comgooglemaps:// on iOS so Google Maps
 * natively searches and pins the destination address.
 */
export function openGoogleMapsNavigation(
  destLat: number | null | undefined,
  destLng: number | null | undefined,
  destAddress?: string,
): void {
  const hasCoords =
    destLat != null &&
    destLng != null &&
    !isNaN(Number(destLat)) &&
    !isNaN(Number(destLng)) &&
    Number(destLat) !== 0 &&
    Number(destLng) !== 0;

  const cleanAddress = destAddress ? destAddress.trim() : '';
  const hasAddress = cleanAddress.length > 0;

  if (!hasCoords && !hasAddress) {
    if (__DEV__) console.warn('[Routing] openGoogleMapsNavigation: no coords or address provided');
    return;
  }

  const encodedAddress = encodeURIComponent(cleanAddress);

  if (Platform.OS === 'ios') {
    const appleUrl = hasAddress
      ? `maps://app?q=${encodedAddress}`
      : `maps://app?daddr=${destLat},${destLng}`;
    const googleUrl = hasAddress
      ? `comgooglemaps://?q=${encodedAddress}`
      : `comgooglemaps://?daddr=${destLat},${destLng}&directionsmode=driving`;

    Linking.canOpenURL(googleUrl).then((supported) => {
      Linking.openURL(supported ? googleUrl : appleUrl).catch(() => {
        Linking.openURL(appleUrl).catch((err) => {
          if (__DEV__) console.warn('[Routing] Failed to open iOS maps:', err);
        });
      });
    });
  } else {
    // Android: Use native geo: intent scheme for direct address search in Google Maps app
    const fallbackUrl = `https://www.google.com/maps/search/?api=1&query=${encodedAddress || `${destLat},${destLng}`}`;
    let primaryUrl = fallbackUrl;

    if (hasAddress) {
      if (hasCoords) {
        primaryUrl = `geo:${destLat},${destLng}?q=${encodedAddress}`;
      } else {
        primaryUrl = `geo:0,0?q=${encodedAddress}`;
      }
    } else if (hasCoords) {
      primaryUrl = `google.navigation:q=${destLat},${destLng}`;
    }

    Linking.openURL(primaryUrl).catch(() => {
      Linking.openURL(fallbackUrl).catch((err) => {
        if (__DEV__) console.warn('[Routing] Failed to open Android maps:', err);
      });
    });
  }
}
