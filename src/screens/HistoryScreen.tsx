import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Platform,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import Svg, {
  Defs,
  LinearGradient as SvgLinearGradient,
  Stop,
  Path,
  Circle,
  Line,
} from 'react-native-svg';
import Ionicons from '../components/AppIcon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QuizAttempt, Subject, Quiz, Question } from '../types';
import {
  AppColors,
  EDITORIAL_SERIF,
  TYPO,
  hexToRgba,
  resolveSubjectIonicon,
  softShadow,
  useResponsive,
} from '../theme/theme';
import {
  AnimatedProgressBar,
  SlidingSegmentedControl,
  FadeInSlide,
  CountUpText,
  GrowingChartBar,
} from '../components/AnimatedPrimitives';
import { SpotlightCard } from '../components/LuxuryPrimitives';
import { AppTopBar } from '../components/AppTopBar';
import { ActionSheetModal } from '../components/ActionSheetModal';
import { StudyHeatmapCard, TagWeaknessCard } from '../components/StudyAnalyticsWidgets';
import {
  formatDuration,
  getTodayDateKey,
  dateKeyFromTimestamp,
} from '../utils/parser';
import { haptics } from '../utils/haptics';

interface HistoryScreenProps {
  attempts: QuizAttempt[];
  subjects: Subject[];
  quizzes: Quiz[];
  colors: AppColors;
  onReviewAttempt: (attempt: QuizAttempt) => void;
  onDeleteAttempt: (attemptId: string) => Promise<void>;
  onSelectSubject?: (subjectId: string) => void;
  onPracticeTag?: (tag: string, questions: Question[]) => void;
  onOpenSpotlight: () => void;
  onToggleThemeRipple: (origin?: { x?: number; y?: number }) => void;
  onOpenScanQR: () => void;
}

function formatDayGroupHeading(dateKey: string, todayKey: string): string {
  if (dateKey === todayKey) return 'Hôm nay';
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const yKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, '0')}-${String(
    yesterday.getDate()
  ).padStart(2, '0')}`;
  if (dateKey === yKey) return 'Hôm qua';
  const [y, m, d] = dateKey.split('-');
  return `${d}/${m}/${y}`;
}

function formatTotalStudyTime(totalSec: number): string {
  if (totalSec <= 0) return '0p';
  const hours = Math.floor(totalSec / 3600);
  const mins = Math.max(1, Math.round((totalSec % 3600) / 60));
  if (hours > 0) return `${hours}g ${mins}p`;
  return `${mins}p`;
}

/**
 * Apple Stocks / Health-inspired Score Trajectory SVG Area Chart
 */
function ScoreTrendChart({
  attempts,
  colors,
}: {
  attempts: QuizAttempt[];
  colors: AppColors;
}) {
  const [chartWidth, setChartWidth] = useState(320);
  const chartHeight = 112;
  const padX = 14;
  const padTop = 12;
  const padBottom = 16;

  // Take up to 12 most recent attempts in chronological order (left -> right)
  const points = useMemo(() => {
    const recent = [...attempts]
      .sort((a, b) => a.createdAt - b.createdAt)
      .slice(-12);
    return recent;
  }, [attempts]);

  if (points.length === 0) {
    return (
      <View style={styles.emptyChartBox}>
        <Ionicons name="analytics-outline" size={22} color={colors.textMuted} />
        <Text style={{ fontSize: 12, color: colors.textMuted }}>
          Làm ít nhất 1 bài để vẽ biểu đồ điểm số
        </Text>
      </View>
    );
  }

  const innerW = Math.max(60, chartWidth - padX * 2);
  const innerH = chartHeight - padTop - padBottom;

  const coords = points.map((att, idx) => {
    const x =
      points.length === 1
        ? padX + innerW / 2
        : padX + (idx / (points.length - 1)) * innerW;
    const clampedScore = Math.max(0, Math.min(10, att.scoreTenScale));
    const y = padTop + innerH - (clampedScore / 10) * innerH;
    const dotColor =
      att.accuracyPercent >= 80
        ? colors.success
        : att.accuracyPercent >= 50
        ? colors.warning
        : colors.danger;
    return { x, y, score: clampedScore, dotColor, id: att.id };
  });

  // Smooth cubic bezier SVG path
  let linePath = `M ${coords[0].x} ${coords[0].y}`;
  for (let i = 1; i < coords.length; i++) {
    const prev = coords[i - 1];
    const curr = coords[i];
    const midX = (prev.x + curr.x) / 2;
    linePath += ` C ${midX} ${prev.y}, ${midX} ${curr.y}, ${curr.x} ${curr.y}`;
  }

  const areaPath =
    coords.length > 1
      ? `${linePath} L ${coords[coords.length - 1].x} ${padTop + innerH} L ${coords[0].x} ${
          padTop + innerH
        } Z`
      : '';

  const gridLineColor = colors.isDark ? 'rgba(255,255,255,0.07)' : 'rgba(15,23,42,0.07)';

  return (
    <View
      style={{ width: '100%', height: chartHeight }}
      onLayout={e => {
        const w = e.nativeEvent.layout.width;
        if (w > 40) setChartWidth(w);
      }}
    >
      <Svg width={chartWidth} height={chartHeight}>
        <Defs>
          <SvgLinearGradient id="scoreAreaGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor={colors.primary} stopOpacity="0.34" />
            <Stop offset="100%" stopColor={colors.primary} stopOpacity="0.0" />
          </SvgLinearGradient>
        </Defs>

        {/* Subtle reference lines at 10, 5, 0 */}
        {[0, 0.5, 1].map((ratio, idx) => {
          const y = padTop + innerH * ratio;
          return (
            <Line
              key={idx}
              x1={padX}
              y1={y}
              x2={chartWidth - padX}
              y2={y}
              stroke={gridLineColor}
              strokeWidth="1"
              strokeDasharray={idx === 1 ? '3 4' : undefined}
            />
          );
        })}

        {areaPath ? <Path d={areaPath} fill="url(#scoreAreaGrad)" /> : null}
        {coords.length > 1 ? (
          <Path
            d={linePath}
            fill="none"
            stroke={colors.primary}
            strokeWidth="2.5"
            strokeLinecap="round"
          />
        ) : null}

        {coords.map((pt, idx) => (
          <React.Fragment key={pt.id}>
            <Circle
              cx={pt.x}
              cy={pt.y}
              r={idx === coords.length - 1 ? 6 : 4}
              fill={colors.card}
              stroke={pt.dotColor}
              strokeWidth={idx === coords.length - 1 ? 2.5 : 2}
            />
          </React.Fragment>
        ))}
      </Svg>

      {/* Subtle Y-axis labels */}
      <Text style={[styles.chartYLabel, { top: padTop - 6, color: colors.textMuted }]}>10</Text>
      <Text style={[styles.chartYLabel, { top: padTop + innerH * 0.5 - 6, color: colors.textMuted }]}>
        5
      </Text>
    </View>
  );
}

/**
 * Tab 4 — Apple Health / Fitness Analytics Studio + Chronological Timeline Journal
 */
export function HistoryScreen({
  attempts,
  subjects,
  quizzes,
  colors,
  onReviewAttempt,
  onDeleteAttempt,
  onSelectSubject,
  onPracticeTag,
  onOpenSpotlight,
  onToggleThemeRipple,
  onOpenScanQR,
}: HistoryScreenProps) {
  const { isTablet, width: viewportWidth } = useResponsive();
  const hasDesktopSidebar = viewportWidth >= 960;
  const insets = useSafeAreaInsets();
  const [subTab, setSubTab] = useState<'overview' | 'timeline' | 'subjects'>('overview');
  const [confirmDeleteAttempt, setConfirmDeleteAttempt] = useState<QuizAttempt | null>(null);

  const todayKey = useMemo(() => getTodayDateKey(), []);

  const summary = useMemo(() => {
    const sortedDesc = [...attempts].sort((a, b) => b.createdAt - a.createdAt);
    const totalAttempts = sortedDesc.length;
    const avgScoreNum =
      totalAttempts > 0
        ? sortedDesc.reduce((s, a) => s + a.scoreTenScale, 0) / totalAttempts
        : 0;
    const avgScore = totalAttempts > 0 ? avgScoreNum.toFixed(1) : '—';
    const avgAcc =
      totalAttempts > 0
        ? Math.round(sortedDesc.reduce((s, a) => s + a.accuracyPercent, 0) / totalAttempts)
        : 0;
    const totalCorrect = sortedDesc.reduce((s, a) => s + a.correctCount, 0);
    const totalDurationSec = sortedDesc.reduce((s, a) => s + (a.durationSeconds || 0), 0);

    // Recent trend delta (last 5 vs previous 5)
    let trendDelta: number | null = null;
    if (sortedDesc.length >= 4) {
      const recentSlice = sortedDesc.slice(0, Math.min(5, Math.floor(sortedDesc.length / 2)));
      const prevSlice = sortedDesc.slice(recentSlice.length, recentSlice.length * 2);
      const recentAvg =
        recentSlice.reduce((s, a) => s + a.accuracyPercent, 0) / recentSlice.length;
      const prevAvg = prevSlice.reduce((s, a) => s + a.accuracyPercent, 0) / prevSlice.length;
      trendDelta = Math.round(recentAvg - prevAvg);
    }

    return {
      sortedDesc,
      totalAttempts,
      avgScore,
      avgScoreNum,
      avgAcc,
      totalCorrect,
      totalDurationSec,
      trendDelta,
    };
  }, [attempts]);

  // Group attempts chronologically by date for the vertical timeline rail
  const groupedTimeline = useMemo(() => {
    const groups: { dateKey: string; label: string; items: QuizAttempt[] }[] = [];
    const map = new Map<string, QuizAttempt[]>();

    summary.sortedDesc.forEach(att => {
      const k = dateKeyFromTimestamp(att.createdAt);
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(att);
    });

    map.forEach((items, dateKey) => {
      groups.push({
        dateKey,
        label: formatDayGroupHeading(dateKey, todayKey),
        items,
      });
    });

    return groups;
  }, [summary.sortedDesc, todayKey]);

  const subjectMastery = useMemo(() => {
    return subjects
      .map(sub => {
        const subQuizzes = quizzes.filter(q => q.subjectId === sub.id);
        const totalQ = subQuizzes.reduce((s, q) => s + q.questions.length, 0);
        const masteredQ = subQuizzes.reduce(
          (s, q) => s + q.questions.filter(item => (item.correctStreak || 0) >= 1).length,
          0
        );
        const subAttempts = attempts.filter(a => a.subjectId === sub.id);
        const avgAcc =
          subAttempts.length > 0
            ? Math.round(subAttempts.reduce((s, a) => s + a.accuracyPercent, 0) / subAttempts.length)
            : 0;
        const avgScore =
          subAttempts.length > 0
            ? Number(
                (
                  subAttempts.reduce((s, a) => s + a.scoreTenScale, 0) / subAttempts.length
                ).toFixed(1)
              )
            : null;
        const pct = totalQ > 0 ? Math.round((masteredQ / totalQ) * 100) : 0;
        return {
          ...sub,
          totalQ,
          masteredQ,
          pct,
          avgAcc,
          avgScore,
          attemptCount: subAttempts.length,
        };
      })
      .sort((a, b) => b.pct - a.pct || b.avgAcc - a.avgAcc);
  }, [subjects, quizzes, attempts]);

  const topRimHighlight = colors.isDark
    ? 'rgba(255, 255, 255, 0.11)'
    : 'rgba(255, 255, 255, 0.85)';
  const subtlePillBg = colors.isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.05)';
  const trackBg = colors.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)';

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: 'transparent' }}
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={[
        styles.container,
        {
          paddingTop: insets.top + (hasDesktopSidebar ? 26 : 14),
          paddingBottom: hasDesktopSidebar ? 52 : Math.max(insets.bottom + 116, 134),
          paddingHorizontal: isTablet ? 40 : 18,
          maxWidth: 1120,
          alignSelf: 'center',
          width: '100%',
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Bar + Editorial Title */}
      <View style={styles.headerBlock}>
        {!hasDesktopSidebar && (
          <AppTopBar
            colors={colors}
            onOpenSpotlight={onOpenSpotlight}
            onToggleThemeRipple={onToggleThemeRipple}
            onOpenScanQR={onOpenScanQR}
          />
        )}

        <View style={[styles.titleRow, !isTablet && { flexDirection: 'column', alignItems: 'flex-start' }]}>
          <Text style={[styles.greetingTitle, { color: colors.text }]}>
            Thống kê
          </Text>

          <SlidingSegmentedControl
            options={[
              { id: 'overview' as const, label: 'Tổng quan' },
              { id: 'timeline' as const, label: `Nhật ký (${attempts.length})` },
              { id: 'subjects' as const, label: 'Theo môn' },
            ]}
            value={subTab}
            onChange={setSubTab}
            trackBg={colors.cardAlt}
            activeBg={colors.card}
            activeTextColor={colors.text}
            inactiveTextColor={colors.textSecondary}
            height={36}
            style={{ minWidth: isTablet ? 330 : 280 }}
          />
        </View>
      </View>

      {/* TAB 1: WOW Visual Analytics Studio (Overview) */}
      {subTab === 'overview' && (
        <View style={{ gap: 18 }}>
          <FadeInSlide delay={0} offsetY={12}>
          <View style={[styles.analyticsRow, !isTablet && { flexDirection: 'column' }]}>
            {/* Left: Crisp Score Card */}
            <SpotlightCard
              colors={colors}
              accentColor={
                summary.avgScoreNum >= 8
                  ? colors.success
                  : summary.avgScoreNum >= 5
                  ? colors.primary
                  : colors.warning
              }
              hoverLift={false}
              borderRadius={24}
              style={isTablet ? { flex: 1 } : undefined}
              contentStyle={styles.scoreHeroCard}
            >
              <View style={styles.spaceBetween}>
                <Text style={[styles.eyebrow, { color: colors.textMuted }]}>ĐIỂM TRUNG BÌNH</Text>
                {summary.trendDelta !== null && summary.trendDelta !== 0 ? (
                  <View
                    style={[
                      styles.trendPill,
                      {
                        backgroundColor:
                          summary.trendDelta > 0 ? colors.successSoft : colors.warningSoft,
                      },
                    ]}
                  >
                    <Ionicons
                      name={summary.trendDelta > 0 ? 'trending-up' : 'trending-down'}
                      size={12}
                      color={summary.trendDelta > 0 ? colors.success : colors.warning}
                    />
                    <Text
                      style={{
                        fontSize: 11.5,
                        fontWeight: '700',
                        color: summary.trendDelta > 0 ? colors.success : colors.warning,
                      }}
                    >
                      {summary.trendDelta > 0 ? `+${summary.trendDelta}%` : `${summary.trendDelta}%`}
                    </Text>
                  </View>
                ) : summary.totalAttempts > 0 ? (
                  <View style={[styles.trendPill, { backgroundColor: colors.successSoft }]}>
                    <Text style={{ fontSize: 11.5, fontWeight: '700', color: colors.success }}>
                      {summary.avgAcc}%
                    </Text>
                  </View>
                ) : null}
              </View>

              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                {summary.totalAttempts > 0 ? (
                  <CountUpText
                    value={summary.avgScoreNum}
                    decimals={1}
                    style={[
                      styles.bigScore,
                      {
                        fontSize: 48,
                        color:
                          summary.avgScoreNum >= 8 ? colors.success : colors.text,
                      },
                    ]}
                  />
                ) : (
                  <Text style={[styles.bigScore, { fontSize: 48, color: colors.textMuted }]}>
                    —
                  </Text>
                )}
                <Text style={{ fontSize: 16, fontWeight: '500', color: colors.textMuted }}>/ 10</Text>
              </View>

              <View
                style={[
                  styles.microMetricsBar,
                  { borderTopColor: colors.separator },
                ]}
              >
                <View style={styles.microStat}>
                  <CountUpText
                    value={summary.totalAttempts}
                    style={[styles.microStatVal, { color: colors.text }]}
                  />
                  <Text style={[styles.microStatLbl, { color: colors.textMuted }]}>Lượt</Text>
                </View>
                <View style={[styles.microDivider, { backgroundColor: colors.separator }]} />
                <View style={styles.microStat}>
                  <CountUpText
                    value={summary.totalCorrect}
                    style={[styles.microStatVal, { color: colors.text }]}
                  />
                  <Text style={[styles.microStatLbl, { color: colors.textMuted }]}>Đúng</Text>
                </View>
                <View style={[styles.microDivider, { backgroundColor: colors.separator }]} />
                <View style={styles.microStat}>
                  <Text style={[styles.microStatVal, { color: colors.text }]}>
                    {formatTotalStudyTime(summary.totalDurationSec)}
                  </Text>
                  <Text style={[styles.microStatLbl, { color: colors.textMuted }]}>Thời gian</Text>
                </View>
              </View>
            </SpotlightCard>

            {/* Right: SVG Score Trajectory Graph */}
            <SpotlightCard
              colors={colors}
              accentColor={colors.primary}
              hoverLift={false}
              borderRadius={24}
              style={isTablet ? { flex: 1.45 } : undefined}
              contentStyle={styles.chartCard}
            >
              <View style={[styles.spaceBetween, { flexWrap: 'wrap', rowGap: 6 }]}>
                <Text style={[styles.eyebrow, { color: colors.textMuted }]}>
                  PHONG ĐỘ GẦN ĐÂY
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <View style={[styles.legendDot, { backgroundColor: colors.success }]} />
                    <Text style={{ fontSize: 11, color: colors.textMuted }}>≥8đ</Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <View style={[styles.legendDot, { backgroundColor: colors.warning }]} />
                    <Text style={{ fontSize: 11, color: colors.textMuted }}>5–7.9</Text>
                  </View>
                </View>
              </View>

              <ScoreTrendChart attempts={attempts} colors={colors} />
            </SpotlightCard>
          </View>
          </FadeInSlide>

          <FadeInSlide delay={55} offsetY={12}>
            <StudyHeatmapCard attempts={attempts} quizzes={quizzes} colors={colors} />
          </FadeInSlide>
          <FadeInSlide delay={100} offsetY={12}>
            <TagWeaknessCard
              quizzes={quizzes}
              colors={colors}
              onPracticeTag={(tag, qs) => onPracticeTag?.(tag, qs)}
            />
          </FadeInSlide>
        </View>
      )}

      {/* TAB 2 & 3: Ultra-Clean Timeline Journal OR Subject Comparison */}
      {subTab === 'timeline' ? (
        groupedTimeline.length === 0 ? (
          <SpotlightCard
            colors={colors}
            accentColor={colors.primary}
            contentStyle={styles.emptyCard}
          >
            <View style={[styles.emptyIconBox, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="time-outline" size={26} color={colors.primary} />
            </View>
            <Text style={[TYPO.title3, { color: colors.text }]}>Chưa có nhật ký làm bài</Text>
            <Text
              style={[
                TYPO.subhead,
                { color: colors.textMuted, textAlign: 'center', maxWidth: 340 },
              ]}
            >
              Hoàn thành một bài luyện tập hoặc thi thử để xem biểu đồ phong độ và chi tiết từng câu tại đây.
            </Text>
          </SpotlightCard>
        ) : (
          <View style={{ gap: 20 }}>
            {groupedTimeline.map((group, groupIdx) => (
              <FadeInSlide
                key={group.dateKey}
                delay={Math.min(groupIdx, 8) * 35}
                offsetY={12}
                style={{ gap: 10 }}
              >
                <View style={styles.dateHeaderRow}>
                  <Text style={[styles.dateHeading, { color: colors.textSecondary }]}>
                    {group.label}
                  </Text>
                  <View style={[styles.dateCountPill, { backgroundColor: subtlePillBg }]}>
                    <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textMuted }}>
                      {group.items.length} lượt
                    </Text>
                  </View>
                </View>

                <View
                  style={[
                    styles.timelineSurface,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.isWarm
                        ? 'rgba(138, 118, 92, 0.18)'
                        : colors.border,
                      borderTopColor: topRimHighlight,
                    },
                    softShadow(colors.isDark, 'sm'),
                  ]}
                >
                  {group.items.map((att, idx) => {
                    const sub = subjects.find(s => s.id === att.subjectId);
                    const scoreColor =
                      att.accuracyPercent >= 80
                        ? colors.success
                        : att.accuracyPercent >= 50
                        ? colors.warning
                        : colors.danger;
                    const scoreBg =
                      att.accuracyPercent >= 80
                        ? colors.successSoft
                        : att.accuracyPercent >= 50
                        ? colors.warningSoft
                        : colors.dangerSoft;
                    const dt = new Date(att.createdAt);
                    const timeStr = `${String(dt.getHours()).padStart(2, '0')}:${String(
                      dt.getMinutes()
                    ).padStart(2, '0')}`;
                    const isLast = idx === group.items.length - 1;

                    return (
                      <Pressable
                        key={att.id}
                        onPress={() => {
                          haptics.playSelect();
                          onReviewAttempt(att);
                        }}
                        style={state => {
                          const hovered = Boolean((state as { hovered?: boolean }).hovered);
                          return [
                            styles.timelineRow,
                            hovered && {
                              backgroundColor: colors.isDark
                                ? 'rgba(255,255,255,0.035)'
                                : 'rgba(15,23,42,0.025)',
                            },
                            state.pressed && { opacity: 0.75 },
                            Platform.OS === 'web'
                              ? ({
                                  cursor: 'pointer',
                                  transition: 'background-color 140ms ease',
                                } as unknown as ViewStyle)
                              : undefined,
                          ];
                        }}
                      >
                        {/* Left Chronological Timeline Rail */}
                        <View style={styles.railCol}>
                          <Text
                            style={[styles.railTime, { color: colors.textMuted }]}
                            numberOfLines={1}
                          >
                            {timeStr}
                          </Text>
                          <View style={styles.railLineWrap}>
                            <View
                              style={[
                                styles.railDot,
                                {
                                  backgroundColor: scoreColor,
                                  borderColor: scoreBg,
                                },
                              ]}
                            />
                            {!isLast && (
                              <View
                                style={[
                                  styles.railStem,
                                  { backgroundColor: colors.separator },
                                ]}
                              />
                            )}
                          </View>
                        </View>

                        {/* Center Attempt Content */}
                        <View
                          style={[
                            styles.timelineBody,
                            !isLast && {
                              borderBottomWidth: StyleSheet.hairlineWidth,
                              borderBottomColor: colors.separator,
                            },
                          ]}
                        >
                          <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                            <Text
                              style={[styles.timelineTitle, { color: colors.text, fontSize: 15.5 }]}
                              numberOfLines={1}
                            >
                              {att.quizTitle}
                            </Text>

                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                              <View
                                style={[
                                  styles.subTinyDot,
                                  { backgroundColor: sub?.color || colors.primary },
                                ]}
                              />
                              <Text
                                style={{ fontSize: 12.5, color: colors.textMuted }}
                                numberOfLines={1}
                              >
                                {sub?.name || 'Môn học'} · {att.correctCount}/{att.totalQuestions} đúng
                              </Text>
                            </View>
                          </View>

                          {/* Right Clean Score Pill + Delete */}
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                            <View
                              style={[
                                styles.scoreTag,
                                {
                                  backgroundColor: scoreBg,
                                  paddingHorizontal: 12,
                                  paddingVertical: 7,
                                  borderRadius: 12,
                                },
                              ]}
                            >
                              <Text
                                style={{
                                  fontSize: 15,
                                  fontWeight: '800',
                                  color: scoreColor,
                                  fontVariant: ['tabular-nums'],
                                }}
                              >
                                {att.scoreTenScale.toFixed(1)}
                              </Text>
                            </View>

                            <Pressable
                              hitSlop={8}
                              onPress={e => {
                                e?.stopPropagation?.();
                                haptics.playSelect();
                                setConfirmDeleteAttempt(att);
                              }}
                              style={({ pressed }) => [
                                styles.iconSmallBtn,
                                {
                                  backgroundColor: subtlePillBg,
                                  opacity: pressed ? 0.6 : 1,
                                },
                                Platform.OS === 'web'
                                  ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                                  : undefined,
                              ]}
                            >
                              <Ionicons name="trash-outline" size={14} color={colors.textMuted} />
                            </Pressable>
                          </View>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              </FadeInSlide>
            ))}
          </View>
        )
      ) : subTab === 'subjects' && subjectMastery.length === 0 ? (
        <SpotlightCard
          colors={colors}
          accentColor={colors.primary}
          contentStyle={styles.emptyCard}
        >
          <View style={[styles.emptyIconBox, { backgroundColor: colors.primarySoft }]}>
            <Ionicons name="stats-chart-outline" size={26} color={colors.primary} />
          </View>
          <Text style={[TYPO.title3, { color: colors.text }]}>Chưa có môn học nào</Text>
        </SpotlightCard>
      ) : subTab === 'subjects' ? (
        /* Unified Apple Health Horizontal Comparison Panel */
        <View
          style={[
            styles.timelineSurface,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              borderTopColor: topRimHighlight,
            },
            softShadow(colors.isDark, 'sm'),
          ]}
        >
          {subjectMastery.map((item, idx) => {
            const subAccent = item.color || colors.primary;
            return (
              <React.Fragment key={item.id}>
                {idx > 0 && (
                  <View
                    style={[
                      styles.subjectDivider,
                      { backgroundColor: colors.separator },
                    ]}
                  />
                )}
                <Pressable
                  onPress={() => {
                    haptics.playSelect();
                    onSelectSubject?.(item.id);
                  }}
                  style={state => {
                    const hovered = Boolean((state as { hovered?: boolean }).hovered);
                    return [
                      styles.healthRow,
                      hovered && {
                        backgroundColor: colors.isDark
                          ? 'rgba(255,255,255,0.035)'
                          : 'rgba(15,23,42,0.025)',
                      },
                      state.pressed && { opacity: 0.72 },
                      Platform.OS === 'web'
                        ? ({
                            cursor: 'pointer',
                            transition: 'background-color 140ms ease',
                          } as unknown as ViewStyle)
                        : undefined,
                    ];
                  }}
                >
                  <View
                    style={[
                      styles.healthIconBox,
                      {
                        backgroundColor: hexToRgba(subAccent, 0.14),
                      },
                    ]}
                  >
                    <Ionicons
                      name={resolveSubjectIonicon(item.icon, item.name) as keyof typeof Ionicons.glyphMap}
                      size={19}
                      color={subAccent}
                    />
                  </View>

                  <View style={{ flex: 1, minWidth: 0, gap: 7 }}>
                    <View style={styles.spaceBetween}>
                      <Text
                        style={{ fontSize: 15, fontWeight: '600', color: colors.text, flex: 1 }}
                        numberOfLines={1}
                      >
                        {item.name}
                      </Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        {item.avgScore !== null && (
                          <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>
                            TB {item.avgScore}đ
                          </Text>
                        )}
                        <Text
                          style={{
                            fontSize: 14,
                            fontWeight: '700',
                            color: subAccent,
                            fontVariant: ['tabular-nums'],
                          }}
                        >
                          {item.pct}%
                        </Text>
                      </View>
                    </View>

                    <View
                      style={{
                        height: 6,
                        width: '100%',
                        borderRadius: 999,
                        backgroundColor: trackBg,
                        overflow: 'hidden',
                      }}
                    >
                      <GrowingChartBar
                        percent={item.pct}
                        color={subAccent}
                        direction="horizontal"
                        delay={Math.min(idx, 10) * 45}
                        borderRadius={999}
                      />
                    </View>

                    <View style={styles.spaceBetween}>
                      <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                        Đã thuộc {item.masteredQ}/{item.totalQ} câu · {item.attemptCount} lượt làm
                      </Text>
                      <Ionicons name="chevron-forward" size={14} color={colors.textMuted} />
                    </View>
                  </View>
                </Pressable>
              </React.Fragment>
            );
          })}
        </View>
      ) : null}

      <ActionSheetModal
        visible={Boolean(confirmDeleteAttempt)}
        title="Xóa lịch sử lượt làm này?"
        subtitle={confirmDeleteAttempt?.quizTitle}
        colors={colors}
        onClose={() => setConfirmDeleteAttempt(null)}
        items={
          confirmDeleteAttempt
            ? [
                {
                  id: 'confirm-delete-attempt',
                  label: 'Xác nhận xóa lượt làm',
                  icon: 'trash-outline',
                  destructive: true,
                  onPress: () => {
                    onDeleteAttempt(confirmDeleteAttempt.id);
                  },
                },
              ]
            : []
        }
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: 18, gap: 20, paddingBottom: 142 },
  headerBlock: { gap: 16 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 14,
  },
  greetingTitle: { fontSize: 26, fontWeight: '600', letterSpacing: -0.6 },
  greetingMeta: { fontSize: 13, fontWeight: '400' },

  // Analytics Studio
  analyticsRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 14,
  },
  scoreHeroCard: {
    padding: 20,
    gap: 14,
    flex: 1,
    justifyContent: 'space-between',
  },
  chartCard: {
    padding: 20,
    gap: 12,
    flex: 1,
    justifyContent: 'space-between',
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.6,
  },
  trendPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  bigScore: {
    fontSize: 44,
    fontWeight: '700',
    letterSpacing: -1.4,
    fontVariant: ['tabular-nums'],
    lineHeight: 48,
  },
  microMetricsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  microStat: {
    flex: 1,
    alignItems: 'center',
    gap: 1,
  },
  microStatVal: {
    fontSize: 15,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  microStatLbl: {
    fontSize: 11,
    fontWeight: '500',
  },
  microDivider: {
    width: StyleSheet.hairlineWidth,
    height: 22,
  },
  legendDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  emptyChartBox: {
    height: 112,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  chartYLabel: {
    position: 'absolute',
    left: 0,
    fontSize: 9.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },

  // Timeline Journal
  dateHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 4,
  },
  dateHeading: {
    fontSize: 13.5,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  dateCountPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  timelineSurface: {
    borderRadius: 22,
    overflow: 'hidden',
  },
  timelineRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
  },
  railCol: {
    width: 62,
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingTop: 16,
    gap: 8,
  },
  railTime: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    width: 40,
  },
  railLineWrap: {
    alignItems: 'center',
    alignSelf: 'stretch',
  },
  railDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
    marginTop: 2,
  },
  railStem: {
    width: 1.5,
    flex: 1,
    marginTop: 4,
    marginBottom: -16,
  },
  timelineBody: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingLeft: 10,
  },
  subTinyDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 3.25,
  },
  timelineTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  scoreTag: {
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    minWidth: 58,
  },
  iconSmallBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Health Subject Breakdown
  subjectDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 70,
  },
  healthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 15,
  },
  healthIconBox: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  spaceBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  emptyCard: { padding: 40, alignItems: 'center', gap: 10 },
  emptyIconBox: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
