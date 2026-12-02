import React from 'react';
import { View, Text, Platform, StyleSheet, ViewStyle } from 'react-native';
import Ionicons from './AppIcon';
import { AppColors, useResponsive } from '../theme/theme';
import { BrandLogo } from './BrandLogo';
import { HoverPillButton } from './LuxuryPrimitives';

interface AppTopBarProps {
  colors: AppColors;
  onOpenSpotlight: () => void;
  onToggleThemeRipple: (origin?: { x: number; y: number }) => void;
  onOpenScanQR: () => void;
  rightAction?: {
    label: string;
    icon?: keyof typeof Ionicons.glyphMap;
    onPress: () => void;
  };
}

/**
 * Clean, uncluttered Top App Bar:
 * - Zero duplicate Search button (Spotlight lives cleanly in the Floating Dock + ⌘K)
 * - Mobile stays ultra-airy: Brand left — QR + Primary CTA right
 * - Tablet/Desktop adds subtle quick Theme toggle next to QR
 */
export const AppTopBar = React.memo(function AppTopBar({
  colors,
  onToggleThemeRipple,
  onOpenScanQR,
  rightAction,
}: AppTopBarProps) {
  const { isTablet } = useResponsive();
  const rimColor = colors.isDark
    ? 'rgba(255,255,255,0.08)'
    : colors.isWarm
    ? 'rgba(92, 74, 52, 0.12)'
    : 'rgba(15,23,42,0.07)';

  return (
    <View style={styles.topBar}>
      {/* Left Zone: Quizzz Brand Mark */}
      <View style={styles.brandZone}>
        <BrandLogo size={32} withShadow={false} variant={colors.isWarm ? 'warm' : 'default'} />
        <Text style={[styles.brandWordmark, { color: colors.text }]}>Quizzz</Text>
      </View>

      {/* Right Zone: Minimal Utility Capsule + Contextual Primary CTA */}
      <View style={styles.rightZone}>
        {isTablet ? (
          <View
            style={[
              styles.utilityCapsule,
              { backgroundColor: colors.card, borderWidth: 1, borderColor: rimColor },
            ]}
          >
            <HoverPillButton
              colors={colors}
              variant="ghost"
              onPress={origin => onToggleThemeRipple(origin)}
              contentStyle={styles.capsuleIconBtn}
            >
              <Ionicons
                name={colors.isDark ? 'sunny-outline' : 'moon-outline'}
                size={16}
                color={colors.isDark ? '#FBBF24' : colors.primary}
              />
            </HoverPillButton>

            <View style={[styles.capsuleDivider, { backgroundColor: colors.separator }]} />

            <HoverPillButton
              colors={colors}
              variant="ghost"
              onPress={() => onOpenScanQR()}
              contentStyle={styles.capsuleIconBtn}
            >
              <Ionicons name="qr-code-outline" size={16} color={colors.textSecondary} />
            </HoverPillButton>
          </View>
        ) : (
          <HoverPillButton
            colors={colors}
            variant="glass"
            onPress={() => onOpenScanQR()}
            contentStyle={[
              styles.mobileQrBtn,
              { borderWidth: 1, borderColor: rimColor } as ViewStyle,
            ]}
          >
            <Ionicons name="qr-code-outline" size={17} color={colors.textSecondary} />
          </HoverPillButton>
        )}

        {rightAction && (
          <HoverPillButton
            colors={colors}
            variant="primary"
            onPress={() => rightAction.onPress()}
            contentStyle={styles.primaryCta}
          >
            {rightAction.icon && <Ionicons name={rightAction.icon} size={17} color="#FFFFFF" />}
            <Text style={styles.primaryCtaText}>{rightAction.label}</Text>
          </HoverPillButton>
        )}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  brandZone: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandWordmark: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  rightZone: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  utilityCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingHorizontal: 4,
    height: 36,
  },
  capsuleIconBtn: {
    width: 30,
    height: 28,
    borderRadius: 999,
  },
  capsuleDivider: {
    width: 1,
    height: 14,
    marginHorizontal: 2,
  },
  mobileQrBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
  },
  primaryCta: {
    gap: 5,
    paddingHorizontal: 15,
    height: 36,
    borderRadius: 999,
  },
  primaryCtaText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
});
