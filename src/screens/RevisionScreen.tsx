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
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '../components/AppIcon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Quiz, Question, Subject, QuestionGroup } from '../types';
import {
  AppColors,
  TYPO,
  hexToRgba,
  resolveSubjectIonicon,
  softShadow,
  useResponsive,
} from '../theme/theme';
import { HoverPillButton } from '../components/LuxuryPrimitives';
import {
  FadeInSlide,
  CountUpText,
  LivePulseDot,
  GrowingChartBar,
} from '../components/AnimatedPrimitives';
import { AppTopBar } from '../components/AppTopBar';
import { generateId } from '../utils/parser';
import { computeSrsPriority, isQuestionDueForSrs } from '../utils/spacedRepetition';
import { haptics } from '../utils/haptics';

interface RevisionScreenProps {
  quizzes: Quiz[];
  subjects: Subject[];
  colors: AppColors;
  onStartRevisionQuiz: (quiz: Quiz, qs: Question[]) => void;
  onStartFlashcards?: (title: string, qs: Question[]) => void;
  onOpenSpotlight: () => void;
  onToggleThemeRipple: (origin?: { x?: number; y?: number }) => void;
  onOpenScanQR: () => void;
}

type TriageFilter = 'ALL' | 'DUE_SRS' | 'WRONG' | 'BOOKMARKED' | string;

/**
 * Tab 3 — Apple Reminders / Linear Urgent Triage Queue
 * Completely distinct from Home Bookshelf & History Analytics:
 * - Single urgent editorial triage banner at top with 1-tap "Ôn tập trung tất cả"
 * - Smart triage filter pills (Tất cả / Hay sai / Đánh dấu / #tags)
 * - Subject-grouped inbox rows with 3px severity stripe + preview of #1 missed question
 */
export function RevisionScreen({
  quizzes,
  subjects,
  colors,
  onStartRevisionQuiz,
  onStartFlashcards,
  onOpenSpotlight,
  onToggleThemeRipple,
  onOpenScanQR,
}: RevisionScreenProps) {
  const { isTablet, width: viewportWidth } = useResponsive();
  const hasDesktopSidebar = viewportWidth >= 960;
  const insets = useSafeAreaInsets();
  const [activeFilter, setActiveFilter] = useState<TriageFilter>('ALL');

  const availableTags = useMemo(() => {
    const set = new Set<string>();
    quizzes.forEach(q => q.questions.forEach(item => item.tags?.forEach(t => set.add(t))));
    return Array.from(set);
  }, [quizzes]);

  const revisionGroups = useMemo(() => {
    const now = Date.now();
    return quizzes
      .map(q => {
        const savedQs = q.questions
          .filter(item => {
            if (activeFilter === 'DUE_SRS') {
              return isQuestionDueForSrs(item, now);
            }
            if (activeFilter === 'WRONG') {
              return Boolean(item.wrongStreak && item.wrongStreak > 0);
            }
            if (activeFilter === 'BOOKMARKED') {
              return Boolean(item.bookmarked || item.savedForRevision);
            }
            if (activeFilter !== 'ALL') {
              return item.tags?.includes(activeFilter);
            }
            return (
              isQuestionDueForSrs(item, now) ||
              item.bookmarked ||
              item.savedForRevision ||
              (item.wrongStreak && item.wrongStreak > 0) ||
              (item.tags && item.tags.length > 0)
            );
          })
          .sort((a, b) => computeSrsPriority(b, now) - computeSrsPriority(a, now));

        return { quiz: q, savedQs };
      })
      .filter(g => g.savedQs.length > 0)
      .sort((a, b) => {
        const aMax = a.savedQs[0] ? computeSrsPriority(a.savedQs[0], now) : 0;
        const bMax = b.savedQs[0] ? computeSrsPriority(b.savedQs[0], now) : 0;
        return bMax - aMax || b.savedQs.length - a.savedQs.length;
      });
  }, [quizzes, activeFilter]);

  const summary = useMemo(() => {
    const now = Date.now();
    const totalDue = revisionGroups.reduce((s, g) => s + g.savedQs.length, 0);
    const totalSrsDue = revisionGroups.reduce(
      (s, g) => s + g.savedQs.filter(q => isQuestionDueForSrs(q, now)).length,
      0
    );
    const totalHighRisk = revisionGroups.reduce(
      (s, g) => s + g.savedQs.filter(q => (q.wrongStreak || 0) > 0).length,
      0
    );
    const totalBookmarked = revisionGroups.reduce(
      (s, g) => s + g.savedQs.filter(q => q.bookmarked || q.savedForRevision).length,
      0
    );
    return { totalDue, totalSrsDue, totalHighRisk, totalBookmarked };
  }, [revisionGroups]);

  // Group revision quizzes by Subject for clean Apple Reminders sections
  const subjectSections = useMemo(() => {
    const map = new Map<
      string,
      { subject?: Subject; items: { quiz: Quiz; savedQs: Question[] }[]; totalQs: number }
    >();

    revisionGroups.forEach(group => {
      const subId = group.quiz.subjectId || 'other';
      if (!map.has(subId)) {
        map.set(subId, {
          subject: subjects.find(s => s.id === subId),
          items: [],
          totalQs: 0,
        });
      }
      const entry = map.get(subId)!;
      entry.items.push(group);
      entry.totalQs += group.savedQs.length;
    });

    return Array.from(map.values()).sort((a, b) => b.totalQs - a.totalQs);
  }, [revisionGroups, subjects]);

  const launchCombinedRevision = (
    groupsToRun: { quiz: Quiz; savedQs: Question[] }[],
    titleLabel: string,
    subjectId: string
  ) => {
    const combinedQs: Question[] = [];
    const groups: QuestionGroup[] = [];
    groupsToRun.forEach(({ quiz, savedQs }) => {
      groups.push({ id: quiz.id, name: quiz.title, type: 'SINGLE ANSWER' });
      savedQs.forEach(q => {
        combinedQs.push({ ...q, groupId: quiz.id, sourceQuizId: quiz.id });
      });
    });
    if (combinedQs.length === 0) return;
    const now = Date.now();
    combinedQs.sort((a, b) => computeSrsPriority(b, now) - computeSrsPriority(a, now));

    const virtualQuiz: Quiz = {
      id: generateId(),
      subjectId,
      title: `${titleLabel} (${combinedQs.length} câu)`,
      description: 'Tập trung ôn các câu từng làm sai và đã đánh dấu.',
      timeLimitMinutes: Math.max(10, Math.ceil(combinedQs.length * 0.8)),
      defaultMode: 'practice',
      shuffleQuestions: false,
      shuffleOptions: true,
      groups,
      questions: combinedQs,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    haptics.playSelect();
    onStartRevisionQuiz(virtualQuiz, combinedQs);
  };

  const topRimHighlight = colors.isDark
    ? 'rgba(255, 255, 255, 0.11)'
    : 'rgba(255, 255, 255, 0.85)';
  const hasDue = summary.totalDue > 0;
  const heroTint = hasDue ? colors.danger : colors.success;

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
          maxWidth: 1040,
          alignSelf: 'center',
          width: '100%',
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Bar */}
      <View style={styles.headerBlock}>
        {!hasDesktopSidebar && (
          <AppTopBar
            colors={colors}
            onOpenSpotlight={onOpenSpotlight}
            onToggleThemeRipple={onToggleThemeRipple}
            onOpenScanQR={onOpenScanQR}
          />
        )}

        {/* WOW Visual Focus Hero Card */}
        <FadeInSlide delay={0} offsetY={12}>
        <View
          style={[
            styles.triageBanner,
            {
              backgroundColor: colors.card,
              padding: isTablet ? 28 : 22,
            },
            Platform.OS === 'web'
              ? ({
                  boxShadow: colors.isDark
                    ? '0 10px 30px -8px rgba(0,0,0,0.55)'
                    : '0 10px 30px -10px rgba(15,23,42,0.08)',
                } as unknown as ViewStyle)
              : softShadow(colors.isDark, 'md'),
          ]}
        >
          <LinearGradient
            pointerEvents="none"
            colors={[
              hexToRgba(heroTint, colors.isDark ? 0.16 : 0.09),
              hexToRgba(heroTint, 0),
            ]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0.9, y: 0.9 }}
            style={StyleSheet.absoluteFill}
          />

          <View
            style={[
              styles.triageBannerRow,
              !isTablet && { flexDirection: 'column', alignItems: 'flex-start' },
            ]}
          >
            <View style={{ flex: 1, gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 12 }}>
                <CountUpText
                  value={summary.totalDue}
                  style={{
                    fontSize: isTablet ? 48 : 40,
                    fontWeight: '800',
                    letterSpacing: -1.8,
                    color: hasDue ? colors.text : colors.success,
                    lineHeight: isTablet ? 52 : 44,
                  }}
                />
                <View style={{ gap: 2 }}>
                  <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text, letterSpacing: -0.3 }}>
                    {hasDue ? 'Câu cần ôn' : 'Sạch câu sai'}
                  </Text>
                  <Text style={{ fontSize: 13.5, color: colors.textSecondary }}>
                    {hasDue
                      ? `${summary.totalHighRisk} hay sai · ${summary.totalBookmarked} đánh dấu`
                      : 'Bạn đã làm chủ toàn bộ câu hỏi'}
                  </Text>
                </View>
              </View>

              {hasDue && (
                <View
                  style={{
                    height: 6,
                    borderRadius: 999,
                    backgroundColor: colors.cardAlt,
                    overflow: 'hidden',
                    flexDirection: 'row',
                    maxWidth: 320,
                  }}
                >
                  <GrowingChartBar
                    percent={
                      summary.totalDue > 0
                        ? Math.round((summary.totalHighRisk / summary.totalDue) * 100)
                        : 0
                    }
                    color={colors.danger}
                    direction="horizontal"
                    delay={60}
                    borderRadius={0}
                  />
                  <GrowingChartBar
                    percent={
                      summary.totalDue > 0
                        ? Math.round((summary.totalBookmarked / summary.totalDue) * 100)
                        : 0
                    }
                    color={colors.warning}
                    direction="horizontal"
                    delay={140}
                    borderRadius={0}
                  />
                </View>
              )}
            </View>

            {hasDue && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                {onStartFlashcards && (
                  <HoverPillButton
                    colors={colors}
                    variant="subtle"
                    onPress={() => {
                      const allDue = revisionGroups.flatMap(({ quiz, savedQs }) =>
                        savedQs.map(q => ({ ...q, sourceQuizId: quiz.id }))
                      );
                      onStartFlashcards('Ôn nhanh SRS', allDue);
                    }}
                    contentStyle={{
                      paddingHorizontal: 16,
                      height: 44,
                      gap: 7,
                      backgroundColor: colors.cardAlt,
                    }}
                  >
                    <Ionicons name="albums-outline" size={16} color={colors.text} />
                    <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>
                      Flashcard
                    </Text>
                  </HoverPillButton>
                )}
                <HoverPillButton
                  colors={colors}
                  variant="primary"
                  onPress={() =>
                    launchCombinedRevision(
                      revisionGroups,
                      'Ôn tập trung câu sai',
                      revisionGroups[0].quiz.subjectId
                    )
                  }
                  contentStyle={[
                    styles.triageCtaBtn,
                    { backgroundColor: colors.danger, height: 44, paddingHorizontal: 20 },
                  ]}
                >
                  <Ionicons name="play" size={14} color="#FFFFFF" />
                  <Text style={{ fontSize: 14, fontWeight: '700', color: '#FFFFFF' }}>
                    Ôn ngay
                  </Text>
                </HoverPillButton>
              </View>
            )}
          </View>
        </View>
        </FadeInSlide>
      </View>

      {/* Clean Triage Filter Pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
      >
        {[
          { id: 'ALL', label: 'Tất cả' },
          { id: 'DUE_SRS', label: `Đến hạn SRS (${summary.totalSrsDue})` },
          { id: 'WRONG', label: 'Hay làm sai' },
          { id: 'BOOKMARKED', label: 'Đã đánh dấu' },
          ...availableTags.map(t => ({ id: t, label: `#${t}` })),
        ].map(f => {
          const active = activeFilter === f.id;
          return (
            <HoverPillButton
              key={f.id}
              colors={colors}
              variant={active ? 'primary' : 'glass'}
              onPress={() => setActiveFilter(f.id)}
              contentStyle={styles.filterChip}
            >
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: '600',
                  color: active ? '#FFFFFF' : colors.textSecondary,
                }}
              >
                {f.label}
              </Text>
            </HoverPillButton>
          );
        })}
      </ScrollView>

      {/* Subject-Grouped Editorial Queue (Apple Reminders / Linear Inbox Style) */}
      {subjectSections.length === 0 ? (
        <View
          style={[
            styles.emptyZenBox,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
            },
          ]}
        >
          <View style={[styles.emptyIconBox, { backgroundColor: colors.successSoft }]}>
            <Ionicons name="sparkles-outline" size={26} color={colors.success} />
          </View>
          <Text style={[TYPO.title3, { color: colors.text }]}>Không có câu hỏi nào khớp bộ lọc</Text>
          <Text
            style={[
              TYPO.subhead,
              { color: colors.textMuted, textAlign: 'center', maxWidth: 360 },
            ]}
          >
            Khi bạn làm sai hoặc đánh dấu sao trong lúc luyện đề, câu hỏi sẽ tự gom vào đây theo từng môn để ôn lại cực nhanh.
          </Text>
        </View>
      ) : (
        <View style={{ gap: 22 }}>
          {subjectSections.map(({ subject, items, totalQs }, sectionIdx) => {
            const subAccent = subject?.color || colors.primary;
            const subIcon = resolveSubjectIonicon(
              subject?.icon,
              subject?.name
            ) as keyof typeof Ionicons.glyphMap;
            return (
              <FadeInSlide
                key={subject?.id || 'other'}
                delay={Math.min(sectionIdx, 8) * 42}
                offsetY={12}
                style={{ gap: 10 }}
              >
                {/* Clean Visual Subject Header */}
                <View style={styles.sectionHeaderRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                    <View
                      style={{
                        width: 30,
                        height: 30,
                        borderRadius: 9,
                        backgroundColor: hexToRgba(subAccent, colors.isDark ? 0.22 : 0.14),
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Ionicons name={subIcon} size={15} color={subAccent} />
                    </View>
                    <Text
                      style={{ fontSize: 17, fontWeight: '700', color: colors.text, letterSpacing: -0.25 }}
                      numberOfLines={1}
                    >
                      {subject?.name || 'Môn học khác'}
                    </Text>
                    <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textMuted }}>
                      {totalQs} câu
                    </Text>
                  </View>

                  {items.length > 1 && (
                    <Pressable
                      hitSlop={8}
                      onPress={() =>
                        launchCombinedRevision(
                          items,
                          `Ôn câu sai — ${subject?.name || 'Môn học'}`,
                          subject?.id || items[0].quiz.subjectId
                        )
                      }
                      style={({ pressed }) => [
                        {
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 4,
                          opacity: pressed ? 0.6 : 1,
                        },
                        Platform.OS === 'web'
                          ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                          : undefined,
                      ]}
                    >
                      <Text style={{ fontSize: 13, fontWeight: '600', color: subAccent }}>
                        Ôn cả môn
                      </Text>
                      <Ionicons name="chevron-forward" size={14} color={subAccent} />
                    </Pressable>
                  )}
                </View>

                {/* Ultra-Clean Scannable Queue Surface (Zero text clutter!) */}
                <View
                  style={[
                    styles.queueSurface,
                    {
                      backgroundColor: colors.card,
                    },
                    softShadow(colors.isDark, 'sm'),
                  ]}
                >
                  {items.map(({ quiz, savedQs }, idx) => {
                    const highRiskCount = savedQs.filter(q => (q.wrongStreak || 0) > 0).length;
                    const severityColor = highRiskCount > 0 ? colors.danger : colors.warning;

                    return (
                      <React.Fragment key={quiz.id}>
                        {idx > 0 && (
                          <View
                            style={[
                              styles.queueDivider,
                              { backgroundColor: colors.separator },
                            ]}
                          />
                        )}
                        <Pressable
                          onPress={() => {
                            haptics.playSelect();
                            onStartRevisionQuiz(quiz, savedQs);
                          }}
                          style={state => {
                            const hovered = Boolean((state as { hovered?: boolean }).hovered);
                            return [
                              styles.queueRow,
                              { paddingVertical: 15, paddingHorizontal: 18 },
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
                          <LivePulseDot
                            color={severityColor}
                            size={8}
                            active={highRiskCount > 0}
                          />

                          <Text
                            style={{
                              fontSize: 15,
                              fontWeight: '600',
                              color: colors.text,
                              flex: 1,
                              letterSpacing: -0.15,
                            }}
                            numberOfLines={1}
                          >
                            {quiz.title}
                          </Text>

                          <View
                            style={[
                              styles.queuePlayPill,
                              {
                                backgroundColor: hexToRgba(
                                  severityColor,
                                  colors.isDark ? 0.18 : 0.11
                                ),
                                paddingHorizontal: 12,
                                paddingVertical: 6,
                              },
                            ]}
                          >
                            <Text
                              style={{
                                fontSize: 12.5,
                                fontWeight: '700',
                                color: severityColor,
                                fontVariant: ['tabular-nums'],
                              }}
                            >
                              {savedQs.length} câu
                            </Text>
                            <Ionicons name="chevron-forward" size={13} color={severityColor} />
                          </View>
                        </Pressable>
                      </React.Fragment>
                    );
                  })}
                </View>
              </FadeInSlide>
            );
          })}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: 18, gap: 18, paddingBottom: 142 },
  absFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  headerBlock: { gap: 16 },
  triageBanner: {
    borderRadius: 24,
    padding: 22,
    overflow: 'hidden',
  },
  triageBannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  triageEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  triageBigNumber: {
    fontSize: 40,
    fontWeight: '700',
    letterSpacing: -1.2,
    fontVariant: ['tabular-nums'],
    lineHeight: 44,
  },
  inlineStatChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  triageCtaBtn: {
    height: 42,
    paddingHorizontal: 18,
    gap: 7,
  },
  filterChip: { paddingHorizontal: 14, height: 34 },
  emptyZenBox: {
    borderRadius: 24,
    padding: 40,
    alignItems: 'center',
    gap: 10,
  },
  emptyIconBox: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  sectionDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  queueSurface: {
    borderRadius: 20,
    overflow: 'hidden',
  },
  queueDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 20,
  },
  queueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  severityBar: {
    width: 3.5,
    alignSelf: 'stretch',
    minHeight: 38,
    borderRadius: 999,
  },
  queuePlayPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    height: 32,
    borderRadius: 999,
  },
});
