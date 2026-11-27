import React, { useState, useRef } from 'react';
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
import { AppColors } from '../theme/theme';
import { haptics } from '../utils/haptics';

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(99, 102, 241, ${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

interface SpotlightCardProps {
  children: React.ReactNode;
  colors: AppColors;
  accentColor?: string;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  borderRadius?: number;
  hoverLift?: boolean;
  ambientCorner?: boolean;
}

/**
 * Balanced Satin-Matte Bento Card:
 * - Clean satin surface (blends flat minimalism with gentle luxury depth, never overly glossy)
 * - Smooth cursor-tracking radial hover highlight & soft elevation lift
 * - Smoothly rounded corners (`22px`) & spring tap feedback
 */
export function SpotlightCard({
  children,
  colors,
  accentColor,
  onPress,
  style,
  contentStyle,
  borderRadius = 22,
  hoverLift = true,
  ambientCorner = false,
}: SpotlightCardProps) {
  const accent = accentColor || colors.primary;
  const [hovered, setHovered] = useState(false);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  const scaleAnim = useRef(new Animated.Value(1)).current;
  const liftAnim = useRef(new Animated.Value(0)).current;

  const handleHoverIn = () => {
    setHovered(true);
    if (hoverLift) {
      Animated.spring(liftAnim, {
        toValue: -2.5,
        speed: 28,
        bounciness: 5,
        useNativeDriver: true,
      }).start();
    }
  };

  const handleHoverOut = () => {
    setHovered(false);
    if (hoverLift) {
      Animated.spring(liftAnim, {
        toValue: 0,
        speed: 26,
        bounciness: 4,
        useNativeDriver: true,
      }).start();
    }
  };

  const handlePressIn = () => {
    if (!onPress) return;
    Animated.spring(scaleAnim, {
      toValue: 0.985,
      speed: 45,
      bounciness: 4,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    if (!onPress) return;
    Animated.spring(scaleAnim, {
      toValue: 1,
      speed: 28,
      bounciness: 7,
      useNativeDriver: true,
    }).start();
  };

  const webCardSurface: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({
          backgroundColor: hovered
            ? colors.isDark
              ? colors.cardAlt
              : '#FFFFFF'
            : colors.card,
          boxShadow: colors.isDark
            ? hovered
              ? `0 14px 32px -10px rgba(0, 0, 0, 0.58), 0 0 22px -10px ${hexToRgba(accent, 0.22)}`
              : '0 4px 14px -4px rgba(0, 0, 0, 0.34)'
            : hovered
            ? `0 14px 30px -10px rgba(15, 23, 42, 0.11), 0 0 18px -8px ${hexToRgba(accent, 0.14)}`
            : '0 2px 10px -2px rgba(15, 23, 42, 0.06)',
          transition: 'background-color 180ms ease, box-shadow 200ms ease',
          cursor: onPress ? 'pointer' : 'default',
        } as unknown as ViewStyle)
      : undefined;

  const webMouseGlow: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({
          background: `radial-gradient(250px circle at ${mousePos.x}px ${mousePos.y}px, ${hexToRgba(
            accent,
            colors.isDark ? 0.13 : 0.09
          )}, transparent 70%)`,
          opacity: hovered ? 1 : 0,
          transition: 'opacity 180ms ease',
        } as unknown as ViewStyle)
      : undefined;

  const webCornerTint: ViewStyle | undefined =
    Platform.OS === 'web' && ambientCorner
      ? ({
          background: `radial-gradient(200px circle at 10% 8%, ${hexToRgba(
            accent,
            colors.isDark ? 0.08 : 0.05
          )}, transparent 72%)`,
        } as unknown as ViewStyle)
      : undefined;

  const nativeCardSurface: ViewStyle = {
    backgroundColor: colors.card,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: colors.isDark ? 0.26 : 0.06,
    shadowRadius: 14,
    elevation: 4,
  };

  const webMouseMoveProps =
    Platform.OS === 'web'
      ? {
          onMouseMove: (e: {
            nativeEvent: { offsetX?: number; offsetY?: number };
            currentTarget?: HTMLElement;
            clientX?: number;
            clientY?: number;
          }) => {
            const target = e.currentTarget;
            if (
              target &&
              typeof target.getBoundingClientRect === 'function' &&
              typeof e.clientX === 'number' &&
              typeof e.clientY === 'number'
            ) {
              const rect = target.getBoundingClientRect();
              setMousePos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
            } else if (typeof e.nativeEvent?.offsetX === 'number') {
              setMousePos({ x: e.nativeEvent.offsetX, y: e.nativeEvent.offsetY || 0 });
            }
          },
        }
      : {};

  const innerCard = (
    <Animated.View
      style={[
        styles.cardBase,
        { borderRadius },
        Platform.OS === 'web' ? webCardSurface : nativeCardSurface,
        { transform: [{ translateY: liftAnim }, { scale: scaleAnim }] },
        contentStyle,
      ]}
      {...(webMouseMoveProps as object)}
    >
      {/* Delicate Accent Corner Wash (Native & Web) */}
      {ambientCorner && Platform.OS !== 'web' && (
        <LinearGradient
          pointerEvents="none"
          colors={[hexToRgba(accent, colors.isDark ? 0.08 : 0.05), 'rgba(0,0,0,0)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 0.7, y: 0.7 }}
          style={styles.absFill}
        />
      )}
      {ambientCorner && Platform.OS === 'web' && (
        <View pointerEvents="none" style={[styles.absFill, webCornerTint]} />
      )}

      {/* Smooth Cursor-Tracking Hover Glow */}
      {Platform.OS === 'web' && (
        <View pointerEvents="none" style={[styles.absFill, webMouseGlow]} />
      )}

      {children}
    </Animated.View>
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
      onHoverIn={handleHoverIn}
      onHoverOut={handleHoverOut}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      style={style}
    >
      {innerCard}
    </Pressable>
  );
}

interface HoverPillButtonProps {
  children: React.ReactNode;
  colors: AppColors;
  variant?: 'glass' | 'primary' | 'subtle' | 'ghost';
  onPress: (origin?: { x: number; y: number }) => void;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
}

/**
 * Smoothly Rounded Satin Pill Button (`borderRadius: 999`):
 * - Clean matte-satin surface without heavy glass glare
 * - Smooth hover lift, gentle illumination, and tap coordinates for Telegram ripple
 */
export function HoverPillButton({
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
    ? 'rgba(255, 255, 255, 0.055)'
    : 'rgba(15, 23, 42, 0.045)';

  const webStyle: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({
          backgroundColor: resolvedBg,
          boxShadow: isPrimary
            ? hovered
              ? `0 8px 20px -6px ${hexToRgba(colors.primary, 0.50)}`
              : `0 4px 12px -4px ${hexToRgba(colors.primary, 0.34)}`
            : variant === 'glass'
            ? colors.isDark
              ? hovered
                ? '0 6px 16px -6px rgba(0,0,0,0.48)'
                : '0 2px 8px -2px rgba(0,0,0,0.28)'
              : hovered
              ? '0 6px 16px -6px rgba(15,23,42,0.10)'
              : '0 2px 6px -2px rgba(15,23,42,0.05)'
            : undefined,
          filter: isPrimary && hovered ? 'brightness(1.07)' : undefined,
          transform: hovered ? 'translateY(-1px)' : 'translateY(0px)',
          transition: 'all 160ms cubic-bezier(0.22, 1, 0.36, 1)',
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
          bounciness: 7,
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
}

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
