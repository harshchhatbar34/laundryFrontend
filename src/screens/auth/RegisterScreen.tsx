import React, { useState, useEffect } from 'react';
import {
  View, Text, Image, ScrollView, TouchableOpacity,
  KeyboardAvoidingView, Platform, StyleSheet,
  TouchableWithoutFeedback, Keyboard,
} from 'react-native';
import { useDispatch } from 'react-redux';
import { Ionicons } from '@expo/vector-icons';
import ScreenWrapper from '../../components/ui/ScreenWrapper';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';
import { useTheme } from '../../theme/ThemeContext';
import { APP_NAME } from '../../utils/constants';
import { isValidEmail, isStrongPassword } from '../../utils/helpers';
import { register } from '../../store/slices/authSlice';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AuthStackParamList } from '../../navigation/AuthStack';
import { AppDispatch } from '../../store';

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

export default function RegisterScreen({ navigation, route }: Props) {
  const { theme } = useTheme();
  const dispatch = useDispatch<AppDispatch>();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [referralCode, setReferralCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{
    name?: string;
    email?: string;
    mobileNumber?: string;
    password?: string;
    confirmPassword?: string;
    general?: string;
  }>({});

  const validate = () => {
    const e: typeof errors = {};

    if (!name.trim()) e.name = 'Name is required';

    if (!email.trim()) e.email = 'Email is required';
    else if (!isValidEmail(email)) e.email = 'Invalid email format';

    if (!mobileNumber.trim()) {
      e.mobileNumber = 'Mobile number is required';
    } else if (!/^[0-9]{10}$/.test(mobileNumber.trim())) {
      e.mobileNumber = 'Must be exactly 10 digits';
    }

    if (!password) {
      e.password = 'Password is required';
    } else if (!isStrongPassword(password)) {
      e.password = 'Min 8 chars with uppercase, lowercase, number & special character';
    }

    if (!confirmPassword) {
      e.confirmPassword = 'Please confirm your password';
    } else if (password !== confirmPassword) {
      e.confirmPassword = 'Passwords do not match';
    }

    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleRegister = async () => {
    if (!validate()) return;
    setLoading(true);
    setErrors({});
    try {
      const tenantCode = route?.params?.tenantCode ? route.params.tenantCode.toUpperCase() : undefined;
      const result = await dispatch(
        register({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
          tenantCode,
          mobileNumber: mobileNumber.trim(),
          referralCode: referralCode.trim() ? referralCode.trim().toUpperCase() : undefined,
        })
      ).unwrap();

      // Navigate to OTP verification — do NOT auto-login
      navigation.navigate('VerifyOTP', {
        userId: result.userId,
        email: result.email,
      });
    } catch (message) {
      const msg = String(message);
      setErrors({ general: msg });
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
              {/* Header */}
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
                  Create your {APP_NAME} account
                </Text>
              </View>

              <View style={[styles.form, { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }]}>

                {/* General error */}
                {errors.general && (
                  <View style={[styles.errorBanner, { backgroundColor: theme.colors.errorBg }]}>
                    <Ionicons name="alert-circle-outline" size={16} color={theme.colors.error} />
                    <Text style={[theme.typography.bodySmall, { color: theme.colors.error, marginLeft: 8, flex: 1 }]}>
                      {errors.general}
                    </Text>
                  </View>
                )}

                {/* Personal Info */}
                <Input label="Full Name" value={name} onChangeText={setName} icon="person-outline"
                  error={errors.name} textContentType="name" autoComplete="name" surfaceColor={theme.colors.surface} />
                <Input label="Email" value={email} onChangeText={setEmail} icon="mail-outline"
                  keyboardType="email-address" autoCapitalize="none" error={errors.email}
                  textContentType="emailAddress" autoComplete="email" surfaceColor={theme.colors.surface} />
                <Input label="Mobile Number" value={mobileNumber} onChangeText={setMobileNumber}
                  icon="call-outline" keyboardType="phone-pad" error={errors.mobileNumber}
                  textContentType="telephoneNumber" autoComplete="tel" surfaceColor={theme.colors.surface} />
                <Input label="Password" value={password} onChangeText={setPassword}
                  icon="lock-closed-outline" secureTextEntry error={errors.password}
                  textContentType="newPassword" autoComplete="password-new" surfaceColor={theme.colors.surface} />
                <Input label="Confirm Password" value={confirmPassword} onChangeText={setConfirmPassword}
                  icon="lock-closed-outline" secureTextEntry error={errors.confirmPassword}
                  textContentType="newPassword" autoComplete="password-new" surfaceColor={theme.colors.surface} />
                <Input label="Referral Code (Optional)" value={referralCode} onChangeText={setReferralCode}
                  icon="gift-outline" autoCapitalize="characters" placeholder="e.g. AB12CD" surfaceColor={theme.colors.surface} />

                <Button title="Create Account" onPress={handleRegister} loading={loading} style={{ marginTop: 16 }} />

                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.link}>
                  <Text style={[theme.typography.body, { color: theme.colors.textSecondary }]}>
                    Already have an account?{' '}
                    <Text style={{ color: theme.colors.primary, fontWeight: '700' }}>Login</Text>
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
    paddingTop: 22,
    paddingBottom: 18,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  logoImg: {
    width: 122,
    height: 138,
  },
  appTitle: {
    fontFamily: 'Outfit_700Bold',
    fontSize: 26,
    letterSpacing: 3.5,
    marginTop: 6,
  },
  titleAccent: {
    width: 32,
    height: 3,
    borderRadius: 2,
    marginTop: 5,
    marginBottom: 3,
  },
  tagline: {
    fontSize: 13,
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
    flexDirection: 'row', alignItems: 'center',
    padding: 12, borderRadius: 10, marginBottom: 16,
  },
  link: { alignItems: 'center', marginTop: 24, paddingVertical: 12 },
});
