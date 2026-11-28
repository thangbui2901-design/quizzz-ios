import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, Easing, StyleSheet } from 'react-native';
import Svg, {
  Defs,
  LinearGradient,
  Stop,
  Rect,
  Circle,
  Path,
} from 'react-native-svg';
import { haptics } from '../utils/haptics';

interface AnimatedQuizzzLogoProps {
  size?: number;
  onAssemblyComplete?: () => void;
}

const Q_RADIUS = 38;

/**
 * Ultra-smooth 100% GPU-driven (`useNativeDriver: true`) part-by-part animated
 * reconstruction of the Quizzz icon for locked 60/120fps on iPhone & iPad:
 * 1. Squircle gradient tile + organic corner blobs pop in cleanly (zero distortion)
 * 2. White Q ring sweeps & snaps into place clockwise
 * 3. Rounded Q tail slides/pops out diagonally
 * 4. Golden checkmark slides & pops crisply inside the Q
 * 5. 3 golden spark rays shoot out sequentially at top-right
 * 6. Inner "Quizzz" wordmark + golden i-dot + sweeping underline swoosh reveal
 * 7. Subtle glossy diagonal light sheen glides across the icon
 */
export const AnimatedQuizzzLogo = React.memo(function AnimatedQuizzzLogo({
  size = 136,
  onAssemblyComplete,
}: AnimatedQuizzzLogoProps) {
  const radius = Math.round(size * 0.25);

  // All Animated.Values drive native GPU transforms/opacities ONLY (zero JS-thread SVG re-layouts!)
  const baseScale = useRef(new Animated.Value(0.68)).current;
  const baseOpacity = useRef(new Animated.Value(0)).current;
  const qRingAnim = useRef(new Animated.Value(0)).current;
  const qTailAnim = useRef(new Animated.Value(0)).current;
  const checkAnim = useRef(new Animated.Value(0)).current;
  const ray1 = useRef(new Animated.Value(0)).current;
  const ray2 = useRef(new Animated.Value(0)).current;
  const ray3 = useRef(new Animated.Value(0)).current;
  const wordmarkAnim = useRef(new Animated.Value(0)).current;
  const iDotAnim = useRef(new Animated.Value(0)).current;
  const swooshAnim = useRef(new Animated.Value(0)).current;
  const sheenAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];

    const masterAnim = Animated.parallel([
      // 1. Squircle tile clean pop-in
      Animated.timing(baseOpacity, {
        toValue: 1,
        duration: 160,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(baseScale, {
        toValue: 1,
        speed: 20,
        bounciness: 8,
        useNativeDriver: true,
      }),

      // 2. White Q ring sweeps in crisply
      Animated.sequence([
        Animated.delay(110),
        Animated.spring(qRingAnim, {
          toValue: 1,
          speed: 17,
          bounciness: 7,
          useNativeDriver: true,
        }),
      ]),

      // 3. Q tail pops out diagonally
      Animated.sequence([
        Animated.delay(290),
        Animated.spring(qTailAnim, {
          toValue: 1,
          speed: 22,
          bounciness: 10,
          useNativeDriver: true,
        }),
      ]),

      // 4. Golden checkmark slides & snaps inside Q
      Animated.sequence([
        Animated.delay(380),
        Animated.spring(checkAnim, {
          toValue: 1,
          speed: 20,
          bounciness: 12,
          useNativeDriver: true,
        }),
      ]),

      // 5. Three golden spark rays shoot out 1 -> 2 -> 3
      Animated.sequence([
        Animated.delay(520),
        Animated.stagger(50, [
          Animated.spring(ray1, { toValue: 1, speed: 24, bounciness: 12, useNativeDriver: true }),
          Animated.spring(ray2, { toValue: 1, speed: 24, bounciness: 12, useNativeDriver: true }),
          Animated.spring(ray3, { toValue: 1, speed: 24, bounciness: 12, useNativeDriver: true }),
        ]),
      ]),

      // 6. Inner "Quizzz" wordmark + yellow i-dot + golden underline swoosh
      Animated.sequence([
        Animated.delay(580),
        Animated.parallel([
          Animated.spring(wordmarkAnim, {
            toValue: 1,
            speed: 22,
            bounciness: 9,
            useNativeDriver: true,
          }),
          Animated.sequence([
            Animated.delay(85),
            Animated.spring(iDotAnim, {
              toValue: 1,
              speed: 24,
              bounciness: 14,
              useNativeDriver: true,
            }),
          ]),
          Animated.sequence([
            Animated.delay(130),
            Animated.timing(swooshAnim, {
              toValue: 1,
              duration: 240,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
          ]),
        ]),
      ]),

      // 7. Glossy diagonal light sheen sweep across icon
      Animated.sequence([
        Animated.delay(840),
        Animated.timing(sheenAnim, {
          toValue: 1,
          duration: 380,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]);

    timers.push(
      setTimeout(() => {
        haptics.playCorrect();
      }, 520)
    );
    timers.push(
      setTimeout(() => {
        onAssemblyComplete?.();
      }, 960)
    );

    masterAnim.start();

    return () => {
      timers.forEach(clearTimeout);
      masterAnim.stop();
    };
  }, []);

  const makeRayStyle = (anim: Animated.Value, dx: number, dy: number) => ({
    opacity: anim.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 1] }),
    transform: [
      { translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [-dx, 0] }) },
      { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-dy, 0] }) },
      { scale: anim.interpolate({ inputRange: [0, 0.65, 1], outputRange: [0.25, 1.1, 1] }) },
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
          backgroundColor: '#5420EB',
        }}
      >
        {/* Layer 1: Unified Purple Gradient Squircle Base + Soft Organic Corner Blobs */}
        <Svg width={size} height={size} viewBox="0 0 200 200" style={styles.layer}>
          <Defs>
            <LinearGradient id="bgGrad" x1="85%" y1="0%" x2="15%" y2="100%">
              <Stop offset="0%" stopColor="#8035FF" />
              <Stop offset="55%" stopColor="#5C1EEB" />
              <Stop offset="100%" stopColor="#4310CC" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="200" height="200" fill="url(#bgGrad)" />
          <Path d="M 0 0 L 76 0 C 70 46, 26 42, 0 88 Z" fill="#A563FF" opacity="0.46" />
          <Path d="M 200 96 C 166 108, 152 146, 160 200 L 200 200 Z" fill="#8B48FF" opacity="0.42" />
          <Path d="M 106 200 C 128 176, 168 172, 192 200 Z" fill="#7A38FF" opacity="0.52" />
        </Svg>

        {/* Layer 2: White Q Ring (GPU clockwise snap-in) */}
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
                    outputRange: [0.52, 1.04, 1],
                  }),
                },
                {
                  rotate: qRingAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['-55deg', '0deg'],
                  }),
                },
              ],
            },
          ]}
        >
          <Svg width={size} height={size} viewBox="0 0 200 200">
            <Circle
              cx="96"
              cy="83"
              r={Q_RADIUS}
              stroke="rgba(35, 8, 118, 0.22)"
              strokeWidth="21"
              fill="none"
            />
            <Circle
              cx="96"
              cy="80"
              r={Q_RADIUS}
              stroke="#FFFFFF"
              strokeWidth="21"
              fill="none"
            />
          </Svg>
        </Animated.View>

        {/* Layer 3: White Rounded Q Tail (Pops out diagonally) */}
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
                    outputRange: [0.42, 1.06, 1],
                  }),
                },
              ],
            },
          ]}
        >
          <Svg width={size} height={size} viewBox="0 0 200 200">
            <Path
              d="M 114 103 L 136 121"
              stroke="#4814D3"
              strokeWidth="27"
              strokeLinecap="round"
              opacity="0.55"
            />
            <Path
              d="M 114 103 L 136 121"
              stroke="#FFFFFF"
              strokeWidth="20"
              strokeLinecap="round"
            />
          </Svg>
        </Animated.View>

        {/* Layer 4: Golden Checkmark (GPU pop & slide inside Q) */}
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
                    outputRange: [-size * 0.06, 0],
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
                    outputRange: [0.42, 1.12, 1],
                  }),
                },
              ],
            },
          ]}
        >
          <Svg width={size} height={size} viewBox="0 0 200 200">
            <Defs>
              <LinearGradient id="checkGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor="#FFE94E" />
                <Stop offset="55%" stopColor="#FFC71C" />
                <Stop offset="100%" stopColor="#FF9500" />
              </LinearGradient>
            </Defs>
            <Path
              d="M 81 83 L 94 96 L 116 73"
              stroke="rgba(35, 8, 118, 0.22)"
              strokeWidth="14"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
            <Path
              d="M 81 80 L 94 93 L 116 70"
              stroke="url(#checkGrad)"
              strokeWidth="13.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </Svg>
        </Animated.View>

        {/* Layer 5: 3 Golden Spark Rays shooting out sequentially (1 -> 2 -> 3) */}
        <Animated.View
          pointerEvents="none"
          style={[styles.layer, makeRayStyle(ray1, size * 0.04, -size * 0.08)]}
        >
          <Svg width={size} height={size} viewBox="0 0 200 200">
            <Path
              d="M 141 44 L 146 27 C 148 22, 157 24, 155 30 L 147 46 C 145 49, 140 47, 141 44 Z"
              fill="#FFD538"
            />
          </Svg>
        </Animated.View>

        <Animated.View
          pointerEvents="none"
          style={[styles.layer, makeRayStyle(ray2, size * 0.08, -size * 0.05)]}
        >
          <Svg width={size} height={size} viewBox="0 0 200 200">
            <Path
              d="M 152 54 L 167 40 C 171 36, 178 43, 173 48 L 157 59 C 153 61, 149 57, 152 54 Z"
              fill="#FFC722"
            />
          </Svg>
        </Animated.View>

        <Animated.View
          pointerEvents="none"
          style={[styles.layer, makeRayStyle(ray3, size * 0.08, 0)]}
        >
          <Svg width={size} height={size} viewBox="0 0 200 200">
            <Path
              d="M 156 66 L 171 63 C 176 63, 176 72, 171 72 L 156 70 C 153 70, 153 66, 156 66 Z"
              fill="#FFB314"
            />
          </Svg>
        </Animated.View>

        {/* Layer 6: Inner "Quizzz" Wordmark + Pixel-Aligned Popping Golden i-Dot */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.wordmarkWrap,
            {
              bottom: size * 0.145,
              opacity: wordmarkAnim.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }),
              transform: [
                {
                  translateY: wordmarkAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [size * 0.08, 0],
                  }),
                },
                {
                  scale: wordmarkAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.88, 1],
                  }),
                },
              ],
            },
          ]}
        >
          <View style={styles.wordmarkRow}>
            <Text
              style={[
                styles.wordmarkText,
                { fontSize: size * 0.215, lineHeight: size * 0.24 },
              ]}
            >
              Qu
            </Text>
            <View style={{ alignItems: 'center' }}>
              <Animated.View
                style={{
                  width: size * 0.052,
                  height: size * 0.052,
                  borderRadius: size * 0.026,
                  backgroundColor: '#FFD426',
                  marginBottom: -size * 0.028,
                  opacity: iDotAnim.interpolate({
                    inputRange: [0, 0.25, 1],
                    outputRange: [0, 1, 1],
                  }),
                  transform: [
                    {
                      translateY: iDotAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [-size * 0.09, 0],
                      }),
                    },
                    {
                      scale: iDotAnim.interpolate({
                        inputRange: [0, 0.65, 1],
                        outputRange: [0.3, 1.22, 1],
                      }),
                    },
                  ],
                }}
              />
              <Text
                style={[
                  styles.wordmarkText,
                  { fontSize: size * 0.215, lineHeight: size * 0.24 },
                ]}
              >
                ı
              </Text>
            </View>
            <Text
              style={[
                styles.wordmarkText,
                { fontSize: size * 0.215, lineHeight: size * 0.24 },
              ]}
            >
              zzz
            </Text>
          </View>
        </Animated.View>

        {/* Golden Sweeping Underline Swoosh (GPU horizontal sweep) */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.layer,
            {
              opacity: swooshAnim.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 1] }),
              transform: [
                {
                  translateX: swooshAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [-size * 0.14, 0],
                  }),
                },
                {
                  scaleX: swooshAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.12, 1],
                  }),
                },
              ],
            },
          ]}
        >
          <Svg width={size} height={size} viewBox="0 0 200 200">
            <Defs>
              <LinearGradient id="swooshGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <Stop offset="0%" stopColor="#FFDC3A" />
                <Stop offset="100%" stopColor="#FF9E0B" />
              </LinearGradient>
            </Defs>
            <Path
              d="M 62 175 Q 108 164, 147 170"
              stroke="url(#swooshGrad)"
              strokeWidth="5.2"
              strokeLinecap="round"
              fill="none"
            />
          </Svg>
        </Animated.View>

        {/* Layer 7: Glossy Diagonal Light Sweep */}
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: -size * 0.25,
            bottom: -size * 0.25,
            width: size * 0.34,
            backgroundColor: 'rgba(255, 255, 255, 0.24)',
            opacity: sheenAnim.interpolate({
              inputRange: [0, 0.2, 0.8, 1],
              outputRange: [0, 1, 0.85, 0],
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
    shadowColor: '#5420EB',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 18,
    elevation: 8,
  },
  layer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  wordmarkWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  wordmarkRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  wordmarkText: {
    color: '#FFFFFF',
    fontWeight: '800',
    letterSpacing: -0.6,
  },
});
