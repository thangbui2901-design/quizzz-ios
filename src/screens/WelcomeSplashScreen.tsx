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
import { Ionicons } from '@expo/vector-icons';
import { AppColors, hexToRgba, useResponsive } from '../theme/theme';
import { AnimatedQuizzzLogo } from '../components/AnimatedQuizzzLogo';
import { haptics } from '../utils/haptics';

interface WelcomeSplashScreenProps {
  colors: AppColors;
  onWarpStart?: () => void;
  onFinish: () => void;
}

const BRAND_LETTERS = ['Q', 'u', 'i', 'z', 'z', 'z'];

// Cartoon comic bursts & floating 3D parallax shapes
const CARTOON_SPARKS = [
  { angle: -150, dist: 122, size: 18, kind: 'star', color: '#FACC15', depth: 2.3 },
  { angle: -108, dist: 112, size: 12, kind: 'dot', color: '#38BDF8', depth: 1.8 },
  { angle: -42, dist: 128, size: 20, kind: 'star', color: '#FDE047', depth: 2.5 },
  { angle: -8, dist: 118, size: 13, kind: 'ring', color: '#A855F7', depth: 2.0 },
  { angle: 28, dist: 124, size: 16, kind: 'star', color: '#F472B6', depth: 2.2 },
  { angle: 148, dist: 116, size: 14, kind: 'ring', color: '#34D399', depth: 1.9 },
  { angle: 186, dist: 126, size: 15, kind: 'dot', color: '#818CF8', depth: 2.4 },
  { angle: -72, dist: 136, size: 11, kind: 'dot', color: '#FB923C', depth: 1.7 },
] as const;

// 16 radial hyperspace speed lines for deep Warp Zoom
const WARP_STREAKS = Array.from({ length: 16 }, (_, i) => ({
  angle: i * 22.5 + (i % 2 === 0 ? 4 : -4),
  length: i % 3 === 0 ? 110 : i % 2 === 0 ? 84 : 62,
  thickness: i % 3 === 0 ? 3.5 : 2.2,
  offset: i % 2 === 0 ? 58 : 82,
}));

/**
 * Animated Welcome Screen:
 * - Part-by-part animated Quizzz logo assembly (no squash/stretch distortion!)
 * - Orbiting cartoon sparkles + staggered pop-up letters & badge
 * - Deep 3D Hyperspace Warp Zoom straight into HomeScreen
 */
export function WelcomeSplashScreen({
  colors,
  onWarpStart,
  onFinish,
}: WelcomeSplashScreenProps) {
  const { isTablet } = useResponsive();
  const { width, height } = useWindowDimensions();
  const logoSize = isTablet ? 148 : 124;
  const maxDim = Math.max(width, height, 900);

  // Clean uniform scale pulse (never squashes or distorts the logo!)
  const logoChargeScale = useRef(new Animated.Value(1)).current;
  const shadowOpacity = useRef(new Animated.Value(0)).current;

  // Cartoon Burst & Orbit Floating Bob
  const burstProgress = useRef(new Animated.Value(0)).current;
  const bobAnim = useRef(new Animated.Value(0)).current;

  // Staggered Cartoon Letter-by-Letter Pop ("Q u i z z z")
  const letterAnims = useRef(BRAND_LETTERS.map(() => new Animated.Value(0))).current;
  const badgeAnim = useRef(new Animated.Value(0)).current;

  // Deep Hyperspace Warp Zoom
  const warpProgress = useRef(new Animated.Value(0)).current;
  const backdropOpacity = useRef(new Animated.Value(1)).current;
  const exitingRef = useRef(false);
  const autoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const runWarpZoomToHome = () => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    if (autoTimerRef.current) clearTimeout(autoTimerRef.current);

    haptics.playSlide();

    // Clean uniform anticipation charge (0.91x, zero distortion!) -> Deep Hyperspace Warp Zoom!
    Animated.timing(logoChargeScale, {
      toValue: 0.91,
      duration: 120,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start(() => {
      // Trigger HomeScreen depth rush right as Warp Zoom launches!
      onWarpStart?.();
      haptics.playFinish();

      Animated.parallel([
        Animated.timing(logoChargeScale, {
          toValue: 1,
          duration: 110,
          useNativeDriver: true,
        }),
        Animated.timing(shadowOpacity, {
          toValue: 0,
          duration: 110,
          useNativeDriver: true,
        }),
        Animated.timing(warpProgress, {
          toValue: 1,
          duration: 540,
          easing: Easing.bezier(0.68, 0.0, 0.25, 1),
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.delay(190),
          Animated.timing(backdropOpacity, {
            toValue: 0,
            duration: 330,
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
    // Gentle continuous cartoon idle float for orbiting shapes
    const bobLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(bobAnim, {
          toValue: 1,
          duration: 950,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(bobAnim, {
          toValue: 0,
          duration: 950,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );

    // Sync ambient shadow, spark burst (timed with the logo's 3 golden rays at ~680ms),
    // and staggered letter pop right as the logo finishes drawing!
    const sceneChoreography = Animated.parallel([
      Animated.timing(shadowOpacity, {
        toValue: 0.36,
        duration: 320,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(660),
        Animated.timing(burstProgress, {
          toValue: 1,
          duration: 540,
          easing: Easing.out(Easing.back(1.6)),
          useNativeDriver: true,
        }),
      ]),
      Animated.sequence([
        Animated.delay(780),
        Animated.stagger(
          45,
          letterAnims.map(anim =>
            Animated.spring(anim, {
              toValue: 1,
              speed: 18,
              bounciness: 15,
              useNativeDriver: true,
            })
          )
        ),
      ]),
      Animated.sequence([
        Animated.delay(1020),
        Animated.spring(badgeAnim, {
          toValue: 1,
          speed: 16,
          bounciness: 12,
          useNativeDriver: true,
        }),
      ]),
    ]);

    sceneChoreography.start();
    bobLoop.start();

    autoTimerRef.current = setTimeout(() => {
      runWarpZoomToHome();
    }, 2050);

    return () => {
      if (autoTimerRef.current) clearTimeout(autoTimerRef.current);
      sceneChoreography.stop();
      bobLoop.stop();
    };
  }, []);

  // Warp Zoom Transforms: Logo blasts straight THROUGH the camera!
  const warpLogoScale = warpProgress.interpolate({
    inputRange: [0, 0.35, 1],
    outputRange: [1, 2.4, 13.5],
  });
  const warpLogoOpacity = warpProgress.interpolate({
    inputRange: [0, 0.45, 0.82, 1],
    outputRange: [1, 0.95, 0.15, 0],
  });
  const warpTextScale = warpProgress.interpolate({
    inputRange: [0, 0.4, 1],
    outputRange: [1, 2.2, 6.2],
  });
  const warpTextY = warpProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 260],
  });
  const warpTextOpacity = warpProgress.interpolate({
    inputRange: [0, 0.32, 0.65],
    outputRange: [1, 0.5, 0],
    extrapolate: 'clamp',
  });

  // Concentric 3D Warp Tunnel Rings
  const ring1Scale = warpProgress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.25, 10.5],
  });
  const ring1Opacity = warpProgress.interpolate({
    inputRange: [0, 0.12, 0.72, 1],
    outputRange: [0, 0.75, 0.25, 0],
  });
  const ring2Scale = warpProgress.interpolate({
    inputRange: [0, 0.12, 1],
    outputRange: [0.15, 0.28, 8.2],
  });
  const ring2Opacity = warpProgress.interpolate({
    inputRange: [0, 0.15, 0.32, 0.85, 1],
    outputRange: [0, 0, 0.65, 0.2, 0],
  });
  const ring3Scale = warpProgress.interpolate({
    inputRange: [0, 0.25, 1],
    outputRange: [0.1, 0.2, 6.4],
  });
  const ring3Opacity = warpProgress.interpolate({
    inputRange: [0, 0.26, 0.45, 0.9, 1],
    outputRange: [0, 0, 0.55, 0.15, 0],
  });

  // Ambient center portal glow
  const portalGlowScale = warpProgress.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0.9, 2.6, 5.2],
  });
  const portalGlowOpacity = warpProgress.interpolate({
    inputRange: [0, 0.28, 0.75, 1],
    outputRange: [0.25, 0.55, 0.18, 0],
  });

  return (
    <View style={styles.overlay} pointerEvents="box-none">
      {/* Dissolving Backdrop so HomeScreen rushes up right behind the Warp Tunnel */}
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
        {/* Ambient Center Glow */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.portalGlow,
            {
              width: logoSize * 2.5,
              height: logoSize * 2.5,
              borderRadius: logoSize * 1.25,
              backgroundColor: hexToRgba(colors.primary, colors.isDark ? 0.26 : 0.18),
              opacity: portalGlowOpacity,
              transform: [{ scale: portalGlowScale }],
            },
          ]}
        />

        {/* Hyperspace Radial Speed Lines (Activate on Warp Zoom!) */}
        <View style={styles.warpCenter} pointerEvents="none">
          {WARP_STREAKS.map((st, idx) => {
            const travel = warpProgress.interpolate({
              inputRange: [0, 1],
              outputRange: [st.offset, maxDim * 0.78],
            });
            const streakScaleX = warpProgress.interpolate({
              inputRange: [0, 0.25, 0.8, 1],
              outputRange: [0.1, 1.4, 2.6, 0.6],
            });
            const streakOpacity = warpProgress.interpolate({
              inputRange: [0, 0.08, 0.45, 0.88, 1],
              outputRange: [0, 0.9, 0.85, 0.25, 0],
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

          {/* 3 Concentric 3D Warp Tunnel Rings */}
          <Animated.View
            style={[
              styles.tunnelRing,
              {
                width: logoSize * 1.15,
                height: logoSize * 1.15,
                borderRadius: logoSize * 0.6,
                borderWidth: 3.5,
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
                borderWidth: 2.5,
                borderColor: '#38BDF8',
                opacity: ring2Opacity,
                transform: [{ scale: ring2Scale }],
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
                borderColor: '#FACC15',
                opacity: ring3Opacity,
                transform: [{ scale: ring3Scale }],
              },
            ]}
          />
        </View>

        {/* Logo Stage */}
        <View style={styles.logoStage}>
          {/* Orbiting Cartoon Stars / Rings / Dots (3D Z-Parallax on Warp!) */}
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
                outputRange: [0, baseX * sp.depth * 2.4],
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
                  outputRange: [i % 2 === 0 ? -5 : 5, i % 2 === 0 ? 5 : -5],
                })
              ),
              warpProgress.interpolate({
                inputRange: [0, 1],
                outputRange: [0, baseY * sp.depth * 2.4],
              })
            );
            const spScale = Animated.multiply(
              burstProgress.interpolate({
                inputRange: [0, 0.5, 1],
                outputRange: [0.01, 1.25, 1],
              }),
              warpProgress.interpolate({
                inputRange: [0, 1],
                outputRange: [1, 1 + sp.depth * 1.8],
              })
            );
            const spOpacity = Animated.multiply(
              burstProgress.interpolate({
                inputRange: [0, 0.25, 1],
                outputRange: [0, 1, 0.95],
              }),
              warpProgress.interpolate({
                inputRange: [0, 0.45, 0.85],
                outputRange: [1, 0.85, 0],
                extrapolate: 'clamp',
              })
            );
            const spRotate = bobAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [i % 2 === 0 ? '-14deg' : '14deg', i % 2 === 0 ? '14deg' : '-14deg'],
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

          {/* Soft Ground Ambient Shadow */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.groundShadow,
              {
                width: logoSize * 0.72,
                top: logoSize + 44,
                backgroundColor: colors.isDark
                  ? 'rgba(99, 102, 241, 0.28)'
                  : 'rgba(91, 61, 180, 0.16)',
                opacity: shadowOpacity,
              },
            ]}
          />

          {/* Part-by-Part Animated Quizzz Logo -> Uniform Warp Zoom past camera */}
          <Animated.View
            style={{
              opacity: warpLogoOpacity,
              transform: [{ scale: Animated.multiply(logoChargeScale, warpLogoScale) }],
            }}
          >
            <AnimatedQuizzzLogo size={logoSize} />
          </Animated.View>
        </View>

        {/* Cartoon Staggered Pop-Up Brand Letters + Tagline Pill */}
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
                outputRange: [28, 0],
              });
              const letterScale = anim.interpolate({
                inputRange: [0, 0.7, 1],
                outputRange: [0.35, 1.18, 1],
              });
              const letterTilt = anim.interpolate({
                inputRange: [0, 1],
                outputRange: [idx % 2 === 0 ? '-14deg' : '14deg', '0deg'],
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
                      outputRange: [0.75, 1],
                    }),
                  },
                  {
                    translateY: badgeAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [12, 0],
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
