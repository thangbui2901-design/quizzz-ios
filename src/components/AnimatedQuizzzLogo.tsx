import React, { useEffect, useRef } from 'react';
import { View, Animated, Easing, StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect, Circle, Path } from 'react-native-svg';
import { haptics } from '../utils/haptics';

interface AnimatedQuizzzLogoProps {
  size?: number;
  onAssemblyComplete?: () => void;
}

/**
 * 100% GPU-native (`useNativeDriver: true`) part-by-part animated Quizzz logo
 * matching the Warm Cream + Royal Purple + Golden-Amber brand mark at 60/120fps:
 * 1. Warm cream squircle + peach/lilac waves bloom smoothly
 * 2. Dimensional purple Q ring + deep-indigo crescent settle into place
 * 3. Rounded Q pill tail + golden-amber checkmark snap crisply inside
 * 4. Twin amber spark droplets flick outward + subtle satin light sweep glides across
 */
export const AnimatedQuizzzLogo = React.memo(function AnimatedQuizzzLogo({
  size = 136,
  onAssemblyComplete,
}: AnimatedQuizzzLogoProps) {
  const radius = Math.round(size * 0.27);

  const baseScale = useRef(new Animated.Value(0.76)).current;
  const baseOpacity = useRef(new Animated.Value(0)).current;
  const qRingAnim = useRef(new Animated.Value(0)).current;
  const qTailAnim = useRef(new Animated.Value(0)).current;
  const checkAnim = useRef(new Animated.Value(0)).current;
  const spark1 = useRef(new Animated.Value(0)).current;
  const spark2 = useRef(new Animated.Value(0)).current;
  const sheenAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];

    const masterAnim = Animated.parallel([
      Animated.timing(baseOpacity, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(baseScale, {
        toValue: 1,
        speed: 18,
        bounciness: 7,
        useNativeDriver: true,
      }),

      Animated.sequence([
        Animated.delay(90),
        Animated.spring(qRingAnim, {
          toValue: 1,
          speed: 17,
          bounciness: 6,
          useNativeDriver: true,
        }),
      ]),

      Animated.sequence([
        Animated.delay(230),
        Animated.spring(qTailAnim, {
          toValue: 1,
          speed: 20,
          bounciness: 8,
          useNativeDriver: true,
        }),
      ]),

      Animated.sequence([
        Animated.delay(310),
        Animated.spring(checkAnim, {
          toValue: 1,
          speed: 19,
          bounciness: 11,
          useNativeDriver: true,
        }),
      ]),

      Animated.sequence([
        Animated.delay(430),
        Animated.stagger(65, [
          Animated.spring(spark1, { toValue: 1, speed: 22, bounciness: 11, useNativeDriver: true }),
          Animated.spring(spark2, { toValue: 1, speed: 22, bounciness: 11, useNativeDriver: true }),
        ]),
      ]),

      Animated.sequence([
        Animated.delay(640),
        Animated.timing(sheenAnim, {
          toValue: 1,
          duration: 420,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]);

    timers.push(setTimeout(() => haptics.playCorrect(), 410));
    timers.push(setTimeout(() => onAssemblyComplete?.(), 820));
    masterAnim.start();

    return () => {
      timers.forEach(clearTimeout);
      masterAnim.stop();
    };
  }, []);

  const makeSparkStyle = (anim: Animated.Value, dx: number, dy: number) => ({
    opacity: anim.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 1] }),
    transform: [
      { translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [-dx, 0] }) },
      { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-dy, 0] }) },
      { scale: anim.interpolate({ inputRange: [0, 0.7, 1], outputRange: [0.25, 1.1, 1] }) },
    ],
  });

  return (
    <Animated.View
      style={[
        styles.outerShadow,
        {
          width: size,
          height: size,
          borderRadius: radius,
          opacity: baseOpacity,
          transform: [{ scale: baseScale }],
        },
      ]}
    >
      <View
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          overflow: 'hidden',
          backgroundColor: '#FCF8F0',
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: 'rgba(72, 27, 140, 0.14)',
        }}
      >
        {/* Base Warm Cream Canvas + Organic Peach & Lilac Waves */}
        <Svg width={size} height={size} viewBox="0 0 200 200" style={styles.layer}>
          <Rect x="0" y="0" width="200" height="200" fill="#FCF8F0" />
          <Path d="M 0 0 L 88 0 C 82 48, 36 44, 0 96 Z" fill="#FDE2BE" />
          <Path d="M 200 104 C 166 116, 152 152, 114 200 L 200 200 Z" fill="#E5D4F8" />
        </Svg>

        {/* Dimensional Purple Q Ring + Deep Royal-Indigo Inner Shadow Crescent */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.layer,
            {
              opacity: qRingAnim.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 1] }),
              transform: [
                {
                  scale: qRingAnim.interpolate({
                    inputRange: [0, 0.72, 1],
                    outputRange: [0.64, 1.03, 1],
                  }),
                },
                {
                  rotate: qRingAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['-32deg', '0deg'],
                  }),
                },
              ],
            },
          ]}
        >
          <Svg width={size} height={size} viewBox="0 0 200 200">
            <Defs>
              <LinearGradient id="animQRing" x1="15%" y1="5%" x2="85%" y2="95%">
                <Stop offset="0%" stopColor="#893CE0" />
                <Stop offset="60%" stopColor="#722BC0" />
                <Stop offset="100%" stopColor="#581EA2" />
              </LinearGradient>
            </Defs>
            <Circle cx="97" cy="100" r="48" stroke="url(#animQRing)" strokeWidth="26" fill="none" />
            <Path
              d="M 94 52 C 58 55, 42 84, 52 119 C 61 146, 94 156, 120 143 C 92 146, 70 130, 68 103 C 66 76, 79 59, 98 54 Z"
              fill="#481B8C"
            />
          </Svg>
        </Animated.View>

        {/* Chunky Deep-Indigo Pill Tail */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.layer,
            {
              opacity: qTailAnim.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 1] }),
              transform: [
                {
                  translateX: qTailAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-size * 0.08, 0],
                  }),
                },
                {
                  translateY: qTailAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-size * 0.07, 0],
                  }),
                },
                {
                  scale: qTailAnim.interpolate({
                    inputRange: [0, 0.7, 1],
                    outputRange: [0.55, 1.05, 1],
                  }),
                },
              ],
            },
          ]}
        >
          <Svg width={size} height={size} viewBox="0 0 200 200">
            <Path
              d="M 118 118 L 143 139"
              stroke="#481B8C"
              strokeWidth="26"
              strokeLinecap="round"
            />
          </Svg>
        </Animated.View>

        {/* Golden-Amber Rounded Checkmark inside Q */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.layer,
            {
              opacity: checkAnim.interpolate({ inputRange: [0, 0.22, 1], outputRange: [0, 1, 1] }),
              transform: [
                {
                  translateX: checkAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-size * 0.05, 0],
                  }),
                },
                {
                  translateY: checkAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [size * 0.05, 0],
                  }),
                },
                {
                  scale: checkAnim.interpolate({
                    inputRange: [0, 0.68, 1],
                    outputRange: [0.45, 1.1, 1],
                  }),
                },
              ],
            },
          ]}
        >
          <Svg width={size} height={size} viewBox="0 0 200 200">
            <Path
              d="M 81 101 L 94 114 L 116 90"
              stroke="#FFAE24"
              strokeWidth="15.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </Svg>
        </Animated.View>

        {/* Twin Golden-Amber Spark Droplets */}
        <Animated.View
          pointerEvents="none"
          style={[styles.layer, makeSparkStyle(spark1, size * 0.05, -size * 0.08)]}
        >
          <Svg width={size} height={size} viewBox="0 0 200 200">
            <Path
              d="M 142 56 L 148 34 C 150 28, 160 30, 158 37 L 149 58 C 147 61, 141 59, 142 56 Z"
              fill="#FFAE24"
            />
          </Svg>
        </Animated.View>

        <Animated.View
          pointerEvents="none"
          style={[styles.layer, makeSparkStyle(spark2, size * 0.08, -size * 0.04)]}
        >
          <Svg width={size} height={size} viewBox="0 0 200 200">
            <Path
              d="M 156 67 L 173 53 C 178 49, 185 57, 179 62 L 161 73 C 157 75, 153 70, 156 67 Z"
              fill="#FFAE24"
            />
          </Svg>
        </Animated.View>

        {/* Subtle Satin Light Sheen */}
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: -size * 0.25,
            bottom: -size * 0.25,
            width: size * 0.34,
            backgroundColor: 'rgba(255, 255, 255, 0.38)',
            opacity: sheenAnim.interpolate({
              inputRange: [0, 0.2, 0.8, 1],
              outputRange: [0, 0.9, 0.7, 0],
            }),
            transform: [
              {
                translateX: sheenAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-size * 0.7, size * 1.45],
                }),
              },
              { rotate: '24deg' },
            ],
          }}
        />
      </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  outerShadow: {
    shadowColor: '#481B8C',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.22,
    shadowRadius: 30,
    elevation: 10,
  },
  layer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
});
