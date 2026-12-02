import React, { useRef, useState, useImperativeHandle, forwardRef } from 'react';
import { View, Animated, Easing, Platform, StyleSheet, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Stop, Rect } from 'react-native-svg';
import Ionicons from './AppIcon';

export interface RippleOrigin {
  x?: number;
  y?: number;
  showEmblem?: boolean;
}

export interface ThemeTransitionHandle {
  triggerThemeChange: (
    nextBgColor: string,
    applyTheme: () => void,
    origin?: RippleOrigin
  ) => void;
}

/**
 * Apple Celestial Silk Veil Theme Transition:
 * - On Web: Uses the View Transitions API (`document.startViewTransition`) with a smooth
 *   frosted cross-dissolve + gentle focus scale.
 * - On Native iOS / iPadOS: Uses 100% GPU-driven (`useNativeDriver: true`) feathered SVG
 *   aurora gradient sweep + silky tinted veil + minimalist Sun/Moon celestial medallion.
 *   Zero `BlurView` opacity animations (avoids iOS UIVisualEffectView alpha snapping glitches).
 */
export const ThemeTransitionOverlay = forwardRef<ThemeTransitionHandle>(function ThemeTransitionOverlay(
  _,
  ref
) {
  const { width, height } = useWindowDimensions();
  const [veilState, setVeilState] = useState<{
    active: boolean;
    color: string;
    isTargetDark: boolean;
    isTargetWarm: boolean;
    showEmblem: boolean;
  } | null>(null);

  const veilOpacity = useRef(new Animated.Value(0)).current;
  const sweepY = useRef(new Animated.Value(0)).current;
  const sweepOpacity = useRef(new Animated.Value(0)).current;
  const emblemOpacity = useRef(new Animated.Value(0)).current;
  const emblemScale = useRef(new Animated.Value(0.75)).current;
  const emblemRotate = useRef(new Animated.Value(0)).current;

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeAnimRef = useRef<Animated.CompositeAnimation | null>(null);
  const runIdRef = useRef(0);

  useImperativeHandle(
    ref,
    () => ({
      triggerThemeChange(nextBgColor, applyTheme, origin) {
        // Web: Native View Transitions API — Apple Frosted Silk Crossfade
        if (Platform.OS === 'web' && typeof document !== 'undefined') {
          const doc = document as Document & {
            startViewTransition?: (cb: () => void) => { ready: Promise<void> };
          };

          if (typeof doc.startViewTransition === 'function') {
            let styleEl = document.getElementById('quizzz-theme-silk-css');
            if (!styleEl) {
              styleEl = document.createElement('style');
              styleEl.id = 'quizzz-theme-silk-css';
              styleEl.textContent = `
                ::view-transition-old(root),
                ::view-transition-new(root) {
                  animation: none;
                  mix-blend-mode: normal;
                }
                ::view-transition-old(root) {
                  z-index: 1;
                }
                ::view-transition-new(root) {
                  z-index: 9999;
                }
              `;
              document.head.appendChild(styleEl);
            }

            try {
              const transition = doc.startViewTransition(() => {
                applyTheme();
              });

              transition.ready
                .then(() => {
                  document.documentElement.animate(
                    {
                      opacity: [0, 1],
                      filter: ['blur(8px)', 'blur(0px)'],
                      transform: ['scale(1.012)', 'scale(1)'],
                    },
                    {
                      duration: 360,
                      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                      pseudoElement: '::view-transition-new(root)',
                    }
                  );
                  document.documentElement.animate(
                    {
                      opacity: [1, 0.86],
                      filter: ['blur(0px)', 'blur(4px)'],
                    },
                    {
                      duration: 320,
                      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                      pseudoElement: '::view-transition-old(root)',
                    }
                  );
                })
                .catch(() => {});
              return;
            } catch {
              // Fall through to native silk veil below
            }
          }
        }

        // Native iOS / iPadOS: Rapid-tap-safe Celestial Silk Veil + Feathered Aurora Sweep
        const currentRunId = ++runIdRef.current;
        if (timerRef.current) {
          clearTimeout(timerRef.current);
          timerRef.current = null;
        }
        activeAnimRef.current?.stop();

        const lower = nextBgColor.toLowerCase();
        const isTargetDark =
          lower.startsWith('#0') || lower.startsWith('#1') || lower.startsWith('#2');
        const isTargetWarm =
          !isTargetDark && (lower === '#f8f5ee' || lower.startsWith('#f8f5') || lower.startsWith('#f5ef'));
        const showEmblem = origin?.showEmblem !== false;

        setVeilState({
          active: true,
          color: isTargetDark ? '#05060C' : isTargetWarm ? '#F8F5EE' : '#F4F5FA',
          isTargetDark,
          isTargetWarm,
          showEmblem,
        });

        const sweepHeight = Math.max(260, Math.round(height * 0.58));
        veilOpacity.setValue(0);
        sweepY.setValue(-sweepHeight);
        sweepOpacity.setValue(0);
        emblemOpacity.setValue(0);
        emblemScale.setValue(0.72);
        emblemRotate.setValue(0);

        // Swap theme seamlessly right at peak veil opacity (zero harsh flash)
        timerRef.current = setTimeout(() => {
          if (runIdRef.current === currentRunId) {
            applyTheme();
          }
        }, 145);

        const anim = Animated.parallel([
          // Silky full-screen tinted veil: smooth ease-in -> swap -> smooth dissolve out
          Animated.sequence([
            Animated.timing(veilOpacity, {
              toValue: 0.94,
              duration: 145,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
            Animated.delay(35),
            Animated.timing(veilOpacity, {
              toValue: 0,
              duration: 270,
              easing: Easing.inOut(Easing.cubic),
              useNativeDriver: true,
            }),
          ]),
          // Feathered aurora gradient ribbon sweeping softly top -> bottom
          Animated.timing(sweepY, {
            toValue: height + 60,
            duration: 450,
            easing: Easing.bezier(0.22, 1, 0.36, 1),
            useNativeDriver: true,
          }),
          Animated.sequence([
            Animated.timing(sweepOpacity, {
              toValue: 1,
              duration: 140,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }),
            Animated.timing(sweepOpacity, {
              toValue: 0,
              duration: 300,
              easing: Easing.inOut(Easing.quad),
              useNativeDriver: true,
            }),
          ]),
          // Celestial Moon/Sun medallion bloom & dissolve
          Animated.sequence([
            Animated.parallel([
              Animated.timing(emblemOpacity, {
                toValue: 1,
                duration: 140,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
              }),
              Animated.timing(emblemScale, {
                toValue: 1,
                duration: 170,
                easing: Easing.out(Easing.back(1.3)),
                useNativeDriver: true,
              }),
              Animated.timing(emblemRotate, {
                toValue: 0.65,
                duration: 170,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
              }),
            ]),
            Animated.delay(45),
            Animated.parallel([
              Animated.timing(emblemOpacity, {
                toValue: 0,
                duration: 210,
                easing: Easing.in(Easing.cubic),
                useNativeDriver: true,
              }),
              Animated.timing(emblemScale, {
                toValue: 1.16,
                duration: 210,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
              }),
              Animated.timing(emblemRotate, {
                toValue: 1,
                duration: 210,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
              }),
            ]),
          ]),
        ]);

        activeAnimRef.current = anim;
        anim.start(() => {
          if (runIdRef.current === currentRunId) {
            setVeilState(null);
          }
        });
      },
    }),
    [height, veilOpacity, sweepY, sweepOpacity, emblemOpacity, emblemScale, emblemRotate]
  );

  if (!veilState?.active) return null;

  const sweepHeight = Math.max(260, Math.round(height * 0.58));
  const auroraColor = veilState.isTargetDark
    ? '#6366F1'
    : veilState.isTargetWarm
    ? '#C66E4E'
    : '#A78BFA';
  const auroraCore = veilState.isTargetDark
    ? '#818CF8'
    : veilState.isTargetWarm
    ? '#F3D39B'
    : '#FDE68A';
  const emblemSpin = emblemRotate.interpolate({
    inputRange: [0, 0.65, 1],
    outputRange: ['-22deg', '0deg', '12deg'],
  });

  return (
    <View pointerEvents="none" style={styles.overlay}>
      {/* Layer 1: Smooth GPU-tinted silk veil (zero BlurView alpha artifacts!) */}
      <Animated.View
        style={[
          styles.absFill,
          {
            backgroundColor: veilState.color,
            opacity: veilOpacity,
          },
        ]}
      />

      {/* Layer 2: Softly feathered SVG aurora gradient band (zero harsh edges!) */}
      <Animated.View
        style={[
          styles.auroraBand,
          {
            height: sweepHeight,
            opacity: sweepOpacity,
            transform: [{ translateY: sweepY }],
          },
        ]}
      >
        <Svg width={Math.max(width, 320)} height={sweepHeight} preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="celestialAurora" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor={auroraColor} stopOpacity="0" />
              <Stop offset="28%" stopColor={auroraColor} stopOpacity="0.16" />
              <Stop offset="50%" stopColor={auroraCore} stopOpacity="0.32" />
              <Stop offset="72%" stopColor={auroraColor} stopOpacity="0.16" />
              <Stop offset="100%" stopColor={auroraColor} stopOpacity="0" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#celestialAurora)" />
        </Svg>
      </Animated.View>

      {/* Layer 3: Minimalist Celestial Sun / Moon Glass Medallion */}
      {veilState.showEmblem && (
        <View style={styles.centerStage}>
          <Animated.View
            style={[
              styles.emblemHalo,
              {
                backgroundColor: veilState.isTargetDark
                  ? 'rgba(129, 140, 248, 0.14)'
                  : veilState.isTargetWarm
                  ? 'rgba(198, 110, 78, 0.14)'
                  : 'rgba(245, 158, 11, 0.14)',
                opacity: emblemOpacity,
                transform: [{ scale: emblemScale }],
              },
            ]}
          />
          <Animated.View
            style={[
              styles.emblemBadge,
              {
                backgroundColor: veilState.isTargetDark
                  ? 'rgba(24, 27, 46, 0.92)'
                  : veilState.isTargetWarm
                  ? 'rgba(255, 254, 251, 0.96)'
                  : 'rgba(255, 255, 255, 0.94)',
                borderColor: veilState.isTargetDark
                  ? 'rgba(165, 180, 252, 0.30)'
                  : veilState.isTargetWarm
                  ? 'rgba(198, 110, 78, 0.30)'
                  : 'rgba(245, 158, 11, 0.28)',
                opacity: emblemOpacity,
                transform: [{ scale: emblemScale }, { rotate: emblemSpin }],
              },
            ]}
          >
            <Ionicons
              name={veilState.isTargetDark ? 'moon' : 'sunny'}
              size={28}
              color={
                veilState.isTargetDark
                  ? '#A5B4FC'
                  : veilState.isTargetWarm
                  ? '#C66E4E'
                  : '#F59E0B'
              }
            />
          </Animated.View>
        </View>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9999,
    overflow: 'hidden',
  },
  absFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  auroraBand: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
  },
  centerStage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emblemHalo: {
    position: 'absolute',
    width: 112,
    height: 112,
    borderRadius: 56,
  },
  emblemBadge: {
    width: 68,
    height: 68,
    borderRadius: 34,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.22,
    shadowRadius: 20,
    elevation: 8,
  },
});
