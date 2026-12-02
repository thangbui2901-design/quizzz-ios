import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { AppColors, hexToRgba, useResponsive } from '../theme/theme';
import { AnimatedQuizzzLogo } from '../components/AnimatedQuizzzLogo';
import { haptics } from '../utils/haptics';

interface WelcomeSplashScreenProps {
  colors: AppColors;
  onWarpStart?: () => void;
  onFinish: () => void;
}

const BRAND_LETTERS = [
  { ch: 'Q', accent: false },
  { ch: 'u', accent: false },
  { ch: 'i', accent: false },
  { ch: 'z', accent: false },
  { ch: 'z', accent: true },
  { ch: 'z', accent: true },
] as const;

/**
 * Editorial Minimalist Welcome Splash (Apple / Arc / Craft-grade launch):
 * - Theme-harmonious calm backdrop with subtle sunlit peach/lilac (or royal violet/amber) halos
 * - Choreographed 3-beat entrance: AnimatedQuizzzLogo -> Dual-tone "Quizzz" wordmark + golden brush arc -> Subtitle
 * - Silky, zero-stutter lift & dissolve straight into HomeScreen's staggered card pop-up reveal
 */
export function WelcomeSplashScreen({
  colors,
  onWarpStart,
  onFinish,
}: WelcomeSplashScreenProps) {
  const { isTablet } = useResponsive();
  const { width, height } = useWindowDimensions();
  const logoSize = isTablet ? 148 : 124;

  const haloScale = useRef(new Animated.Value(0.82)).current;
  const haloOpacity = useRef(new Animated.Value(0)).current;
  const letterAnims = useRef(BRAND_LETTERS.map(() => new Animated.Value(0))).current;
  const swooshAnim = useRef(new Animated.Value(0)).current;
  const taglineAnim = useRef(new Animated.Value(0)).current;
  const floatAnim = useRef(new Animated.Value(0)).current;

  const exitProgress = useRef(new Animated.Value(0)).current;
  const backdropOpacity = useRef(new Animated.Value(1)).current;
  const exitingRef = useRef(false);
  const autoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const floatLoopRef = useRef<Animated.CompositeAnimation | null>(null);

  const runEnterHome = () => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    if (autoTimerRef.current) clearTimeout(autoTimerRef.current);
    floatLoopRef.current?.stop();

    haptics.playSlide();
    onWarpStart?.();

    Animated.parallel([
      Animated.timing(exitProgress, {
        toValue: 1,
        duration: 360,
        easing: Easing.bezier(0.22, 1, 0.36, 1),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(70),
        Animated.timing(backdropOpacity, {
          toValue: 0,
          duration: 300,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]).start(() => {
      onFinish();
    });
  };

  useEffect(() => {
    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: 1,
          duration: 1200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 1200,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    floatLoopRef.current = floatLoop;

    const entrance = Animated.parallel([
      Animated.parallel([
        Animated.timing(haloOpacity, {
          toValue: 1,
          duration: 500,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(haloScale, {
          toValue: 1,
          duration: 720,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),

      // Crisp dual-tone wordmark stagger
      Animated.sequence([
        Animated.delay(460),
        Animated.stagger(
          34,
          letterAnims.map(anim =>
            Animated.spring(anim, {
              toValue: 1,
              speed: 20,
              bounciness: 9,
              useNativeDriver: true,
            })
          )
        ),
      ]),

      // Golden brush underline arc sweep
      Animated.sequence([
        Animated.delay(650),
        Animated.timing(swooshAnim, {
          toValue: 1,
          duration: 320,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),

      // Quiet editorial tagline fade-up
      Animated.sequence([
        Animated.delay(760),
        Animated.timing(taglineAnim, {
          toValue: 1,
          duration: 340,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]);

    entrance.start();
    floatLoop.start();

    autoTimerRef.current = setTimeout(() => {
      runEnterHome();
    }, 1580);

    return () => {
      if (autoTimerRef.current) clearTimeout(autoTimerRef.current);
      entrance.stop();
      floatLoop.stop();
    };
  }, []);

  const stageScale = exitProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.07],
  });
  const stageY = exitProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -24],
  });
  const stageOpacity = exitProgress.interpolate({
    inputRange: [0, 0.65, 1],
    outputRange: [1, 0.25, 0],
  });
  const logoFloatY = floatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -5],
  });

  const primaryWordColor = colors.isDark ? '#F5F5F7' : '#481B8C';
  const amberAccent = '#FFAE24';
  const orbSize = Math.min(Math.max(width, height) * 0.62, 520);

  return (
    <View style={styles.overlay} pointerEvents="box-none">
      {/* Seamless Theme-Matched Backdrop */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.absFill,
          {
            backgroundColor: colors.bg,
            opacity: backdropOpacity,
          },
        ]}
      >
        {/* Top-left warm peach/violet atmospheric glow */}
        <Animated.View
          style={{
            position: 'absolute',
            top: -orbSize * 0.34,
            left: -orbSize * 0.28,
            width: orbSize,
            height: orbSize,
            borderRadius: orbSize / 2,
            backgroundColor: colors.isDark
              ? hexToRgba('#7732C6', 0.16)
              : hexToRgba('#FDE2BE', colors.isWarm ? 0.55 : 0.45),
            opacity: haloOpacity,
            transform: [{ scale: haloScale }],
          }}
        />
        {/* Bottom-right pastel lilac/amber atmospheric glow */}
        <Animated.View
          style={{
            position: 'absolute',
            bottom: -orbSize * 0.36,
            right: -orbSize * 0.26,
            width: orbSize,
            height: orbSize,
            borderRadius: orbSize / 2,
            backgroundColor: colors.isDark
              ? hexToRgba('#FFAE24', 0.08)
              : hexToRgba('#E5D4F8', colors.isWarm ? 0.38 : 0.52),
            opacity: haloOpacity,
            transform: [{ scale: haloScale }],
          }}
        />
      </Animated.View>

      <Pressable onPress={runEnterHome} style={styles.pressStage}>
        <Animated.View
          style={[
            styles.centerColumn,
            {
              opacity: stageOpacity,
              transform: [{ translateY: stageY }, { scale: stageScale }],
            },
          ]}
        >
          {/* Hero Animated New Quizzz Logo */}
          <Animated.View style={{ transform: [{ translateY: logoFloatY }] }}>
            <AnimatedQuizzzLogo size={logoSize} />
          </Animated.View>

          {/* Dual-Tone Rounded Brand Wordmark + Sweeping Golden Brush Arc */}
          <View style={styles.wordmarkBlock}>
            <View style={styles.lettersRow}>
              {BRAND_LETTERS.map((item, idx) => {
                const anim = letterAnims[idx];
                return (
                  <Animated.Text
                    key={`${item.ch}-${idx}`}
                    style={[
                      styles.brandLetter,
                      {
                        fontSize: isTablet ? 44 : 38,
                        color: item.accent ? amberAccent : primaryWordColor,
                        opacity: anim.interpolate({
                          inputRange: [0, 0.35, 1],
                          outputRange: [0, 1, 1],
                        }),
                        transform: [
                          {
                            translateY: anim.interpolate({
                              inputRange: [0, 1],
                              outputRange: [16, 0],
                            }),
                          },
                          {
                            scale: anim.interpolate({
                              inputRange: [0, 0.7, 1],
                              outputRange: [0.85, 1.04, 1],
                            }),
                          },
                        ],
                      },
                    ]}
                  >
                    {item.ch}
                  </Animated.Text>
                );
              })}
            </View>

            {/* Golden Brush Underline Arc matching the new logo */}
            <Animated.View
              style={{
                marginTop: -4,
                opacity: swooshAnim,
                transform: [
                  {
                    translateX: swooshAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-18, 0],
                    }),
                  },
                  {
                    scaleX: swooshAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.2, 1],
                    }),
                  },
                ],
              }}
            >
              <Svg width={isTablet ? 124 : 108} height={14} viewBox="0 0 124 14">
                <Path
                  d="M 6 10 Q 58 2, 118 7"
                  stroke={amberAccent}
                  strokeWidth="5"
                  strokeLinecap="round"
                  fill="none"
                />
              </Svg>
            </Animated.View>
          </View>

          {/* Quiet Editorial Tagline */}
          <Animated.Text
            style={[
              styles.tagline,
              {
                color: colors.textMuted,
                opacity: taglineAnim,
                transform: [
                  {
                    translateY: taglineAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [10, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            Ôn thi thông minh · Làm chủ mọi đề
          </Animated.Text>
        </Animated.View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9990,
  },
  absFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  pressStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerColumn: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
  },
  wordmarkBlock: {
    alignItems: 'center',
    gap: 2,
  },
  lettersRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  brandLetter: {
    fontWeight: '800',
    letterSpacing: -1.1,
  },
  tagline: {
    fontSize: 13.5,
    fontWeight: '500',
    letterSpacing: 0.1,
    marginTop: -4,
  },
});
