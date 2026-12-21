import React, { useEffect, useCallback } from 'react';
import { View, ActivityIndicator, Linking } from 'react-native';
import { NavigationContainer, DefaultTheme, DarkTheme } from '@react-navigation/native';
import { navigationRef } from './navigationRef';
import { useSelector, useDispatch } from 'react-redux';
import { loadUser } from '../store/slices/authSlice';
import { loadSavedTheme } from '../store/slices/themeSlice';
import { useTheme } from '../theme/ThemeContext';
import { USER_ROLES } from '../utils/constants';
import AuthStack from './AuthStack';
import CustomerTabs from './CustomerTabs';
import HelperTabs from './HelperTabs';
import OwnerTabs from './OwnerTabs';
import AdminTabs from './AdminTabs';
import { AppDispatch, RootState } from '../store';
import { usePushNotifications } from '../hooks/usePushNotifications';
import type * as Notifications from 'expo-notifications';
import { isRunningInExpoGo } from 'expo';

console.log('[STARTUP] AppNavigator.tsx module evaluated');

export default function AppNavigator() {
  const dispatch = useDispatch<AppDispatch>();
  const { isLoggedIn, user } = useSelector((state: RootState) => state.auth);
  const { theme } = useTheme();
  const [isReady, setIsReady] = React.useState(false);

  console.log('[STARTUP] AppNavigator rendering, isReady=', isReady, 'isLoggedIn=', isLoggedIn);

  useEffect(() => {
    Promise.all([
      dispatch(loadSavedTheme() as any),
      dispatch(loadUser() as any),
    ]).finally(() => setIsReady(true));
  }, [dispatch]);

  // Handle deep links — laundroflow://register?code=XXXX or laundroflow://set-password?token=XXXX
  const handleDeepLink = useCallback((url: string | null) => {
    if (!url) return;
    try {
      const queryString = url.includes('?') ? url.split('?')[1] : '';
      const params = new URLSearchParams(queryString);
      const refCode = params.get('ref') || params.get('referral') || params.get('code');
      const token = params.get('token');
      const path = url.replace(/^[a-zA-Z0-9+\-.]+:\/\//, '').split('?')[0];

      if ((path === 'register' || path.endsWith('/register')) && !isLoggedIn && navigationRef.current) {
        const safeRef = refCode && /^[A-Za-z0-9_-]{2,32}$/.test(refCode) ? refCode : undefined;
        (navigationRef.current as any).navigate('Register', safeRef ? { referralCode: safeRef } : undefined);
      } else if (
        (path === 'set-password' || path === 'reset-password' || path.endsWith('/set-password') || path.endsWith('/reset-password')) &&
        !isLoggedIn &&
        token &&
        /^[A-Za-z0-9._-]{16,}$/.test(token) &&
        navigationRef.current
      ) {
        // Navigate to SetPassword screen with reset token
        (navigationRef.current as any).navigate('SetPassword', { token });
      }
    } catch (e) {
      if (__DEV__) console.warn('Error parsing deep link:', e);
    }
  }, [isLoggedIn]);

  useEffect(() => {
    // Handle link that opened the app from cold start
    Linking.getInitialURL().then((url) => { if (url) handleDeepLink(url); });
    // Handle links while app is open
    const sub = Linking.addEventListener('url', ({ url }) => handleDeepLink(url));
    return () => sub.remove();
  }, [handleDeepLink]);

  // Handle notification taps — navigate to the right order detail screen
  const handleNotificationTap = useCallback((notification: Notifications.Notification) => {
    const data = notification.request.content.data as any;
    if (!navigationRef.current || !data) return;

    const orderId = data.orderId;
    if (typeof orderId !== 'string' || !/^[a-zA-Z0-9_-]+$/.test(orderId)) return;

    // Navigate based on the logged-in user's role
    if (user?.role === USER_ROLES.CUSTOMER) {
      navigationRef.current.navigate('Orders', { screen: 'OrderDetail', params: { orderId } });
    } else if (user?.role === USER_ROLES.OWNER) {
      navigationRef.current.navigate('Orders', { screen: 'OwnerOrderDetail', params: { orderId } });
    } else if (user?.role === USER_ROLES.HELPER) {
      navigationRef.current.navigate('HelperOrderDetail', { orderId });
    }
  }, [user?.role]);

  // Register for push notifications and set up listeners
  usePushNotifications({ onNotificationTap: handleNotificationTap });

  // Handle notification that launched the app from killed state (standalone builds only)
  useEffect(() => {
    if (isRunningInExpoGo()) return;
    try {
      const NotificationsMod = require('expo-notifications');
      NotificationsMod.getLastNotificationResponseAsync()
        .then((response: any) => {
          if (response?.notification) {
            // Slight delay to let the navigator mount
            setTimeout(() => handleNotificationTap(response.notification), 1000);
          }
        })
        .catch(() => {});
    } catch {}
  }, [isLoggedIn, handleNotificationTap]);

  if (!isReady) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.colors.background }}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  const getNavigator = () => {
    if (!isLoggedIn) return <AuthStack />;

    switch (user?.role) {
      case USER_ROLES.HELPER:
        return <HelperTabs />;
      case USER_ROLES.OWNER:
        return <OwnerTabs />;
      case USER_ROLES.SUPERADMIN:
        return <AdminTabs />;
      case USER_ROLES.CUSTOMER:
      default:
        return <CustomerTabs />;
    }
  };

  const linking = {
    prefixes: [
      'laundroflow://',
      'https://laundry-backend-eta.vercel.app',
    ],
    config: {
      screens: {
        SetPassword: 'set-password',
        Register: 'register',
      },
    },
  };

  const baseNavTheme = theme.mode === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...baseNavTheme,
    colors: {
      ...baseNavTheme.colors,
      primary: theme.colors.primary,
      background: theme.colors.background,
      card: theme.colors.surface,
      text: theme.colors.textPrimary,
      border: theme.colors.border,
      notification: theme.colors.primary,
    },
  };

  return (
    <NavigationContainer ref={navigationRef} linking={linking} theme={navTheme}>
      {getNavigator()}
    </NavigationContainer>
  );
}
