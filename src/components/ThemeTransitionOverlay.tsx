import React, { useRef, useState, useImperativeHandle, forwardRef } from 'react';
import { View, Animated, Easing, Platform, StyleSheet, useWindowDimensions } from 'react-native';

export interface RippleOrigin {
  x?: number;
  y?: number;
}

export interface ThemeTransitionHandle {
  triggerThemeChange: (
    nextBgColor: string,
    applyTheme: () => void,
    origin?: RippleOrigin
  ) => void;
}

/**
 * Telegram-style Circular Expanding Theme Transition!
 * - On Web: Uses the real View Transitions API (`document.startViewTransition`) with
 *   dynamic radial `clip-path: circle(0px at x y) -> circle(R at x y)` so the new theme
 *   physically blooms outward pixel-for-pixel from the clicked button.
 * - On Native iOS/iPadOS (and older browsers without View Transitions): Renders a silky
 *   60fps expanding circular wave + glowing edge radiating from `(x, y)` across the viewport.
 */
export const ThemeTransitionOverlay = forwardRef<ThemeTransitionHandle>(function ThemeTransitionOverlay(
  _,
  ref
) {
  const { width, height } = useWindowDimensions();
  const [rippleState, setRippleState] = useState<{
    active: boolean;
    x: number;
    y: number;
    maxRadius: number;
    color: string;
  } | null>(null);

  const scaleAnim = useRef(new Animated.Value(0.01)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useImperativeHandle(
    ref,
    () => ({
      triggerThemeChange(nextBgColor, applyTheme, origin) {
        const cx = origin?.x ?? width * 0.85;
        const cy = origin?.y ?? 44;
        const maxRadius = Math.hypot(
          Math.max(cx, width - cx),
          Math.max(cy, height - cy)
        ) + 24;

        // Real Telegram-style live pixel circular clip-path on Web browsers supporting View Transitions
        if (Platform.OS === 'web' && typeof document !== 'undefined') {
          const doc = document as Document & {
            startViewTransition?: (cb: () => void) => { ready: Promise<void> };
          };

          if (typeof doc.startViewTransition === 'function') {
            // Ensure clean view-transition CSS is injected once
            let styleEl = document.getElementById('quizzz-theme-ripple-css');
            if (!styleEl) {
              styleEl = document.createElement('style');
              styleEl.id = 'quizzz-theme-ripple-css';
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
                      clipPath: [
                        `circle(0px at ${cx}px ${cy}px)`,
                        `circle(${maxRadius}px at ${cx}px ${cy}px)`,
                      ],
                    },
                    {
                      duration: 620,
                      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
                      pseudoElement: '::view-transition-new(root)',
                    }
                  );
                })
                .catch(() => {});
              return;
            } catch {
              // Fall through to native animated ripple below
            }
          }
        }

        // Native iOS/iPadOS & Web fallback: Smooth 60fps expanding radial wave
        setRippleState({
          active: true,
          x: cx,
          y: cy,
          maxRadius,
          color: nextBgColor,
        });

        scaleAnim.setValue(0.01);
        opacityAnim.setValue(0.92);

        // Apply the theme right as the expanding wave blooms outward
        setTimeout(() => {
          applyTheme();
        }, 120);

        Animated.parallel([
          Animated.timing(scaleAnim, {
            toValue: 1,
            duration: 540,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.sequence([
            Animated.delay(190),
            Animated.timing(opacityAnim, {
              toValue: 0,
              duration: 360,
              easing: Easing.out(Easing.quad),
              useNativeDriver: true,
            }),
          ]),
        ]).start(() => {
          setRippleState(null);
        });
      },
    }),
    [width, height, scaleAnim, opacityAnim]
  );

  if (!rippleState?.active) return null;

  const diameter = rippleState.maxRadius * 2;

  return (
    <View pointerEvents="none" style={styles.overlay}>
      <Animated.View
        style={[
          styles.circle,
          {
            width: diameter,
            height: diameter,
            borderRadius: rippleState.maxRadius,
            left: rippleState.x - rippleState.maxRadius,
            top: rippleState.y - rippleState.maxRadius,
            backgroundColor: rippleState.color,
            opacity: opacityAnim,
            transform: [{ scale: scaleAnim }],
          },
        ]}
      />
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
  circle: {
    position: 'absolute',
  },
});
