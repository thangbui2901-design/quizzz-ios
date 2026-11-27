import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Pressable,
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
 * Smooth screen transition wrapper (fade + subtle slide + scale) triggered whenever `transitionKey` changes.
 */
export function ScreenTransition({
  transitionKey,
  direction = 'up',
  children,
  style,
}: {
  transitionKey: string | number;
  direction?: 'up' | 'left' | 'right' | 'fade';
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translate = useRef(new Animated.Value(16)).current;
  const scale = useRef(new Animated.Value(0.985)).current;

  useEffect(() => {
    const startOffset =
      direction === 'left' ? 28 : direction === 'right' ? -28 : direction === 'up' ? 16 : 0;

    opacity.setValue(0);
    translate.setValue(startOffset);
    scale.setValue(0.985);

    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(translate, {
        toValue: 0,
        speed: 22,
        bounciness: 5,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        speed: 22,
        bounciness: 4,
        useNativeDriver: true,
      }),
    ]).start();
  }, [transitionKey, direction]);

  const isHorizontal = direction === 'left' || direction === 'right';

  return (
    <Animated.View
      style={[
        { flex: 1 },
        style,
        {
          opacity,
          transform: [
            isHorizontal ? { translateX: translate } : { translateY: translate },
            { scale },
          ],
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
 * Animated smooth progress bar.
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

  useEffect(() => {
    Animated.timing(widthAnim, {
      toValue: clamped,
      duration: 420,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [clamped]);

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
        }}
      />
    </Animated.View>
  );
}
