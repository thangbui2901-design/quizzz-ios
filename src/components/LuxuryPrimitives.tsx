import React, { useState, useRef, useCallback } from 'react';
import {
  View,
  Pressable,
  Animated,
  Platform,
  StyleSheet,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { AppColors, hexToRgba } from '../theme/theme';
import { haptics } from '../utils/haptics';

interface SpotlightCardProps {
  children: React.ReactNode;
  colors: AppColors;
  accentColor?: string;
  onPress?: () => void;
  onLongPress?: () => void;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  borderRadius?: number;
  hoverLift?: boolean;
  ambientCorner?: boolean;
}

/**
 * High-Performance Satin-Matte Bento Card:
 * - Zero React re-renders on Web mousemove (updates radial glow DOM node via ref)
 * - Crisp hairline border separation on OLED Obsidian & Lavender Light
 * - Smooth spring press & subtle hover lift
 */
export const SpotlightCard = React.memo(function SpotlightCard({
  children,
  colors,
  accentColor,
  onPress,
  onLongPress,
  style,
  contentStyle,
  borderRadius = 22,
  hoverLift = true,
  ambientCorner = false,
}: SpotlightCardProps) {
  const accent = accentColor || colors.primary;
  const [hovered, setHovered] = useState(false);

  const cardNodeRef = useRef<React.ComponentRef<typeof View>>(null);
  const glowNodeRef = useRef<React.ComponentRef<typeof View>>(null);
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const liftAnim = useRef(new Animated.Value(0)).current;

  const handleHoverIn = useCallback(() => {
    setHovered(true);
    if (hoverLift) {
      Animated.spring(liftAnim, {
        toValue: -1.5,
        speed: 32,
        bounciness: 3,
        useNativeDriver: true,
      }).start();
    }
  }, [hoverLift, liftAnim]);

  const handleHoverOut = useCallback(() => {
    setHovered(false);
    if (hoverLift) {
      Animated.spring(liftAnim, {
        toValue: 0,
        speed: 30,
        bounciness: 3,
        useNativeDriver: true,
      }).start();
    }
  }, [hoverLift, liftAnim]);

  const handlePressIn = useCallback(() => {
    if (!onPress) return;
    Animated.spring(scaleAnim, {
      toValue: 0.985,
      speed: 48,
      bounciness: 4,
      useNativeDriver: true,
    }).start();
  }, [onPress, scaleAnim]);

  const handlePressOut = useCallback(() => {
    if (!onPress) return;
    Animated.spring(scaleAnim, {
      toValue: 1,
      speed: 30,
      bounciness: 6,
      useNativeDriver: true,
    }).start();
  }, [onPress, scaleAnim]);

  const webCardSurface: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({
          backgroundColor: colors.card,
          borderWidth: 0,
          boxShadow: colors.isDark
            ? hovered
              ? '0 12px 28px -8px rgba(0, 0, 0, 0.72)'
              : '0 2px 10px -2px rgba(0, 0, 0, 0.42)'
            : hovered
            ? '0 10px 28px -6px rgba(0, 0, 0, 0.085), 0 2px 6px rgba(0, 0, 0, 0.03)'
            : '0 2px 12px -2px rgba(0, 0, 0, 0.045), 0 1px 2px rgba(0, 0, 0, 0.02)',
          transition: 'box-shadow 180ms ease, background-color 160ms ease',
          cursor: onPress ? 'pointer' : 'default',
        } as unknown as ViewStyle)
      : undefined;

  const nativeCardSurface: ViewStyle = {
    backgroundColor: colors.card,
    borderWidth: 0,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: colors.isDark ? 0.28 : 0.055,
    shadowRadius: 12,
    elevation: 2,
  };

  // Native Apple iPadOS / Things 3 Soft Elevated Card
  const innerCard = (
    <View ref={cardNodeRef} style={{ flex: 1 }}>
      <Animated.View
        style={[
          styles.cardBase,
          { borderRadius: Math.max(borderRadius, 18) },
          Platform.OS === 'web' ? webCardSurface : nativeCardSurface,
          { transform: [{ translateY: liftAnim }, { scale: scaleAnim }] },
          contentStyle,
        ]}
      >
        {children}
      </Animated.View>
    </View>
  );

  if (!onPress) {
    return (
      <Pressable onHoverIn={handleHoverIn} onHoverOut={handleHoverOut} style={style}>
        {innerCard}
      </Pressable>
    );
  }

  return (
    <Pressable
      onPress={() => {
        haptics.playSelect();
        onPress();
      }}
      onLongPress={onLongPress}
      delayLongPress={360}
      onHoverIn={handleHoverIn}
      onHoverOut={handleHoverOut}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={style}
    >
      {innerCard}
    </Pressable>
  );
});

interface HoverPillButtonProps {
  children: React.ReactNode;
  colors: AppColors;
  variant?: 'glass' | 'primary' | 'subtle' | 'ghost';
  onPress: (origin?: { x: number; y: number }) => void;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
}

/**
 * Smoothly Rounded Satin Pill Button (`borderRadius: 999`).
 */
export const HoverPillButton = React.memo(function HoverPillButton({
  children,
  colors,
  variant = 'subtle',
  onPress,
  style,
  contentStyle,
}: HoverPillButtonProps) {
  const [hovered, setHovered] = useState(false);
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const isPrimary = variant === 'primary';
  const isGhost = variant === 'ghost';

  const resolvedBg = isPrimary
    ? colors.primary
    : isGhost
    ? hovered
      ? colors.isDark
        ? 'rgba(255, 255, 255, 0.08)'
        : 'rgba(15, 23, 42, 0.06)'
      : 'transparent'
    : variant === 'glass'
    ? hovered
      ? colors.cardAlt
      : colors.card
    : hovered
    ? colors.isDark
      ? 'rgba(255, 255, 255, 0.10)'
      : 'rgba(15, 23, 42, 0.08)'
    : colors.isDark
    ? 'rgba(255, 255, 255, 0.06)'
    : 'rgba(15, 23, 42, 0.05)';

  const webStyle: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({
          backgroundColor: resolvedBg,
          borderWidth: 0,
          boxShadow: isPrimary
            ? hovered
              ? `0 8px 20px -6px ${hexToRgba(colors.primary, 0.48)}`
              : `0 4px 12px -4px ${hexToRgba(colors.primary, 0.30)}`
            : variant === 'glass'
            ? '0 2px 8px -2px rgba(0,0,0,0.06)'
            : undefined,
          filter: isPrimary && hovered ? 'brightness(1.07)' : undefined,
          transform: hovered ? 'translateY(-1px)' : 'translateY(0px)',
          transition: 'all 150ms cubic-bezier(0.22, 1, 0.36, 1)',
          cursor: 'pointer',
        } as unknown as ViewStyle)
      : undefined;

  return (
    <Pressable
      onPress={e => {
        haptics.playSelect();
        const pageX = e?.nativeEvent?.pageX;
        const pageY = e?.nativeEvent?.pageY;
        onPress(
          typeof pageX === 'number' && typeof pageY === 'number'
            ? { x: pageX, y: pageY }
            : undefined
        );
      }}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      onPressIn={() => {
        Animated.spring(scaleAnim, {
          toValue: 0.95,
          speed: 48,
          bounciness: 4,
          useNativeDriver: true,
        }).start();
      }}
      onPressOut={() => {
        Animated.spring(scaleAnim, {
          toValue: 1,
          speed: 30,
          bounciness: 6,
          useNativeDriver: true,
        }).start();
      }}
      style={style}
    >
      <Animated.View
        style={[
          styles.btnBase,
          Platform.OS !== 'web' && { backgroundColor: resolvedBg },
          webStyle,
          { transform: [{ scale: scaleAnim }] },
          contentStyle,
        ]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  cardBase: {
    overflow: 'hidden',
    position: 'relative',
  },
  absFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  btnBase: {
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
