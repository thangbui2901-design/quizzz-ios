import React, { useRef, useState, useImperativeHandle, forwardRef } from 'react';
import {
  View,
  Text,
  Animated,
  Easing,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Subject } from '../types';
import { AppColors, hexToRgba, resolveSubjectIonicon } from '../theme/theme';

export interface BookRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface BookOpenLaunchPayload {
  rect: BookRect;
  subject: Subject;
  colors: AppColors;
}

export interface BookOpenTransitionHandle {
  triggerBookOpen: (payload: BookOpenLaunchPayload, onCommit: () => void) => void;
}

/**
 * Refined 2-Beat Apple Books Hero Open & Full-Viewport Page Bloom (100% GPU `useNativeDriver: true`):
 * - Beat 1 (0 -> 260ms): Book lifts smoothly from its shelf rect to screen center at a crisp
 *   1.42x scale (zero blur/pixelation) while its hardcover swings open along the left spine
 *   (`rotateY: 0deg -> -115deg`, `backfaceVisibility: 'hidden'`) with a realistic cast shadow
 *   sweeping across the illuminated inner Title Page.
 * - Beat 2 (190 -> 430ms): A full-bleed viewport page surface blooms seamlessly edge-to-edge
 *   (zero black sidebars on landscape iPad!), commits `SubjectDetailScreen` with a subtle
 *   zoom-in reveal, and melts cleanly away at 60/120fps.
 */
export const BookOpenTransitionOverlay = forwardRef<BookOpenTransitionHandle>(
  function BookOpenTransitionOverlay(_, ref) {
    const { width: screenW, height: screenH } = useWindowDimensions();
    const [activePayload, setActivePayload] = useState<BookOpenLaunchPayload | null>(null);

    const openProgress = useRef(new Animated.Value(0)).current;
    const bloomProgress = useRef(new Animated.Value(0)).current;
    const overlayOpacity = useRef(new Animated.Value(1)).current;

    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const activeAnimRef = useRef<Animated.CompositeAnimation | null>(null);
    const runIdRef = useRef(0);

    useImperativeHandle(
      ref,
      () => ({
        triggerBookOpen(payload, onCommit) {
          if (payload.rect.width <= 10 || payload.rect.height <= 10) {
            onCommit();
            return;
          }

          const currentRunId = ++runIdRef.current;
          if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
          }
          activeAnimRef.current?.stop();

          setActivePayload(payload);
          openProgress.setValue(0);
          bloomProgress.setValue(0);
          overlayOpacity.setValue(1);

          // Commit SubjectDetailScreen right when the full-viewport page surface reaches peak coverage
          timerRef.current = setTimeout(() => {
            if (runIdRef.current === currentRunId) {
              onCommit();
            }
          }, 340);

          const anim = Animated.parallel([
            // Beat 1: Crisp lift to center + 3D front cover open on left spine
            Animated.timing(openProgress, {
              toValue: 1,
              duration: 330,
              easing: Easing.bezier(0.22, 1, 0.36, 1),
              useNativeDriver: true,
            }),
            // Beat 2: Full-viewport edge-to-edge page bloom (starts as cover passes 60deg)
            Animated.sequence([
              Animated.delay(175),
              Animated.timing(bloomProgress, {
                toValue: 1,
                duration: 215,
                easing: Easing.bezier(0.25, 0.9, 0.3, 1),
                useNativeDriver: true,
              }),
            ]),
            // Seamless dissolve out as live SubjectDetailScreen glides forward into focus
            Animated.sequence([
              Animated.delay(355),
              Animated.timing(overlayOpacity, {
                toValue: 0,
                duration: 205,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
              }),
            ]),
          ]);

          activeAnimRef.current = anim;
          anim.start(() => {
            if (runIdRef.current === currentRunId) {
              setActivePayload(null);
            }
          });
        },
      }),
      [openProgress, bloomProgress, overlayOpacity]
    );

    if (!activePayload) return null;

    const { rect, subject, colors } = activePayload;
    const subAccent = subject.color || colors.primary;

    // Book glides from exact shelf rect to viewport center at a sharp 1.42x display scale
    const bookCenterX = rect.x + rect.width / 2;
    const bookCenterY = rect.y + rect.height / 2;
    const dx = screenW / 2 - bookCenterX;
    const dy = screenH / 2 - bookCenterY;

    const moveX = openProgress.interpolate({
      inputRange: [0, 1],
      outputRange: [0, dx],
    });
    const moveY = openProgress.interpolate({
      inputRange: [0, 1],
      outputRange: [0, dy],
    });
    const bookScale = openProgress.interpolate({
      inputRange: [0, 0.4, 1],
      outputRange: [1, 1.24, 1.48],
    });
    const bookFadeOut = bloomProgress.interpolate({
      inputRange: [0, 0.45, 0.9, 1],
      outputRange: [1, 0.92, 0.12, 0],
    });

    // Backdrop dim behind the rising book
    const backdropOpacity = openProgress.interpolate({
      inputRange: [0, 0.55, 1],
      outputRange: [0, 0.58, 0.72],
    });

    // 3D Hardcover swings outward to the left around the exact left spine hinge
    const coverRotateY = openProgress.interpolate({
      inputRange: [0, 0.16, 0.85, 1],
      outputRange: ['0deg', '-10deg', '-108deg', '-116deg'],
    });
    const coverOpacity = openProgress.interpolate({
      inputRange: [0, 0.68, 0.86, 1],
      outputRange: [1, 1, 0.15, 0],
    });

    // Realistic cast shadow across the inner page as cover lifts away
    const pageShadowOpacity = openProgress.interpolate({
      inputRange: [0, 0.25, 0.72, 1],
      outputRange: [0.55, 0.42, 0.14, 0],
    });

    // Full-bleed viewport page bloom (100% edge-to-edge on both landscape iPad & portrait iPhone)
    const fullPageScale = bloomProgress.interpolate({
      inputRange: [0, 1],
      outputRange: [0.46, 1],
    });
    const fullPageOpacity = bloomProgress.interpolate({
      inputRange: [0, 0.35, 1],
      outputRange: [0, 0.92, 1],
    });

    const coverGradient: [string, string, string] = colors.isDark
      ? [hexToRgba(subAccent, 0.38), hexToRgba(subAccent, 0.16), '#12141E']
      : [hexToRgba(subAccent, 0.24), hexToRgba(subAccent, 0.10), '#FFFFFF'];

    const halfW = rect.width / 2;

    return (
      <Animated.View
        pointerEvents="none"
        style={[styles.overlay, { opacity: overlayOpacity }]}
      >
        {/* Soft dim scrim behind the lifting book */}
        <Animated.View
          style={[
            styles.absFill,
            {
              backgroundColor: colors.isDark ? '#000000' : '#0F172A',
              opacity: backdropOpacity,
            },
          ]}
        />

        {/* Beat 2: Full-Viewport Edge-to-Edge Page Surface (Zero Black Sidebars!) */}
        <Animated.View
          style={[
            styles.absFill,
            {
              backgroundColor: colors.bg,
              opacity: fullPageOpacity,
              transform: [{ scale: fullPageScale }],
            },
          ]}
        >
          <LinearGradient
            colors={[hexToRgba(subAccent, colors.isDark ? 0.16 : 0.11), 'transparent']}
            start={{ x: 0.5, y: 0 }}
            end={{ x: 0.5, y: 0.55 }}
            style={styles.absFill}
          />
        </Animated.View>

        {/* Beat 1: Crisp 3D Book Lifting & Opening at Center */}
        <Animated.View
          style={{
            position: 'absolute',
            left: rect.x,
            top: rect.y,
            width: rect.width,
            height: rect.height,
            opacity: bookFadeOut,
            transform: [
              { translateX: moveX },
              { translateY: moveY },
              { scale: bookScale },
            ],
          }}
        >
          {/* Inner Illuminated Title Page (Clean Editorial Look — Zero Fake Skeleton Bars!) */}
          <View
            style={[
              styles.innerPage,
              {
                backgroundColor: colors.bg,
                borderColor: colors.isDark
                  ? hexToRgba(subAccent, 0.28)
                  : hexToRgba(subAccent, 0.24),
              },
            ]}
          >
            <LinearGradient
              colors={[hexToRgba(subAccent, colors.isDark ? 0.20 : 0.12), 'transparent']}
              start={{ x: 0.2, y: 0 }}
              end={{ x: 0.8, y: 0.85 }}
              style={styles.absFill}
            />

            {/* Clean centered book title page emblem */}
            <View style={styles.titlePageCenter}>
              <View
                style={[
                  styles.titlePageIcon,
                  {
                    backgroundColor: hexToRgba(subAccent, colors.isDark ? 0.20 : 0.14),
                    borderColor: hexToRgba(subAccent, 0.34),
                  },
                ]}
              >
                <Ionicons
                  name={resolveSubjectIonicon(subject.icon) as keyof typeof Ionicons.glyphMap}
                  size={24}
                  color={subAccent}
                />
              </View>
              <Text
                style={[styles.titlePageHeading, { color: colors.text }]}
                numberOfLines={2}
              >
                {subject.name}
              </Text>
              <View
                style={[
                  styles.titlePageRule,
                  { backgroundColor: hexToRgba(subAccent, 0.45) },
                ]}
              />
            </View>

            {/* Realistic inner spine shadow cast by the lifting hardcover */}
            <Animated.View
              pointerEvents="none"
              style={[styles.absFill, { opacity: pageShadowOpacity }]}
            >
              <LinearGradient
                colors={['rgba(0,0,0,0.42)', 'rgba(0,0,0,0.12)', 'transparent']}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 0.65, y: 0.5 }}
                style={styles.absFill}
              />
            </Animated.View>
          </View>

          {/* Swinging 3D Front Hardcover (Pinned to Left Spine, Backface Hidden) */}
          <Animated.View
            style={[
              styles.frontCover,
              {
                backgroundColor: colors.isDark ? '#141724' : '#FAF9F6',
                borderColor: hexToRgba(subAccent, 0.34),
                opacity: coverOpacity,
                backfaceVisibility: 'hidden',
                transform: [
                  { perspective: 1200 },
                  { translateX: -halfW },
                  { rotateY: coverRotateY },
                  { translateX: halfW },
                ],
              },
            ]}
          >
            <LinearGradient
              colors={coverGradient}
              start={{ x: 0.05, y: 0 }}
              end={{ x: 0.92, y: 1 }}
              style={styles.absFill}
            />

            {/* Spine strip & binding crease */}
            <View
              style={[
                styles.spineStrip,
                {
                  backgroundColor: colors.isDark
                    ? 'rgba(0, 0, 0, 0.28)'
                    : 'rgba(15, 23, 42, 0.055)',
                },
              ]}
            />
            <View
              style={[
                styles.spineGrooveLight,
                {
                  backgroundColor: colors.isDark
                    ? 'rgba(255, 255, 255, 0.14)'
                    : 'rgba(255, 255, 255, 0.72)',
                },
              ]}
            />

            <View style={styles.coverContent}>
              <View
                style={[
                  styles.coverIcon,
                  {
                    backgroundColor: hexToRgba(subAccent, colors.isDark ? 0.22 : 0.16),
                    borderColor: hexToRgba(subAccent, 0.34),
                  },
                ]}
              >
                <Ionicons
                  name={resolveSubjectIonicon(subject.icon) as keyof typeof Ionicons.glyphMap}
                  size={19}
                  color={subAccent}
                />
              </View>
              <Text
                style={[styles.coverTitle, { color: colors.text }]}
                numberOfLines={2}
              >
                {subject.name}
              </Text>
            </View>
          </Animated.View>
        </Animated.View>
      </Animated.View>
    );
  }
);

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9990,
    overflow: 'hidden',
  },
  absFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  innerPage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 6,
    borderBottomLeftRadius: 6,
    borderTopRightRadius: 16,
    borderBottomRightRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.32,
    shadowRadius: 28,
    elevation: 12,
  },
  titlePageCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
    gap: 10,
  },
  titlePageIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titlePageHeading: {
    fontSize: 15.5,
    fontWeight: '700',
    textAlign: 'center',
    letterSpacing: -0.3,
  },
  titlePageRule: {
    width: 28,
    height: 3,
    borderRadius: 999,
  },
  frontCover: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderTopLeftRadius: 6,
    borderBottomLeftRadius: 6,
    borderTopRightRadius: 16,
    borderBottomRightRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  spineStrip: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: 15,
  },
  spineGrooveLight: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 15,
    width: 1,
  },
  coverContent: {
    paddingLeft: 25,
    paddingRight: 14,
    paddingTop: 18,
    gap: 12,
  },
  coverIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  coverTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    letterSpacing: -0.35,
  },
});
