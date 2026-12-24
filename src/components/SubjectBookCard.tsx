import React, { useRef } from 'react';
import {
  View,
  Text,
  Pressable,
  Animated,
  Platform,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from './AppIcon';
import { Subject } from '../types';
import {
  AppColors,
  hexToRgba,
  resolveSubjectIonicon,
} from '../theme/theme';
import { AnimatedProgressBar } from './AnimatedPrimitives';
import { SubjectKpiStat } from './ExamCountdownPacer';
import { BookRect } from './BookOpenTransitionOverlay';
import { haptics } from '../utils/haptics';

interface SubjectBookCardProps {
  subject: Subject;
  quizCount: number;
  kpi?: SubjectKpiStat;
  avgScore?: number;
  colors: AppColors;
  compact?: boolean;
  onPress: (rect?: BookRect) => void;
  onPressMenu: () => void;
  onPressSchedule: () => void;
  onPressLaunchKpi: () => void;
}

/**
 * Rich Tactile Subject Card (Zero Borders, Zero Clipping):
 * - Soft ambient color wash + subtle architectural watermark glyph
 * - Multi-layer glossy iOS icon badge with automatic contextual subject icons
 * - Spacious typography & clean mastery progress bar
 */
export const SubjectBookCard = React.memo(function SubjectBookCard({
  subject,
  quizCount,
  kpi,
  colors,
  compact = false,
  onPress,
  onPressMenu,
}: SubjectBookCardProps) {
  const bookRef = useRef<React.ComponentRef<typeof View>>(null);
  const liftY = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const subAccent = subject.color || colors.primary;
  const iconName = resolveSubjectIonicon(
    subject.icon,
    subject.name
  ) as keyof typeof Ionicons.glyphMap;
  const qCount = kpi?.totalQuestions ?? 0;
  const masteredCount = kpi?.masteredCount ?? 0;
  const masteryPct = qCount > 0 ? Math.round((masteredCount / qCount) * 100) : 0;
  const daysLeft = kpi?.daysLeft ?? null;
  const isUpcoming = daysLeft !== null && daysLeft >= 0;

  const animateBook = (targetLift: number, targetScale: number) => {
    Animated.parallel([
      Animated.spring(liftY, {
        toValue: targetLift,
        speed: 30,
        bounciness: 5,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: targetScale,
        speed: 30,
        bounciness: 5,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handlePressBook = () => {
    haptics.playSelect();
    if (bookRef.current && typeof bookRef.current.measureInWindow === 'function') {
      bookRef.current.measureInWindow((x, y, width, height) => {
        if (width > 10 && height > 10) {
          onPress({ x, y, width, height });
        } else {
          onPress();
        }
      });
      return;
    }
    onPress();
  };

  const trackBg = colors.isDark ? 'rgba(255,255,255,0.09)' : 'rgba(118,118,128,0.12)';
  const minCardHeight = compact ? 186 : 204;

  return (
    <Pressable
      onPress={handlePressBook}
      onPressIn={() => animateBook(0, 0.98)}
      onPressOut={() => animateBook(0, 1)}
      onHoverIn={() => {
        if (Platform.OS === 'web') animateBook(-4, 1.012);
      }}
      onHoverOut={() => {
        if (Platform.OS === 'web') animateBook(0, 1);
      }}
      style={Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined}
    >
      <Animated.View
        ref={bookRef}
        collapsable={false}
        style={[
          styles.card,
          {
            minHeight: minCardHeight,
            backgroundColor: colors.card,
            transform: [{ translateY: liftY }, { scale: scaleAnim }],
          },
          Platform.OS === 'web'
            ? ({
                boxShadow: colors.isDark
                  ? '0 8px 24px -6px rgba(0,0,0,0.52)'
                  : '0 8px 24px -8px rgba(15,23,42,0.08), 0 2px 6px rgba(15,23,42,0.03)',
              } as unknown as ViewStyle)
            : {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: colors.isDark ? 0.3 : 0.065,
                shadowRadius: 12,
                elevation: 3,
              },
        ]}
      >
        {/* Subtle Ambient Diagonal Color Wash */}
        <LinearGradient
          pointerEvents="none"
          colors={[
            hexToRgba(subAccent, colors.isDark ? 0.14 : 0.08),
            hexToRgba(subAccent, 0),
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 0.9, y: 0.85 }}
          style={styles.ambientWash}
        />

        {/* Giant Architectural Watermark Glyph in Bottom-Right */}
        <View pointerEvents="none" style={styles.watermarkWrap}>
          <Ionicons
            name={iconName}
            size={84}
            color={hexToRgba(subAccent, colors.isDark ? 0.08 : 0.065)}
          />
        </View>

        {/* Top Row: Glossy Layered Squircle Icon + Menu */}
        <View style={styles.topRow}>
          <View
            style={[
              styles.iosSquircleShadow,
              Platform.OS === 'web'
                ? ({
                    boxShadow: `0 8px 18px -5px ${hexToRgba(subAccent, 0.52)}`,
                  } as unknown as ViewStyle)
                : {
                    shadowColor: subAccent,
                    shadowOffset: { width: 0, height: 5 },
                    shadowOpacity: 0.34,
                    shadowRadius: 10,
                    elevation: 4,
                  },
            ]}
          >
            <LinearGradient
              colors={[hexToRgba(subAccent, 0.82), subAccent]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.iosSquircle}
            >
              <View style={styles.squircleInnerGloss} />
              <Ionicons name={iconName} size={22} color="#FFFFFF" />
            </LinearGradient>
          </View>

          <Pressable
            hitSlop={10}
            onPress={e => {
              e?.stopPropagation?.();
              haptics.playSelect();
              onPressMenu();
            }}
            style={({ pressed }) => [
              styles.menuBtn,
              {
                backgroundColor: colors.isDark
                  ? 'rgba(255,255,255,0.06)'
                  : 'rgba(15,23,42,0.045)',
                opacity: pressed ? 0.55 : 0.85,
              },
              Platform.OS === 'web'
                ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                : undefined,
            ]}
          >
            <Ionicons name="ellipsis-horizontal" size={16} color={colors.textSecondary} />
          </Pressable>
        </View>

        {/* Middle: Crisp Non-Clipping Title + Clean Subtitle */}
        <View style={styles.titleBlock}>
          <Text
            style={[
              styles.title,
              {
                color: colors.text,
                fontSize: compact ? 17.5 : 19,
                lineHeight: compact ? 23 : 25,
              },
            ]}
            numberOfLines={2}
          >
            {subject.name}
          </Text>
          <Text
            style={{
              fontSize: 13,
              fontWeight: '500',
              color: colors.textSecondary,
              fontVariant: ['tabular-nums'],
            }}
            numberOfLines={1}
          >
            {quizCount} bộ đề · {qCount} câu
            {isUpcoming
              ? daysLeft === 0
                ? ' · Thi hôm nay'
                : ` · Còn ${daysLeft}d`
              : ''}
          </Text>
        </View>

        {/* Bottom: Clean Progress Bar + Mastery % */}
        <View style={styles.progressRow}>
          <View style={{ flex: 1 }}>
            <AnimatedProgressBar
              percent={masteryPct}
              fillColor={masteryPct >= 80 ? colors.success : subAccent}
              trackColor={trackBg}
              height={5.5}
            />
          </View>
          <Text
            style={{
              fontSize: 12,
              fontWeight: '700',
              color: masteryPct >= 80 ? colors.success : colors.textMuted,
              fontVariant: ['tabular-nums'],
              minWidth: 32,
              textAlign: 'right',
            }}
          >
            {masteryPct}%
          </Text>
        </View>
      </Animated.View>
    </Pressable>
  );
});

export function AddSubjectBookGhost({
  colors,
  compact = false,
  onPress,
}: {
  colors: AppColors;
  compact?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={() => {
        haptics.playSelect();
        onPress();
      }}
      style={({ pressed }) => [
        styles.ghostCard,
        {
          minHeight: compact ? 186 : 204,
          backgroundColor: colors.isDark ? 'rgba(255,255,255,0.045)' : 'rgba(255,255,255,0.65)',
          opacity: pressed ? 0.72 : 1,
        },
        Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
      ]}
    >
      <View style={[styles.ghostPlusCircle, { backgroundColor: colors.primarySoft }]}>
        <Ionicons name="add" size={24} color={colors.primary} />
      </View>
      <Text style={{ fontSize: 15, fontWeight: '600', color: colors.textSecondary }}>
        Thêm môn học
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    padding: 20,
    justifyContent: 'space-between',
    gap: 14,
    overflow: 'hidden',
    position: 'relative',
  },
  ambientWash: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 110,
  },
  watermarkWrap: {
    position: 'absolute',
    right: -12,
    bottom: -14,
    transform: [{ rotate: '-12deg' }],
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  iosSquircleShadow: {
    borderRadius: 15,
  },
  iosSquircle: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  squircleInnerGloss: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: '46%',
    backgroundColor: 'rgba(255,255,255,0.18)',
  },
  menuBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    gap: 6,
  },
  title: {
    fontWeight: '700',
    letterSpacing: -0.35,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  ghostCard: {
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 20,
  },
  ghostPlusCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
