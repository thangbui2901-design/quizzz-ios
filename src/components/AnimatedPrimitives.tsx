import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Animated,
  Easing,
  Pressable,
  Platform,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { haptics } from '../utils/haptics';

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
    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 300,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(translateY, {
        toValue: 0,
        delay,
        speed: 18,
        bounciness: 6,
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
 * iOS 18-style Sliding Segmented Control with spring-gliding active pill indicator.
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
  style,
}: {
  options: { id: T; label: string; icon?: React.ReactNode }[];
  value: T;
  onChange: (next: T) => void;
  trackBg: string;
  activeBg: string;
  activeTextColor?: string;
  inactiveTextColor: string;
  height?: number;
  padding?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const [trackWidth, setTrackWidth] = useState(0);
  const activeIdx = Math.max(
    0,
    options.findIndex(o => o.id === value)
  );
  const slideX = useRef(new Animated.Value(0)).current;
  const initializedRef = useRef(false);

  const innerWidth = Math.max(0, trackWidth - padding * 2);
  const segWidth = options.length > 0 ? innerWidth / options.length : 0;

  useEffect(() => {
    if (segWidth <= 0) return;
    const target = activeIdx * segWidth;
    if (!initializedRef.current) {
      initializedRef.current = true;
      slideX.setValue(target);
      return;
    }
    Animated.spring(slideX, {
      toValue: target,
      speed: 26,
      bounciness: 5,
      useNativeDriver: true,
    }).start();
  }, [activeIdx, segWidth]);

  return (
    <View
      onLayout={e => setTrackWidth(e.nativeEvent.layout.width)}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: trackBg,
          borderRadius: 999,
          padding,
          height: height + padding * 2,
          position: 'relative',
        },
        style,
      ]}
    >
      {segWidth > 0 && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: padding,
            top: padding,
            width: segWidth,
            height,
            borderRadius: 999,
            backgroundColor: activeBg,
            transform: [{ translateX: slideX }],
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 2 },
            shadowOpacity: 0.14,
            shadowRadius: 5,
            elevation: 2,
          }}
        />
      )}

      {options.map(opt => {
        const active = opt.id === value;
        return (
          <Pressable
            key={opt.id}
            onPress={() => {
              if (!active) {
                haptics.playSelect();
                onChange(opt.id);
              }
            }}
            style={[
              {
                flex: 1,
                height,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                paddingHorizontal: 10,
                zIndex: 1,
              },
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
            ]}
          >
            {opt.icon}
            <Text
              style={{
                fontSize: 12.5,
                fontWeight: '600',
                color: active ? activeTextColor : inactiveTextColor,
              }}
              numberOfLines={1}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
