import React from 'react';
import { View, Text, Platform, StyleSheet, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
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
 * Shared 3-Zone Top App Bar used across Tổng quan, Flashcard, Ôn câu sai, and Lịch sử
 * so every screen feels 100% cohesive with OLED Obsidian & Lavender Light.
 */
export function AppTopBar({
  colors,
  onOpenSpotlight,
  onToggleThemeRipple,
  onOpenScanQR,
  rightAction,
}: AppTopBarProps) {
  const { isTablet } = useResponsive();
  const subtlePillBg = colors.cardAlt;

  return (
    <View style={styles.topBar}>
      {/* Left Zone: Quizzz Brand Mark */}
      <View style={styles.brandZone}>
        <BrandLogo size={32} withShadow={false} />
        <Text style={[styles.brandWordmark, { color: colors.text }]}>Quizzz</Text>
      </View>

      {/* Center Zone: Centered macOS Spotlight Command Pill (iPad / Web) */}
      {isTablet && (
        <View style={styles.centerZone}>
          <HoverPillButton
            colors={colors}
            variant="glass"
            onPress={() => onOpenSpotlight()}
            style={{ width: '100%', maxWidth: 380 }}
            contentStyle={styles.centerSpotlightBar}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1 }}>
              <Ionicons name="search-outline" size={16} color={colors.textMuted} />
              <Text style={[styles.searchPlaceholder, { color: colors.textMuted }]} numberOfLines={1}>
                Tìm môn học, bộ đề, câu hỏi...
              </Text>
            </View>
            <View style={[styles.keycap, { backgroundColor: subtlePillBg }]}>
              <Text style={[styles.keycapText, { color: colors.textSecondary }]}>⌘K</Text>
            </View>
          </HoverPillButton>
        </View>
      )}

      {/* Right Zone: Unified Satin Utility Capsule + Optional Primary Pill */}
      <View style={styles.rightZone}>
        <View
          style={[
            styles.utilityCapsule,
            { backgroundColor: colors.card },
            Platform.OS === 'web'
              ? ({
                  boxShadow: colors.isDark
                    ? '0 2px 8px -2px rgba(0,0,0,0.32)'
                    : '0 2px 8px -2px rgba(15,23,42,0.06)',
                } as unknown as ViewStyle)
              : undefined,
          ]}
        >
          {!isTablet && (
            <>
              <HoverPillButton
                colors={colors}
                variant="ghost"
                onPress={() => onOpenSpotlight()}
                contentStyle={styles.capsuleIconBtn}
              >
                <Ionicons name="search-outline" size={17} color={colors.textSecondary} />
              </HoverPillButton>
              <View style={[styles.capsuleDivider, { backgroundColor: colors.separator }]} />
            </>
          )}

          <HoverPillButton
            colors={colors}
            variant="ghost"
            onPress={origin => onToggleThemeRipple(origin)}
            contentStyle={styles.capsuleIconBtn}
          >
            <Ionicons
              name={colors.isDark ? 'sunny-outline' : 'moon-outline'}
              size={17}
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
            <Ionicons name="qr-code-outline" size={17} color={colors.textSecondary} />
          </HoverPillButton>
        </View>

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
}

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
    minWidth: 110,
  },
  brandWordmark: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  centerZone: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  centerSpotlightBar: {
    width: '100%',
    height: 38,
    paddingHorizontal: 14,
    justifyContent: 'space-between',
    borderRadius: 999,
  },
  searchPlaceholder: { fontSize: 13, fontWeight: '400' },
  keycap: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 999,
  },
  keycapText: { fontSize: 10.5, fontWeight: '600' },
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
    height: 38,
  },
  capsuleIconBtn: {
    width: 32,
    height: 30,
    borderRadius: 999,
  },
  capsuleDivider: {
    width: 1,
    height: 15,
    marginHorizontal: 2,
  },
  primaryCta: {
    gap: 5,
    paddingHorizontal: 16,
    height: 38,
    borderRadius: 999,
  },
  primaryCtaText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
});
