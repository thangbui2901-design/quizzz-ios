import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  Animated,
  Platform,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import Ionicons from './AppIcon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MainTab } from '../types';
import { AppColors, hexToRgba, useResponsive } from '../theme/theme';
import { haptics } from '../utils/haptics';

export interface DockTabItem {
  id: MainTab;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}

interface FloatingGlassDockProps {
  tabs: DockTabItem[];
  activeTab: MainTab;
  colors: AppColors;
  revisionBadgeCount: number;
  onSelectTab: (tab: MainTab) => void;
  onOpenSpotlight?: () => void;
  spotlightOpen?: boolean;
}

function DockIconButton({
  icon,
  label,
  active,
  badgeCount,
  width,
  height,
  waveDistance,
  colors,
  onHoverChange,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  active: boolean;
  badgeCount?: number;
  width: number;
  height: number;
  waveDistance: number | null; // 0 = directly hovered, 1 = adjacent neighbor
  colors: AppColors;
  onHoverChange?: (hovering: boolean) => void;
  onPress: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const liftAnim = useRef(new Animated.Value(0)).current;

  // Authentic macOS Dock Neighbor Wave Magnification!
  useEffect(() => {
    const targetScale = waveDistance === 0 ? 1.24 : waveDistance === 1 ? 1.1 : 1;
    const targetLift = waveDistance === 0 ? -4.5 : waveDistance === 1 ? -1.8 : 0;
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: targetScale,
        speed: 32,
        bounciness: 8,
        useNativeDriver: true,
      }),
      Animated.spring(liftAnim, {
        toValue: targetLift,
        speed: 32,
        bounciness: 7,
        useNativeDriver: true,
      }),
    ]).start();
  }, [waveDistance]);

  const handleHoverIn = () => {
    setHovered(true);
    onHoverChange?.(true);
  };

  const handleHoverOut = () => {
    setHovered(false);
    onHoverChange?.(false);
  };

  return (
    <View style={{ width, height, alignItems: 'center', justifyContent: 'center' }}>
      <Pressable
        onPress={() => {
          haptics.playSelect();
          onPress();
        }}
        onHoverIn={handleHoverIn}
        onHoverOut={handleHoverOut}
        onPressIn={() => {
          Animated.spring(scaleAnim, {
            toValue: 0.86,
            speed: 48,
            bounciness: 4,
            useNativeDriver: true,
          }).start();
        }}
        onPressOut={() => {
          Animated.spring(scaleAnim, {
            toValue: hovered ? 1.24 : 1,
            speed: 30,
            bounciness: 8,
            useNativeDriver: true,
          }).start();
        }}
        style={[
          styles.iconTouch,
          { width, height },
          Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
        ]}
      >
        <Animated.View
          style={{
            alignItems: 'center',
            justifyContent: 'center',
            transform: [{ translateY: liftAnim }, { scale: scaleAnim }],
          }}
        >
          <Ionicons
            name={icon}
            size={21}
            color={active ? colors.primary : hovered ? colors.text : colors.textSecondary}
          />
          {badgeCount !== undefined && badgeCount > 0 && (
            <View style={[styles.badgeDot, { backgroundColor: colors.danger }]}>
              <Text style={styles.badgeText}>{badgeCount > 9 ? '9+' : badgeCount}</Text>
            </View>
          )}
        </Animated.View>
      </Pressable>
    </View>
  );
}

/**
 * Ultra-Slim Jewel-Like Floating Glass Dock (46px sleek capsule).
 * Integrates smooth spring-gliding capsule indicator, mouse-hover micro-magnification,
 * floating macOS tooltips, and an inline Spotlight search trigger.
 */
export function FloatingGlassDock({
  tabs,
  activeTab,
  colors,
  revisionBadgeCount,
  onSelectTab,
  onOpenSpotlight,
  spotlightOpen = false,
}: FloatingGlassDockProps) {
  const insets = useSafeAreaInsets();
  const { isTablet } = useResponsive();
  const [hoveredSlot, setHoveredSlot] = useState<number | null>(null);

  const itemWidth = isTablet ? 52 : 48;
  const itemHeight = 42;
  const activeIndex = Math.max(0, tabs.findIndex(t => t.id === activeTab));
  const slideX = useRef(new Animated.Value(activeIndex * itemWidth)).current;

  useEffect(() => {
    Animated.spring(slideX, {
      toValue: activeIndex * itemWidth,
      speed: 24,
      bounciness: 6,
      useNativeDriver: true,
    }).start();
  }, [activeIndex, itemWidth]);

  const dockBorderColor = colors.isDark
    ? 'rgba(255, 255, 255, 0.14)'
    : colors.isWarm
    ? 'rgba(92, 74, 52, 0.14)'
    : 'rgba(15, 23, 42, 0.11)';

  const webDockSatin: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({
          backgroundColor: hexToRgba(colors.card, colors.isDark ? 0.94 : 0.92),
          borderWidth: 1,
          borderColor: dockBorderColor,
          backdropFilter: 'blur(16px) saturate(140%)',
          WebkitBackdropFilter: 'blur(16px) saturate(140%)',
          boxShadow: colors.isDark
            ? '0 14px 34px -4px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.08)'
            : '0 12px 30px -4px rgba(15, 23, 42, 0.16), inset 0 1px 0 rgba(255, 255, 255, 0.85)',
        } as unknown as ViewStyle)
      : undefined;

  const nativeDockBg = colors.card;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrapper,
        {
          bottom: Math.max(insets.bottom + 10, 16),
        },
      ]}
    >
      <View
        style={[
          styles.dockPill,
          Platform.OS === 'web'
            ? webDockSatin
            : {
                backgroundColor: nativeDockBg,
                borderWidth: 1,
                borderColor: dockBorderColor,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: colors.isDark ? 0.45 : 0.14,
                shadowRadius: 18,
                elevation: 10,
              },
        ]}
      >
        {/* Navigation Items + Sliding Soft Flat Indicator */}
        <View style={styles.itemsRow}>
          <Animated.View
            pointerEvents="none"
            style={[
              styles.activeIndicatorWrap,
              {
                width: itemWidth,
                height: itemHeight,
                transform: [{ translateX: slideX }],
              },
            ]}
          >
            <View
              style={[
                styles.activeIndicator,
                {
                  backgroundColor: hexToRgba(colors.primary, colors.isDark ? 0.2 : 0.14),
                },
              ]}
            />
          </Animated.View>

          {tabs.map((tab, idx) => {
            const active = activeTab === tab.id;
            const waveDist = hoveredSlot === null ? null : Math.abs(hoveredSlot - idx);
            return (
              <DockIconButton
                key={tab.id}
                icon={active ? tab.activeIcon : tab.icon}
                label={tab.label}
                active={active}
                badgeCount={tab.id === 'revision' ? revisionBadgeCount : undefined}
                width={itemWidth}
                height={itemHeight}
                waveDistance={waveDist}
                colors={colors}
                onHoverChange={h => setHoveredSlot(h ? idx : prev => (prev === idx ? null : prev))}
                onPress={() => onSelectTab(tab.id)}
              />
            );
          })}
        </View>

        {/* Subtle Hairline Tick + Integrated Compact Spotlight Button */}
        {onOpenSpotlight && (
          <>
            <View
              style={[
                styles.microDivider,
                {
                  backgroundColor: colors.isDark
                    ? 'rgba(255, 255, 255, 0.10)'
                    : 'rgba(15, 23, 42, 0.10)',
                },
              ]}
            />
            <DockIconButton
              icon="search"
              label="Spotlight ⌘K"
              active={spotlightOpen}
              width={44}
              height={itemHeight}
              waveDistance={hoveredSlot === null ? null : Math.abs(hoveredSlot - tabs.length)}
              colors={colors}
              onHoverChange={h =>
                setHoveredSlot(h ? tabs.length : prev => (prev === tabs.length ? null : prev))
              }
              onPress={onOpenSpotlight}
            />
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 80,
  },
  dockPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 6,
    position: 'relative',
  },
  itemsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    position: 'relative',
  },
  activeIndicatorWrap: {
    position: 'absolute',
    left: 0,
    top: 0,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
    paddingVertical: 1,
  },
  activeIndicator: {
    width: '100%',
    height: '100%',
    borderRadius: 999,
  },
  iconTouch: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  microDivider: {
    width: 1,
    height: 20,
    marginHorizontal: 5,
    borderRadius: 1,
  },
  badgeDot: {
    position: 'absolute',
    top: -5,
    right: -8,
    minWidth: 15,
    height: 15,
    borderRadius: 7.5,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
  },
});
