import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppColors } from '../theme/theme';

interface ToastBannerProps {
  toast: { message: string; type: 'success' | 'error' } | null;
  colors: AppColors;
}

export function ToastBanner({ toast, colors }: ToastBannerProps) {
  const insets = useSafeAreaInsets();
  if (!toast) return null;

  const isError = toast.type === 'error';
  return (
    <View
      pointerEvents="none"
      style={[
        styles.wrapper,
        {
          top: Math.max(insets.top + 8, 16),
        },
      ]}
    >
      <View
        style={[
          styles.pill,
          {
            backgroundColor: isError ? colors.danger : colors.isDark ? '#24293B' : '#1C1E26',
            borderColor: isError ? colors.danger : 'rgba(255,255,255,0.12)',
          },
        ]}
      >
        <Ionicons
          name={isError ? 'alert-circle' : 'checkmark-circle'}
          size={18}
          color={isError ? '#FFFFFF' : '#34D399'}
        />
        <Text style={styles.text} numberOfLines={2}>
          {toast.message}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 9999,
    alignItems: 'center',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: 460,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 16,
    elevation: 10,
  },
  text: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1,
  },
});
