// LaundroFlow — Unified Location Search & Reverse Geocoding Service
import * as Location from 'expo-location';
import { INDIAN_STATES } from '../utils/constants';

declare const __DEV__: boolean;

// Cached last known state across the app session, defaults to Gujarat
let lastKnownState: string = 'Gujarat';

export const DEFAULT_CITY = 'Deesa';
export const DEFAULT_STATE = 'Gujarat';
export const DEFAULT_PINCODE = '385535';
export const DEFAULT_COORDS = { latitude: 24.2585, longitude: 72.1907 };

export function getLastKnownState(): string {
  return lastKnownState;
}

export function setLastKnownState(s: string) {
  if (s && s.trim()) lastKnownState = s.trim();
}

export interface PlaceResult {
  id: string;
  title: string;
  subtitle: string;
  latitude: number;
  longitude: number;
  distance?: string;
}

export function calculateDistanceLabel(lat1: number, lon1: number, lat2: number, lon2: number): string {
  const R = 6371e3; // meters
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const meters = Math.round(R * c);
  if (meters < 1000) return `${meters} m`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export async function getNearbyPlaces(
  userCoords: { latitude: number; longitude: number } = DEFAULT_COORDS,
  currentState?: string,
  currentCity: string = DEFAULT_CITY
): Promise<PlaceResult[]> {
  const target = [currentCity || DEFAULT_CITY, currentState || lastKnownState || DEFAULT_STATE]
    .filter(Boolean)
    .join(', ');
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(target)}&lat=${userCoords.latitude}&lon=${userCoords.longitude}&limit=10`;
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);
    const data = await res.json();
    if (data?.features?.length) {
      const list: PlaceResult[] = [];
      const seen = new Set<string>();
      for (const f of data.features) {
        const p = f.properties || {};
        const coords = f.geometry?.coordinates;
        if (!coords || coords.length < 2) continue;
        const lng = coords[0];
        const lat = coords[1];
        const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
        if (seen.has(key)) continue;
        seen.add(key);

        const title = p.name || p.street || p.district || p.city || 'Nearby place';
        const subParts = [p.name, p.street, p.district, p.city, p.state].filter(Boolean);
        const subtitle = Array.from(new Set(subParts)).join(', ') || title;
        const dist = calculateDistanceLabel(userCoords.latitude, userCoords.longitude, lat, lng);

        list.push({
          id: `nearby-${f.properties?.osm_id || Math.random()}`,
          title,
          subtitle,
          latitude: lat,
          longitude: lng,
          distance: dist,
        });
      }
      return list;
    }
  } catch (err) {
    if (__DEV__) console.log('Nearby places error:', err);
  }
  return [];
}

export interface DetailedAddress {
  formattedAddress: string;
  addressLine: string;
  landmark: string;
  city: string;
  state: string;
  pincode: string;
  latitude: number;
  longitude: number;
}

/**
 * Searches places by name or address using Native Geocoding, Photon (OSM) & Nominatim.
 * Automatically scopes and biases searches by the user's current state.
 */
export async function searchPlaces(
  query: string,
  userCoords: { latitude: number; longitude: number } = DEFAULT_COORDS,
  currentState?: string,
  currentCity: string = DEFAULT_CITY
): Promise<PlaceResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const targetState = currentState || lastKnownState || DEFAULT_STATE;
  const targetCity = currentCity || DEFAULT_CITY;
  const qLower = q.toLowerCase();
  const hasCity = targetCity && qLower.includes(targetCity.toLowerCase());
  const hasState = targetState && qLower.includes(targetState.toLowerCase());
  const scopedQuery = [q, !hasCity ? targetCity : '', !hasState ? targetState : '']
    .filter(Boolean)
    .join(', ');

  const results: PlaceResult[] = [];
  const seen = new Set<string>();

  const addResult = (
    id: string,
    title: string,
    subtitle: string,
    lat: number,
    lng: number
  ) => {
    if (typeof lat !== 'number' || typeof lng !== 'number' || isNaN(lat) || isNaN(lng)) return;
    const key = `${lat.toFixed(4)},${lng.toFixed(4)}`;
    if (seen.has(key)) return;
    seen.add(key);
    const dist = userCoords ? calculateDistanceLabel(userCoords.latitude, userCoords.longitude, lat, lng) : undefined;
    results.push({ id, title, subtitle, latitude: lat, longitude: lng, distance: dist });
  };

  // 1. Photon (fastest autocomplete for Indian landmarks & POIs)
  const fetchPhoton = async () => {
    try {
      const bias = `&lat=${userCoords.latitude}&lon=${userCoords.longitude}`;
      const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=10&lang=en${bias}`;
      const res = await fetch(url);
      const data = await res.json();
      if (data?.features?.length) {
        for (const f of data.features) {
          const p = f.properties || {};
          const coords = f.geometry?.coordinates;
          if (!coords || coords.length < 2) continue;
          const title = p.name || p.street || p.district || p.city || q;
          const subParts = [p.name, p.street, p.district, p.city, p.state].filter(Boolean);
          const subtitle = Array.from(new Set(subParts)).join(', ') || title;
          addResult(`photon-${f.properties?.osm_id || Math.random()}`, title, subtitle, coords[1], coords[0]);
        }
      }
    } catch (err) {
      if (__DEV__) console.log('Photon search error:', err);
    }
  };

  // 2. Native Geocoding (Google Play Services / Apple Maps)
  const fetchNative = async () => {
    try {
      const geoResults = await Location.geocodeAsync(scopedQuery);
      if (Array.isArray(geoResults) && geoResults.length > 0) {
        for (const item of geoResults.slice(0, 4)) {
          let title = q;
          let subtitle = `${targetState}, India`;
          try {
            const rev = await Location.reverseGeocodeAsync({ latitude: item.latitude, longitude: item.longitude });
            if (rev && rev.length > 0) {
              const r = rev[0];
              title = r.name || r.street || r.district || q;
              const parts = [r.name, r.street, r.district, r.subregion, r.city, r.region, r.postalCode].filter(Boolean);
              subtitle = Array.from(new Set(parts)).join(', ');
            }
          } catch {}
          addResult(`native-${item.latitude.toFixed(5)}-${item.longitude.toFixed(5)}`, title, subtitle, item.latitude, item.longitude);
        }
      }
    } catch (err) {
      if (__DEV__) console.log('Native geocode error:', err);
    }
  };

  // 3. Nominatim Fallback
  const fetchNominatim = async () => {
    try {
      const viewbox = userCoords
        ? `&viewbox=${userCoords.longitude - 0.5},${userCoords.latitude + 0.5},${userCoords.longitude + 0.5},${userCoords.latitude - 0.5}&bounded=0`
        : '';
      const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(q)}&format=json&addressdetails=1&limit=6&countrycodes=in${viewbox}`;
      const res = await fetch(url, { headers: { 'User-Agent': 'LaundroFlowApp/1.0' } });
      const data = await res.json();
      if (Array.isArray(data)) {
        for (const item of data) {
          const lat = parseFloat(item.lat);
          const lng = parseFloat(item.lon);
          const title = item.name || item.display_name?.split(',')[0] || q;
          addResult(`nom-${item.place_id || Math.random()}`, title, item.display_name || '', lat, lng);
        }
      }
    } catch (err) {
      if (__DEV__) console.log('Nominatim search error:', err);
    }
  };

  await Promise.allSettled([fetchPhoton(), fetchNative(), fetchNominatim()]);

  return results;
}

/**
 * Deduplicates and normalizes comma-separated address parts.
 */
export function deduplicateAddressTokens(...parts: (string | null | undefined)[]): string {
  const seen = new Set<string>();
  const tokens: string[] = [];
  for (const part of parts) {
    if (!part) continue;
    const split = part.split(',').map((s) => s.trim()).filter(Boolean);
    for (const item of split) {
      const lower = item.toLowerCase();
      if (!seen.has(lower)) {
        seen.add(lower);
        tokens.push(item);
      }
    }
  }
  return tokens.join(', ');
}

/**
 * Reverse geocodes coordinates to a detailed, structured address.
 */
export async function reverseGeocodeCoords(latitude: number, longitude: number): Promise<DetailedAddress> {
  let addressLine = '';
  let landmark = '';
  let city = '';
  let state = '';
  let pincode = '';
  let formattedAddress = '';

  // 1. Native Expo Location geocoding (Google Geocoder on Android, Apple Geocoder on iOS)
  try {
    const results = await Location.reverseGeocodeAsync({ latitude, longitude });
    if (results && results.length > 0) {
      const r = results[0];
      city = r.city || r.subregion || '';
      state = r.region || '';
      if (r.postalCode) {
        pincode = r.postalCode.replace(/[^0-9]/g, '').slice(0, 6);
      }
      addressLine = deduplicateAddressTokens(r.name, r.streetNumber, r.street);
      landmark = deduplicateAddressTokens(r.district, r.subregion);
      if (city && landmark.toLowerCase() === city.toLowerCase()) {
        landmark = '';
      }
      formattedAddress = deduplicateAddressTokens(addressLine, landmark, city, state, pincode);
    }
  } catch (err) {
    if (__DEV__) console.log('Native reverseGeocodeAsync error:', err);
  }

  // 2. OpenStreetMap Nominatim fallback if key fields are missing
  if (!formattedAddress || !city || !state || !pincode) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      const url = `https://nominatim.openstreetmap.org/reverse?lat=${latitude}&lon=${longitude}&format=json&addressdetails=1`;
      const res = await fetch(url, { headers: { 'User-Agent': 'LaundroFlowApp/1.0' }, signal: controller.signal });
      clearTimeout(timeout);
      const data = await res.json();
      if (data?.address) {
        const addr = data.address;
        if (!addressLine) {
          const house = addr.house_number || '';
          const road = addr.road || addr.pedestrian || addr.building || addr.amenity || '';
          addressLine = deduplicateAddressTokens(house, road, data.display_name?.split(',')[0]);
        }
        if (!landmark) {
          landmark = deduplicateAddressTokens(addr.suburb, addr.neighbourhood, addr.residential);
        }
        if (!city) {
          city = addr.city || addr.town || addr.village || addr.municipality || addr.state_district || '';
        }
        if (!state) {
          state = addr.state || '';
        }
        if (!pincode && addr.postcode) {
          pincode = addr.postcode.replace(/[^0-9]/g, '').slice(0, 6);
        }
        if (!formattedAddress) {
          formattedAddress = deduplicateAddressTokens(addressLine, landmark, city, state, pincode) || data.display_name || '';
        }
      }
    } catch (err) {
      if (__DEV__) console.log('Nominatim reverse fallback error:', err);
    }
  }

  // Clean city name (remove "District", "City", "Taluka" suffix)
  if (city) {
    city = city.replace(/\s+(District|City|Taluka)$/i, '').trim();
  }

  // Normalize state to match INDIAN_STATES entry
  if (state) {
    const sLower = state.toLowerCase().trim();
    const found =
      INDIAN_STATES.find((s) => s.toLowerCase() === sLower) ||
      INDIAN_STATES.find((s) => sLower.includes(s.toLowerCase()) || s.toLowerCase().includes(sLower));
    if (found) state = found;
    lastKnownState = state;
  }

  if (!formattedAddress) {
    formattedAddress = [addressLine, landmark, city, state].filter(Boolean).join(', ') || 'Selected Location';
  }

  return {
    formattedAddress,
    addressLine,
    landmark,
    city,
    state,
    pincode,
    latitude,
    longitude,
  };
}

/**
 * Gets device's current GPS position with real-time high accuracy (GPS satellite lock).
 */
export async function getCurrentGPSLocation(): Promise<{ latitude: number; longitude: number } | null> {
  let hasPerm = false;
  const perm = await Location.getForegroundPermissionsAsync();
  if (perm.status === 'granted') {
    hasPerm = true;
  } else {
    const req = await Location.requestForegroundPermissionsAsync();
    hasPerm = req.status === 'granted';
  }
  if (!hasPerm) return null;

  // 1. Try real-time high-accuracy satellite GPS fix first (accurate to 5-15 meters)
  try {
    const posPromise = Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });
    const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 6500));
    const loc = await Promise.race([posPromise, timeoutPromise]).catch(() => null);
    if (loc?.coords?.latitude && loc?.coords?.longitude) {
      return { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
    }
  } catch (err) {
    if (__DEV__) console.log('High accuracy GPS error:', err);
  }

  // 2. Fallback to balanced accuracy if satellite lock was slow/indoors
  try {
    const balancedPromise = Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    const timeoutPromise = new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000));
    const loc = await Promise.race([balancedPromise, timeoutPromise]).catch(() => null);
    if (loc?.coords?.latitude && loc?.coords?.longitude) {
      return { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
    }
  } catch {}

  // 3. Fallback to last known position only as a last resort
  try {
    const last = await Location.getLastKnownPositionAsync({});
    if (last?.coords?.latitude && last?.coords?.longitude) {
      return { latitude: last.coords.latitude, longitude: last.coords.longitude };
    }
  } catch {}

  return null;
}
