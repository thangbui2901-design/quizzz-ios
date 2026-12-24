import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Animated,
  Easing,
  Pressable,
  Platform,
  StyleProp,
  TextStyle,
  ViewStyle,
} from 'react-native';
import { haptics } from '../utils/haptics';

let _globalReduceMotion = false;

export function setGlobalReduceMotion(enabled: boolean): void {
  _globalReduceMotion = Boolean(enabled);
}

export function getGlobalReduceMotion(): boolean {
  return _globalReduceMotion;
}

interface BouncePressableProps {
  children: React.ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  scaleTo?: number;
  pressDepth?: number;
  haptic?: 'select' | 'slide' | 'none';
  hitSlop?: number;
}

/**
 * Tactile spring button/card with 3D press-down depth + scale bounce + iOS Haptics.
 */
export function BouncePressable({
  children,
  onPress,
  onLongPress,
  disabled = false,
  style,
  contentStyle,
  scaleTo = 0.97,
  pressDepth = 0,
  haptic = 'select',
  hitSlop,
}: BouncePressableProps) {
  const scale = useRef(new Animated.Value(1)).current;
  const translateY = useRef(new Animated.Value(0)).current;

  const handlePressIn = () => {
    if (disabled) return;
    Animated.parallel([
      Animated.spring(scale, {
        toValue: scaleTo,
        useNativeDriver: true,
        speed: 38,
        bounciness: 4,
      }),
      Animated.spring(translateY, {
        toValue: pressDepth,
        useNativeDriver: true,
        speed: 38,
        bounciness: 4,
      }),
    ]).start();
  };

  const handlePressOut = () => {
    Animated.parallel([
      Animated.spring(scale, {
        toValue: 1,
        useNativeDriver: true,
        speed: 24,
        bounciness: 10,
      }),
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: true,
        speed: 24,
        bounciness: 10,
      }),
    ]).start();
  };

  const handlePress = () => {
    if (disabled) return;
    if (haptic === 'select') haptics.playSelect();
    else if (haptic === 'slide') haptics.playSlide();
    onPress?.();
  };

  return (
    <Pressable
      disabled={disabled}
      onPress={handlePress}
      onLongPress={onLongPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      hitSlop={hitSlop}
      style={style}
    >
      <Animated.View
        style={[
          contentStyle,
          {
            transform: [{ scale }, { translateY }],
            opacity: disabled ? 0.48 : 1,
          },
        ]}
      >
        {children}
      </Animated.View>
    </Pressable>
  );
}

/**
 * Smooth iOS-inspired directional & depth screen transition wrapper.
 * - 'left'/'right': Crisp horizontal slide with subtle depth scale (iOS Push/Pop & Dock switch)
 * - 'up': Sheet Zoom-Up lift for focus workspaces (ExamPlayer, QuizBuilder, Result)
 * - 'fade': Clean subtle dissolve
 */
export function ScreenTransition({
  transitionKey,
  direction = 'up',
  children,
  style,
}: {
  transitionKey: string | number;
  direction?: 'up' | 'left' | 'right' | 'fade' | 'zoom';
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const opacity = useRef(new Animated.Value(1)).current;
  const translateX = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(1)).current;
  const activeAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const lastKeyRef = useRef<string | number | null>(null);

  useEffect(() => {
    // Only animate when transitionKey actually changes (prevents stale JS value re-flush on parent re-renders)
    if (lastKeyRef.current === transitionKey) return;
    lastKeyRef.current = transitionKey;

    activeAnimRef.current?.stop();

    if (getGlobalReduceMotion()) {
      translateX.setValue(0);
      translateY.setValue(0);
      scale.setValue(1);
      opacity.setValue(1);
      return;
    }

    const startX = direction === 'left' ? 24 : direction === 'right' ? -24 : 0;
    const startY = direction === 'up' ? 22 : direction === 'zoom' ? 8 : 0;
    const startScale =
      direction === 'zoom'
        ? 0.94
        : direction === 'up'
        ? 0.97
        : direction === 'fade'
        ? 0.988
        : 0.985;

    opacity.setValue(0);
    translateX.setValue(startX);
    translateY.setValue(startY);
    scale.setValue(startScale);

    const dur = direction === 'zoom' ? 260 : direction === 'up' ? 230 : 200;
    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: dur,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateX, {
        toValue: 0,
        duration: dur,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: dur,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 1,
        duration: dur,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);

    activeAnimRef.current = anim;
    anim.start(() => {
      translateX.setValue(0);
      translateY.setValue(0);
      scale.setValue(1);
      opacity.setValue(1);
    });
  }, [transitionKey]);

  return (
    <Animated.View
      style={[
        { flex: 1 },
        style,
        {
          opacity,
          transform: [{ translateX }, { translateY }, { scale }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/**
 * Staggered card entrance animation for lists & Bento grid tiles.
 */
export function FadeInSlide({
  delay = 0,
  offsetY = 14,
  children,
  style,
}: {
  delay?: number;
  offsetY?: number;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(offsetY)).current;

  useEffect(() => {
    if (getGlobalReduceMotion()) {
      opacity.setValue(1);
      translateY.setValue(0);
      return;
    }
    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 240,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(translateY, {
        toValue: 0,
        delay,
        speed: 20,
        bounciness: 5,
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [delay]);

  return (
    <Animated.View style={[style, { opacity, transform: [{ translateY }] }]}>
      {children}
    </Animated.View>
  );
}

/**
 * Gentle continuous floating bob animation for hero illustrations (Trophy, Book, Mascot).
 */
export function FloatingBob({
  amplitude = 5,
  duration = 2400,
  children,
  style,
}: {
  amplitude?: number;
  duration?: number;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const floatVal = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatVal, {
          toValue: -amplitude,
          duration: duration / 2,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(floatVal, {
          toValue: amplitude,
          duration: duration / 2,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [amplitude, duration]);

  return (
    <Animated.View style={[style, { transform: [{ translateY: floatVal }] }]}>
      {children}
    </Animated.View>
  );
}

/**
 * Animated smooth progress bar with a subtle liquid sheen glint when filled.
 */
export function AnimatedProgressBar({
  percent,
  fillColor,
  trackColor,
  height = 8,
}: {
  percent: number;
  fillColor: string;
  trackColor: string;
  height?: number;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const widthAnim = useRef(new Animated.Value(clamped)).current;
  const sheenAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(widthAnim, {
      toValue: clamped,
      duration: 460,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [clamped]);

  useEffect(() => {
    if (clamped <= 0) return;
    sheenAnim.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(2400),
        Animated.timing(sheenAnim, {
          toValue: 1,
          duration: 850,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(sheenAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [clamped > 0]);

  const widthInterpolated = widthAnim.interpolate({
    inputRange: [0, 100],
    outputRange: ['0%', '100%'],
  });

  return (
    <Animated.View
      style={{
        height,
        borderRadius: 999,
        backgroundColor: trackColor,
        overflow: 'hidden',
        width: '100%',
      }}
    >
      <Animated.View
        style={{
          height: '100%',
          borderRadius: 999,
          backgroundColor: fillColor,
          width: widthInterpolated,
          overflow: 'hidden',
        }}
      >
        {clamped > 4 && (
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              width: 44,
              backgroundColor: 'rgba(255, 255, 255, 0.34)',
              opacity: sheenAnim.interpolate({
                inputRange: [0, 0.15, 0.85, 1],
                outputRange: [0, 0.9, 0.9, 0],
              }),
              transform: [
                {
                  translateX: sheenAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-52, 340],
                  }),
                },
                { skewX: '-20deg' },
              ],
            }}
          />
        )}
      </Animated.View>
    </Animated.View>
  );
}

/**
 * iOS / Linear Sliding Segmented Control with spring-gliding elevated pill indicator.
 * Supports both equal-width (`flex: 1`) and intrinsic-width (`intrinsic: true`) tabs,
 * optional sublabels/badges, icons, and custom corner radius.
 */
export function SlidingSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  trackBg,
  activeBg,
  activeTextColor = '#FFFFFF',
  inactiveTextColor,
  height = 36,
  padding = 4,
  borderRadius = 12,
  intrinsic = false,
  fontSize = 12.5,
  style,
}: {
  options: {
    id: T;
    label: string;
    subtitle?: string;
    badge?: string | number;
    icon?: React.ReactNode;
    activeIcon?: React.ReactNode;
  }[];
  value: T;
  onChange: (next: T) => void;
  trackBg: string;
  activeBg: string;
  activeTextColor?: string;
  inactiveTextColor: string;
  height?: number;
  padding?: number;
  borderRadius?: number;
  intrinsic?: boolean;
  fontSize?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const [trackWidth, setTrackWidth] = useState(0);
  const [itemRects, setItemRects] = useState<Record<string, { x: number; width: number }>>({});
  const activeIdx = Math.max(
    0,
    options.findIndex(o => o.id === value)
  );
  const slideX = useRef(new Animated.Value(0)).current;
  const slideW = useRef(new Animated.Value(0)).current;
  const initializedRef = useRef(false);

  const innerWidth = Math.max(0, trackWidth - padding * 2);
  const equalSegWidth = options.length > 0 ? innerWidth / options.length : 0;
  const activeRect = intrinsic ? itemRects[value] : undefined;
  const targetX = intrinsic
    ? activeRect
      ? activeRect.x - padding
      : 0
    : activeIdx * equalSegWidth;
  const targetW = intrinsic ? (activeRect ? activeRect.width : 0) : equalSegWidth;

  useEffect(() => {
    if (targetW <= 0) return;
    if (!initializedRef.current || getGlobalReduceMotion()) {
      initializedRef.current = true;
      slideX.setValue(targetX);
      slideW.setValue(targetW);
      return;
    }
    if (intrinsic) {
      Animated.parallel([
        Animated.spring(slideX, {
          toValue: targetX,
          speed: 28,
          bounciness: 4,
          useNativeDriver: false,
        }),
        Animated.spring(slideW, {
          toValue: targetW,
          speed: 28,
          bounciness: 4,
          useNativeDriver: false,
        }),
      ]).start();
    } else {
      Animated.spring(slideX, {
        toValue: targetX,
        speed: 28,
        bounciness: 5,
        useNativeDriver: true,
      }).start();
    }
  }, [targetX, targetW, intrinsic]);

  const pillRadius = borderRadius >= 999 ? 999 : Math.max(6, borderRadius - 2);

  return (
    <View
      onLayout={e => {
        const w = e.nativeEvent.layout.width;
        if (Math.abs(w - trackWidth) > 0.5) setTrackWidth(w);
      }}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: trackBg,
          borderRadius,
          padding,
          minHeight: height + padding * 2,
          position: 'relative',
        },
        style,
      ]}
    >
      {targetW > 0 && (
        <Animated.View
          pointerEvents="none"
          style={[
            {
              position: 'absolute',
              left: padding,
              top: padding,
              bottom: padding,
              width: intrinsic ? slideW : equalSegWidth,
              borderRadius: pillRadius,
              backgroundColor: activeBg,
              transform: [{ translateX: slideX }],
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 2 },
              shadowOpacity: 0.12,
              shadowRadius: 6,
              elevation: 2,
            },
            Platform.OS === 'web'
              ? ({
                  boxShadow: '0 2px 8px rgba(0,0,0,0.12)',
                } as unknown as ViewStyle)
              : undefined,
          ]}
        />
      )}

      {options.map(opt => {
        const active = opt.id === value;
        return (
          <Pressable
            key={opt.id}
            onLayout={
              intrinsic
                ? e => {
                    const { x, width } = e.nativeEvent.layout;
                    setItemRects(prev => {
                      const cur = prev[opt.id];
                      if (cur && Math.abs(cur.x - x) < 0.5 && Math.abs(cur.width - width) < 0.5) {
                        return prev;
                      }
                      return { ...prev, [opt.id]: { x, width } };
                    });
                  }
                : undefined
            }
            onPress={() => {
              if (!active) {
                haptics.playSelect();
                onChange(opt.id);
              }
            }}
            style={[
              {
                flex: intrinsic ? undefined : 1,
                minHeight: height,
                flexDirection: opt.subtitle ? 'column' : 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: opt.subtitle ? 2 : 6,
                paddingHorizontal: intrinsic ? 13 : 10,
                paddingVertical: opt.subtitle ? 6 : 0,
                zIndex: 1,
              },
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              {active && opt.activeIcon ? opt.activeIcon : opt.icon}
              <Text
                style={{
                  fontSize,
                  fontWeight: active ? '700' : '600',
                  color: active ? activeTextColor : inactiveTextColor,
                }}
                numberOfLines={1}
              >
                {opt.label}
              </Text>
              {opt.badge !== undefined && opt.badge !== '' && (
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '700',
                    color: active ? activeTextColor : inactiveTextColor,
                    opacity: active ? 0.85 : 0.65,
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {opt.badge}
                </Text>
              )}
            </View>
            {opt.subtitle ? (
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: '500',
                  color: active ? activeTextColor : inactiveTextColor,
                  opacity: active ? 0.82 : 0.72,
                }}
                numberOfLines={1}
              >
                {opt.subtitle}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Apple/Linear Spring Pop-in wrapper for Modal Cards & Sheets.
 * Eliminates harsh instant popup mounts with crisp 220ms scale + elevation spring.
 */
export function SpringModalCard({
  children,
  style,
  offsetY = 16,
  fromScale = 0.94,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  offsetY?: number;
  fromScale?: number;
}) {
  const opacity = useRef(new Animated.Value(getGlobalReduceMotion() ? 1 : 0)).current;
  const scale = useRef(new Animated.Value(getGlobalReduceMotion() ? 1 : fromScale)).current;
  const translateY = useRef(new Animated.Value(getGlobalReduceMotion() ? 0 : offsetY)).current;

  useEffect(() => {
    if (getGlobalReduceMotion()) {
      opacity.setValue(1);
      scale.setValue(1);
      translateY.setValue(0);
      return;
    }
    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 185,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        speed: 26,
        bounciness: 5,
        useNativeDriver: true,
      }),
      Animated.spring(translateY, {
        toValue: 0,
        speed: 26,
        bounciness: 4,
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, []);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity,
          transform: [{ translateY }, { scale }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

/**
 * Gentle continuous breathing glow dot for active states (ĐANG LÀM DỞ, Low Timer Warning).
 */
export function LivePulseDot({
  color,
  size = 7,
  active = true,
}: {
  color: string;
  size?: number;
  active?: boolean;
}) {
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active || getGlobalReduceMotion()) {
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1450,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
        Animated.delay(350),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [active]);

  const haloScale = pulse.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 2.35],
  });
  const haloOpacity = pulse.interpolate({
    inputRange: [0, 0.2, 1],
    outputRange: [0.55, 0.45, 0],
  });

  return (
    <View
      style={{
        width: size,
        height: size,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {active && !getGlobalReduceMotion() && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: color,
            opacity: haloOpacity,
            transform: [{ scale: haloScale }],
          }}
        />
      )}
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

/**
 * One-shot luminous celebration halo ring (used when Daily Goal reaches 100%).
 */
export function AnimatedGoalHalo({
  active,
  size,
  color,
}: {
  active: boolean;
  size: number;
  color: string;
}) {
  const anim = useRef(new Animated.Value(0)).current;
  const firedRef = useRef(false);

  useEffect(() => {
    if (!active || firedRef.current || getGlobalReduceMotion()) return;
    firedRef.current = true;
    anim.setValue(0);
    Animated.timing(anim, {
      toValue: 1,
      duration: 980,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [active]);

  if (!active || getGlobalReduceMotion()) return null;

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        width: size,
        height: size,
        borderRadius: size / 2,
        borderWidth: 2.5,
        borderColor: color,
        opacity: anim.interpolate({
          inputRange: [0, 0.15, 1],
          outputRange: [0, 0.65, 0],
        }),
        transform: [
          {
            scale: anim.interpolate({
              inputRange: [0, 1],
              outputRange: [0.96, 1.62],
            }),
          },
        ],
      }}
    />
  );
}

/**
 * Smooth cubic-out numeric count-up text (tabular-nums) for Result scores & stats.
 */
export function CountUpText({
  value,
  decimals = 0,
  prefix = '',
  suffix = '',
  duration = 720,
  style,
}: {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
  style?: StyleProp<TextStyle>;
}) {
  const [display, setDisplay] = useState(getGlobalReduceMotion() ? value : 0);

  useEffect(() => {
    if (getGlobalReduceMotion() || duration <= 0) {
      setDisplay(value);
      return;
    }
    let rafId: number | null = null;
    const startTime = Date.now();
    const tick = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(value * eased);
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setDisplay(value);
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [value, duration]);

  return (
    <Text style={[{ fontVariant: ['tabular-nums'] }, style]}>
      {prefix}
      {decimals > 0 ? display.toFixed(decimals) : Math.round(display)}
      {suffix}
    </Text>
  );
}

const CONFETTI_COLORS = [
  '#6366F1',
  '#10B981',
  '#F59E0B',
  '#EC4899',
  '#06B6D4',
  '#8B5CF6',
];

const CONFETTI_SEEDS = Array.from({ length: 24 }, (_, idx) => {
  const angle = -Math.PI * 0.88 + (idx / 23) * Math.PI * 0.76;
  const distance = 90 + ((idx * 37) % 130);
  return {
    id: idx,
    dx: Math.cos(angle) * distance,
    peakY: Math.sin(angle) * distance - 24,
    fallY: 130 + ((idx * 29) % 110),
    rotate: (idx % 2 === 0 ? 1 : -1) * (180 + ((idx * 53) % 240)),
    size: idx % 3 === 0 ? 9 : 7,
    isCircle: idx % 3 === 1,
    color: CONFETTI_COLORS[idx % CONFETTI_COLORS.length],
    delay: (idx % 6) * 28,
  };
});

/**
 * Minimal, clean geometric celebration burst for high exam scores (>= 8.0).
 * 100% GPU useNativeDriver, zero external libs, auto-cleans up after 1.9s.
 */
export function CelebrationConfetti({ active }: { active: boolean }) {
  const [visible, setVisible] = useState(active && !getGlobalReduceMotion());
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active || getGlobalReduceMotion()) {
      setVisible(false);
      return;
    }
    setVisible(true);
    progress.setValue(0);
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: 1750,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    });
    anim.start(({ finished }) => {
      if (finished) setVisible(false);
    });
    return () => anim.stop();
  }, [active]);

  if (!visible) return null;

  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 56,
        left: 0,
        right: 0,
        height: 260,
        alignItems: 'center',
        overflow: 'visible',
        zIndex: 20,
      }}
    >
      {CONFETTI_SEEDS.map(p => {
        const tx = progress.interpolate({
          inputRange: [0, 0.45, 1],
          outputRange: [0, p.dx * 0.82, p.dx * 1.12],
        });
        const ty = progress.interpolate({
          inputRange: [0, 0.32, 1],
          outputRange: [0, p.peakY, p.fallY],
        });
        const rot = progress.interpolate({
          inputRange: [0, 1],
          outputRange: ['0deg', `${p.rotate}deg`],
        });
        const opacity = progress.interpolate({
          inputRange: [0, 0.1, 0.72, 1],
          outputRange: [0, 1, 0.9, 0],
        });
        return (
          <Animated.View
            key={p.id}
            style={{
              position: 'absolute',
              top: 24,
              width: p.isCircle ? p.size : p.size * 1.45,
              height: p.size,
              borderRadius: p.isCircle ? p.size / 2 : 3,
              backgroundColor: p.color,
              opacity,
              transform: [{ translateX: tx }, { translateY: ty }, { rotate: rot }],
            }}
          />
        );
      })}
    </View>
  );
}

/**
 * Smooth sweeping shimmer bar for AI thinking / loading cards.
 */
export function ShimmerSweep({
  active = true,
  tint = 'rgba(255,255,255,0.22)',
}: {
  active?: boolean;
  tint?: string;
}) {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!active || getGlobalReduceMotion()) return;
    anim.setValue(0);
    const loop = Animated.loop(
      Animated.timing(anim, {
        toValue: 1,
        duration: 1350,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      })
    );
    loop.start();
    return () => loop.stop();
  }, [active]);

  if (!active || getGlobalReduceMotion()) return null;

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        bottom: 0,
        width: 96,
        backgroundColor: tint,
        opacity: anim.interpolate({
          inputRange: [0, 0.15, 0.85, 1],
          outputRange: [0, 0.9, 0.9, 0],
        }),
        transform: [
          {
            translateX: anim.interpolate({
              inputRange: [0, 1],
              outputRange: [-110, 480],
            }),
          },
          { skewX: '-22deg' },
        ],
      }}
    />
  );
}

/**
 * Smoothly growing bar chart column (vertical) or bar (horizontal) on mount/change.
 */
export function GrowingChartBar({
  percent,
  color,
  delay = 0,
  direction = 'vertical',
  borderRadius = 7,
  minSize = 0,
  style,
}: {
  percent: number;
  color: string;
  delay?: number;
  direction?: 'vertical' | 'horizontal';
  borderRadius?: number;
  minSize?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const anim = useRef(new Animated.Value(getGlobalReduceMotion() ? clamped : 0)).current;

  useEffect(() => {
    if (getGlobalReduceMotion()) {
      anim.setValue(clamped);
      return;
    }
    const run = Animated.timing(anim, {
      toValue: clamped,
      duration: 520,
      delay,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    run.start();
    return () => run.stop();
  }, [clamped, delay]);

  const sizeInterp = anim.interpolate({
    inputRange: [0, 100],
    outputRange: ['0%', '100%'],
  });

  return (
    <Animated.View
      style={[
        {
          backgroundColor: color,
          borderRadius,
        },
        direction === 'vertical'
          ? { width: '100%', height: sizeInterp, minHeight: clamped > 0 ? minSize : 0 }
          : { height: '100%', width: sizeInterp, minWidth: clamped > 0 ? minSize : 0 },
        style,
      ]}
    />
  );
}
