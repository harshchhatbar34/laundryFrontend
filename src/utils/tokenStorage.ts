import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SECURE_TOKEN_KEY = 'auth_token';
const LEGACY_TOKEN_KEY = '@token';

export async function getToken(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return AsyncStorage.getItem(LEGACY_TOKEN_KEY);
  }
  const token = await SecureStore.getItemAsync(SECURE_TOKEN_KEY);
  if (token) return token;

  // One-time migration from legacy AsyncStorage key
  const legacy = await AsyncStorage.getItem(LEGACY_TOKEN_KEY);
  if (legacy) {
    await SecureStore.setItemAsync(SECURE_TOKEN_KEY, legacy);
    await AsyncStorage.removeItem(LEGACY_TOKEN_KEY);
  }
  return legacy;
}

export async function setToken(token: string): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(LEGACY_TOKEN_KEY, token);
    return;
  }
  await SecureStore.setItemAsync(SECURE_TOKEN_KEY, token);
}

export async function removeToken(): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem(LEGACY_TOKEN_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(SECURE_TOKEN_KEY);
  await AsyncStorage.removeItem(LEGACY_TOKEN_KEY);
}
