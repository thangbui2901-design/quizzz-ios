import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, Easing, StyleSheet } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppColors, softShadow, useResponsive } from '../theme/theme';
import { BrandLogo } from '../components/BrandLogo';
import { BouncePressable, FadeInSlide } from '../components/AnimatedPrimitives';
import { haptics } from '../utils/haptics';

interface OnboardingScreenProps {
  colors: AppColors;
  onFinish: () => void;
}

const FEATURES = [
  {
    icon: 'sparkles-outline' as const,
    title: 'Smart Import & Quét OCR',
    desc: 'Dán hàng trăm câu hỏi hoặc chụp ảnh đề giấy, tự tách A/B/C/D và công thức Toán.',
  },
  {
    icon: 'timer-outline' as const,
    title: 'Luyện tập, Thi thử & KPI',
    desc: 'Đếm ngược ngày thi, tự chia số câu cần ôn mỗi ngày và lưu lại các câu hay sai.',
  },
  {
    icon: 'shield-checkmark-outline' as const,
    title: '100% Riêng tư trên máy',
    desc: 'Không cần tài khoản, không quảng cáo. Chia sẻ QR hoặc sao lưu JSON dễ dàng.',
  },
];

export function OnboardingScreen({ colors, onFinish }: OnboardingScreenProps) {
  const insets = useSafeAreaInsets();
  const { isTablet } = useResponsive();

  // Cartoon Logo Entrance + Playful Idle Bounce
  const logoDropY = useRef(new Animated.Value(-80)).current;
  const logoScaleX = useRef(new Animated.Value(0.7)).current;
  const logoScaleY = useRef(new Animated.Value(1.2)).current;
  const logoTilt = useRef(new Animated.Value(-10)).current;

  // Smooth Exit Transition into Home Screen
  const exitOpacity = useRef(new Animated.Value(1)).current;
  const exitScale = useRef(new Animated.Value(1)).current;
  const exitingRef = useRef(false);

  useEffect(() => {
    const bounceIn = Animated.sequence([
      Animated.parallel([
        Animated.timing(logoDropY, {
          toValue: 6,
          duration: 260,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(logoTilt, { toValue: 5, duration: 260, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.timing(logoScaleX, { toValue: 1.2, duration: 100, useNativeDriver: true }),
        Animated.timing(logoScaleY, { toValue: 0.82, duration: 100, useNativeDriver: true }),
        Animated.timing(logoTilt, { toValue: -6, duration: 100, useNativeDriver: true }),
      ]),
      Animated.parallel([
        Animated.spring(logoDropY, { toValue: 0, speed: 16, bounciness: 14, useNativeDriver: true }),
        Animated.spring(logoScaleX, { toValue: 1, speed: 16, bounciness: 14, useNativeDriver: true }),
        Animated.spring(logoScaleY, { toValue: 1, speed: 16, bounciness: 14, useNativeDriver: true }),
        Animated.spring(logoTilt, { toValue: 0, speed: 14, bounciness: 12, useNativeDriver: true }),
      ]),
    ]);

    // Subtle playful idle bob & tilt loop after landing
    const idleLoop = Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(logoDropY, {
            toValue: -6,
            duration: 1200,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(logoTilt, {
            toValue: 3,
            duration: 1200,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
        Animated.parallel([
          Animated.timing(logoDropY, {
            toValue: 0,
            duration: 1200,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(logoTilt, {
            toValue: -3,
            duration: 1200,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ]),
      ])
    );

    bounceIn.start(({ finished }) => {
      if (finished && !exitingRef.current) idleLoop.start();
    });

    return () => {
      bounceIn.stop();
      idleLoop.stop();
    };
  }, []);

  const handleStart = () => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    haptics.playCorrect();

    Animated.parallel([
      Animated.timing(exitScale, {
        toValue: 1.07,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(exitOpacity, {
        toValue: 0,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      onFinish();
    });
  };

  const tiltDeg = logoTilt.interpolate({
    inputRange: [-15, 15],
    outputRange: ['-15deg', '15deg'],
  });

  return (
    <Animated.View
      style={[
        styles.root,
        {
          backgroundColor: colors.bg,
          paddingTop: insets.top + 24,
          paddingBottom: Math.max(insets.bottom + 24, 32),
          opacity: exitOpacity,
          transform: [{ scale: exitScale }],
        },
      ]}
    >
      <View
        style={[
          styles.sheet,
          isTablet && [
            styles.ipadSheet,
            { backgroundColor: colors.card },
            softShadow(colors.isDark, 'lg'),
          ],
        ]}
      >
        <View style={styles.heroBlock}>
          <Animated.View
            style={{
              transform: [
                { translateY: logoDropY },
                { rotate: tiltDeg },
                { scaleX: logoScaleX },
                { scaleY: logoScaleY },
              ],
            }}
          >
            <BrandLogo size={isTablet ? 104 : 92} withShadow />
          </Animated.View>
          <Text style={[styles.title, { color: colors.text }]}>Chào mừng đến với Quizzz</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Không gian ôn thi trắc nghiệm tối giản, mượt mà cho iPhone và iPad.
          </Text>
        </View>

        <View style={styles.featureList}>
          {FEATURES.map((f, idx) => (
            <FadeInSlide key={f.title} delay={120 + idx * 65}>
              <View
                style={[
                  styles.featureRow,
                  { backgroundColor: isTablet ? colors.cardAlt : colors.card },
                  !isTablet && softShadow(colors.isDark, 'sm'),
                ]}
              >
                <View style={[styles.featureIcon, { backgroundColor: colors.primarySoft }]}>
                  <Ionicons name={f.icon} size={22} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
                    {f.title}
                  </Text>
                  <Text style={{ fontSize: 13, color: colors.textMuted, marginTop: 3, lineHeight: 19 }}>
                    {f.desc}
                  </Text>
                </View>
              </View>
            </FadeInSlide>
          ))}
        </View>

        <FadeInSlide delay={300} style={{ width: '100%' }}>
          <BouncePressable
            onPress={handleStart}
            contentStyle={[styles.ctaBtn, { backgroundColor: colors.primary }]}
          >
            <Text style={styles.ctaText}>Bắt đầu ôn thi</Text>
            <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
          </BouncePressable>
        </FadeInSlide>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 22,
  },
  sheet: {
    width: '100%',
    maxWidth: 460,
    gap: 26,
    alignItems: 'center',
  },
  ipadSheet: {
    maxWidth: 540,
    borderRadius: 34,
    padding: 40,
  },
  heroBlock: { alignItems: 'center', gap: 14 },
  title: { fontSize: 28, fontWeight: '700', textAlign: 'center', letterSpacing: -0.6 },
  subtitle: { fontSize: 14, textAlign: 'center', lineHeight: 21, maxWidth: 340 },
  featureList: { width: '100%', gap: 12 },
  featureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 22,
  },
  featureIcon: { width: 44, height: 44, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  ctaBtn: {
    width: '100%',
    paddingVertical: 16,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  ctaText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});
