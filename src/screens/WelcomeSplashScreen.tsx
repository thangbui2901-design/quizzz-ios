import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  Animated,
  Easing,
  Pressable,
  Platform,
  StyleSheet,
  useWindowDimensions,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppColors, hexToRgba, useResponsive } from '../theme/theme';
import { AnimatedQuizzzLogo } from '../components/AnimatedQuizzzLogo';
import {
  measureBrandLogoTarget,
  setBrandDockLogoHidden,
  BrandDockRect,
} from '../components/BrandLogo';
import { getGlobalReduceMotion } from '../components/AnimatedPrimitives';
import { haptics } from '../utils/haptics';

interface WelcomeSplashScreenProps {
  colors: AppColors;
  onWarpStart?: () => void;
  onFinish: () => void;
}

/**
 * Pro Apple / Linear / Craft Welcome Splash with Shared-Element Flight to Top-Left Corner:
 * - Beat 1 (0 -> 450ms): Atmospheric espresso/amber studio glow + new Quizzz logo spring materialize + sheen sweep
 * - Beat 2 (360 -> 1300ms): Staggered wordmark + golden brush underline + minimal amber progress pill
 * - Beat 3 (Flight): Backdrop & text dissolve while HomeScreen emerges underneath, and the hero logo
 *   swoops smoothly along a subtle curved Bezier arc straight into the exact top-left corner BrandLogo!
 */
export function WelcomeSplashScreen({
  colors,
  onWarpStart,
  onFinish,
}: WelcomeSplashScreenProps) {
  const { isTablet } = useResponsive();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const hasDesktopSidebar = width >= 960;
  const logoSize = isTablet ? 172 : 148;

  const splashLogoRef = useRef<React.ComponentRef<typeof View>>(null);

  // Entrance animations
  const haloOpacity = useRef(new Animated.Value(0)).current;
  const haloScale = useRef(new Animated.Value(0.78)).current;
  const taglineAnim = useRef(new Animated.Value(0)).current;
  const loaderFill = useRef(new Animated.Value(0)).current;
  const floatAnim = useRef(new Animated.Value(0)).current;

  // Exit & Shared-Element Corner Flight animations
  const backdropOpacity = useRef(new Animated.Value(1)).current;
  const textExitOpacity = useRef(new Animated.Value(1)).current;
  const textExitY = useRef(new Animated.Value(0)).current;
  const flyX = useRef(new Animated.Value(0)).current;
  const flyY = useRef(new Animated.Value(0)).current;
  const flyScale = useRef(new Animated.Value(1)).current;
  const flyOpacity = useRef(new Animated.Value(1)).current;

  const exitingRef = useRef(false);
  const mountedRef = useRef(true);
  const autoTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const floatLoopRef = useRef<Animated.CompositeAnimation | null>(null);

  const measureOriginRect = (): Promise<BrandDockRect | null> =>
    new Promise(resolve => {
      const node = splashLogoRef.current;
      if (!node || typeof node.measureInWindow !== 'function') {
        resolve(null);
        return;
      }
      node.measureInWindow((x, y, w, h) => {
        if (w > 10 && h > 10 && Number.isFinite(x) && Number.isFinite(y)) {
          resolve({ x, y, width: w, height: h });
        } else {
          resolve(null);
        }
      });
    });

  const runFlyToCorner = async () => {
    if (exitingRef.current || !mountedRef.current) return;
    exitingRef.current = true;
    if (autoTimerRef.current) clearTimeout(autoTimerRef.current);
    floatLoopRef.current?.stop();

    haptics.playSlide();

    if (getGlobalReduceMotion()) {
      setBrandDockLogoHidden(false, false);
      onWarpStart?.();
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 180,
        useNativeDriver: true,
      }).start(() => {
        if (mountedRef.current) onFinish();
      });
      return;
    }

    // Keep the destination top-left BrandLogo hidden until our flying hero lands right on it
    setBrandDockLogoHidden(true, false);

    // Measure BOTH exact hero logo position and exact top-left corner destination
    const [originMeasured, targetMeasured] = await Promise.all([
      measureOriginRect(),
      measureBrandLogoTarget(),
    ]);
    if (!mountedRef.current) {
      setBrandDockLogoHidden(false, false);
      return;
    }

    const fallbackTarget: BrandDockRect = hasDesktopSidebar
      ? { x: 18, y: Math.max(insets.top + 18, 22), width: 38, height: 38 }
      : { x: isTablet ? 40 : 18, y: insets.top + 14, width: 34, height: 34 };

    const fallbackOrigin: BrandDockRect = {
      x: (width - logoSize) / 2,
      y: height * 0.5 - logoSize * 0.82,
      width: logoSize,
      height: logoSize,
    };

    const origin = originMeasured || fallbackOrigin;
    const target = targetMeasured || fallbackTarget;

    const dx = target.x + target.width / 2 - (origin.x + origin.width / 2);
    const dy = target.y + target.height / 2 - (origin.y + origin.height / 2);
    const targetScale = Math.max(0.18, Math.min(0.65, target.width / origin.width));

    // Gently zero out float bob so takeoff is seamless
    floatAnim.setValue(0);

    // Trigger HomeScreen fade & staggered card pop-ups right as the logo takes off
    onWarpStart?.();

    const flightDuration = 540;

    Animated.parallel([
      // 1. Wordmark, tagline & loader vanish crisply first
      Animated.timing(textExitOpacity, {
        toValue: 0,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(textExitY, {
        toValue: 14,
        duration: 210,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),

      // 2. Backdrop melts cleanly away so Home UI + Sidebar appear behind the flying logo
      Animated.sequence([
        Animated.delay(70),
        Animated.timing(backdropOpacity, {
          toValue: 0,
          duration: 330,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),

      // 3. Curved parabolic Apple flight into the exact top-left corner BrandLogo
      Animated.timing(flyX, {
        toValue: dx,
        duration: flightDuration,
        easing: Easing.bezier(0.36, 0.0, 0.16, 1),
        useNativeDriver: true,
      }),
      Animated.timing(flyY, {
        toValue: dy,
        duration: flightDuration,
        easing: Easing.bezier(0.18, 0.86, 0.26, 1),
        useNativeDriver: true,
      }),
      Animated.timing(flyScale, {
        toValue: targetScale,
        duration: flightDuration,
        easing: Easing.bezier(0.22, 1, 0.36, 1),
        useNativeDriver: true,
      }),
    ]).start(() => {
      if (!mountedRef.current) return;
      // Seamless handoff: reveal the real corner BrandLogo with a subtle settle pop
      setBrandDockLogoHidden(false, true);
      haptics.playSelect();
      Animated.timing(flyOpacity, {
        toValue: 0,
        duration: 90,
        useNativeDriver: true,
      }).start(() => {
        if (mountedRef.current) onFinish();
      });
    });
  };

  useEffect(() => {
    mountedRef.current = true;
    setBrandDockLogoHidden(true, false);

    if (getGlobalReduceMotion()) {
      haloOpacity.setValue(1);
      haloScale.setValue(1);
      taglineAnim.setValue(1);
      loaderFill.setValue(1);
      autoTimerRef.current = setTimeout(() => {
        runFlyToCorner();
      }, 420);
      return () => {
        mountedRef.current = false;
        setBrandDockLogoHidden(false, false);
        if (autoTimerRef.current) clearTimeout(autoTimerRef.current);
      };
    }

    const floatLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: 1,
          duration: 1250,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 1250,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ])
    );
    floatLoopRef.current = floatLoop;

    const entrance = Animated.parallel([
      Animated.timing(haloOpacity, {
        toValue: 1,
        duration: 480,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(haloScale, {
        toValue: 1,
        duration: 740,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),

      // Editorial tagline (enters smoothly right as the logo's "Quizzz" badge finishes assembling)
      Animated.sequence([
        Animated.delay(760),
        Animated.timing(taglineAnim, {
          toValue: 1,
          duration: 340,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),

      // Minimal Apple-style progress bar fill synced to full 8-layer assembly
      Animated.sequence([
        Animated.delay(240),
        Animated.timing(loaderFill, {
          toValue: 1,
          duration: 1380,
          easing: Easing.bezier(0.25, 0.85, 0.35, 1),
          useNativeDriver: false,
        }),
      ]),
    ]);

    entrance.start();
    floatLoop.start();

    autoTimerRef.current = setTimeout(() => {
      runFlyToCorner();
    }, 1780);

    return () => {
      mountedRef.current = false;
      setBrandDockLogoHidden(false, false);
      if (autoTimerRef.current) clearTimeout(autoTimerRef.current);
      entrance.stop();
      floatLoop.stop();
    };
  }, []);

  const logoFloatY = floatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -5],
  });

  // Harmonized Espresso + Warm Cream + Golden Amber studio palette matching the new logo
  const primaryWordColor = colors.isDark ? '#FFF8EE' : '#4A2511';
  const orbSize = Math.min(Math.max(width, height) * 0.64, 540);

  return (
    <View style={styles.overlay} pointerEvents="box-none">
      {/* Studio Theme-Matched Backdrop */}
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
        {/* Top-left warm honey/amber atmospheric orb */}
        <Animated.View
          style={{
            position: 'absolute',
            top: -orbSize * 0.36,
            left: -orbSize * 0.28,
            width: orbSize,
            height: orbSize,
            borderRadius: orbSize / 2,
            backgroundColor: colors.isDark
              ? hexToRgba('#FFB31A', 0.11)
              : hexToRgba('#FFE2A8', colors.isWarm ? 0.5 : 0.42),
            opacity: haloOpacity,
            transform: [{ scale: haloScale }],
          }}
        />
        {/* Bottom-right cozy espresso/caramel atmospheric orb */}
        <Animated.View
          style={{
            position: 'absolute',
            bottom: -orbSize * 0.38,
            right: -orbSize * 0.26,
            width: orbSize,
            height: orbSize,
            borderRadius: orbSize / 2,
            backgroundColor: colors.isDark
              ? hexToRgba('#A85C2E', 0.12)
              : hexToRgba('#F6D7AE', colors.isWarm ? 0.42 : 0.36),
            opacity: haloOpacity,
            transform: [{ scale: haloScale }],
          }}
        />
      </Animated.View>

      <Pressable
        onPress={runFlyToCorner}
        style={[
          styles.pressStage,
          Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
        ]}
      >
        <View style={styles.centerColumn}>
          {/* Center Hero Logo — Takes off independently straight into the Top-Left Corner! */}
          <Animated.View
            ref={splashLogoRef}
            collapsable={false}
            style={{
              zIndex: 10,
              opacity: flyOpacity,
              transform: [
                { translateX: flyX },
                { translateY: flyY },
                { scale: flyScale },
              ],
            }}
          >
            <Animated.View style={{ transform: [{ translateY: logoFloatY }] }}>
              <AnimatedQuizzzLogo size={logoSize} />
            </Animated.View>
          </Animated.View>

          {/* Subtle Editorial Tagline & Micro Loader (no redundant duplicate "Quizzz" text!) */}
          <Animated.View
            style={[
              styles.textGroup,
              {
                opacity: textExitOpacity,
                transform: [{ translateY: textExitY }],
              },
            ]}
          >
            <Animated.Text
              style={[
                styles.eyebrowTitle,
                {
                  color: primaryWordColor,
                  opacity: taglineAnim,
                  transform: [
                    {
                      translateY: taglineAnim.interpolate({
                        inputRange: [0, 1],
                        outputRange: [12, 0],
                      }),
                    },
                  ],
                },
              ]}
            >
              Ôn thi thông minh
            </Animated.Text>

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
              Làm chủ mọi đề · Sẵn sàng bứt phá
            </Animated.Text>

            {/* Minimal Apple-grade Micro Loader Bar */}
            <Animated.View
              style={[
                styles.loaderTrack,
                {
                  backgroundColor: colors.isDark
                    ? 'rgba(255, 248, 238, 0.10)'
                    : 'rgba(74, 37, 17, 0.08)',
                  opacity: taglineAnim,
                },
              ]}
            >
              <Animated.View
                style={{
                  height: '100%',
                  borderRadius: 999,
                  overflow: 'hidden',
                  width: loaderFill.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0%', '100%'],
                  }),
                }}
              >
                <LinearGradient
                  colors={['#FFB31A', '#E88A1A']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={StyleSheet.absoluteFill}
                />
              </Animated.View>
            </Animated.View>
          </Animated.View>
        </View>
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
  textGroup: {
    alignItems: 'center',
    gap: 10,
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
  eyebrowTitle: {
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  tagline: {
    fontSize: 13.5,
    fontWeight: '500',
    letterSpacing: 0.1,
    marginTop: -4,
  },
  loaderTrack: {
    width: 112,
    height: 3.5,
    borderRadius: 999,
    overflow: 'hidden',
    marginTop: 8,
  },
});
