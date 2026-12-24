import React, { useEffect, useRef } from 'react';
import {
  View,
  Animated,
  Easing,
  Platform,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import {
  LOGO_COLORS,
  LogoCanvasLayer,
  LogoBlobsLayer,
  LogoPaperSheetLayer,
  LogoCheckCircleLayer,
  LogoCheckMarkLayer,
  LogoRow1LineLayer,
  LogoRow2Layer,
  LogoRow3Layer,
  LogoSparkTopLayer,
  LogoSparkBottomLayer,
  LogoEspressoBadgeLayer,
  LogoWordLetterLayer,
  LogoSmileSwooshLayer,
  LogoLetterIndex,
} from './QuizzzLogoArtwork';
import { getGlobalReduceMotion } from './AnimatedPrimitives';
import { haptics } from '../utils/haptics';

interface AnimatedQuizzzLogoProps {
  size?: number;
  onAssemblyComplete?: () => void;
}

const LETTER_INDICES: LogoLetterIndex[] = [0, 1, 2, 3, 4, 5];

/**
 * 100% GPU-native (`useNativeDriver: true`) 8-Layer Deconstructed Quizzz Logo Animation:
 * 1. Warm cream squircle & organic honey blobs bloom gently
 * 2. Tilted exam paper sheet glides up & rotates crisply into its -13° tilt
 * 3. Golden amber badge bounces in -> White checkmark snaps inside -> Answer line 1 slides out
 * 4. Answer rows 2 & 3 cascade smoothly down the sheet
 * 5. Twin golden spark droplets flick energetically outward at top-right
 * 6. Bubbly espresso sticker badge springs cleanly up from the bottom
 * 7. Each chunky cream letter Q-u-i-z-z-z pops up in a playful wave + golden smile swoosh sweeps across
 * 8. Diagonal satin glass light sweep finishes the assembly before flying to the top-left corner
 */
export const AnimatedQuizzzLogo = React.memo(function AnimatedQuizzzLogo({
  size = 164,
  onAssemblyComplete,
}: AnimatedQuizzzLogoProps) {
  const radius = Math.round(size * 0.25);
  const reduce = getGlobalReduceMotion();

  const baseOpacity = useRef(new Animated.Value(reduce ? 1 : 0)).current;
  const baseScale = useRef(new Animated.Value(reduce ? 1 : 0.78)).current;
  const blobsAnim = useRef(new Animated.Value(reduce ? 1 : 0)).current;
  const paperAnim = useRef(new Animated.Value(reduce ? 1 : 0)).current;
  const checkCircleAnim = useRef(new Animated.Value(reduce ? 1 : 0)).current;
  const checkMarkAnim = useRef(new Animated.Value(reduce ? 1 : 0)).current;
  const row1Anim = useRef(new Animated.Value(reduce ? 1 : 0)).current;
  const row2Anim = useRef(new Animated.Value(reduce ? 1 : 0)).current;
  const row3Anim = useRef(new Animated.Value(reduce ? 1 : 0)).current;
  const spark1Anim = useRef(new Animated.Value(reduce ? 1 : 0)).current;
  const spark2Anim = useRef(new Animated.Value(reduce ? 1 : 0)).current;
  const badgeAnim = useRef(new Animated.Value(reduce ? 1 : 0)).current;
  const letterAnims = useRef(
    LETTER_INDICES.map(() => new Animated.Value(reduce ? 1 : 0))
  ).current;
  const swooshAnim = useRef(new Animated.Value(reduce ? 1 : 0)).current;
  const ringAnim = useRef(new Animated.Value(0)).current;
  const sheenAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduce) {
      onAssemblyComplete?.();
      return;
    }

    const timers: ReturnType<typeof setTimeout>[] = [];

    const masterAnim = Animated.parallel([
      // 1. Squircle base & honey blobs
      Animated.timing(baseOpacity, {
        toValue: 1,
        duration: 210,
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
        Animated.delay(50),
        Animated.spring(blobsAnim, {
          toValue: 1,
          speed: 14,
          bounciness: 5,
          useNativeDriver: true,
        }),
      ]),

      // 2. Tilted exam paper sheet glides up into frame
      Animated.sequence([
        Animated.delay(95),
        Animated.spring(paperAnim, {
          toValue: 1,
          speed: 17,
          bounciness: 7,
          useNativeDriver: true,
        }),
      ]),

      // 3. Golden check circle + crisp white checkmark + row 1 line
      Animated.sequence([
        Animated.delay(240),
        Animated.spring(checkCircleAnim, {
          toValue: 1,
          speed: 20,
          bounciness: 12,
          useNativeDriver: true,
        }),
      ]),
      Animated.sequence([
        Animated.delay(320),
        Animated.spring(checkMarkAnim, {
          toValue: 1,
          speed: 22,
          bounciness: 13,
          useNativeDriver: true,
        }),
      ]),
      Animated.sequence([
        Animated.delay(285),
        Animated.timing(row1Anim, {
          toValue: 1,
          duration: 220,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),

      // 4. Rows 2 & 3 cascade down the sheet
      Animated.sequence([
        Animated.delay(360),
        Animated.timing(row2Anim, {
          toValue: 1,
          duration: 210,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.sequence([
        Animated.delay(425),
        Animated.timing(row3Anim, {
          toValue: 1,
          duration: 210,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),

      // 5. Twin golden amber spark droplets pop outward at top-right
      Animated.sequence([
        Animated.delay(430),
        Animated.stagger(60, [
          Animated.spring(spark1Anim, {
            toValue: 1,
            speed: 22,
            bounciness: 12,
            useNativeDriver: true,
          }),
          Animated.spring(spark2Anim, {
            toValue: 1,
            speed: 22,
            bounciness: 12,
            useNativeDriver: true,
          }),
        ]),
      ]),

      // 6. Bubbly espresso sticker badge springs cleanly up across bottom
      Animated.sequence([
        Animated.delay(470),
        Animated.spring(badgeAnim, {
          toValue: 1,
          speed: 19,
          bounciness: 8,
          useNativeDriver: true,
        }),
      ]),

      // 7. Chunky cream letters Q-u-i-z-z-z bounce up in a playful wave
      Animated.sequence([
        Animated.delay(585),
        Animated.stagger(
          36,
          letterAnims.map(anim =>
            Animated.spring(anim, {
              toValue: 1,
              speed: 22,
              bounciness: 11,
              useNativeDriver: true,
            })
          )
        ),
      ]),

      // Golden smile underline swoosh sweeps left-to-right
      Animated.sequence([
        Animated.delay(790),
        Animated.timing(swooshAnim, {
          toValue: 1,
          duration: 260,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),

      // Expanding golden beacon halo ring when checkmark snaps in
      Animated.sequence([
        Animated.delay(340),
        Animated.timing(ringAnim, {
          toValue: 1,
          duration: 740,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),

      // 8. Glossy diagonal satin light sweep across assembled logo
      Animated.sequence([
        Animated.delay(940),
        Animated.timing(sheenAnim, {
          toValue: 1,
          duration: 460,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]);

    timers.push(setTimeout(() => haptics.playCorrect(), 330));
    timers.push(setTimeout(() => haptics.playSelect(), 620));
    timers.push(setTimeout(() => onAssemblyComplete?.(), 1120));
    masterAnim.start();

    return () => {
      timers.forEach(clearTimeout);
      masterAnim.stop();
    };
  }, []);

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      {/* Golden Beacon Ring Ripple */}
      {!reduce && (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            width: size,
            height: size,
            borderRadius: radius + 6,
            borderWidth: 2,
            borderColor: LOGO_COLORS.amber,
            opacity: ringAnim.interpolate({
              inputRange: [0, 0.2, 1],
              outputRange: [0, 0.52, 0],
            }),
            transform: [
              {
                scale: ringAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.95, 1.42],
                }),
              },
            ],
          }}
        />
      )}

      {/* Main Squircle Container */}
      <Animated.View
        style={[
          {
            width: size,
            height: size,
            borderRadius: radius,
            backgroundColor: LOGO_COLORS.creamBg,
            opacity: baseOpacity,
            transform: [{ scale: baseScale }],
          },
          Platform.OS === 'web'
            ? ({
                boxShadow:
                  '0 24px 56px -12px rgba(74, 37, 17, 0.34), 0 8px 24px -6px rgba(255, 179, 26, 0.24)',
              } as unknown as ViewStyle)
            : styles.heroShadow,
        ]}
      >
        <View
          style={{
            width: size,
            height: size,
            borderRadius: radius,
            overflow: 'hidden',
            backgroundColor: LOGO_COLORS.creamBg,
          }}
        >
          {/* Layer 0: Warm Cream Canvas */}
          <View style={styles.layer} pointerEvents="none">
            <LogoCanvasLayer size={size} />
          </View>

          {/* Layer 1: Organic Honey Blobs */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.layer,
              {
                opacity: blobsAnim,
                transform: [
                  {
                    scale: blobsAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.68, 1],
                    }),
                  },
                ],
              },
            ]}
          >
            <LogoBlobsLayer size={size} />
          </Animated.View>

          {/* Layer 2: Tilted Exam Paper Sheet */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.layer,
              {
                opacity: paperAnim.interpolate({
                  inputRange: [0, 0.22, 1],
                  outputRange: [0, 1, 1],
                }),
                transform: [
                  {
                    translateY: paperAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [size * 0.2, 0],
                    }),
                  },
                  {
                    rotate: paperAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['10deg', '0deg'],
                    }),
                  },
                  {
                    scale: paperAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.84, 1],
                    }),
                  },
                ],
              },
            ]}
          >
            <LogoPaperSheetLayer size={size} />
          </Animated.View>

          {/* Layer 3a: Golden Amber Check Circle */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.layer,
              {
                opacity: checkCircleAnim.interpolate({
                  inputRange: [0, 0.2, 1],
                  outputRange: [0, 1, 1],
                }),
                transform: [
                  {
                    scale: checkCircleAnim.interpolate({
                      inputRange: [0, 0.65, 1],
                      outputRange: [0.35, 1.08, 1],
                    }),
                  },
                ],
              },
            ]}
          >
            <LogoCheckCircleLayer size={size} />
          </Animated.View>

          {/* Layer 3b: Crisp White Checkmark Snapping Inside */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.layer,
              {
                opacity: checkMarkAnim.interpolate({
                  inputRange: [0, 0.22, 1],
                  outputRange: [0, 1, 1],
                }),
                transform: [
                  {
                    scale: checkMarkAnim.interpolate({
                      inputRange: [0, 0.68, 1],
                      outputRange: [0.3, 1.12, 1],
                    }),
                  },
                  {
                    rotate: checkMarkAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['-18deg', '0deg'],
                    }),
                  },
                ],
              },
            ]}
          >
            <LogoCheckMarkLayer size={size} />
          </Animated.View>

          {/* Layer 3c: Row 1 Answer Line */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.layer,
              {
                opacity: row1Anim,
                transform: [
                  {
                    translateX: row1Anim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-size * 0.08, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <LogoRow1LineLayer size={size} />
          </Animated.View>

          {/* Layer 4a: Row 2 Circle + Line */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.layer,
              {
                opacity: row2Anim,
                transform: [
                  {
                    translateX: row2Anim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-size * 0.07, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <LogoRow2Layer size={size} />
          </Animated.View>

          {/* Layer 4b: Row 3 Circle + Line */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.layer,
              {
                opacity: row3Anim,
                transform: [
                  {
                    translateX: row3Anim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-size * 0.07, 0],
                    }),
                  },
                ],
              },
            ]}
          >
            <LogoRow3Layer size={size} />
          </Animated.View>

          {/* Layer 5: Twin Golden Spark Droplets */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.layer,
              {
                opacity: spark1Anim.interpolate({
                  inputRange: [0, 0.2, 1],
                  outputRange: [0, 1, 1],
                }),
                transform: [
                  {
                    translateX: spark1Anim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-size * 0.07, 0],
                    }),
                  },
                  {
                    translateY: spark1Anim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [size * 0.08, 0],
                    }),
                  },
                  {
                    scale: spark1Anim.interpolate({
                      inputRange: [0, 0.7, 1],
                      outputRange: [0.35, 1.1, 1],
                    }),
                  },
                ],
              },
            ]}
          >
            <LogoSparkTopLayer size={size} />
          </Animated.View>

          <Animated.View
            pointerEvents="none"
            style={[
              styles.layer,
              {
                opacity: spark2Anim.interpolate({
                  inputRange: [0, 0.2, 1],
                  outputRange: [0, 1, 1],
                }),
                transform: [
                  {
                    translateX: spark2Anim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-size * 0.09, 0],
                    }),
                  },
                  {
                    translateY: spark2Anim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [size * 0.04, 0],
                    }),
                  },
                  {
                    scale: spark2Anim.interpolate({
                      inputRange: [0, 0.7, 1],
                      outputRange: [0.35, 1.1, 1],
                    }),
                  },
                ],
              },
            ]}
          >
            <LogoSparkBottomLayer size={size} />
          </Animated.View>

          {/* Layer 6: Bubbly Espresso Cloud-Pill Sticker */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.layer,
              {
                opacity: badgeAnim.interpolate({
                  inputRange: [0, 0.22, 1],
                  outputRange: [0, 1, 1],
                }),
                transform: [
                  {
                    translateY: badgeAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [size * 0.2, 0],
                    }),
                  },
                  {
                    scale: badgeAnim.interpolate({
                      inputRange: [0, 0.72, 1],
                      outputRange: [0.82, 1.03, 1],
                    }),
                  },
                ],
              },
            ]}
          >
            <LogoEspressoBadgeLayer size={size} />
          </Animated.View>

          {/* Layer 7: Individual Chunky Cream Letters "Q-u-i-z-z-z" Popping in a Wave */}
          {LETTER_INDICES.map(idx => {
            const anim = letterAnims[idx];
            return (
              <Animated.View
                key={`letter-${idx}`}
                pointerEvents="none"
                style={[
                  styles.layer,
                  {
                    opacity: anim.interpolate({
                      inputRange: [0, 0.25, 1],
                      outputRange: [0, 1, 1],
                    }),
                    transform: [
                      {
                        translateY: anim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [size * 0.085, 0],
                        }),
                      },
                      {
                        scale: anim.interpolate({
                          inputRange: [0, 0.7, 1],
                          outputRange: [0.75, 1.05, 1],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <LogoWordLetterLayer size={size} index={idx} />
              </Animated.View>
            );
          })}

          {/* Layer 7b: Tapered Golden Smile Underline Swoosh */}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.layer,
              {
                opacity: swooshAnim,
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
                      outputRange: [0.25, 1],
                    }),
                  },
                ],
              },
            ]}
          >
            <LogoSmileSwooshLayer size={size} />
          </Animated.View>

          {/* Layer 8: Satin Diagonal Light Sweep */}
          {!reduce && (
            <Animated.View
              pointerEvents="none"
              style={{
                position: 'absolute',
                top: -size * 0.25,
                bottom: -size * 0.25,
                width: size * 0.34,
                backgroundColor: 'rgba(255, 255, 255, 0.42)',
                opacity: sheenAnim.interpolate({
                  inputRange: [0, 0.18, 0.82, 1],
                  outputRange: [0, 0.9, 0.9, 0],
                }),
                transform: [
                  {
                    translateX: sheenAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-size * 0.65, size * 1.45],
                    }),
                  },
                  { rotate: '22deg' },
                ],
              }}
            />
          )}
        </View>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  layer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  heroShadow: {
    shadowColor: '#4A2511',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.32,
    shadowRadius: 30,
    elevation: 14,
  },
});
