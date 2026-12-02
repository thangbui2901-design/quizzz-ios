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
        toValue: -2.5,
        speed: 30,
        bounciness: 5,
        useNativeDriver: true,
      }).start();
    }
  }, [hoverLift, liftAnim]);

  const handleHoverOut = useCallback(() => {
    setHovered(false);
    if (Platform.OS === 'web') {
      const cardEl = cardNodeRef.current as unknown as HTMLElement | null;
      if (cardEl && cardEl.style) {
        cardEl.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg)';
      }
    }
    if (hoverLift) {
      Animated.spring(liftAnim, {
        toValue: 0,
        speed: 28,
        bounciness: 4,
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

  const cardRim = colors.isDark
    ? 'rgba(255, 255, 255, 0.065)'
    : colors.isWarm
    ? 'rgba(138, 118, 92, 0.20)'
    : 'rgba(15, 23, 42, 0.055)';
  const hoverRim = colors.isDark
    ? 'rgba(255, 255, 255, 0.12)'
    : colors.isWarm
    ? 'rgba(138, 118, 92, 0.34)'
    : 'rgba(15, 23, 42, 0.10)';

  const webCardSurface: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({
          backgroundColor: hovered
            ? colors.isDark
              ? colors.cardAlt
              : colors.isWarm
              ? '#FFFDF9'
              : '#FFFFFF'
            : colors.card,
          borderWidth: 1,
          borderColor: hovered ? hoverRim : cardRim,
          boxShadow: colors.isDark
            ? hovered
              ? `0 12px 28px -10px rgba(0, 0, 0, 0.56)`
              : '0 2px 10px -4px rgba(0, 0, 0, 0.30)'
            : colors.isWarm
            ? hovered
              ? `0 12px 26px -10px rgba(72, 54, 34, 0.11)`
              : '0 2px 10px -2px rgba(72, 54, 34, 0.055)'
            : hovered
            ? `0 12px 26px -10px rgba(15, 23, 42, 0.10)`
            : '0 2px 8px -2px rgba(15, 23, 42, 0.045)',
          transition: 'background-color 160ms ease, border-color 160ms ease, box-shadow 180ms ease',
          cursor: onPress ? 'pointer' : 'default',
        } as unknown as ViewStyle)
      : undefined;

  const webCornerTint: ViewStyle | undefined =
    Platform.OS === 'web' && ambientCorner
      ? ({
          background: `radial-gradient(190px circle at 10% 8%, ${hexToRgba(
            accent,
            colors.isDark ? 0.055 : 0.035
          )}, transparent 70%)`,
        } as unknown as ViewStyle)
      : undefined;

  const nativeCardSurface: ViewStyle = {
    backgroundColor: colors.card,
    borderWidth: colors.isWarm ? 1 : StyleSheet.hairlineWidth,
    borderColor: cardRim,
    shadowColor: colors.isWarm ? '#483622' : '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: colors.isDark ? 0.22 : colors.isWarm ? 0.06 : 0.05,
    shadowRadius: 10,
    elevation: 3,
  };

  // Update DOM style directly — ZERO React re-renders during mouse movement
  // Combines cursor-tracking radial sheen + subtle VisionOS 3D perspective micro-tilt (±2.4°)
  const webMouseMoveProps =
    Platform.OS === 'web'
      ? {
          onMouseMove: (e: {
            nativeEvent: { offsetX?: number; offsetY?: number };
            currentTarget?: HTMLElement;
            clientX?: number;
            clientY?: number;
          }) => {
            const node = glowNodeRef.current as unknown as HTMLElement | null;
            const cardEl = cardNodeRef.current as unknown as HTMLElement | null;
            const target = e.currentTarget;
            let x = 0;
            let y = 0;
            let w = 0;
            let h = 0;
            if (
              target &&
              typeof target.getBoundingClientRect === 'function' &&
              typeof e.clientX === 'number' &&
              typeof e.clientY === 'number'
            ) {
              const rect = target.getBoundingClientRect();
              x = e.clientX - rect.left;
              y = e.clientY - rect.top;
              w = rect.width;
              h = rect.height;
            } else if (typeof e.nativeEvent?.offsetX === 'number') {
              x = e.nativeEvent.offsetX;
              y = e.nativeEvent.offsetY || 0;
            }
            if (node && node.style) {
              node.style.background = `radial-gradient(250px circle at ${x}px ${y}px, ${hexToRgba(
                accent,
                colors.isDark ? 0.13 : 0.085
              )}, transparent 68%)`;
            }
            if (hoverLift && cardEl && cardEl.style && w > 0 && h > 0) {
              const nx = (x / w - 0.5) * 2; // -1..1
              const ny = (y / h - 0.5) * 2; // -1..1
              const rotY = (nx * 2.4).toFixed(2);
              const rotX = (-ny * 2.4).toFixed(2);
              cardEl.style.transform = `perspective(900px) rotateX(${rotX}deg) rotateY(${rotY}deg)`;
            }
          },
        }
      : {};

  const innerCard = (
    <View
      ref={cardNodeRef}
      style={
        Platform.OS === 'web' && hoverLift
          ? ({
              transition: 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
              willChange: 'transform',
              flex: 1,
            } as unknown as ViewStyle)
          : { flex: 1 }
      }
    >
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
        {ambientCorner && Platform.OS !== 'web' && (
          <LinearGradient
            pointerEvents="none"
            colors={[hexToRgba(accent, colors.isDark ? 0.055 : 0.035), 'rgba(0,0,0,0)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 0.65, y: 0.65 }}
            style={styles.absFill}
          />
        )}
        {ambientCorner && Platform.OS === 'web' && (
          <View pointerEvents="none" style={[styles.absFill, webCornerTint]} />
        )}

        {Platform.OS === 'web' && (
          <View
            ref={glowNodeRef}
            pointerEvents="none"
            style={[
              styles.absFill,
              {
                opacity: hovered ? 1 : 0,
                transition: 'opacity 160ms ease',
              } as unknown as ViewStyle,
            ]}
          />
        )}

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
          borderWidth: variant === 'glass' ? 1 : 0,
          borderColor: colors.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)',
          boxShadow: isPrimary
            ? hovered
              ? `0 8px 20px -6px ${hexToRgba(colors.primary, 0.48)}`
              : `0 4px 12px -4px ${hexToRgba(colors.primary, 0.30)}`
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
