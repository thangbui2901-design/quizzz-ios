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
import Svg, { Path } from 'react-native-svg';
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
import { formatDateVi } from '../utils/parser';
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
 * Modern Minimalist Apple Books × GoodNotes Hardcover Notebook Card:
 * - Asymmetric bound book corners (6px spine left, 16px page-turn right)
 * - Tactile left spine crease + stacked paper page edge on the right
 * - Notched swallowtail silk bookmark ribbon for exam countdown
 * - Frosted paper belly-band at the bottom for mastery + 1-tap KPI launch
 * - 100% GPU native-driver lift & gentle tilt on press/hover
 */
export const SubjectBookCard = React.memo(function SubjectBookCard({
  subject,
  quizCount,
  kpi,
  avgScore,
  colors,
  compact = false,
  onPress,
  onPressMenu,
  onPressSchedule,
  onPressLaunchKpi,
}: SubjectBookCardProps) {
  const bookRef = useRef<React.ComponentRef<typeof View>>(null);
  const liftY = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const tiltAnim = useRef(new Animated.Value(0)).current;

  const subAccent = subject.color || colors.primary;
  const qCount = kpi?.totalQuestions ?? 0;
  const masteredCount = kpi?.masteredCount ?? 0;
  const masteryPct = qCount > 0 ? Math.round((masteredCount / qCount) * 100) : 0;
  const daysLeft = kpi?.daysLeft ?? null;
  const isPast = daysLeft !== null && daysLeft < 0;
  const isUpcoming = daysLeft !== null && daysLeft >= 0;
  const isUrgent = isUpcoming && daysLeft <= 3;
  const dailyKpi = kpi?.dailyKpi ?? 0;
  const todayPracticedCount = kpi?.todayPracticedCount ?? 0;
  const kpiDoneToday = dailyKpi > 0 && todayPracticedCount >= dailyKpi;

  const animateBook = (targetLift: number, targetScale: number, targetTilt: number) => {
    Animated.parallel([
      Animated.spring(liftY, {
        toValue: targetLift,
        speed: 26,
        bounciness: 6,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: targetScale,
        speed: 26,
        bounciness: 6,
        useNativeDriver: true,
      }),
      Animated.spring(tiltAnim, {
        toValue: targetTilt,
        speed: 26,
        bounciness: 5,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const rotateInterpolated = tiltAnim.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ['-1.4deg', '0deg', '1.4deg'],
  });

  // Cover gradient tailored to OLED Dark velvet, Warm Cream editorial linen, & Lavender Light
  const coverGradient: [string, string, string] = colors.isDark
    ? [
        hexToRgba(subAccent, 0.36),
        hexToRgba(subAccent, 0.15),
        '#12141E',
      ]
    : colors.isWarm
    ? [
        hexToRgba(subAccent, 0.26),
        hexToRgba(subAccent, 0.11),
        '#FFFEFB',
      ]
    : [
        hexToRgba(subAccent, 0.24),
        hexToRgba(subAccent, 0.10),
        '#FFFFFF',
      ];

  const ribbonColor = isPast
    ? colors.isDark
      ? '#475569'
      : '#94A3B8'
    : isUrgent
    ? '#EF4444'
    : subAccent;

  const ribbonLabel =
    daysLeft === null
      ? ''
      : isPast
      ? 'Đã thi'
      : daysLeft === 0
      ? 'H.nay'
      : `${daysLeft}d`;

  const bookHeight = compact ? 228 : 264;
  const ringTrack = colors.isDark ? 'rgba(255,255,255,0.10)' : 'rgba(15,23,42,0.08)';
  const subtlePillBg = colors.isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.06)';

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

  return (
    <Pressable
      onPress={handlePressBook}
      onPressIn={() => animateBook(-3, 0.975, -0.45)}
      onPressOut={() => animateBook(0, 1, 0)}
      onHoverIn={() => {
        if (Platform.OS === 'web') animateBook(-6, 1.018, -0.75);
      }}
      onHoverOut={() => {
        if (Platform.OS === 'web') animateBook(0, 1, 0);
      }}
      style={Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined}
    >
      <Animated.View
        ref={bookRef}
        collapsable={false}
        style={[
          styles.bookOuter,
          {
            height: bookHeight,
            transform: [
              { translateY: liftY },
              { scale: scaleAnim },
              { rotate: rotateInterpolated },
            ],
          },
        ]}
      >
        {/* Soft Shelf Floor Shadow directly under book */}
        <View
          pointerEvents="none"
          style={[
            styles.shelfShadow,
            {
              backgroundColor: colors.isDark
                ? hexToRgba(subAccent, 0.18)
                : 'rgba(15, 23, 42, 0.12)',
            },
          ]}
        />

        {/* Stacked Paper Pages Edge on the right side for 3D book thickness */}
        <View
          pointerEvents="none"
          style={[
            styles.pageStack,
            {
              backgroundColor: colors.isDark
                ? '#232635'
                : colors.isWarm
                ? '#F1E9DC'
                : '#EFECE6',
              borderColor: colors.isDark
                ? 'rgba(255,255,255,0.12)'
                : colors.isWarm
                ? 'rgba(110, 88, 62, 0.22)'
                : 'rgba(15,23,42,0.12)',
            },
          ]}
        >
          <View
            style={[
              styles.pageLine,
              {
                backgroundColor: colors.isDark
                  ? 'rgba(255,255,255,0.08)'
                  : 'rgba(15,23,42,0.08)',
              },
            ]}
          />
          <View
            style={[
              styles.pageLine,
              {
                backgroundColor: colors.isDark
                  ? 'rgba(255,255,255,0.05)'
                  : 'rgba(15,23,42,0.06)',
              },
            ]}
          />
        </View>

        {/* Main Hardcover Shell */}
        <View
          style={[
            styles.coverShell,
            {
              backgroundColor: colors.isDark ? '#141724' : '#FAF9F6',
              borderColor: colors.isDark
                ? hexToRgba(subAccent, 0.30)
                : hexToRgba(subAccent, 0.28),
              shadowColor: colors.isDark ? '#000000' : '#0F172A',
            },
          ]}
        >
          <LinearGradient
            colors={coverGradient}
            start={{ x: 0.05, y: 0 }}
            end={{ x: 0.92, y: 1 }}
            style={styles.absFill}
          />

          {/* Top Specular Edge Highlight */}
          <View
            pointerEvents="none"
            style={[
              styles.topSheen,
              {
                backgroundColor: colors.isDark
                  ? 'rgba(255, 255, 255, 0.14)'
                  : 'rgba(255, 255, 255, 0.85)',
              },
            ]}
          />

          {/* Left Book Spine Strip + Binding Crease Groove */}
          <View
            pointerEvents="none"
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
            pointerEvents="none"
            style={[
              styles.spineGrooveDark,
              {
                backgroundColor: colors.isDark
                  ? 'rgba(0, 0, 0, 0.45)'
                  : 'rgba(15, 23, 42, 0.11)',
              },
            ]}
          />
          <View
            pointerEvents="none"
            style={[
              styles.spineGrooveLight,
              {
                backgroundColor: colors.isDark
                  ? 'rgba(255, 255, 255, 0.14)'
                  : 'rgba(255, 255, 255, 0.72)',
              },
            ]}
          />

          {/* Notched Silk Bookmark Ribbon hanging from top edge */}
          {daysLeft !== null && (
            <Pressable
              hitSlop={6}
              onPress={e => {
                e?.stopPropagation?.();
                onPressSchedule();
              }}
              style={[
                styles.bookmarkWrap,
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
              ]}
            >
              <Svg width={44} height={32} viewBox="0 0 44 32" style={styles.absFill}>
                <Path
                  d="M 0 0 L 44 0 L 44 31 L 22 23.5 L 0 31 Z"
                  fill={ribbonColor}
                />
              </Svg>
              <Text style={styles.bookmarkText} numberOfLines={1}>
                {ribbonLabel}
              </Text>
            </Pressable>
          )}

          {/* Upper Editorial Book Cover Content */}
          <View style={[styles.coverUpper, compact && { paddingTop: 14, paddingRight: 10 }]}>
            <View style={styles.coverTopRow}>
              <View
                style={[
                  styles.embossedIcon,
                  {
                    width: compact ? 36 : 42,
                    height: compact ? 36 : 42,
                    borderRadius: compact ? 11 : 13,
                    backgroundColor: colors.isDark
                      ? 'rgba(255, 255, 255, 0.08)'
                      : 'rgba(255, 255, 255, 0.78)',
                    borderWidth: 0,
                  },
                ]}
              >
                <Ionicons
                  name={resolveSubjectIonicon(subject.icon) as keyof typeof Ionicons.glyphMap}
                  size={compact ? 19 : 22}
                  color={subAccent}
                />
              </View>

              <Pressable
                hitSlop={8}
                onPress={e => {
                  e?.stopPropagation?.();
                  onPressMenu();
                }}
                style={({ pressed }) => [
                  styles.menuBtn,
                  {
                    backgroundColor: subtlePillBg,
                    opacity: pressed ? 0.65 : 1,
                  },
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                    : undefined,
                ]}
              >
                <Ionicons name="ellipsis-horizontal" size={14} color={colors.textSecondary} />
              </Pressable>
            </View>

            <View style={{ gap: 4, marginTop: compact ? 10 : 14 }}>
              <Text
                style={[
                  styles.bookTitle,
                  {
                    color: colors.text,
                    fontSize: compact ? 15 : 17.5,
                    lineHeight: compact ? 19.5 : 22.5,
                  },
                ]}
                numberOfLines={2}
              >
                {subject.name}
              </Text>
              <Text
                style={[styles.bookMeta, { color: colors.textSecondary }]}
                numberOfLines={1}
              >
                {quizCount} bộ đề · {qCount} câu
                {avgScore !== undefined && !compact ? ` · TB ${avgScore}đ` : ''}
              </Text>
            </View>
          </View>

          {/* Lower Paper Belly-Band (Mastery Bar + Inline KPI Action) */}
          <View
            style={[
              styles.bellyBand,
              compact && { paddingHorizontal: 10, paddingVertical: 10, gap: 8 },
              {
                backgroundColor: colors.isDark
                  ? 'rgba(8, 10, 18, 0.64)'
                  : 'rgba(255, 255, 255, 0.84)',
                borderTopColor: colors.isDark
                  ? 'rgba(255, 255, 255, 0.10)'
                  : 'rgba(15, 23, 42, 0.08)',
              },
            ]}
          >
            <View style={{ gap: 5 }}>
              <View style={styles.spaceBetween}>
                <Text
                  style={{
                    fontSize: compact ? 10.5 : 11,
                    fontWeight: '500',
                    color: colors.textMuted,
                  }}
                  numberOfLines={1}
                >
                  Thuộc {masteredCount}/{qCount}
                </Text>
                <Text
                  style={{
                    fontSize: compact ? 11 : 11.5,
                    fontWeight: '700',
                    color: subAccent,
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {masteryPct}%
                </Text>
              </View>
              <AnimatedProgressBar
                percent={masteryPct}
                fillColor={subAccent}
                trackColor={ringTrack}
                height={4.5}
              />
            </View>

            {/* Compact KPI / Schedule Action Strip inside the Belly-Band */}
            <View style={styles.spaceBetween}>
              {isUpcoming && qCount > 0 ? (
                <>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text
                      style={{
                        fontSize: compact ? 10.5 : 11.5,
                        fontWeight: '700',
                        color: kpiDoneToday ? colors.success : colors.text,
                        fontVariant: ['tabular-nums'],
                      }}
                      numberOfLines={1}
                    >
                      KPI {todayPracticedCount}/{dailyKpi}
                    </Text>
                  </View>
                  <Pressable
                    hitSlop={5}
                    onPress={e => {
                      e?.stopPropagation?.();
                      haptics.playSelect();
                      onPressLaunchKpi();
                    }}
                    style={({ pressed }) => [
                      styles.kpiActionPill,
                      {
                        backgroundColor: kpiDoneToday
                          ? colors.successSoft
                          : hexToRgba(subAccent, colors.isDark ? 0.24 : 0.16),
                        opacity: pressed ? 0.72 : 1,
                      },
                      Platform.OS === 'web'
                        ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                        : undefined,
                    ]}
                  >
                    <Ionicons
                      name={kpiDoneToday ? 'checkmark' : 'play'}
                      size={10}
                      color={kpiDoneToday ? colors.success : subAccent}
                    />
                    <Text
                      style={{
                        fontSize: compact ? 11 : 11.5,
                        fontWeight: '700',
                        color: kpiDoneToday ? colors.success : subAccent,
                      }}
                    >
                      {kpiDoneToday ? 'Xong' : 'Ôn KPI'}
                    </Text>
                  </Pressable>
                </>
              ) : isPast ? (
                <>
                  <Text
                    style={{ fontSize: 11, color: colors.textMuted, flex: 1 }}
                    numberOfLines={1}
                  >
                    {formatDateVi(subject.examDate!)}
                  </Text>
                  <Pressable
                    hitSlop={5}
                    onPress={e => {
                      e?.stopPropagation?.();
                      haptics.playSelect();
                      if (qCount > 0) onPressLaunchKpi();
                      else onPressSchedule();
                    }}
                    style={({ pressed }) => [
                      styles.kpiActionPill,
                      {
                        backgroundColor: subtlePillBg,
                        opacity: pressed ? 0.72 : 1,
                      },
                      Platform.OS === 'web'
                        ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                        : undefined,
                    ]}
                  >
                    <Ionicons name="refresh-outline" size={11} color={colors.textSecondary} />
                    <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textSecondary }}>
                      Ôn lại
                    </Text>
                  </Pressable>
                </>
              ) : (
                <>
                  <Text
                    style={{ fontSize: 11, color: colors.textMuted, flex: 1 }}
                    numberOfLines={1}
                  >
                    Chưa có lịch
                  </Text>
                  <Pressable
                    hitSlop={5}
                    onPress={e => {
                      e?.stopPropagation?.();
                      onPressSchedule();
                    }}
                    style={({ pressed }) => [
                      styles.kpiActionPill,
                      {
                        backgroundColor: subtlePillBg,
                        opacity: pressed ? 0.72 : 1,
                      },
                      Platform.OS === 'web'
                        ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                        : undefined,
                    ]}
                  >
                    <Ionicons name="calendar-outline" size={11} color={colors.primary} />
                    <Text style={{ fontSize: 11, fontWeight: '600', color: colors.primary }}>
                      Gắn lịch
                    </Text>
                  </Pressable>
                </>
              )}
            </View>
          </View>
        </View>
      </Animated.View>
    </Pressable>
  );
});

/**
 * Matching Ghost Hardcover Notebook ("+ Thêm môn") to keep the bookshelf balanced.
 */
export const AddSubjectBookGhost = React.memo(function AddSubjectBookGhost({
  colors,
  compact = false,
  onPress,
}: {
  colors: AppColors;
  compact?: boolean;
  onPress: () => void;
}) {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const bookHeight = compact ? 228 : 264;

  const animate = (to: number) => {
    Animated.spring(scaleAnim, {
      toValue: to,
      speed: 28,
      bounciness: 5,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Pressable
      onPress={() => {
        haptics.playSelect();
        onPress();
      }}
      onPressIn={() => animate(0.97)}
      onPressOut={() => animate(1)}
      onHoverIn={() => {
        if (Platform.OS === 'web') animate(1.015);
      }}
      onHoverOut={() => {
        if (Platform.OS === 'web') animate(1);
      }}
      style={Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined}
    >
      <Animated.View
        style={[
          styles.ghostBook,
          {
            height: bookHeight,
            backgroundColor: colors.isDark
              ? 'rgba(255, 255, 255, 0.025)'
              : 'rgba(15, 23, 42, 0.025)',
            borderColor: colors.isDark
              ? 'rgba(255, 255, 255, 0.14)'
              : 'rgba(15, 23, 42, 0.15)',
            transform: [{ scale: scaleAnim }],
          },
        ]}
      >
        <View
          pointerEvents="none"
          style={[
            styles.spineGrooveLight,
            {
              backgroundColor: colors.isDark
                ? 'rgba(255, 255, 255, 0.08)'
                : 'rgba(15, 23, 42, 0.08)',
            },
          ]}
        />
        <View
          style={[
            styles.ghostPlusCircle,
            { backgroundColor: colors.primarySoft },
          ]}
        >
          <Ionicons name="add" size={22} color={colors.primary} />
        </View>
        <Text
          style={{
            fontSize: compact ? 13 : 14,
            fontWeight: '600',
            color: colors.textSecondary,
          }}
        >
          Thêm môn mới
        </Text>
        <Text
          style={{
            fontSize: 11.5,
            color: colors.textMuted,
            textAlign: 'center',
            paddingHorizontal: 14,
          }}
        >
          Tạo sổ ôn thi mới
        </Text>
      </Animated.View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  bookOuter: {
    position: 'relative',
    paddingRight: 5,
    paddingBottom: 6,
  },
  absFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  shelfShadow: {
    position: 'absolute',
    left: 12,
    right: 14,
    bottom: 0,
    height: 10,
    borderRadius: 999,
  },
  pageStack: {
    position: 'absolute',
    top: 7,
    bottom: 13,
    right: 0,
    width: 12,
    borderTopRightRadius: 11,
    borderBottomRightRadius: 11,
    borderWidth: 1,
    borderLeftWidth: 0,
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingRight: 2.5,
    gap: 2,
    overflow: 'hidden',
  },
  pageLine: {
    width: 1,
    height: '100%',
  },
  coverShell: {
    flex: 1,
    borderTopLeftRadius: 6,
    borderBottomLeftRadius: 6,
    borderTopRightRadius: 16,
    borderBottomRightRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
    justifyContent: 'space-between',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.24,
    shadowRadius: 16,
    elevation: 6,
  },
  topSheen: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 1,
  },
  spineStrip: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: 15,
  },
  spineGrooveDark: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 14,
    width: 1,
  },
  spineGrooveLight: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 15,
    width: 1,
  },
  bookmarkWrap: {
    position: 'absolute',
    top: 0,
    right: 44,
    width: 44,
    height: 32,
    alignItems: 'center',
    paddingTop: 5,
    zIndex: 5,
  },
  bookmarkText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  coverUpper: {
    flex: 1,
    paddingLeft: 25,
    paddingRight: 13,
    paddingTop: 16,
    paddingBottom: 10,
  },
  coverTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  embossedIcon: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookTitle: {
    fontWeight: '700',
    letterSpacing: -0.35,
  },
  bookMeta: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  bellyBand: {
    marginLeft: 15,
    paddingHorizontal: 13,
    paddingVertical: 11,
    gap: 9,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  spaceBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  kpiActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    height: 25,
    borderRadius: 999,
  },
  ghostBook: {
    marginRight: 5,
    marginBottom: 6,
    borderTopLeftRadius: 6,
    borderBottomLeftRadius: 6,
    borderTopRightRadius: 16,
    borderBottomRightRadius: 16,
    borderWidth: 1.25,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingLeft: 14,
  },
  ghostPlusCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
