import React from 'react';
import {
  View,
  Text,
  ScrollView,
  Image,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import ScreenWrapper from '../../components/ui/ScreenWrapper';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import FadeSlideIn from '../../animations/FadeSlideIn';
import { useTheme } from '../../theme/ThemeContext';
import { NativeStackScreenProps } from '@react-navigation/native-stack';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

type Props = NativeStackScreenProps<any, any>;

export default function ClosingNoticeViewScreen({ navigation, route }: Props) {
  const { theme, isDark } = useTheme();
  const notice = route?.params?.notice || {};

  const handleContinue = () => {
    // If navigation can go back, or replace to HomeMain
    if (navigation.canGoBack()) {
      navigation.goBack();
    } else {
      navigation.replace('HomeMain');
    }
  };

  return (
    <ScreenWrapper edges={['top', 'bottom']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        bounces={false}
      >
        {/* Hero Banner / Image */}
        {notice.imageUrl ? (
          <FadeSlideIn delay={0}>
            <View style={styles.imageContainer}>
              <Image source={{ uri: notice.imageUrl }} style={styles.bannerImage} resizeMode="cover" />
              <LinearGradient
                colors={['transparent', 'rgba(0,0,0,0.6)']}
                style={styles.imageOverlay}
              />
              <View style={styles.imageBadge}>
                <Ionicons name="megaphone" size={16} color="#FFF" />
                <Text style={styles.imageBadgeText}>Notice</Text>
              </View>
            </View>
          </FadeSlideIn>
        ) : (
          <FadeSlideIn delay={0}>
            <LinearGradient
              colors={theme.gradients.ocean as any}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.noImageHero}
            >
              <View style={styles.heroIconCircle}>
                <Ionicons name="megaphone" size={38} color="#06B5D4" />
              </View>
              <Text style={styles.heroTitle}>Important Announcement</Text>
              <Text style={styles.heroSubtitle}>Prior Laundry Closing Notice</Text>
            </LinearGradient>
          </FadeSlideIn>
        )}

        <View style={styles.body}>
          {/* Status Chip */}
          <FadeSlideIn delay={80}>
            <View style={[styles.statusChip, { backgroundColor: isDark ? 'rgba(245, 158, 11, 0.2)' : '#FEF3C7' }]}>
              <Ionicons name="alert-circle" size={16} color="#F59E0B" />
              <Text style={[styles.statusChipText, { color: isDark ? '#FBBF24' : '#D97706' }]}>
                Temporary Branch Closure
              </Text>
            </View>
          </FadeSlideIn>

          {/* Notice Title */}
          <FadeSlideIn delay={120}>
            <Text style={[theme.typography.h2, { color: theme.colors.textPrimary, marginTop: 12, marginBottom: 8 }]}>
              {notice.title || 'Prior Laundry Closing Notice'}
            </Text>
          </FadeSlideIn>

          {/* Details Card: Dates & Affected Outlets */}
          <FadeSlideIn delay={160}>
            <Card padding="medium" style={{ marginVertical: 12 }}>
              {/* Date Range */}
              {(notice.fromDate || notice.toDate) && (
                <View style={styles.infoRow}>
                  <View style={[styles.iconBox, { backgroundColor: theme.colors.primary + '18' }]}>
                    <Ionicons name="calendar" size={20} color={theme.colors.primary} />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
                      Closure Duration
                    </Text>
                    <Text style={[theme.typography.label, { color: theme.colors.textPrimary, marginTop: 2 }]}>
                      {notice.fromDate && notice.toDate
                        ? `${notice.fromDate}  →  ${notice.toDate}`
                        : notice.toDate
                        ? `Until ${notice.toDate}`
                        : `From ${notice.fromDate}`}
                    </Text>
                  </View>
                </View>
              )}

              {/* Affected Branch */}
              <View style={[styles.infoRow, { marginTop: (notice.fromDate || notice.toDate) ? 14 : 0 }]}>
                <View style={[styles.iconBox, { backgroundColor: '#06B5D418' }]}>
                  <Ionicons name="business" size={20} color="#06B5D4" />
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={[theme.typography.caption, { color: theme.colors.textSecondary }]}>
                    Affected Outlets
                  </Text>
                  <Text style={[theme.typography.label, { color: theme.colors.textPrimary, marginTop: 2 }]}>
                    {notice.branchName || 'All Branches'}
                  </Text>
                </View>
              </View>
            </Card>
          </FadeSlideIn>

          {/* Description / Message */}
          {notice.description ? (
            <FadeSlideIn delay={200}>
              <View style={[styles.messageBox, { backgroundColor: theme.colors.surfaceVariant, borderColor: theme.colors.borderLight }]}>
                <Text style={[theme.typography.body, { color: theme.colors.textPrimary, lineHeight: 22 }]}>
                  {notice.description}
                </Text>
              </View>
            </FadeSlideIn>
          ) : null}

          {/* Reassurance note */}
          <FadeSlideIn delay={240}>
            <View style={styles.reassuranceRow}>
              <Ionicons name="information-circle-outline" size={16} color={theme.colors.textMuted} />
              <Text style={[theme.typography.caption, { color: theme.colors.textSecondary, marginLeft: 6, flex: 1 }]}>
                Existing active orders will be processed. Normal booking and delivery will resume after the closure period.
              </Text>
            </View>
          </FadeSlideIn>
        </View>
      </ScrollView>

      {/* Bottom Sticky Action Button */}
      <View style={[styles.footer, { backgroundColor: theme.colors.surface, borderTopColor: theme.colors.borderLight }]}>
        <Button
          title="Continue to FreshWash"
          onPress={handleContinue}
          icon="arrow-forward-outline"
        />
      </View>
    </ScreenWrapper>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: 20,
  },
  imageContainer: {
    width: SCREEN_WIDTH,
    height: 240,
    position: 'relative',
  },
  bannerImage: {
    width: '100%',
    height: '100%',
  },
  imageOverlay: {
    ...StyleSheet.absoluteFill as any,
  },
  imageBadge: {
    position: 'absolute',
    top: 16,
    left: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.65)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
  },
  imageBadgeText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 5,
  },
  noImageHero: {
    paddingVertical: 36,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  heroIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },
  heroSubtitle: {
    color: 'rgba(255,255,255,0.85)',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 4,
    textAlign: 'center',
  },
  body: {
    padding: 16,
  },
  statusChip: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusChipText: {
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 6,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messageBox: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginVertical: 10,
  },
  reassuranceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
    paddingHorizontal: 4,
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
  },
});
