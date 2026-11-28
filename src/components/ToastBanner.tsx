import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Animated, Easing, Platform, StyleSheet, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppColors, hexToRgba } from '../theme/theme';

interface ToastBannerProps {
  toast: { message: string; type: 'success' | 'error' } | null;
  colors: AppColors;
}

/**
 * Dynamic Island-inspired Floating Toast Pill:
 * Drops smoothly from top safe area with spring physics, frosted backdrop, and popping icon.
 */
export function ToastBanner({ toast, colors }: ToastBannerProps) {
  const insets = useSafeAreaInsets();
  const [renderedToast, setRenderedToast] = useState(toast);
  const translateY = useRef(new Animated.Value(-48)).current;
  const scale = useRef(new Animated.Value(0.84)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const iconPop = useRef(new Animated.Value(0.5)).current;

  useEffect(() => {
    if (toast) {
      setRenderedToast(toast);
      translateY.setValue(-42);
      scale.setValue(0.84);
      opacity.setValue(0);
      iconPop.setValue(0.45);

      Animated.parallel([
        Animated.spring(translateY, {
          toValue: 0,
          speed: 22,
          bounciness: 9,
          useNativeDriver: true,
        }),
        Animated.spring(scale, {
          toValue: 1,
          speed: 22,
          bounciness: 8,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 180,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.delay(70),
          Animated.spring(iconPop, {
            toValue: 1,
            speed: 24,
            bounciness: 14,
            useNativeDriver: true,
          }),
        ]),
      ]).start();
    } else if (renderedToast) {
      Animated.parallel([
        Animated.timing(translateY, {
          toValue: -34,
          duration: 180,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(scale, {
          toValue: 0.9,
          duration: 170,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0,
          duration: 170,
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) setRenderedToast(null);
      });
    }
  }, [toast]);

  if (!renderedToast) return null;

  const isError = renderedToast.type === 'error';
  const webGlass: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(18px) saturate(150%)',
          WebkitBackdropFilter: 'blur(18px) saturate(150%)',
          boxShadow: '0 14px 32px -6px rgba(0, 0, 0, 0.44)',
        } as unknown as ViewStyle)
      : undefined;

  return (
    <View
      pointerEvents="none"
      style={[
        styles.wrapper,
        {
          top: Math.max(insets.top + 8, 14),
        },
      ]}
    >
      <Animated.View
        style={[
          styles.pill,
          {
            backgroundColor: isError
              ? hexToRgba(colors.danger, 0.94)
              : colors.isDark
              ? 'rgba(22, 22, 28, 0.92)'
              : 'rgba(20, 20, 26, 0.92)',
            borderColor: isError
              ? 'rgba(255, 255, 255, 0.22)'
              : 'rgba(255, 255, 255, 0.14)',
            opacity,
            transform: [{ translateY }, { scale }],
          },
          webGlass,
        ]}
      >
        {Platform.OS !== 'web' && !isError && (
          <BlurView
            intensity={36}
            tint="dark"
            style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
          />
        )}
        <Animated.View style={{ transform: [{ scale: iconPop }] }}>
          <Ionicons
            name={isError ? 'alert-circle' : 'checkmark-circle'}
            size={18}
            color={isError ? '#FFFFFF' : '#34D399'}
          />
        </Animated.View>
        <Text style={styles.text} numberOfLines={2}>
          {renderedToast.message}
        </Text>
      </Animated.View>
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
    gap: 9,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: 460,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 18,
    elevation: 10,
  },
  text: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
    letterSpacing: -0.1,
  },
});
