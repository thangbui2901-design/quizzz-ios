import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, Easing, StyleSheet } from 'react-native';
import Svg, {
  Defs,
  LinearGradient,
  Stop,
  Rect,
  Circle,
  Path,
  G,
} from 'react-native-svg';
import { haptics } from '../utils/haptics';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);

interface AnimatedQuizzzLogoProps {
  size?: number;
  onAssemblyComplete?: () => void;
}

const Q_RADIUS = 38;
const Q_CIRCUMFERENCE = 2 * Math.PI * Q_RADIUS; // ~238.76
const CHECK_LENGTH = 56;
const SWOOSH_LENGTH = 94;

/**
 * Part-by-part animated SVG reconstruction of the Quizzz icon:
 * 1. Squircle gradient tile pops in cleanly (zero squash/stretch distortion)
 * 2. White Q ring draws itself 360° clockwise
 * 3. Rounded Q tail slides/pops out diagonally
 * 4. Golden checkmark strokes inside the Q with a crisp pop
 * 5. 3 golden spark rays shoot out one by one at top-right
 * 6. Inner "Quizzz" wordmark + golden i-dot pop in, then golden swoosh draws underneath
 * 7. Subtle glossy sheen glides across the assembled icon
 */
export function AnimatedQuizzzLogo({
  size = 136,
  onAssemblyComplete,
}: AnimatedQuizzzLogoProps) {
  const radius = Math.round(size * 0.25);

  // Part 1: Squircle base & organic blobs
  const baseScale = useRef(new Animated.Value(0.62)).current;
  const baseOpacity = useRef(new Animated.Value(0)).current;
  const blobsOpacity = useRef(new Animated.Value(0)).current;

  // Part 2: White Q Ring 360° draw (JS-driven for SVG strokeDashoffset)
  const qRingDash = useRef(new Animated.Value(Q_CIRCUMFERENCE)).current;
  const qRingOpacity = useRef(new Animated.Value(0)).current;

  // Part 3: White Q Tail pop-out
  const qTailAnim = useRef(new Animated.Value(0)).current;

  // Part 4: Golden Checkmark stroke draw + scale pop
  const checkDash = useRef(new Animated.Value(CHECK_LENGTH)).current;
  const checkPop = useRef(new Animated.Value(0.84)).current;
  const checkOpacity = useRef(new Animated.Value(0)).current;

  // Part 5: 3 Golden Spark Rays shooting out sequentially
  const ray1 = useRef(new Animated.Value(0)).current;
  const ray2 = useRef(new Animated.Value(0)).current;
  const ray3 = useRef(new Animated.Value(0)).current;

  // Part 6: Inner wordmark, golden i-dot & sweeping underline swoosh
  const wordmarkAnim = useRef(new Animated.Value(0)).current;
  const iDotAnim = useRef(new Animated.Value(0)).current;
  const swooshDash = useRef(new Animated.Value(SWOOSH_LENGTH)).current;
  const swooshOpacity = useRef(new Animated.Value(0)).current;

  // Part 7: Diagonal glossy sheen sweep
  const sheenAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];

    // 1. Squircle tile clean pop-in
    const step1 = Animated.parallel([
      Animated.timing(baseOpacity, {
        toValue: 1,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(baseScale, {
        toValue: 1,
        speed: 18,
        bounciness: 9,
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(90),
        Animated.timing(blobsOpacity, {
          toValue: 1,
          duration: 240,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),
    ]);

    // 2. White Q ring draws 360° around
    const step2 = Animated.sequence([
      Animated.delay(140),
      Animated.parallel([
        Animated.timing(qRingOpacity, {
          toValue: 1,
          duration: 60,
          useNativeDriver: false,
        }),
        Animated.timing(qRingDash, {
          toValue: 0,
          duration: 360,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }),
      ]),
    ]);

    // 3. Q tail pops out diagonally right as ring completes
    const step3 = Animated.sequence([
      Animated.delay(410),
      Animated.spring(qTailAnim, {
        toValue: 1,
        speed: 22,
        bounciness: 11,
        useNativeDriver: true,
      }),
    ]);

    // 4. Golden checkmark draws in crisply inside Q
    const step4Draw = Animated.sequence([
      Animated.delay(500),
      Animated.parallel([
        Animated.timing(checkOpacity, {
          toValue: 1,
          duration: 60,
          useNativeDriver: false,
        }),
        Animated.timing(checkDash, {
          toValue: 0,
          duration: 270,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }),
      ]),
    ]);
    const step4Pop = Animated.sequence([
      Animated.delay(520),
      Animated.spring(checkPop, {
        toValue: 1,
        speed: 20,
        bounciness: 14,
        useNativeDriver: true,
      }),
    ]);

    // 5. Three golden spark rays shoot out 1 -> 2 -> 3
    const step5Rays = Animated.sequence([
      Animated.delay(680),
      Animated.stagger(60, [
        Animated.spring(ray1, { toValue: 1, speed: 24, bounciness: 14, useNativeDriver: true }),
        Animated.spring(ray2, { toValue: 1, speed: 24, bounciness: 14, useNativeDriver: true }),
        Animated.spring(ray3, { toValue: 1, speed: 24, bounciness: 14, useNativeDriver: true }),
      ]),
    ]);

    // 6. Inner "Quizzz" wordmark + yellow i-dot + golden underline swoosh
    const step6Text = Animated.sequence([
      Animated.delay(740),
      Animated.parallel([
        Animated.spring(wordmarkAnim, {
          toValue: 1,
          speed: 20,
          bounciness: 10,
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.delay(100),
          Animated.spring(iDotAnim, {
            toValue: 1,
            speed: 22,
            bounciness: 16,
            useNativeDriver: true,
          }),
        ]),
      ]),
    ]);

    const step6Swoosh = Animated.sequence([
      Animated.delay(860),
      Animated.parallel([
        Animated.timing(swooshOpacity, {
          toValue: 1,
          duration: 50,
          useNativeDriver: false,
        }),
        Animated.timing(swooshDash, {
          toValue: 0,
          duration: 260,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }),
      ]),
    ]);

    // 7. Glossy diagonal light sheen sweep across icon
    const step7Sheen = Animated.sequence([
      Animated.delay(1020),
      Animated.timing(sheenAnim, {
        toValue: 1,
        duration: 420,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);

    timers.push(
      setTimeout(() => {
        haptics.playCorrect();
      }, 680)
    );
    timers.push(
      setTimeout(() => {
        onAssemblyComplete?.();
      }, 1160)
    );

    step1.start();
    step2.start();
    step3.start();
    step4Draw.start();
    step4Pop.start();
    step5Rays.start();
    step6Text.start();
    step6Swoosh.start();
    step7Sheen.start();

    return () => {
      timers.forEach(clearTimeout);
      step1.stop();
      step2.stop();
      step3.stop();
      step4Draw.stop();
      step4Pop.stop();
      step5Rays.stop();
      step6Text.stop();
      step6Swoosh.stop();
      step7Sheen.stop();
    };
  }, []);

  const makeRayTransform = (anim: Animated.Value, dx: number, dy: number) => ({
    opacity: anim.interpolate({ inputRange: [0, 0.25, 1], outputRange: [0, 1, 1] }),
    transform: [
      {
        translateX: anim.interpolate({ inputRange: [0, 1], outputRange: [-dx, 0] }),
      },
      {
        translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-dy, 0] }),
      },
      {
        scale: anim.interpolate({ inputRange: [0, 0.65, 1], outputRange: [0.2, 1.12, 1] }),
      },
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
        {/* Layer 1: Purple Gradient Squircle Base */}
        <Svg width={size} height={size} viewBox="0 0 200 200" style={styles.layer}>
          <Defs>
            <LinearGradient id="bgGrad" x1="85%" y1="0%" x2="15%" y2="100%">
              <Stop offset="0%" stopColor="#8035FF" />
              <Stop offset="55%" stopColor="#5C1EEB" />
              <Stop offset="100%" stopColor="#4310CC" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="200" height="200" fill="url(#bgGrad)" />
        </Svg>

        {/* Layer 1b: Soft Organic Corner Blobs */}
        <Animated.View style={[styles.layer, { opacity: blobsOpacity }]} pointerEvents="none">
          <Svg width={size} height={size} viewBox="0 0 200 200">
            <Path
              d="M 0 0 L 76 0 C 70 46, 26 42, 0 88 Z"
              fill="#A563FF"
              opacity="0.46"
            />
            <Path
              d="M 200 96 C 166 108, 152 146, 160 200 L 200 200 Z"
              fill="#8B48FF"
              opacity="0.42"
            />
            <Path
              d="M 106 200 C 128 176, 168 172, 192 200 Z"
              fill="#7A38FF"
              opacity="0.52"
            />
          </Svg>
        </Animated.View>

        {/* Layer 2: White Q Ring (Draws 360° clockwise) */}
        <View style={styles.layer} pointerEvents="none">
          <Svg width={size} height={size} viewBox="0 0 200 200">
            <G rotation="-90" origin="96, 80">
              <AnimatedCircle
                cx="96"
                cy="80"
                r={Q_RADIUS}
                stroke="rgba(35, 8, 118, 0.22)"
                strokeWidth="21"
                fill="none"
                strokeLinecap="round"
                strokeDasharray={`${Q_CIRCUMFERENCE} ${Q_CIRCUMFERENCE}`}
                strokeDashoffset={qRingDash}
                opacity={qRingOpacity}
                transform="translate(0, 3)"
              />
              <AnimatedCircle
                cx="96"
                cy="80"
                r={Q_RADIUS}
                stroke="#FFFFFF"
                strokeWidth="21"
                fill="none"
                strokeLinecap="round"
                strokeDasharray={`${Q_CIRCUMFERENCE} ${Q_CIRCUMFERENCE}`}
                strokeDashoffset={qRingDash}
                opacity={qRingOpacity}
              />
            </G>
          </Svg>
        </View>

        {/* Layer 3: White Rounded Q Tail (Pops out diagonally with clean notch separation) */}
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
                    outputRange: [0.4, 1.06, 1],
                  }),
                },
              ],
            },
          ]}
        >
          <Svg width={size} height={size} viewBox="0 0 200 200">
            {/* Subtle dark violet groove separation under the tail */}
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

        {/* Layer 4: Golden Checkmark (Strokes smoothly inside the Q + crisp pop) */}
        <Animated.View
          pointerEvents="none"
          style={[styles.layer, { transform: [{ scale: checkPop }] }]}
        >
          <Svg width={size} height={size} viewBox="0 0 200 200">
            <Defs>
              <LinearGradient id="checkGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor="#FFE94E" />
                <Stop offset="55%" stopColor="#FFC71C" />
                <Stop offset="100%" stopColor="#FF9500" />
              </LinearGradient>
            </Defs>
            {/* Subtle shadow */}
            <AnimatedPath
              d="M 81 80 L 94 93 L 116 70"
              stroke="rgba(35, 8, 118, 0.22)"
              strokeWidth="14"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              strokeDasharray={`${CHECK_LENGTH} ${CHECK_LENGTH}`}
              strokeDashoffset={checkDash}
              opacity={checkOpacity}
              transform="translate(0, 3)"
            />
            <AnimatedPath
              d="M 81 80 L 94 93 L 116 70"
              stroke="url(#checkGrad)"
              strokeWidth="13.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
              strokeDasharray={`${CHECK_LENGTH} ${CHECK_LENGTH}`}
              strokeDashoffset={checkDash}
              opacity={checkOpacity}
            />
          </Svg>
        </Animated.View>

        {/* Layer 5: 3 Golden Spark Rays shooting out sequentially (1 -> 2 -> 3) */}
        <Animated.View
          pointerEvents="none"
          style={[styles.layer, makeRayTransform(ray1, size * 0.04, -size * 0.08)]}
        >
          <Svg width={size} height={size} viewBox="0 0 200 200">
            <Defs>
              <LinearGradient id="rayGrad1" x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor="#FFF05A" />
                <Stop offset="100%" stopColor="#FFB012" />
              </LinearGradient>
            </Defs>
            <Path
              d="M 141 44 L 146 27 C 148 22, 157 24, 155 30 L 147 46 C 145 49, 140 47, 141 44 Z"
              fill="url(#rayGrad1)"
            />
          </Svg>
        </Animated.View>

        <Animated.View
          pointerEvents="none"
          style={[styles.layer, makeRayTransform(ray2, size * 0.08, -size * 0.05)]}
        >
          <Svg width={size} height={size} viewBox="0 0 200 200">
            <Defs>
              <LinearGradient id="rayGrad2" x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor="#FFE84D" />
                <Stop offset="100%" stopColor="#FFA20C" />
              </LinearGradient>
            </Defs>
            <Path
              d="M 152 54 L 167 40 C 171 36, 178 43, 173 48 L 157 59 C 153 61, 149 57, 152 54 Z"
              fill="url(#rayGrad2)"
            />
          </Svg>
        </Animated.View>

        <Animated.View
          pointerEvents="none"
          style={[styles.layer, makeRayTransform(ray3, size * 0.08, 0)]}
        >
          <Svg width={size} height={size} viewBox="0 0 200 200">
            <Defs>
              <LinearGradient id="rayGrad3" x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0%" stopColor="#FFE447" />
                <Stop offset="100%" stopColor="#FF9F0A" />
              </LinearGradient>
            </Defs>
            <Path
              d="M 156 66 L 171 63 C 176 63, 176 72, 171 72 L 156 70 C 153 70, 153 66, 156 66 Z"
              fill="url(#rayGrad3)"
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
                        outputRange: [0.3, 1.24, 1],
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

        {/* Golden Sweeping Underline Swoosh */}
        <View style={styles.layer} pointerEvents="none">
          <Svg width={size} height={size} viewBox="0 0 200 200">
            <Defs>
              <LinearGradient id="swooshGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <Stop offset="0%" stopColor="#FFDC3A" />
                <Stop offset="100%" stopColor="#FF9E0B" />
              </LinearGradient>
            </Defs>
            <AnimatedPath
              d="M 62 175 Q 108 164, 147 170"
              stroke="url(#swooshGrad)"
              strokeWidth="5.2"
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${SWOOSH_LENGTH} ${SWOOSH_LENGTH}`}
              strokeDashoffset={swooshDash}
              opacity={swooshOpacity}
            />
          </Svg>
        </View>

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
}

const styles = StyleSheet.create({
  outerShadow: {
    shadowColor: '#5420EB',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.32,
    shadowRadius: 22,
    elevation: 10,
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
