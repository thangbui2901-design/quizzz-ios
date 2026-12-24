import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Animated,
  Platform,
  StyleSheet,
  StyleProp,
  ViewStyle,
} from 'react-native';
import { LOGO_COLORS, QuizzzVectorLogoStatic } from './QuizzzLogoArtwork';
import { getGlobalReduceMotion } from './AnimatedPrimitives';

export interface BrandDockRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

type MeasureFn = () => Promise<BrandDockRect | null>;
type DockVisibilityListener = (hidden: boolean, landBounce: boolean) => void;

let _activeDockMeasure: MeasureFn | null = null;
let _dockLogoHidden = false;
const _dockListeners = new Set<DockVisibilityListener>();

export function setBrandDockLogoHidden(hidden: boolean, landBounce = false): void {
  _dockLogoHidden = hidden;
  _dockListeners.forEach(fn => fn(hidden, landBounce));
}

export async function measureBrandLogoTarget(): Promise<BrandDockRect | null> {
  if (!_activeDockMeasure) return null;
  try {
    return await _activeDockMeasure();
  } catch {
    return null;
  }
}

interface BrandLogoProps {
  size?: number;
  style?: StyleProp<ViewStyle>;
  withShadow?: boolean;
  variant?: 'default' | 'warm';
  /** Marks this corner instance as the landing destination for the Welcome Splash logo flight. */
  dockTarget?: boolean;
}

/**
 * Retina-sharp Vector SVG Quizzz Brand Mark (Warm Cream + Espresso + Golden Amber):
 * - Matches the 8-layer `AnimatedQuizzzLogo` pixel-for-pixel so landing at the top-left corner is seamless
 * - Supports `dockTarget` shared-element landing coordination from `WelcomeSplashScreen`
 */
export const BrandLogo = React.memo(function BrandLogo({
  size = 44,
  style,
  withShadow = true,
  dockTarget = false,
}: BrandLogoProps) {
  const radius = Math.round(size * 0.25);
  const hostRef = useRef<React.ComponentRef<typeof View>>(null);
  const [hidden, setHidden] = useState(dockTarget ? _dockLogoHidden : false);
  const landScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!dockTarget) return;

    const measureFn: MeasureFn = () =>
      new Promise(resolve => {
        const node = hostRef.current;
        if (!node || typeof node.measureInWindow !== 'function') {
          resolve(null);
          return;
        }
        node.measureInWindow((x, y, width, height) => {
          if (width > 6 && height > 6 && Number.isFinite(x) && Number.isFinite(y)) {
            resolve({ x, y, width, height });
          } else {
            resolve(null);
          }
        });
      });

    _activeDockMeasure = measureFn;
    setHidden(_dockLogoHidden);

    const listener: DockVisibilityListener = (nextHidden, landBounce) => {
      setHidden(nextHidden);
      if (!nextHidden && landBounce && !getGlobalReduceMotion()) {
        landScale.setValue(1.1);
        Animated.spring(landScale, {
          toValue: 1,
          speed: 26,
          bounciness: 10,
          useNativeDriver: true,
        }).start();
      } else {
        landScale.setValue(1);
      }
    };

    _dockListeners.add(listener);
    return () => {
      _dockListeners.delete(listener);
      if (_activeDockMeasure === measureFn) {
        _activeDockMeasure = null;
      }
    };
  }, [dockTarget, landScale]);

  return (
    <Animated.View
      ref={hostRef}
      collapsable={false}
      style={[
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: LOGO_COLORS.creamBg,
          opacity: hidden ? 0 : 1,
          transform: [{ scale: landScale }],
        },
        withShadow &&
          (Platform.OS === 'web'
            ? ({
                boxShadow:
                  '0 6px 18px -4px rgba(74, 37, 17, 0.24), 0 2px 6px rgba(255, 179, 26, 0.14)',
              } as unknown as ViewStyle)
            : styles.shadow),
        style,
      ]}
    >
      <View
        style={{
          width: size,
          height: size,
          borderRadius: radius,
          overflow: 'hidden',
        }}
      >
        <QuizzzVectorLogoStatic size={size} />
      </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  shadow: {
    shadowColor: '#4A2511',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 14,
    elevation: 6,
  },
});
