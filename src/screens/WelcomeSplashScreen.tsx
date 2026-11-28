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
import Ionicons from '@expo/vector-icons/Ionicons';
import { AppColors, hexToRgba, useResponsive } from '../theme/theme';
import { AnimatedQuizzzLogo } from '../components/AnimatedQuizzzLogo';
import { haptics } from '../utils/haptics';

interface WelcomeSplashScreenProps {
  colors: AppColors;
  onWarpStart?: () => void;
  onFinish: () => void;
}

const BRAND_LETTERS = ['Q', 'u', 'i', 'z', 'z', 'z'];

// Lean orbiting sparks (6 shapes) for crisp parallax without GPU overdraw on iPhone/iPad
const CARTOON_SPARKS = [
  { angle: -148, dist: 118, size: 17, kind: 'star', color: '#FACC15', depth: 1.5 },
  { angle: -42, dist: 124, size: 18, kind: 'star', color: '#FDE047', depth: 1.7 },
  { angle: -6, dist: 114, size: 12, kind: 'ring', color: '#A855F7', depth: 1.4 },
  { angle: 30, dist: 120, size: 15, kind: 'star', color: '#F472B6', depth: 1.6 },
  { angle: 150, dist: 112, size: 13, kind: 'ring', color: '#34D399', depth: 1.4 },
  { angle: -98, dist: 118, size: 11, kind: 'dot', color: '#38BDF8', depth: 1.5 },
] as const;

// 8 clean radial hyperspace speed lines (lightweight on iOS CoreAnimation)
const WARP_STREAKS = Array.from({ length: 8 }, (_, i) => ({
  angle: i * 45 + (i % 2 === 0 ? 8 : -8),
  length: i % 2 === 0 ? 88 : 64,
  thickness: i % 2 === 0 ? 3 : 2.2,
  offset: i % 2 === 0 ? 54 : 74,
}));

/**
 * High-FPS Welcome Splash Screen (60/120fps locked on iPhone & iPad):
 * - 100% GPU native-driver part-by-part animated Quizzz logo assembly
 * - Lean orbiting sparkles + staggered pop-up letters & badge
 * - GPU-friendly Warp Zoom (capped scale + smooth fade) straight into HomeScreen
 */
export function WelcomeSplashScreen({
  colors,
  onWarpStart,
  onFinish,
}: WelcomeSplashScreenProps) {
  const { isTablet } = useResponsive();
  const { width, height } = useWindowDimensions();
  const logoSize = isTablet ? 142 : 120;
  const maxDim = Math.min(Math.max(width, height, 720), 1100);

  const logoChargeScale = useRef(new Animated.Value(1)).current;
  const shadowOpacity = useRef(new Animated.Value(0)).current;
  const burstProgress = useRef(new Animated.Value(0)).current;
  const bobAnim = useRef(new Animated.Value(0)).current;
  const letterAnims = useRef(BRAND_LETTERS.map(() => new Animated.Value(0))).current;
  const badgeAnim = useRef(new Animated.Value(0)).current;

  const warpProgress = useRef(new Animated.Value(0)).current;
  const backdropOpacity = useRef(new Animated.Value(1)).current;
  const exitingRef = useRef(false);
  const autoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bobLoopRef = useRef<Animated.CompositeAnimation | null>(null);

  const runWarpZoomToHome = () => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    if (autoTimerRef.current) clearTimeout(autoTimerRef.current);
    bobLoopRef.current?.stop();

    haptics.playSlide();

    // Crisp anticipation dip (0.93x) -> GPU-friendly Warp Zoom into HomeScreen
    Animated.timing(logoChargeScale, {
      toValue: 0.93,
      duration: 95,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start(() => {
      onWarpStart?.();
      haptics.playFinish();

      Animated.parallel([
        Animated.timing(logoChargeScale, {
          toValue: 1,
          duration: 90,
          useNativeDriver: true,
        }),
        Animated.timing(shadowOpacity, {
          toValue: 0,
          duration: 90,
          useNativeDriver: true,
        }),
        Animated.timing(warpProgress, {
          toValue: 1,
          duration: 410,
          easing: Easing.bezier(0.32, 0.0, 0.2, 1),
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.delay(110),
          Animated.timing(backdropOpacity, {
            toValue: 0,
            duration: 280,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ]).start(() => {
        onFinish();
      });
    });
  };

  useEffect(() => {
    const bobLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(bobAnim, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(bobAnim, {
          toValue: 0,
          duration: 900,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    bobLoopRef.current = bobLoop;

    const sceneChoreography = Animated.parallel([
      Animated.timing(shadowOpacity, {
        toValue: 0.32,
        duration: 280,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(520),
        Animated.timing(burstProgress, {
          toValue: 1,
          duration: 460,
          easing: Easing.out(Easing.back(1.5)),
          useNativeDriver: true,
        }),
      ]),
      Animated.sequence([
        Animated.delay(610),
        Animated.stagger(38, [
          ...letterAnims.map(anim =>
            Animated.spring(anim, {
              toValue: 1,
              speed: 20,
              bounciness: 12,
              useNativeDriver: true,
            })
          ),
        ]),
      ]),
      Animated.sequence([
        Animated.delay(820),
        Animated.spring(badgeAnim, {
          toValue: 1,
          speed: 18,
          bounciness: 10,
          useNativeDriver: true,
        }),
      ]),
    ]);

    sceneChoreography.start();
    bobLoop.start();

    autoTimerRef.current = setTimeout(() => {
      runWarpZoomToHome();
    }, 1680);

    return () => {
      if (autoTimerRef.current) clearTimeout(autoTimerRef.current);
      sceneChoreography.stop();
      bobLoop.stop();
    };
  }, []);

  // Capped GPU-safe Warp Zoom scales (no giant 6000px texture spike on Retina iPhone/iPad!)
  const warpLogoScale = warpProgress.interpolate({
    inputRange: [0, 0.45, 1],
    outputRange: [1, 1.65, 2.85],
  });
  const warpLogoOpacity = warpProgress.interpolate({
    inputRange: [0, 0.35, 0.78, 1],
    outputRange: [1, 0.9, 0.14, 0],
  });
  const warpTextScale = warpProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.75],
  });
  const warpTextY = warpProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 86],
  });
  const warpTextOpacity = warpProgress.interpolate({
    inputRange: [0, 0.3, 0.62],
    outputRange: [1, 0.45, 0],
    extrapolate: 'clamp',
  });

  // 2 Crisp Warp Tunnel Rings (capped at 3.8x for zero VRAM churn)
  const ring1Scale = warpProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.4, 3.8],
  });
  const ring1Opacity = warpProgress.interpolate({
    inputRange: [0, 0.15, 0.72, 1],
    outputRange: [0, 0.68, 0.2, 0],
  });
  const ring2Scale = warpProgress.interpolate({
    inputRange: [0, 0.14, 1],
    outputRange: [0.25, 0.4, 3.1],
  });
  const ring2Opacity = warpProgress.interpolate({
    inputRange: [0, 0.18, 0.36, 0.85, 1],
    outputRange: [0, 0, 0.55, 0.14, 0],
  });

  const portalGlowScale = warpProgress.interpolate({
    inputRange: [0, 0.55, 1],
    outputRange: [0.92, 1.75, 2.4],
  });
  const portalGlowOpacity = warpProgress.interpolate({
    inputRange: [0, 0.28, 0.76, 1],
    outputRange: [0.22, 0.45, 0.12, 0],
  });

  return (
    <View style={styles.overlay} pointerEvents="box-none">
      <Animated.View
        pointerEvents="none"
        style={[
          styles.absFill,
          {
            backgroundColor: colors.bg,
            opacity: backdropOpacity,
          },
        ]}
      />

      <Pressable onPress={runWarpZoomToHome} style={styles.pressStage}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.portalGlow,
            {
              width: logoSize * 2.2,
              height: logoSize * 2.2,
              borderRadius: logoSize * 1.1,
              backgroundColor: hexToRgba(colors.primary, colors.isDark ? 0.22 : 0.15),
              opacity: portalGlowOpacity,
              transform: [{ scale: portalGlowScale }],
            },
          ]}
        />

        {/* Hyperspace Radial Speed Lines & Tunnel Rings */}
        <View style={styles.warpCenter} pointerEvents="none">
          {WARP_STREAKS.map((st, idx) => {
            const travel = warpProgress.interpolate({
              inputRange: [0, 1],
              outputRange: [st.offset, maxDim * 0.54],
            });
            const streakScaleX = warpProgress.interpolate({
              inputRange: [0, 0.3, 0.82, 1],
              outputRange: [0.15, 1.25, 1.85, 0.5],
            });
            const streakOpacity = warpProgress.interpolate({
              inputRange: [0, 0.1, 0.5, 0.88, 1],
              outputRange: [0, 0.82, 0.72, 0.18, 0],
            });
            return (
              <Animated.View
                key={idx}
                style={{
                  position: 'absolute',
                  width: st.length,
                  height: st.thickness,
                  borderRadius: st.thickness / 2,
                  backgroundColor:
                    idx % 3 === 0 ? '#FACC15' : idx % 2 === 0 ? colors.primary : colors.info,
                  opacity: streakOpacity,
                  transform: [
                    { rotate: `${st.angle}deg` },
                    { translateX: travel },
                    { scaleX: streakScaleX },
                  ],
                }}
              />
            );
          })}

          <Animated.View
            style={[
              styles.tunnelRing,
              {
                width: logoSize * 1.15,
                height: logoSize * 1.15,
                borderRadius: logoSize * 0.6,
                borderWidth: 3,
                borderColor: colors.primary,
                opacity: ring1Opacity,
                transform: [{ scale: ring1Scale }],
              },
            ]}
          />
          <Animated.View
            style={[
              styles.tunnelRing,
              {
                width: logoSize * 1.15,
                height: logoSize * 1.15,
                borderRadius: logoSize * 0.6,
                borderWidth: 2,
                borderColor: '#38BDF8',
                opacity: ring2Opacity,
                transform: [{ scale: ring2Scale }],
              },
            ]}
          />
        </View>

        {/* Logo Stage */}
        <View style={styles.logoStage}>
          {CARTOON_SPARKS.map((sp, i) => {
            const rad = (sp.angle * Math.PI) / 180;
            const baseX = Math.cos(rad) * sp.dist;
            const baseY = Math.sin(rad) * sp.dist;

            const tx = Animated.add(
              burstProgress.interpolate({
                inputRange: [0, 1],
                outputRange: [0, baseX],
              }),
              warpProgress.interpolate({
                inputRange: [0, 1],
                outputRange: [0, baseX * sp.depth],
              })
            );
            const ty = Animated.add(
              Animated.add(
                burstProgress.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, baseY],
                }),
                bobAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [i % 2 === 0 ? -4 : 4, i % 2 === 0 ? 4 : -4],
                })
              ),
              warpProgress.interpolate({
                inputRange: [0, 1],
                outputRange: [0, baseY * sp.depth],
              })
            );
            const spScale = Animated.multiply(
              burstProgress.interpolate({
                inputRange: [0, 0.55, 1],
                outputRange: [0.05, 1.18, 1],
              }),
              warpProgress.interpolate({
                inputRange: [0, 1],
                outputRange: [1, 1.9],
              })
            );
            const spOpacity = Animated.multiply(
              burstProgress.interpolate({
                inputRange: [0, 0.25, 1],
                outputRange: [0, 1, 0.92],
              }),
              warpProgress.interpolate({
                inputRange: [0, 0.4, 0.8],
                outputRange: [1, 0.7, 0],
                extrapolate: 'clamp',
              })
            );
            const spRotate = bobAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [i % 2 === 0 ? '-12deg' : '12deg', i % 2 === 0 ? '12deg' : '-12deg'],
            });

            return (
              <Animated.View
                key={i}
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  opacity: spOpacity,
                  transform: [
                    { translateX: tx },
                    { translateY: ty },
                    { rotate: spRotate },
                    { scale: spScale },
                  ],
                }}
              >
                {sp.kind === 'star' ? (
                  <Ionicons name="sparkles" size={sp.size} color={sp.color} />
                ) : sp.kind === 'ring' ? (
                  <View
                    style={{
                      width: sp.size,
                      height: sp.size,
                      borderRadius: sp.size / 2,
                      borderWidth: 2.5,
                      borderColor: sp.color,
                    }}
                  />
                ) : (
                  <View
                    style={{
                      width: sp.size,
                      height: sp.size,
                      borderRadius: sp.size / 2,
                      backgroundColor: sp.color,
                    }}
                  />
                )}
              </Animated.View>
            );
          })}

          <Animated.View
            pointerEvents="none"
            style={[
              styles.groundShadow,
              {
                width: logoSize * 0.72,
                top: logoSize + 44,
                backgroundColor: colors.isDark
                  ? 'rgba(99, 102, 241, 0.24)'
                  : 'rgba(91, 61, 180, 0.14)',
                opacity: shadowOpacity,
              },
            ]}
          />

          <Animated.View
            style={{
              opacity: warpLogoOpacity,
              transform: [{ scale: Animated.multiply(logoChargeScale, warpLogoScale) }],
            }}
          >
            <AnimatedQuizzzLogo size={logoSize} />
          </Animated.View>
        </View>

        {/* Staggered Pop-Up Brand Letters + Tagline Pill */}
        <Animated.View
          style={{
            alignItems: 'center',
            gap: 10,
            marginTop: 18,
            opacity: warpTextOpacity,
            transform: [{ translateY: warpTextY }, { scale: warpTextScale }],
          }}
        >
          <View style={styles.letterRow}>
            {BRAND_LETTERS.map((ch, idx) => {
              const anim = letterAnims[idx];
              const letterY = anim.interpolate({
                inputRange: [0, 1],
                outputRange: [24, 0],
              });
              const letterScale = anim.interpolate({
                inputRange: [0, 0.7, 1],
                outputRange: [0.45, 1.14, 1],
              });
              const letterTilt = anim.interpolate({
                inputRange: [0, 1],
                outputRange: [idx % 2 === 0 ? '-10deg' : '10deg', '0deg'],
              });
              return (
                <Animated.Text
                  key={idx}
                  style={[
                    styles.brandLetter,
                    {
                      color: idx === 0 ? colors.primary : colors.text,
                      opacity: anim,
                      transform: [
                        { translateY: letterY },
                        { scale: letterScale },
                        { rotate: letterTilt },
                      ],
                    },
                  ]}
                >
                  {ch}
                </Animated.Text>
              );
            })}
          </View>

          <Animated.View
            style={[
              styles.cartoonBadge,
              {
                backgroundColor: colors.primarySoft,
                opacity: badgeAnim,
                transform: [
                  {
                    scale: badgeAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.8, 1],
                    }),
                  },
                  {
                    translateY: badgeAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [10, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <Ionicons name="flash" size={13} color={colors.primary} />
            <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.primary }}>
              Ôn thi trắc nghiệm thông minh
            </Text>
          </Animated.View>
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
    zIndex: 999,
    overflow: 'hidden',
  },
  absFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  pressStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  portalGlow: {
    position: 'absolute',
  },
  warpCenter: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tunnelRing: {
    position: 'absolute',
  },
  logoStage: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 240,
    height: 210,
  },
  groundShadow: {
    position: 'absolute',
    height: 16,
    borderRadius: 999,
  },
  letterRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  brandLetter: {
    fontSize: 38,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  cartoonBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
});
