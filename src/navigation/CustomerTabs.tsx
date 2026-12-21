import React, { useState, useEffect } from 'react';
import { StyleSheet, Platform } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { useSelector } from 'react-redux';
import { RootState } from '../store';
import { getOrders } from '../api/orders';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { navigationRef, getTabScreenOptions } from './navigationRef';

import HomeScreen from '../screens/home/HomeScreen';
import ServiceDetailScreen from '../screens/home/ServiceDetailScreen';
import BranchCatalogScreen from '../screens/home/BranchCatalogScreen';
import CartScreen from '../screens/order/CartScreen';
import OrderListScreen from '../screens/order/OrderListScreen';
import OrderDetailScreen from '../screens/order/OrderDetailScreen';
import RatingScreen from '../screens/order/RatingScreen';
import PricingScreen from '../screens/pricing/PricingScreen';
import CustomerProfileScreen from '../screens/profile/CustomerProfileScreen';
import AddressListScreen from '../screens/address/AddressListScreen';
import AddAddressScreen from '../screens/address/AddAddressScreen';
import NotificationListScreen from '../screens/notifications/NotificationListScreen';
import BranchNavigationScreen from '../screens/navigation/BranchNavigationScreen';
import ClosingNoticeViewScreen from '../screens/home/ClosingNoticeViewScreen';
import { LivingTabBarItem } from '../components/ui/LivingTabBarItem';
import FloatingPillTabBar from '../components/ui/FloatingPillTabBar';
import FloatingCartButton from '../components/ui/FloatingCartButton';

export type HomeStackParamList = {
  HomeMain: undefined;
  ClosingNotice: { notice: any };
  BranchCatalog: { branch: any; masters: any };
  BranchNavigation: { branch: any };
  ServiceDetail: { service: any; masters: any; branch?: any };
  Cart: undefined;
  Notifications: undefined;
};

export type OrderStackParamList = {
  OrderList: undefined;
  OrderDetail: { orderId: string };
  Rating: { orderId: string };
};

export type PricingStackParamList = {
  PricingMain: undefined;
  Cart: undefined;
  Notifications: undefined;
};

export type ProfileStackParamList = {
  ProfileMain: undefined;
  AddressList: undefined;
  AddAddress: { address?: any; addressId?: string } | undefined;
  Notifications: undefined;
};

export type CustomerTabParamList = {
  Home: undefined;
  Cart: undefined;
  Orders: undefined;
  Pricing: undefined;
  Profile: undefined;
};

const Tab = createBottomTabNavigator<CustomerTabParamList>();
const HomeStack = createNativeStackNavigator<HomeStackParamList>();
const OrderStack = createNativeStackNavigator<OrderStackParamList>();
const PricingStack = createNativeStackNavigator<PricingStackParamList>();
const ProfileStack = createNativeStackNavigator<ProfileStackParamList>();

function HomeStackScreen() {
  return (
    <HomeStack.Navigator id="HomeStack" screenOptions={{ headerShown: false }}>
      <HomeStack.Screen name="HomeMain" component={HomeScreen} />
      <HomeStack.Screen name="ClosingNotice" component={ClosingNoticeViewScreen} />
      <HomeStack.Screen name="BranchCatalog" component={BranchCatalogScreen} />
      <HomeStack.Screen name="BranchNavigation" component={BranchNavigationScreen} />
      <HomeStack.Screen name="ServiceDetail" component={ServiceDetailScreen} />
      <HomeStack.Screen name="Cart" component={CartScreen} />
      <HomeStack.Screen name="Notifications" component={NotificationListScreen} />
    </HomeStack.Navigator>
  );
}

function OrderStackScreen() {
  return (
    <OrderStack.Navigator id="OrderStack" screenOptions={{ headerShown: false }}>
      <OrderStack.Screen name="OrderList" component={OrderListScreen} />
      <OrderStack.Screen name="OrderDetail" component={OrderDetailScreen} />
      <OrderStack.Screen name="Rating" component={RatingScreen} />
    </OrderStack.Navigator>
  );
}

function PricingStackScreen() {
  return (
    <PricingStack.Navigator id="PricingStack" screenOptions={{ headerShown: false }}>
      <PricingStack.Screen name="PricingMain" component={PricingScreen} />
      <PricingStack.Screen name="Cart" component={CartScreen} />
      <PricingStack.Screen name="Notifications" component={NotificationListScreen} />
    </PricingStack.Navigator>
  );
}

function ProfileStackScreen() {
  return (
    <ProfileStack.Navigator id="ProfileStack" screenOptions={{ headerShown: false }}>
      <ProfileStack.Screen name="ProfileMain" component={CustomerProfileScreen} />
      <ProfileStack.Screen name="AddressList" component={AddressListScreen} />
      <ProfileStack.Screen name="AddAddress" component={AddAddressScreen} />
      <ProfileStack.Screen name="Notifications" component={NotificationListScreen} />
    </ProfileStack.Navigator>
  );
}

function CustomerTabShell({ navigation }: { navigation?: any }) {
  const { theme, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const tabBarHeight = 52 + (Platform.OS === 'android' ? Math.max(insets.bottom, 12) : Math.max(insets.bottom, 14));
  const cart = useSelector((s: RootState) => s.orders.cart);
  const cartItemCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const [updateCount, setUpdateCount] = useState(0);

  // Track current route safely to conditionally hide floating cart button on Cart screen
  const [currentRouteName, setCurrentRouteName] = useState<string>('');

  useEffect(() => {
    const updateRoute = () => {
      try {
        const route = navigationRef.getCurrentRoute();
        setCurrentRouteName(route?.name || '');
      } catch {}
    };

    const unsubscribe = navigationRef.addListener('state', updateRoute);
    if (navigationRef.isReady()) {
      updateRoute();
    }
    return () => {
      if (typeof unsubscribe === 'function') {
        unsubscribe();
      }
    };
  }, []);

  const isCartScreen = currentRouteName === 'Cart';

  useEffect(() => {
    const fetchUpdateCount = async (isSilent = false) => {
      try {
        const res = await getOrders(undefined, isSilent ? { hideLoader: true } : undefined);
        const orders = Array.isArray(res?.data) ? res.data : res?.data?.orders || [];
        const count = orders.filter((o: any) => o.billUpdated && !o.billConfirmed).length;
        setUpdateCount(count);
      } catch (e) {
        console.log(e);
      }
    };

    fetchUpdateCount(false);
    const interval = setInterval(() => fetchUpdateCount(true), 15000);
    return () => clearInterval(interval);
  }, []);

  const handleOpenCart = () => {
    if (navigationRef.isReady()) {
      navigationRef.navigate('Home', { screen: 'Cart' });
    } else {
      (navigation as any)?.navigate('Home', { screen: 'Cart' });
    }
  };

  return (
    <View style={[styles.rootWrap, { backgroundColor: theme.colors.background }]}>
      <Tab.Navigator
        id="CustomerTabs"
        backBehavior="history"
        tabBar={(props) => <FloatingPillTabBar {...props} />}
        screenOptions={getTabScreenOptions(theme.colors.tabBar, theme.colors.border, insets.bottom)}
      >
        <Tab.Screen
          name="Home"
          component={HomeStackScreen}
          options={{
            tabBarIcon: ({ focused }) => (
              <LivingTabBarItem
                name="home"
                label="Home"
                focused={focused}
                activeColor={theme.colors.tabBarActive}
                inactiveColor={theme.colors.tabBarInactive}
              />
            ),
          }}
          listeners={({ navigation: tabNav }) => ({
            tabPress: (e) => {
              (e as any).preventDefault();
              (tabNav as any).navigate('Home', { screen: 'HomeMain' });
            },
          })}
        />
        <Tab.Screen
          name="Cart"
          component={CartScreen}
          options={{
            tabBarIcon: ({ focused }) => (
              <LivingTabBarItem
                name="cart"
                label="Cart"
                focused={focused}
                activeColor={theme.colors.tabBarActive}
                inactiveColor={theme.colors.tabBarInactive}
                badgeCount={cartItemCount}
              />
            ),
          }}
        />
        <Tab.Screen
          name="Orders"
          component={OrderStackScreen}
          options={{
            tabBarIcon: ({ focused }) => (
              <LivingTabBarItem
                name="orders"
                label="Orders"
                focused={focused}
                activeColor={theme.colors.tabBarActive}
                inactiveColor={theme.colors.tabBarInactive}
                badgeCount={updateCount}
              />
            ),
          }}
          listeners={({ navigation: tabNav }) => ({
            tabPress: (e) => {
              (e as any).preventDefault();
              (tabNav as any).navigate('Orders', { screen: 'OrderList' });
            },
          })}
        />
        <Tab.Screen
          name="Pricing"
          component={PricingStackScreen}
          options={{
            tabBarIcon: ({ focused }) => (
              <LivingTabBarItem
                name="pricing"
                label="Pricing"
                focused={focused}
                activeColor={theme.colors.tabBarActive}
                inactiveColor={theme.colors.tabBarInactive}
              />
            ),
          }}
          listeners={({ navigation: tabNav }) => ({
            tabPress: (e) => {
              (e as any).preventDefault();
              (tabNav as any).navigate('Pricing', { screen: 'PricingMain' });
            },
          })}
        />
        <Tab.Screen
          name="Profile"
          component={ProfileStackScreen}
          listeners={({ navigation: tabNav }) => ({
            tabPress: (e) => {
              (e as any).preventDefault();
              (tabNav as any).navigate('Profile', { screen: 'ProfileMain' });
            },
          })}
        />
      </Tab.Navigator>

      {/* Floating Cart Icon on bottom right (visible across customer tabs, hidden on Cart screen) */}
      {!isCartScreen ? (
        <FloatingCartButton
          bottomOffset={tabBarHeight + 22}
          collapsedBottomOffset={Platform.OS === 'android' ? Math.max(insets.bottom, 12) : Math.max(insets.bottom, 14)}
          onPress={handleOpenCart}
        />
      ) : null}
    </View>
  );
}

export default function CustomerTabs() {
  return <CustomerTabShell />;
}

const styles = StyleSheet.create({
  rootWrap: {
    flex: 1,
    position: 'relative',
  },
});

