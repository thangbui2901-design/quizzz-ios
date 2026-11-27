import React, { useState, useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Quiz, Question, Subject } from '../types';
import { AppColors, TYPO, resolveSubjectIonicon, useResponsive } from '../theme/theme';
import { FadeInSlide } from '../components/AnimatedPrimitives';
import { SpotlightCard, HoverPillButton } from '../components/LuxuryPrimitives';
import { AppTopBar } from '../components/AppTopBar';

interface RevisionScreenProps {
  quizzes: Quiz[];
  subjects: Subject[];
  colors: AppColors;
  onStartRevisionQuiz: (quiz: Quiz, qs: Question[]) => void;
  onOpenSpotlight: () => void;
  onToggleThemeRipple: (origin?: { x: number; y: number }) => void;
  onOpenScanQR: () => void;
}

export function RevisionScreen({
  quizzes,
  subjects,
  colors,
  onStartRevisionQuiz,
  onOpenSpotlight,
  onToggleThemeRipple,
  onOpenScanQR,
}: RevisionScreenProps) {
  const { isTablet, isLargeTablet } = useResponsive();
  const [selectedTag, setSelectedTag] = useState<string>('ALL');

  const availableTags = useMemo(() => {
    const set = new Set<string>();
    quizzes.forEach(q => q.questions.forEach(item => item.tags?.forEach(t => set.add(t))));
    return ['ALL', ...Array.from(set)];
  }, [quizzes]);

  const revisionGroups = useMemo(() => {
    return quizzes
      .map(q => {
        const savedQs = q.questions
          .filter(item => {
            if (selectedTag !== 'ALL') {
              return item.tags?.includes(selectedTag);
            }
            return (
              item.bookmarked ||
              item.savedForRevision ||
              (item.wrongStreak && item.wrongStreak > 0) ||
              (item.tags && item.tags.length > 0)
            );
          })
          .sort((a, b) => (b.wrongStreak || 0) - (a.wrongStreak || 0));

        return { quiz: q, savedQs };
      })
      .filter(g => g.savedQs.length > 0);
  }, [quizzes, selectedTag]);

  const summary = useMemo(() => {
    const totalDue = revisionGroups.reduce((s, g) => s + g.savedQs.length, 0);
    const totalHighRisk = revisionGroups.reduce(
      (s, g) => s + g.savedQs.filter(q => (q.wrongStreak || 0) > 0).length,
      0
    );
    const totalBookmarked = revisionGroups.reduce(
      (s, g) => s + g.savedQs.filter(q => q.bookmarked || q.savedForRevision).length,
      0
    );
    return { totalDue, totalHighRisk, totalBookmarked };
  }, [revisionGroups]);

  const cardWidth = isLargeTablet ? '48.8%' : isTablet ? '48.8%' : '100%';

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
          rightAction={
            revisionGroups.length > 0
              ? {
                  label: `Ôn nhanh`,
                  icon: 'play',
                  onPress: () =>
                    onStartRevisionQuiz(revisionGroups[0].quiz, revisionGroups[0].savedQs),
                }
              : undefined
          }
        />

        <View style={styles.greetingRow}>
          <Text style={[styles.greetingTitle, { color: colors.text }]}>Ôn câu sai</Text>
          <Text style={[styles.greetingMeta, { color: colors.textMuted }]}>
            Tổng hợp câu từng làm sai, đánh dấu sao hoặc gắn thẻ cần ôn lại
          </Text>
        </View>
      </View>

      {/* Bento Summary Strip */}
      <FadeInSlide delay={20}>
        <View style={styles.metricsRow}>
          <SpotlightCard
            colors={colors}
            accentColor={colors.primary}
            ambientCorner
            style={{ flex: 1 }}
            contentStyle={styles.metricCard}
          >
            <View style={[styles.statMedallion, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="layers-outline" size={17} color={colors.primary} />
            </View>
            <View style={{ gap: 2 }}>
              <Text style={[styles.metricVal, { color: colors.text }]}>{summary.totalDue}</Text>
              <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Tổng câu cần ôn</Text>
            </View>
          </SpotlightCard>

          <SpotlightCard
            colors={colors}
            accentColor={colors.danger}
            ambientCorner
            style={{ flex: 1 }}
            contentStyle={styles.metricCard}
          >
            <View style={[styles.statMedallion, { backgroundColor: colors.dangerSoft }]}>
              <Ionicons name="flame" size={17} color={colors.danger} />
            </View>
            <View style={{ gap: 2 }}>
              <Text style={[styles.metricVal, { color: colors.danger }]}>
                {summary.totalHighRisk}
              </Text>
              <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Hay làm sai</Text>
            </View>
          </SpotlightCard>

          <SpotlightCard
            colors={colors}
            accentColor={colors.warning}
            ambientCorner
            style={{ flex: 1 }}
            contentStyle={styles.metricCard}
          >
            <View style={[styles.statMedallion, { backgroundColor: colors.warningSoft }]}>
              <Ionicons name="bookmark" size={16} color={colors.warning} />
            </View>
            <View style={{ gap: 2 }}>
              <Text style={[styles.metricVal, { color: colors.text }]}>
                {summary.totalBookmarked}
              </Text>
              <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Đã đánh dấu</Text>
            </View>
          </SpotlightCard>
        </View>
      </FadeInSlide>

      {/* Tag Filter Pills */}
      {availableTags.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {availableTags.map(tag => {
            const active = selectedTag === tag;
            return (
              <HoverPillButton
                key={tag}
                colors={colors}
                variant={active ? 'primary' : 'glass'}
                onPress={() => setSelectedTag(tag)}
                contentStyle={styles.chip}
              >
                <Text
                  style={{
                    fontSize: 12.5,
                    fontWeight: '600',
                    color: active ? '#FFFFFF' : colors.textSecondary,
                  }}
                >
                  {tag === 'ALL' ? 'Tất cả cần ôn' : `#${tag}`}
                </Text>
              </HoverPillButton>
            );
          })}
        </ScrollView>
      )}

      {/* Revision Groups List */}
      {revisionGroups.length === 0 ? (
        <FadeInSlide delay={40}>
          <SpotlightCard
            colors={colors}
            accentColor={colors.success}
            ambientCorner
            contentStyle={styles.emptyCard}
          >
            <View style={[styles.emptyIconBox, { backgroundColor: colors.successSoft }]}>
              <Ionicons name="checkmark-done-circle-outline" size={28} color={colors.success} />
            </View>
            <Text style={[TYPO.title3, { color: colors.text }]}>
              Không có câu hỏi tồn đọng
            </Text>
            <Text
              style={[
                TYPO.subhead,
                { color: colors.textMuted, textAlign: 'center', maxWidth: 360 },
              ]}
            >
              Các câu làm sai hoặc được bạn đánh dấu trong lúc luyện đề sẽ tự động tổng hợp tại đây để bạn củng cố nhanh.
            </Text>
          </SpotlightCard>
        </FadeInSlide>
      ) : (
        <View style={[styles.grid, isTablet && { flexDirection: 'row', flexWrap: 'wrap' }]}>
          {revisionGroups.map(({ quiz, savedQs }, idx) => {
            const sub = subjects.find(s => s.id === quiz.subjectId);
            const highRiskCount = savedQs.filter(q => (q.wrongStreak || 0) > 0).length;
            const accent = sub?.color || colors.primary;

            return (
              <FadeInSlide
                key={quiz.id}
                delay={Math.min(180, idx * 35)}
                style={{ width: cardWidth }}
              >
                <SpotlightCard
                  colors={colors}
                  accentColor={accent}
                  ambientCorner
                  onPress={() => onStartRevisionQuiz(quiz, savedQs)}
                  contentStyle={styles.revCard}
                >
                  <View style={styles.spaceBetween}>
                    <View style={[styles.iconBox, { backgroundColor: `${accent}1C` }]}>
                      <Ionicons
                        name={resolveSubjectIonicon(sub?.icon || 'BookOpen') as keyof typeof Ionicons.glyphMap}
                        size={20}
                        color={accent}
                      />
                    </View>

                    {highRiskCount > 0 ? (
                      <View style={[styles.riskBadge, { backgroundColor: colors.dangerSoft }]}>
                        <Ionicons name="flame" size={12} color={colors.danger} />
                        <Text style={{ fontSize: 11, fontWeight: '600', color: colors.danger }}>
                          {highRiskCount} hay sai
                        </Text>
                      </View>
                    ) : (
                      <View style={[styles.riskBadge, { backgroundColor: colors.primarySoft }]}>
                        <Ionicons name="bookmark" size={11} color={colors.primary} />
                        <Text style={{ fontSize: 11, fontWeight: '600', color: colors.primary }}>
                          Đã lưu
                        </Text>
                      </View>
                    )}
                  </View>

                  <View style={{ gap: 4 }}>
                    <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={2}>
                      {quiz.title}
                    </Text>
                    <Text style={{ fontSize: 12.5, color: colors.textMuted }}>
                      {sub?.name || 'Môn học'} · {savedQs.length} câu cần ôn lại
                    </Text>
                  </View>

                  <View style={styles.spaceBetween}>
                    <Text style={{ fontSize: 12, color: colors.textMuted }}>
                      Ưu tiên câu sai nhiều nhất
                    </Text>
                    <HoverPillButton
                      colors={colors}
                      variant="primary"
                      onPress={() => onStartRevisionQuiz(quiz, savedQs)}
                      contentStyle={styles.launchBtn}
                    >
                      <Ionicons name="play" size={13} color="#FFFFFF" />
                      <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '600' }}>
                        Luyện {savedQs.length} câu
                      </Text>
                    </HoverPillButton>
                  </View>
                </SpotlightCard>
              </FadeInSlide>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: 18, gap: 22, paddingBottom: 108 },
  headerBlock: { gap: 18 },
  greetingRow: { gap: 4, paddingTop: 2 },
  greetingTitle: { fontSize: 26, fontWeight: '600', letterSpacing: -0.6 },
  greetingMeta: { fontSize: 13, fontWeight: '400' },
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
  chip: { paddingHorizontal: 14, height: 34 },
  emptyCard: { padding: 40, alignItems: 'center', gap: 10 },
  emptyIconBox: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  grid: { gap: 14 },
  revCard: {
    padding: 20,
    gap: 16,
    justifyContent: 'space-between',
    minHeight: 170,
  },
  spaceBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: { fontSize: 16, fontWeight: '600', letterSpacing: -0.25 },
  riskBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  launchBtn: {
    gap: 5,
    paddingHorizontal: 14,
    height: 34,
  },
});
