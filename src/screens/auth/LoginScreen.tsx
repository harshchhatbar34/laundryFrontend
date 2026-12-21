import React, { useState } from 'react';
import { View, Text, Image, ScrollView, TouchableOpacity, KeyboardAvoidingView, Platform, StyleSheet, TouchableWithoutFeedback, Keyboard } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useDispatch } from 'react-redux';
import ScreenWrapper from '../../components/ui/ScreenWrapper';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import { useTheme } from '../../theme/ThemeContext';
import { isValidEmail, isValidPassword } from '../../utils/helpers';
import { APP_NAME } from '../../utils/constants';
import { login } from '../../store/slices/authSlice';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AuthStackParamList } from '../../navigation/AuthStack';
import { AppDispatch } from '../../store';
import api from '../../api/client';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export default function LoginScreen({ navigation }: Props) {
  const { theme } = useTheme();
  const dispatch = useDispatch<AppDispatch>();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string; general?: string }>({});

  const validate = () => {
    const e: { email?: string; password?: string; general?: string } = {};
    if (!email.trim()) e.email = 'Email is required';
    else if (!isValidEmail(email)) e.email = 'Invalid email format';
    if (!password) e.password = 'Password is required';
    else if (!isValidPassword(password)) e.password = 'Min 6 characters';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleLogin = async () => {
    if (!validate()) return;
    setLoading(true);
    setErrors({});
    try {
      const response = await api.post(
        '/api/auth/login',
        { email: email.trim().toLowerCase(), password },
        { validateStatus: () => true }
      );

      const data = response.data;

      if (!data?.success && data?.requiresVerification && data?.data?.userId) {
        navigation.navigate('VerifyOTP', {
          userId: data.data.userId,
          email: data.data.email,
        });
        return;
      }

      if (!data?.success || !data?.data) {
        setErrors({ general: data?.message || 'Login failed' });
        return;
      }

      await dispatch(login({ email: email.trim().toLowerCase(), password })).unwrap();
    } catch (err: any) {
      setErrors({ general: err?.response?.data?.message || err?.message || 'Login failed' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenWrapper edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          bounces={false}
          showsVerticalScrollIndicator={false}
        >
          <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
            <View style={{ flex: 1 }}>
              <View style={styles.header}>
                <Image
                  source={require('../../../assets/washking-logo.png')}
                  style={styles.logoImg}
                  resizeMode="contain"
                />
                <Text style={[styles.appTitle, { color: theme.colors.textPrimary }]}>
                  WASH<Text style={{ color: theme.colors.primary }}>KING</Text>
                </Text>
                <View style={[styles.titleAccent, { backgroundColor: theme.colors.primary }]} />
                <Text style={[styles.tagline, { color: theme.colors.textSecondary }]}>
                  Fresh • Clean • Premium Laundry Experience
                </Text>
              </View>

          <View style={[styles.form, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>
            <Text style={[theme.typography.h2, { color: theme.colors.textPrimary, marginBottom: 4 }]}>Welcome back</Text>
            <Text style={[theme.typography.bodySmall, { color: theme.colors.textSecondary, marginBottom: 20 }]}>
              Sign in to manage your laundry orders
            </Text>
            {errors.general && (
              <View style={[styles.errorBanner, { backgroundColor: theme.colors.errorBg, borderRadius: 12 }]}>
                <Ionicons name="alert-circle-outline" size={16} color={theme.colors.error} />
                <Text style={[theme.typography.bodySmall, { color: theme.colors.error, marginLeft: 8, flex: 1 }]}>
                  {errors.general}
                </Text>
              </View>
            )}

            <Input
              label="Email"
              value={email}
              onChangeText={setEmail}
              icon="mail-outline"
              keyboardType="email-address"
              autoCapitalize="none"
              error={errors.email}
              textContentType="username"
              autoComplete="username"
              surfaceColor={theme.colors.surface}
            />
            <Input
              label="Password"
              value={password}
              onChangeText={setPassword}
              icon="lock-closed-outline"
              secureTextEntry
              error={errors.password}
              textContentType="password"
              autoComplete="current-password"
              surfaceColor={theme.colors.surface}
            />

            <Button
              title="Sign In"
              onPress={handleLogin}
              loading={loading}
              variant="primary"
              size="large"
              style={{ marginTop: 12 }}
            />

            <TouchableOpacity
              onPress={() => navigation.navigate('ForgotPassword')}
              style={{ alignItems: 'flex-end', marginTop: 16 }}
            >
              <Text style={[theme.typography.bodySmall, { color: theme.colors.primary, fontWeight: '700' }]}>
                Forgot Password?
              </Text>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => navigation.navigate('Register')} style={styles.link}>
              <Text style={[theme.typography.body, { color: theme.colors.textSecondary }]}>
                Don&apos;t have an account?{' '}
                <Text style={{ color: theme.colors.primary, fontWeight: '700' }}>Register</Text>
              </Text>
            </TouchableOpacity>
          </View>
          </View>
        </TouchableWithoutFeedback>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 1 },
  header: {
    paddingTop: 28,
    paddingBottom: 22,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  logoImg: {
    width: 152,
    height: 172,
  },
  appTitle: {
    fontFamily: 'Outfit_700Bold',
    fontSize: 30,
    letterSpacing: 4,
    marginTop: 8,
  },
  titleAccent: {
    width: 36,
    height: 3,
    borderRadius: 2,
    marginTop: 6,
    marginBottom: 4,
  },
  tagline: {
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: 4,
    letterSpacing: 0.3,
  },
  form: {
    marginHorizontal: 16,
    marginBottom: 24,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 24,
    borderRadius: 24,
    borderWidth: 1,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    marginBottom: 16,
  },
  link: {
    alignItems: 'center',
    marginTop: 24,
    paddingVertical: 12,
  },
});
