import React, { useState, useMemo } from 'react';
import { View, Text, ScrollView, Pressable, Platform, StyleSheet, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { QuizAttempt, Subject, Quiz } from '../types';
import { AppColors, TYPO, resolveSubjectIonicon, useResponsive } from '../theme/theme';
import { FadeInSlide, AnimatedProgressBar } from '../components/AnimatedPrimitives';
import { SpotlightCard, HoverPillButton } from '../components/LuxuryPrimitives';
import { AppTopBar } from '../components/AppTopBar';
import { ActionSheetModal } from '../components/ActionSheetModal';
import { formatDuration } from '../utils/parser';
import { haptics } from '../utils/haptics';

interface HistoryScreenProps {
  attempts: QuizAttempt[];
  subjects: Subject[];
  quizzes: Quiz[];
  colors: AppColors;
  onReviewAttempt: (attempt: QuizAttempt) => void;
  onDeleteAttempt: (attemptId: string) => Promise<void>;
  onSelectSubject?: (subjectId: string) => void;
  onOpenSpotlight: () => void;
  onToggleThemeRipple: (origin?: { x: number; y: number }) => void;
  onOpenScanQR: () => void;
}

export function HistoryScreen({
  attempts,
  subjects,
  quizzes,
  colors,
  onReviewAttempt,
  onDeleteAttempt,
  onSelectSubject,
  onOpenSpotlight,
  onToggleThemeRipple,
  onOpenScanQR,
}: HistoryScreenProps) {
  const { isTablet, isLargeTablet } = useResponsive();
  const [subTab, setSubTab] = useState<'history' | 'mastery'>('history');
  const [confirmDeleteAttempt, setConfirmDeleteAttempt] = useState<QuizAttempt | null>(null);

  const summary = useMemo(() => {
    const totalAttempts = attempts.length;
    const avgScore =
      totalAttempts > 0
        ? (attempts.reduce((s, a) => s + a.scoreTenScale, 0) / totalAttempts).toFixed(1)
        : '—';
    const avgAcc =
      totalAttempts > 0
        ? Math.round(attempts.reduce((s, a) => s + a.accuracyPercent, 0) / totalAttempts)
        : 0;
    const totalCorrect = attempts.reduce((s, a) => s + a.correctCount, 0);
    return { totalAttempts, avgScore, avgAcc, totalCorrect };
  }, [attempts]);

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
        const pct = totalQ > 0 ? Math.round((masteredQ / totalQ) * 100) : 0;
        return {
          ...sub,
          totalQ,
          masteredQ,
          pct,
          avgAcc,
          attemptCount: subAttempts.length,
        };
      })
      .sort((a, b) => b.pct - a.pct || b.avgAcc - a.avgAcc);
  }, [subjects, quizzes, attempts]);

  const confirmDelete = (att: QuizAttempt) => {
    haptics.playSelect();
    setConfirmDeleteAttempt(att);
  };

  const cardWidth = isLargeTablet ? '31.9%' : isTablet ? '48.6%' : '100%';

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: 'transparent' }}
      contentContainerStyle={[
        styles.container,
        {
          paddingHorizontal: isTablet ? 36 : 18,
          maxWidth: 1180,
          alignSelf: 'center',
          width: '100%',
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Unified 3-Zone App Top Bar */}
      <View style={styles.headerBlock}>
        <AppTopBar
          colors={colors}
          onOpenSpotlight={onOpenSpotlight}
          onToggleThemeRipple={onToggleThemeRipple}
          onOpenScanQR={onOpenScanQR}
        />

        <View style={[styles.titleRow, !isTablet && { flexDirection: 'column', alignItems: 'flex-start' }]}>
          <View style={{ gap: 4 }}>
            <Text style={[styles.greetingTitle, { color: colors.text }]}>Lịch sử & Thống kê</Text>
            <Text style={[styles.greetingMeta, { color: colors.textMuted }]}>
              Theo dõi tiến độ làm chủ kiến thức và kết quả từng lượt thi
            </Text>
          </View>

          {/* Clean Rounded Pill Segment Switcher */}
          <View style={[styles.segmentTrack, { backgroundColor: colors.card }]}>
            <HoverPillButton
              colors={colors}
              variant={subTab === 'history' ? 'primary' : 'ghost'}
              onPress={() => setSubTab('history')}
              contentStyle={styles.segmentPill}
            >
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: '600',
                  color: subTab === 'history' ? '#FFFFFF' : colors.textSecondary,
                }}
              >
                Lịch sử ({attempts.length})
              </Text>
            </HoverPillButton>

            <HoverPillButton
              colors={colors}
              variant={subTab === 'mastery' ? 'primary' : 'ghost'}
              onPress={() => setSubTab('mastery')}
              contentStyle={styles.segmentPill}
            >
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: '600',
                  color: subTab === 'mastery' ? '#FFFFFF' : colors.textSecondary,
                }}
              >
                Tiến độ môn ({subjectMastery.length})
              </Text>
            </HoverPillButton>
          </View>
        </View>
      </View>

      {/* Bento Summary Metrics */}
      <FadeInSlide delay={20}>
        <View style={styles.metricsRow}>
          <SpotlightCard
            colors={colors}
            accentColor={colors.info}
            ambientCorner
            style={{ flex: 1 }}
            contentStyle={styles.metricCard}
          >
            <View style={[styles.statMedallion, { backgroundColor: colors.infoSoft }]}>
              <Ionicons name="document-text-outline" size={17} color={colors.info} />
            </View>
            <View style={{ gap: 2 }}>
              <Text style={[styles.metricVal, { color: colors.text }]}>{summary.totalAttempts}</Text>
              <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Lượt làm bài</Text>
            </View>
          </SpotlightCard>

          <SpotlightCard
            colors={colors}
            accentColor={colors.primary}
            ambientCorner
            style={{ flex: 1 }}
            contentStyle={styles.metricCard}
          >
            <View style={[styles.statMedallion, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="ribbon-outline" size={17} color={colors.primary} />
            </View>
            <View style={{ gap: 2 }}>
              <Text style={[styles.metricVal, { color: colors.primary }]}>{summary.avgScore}</Text>
              <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Điểm TB (10)</Text>
            </View>
          </SpotlightCard>

          <SpotlightCard
            colors={colors}
            accentColor={colors.success}
            ambientCorner
            style={{ flex: 1 }}
            contentStyle={styles.metricCard}
          >
            <View style={[styles.statMedallion, { backgroundColor: colors.successSoft }]}>
              <Ionicons name="checkmark-circle" size={17} color={colors.success} />
            </View>
            <View style={{ gap: 2 }}>
              <Text style={[styles.metricVal, { color: colors.success }]}>
                {summary.totalAttempts > 0 ? `${summary.avgAcc}%` : '—'}
              </Text>
              <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Độ chính xác</Text>
            </View>
          </SpotlightCard>
        </View>
      </FadeInSlide>

      {/* Tab Content */}
      {subTab === 'history' ? (
        attempts.length === 0 ? (
          <FadeInSlide delay={40}>
            <SpotlightCard
              colors={colors}
              accentColor={colors.primary}
              ambientCorner
              contentStyle={styles.emptyCard}
            >
              <View style={[styles.emptyIconBox, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name="time-outline" size={26} color={colors.primary} />
              </View>
              <Text style={[TYPO.title3, { color: colors.text }]}>
                Chưa có lịch sử làm bài
              </Text>
              <Text
                style={[
                  TYPO.subhead,
                  { color: colors.textMuted, textAlign: 'center', maxWidth: 340 },
                ]}
              >
                Hoàn thành một bài luyện tập hoặc thi thử để xem lại kết quả và phân tích chi tiết tại đây.
              </Text>
            </SpotlightCard>
          </FadeInSlide>
        ) : (
          <View style={[styles.grid, isTablet && { flexDirection: 'row', flexWrap: 'wrap' }]}>
            {attempts.map((att, idx) => {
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

              return (
                <FadeInSlide
                  key={att.id}
                  delay={Math.min(180, idx * 35)}
                  style={{ width: cardWidth }}
                >
                  <SpotlightCard
                    colors={colors}
                    accentColor={scoreColor}
                    ambientCorner
                    onPress={() => onReviewAttempt(att)}
                    contentStyle={styles.card}
                  >
                    <View style={styles.spaceBetween}>
                      <View style={[styles.scoreBadge, { backgroundColor: scoreBg }]}>
                        <Text
                          style={{
                            fontSize: 13,
                            fontWeight: '700',
                            color: scoreColor,
                            fontVariant: ['tabular-nums'],
                          }}
                        >
                          {att.accuracyPercent}% · {att.scoreTenScale.toFixed(1)}đ
                        </Text>
                      </View>
                      <Pressable
                        hitSlop={8}
                        onPress={e => {
                          e?.stopPropagation?.();
                          confirmDelete(att);
                        }}
                        style={state => {
                          const hovered = Boolean((state as { hovered?: boolean }).hovered);
                          return [
                            styles.iconSmallBtn,
                            {
                              backgroundColor: hovered ? colors.dangerSoft : colors.cardAlt,
                              opacity: state.pressed ? 0.72 : 1,
                            },
                            Platform.OS === 'web'
                              ? ({
                                  cursor: 'pointer',
                                  transition: 'background-color 140ms ease',
                                } as unknown as ViewStyle)
                              : undefined,
                          ];
                        }}
                      >
                        <Ionicons name="trash-outline" size={14} color={colors.danger} />
                      </Pressable>
                    </View>

                    <View style={{ gap: 4 }}>
                      <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={2}>
                        {att.quizTitle}
                      </Text>
                      <Text style={{ fontSize: 12, color: colors.textMuted }}>
                        {sub?.name || 'Môn học'} · {new Date(att.createdAt).toLocaleString('vi-VN')}
                      </Text>
                    </View>

                    <View style={[styles.bottomRow, { backgroundColor: colors.cardAlt }]}>
                      <Text style={{ fontSize: 12, color: colors.textSecondary }}>
                        Đúng {att.correctCount}/{att.totalQuestions} · {formatDuration(att.durationSeconds)} ·{' '}
                        {att.mode === 'exam' ? 'Thi thử' : 'Luyện tập'}
                      </Text>
                      <Ionicons name="arrow-forward" size={13} color={colors.primary} />
                    </View>
                  </SpotlightCard>
                </FadeInSlide>
              );
            })}
          </View>
        )
      ) : subjectMastery.length === 0 ? (
        <FadeInSlide delay={40}>
          <SpotlightCard
            colors={colors}
            accentColor={colors.primary}
            ambientCorner
            contentStyle={styles.emptyCard}
          >
            <View style={[styles.emptyIconBox, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="stats-chart-outline" size={26} color={colors.primary} />
            </View>
            <Text style={[TYPO.title3, { color: colors.text }]}>Chưa có môn học nào</Text>
          </SpotlightCard>
        </FadeInSlide>
      ) : (
        <View style={[styles.grid, isTablet && { flexDirection: 'row', flexWrap: 'wrap' }]}>
          {subjectMastery.map((item, idx) => (
            <FadeInSlide
              key={item.id}
              delay={Math.min(180, idx * 35)}
              style={{ width: cardWidth }}
            >
              <SpotlightCard
                colors={colors}
                accentColor={item.color || colors.primary}
                ambientCorner
                onPress={() => onSelectSubject?.(item.id)}
                contentStyle={styles.card}
              >
                <View style={styles.spaceBetween}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                    <View style={[styles.iconBox, { backgroundColor: `${item.color}1C` }]}>
                      <Ionicons
                        name={resolveSubjectIonicon(item.icon) as keyof typeof Ionicons.glyphMap}
                        size={20}
                        color={item.color}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={1}>
                        {item.name}
                      </Text>
                      <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
                        {item.attemptCount} lượt thi · TB {item.avgAcc}%
                      </Text>
                    </View>
                  </View>
                  <Text
                    style={{
                      fontSize: 15,
                      fontWeight: '700',
                      color: item.color || colors.primary,
                      fontVariant: ['tabular-nums'],
                    }}
                  >
                    {item.pct}%
                  </Text>
                </View>

                <View style={{ gap: 7 }}>
                  <AnimatedProgressBar
                    percent={item.pct}
                    fillColor={item.color || colors.primary}
                    trackColor={colors.cardAlt}
                    height={5}
                  />
                  <View style={styles.spaceBetween}>
                    <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                      Đã nắm vững {item.masteredQ}/{item.totalQ} câu
                    </Text>
                    <Ionicons name="arrow-forward" size={12} color={item.color || colors.primary} />
                  </View>
                </View>
              </SpotlightCard>
            </FadeInSlide>
          ))}
        </View>
      )}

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
  container: { paddingVertical: 18, gap: 22, paddingBottom: 108 },
  headerBlock: { gap: 18 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 14,
  },
  greetingTitle: { fontSize: 26, fontWeight: '600', letterSpacing: -0.6 },
  greetingMeta: { fontSize: 13, fontWeight: '400' },
  segmentTrack: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: 4,
    gap: 4,
  },
  segmentPill: {
    paddingHorizontal: 15,
    height: 32,
  },
  metricsRow: { flexDirection: 'row', gap: 14 },
  metricCard: {
    padding: 18,
    gap: 12,
    minHeight: 112,
    justifyContent: 'space-between',
  },
  statMedallion: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricVal: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  metricLabel: { fontSize: 12, fontWeight: '500' },
  emptyCard: { padding: 40, alignItems: 'center', gap: 10 },
  emptyIconBox: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: { gap: 14 },
  card: { padding: 20, gap: 15, justifyContent: 'space-between', minHeight: 168 },
  spaceBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  cardTitle: { fontSize: 16, fontWeight: '600', letterSpacing: -0.25 },
  scoreBadge: { paddingHorizontal: 11, paddingVertical: 5, borderRadius: 999 },
  iconSmallBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  iconBox: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
