import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  ScrollView,
  Modal,
  TextInput,
  Pressable,
  Platform,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import Ionicons from '../components/AppIcon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Subject, Quiz, Question, QuizAttempt, QuestionGroup } from '../types';
import {
  AppColors,
  EDITORIAL_SERIF,
  MODAL_SUPPORTED_ORIENTATIONS,
  TYPO,
  hexToRgba,
  resolveSubjectIonicon,
  softShadow,
  useResponsive,
} from '../theme/theme';
import {
  ExamScheduleModal,
  computeSubjectKpiStats,
  buildKpiVirtualQuiz,
  addDaysToToday,
  parseIsoParts,
} from '../components/ExamCountdownPacer';
import {
  BouncePressable,
  AnimatedProgressBar,
  SlidingSegmentedControl,
  FadeInSlide,
  SpringModalCard,
} from '../components/AnimatedPrimitives';
import { SpotlightCard, HoverPillButton } from '../components/LuxuryPrimitives';
import { ActionSheetModal } from '../components/ActionSheetModal';
import { TagWeaknessCard } from '../components/StudyAnalyticsWidgets';
import { computeSrsPriority } from '../utils/spacedRepetition';
import {
  generateId,
  isQuestionReady,
  shuffleArray,
  getTodayDateKey,
  formatDateVi,
} from '../utils/parser';
import { haptics } from '../utils/haptics';

interface SubjectDetailScreenProps {
  subject: Subject;
  subjects: Subject[];
  quizzes: Quiz[];
  attempts: QuizAttempt[];
  colors: AppColors;
  onBack: () => void;
  onCreateQuiz: () => void;
  onEditQuiz: (quiz: Quiz) => void;
  onDuplicateQuiz: (quiz: Quiz) => Promise<void>;
  onSplitQuiz?: (newQuizzes: Quiz[], deleteOriginalId?: string) => Promise<void>;
  onDeleteQuiz: (quizId: string) => Promise<void>;
  onShareQuiz: (quiz: Quiz) => void;
  onStartQuiz: (
    quiz: Quiz,
    modeOverride?: 'practice' | 'exam',
    customQuestions?: Question[],
    isCustomMix?: boolean
  ) => void;
  onStartFlashcards?: (title: string, questions: Question[], sourceQuiz?: Quiz) => void;
  onPracticeTag?: (tag: string, questions: Question[]) => void;
  onUpdateSubjectExamDate: (subject: Subject, examDate: string | undefined) => Promise<void>;
  onOpenSpotlight: () => void;
  onToggleThemeRipple: (origin?: { x?: number; y?: number }) => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

export function SubjectDetailScreen({
  subject,
  subjects,
  quizzes,
  attempts,
  colors,
  onBack,
  onCreateQuiz,
  onEditQuiz,
  onDuplicateQuiz,
  onSplitQuiz,
  onDeleteQuiz,
  onShareQuiz,
  onStartQuiz,
  onStartFlashcards,
  onPracticeTag,
  onUpdateSubjectExamDate,
  onToggleThemeRipple,
  showToast,
}: SubjectDetailScreenProps) {
  const { isTablet, width: viewportWidth } = useResponsive();
  const hasDesktopSidebar = viewportWidth >= 960;
  const insets = useSafeAreaInsets();
  const [launchMode, setLaunchMode] = useState<'practice' | 'exam'>('practice');
  const [mixOpen, setMixOpen] = useState(false);
  const [selectedMixIds, setSelectedMixIds] = useState<string[]>([]);
  const [mixCountText, setMixCountText] = useState('40');
  const [mixTimeMinutes, setMixTimeMinutes] = useState<number>(0); // 0 = auto
  const [mixStrategy, setMixStrategy] = useState<'random' | 'smart_weak'>('random');
  const [mixMode, setMixMode] = useState<'practice' | 'exam'>('exam');
  const [actionQuiz, setActionQuiz] = useState<Quiz | null>(null);
  const [confirmDeleteQuiz, setConfirmDeleteQuiz] = useState<Quiz | null>(null);
  const [splitTargetQuiz, setSplitTargetQuiz] = useState<Quiz | null>(null);
  const [splitChunkSize, setSplitChunkSize] = useState(50);
  const [keepOriginalOnSplit, setKeepOriginalOnSplit] = useState(true);
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [scheduleDate, setScheduleDate] = useState(subject.examDate || addDaysToToday(7));
  const [subjectMenuOpen, setSubjectMenuOpen] = useState(false);

  const todayKey = useMemo(() => getTodayDateKey(), []);
  const accent = subject.color || colors.primary;

  const subjectQuizzes = useMemo(
    () => quizzes.filter(q => q.subjectId === subject.id),
    [quizzes, subject.id]
  );

  const kpiStatsMap = useMemo(
    () => computeSubjectKpiStats(subjects, quizzes, attempts, todayKey),
    [subjects, quizzes, attempts, todayKey]
  );

  const remainingQuestionsMap = useMemo(() => {
    const out: Record<string, { remaining: number; total: number }> = {};
    Object.entries(kpiStatsMap).forEach(([id, st]) => {
      out[id] = { remaining: st.remainingCount, total: st.totalQuestions };
    });
    return out;
  }, [kpiStatsMap]);

  const kpi = kpiStatsMap[subject.id];
  const totalQuestions = kpi?.totalQuestions ?? 0;
  const masteredQuestions = kpi?.masteredCount ?? 0;
  const masteryPct = totalQuestions > 0 ? Math.round((masteredQuestions / totalQuestions) * 100) : 0;
  const daysLeft = kpi?.daysLeft ?? null;
  const isPast = daysLeft !== null && daysLeft < 0;
  const isUpcoming = daysLeft !== null && daysLeft >= 0;
  const isUrgent = isUpcoming && daysLeft <= 3;
  const dailyKpi = kpi?.dailyKpi ?? 0;
  const todayPracticed = kpi?.todayPracticedCount ?? 0;
  const kpiDoneToday = dailyKpi > 0 && todayPracticed >= dailyKpi;
  const kpiPercent =
    dailyKpi > 0 ? Math.min(100, Math.round((todayPracticed / dailyKpi) * 100)) : 100;

  const attemptCount = useMemo(
    () => attempts.filter(a => a.subjectId === subject.id).length,
    [attempts, subject.id]
  );

  const openScheduleModal = () => {
    haptics.playSelect();
    setScheduleDate(subject.examDate || addDaysToToday(7));
    setScheduleOpen(true);
  };

  const handleSaveSchedule = async () => {
    const val = scheduleDate.trim();
    if (val && !parseIsoParts(val)) {
      showToast('Ngày không hợp lệ!', 'error');
      return;
    }
    await onUpdateSubjectExamDate(subject, val || undefined);
    setScheduleOpen(false);
    haptics.playCorrect();
    showToast(
      val
        ? `Đã đặt lịch thi môn ${subject.name} ngày ${formatDateVi(val)}`
        : `Đã gỡ lịch thi môn ${subject.name}`
    );
  };

  const handleLaunchKpi = () => {
    if (!kpi || kpi.totalQuestions === 0) {
      showToast('Môn học này chưa có câu hỏi nào để luyện!', 'error');
      return;
    }
    const { virtualQuiz, selectedQuestions } = buildKpiVirtualQuiz(subject, kpi, quizzes);
    onStartQuiz(virtualQuiz, 'practice', selectedQuestions, true);
  };

  const openMixModal = () => {
    setSelectedMixIds(subjectQuizzes.map(q => q.id));
    setMixOpen(true);
  };

  const toggleMixId = (id: string) => {
    setSelectedMixIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const handleStartMix = () => {
    const pickedQuizzes = subjectQuizzes.filter(q => selectedMixIds.includes(q.id));
    const pool: Question[] = [];
    const groups: QuestionGroup[] = [];

    pickedQuizzes.forEach(qz => {
      groups.push({ id: qz.id, name: qz.title, type: 'SINGLE ANSWER' });
      qz.questions.forEach(ques => {
        if (isQuestionReady(ques)) {
          pool.push({ ...ques, groupId: qz.id, sourceQuizId: qz.id });
        }
      });
    });

    if (pool.length === 0) {
      showToast('Không có câu hỏi hợp lệ nào trong các bộ đề đã chọn', 'error');
      return;
    }

    const desired = Math.max(1, Math.min(pool.length, parseInt(mixCountText, 10) || pool.length));
    const chosen =
      mixStrategy === 'smart_weak'
        ? (() => {
            const now = Date.now();
            const ranked = [...pool].sort((a, b) => {
              const pDiff = computeSrsPriority(b, now) - computeSrsPriority(a, now);
              if (pDiff !== 0) return pDiff;
              return (a.correctStreak || 0) - (b.correctStreak || 0);
            });
            return shuffleArray(ranked.slice(0, desired));
          })()
        : shuffleArray(pool).slice(0, desired);

    const resolvedTime =
      mixTimeMinutes > 0 ? mixTimeMinutes : Math.max(10, Math.ceil(chosen.length * 0.8));

    const virtualQuiz: Quiz = {
      id: generateId(),
      subjectId: subject.id,
      title: `Thi thử tổng hợp — ${subject.name} (${chosen.length} câu)`,
      description:
        mixStrategy === 'smart_weak'
          ? `Ưu tiên câu hay sai & chưa thuộc từ ${pickedQuizzes.length} bộ đề.`
          : `Trộn ngẫu nhiên từ ${pickedQuizzes.length} bộ đề.`,
      timeLimitMinutes: resolvedTime,
      defaultMode: mixMode,
      shuffleQuestions: false,
      shuffleOptions: true,
      groups,
      questions: chosen,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    setMixOpen(false);
    haptics.playSelect();
    onStartQuiz(virtualQuiz, mixMode, chosen, true);
  };

  const handleConfirmSplitQuiz = async () => {
    if (!splitTargetQuiz || !onSplitQuiz) return;
    const qs = splitTargetQuiz.questions;
    if (qs.length <= splitChunkSize) {
      showToast(`Bộ đề chỉ có ${qs.length} câu, hãy chọn kích thước mỗi phần nhỏ hơn`, 'error');
      return;
    }

    const totalParts = Math.ceil(qs.length / splitChunkSize);
    const now = Date.now();
    const parts: Quiz[] = [];
    for (let i = 0; i < totalParts; i++) {
      const start = i * splitChunkSize;
      const slice = qs.slice(start, start + splitChunkSize);
      const end = start + slice.length;
      parts.push({
        ...splitTargetQuiz,
        id: generateId(),
        title: `${splitTargetQuiz.title} — Phần ${i + 1}/${totalParts} (Câu ${start + 1}–${end})`,
        timeLimitMinutes: Math.max(10, Math.ceil(slice.length * 0.8)),
        questions: slice,
        createdAt: now + i,
        updatedAt: now + i,
      });
    }

    await onSplitQuiz(parts, keepOriginalOnSplit ? undefined : splitTargetQuiz.id);
    setSplitTargetQuiz(null);
    haptics.playCorrect();
    showToast(`Đã tách thành ${totalParts} bộ đề (${splitChunkSize} câu/phần)!`);
  };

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
          paddingTop: insets.top + (hasDesktopSidebar ? 24 : 14),
          paddingBottom: hasDesktopSidebar ? 52 : Math.max(insets.bottom + 116, 134),
          paddingHorizontal: isTablet ? 40 : 18,
          maxWidth: 1080,
          alignSelf: 'center',
          width: '100%',
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Navigation Bar */}
      <View style={styles.topNav}>
        <HoverPillButton
          colors={colors}
          variant="glass"
          onPress={() => {
            haptics.playSlide();
            onBack();
          }}
          contentStyle={styles.backBtn}
        >
          <Ionicons name="chevron-back" size={16} color={colors.text} />
          <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>Môn học</Text>
        </HoverPillButton>

        <View style={styles.topActions}>
          {onStartFlashcards && totalQuestions > 0 && (
            <HoverPillButton
              colors={colors}
              variant="subtle"
              onPress={() => {
                const allQs = subjectQuizzes.flatMap(qz =>
                  qz.questions.map(q => ({ ...q, sourceQuizId: qz.id }))
                );
                onStartFlashcards(subject.name, allQs);
              }}
              contentStyle={styles.secondaryPill}
            >
              <Ionicons name="albums-outline" size={16} color={accent} />
              <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>
                Flashcard
              </Text>
            </HoverPillButton>
          )}

          <HoverPillButton
            colors={colors}
            variant="primary"
            onPress={onCreateQuiz}
            contentStyle={styles.primaryPill}
          >
            <Ionicons name="add" size={17} color="#FFFFFF" />
            <Text style={styles.primaryPillText}>Tạo đề</Text>
          </HoverPillButton>

          <HoverPillButton
            colors={colors}
            variant="subtle"
            onPress={() => setSubjectMenuOpen(true)}
            contentStyle={{ width: 38, height: 38 }}
          >
            <Ionicons name="ellipsis-horizontal" size={18} color={colors.textSecondary} />
          </HoverPillButton>
        </View>
      </View>

      {/* Clean Single-Surface Subject Header */}
      <SpotlightCard
        colors={colors}
        accentColor={accent}
        hoverLift={false}
        borderRadius={24}
        contentStyle={styles.bookHeaderCard}
      >
        <View style={{ gap: 16 }}>
          <View style={styles.bookIdentityTop}>
            <View
              style={[
                {
                  width: 52,
                  height: 52,
                  borderRadius: 15,
                  backgroundColor: accent,
                  alignItems: 'center',
                  justifyContent: 'center',
                },
                Platform.OS === 'web'
                  ? ({
                      boxShadow: `0 6px 16px -4px ${hexToRgba(accent, 0.45)}`,
                    } as unknown as ViewStyle)
                  : {
                      shadowColor: accent,
                      shadowOffset: { width: 0, height: 4 },
                      shadowOpacity: 0.28,
                      shadowRadius: 8,
                      elevation: 3,
                    },
              ]}
            >
              <Ionicons
                name={resolveSubjectIonicon(subject.icon, subject.name) as keyof typeof Ionicons.glyphMap}
                size={24}
                color="#FFFFFF"
              />
            </View>

            <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
              <Text
                style={[styles.subjectTitle, { color: colors.text, fontSize: isTablet ? 26 : 22 }]}
                numberOfLines={2}
              >
                {subject.name}
              </Text>
              <Text style={{ fontSize: 14, color: colors.textSecondary }}>
                {subjectQuizzes.length} bộ đề · {totalQuestions} câu
                {totalQuestions > 0 ? ` · Thuộc ${masteryPct}%` : ''}
                {isUpcoming
                  ? daysLeft === 0
                    ? ' · Thi hôm nay'
                    : ` · Còn ${daysLeft} ngày`
                  : ''}
              </Text>
            </View>

            {isUpcoming && totalQuestions > 0 && dailyKpi > 0 && (
              <HoverPillButton
                colors={colors}
                variant="primary"
                onPress={handleLaunchKpi}
                contentStyle={[
                  styles.kpiCtaBtn,
                  { backgroundColor: kpiDoneToday ? colors.success : accent, paddingHorizontal: 16 },
                ]}
              >
                <Ionicons name={kpiDoneToday ? 'checkmark' : 'play'} size={13} color="#FFFFFF" />
                <Text style={{ fontSize: 13.5, fontWeight: '600', color: '#FFFFFF' }}>
                  {kpiDoneToday ? 'Xong KPI' : `Ôn ${dailyKpi} câu`}
                </Text>
              </HoverPillButton>
            )}
          </View>

          <AnimatedProgressBar
            percent={masteryPct}
            fillColor={masteryPct >= 80 ? colors.success : accent}
            trackColor={trackBg}
            height={5}
          />
        </View>
      </SpotlightCard>

      {/* Apple Books Table of Contents Header + Single Global Mode Switcher */}
      <View style={{ gap: 12 }}>
        <View style={styles.tocHeaderRow}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Text style={[TYPO.title2, { color: colors.text }]}>Mục lục bộ đề</Text>
            <View style={[styles.countBadge, { backgroundColor: subtlePillBg }]}>
              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary }}>
                {subjectQuizzes.length}
              </Text>
            </View>
          </View>

          {subjectQuizzes.length > 0 && (
            <SlidingSegmentedControl
              options={[
                {
                  id: 'practice',
                  label: 'Luyện tập',
                  icon: (
                    <Ionicons
                      name="bulb-outline"
                      size={13}
                      color={launchMode === 'practice' ? '#FFFFFF' : colors.textSecondary}
                    />
                  ),
                },
                {
                  id: 'exam',
                  label: 'Thi thử',
                  icon: (
                    <Ionicons
                      name="timer-outline"
                      size={13}
                      color={launchMode === 'exam' ? '#FFFFFF' : colors.textSecondary}
                    />
                  ),
                },
              ]}
              value={launchMode}
              onChange={setLaunchMode}
              trackBg={colors.cardAlt}
              activeBg={accent}
              inactiveTextColor={colors.textSecondary}
              height={32}
              padding={3}
              style={{ width: isTablet ? 236 : 210 }}
            />
          )}
        </View>

        {subjectQuizzes.length === 0 ? (
          <SpotlightCard
            colors={colors}
            accentColor={accent}
            ambientCorner
            contentStyle={styles.emptyCard}
          >
            <View style={[styles.emptyIconBox, { backgroundColor: hexToRgba(accent, 0.14) }]}>
              <Ionicons name="document-text-outline" size={26} color={accent} />
            </View>
            <Text style={[TYPO.title3, { color: colors.text }]}>Sổ chưa có bộ đề nào</Text>
            <Text
              style={[
                TYPO.subhead,
                { color: colors.textMuted, textAlign: 'center', maxWidth: 360 },
              ]}
            >
              Nhập trực tiếp file Word/PDF, dán văn bản trắc nghiệm hoặc quét ảnh OCR để thêm chương mới.
            </Text>
            <HoverPillButton
              colors={colors}
              variant="primary"
              onPress={onCreateQuiz}
              contentStyle={[styles.primaryPill, { marginTop: 6 }]}
            >
              <Ionicons name="add" size={17} color="#FFFFFF" />
              <Text style={styles.primaryPillText}>Tạo bộ đề đầu tiên</Text>
            </HoverPillButton>
          </SpotlightCard>
        ) : (
          /* ONE Clean Grouped Apple Books Chapter List (Eliminates 18 Noisy Cards & Buttons!) */
          <View
            style={[
              styles.tocContainer,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderTopColor: topRimHighlight,
              },
              softShadow(colors.isDark, 'sm'),
            ]}
          >
            {subjectQuizzes.map((qz, index) => {
              const readyCount = qz.questions.filter(isQuestionReady).length;
              const incompleteCount = qz.questions.length - readyCount;
              const masteredCount = qz.questions.filter(q => (q.correctStreak || 0) >= 1).length;
              const quizMasteryPct =
                qz.questions.length > 0
                  ? Math.round((masteredCount / qz.questions.length) * 100)
                  : 0;
              const quizAttempts = attempts.filter(a => a.quizId === qz.id);
              const bestAcc =
                quizAttempts.length > 0
                  ? Math.max(...quizAttempts.map(a => a.accuracyPercent))
                  : null;
              const isCompleted = quizMasteryPct >= 90 && qz.questions.length > 0;

              return (
                <FadeInSlide
                  key={qz.id}
                  delay={Math.min(index, 12) * 28}
                  offsetY={10}
                >
                  {index > 0 && (
                    <View
                      style={[
                        styles.tocDivider,
                        { backgroundColor: colors.separator },
                      ]}
                    />
                  )}
                  <Pressable
                    onPress={() => {
                      haptics.playSelect();
                      onStartQuiz(qz, launchMode);
                    }}
                    style={state => {
                      const hovered = Boolean((state as { hovered?: boolean }).hovered);
                      return [
                        styles.tocRow,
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
                    {/* Chapter Number Index / Completed Checkmark */}
                    <View
                      style={[
                        styles.chapterBadge,
                        {
                          backgroundColor: isCompleted
                            ? colors.successSoft
                            : hexToRgba(accent, colors.isDark ? 0.14 : 0.10),
                        },
                      ]}
                    >
                      {isCompleted ? (
                        <Ionicons name="checkmark" size={16} color={colors.success} />
                      ) : (
                        <Text
                          style={{
                            fontSize: 12.5,
                            fontWeight: '700',
                            color: accent,
                            fontVariant: ['tabular-nums'],
                          }}
                        >
                          {String(index + 1).padStart(2, '0')}
                        </Text>
                      )}
                    </View>

                    {/* Clean Title + Single Calm Subtitle */}
                    <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                      <Text
                        style={[styles.chapterTitle, { color: colors.text, fontSize: 16 }]}
                        numberOfLines={isTablet ? 1 : 2}
                      >
                        {qz.title}
                      </Text>

                      <Text style={{ fontSize: 13, color: colors.textMuted }}>
                        {qz.questions.length} câu
                        {bestAcc !== null ? ` · Cao nhất ${bestAcc}%` : ''}
                        {incompleteCount > 0 ? ` · Chưa có đáp án (${incompleteCount})` : ''}
                      </Text>
                    </View>

                    {/* Minimal Menu Icon Only (Tap anywhere on row to start!) */}
                    <Pressable
                      hitSlop={10}
                      onPress={e => {
                        e?.stopPropagation?.();
                        haptics.playSelect();
                        setActionQuiz(qz);
                      }}
                      style={({ pressed }) => [
                        styles.smallIconBtn,
                        {
                          opacity: pressed ? 0.55 : 0.72,
                        },
                        Platform.OS === 'web'
                          ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                          : undefined,
                      ]}
                    >
                      <Ionicons
                        name="ellipsis-horizontal"
                        size={18}
                        color={colors.textMuted}
                      />
                    </Pressable>
                  </Pressable>
                </FadeInSlide>
              );
            })}
          </View>
        )}
      </View>

      {/* Subject-Level Tag Weakness Analytics (shows when any question has tags) */}
      {onPracticeTag && subjectQuizzes.some(qz => qz.questions.some(q => (q.tags?.length || 0) > 0)) && (
        <TagWeaknessCard
          quizzes={quizzes}
          subjectId={subject.id}
          colors={colors}
          accentColor={accent}
          onPracticeTag={onPracticeTag}
        />
      )}

      {/* Interactive Monthly Exam Calendar Modal */}
      <ExamScheduleModal
        visible={scheduleOpen}
        lockSubject
        subjects={subjects}
        selectedSubjectId={subject.id}
        dateValue={scheduleDate}
        remainingQuestionsMap={remainingQuestionsMap}
        colors={colors}
        onChangeSubject={() => {}}
        onChangeDate={setScheduleDate}
        onClose={() => setScheduleOpen(false)}
        onSave={handleSaveSchedule}
      />

      {/* Custom Mix Modal */}
      <Modal
        visible={mixOpen}
        transparent
        animationType="fade"
        supportedOrientations={MODAL_SUPPORTED_ORIENTATIONS}
        onRequestClose={() => setMixOpen(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}>
          <SpringModalCard
            style={[
              styles.modalCard,
              { backgroundColor: colors.card },
              softShadow(colors.isDark, 'lg'),
            ]}
          >
            <View style={styles.spaceBetween}>
              <Text style={[TYPO.title3, { color: colors.text }]}>Thi thử tổng hợp đa chương</Text>
              <BouncePressable
                onPress={() => setMixOpen(false)}
                contentStyle={[styles.smallIconBtn, { backgroundColor: colors.cardAlt }]}
              >
                <Ionicons name="close" size={16} color={colors.text} />
              </BouncePressable>
            </View>

            <Text style={{ fontSize: 12.5, fontWeight: '500', color: colors.textSecondary }}>
              Chọn chương / bộ đề nguồn:
            </Text>
            <ScrollView style={{ maxHeight: 155 }} contentContainerStyle={{ gap: 7 }}>
              {subjectQuizzes.map(qz => {
                const checked = selectedMixIds.includes(qz.id);
                return (
                  <BouncePressable
                    key={qz.id}
                    onPress={() => toggleMixId(qz.id)}
                    contentStyle={[
                      styles.mixRow,
                      { backgroundColor: checked ? colors.primarySoft : colors.cardAlt },
                    ]}
                  >
                    <Ionicons
                      name={checked ? 'checkbox' : 'square-outline'}
                      size={19}
                      color={checked ? colors.primary : colors.textMuted}
                    />
                    <Text
                      style={{ flex: 1, fontSize: 13, fontWeight: '600', color: colors.text }}
                      numberOfLines={1}
                    >
                      {qz.title}
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.textMuted }}>
                      {qz.questions.length} câu
                    </Text>
                  </BouncePressable>
                );
              })}
            </ScrollView>

            {/* Quick question count presets */}
            <View style={{ gap: 6 }}>
              <View style={styles.spaceBetween}>
                <Text style={{ fontSize: 12, fontWeight: '500', color: colors.textSecondary }}>
                  Số lượng câu
                </Text>
                <View style={{ flexDirection: 'row', gap: 5 }}>
                  {[20, 40, 50, 60].map(preset => {
                    const active = mixCountText === String(preset);
                    return (
                      <Pressable
                        key={preset}
                        onPress={() => setMixCountText(String(preset))}
                        style={{
                          paddingHorizontal: 9,
                          paddingVertical: 3,
                          borderRadius: 999,
                          backgroundColor: active ? colors.primary : colors.cardAlt,
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 11.5,
                            fontWeight: '600',
                            color: active ? '#FFFFFF' : colors.textSecondary,
                          }}
                        >
                          {preset}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
              <TextInput
                value={mixCountText}
                onChangeText={setMixCountText}
                keyboardType="number-pad"
                placeholder="Nhập số câu..."
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { backgroundColor: colors.cardAlt, color: colors.text }]}
              />
            </View>

            {/* Time limit presets */}
            <View style={{ gap: 6 }}>
              <Text style={{ fontSize: 12, fontWeight: '500', color: colors.textSecondary }}>
                Thời gian làm bài
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {[
                  { mins: 0, label: 'Tự động' },
                  { mins: 15, label: '15 phút' },
                  { mins: 30, label: '30 phút' },
                  { mins: 45, label: '45 phút' },
                  { mins: 60, label: '60 phút' },
                ].map(opt => {
                  const active = mixTimeMinutes === opt.mins;
                  return (
                    <Pressable
                      key={opt.mins}
                      onPress={() => setMixTimeMinutes(opt.mins)}
                      style={{
                        paddingHorizontal: 11,
                        paddingVertical: 6,
                        borderRadius: 999,
                        backgroundColor: active ? colors.primarySoft : colors.cardAlt,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '600',
                          color: active ? colors.primary : colors.textSecondary,
                        }}
                      >
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {/* Strategy + Mode row */}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: '500', color: colors.textSecondary }}>
                  Chiến lược chọn câu
                </Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {(
                    [
                      { id: 'random', label: 'Ngẫu nhiên' },
                      { id: 'smart_weak', label: 'Ưu tiên yếu' },
                    ] as const
                  ).map(st => (
                    <HoverPillButton
                      key={st.id}
                      colors={colors}
                      variant={mixStrategy === st.id ? 'primary' : 'subtle'}
                      onPress={() => setMixStrategy(st.id)}
                      style={{ flex: 1 }}
                      contentStyle={{ height: 38 }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '600',
                          color: mixStrategy === st.id ? '#FFFFFF' : colors.textSecondary,
                        }}
                      >
                        {st.label}
                      </Text>
                    </HoverPillButton>
                  ))}
                </View>
              </View>
            </View>

            <View style={{ gap: 6 }}>
              <Text style={{ fontSize: 12, fontWeight: '500', color: colors.textSecondary }}>
                Chế độ thi
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {(['exam', 'practice'] as const).map(m => (
                  <HoverPillButton
                    key={m}
                    colors={colors}
                    variant={mixMode === m ? 'primary' : 'subtle'}
                    onPress={() => setMixMode(m)}
                    style={{ flex: 1 }}
                    contentStyle={{ height: 40 }}
                  >
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: '600',
                        color: mixMode === m ? '#FFFFFF' : colors.textSecondary,
                      }}
                    >
                      {m === 'exam' ? 'Thi thử (ẩn đáp án)' : 'Luyện tập'}
                    </Text>
                  </HoverPillButton>
                ))}
              </View>
            </View>

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 4 }}>
              <HoverPillButton
                colors={colors}
                variant="subtle"
                onPress={() => setMixOpen(false)}
                contentStyle={{ paddingHorizontal: 18, height: 38 }}
              >
                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>Hủy</Text>
              </HoverPillButton>
              <HoverPillButton
                colors={colors}
                variant="primary"
                onPress={handleStartMix}
                contentStyle={{ gap: 6, paddingHorizontal: 20, height: 38 }}
              >
                <Ionicons name="play" size={14} color="#FFFFFF" />
                <Text style={{ fontSize: 13, fontWeight: '600', color: '#FFFFFF' }}>
                  Bắt đầu thi
                </Text>
              </HoverPillButton>
            </View>
          </SpringModalCard>
        </View>
      </Modal>

      {/* Subject Secondary Tools Menu (Schedule + Mix Exam) */}
      <ActionSheetModal
        visible={subjectMenuOpen}
        title={subject.name}
        subtitle={`${subjectQuizzes.length} bộ đề · ${totalQuestions} câu hỏi`}
        colors={colors}
        onClose={() => setSubjectMenuOpen(false)}
        items={[
          ...(totalQuestions >= 5
            ? [
                {
                  id: 'mix-exam',
                  label: 'Thi thử trộn nhiều đề',
                  icon: 'shuffle-outline' as const,
                  onPress: openMixModal,
                },
              ]
            : []),
          {
            id: 'exam-schedule',
            label: subject.examDate
              ? `Đổi ngày thi (${formatDateVi(subject.examDate)})`
              : 'Đặt ngày thi & KPI hàng ngày',
            icon: 'calendar-outline' as const,
            onPress: openScheduleModal,
          },
        ]}
      />

      {/* Cross-platform Quiz Actions Sheet (includes instant alternate mode + all management tools) */}
      <ActionSheetModal
        visible={Boolean(actionQuiz)}
        title={actionQuiz?.title || ''}
        subtitle={
          actionQuiz
            ? `${actionQuiz.questions.length} câu hỏi · ${actionQuiz.timeLimitMinutes} phút`
            : undefined
        }
        colors={colors}
        onClose={() => setActionQuiz(null)}
        items={
          actionQuiz
            ? [
                {
                  id: 'start-alt-mode',
                  label:
                    launchMode === 'practice'
                      ? 'Mở chế độ Thi thử (tính giờ)'
                      : 'Mở chế độ Luyện tập (xem đáp án ngay)',
                  icon: launchMode === 'practice' ? 'timer-outline' : 'bulb-outline',
                  onPress: () =>
                    onStartQuiz(actionQuiz, launchMode === 'practice' ? 'exam' : 'practice'),
                },
                ...(onStartFlashcards && actionQuiz.questions.length > 0
                  ? [
                      {
                        id: 'start-flashcard',
                        label: `Lật thẻ Flashcard (${actionQuiz.questions.length} thẻ)`,
                        icon: 'albums-outline' as const,
                        onPress: () =>
                          onStartFlashcards(
                            actionQuiz.title,
                            actionQuiz.questions.map(q => ({ ...q, sourceQuizId: actionQuiz.id })),
                            actionQuiz
                          ),
                      },
                    ]
                  : []),
                {
                  id: 'edit-quiz',
                  label: 'Chỉnh sửa đề & AI tự giải đáp án',
                  icon: 'create-outline',
                  onPress: () => onEditQuiz(actionQuiz),
                },
                {
                  id: 'share-qr',
                  label: 'Link Cloud · Xuất PDF in đề · QR',
                  icon: 'qr-code-outline',
                  onPress: () => onShareQuiz(actionQuiz),
                },
                ...(actionQuiz.questions.length > 10 && onSplitQuiz
                  ? [
                      {
                        id: 'split-quiz',
                        label: `Tách nhanh thành nhiều phần (${actionQuiz.questions.length} câu)`,
                        icon: 'cut-outline' as const,
                        onPress: () => {
                          setSplitChunkSize(actionQuiz.questions.length > 100 ? 50 : 25);
                          setKeepOriginalOnSplit(true);
                          setSplitTargetQuiz(actionQuiz);
                        },
                      },
                    ]
                  : []),
                {
                  id: 'duplicate-quiz',
                  label: 'Nhân bản bộ đề',
                  icon: 'copy-outline',
                  onPress: () => {
                    onDuplicateQuiz(actionQuiz);
                  },
                },
                {
                  id: 'delete-quiz',
                  label: 'Xóa bộ đề',
                  icon: 'trash-outline',
                  destructive: true,
                  onPress: () => setConfirmDeleteQuiz(actionQuiz),
                },
              ]
            : []
        }
      />

      {/* Cross-platform Delete Quiz Confirm */}
      <ActionSheetModal
        visible={Boolean(confirmDeleteQuiz)}
        title={`Xóa "${confirmDeleteQuiz?.title || ''}"?`}
        subtitle="Hành động này không thể hoàn tác."
        colors={colors}
        onClose={() => setConfirmDeleteQuiz(null)}
        items={
          confirmDeleteQuiz
            ? [
                {
                  id: 'confirm-delete-quiz',
                  label: 'Xác nhận xóa bộ đề',
                  icon: 'trash-outline',
                  destructive: true,
                  onPress: () => {
                    onDeleteQuiz(confirmDeleteQuiz.id);
                  },
                },
              ]
            : []
        }
      />

      {/* Fast Split Long Quiz Modal */}
      <Modal
        visible={Boolean(splitTargetQuiz)}
        transparent
        animationType="fade"
        supportedOrientations={MODAL_SUPPORTED_ORIENTATIONS}
        onRequestClose={() => setSplitTargetQuiz(null)}
      >
        <View
          style={[
            styles.modalOverlay,
            {
              backgroundColor:
                Platform.OS === 'web'
                  ? hexToRgba(colors.bg, colors.isDark ? 0.44 : 0.28)
                  : hexToRgba(colors.bg, colors.isDark ? 0.28 : 0.18),
            },
            Platform.OS === 'web'
              ? ({
                  backdropFilter: 'blur(12px) saturate(140%)',
                  WebkitBackdropFilter: 'blur(12px) saturate(140%)',
                } as unknown as ViewStyle)
              : undefined,
          ]}
        >
          {Platform.OS !== 'web' && (
            <BlurView
              intensity={28}
              tint={colors.isDark ? 'dark' : 'light'}
              style={styles.absFill}
            />
          )}
          <Pressable style={styles.absFill} onPress={() => setSplitTargetQuiz(null)} />

          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.card, maxWidth: 420 },
              softShadow(colors.isDark, 'lg'),
            ]}
          >
            <View style={styles.spaceBetween}>
              <Text style={[TYPO.title3, { color: colors.text }]}>Tách nhanh bộ đề dài</Text>
              <HoverPillButton
                colors={colors}
                variant="subtle"
                onPress={() => setSplitTargetQuiz(null)}
                contentStyle={{ width: 32, height: 32 }}
              >
                <Ionicons name="close" size={16} color={colors.textSecondary} />
              </HoverPillButton>
            </View>

            {splitTargetQuiz && (
              <>
                <View
                  style={{
                    backgroundColor: colors.cardAlt,
                    borderRadius: 16,
                    padding: 13,
                    gap: 4,
                  }}
                >
                  <Text
                    style={{ fontSize: 14, fontWeight: '600', color: colors.text }}
                    numberOfLines={1}
                  >
                    {splitTargetQuiz.title}
                  </Text>
                  <Text style={{ fontSize: 12.5, color: colors.textMuted }}>
                    Tổng {splitTargetQuiz.questions.length} câu hỏi → Sẽ tách thành{' '}
                    <Text style={{ color: colors.primary, fontWeight: '700' }}>
                      {Math.ceil(splitTargetQuiz.questions.length / splitChunkSize)} phần
                    </Text>{' '}
                    ({splitChunkSize} câu/phần)
                  </Text>
                </View>

                <View style={{ gap: 8 }}>
                  <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.textSecondary }}>
                    Số câu mỗi phần
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 7 }}>
                    {[25, 30, 40, 50, 100].map(sz => {
                      const active = splitChunkSize === sz;
                      const disabled = splitTargetQuiz.questions.length <= sz;
                      return (
                        <HoverPillButton
                          key={sz}
                          colors={colors}
                          variant={active ? 'primary' : 'subtle'}
                          onPress={() => {
                            if (!disabled) setSplitChunkSize(sz);
                          }}
                          style={{ flex: 1, opacity: disabled ? 0.4 : 1 }}
                          contentStyle={{ height: 36 }}
                        >
                          <Text
                            style={{
                              fontSize: 12.5,
                              fontWeight: '600',
                              color: active ? '#FFFFFF' : colors.textSecondary,
                            }}
                          >
                            {sz}
                          </Text>
                        </HoverPillButton>
                      );
                    })}
                  </View>
                </View>

                <Pressable
                  onPress={() => {
                    haptics.playSelect();
                    setKeepOriginalOnSplit(prev => !prev);
                  }}
                  style={[styles.mixRow, { backgroundColor: colors.cardAlt }]}
                >
                  <Ionicons
                    name={keepOriginalOnSplit ? 'checkbox' : 'square-outline'}
                    size={19}
                    color={keepOriginalOnSplit ? colors.primary : colors.textMuted}
                  />
                  <Text style={{ flex: 1, fontSize: 13, fontWeight: '500', color: colors.text }}>
                    Giữ lại bộ đề gốc sau khi tách
                  </Text>
                </Pressable>

                <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
                  <HoverPillButton
                    colors={colors}
                    variant="subtle"
                    onPress={() => setSplitTargetQuiz(null)}
                    contentStyle={{ paddingHorizontal: 16, height: 38 }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textSecondary }}>
                      Hủy
                    </Text>
                  </HoverPillButton>
                  <HoverPillButton
                    colors={colors}
                    variant="primary"
                    onPress={handleConfirmSplitQuiz}
                    contentStyle={{ gap: 6, paddingHorizontal: 18, height: 38 }}
                  >
                    <Ionicons name="cut-outline" size={15} color="#FFFFFF" />
                    <Text style={{ fontSize: 13, fontWeight: '600', color: '#FFFFFF' }}>
                      Tách thành {Math.ceil(splitTargetQuiz.questions.length / splitChunkSize)} phần
                    </Text>
                  </HoverPillButton>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: 18, gap: 22, paddingBottom: 142 },
  absFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  topNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },
  backBtn: {
    gap: 4,
    paddingHorizontal: 14,
    height: 38,
  },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  secondaryPill: {
    gap: 6,
    paddingHorizontal: 14,
    height: 38,
  },
  primaryPill: {
    gap: 5,
    paddingHorizontal: 15,
    height: 38,
  },
  primaryPillText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },

  // Unified Book Header
  bookHeaderCard: {
    padding: 20,
  },
  bookHeaderRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 20,
  },
  bookIdentityCol: {
    flex: 1.3,
    justifyContent: 'space-between',
    gap: 16,
  },
  bookIdentityTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  miniBookThumb: {
    width: 46,
    height: 56,
    borderTopLeftRadius: 4,
    borderBottomLeftRadius: 4,
    borderTopRightRadius: 10,
    borderBottomRightRadius: 10,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniBookSpine: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 7,
  },
  subjectTitle: { fontSize: 23, fontWeight: '700', letterSpacing: -0.5 },
  bookKpiCol: {
    flex: 1,
    justifyContent: 'space-between',
    gap: 12,
  },
  examDatePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  kpiCtaBtn: {
    height: 36,
    gap: 6,
    paddingHorizontal: 16,
  },

  // Apple Books Table of Contents
  spaceBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  tocHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    flexWrap: 'wrap',
  },
  countBadge: { paddingHorizontal: 9, paddingVertical: 2, borderRadius: 999 },
  emptyCard: { padding: 40, alignItems: 'center', gap: 10 },
  emptyIconBox: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tocContainer: {
    borderRadius: 22,
    overflow: 'hidden',
  },
  tocDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 64,
  },
  tocRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  chapterBadge: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chapterTitle: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
    lineHeight: 20,
  },
  chapterMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 5,
  },
  chapterRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  miniProgressWrap: {
    width: 58,
  },
  chapterPlayPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingHorizontal: 11,
    minWidth: 32,
    height: 32,
    borderRadius: 999,
  },
  smallIconBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Modals
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalCard: { width: '100%', maxWidth: 460, borderRadius: 26, padding: 24, gap: 14 },
  mixRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: 14,
  },
  input: {
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 42,
    fontSize: 14,
    fontWeight: '600',
  },
});
