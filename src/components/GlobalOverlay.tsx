// FreshWash — GlobalOverlay Component
// Full-screen loading overlay with BubbleLoader + Toast notifications

import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import { useSelector, useDispatch } from 'react-redux';
import { useTheme } from '../theme/ThemeContext';
import { hideToast, resetLoading } from '../store/slices/uiSlice';
import Toast from './ui/Toast';
import FreshSpinLoader from './ui/FreshSpinLoader';
import { RootState } from '../store';

const GlobalOverlay = () => {
  const dispatch = useDispatch();
  const { theme } = useTheme();
  const { isLoading, toast } = useSelector((state: RootState) => state.ui);

  // Watchdog auto-dismiss timer: never trap user in blocking loader for > 8s
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null;
    if (isLoading) {
      timer = setTimeout(() => {
        dispatch(resetLoading());
      }, 8000);
    }
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [isLoading, dispatch]);

  return (
    <>
      {/* Loading Overlay */}
      {isLoading && (
        <View style={[styles.loadingOverlay, { backgroundColor: theme.colors.overlay }]}>
          <View
            style={[
              styles.loaderCard,
              {
                backgroundColor: theme.colors.surface,
                borderRadius: 20,
                borderColor: theme.colors.border + '60',
                borderWidth: 1,
              },
              theme.shadows.xl as any,
            ]}
          >
            <FreshSpinLoader
              size="medium"
              subtitle="Gentle care in motion"
              showDots={false}
            />
          </View>
        </View>
      )}

      {/* Toast Notification */}
      <Toast
        message={toast.message}
        type={toast.type}
        visible={toast.visible}
        onDismiss={() => dispatch(hideToast())}
      />
    </>
  );
};

const styles = StyleSheet.create({
  loadingOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9998,
  },
  loaderCard: {
    paddingHorizontal: 24,
    paddingTop: 14,
    paddingBottom: 16,
    minWidth: 150,
    minHeight: 124,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default React.memo(GlobalOverlay);
