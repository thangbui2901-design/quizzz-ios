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
import { Ionicons } from '@expo/vector-icons';
import { Subject, Quiz, Question, QuizAttempt, QuestionGroup } from '../types';
import {
  AppColors,
  TYPO,
  resolveSubjectIonicon,
  softShadow,
  useResponsive,
} from '../theme/theme';
import { ExamCountdownPacer } from '../components/ExamCountdownPacer';
import {
  BouncePressable,
  FadeInSlide,
  AnimatedProgressBar,
} from '../components/AnimatedPrimitives';
import { SpotlightCard, HoverPillButton } from '../components/LuxuryPrimitives';
import { ActionSheetModal } from '../components/ActionSheetModal';
import { generateId, isQuestionReady, shuffleArray } from '../utils/parser';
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
  onDeleteQuiz: (quizId: string) => Promise<void>;
  onShareQuiz: (quiz: Quiz) => void;
  onStartQuiz: (
    quiz: Quiz,
    modeOverride?: 'practice' | 'exam',
    customQuestions?: Question[],
    isCustomMix?: boolean
  ) => void;
  onUpdateSubjectExamDate: (subject: Subject, examDate: string | undefined) => Promise<void>;
  onOpenSpotlight: () => void;
  onToggleThemeRipple: (origin?: { x: number; y: number }) => void;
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
  onDeleteQuiz,
  onShareQuiz,
  onStartQuiz,
  onUpdateSubjectExamDate,
  onOpenSpotlight,
  onToggleThemeRipple,
  showToast,
}: SubjectDetailScreenProps) {
  const { isTablet, isLargeTablet } = useResponsive();
  const [mixOpen, setMixOpen] = useState(false);
  const [selectedMixIds, setSelectedMixIds] = useState<string[]>([]);
  const [mixCountText, setMixCountText] = useState('30');
  const [mixMode, setMixMode] = useState<'practice' | 'exam'>('exam');
  const [actionQuiz, setActionQuiz] = useState<Quiz | null>(null);
  const [confirmDeleteQuiz, setConfirmDeleteQuiz] = useState<Quiz | null>(null);

  const subjectQuizzes = useMemo(
    () => quizzes.filter(q => q.subjectId === subject.id),
    [quizzes, subject.id]
  );

  const subjectStats = useMemo(() => {
    const totalQuestions = subjectQuizzes.reduce((s, q) => s + q.questions.length, 0);
    const masteredQuestions = subjectQuizzes.reduce(
      (s, q) => s + q.questions.filter(item => (item.correctStreak || 0) >= 1).length,
      0
    );
    const masteryPct =
      totalQuestions > 0 ? Math.round((masteredQuestions / totalQuestions) * 100) : 0;
    const subAttempts = attempts.filter(a => a.subjectId === subject.id);
    return {
      totalQuestions,
      masteredQuestions,
      masteryPct,
      attemptCount: subAttempts.length,
    };
  }, [subjectQuizzes, attempts, subject.id]);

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
    const chosen = shuffleArray(pool).slice(0, desired);

    const virtualQuiz: Quiz = {
      id: generateId(),
      subjectId: subject.id,
      title: `Đề trộn tổng hợp — ${subject.name} (${chosen.length} câu)`,
      description: `Trộn ngẫu nhiên từ ${pickedQuizzes.length} bộ đề.`,
      timeLimitMinutes: Math.max(10, Math.ceil(chosen.length * 0.8)),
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

  const openQuizActions = (qz: Quiz) => {
    haptics.playSelect();
    setActionQuiz(qz);
  };

  const cardWidth = isLargeTablet ? '31.9%' : isTablet ? '48.6%' : '100%';
  const accent = subject.color || colors.primary;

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
      {/* Sleek Rounded Top Navigation Bar */}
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
          <Text style={{ fontSize: 13.5, fontWeight: '600', color: colors.text }}>Tổng quan</Text>
        </HoverPillButton>

        <View style={styles.topActions}>
          {/* Compact Utility Capsule (Spotlight + Theme Toggle) */}
          <View style={[styles.utilityCapsule, { backgroundColor: colors.card }]}>
            <HoverPillButton
              colors={colors}
              variant="ghost"
              onPress={() => onOpenSpotlight()}
              contentStyle={styles.capsuleIconBtn}
            >
              <Ionicons name="search-outline" size={16} color={colors.textSecondary} />
            </HoverPillButton>
            <View style={[styles.capsuleDivider, { backgroundColor: colors.separator }]} />
            <HoverPillButton
              colors={colors}
              variant="ghost"
              onPress={origin => onToggleThemeRipple(origin)}
              contentStyle={styles.capsuleIconBtn}
            >
              <Ionicons
                name={colors.isDark ? 'sunny-outline' : 'moon-outline'}
                size={16}
                color={colors.isDark ? '#FBBF24' : colors.primary}
              />
            </HoverPillButton>
          </View>

          {subjectQuizzes.length > 0 && (
            <HoverPillButton
              colors={colors}
              variant="glass"
              onPress={openMixModal}
              contentStyle={styles.secondaryPill}
            >
              <Ionicons name="shuffle-outline" size={15} color={colors.primary} />
              <Text style={{ fontSize: 13, fontWeight: '600', color: colors.primary }}>Trộn đề</Text>
            </HoverPillButton>
          )}

          <HoverPillButton
            colors={colors}
            variant="primary"
            onPress={onCreateQuiz}
            contentStyle={styles.primaryPill}
          >
            <Ionicons name="add" size={17} color="#FFFFFF" />
            <Text style={styles.primaryPillText}>Tạo đề mới</Text>
          </HoverPillButton>
        </View>
      </View>

      {/* Balanced 2-Column Hero Bento Row: Subject Overview + Focused Exam Countdown */}
      <FadeInSlide delay={20}>
        <View style={[styles.heroBentoRow, !isTablet && { flexDirection: 'column' }]}>
          {/* Left: Subject Identity + Live Mastery */}
          <SpotlightCard
            colors={colors}
            accentColor={accent}
            ambientCorner
            style={{ flex: isTablet ? 1.35 : undefined }}
            contentStyle={styles.subjectHero}
          >
            <View style={styles.heroTopRow}>
              <View style={[styles.subIconBox, { backgroundColor: `${accent}1E` }]}>
                <Ionicons
                  name={resolveSubjectIonicon(subject.icon) as keyof typeof Ionicons.glyphMap}
                  size={24}
                  color={accent}
                />
              </View>
              <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                <Text style={[styles.subjectTitle, { color: colors.text }]} numberOfLines={2}>
                  {subject.name}
                </Text>
                <Text style={{ fontSize: 13, color: colors.textMuted }}>
                  {subjectQuizzes.length} bộ đề · {subjectStats.totalQuestions} câu hỏi
                  {subjectStats.attemptCount > 0 ? ` · ${subjectStats.attemptCount} lượt thi` : ''}
                </Text>
              </View>
            </View>

            <View style={{ gap: 8 }}>
              <View style={styles.spaceBetween}>
                <Text style={{ fontSize: 12, fontWeight: '500', color: colors.textMuted }}>
                  Mức độ làm chủ ({subjectStats.masteredQuestions}/{subjectStats.totalQuestions} câu)
                </Text>
                <Text
                  style={{
                    fontSize: 12.5,
                    fontWeight: '700',
                    color: accent,
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {subjectStats.masteryPct}%
                </Text>
              </View>
              <AnimatedProgressBar
                percent={subjectStats.masteryPct}
                fillColor={accent}
                trackColor={colors.cardAlt}
                height={6}
              />
            </View>
          </SpotlightCard>

          {/* Right: Focused Exam Countdown & Daily KPI */}
          <View style={{ flex: isTablet ? 1 : undefined }}>
            <ExamCountdownPacer
              subjects={subjects}
              quizzes={quizzes}
              attempts={attempts}
              colors={colors}
              focusedSubjectId={subject.id}
              onUpdateSubjectExamDate={onUpdateSubjectExamDate}
              onStartKpiSession={onStartQuiz}
              showToast={showToast}
            />
          </View>
        </View>
      </FadeInSlide>

      {/* Quiz Selection Section */}
      <View style={{ gap: 14 }}>
        <View style={styles.spaceBetween}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
            <Text style={[TYPO.title2, { color: colors.text }]}>Bộ đề ôn tập</Text>
            <View style={[styles.countBadge, { backgroundColor: colors.cardAlt }]}>
              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary }}>
                {subjectQuizzes.length}
              </Text>
            </View>
          </View>
        </View>

        {subjectQuizzes.length === 0 ? (
          <FadeInSlide delay={40}>
            <SpotlightCard
              colors={colors}
              accentColor={accent}
              ambientCorner
              contentStyle={styles.emptyCard}
            >
              <View style={[styles.emptyIconBox, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name="document-text-outline" size={26} color={colors.primary} />
              </View>
              <Text style={[TYPO.title3, { color: colors.text }]}>Chưa có bộ đề nào</Text>
              <Text
                style={[
                  TYPO.subhead,
                  { color: colors.textMuted, textAlign: 'center', maxWidth: 360 },
                ]}
              >
                Tạo bộ đề mới bằng Smart Import (dán văn bản trắc nghiệm hoặc quét ảnh OCR slide bài giảng).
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
          </FadeInSlide>
        ) : (
          <View style={[styles.quizGrid, isTablet && { flexDirection: 'row', flexWrap: 'wrap' }]}>
            {subjectQuizzes.map((qz, idx) => {
              const readyCount = qz.questions.filter(isQuestionReady).length;
              const incompleteCount = qz.questions.length - readyCount;
              const masteredCount = qz.questions.filter(q => (q.correctStreak || 0) >= 1).length;
              const masteryPct =
                qz.questions.length > 0
                  ? Math.round((masteredCount / qz.questions.length) * 100)
                  : 0;
              const quizAttempts = attempts.filter(a => a.quizId === qz.id);
              const bestAcc =
                quizAttempts.length > 0
                  ? Math.max(...quizAttempts.map(a => a.accuracyPercent))
                  : null;

              return (
                <FadeInSlide
                  key={qz.id}
                  delay={Math.min(180, idx * 35)}
                  style={{ width: cardWidth }}
                >
                  <SpotlightCard
                    colors={colors}
                    accentColor={accent}
                    ambientCorner
                    contentStyle={styles.quizCard}
                  >
                    {/* Card Top: Meta Chips + Minimal Action Icons */}
                    <View style={styles.spaceBetween}>
                      <View style={styles.badgesRow}>
                        <View style={[styles.metaBadge, { backgroundColor: colors.cardAlt }]}>
                          <Ionicons name="list-outline" size={12} color={colors.textSecondary} />
                          <Text style={[styles.metaBadgeText, { color: colors.textSecondary }]}>
                            {qz.questions.length} câu
                          </Text>
                        </View>
                        <View style={[styles.metaBadge, { backgroundColor: colors.cardAlt }]}>
                          <Ionicons name="time-outline" size={12} color={colors.textSecondary} />
                          <Text style={[styles.metaBadgeText, { color: colors.textSecondary }]}>
                            {qz.timeLimitMinutes}p
                          </Text>
                        </View>
                        {incompleteCount > 0 && (
                          <View style={[styles.metaBadge, { backgroundColor: colors.warningSoft }]}>
                            <Ionicons name="alert-circle-outline" size={12} color={colors.warning} />
                            <Text style={[styles.metaBadgeText, { color: colors.warning }]}>
                              Thiếu {incompleteCount}
                            </Text>
                          </View>
                        )}
                      </View>

                      <View style={styles.cardIcons}>
                        <BouncePressable
                          hitSlop={6}
                          onPress={() => onEditQuiz(qz)}
                          contentStyle={[styles.smallIconBtn, { backgroundColor: colors.cardAlt }]}
                        >
                          <Ionicons name="create-outline" size={14} color={colors.textSecondary} />
                        </BouncePressable>
                        <Pressable
                          hitSlop={6}
                          onPress={e => {
                            e?.stopPropagation?.();
                            openQuizActions(qz);
                          }}
                          style={state => {
                            const hovered = Boolean((state as { hovered?: boolean }).hovered);
                            return [
                              styles.smallIconBtn,
                              {
                                backgroundColor: hovered ? colors.primarySoft : colors.cardAlt,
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
                          <Ionicons
                            name="ellipsis-horizontal"
                            size={15}
                            color={colors.textSecondary}
                          />
                        </Pressable>
                      </View>
                    </View>

                    {/* Title & Description */}
                    <View style={{ gap: 4 }}>
                      <Text style={[styles.quizTitle, { color: colors.text }]} numberOfLines={2}>
                        {qz.title}
                      </Text>
                      {qz.description ? (
                        <Text
                          style={{ fontSize: 12.5, color: colors.textMuted, lineHeight: 18 }}
                          numberOfLines={2}
                        >
                          {qz.description}
                        </Text>
                      ) : null}
                    </View>

                    {/* Mastery Progress Bar */}
                    <View style={{ gap: 6 }}>
                      <AnimatedProgressBar
                        percent={masteryPct}
                        fillColor={accent}
                        trackColor={colors.cardAlt}
                        height={4}
                      />
                      <View style={styles.spaceBetween}>
                        <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                          Đã thuộc {masteredCount}/{qz.questions.length}
                        </Text>
                        <Text
                          style={{
                            fontSize: 11.5,
                            fontWeight: '600',
                            color: bestAcc !== null ? colors.success : colors.textMuted,
                          }}
                        >
                          {bestAcc !== null ? `Cao nhất ${bestAcc}%` : `${masteryPct}%`}
                        </Text>
                      </View>
                    </View>

                    {/* Primary Action Pills */}
                    <View style={styles.startBtnsRow}>
                      <HoverPillButton
                        colors={colors}
                        variant="subtle"
                        onPress={() => onStartQuiz(qz, 'practice')}
                        style={{ flex: 1 }}
                        contentStyle={[styles.startBtn, { backgroundColor: colors.primarySoft }]}
                      >
                        <Ionicons name="bulb-outline" size={15} color={colors.primary} />
                        <Text style={{ fontSize: 13, fontWeight: '600', color: colors.primary }}>
                          Luyện tập
                        </Text>
                      </HoverPillButton>

                      <HoverPillButton
                        colors={colors}
                        variant="primary"
                        onPress={() => onStartQuiz(qz, 'exam')}
                        style={{ flex: 1 }}
                        contentStyle={styles.startBtn}
                      >
                        <Ionicons name="play" size={14} color="#FFFFFF" />
                        <Text style={{ fontSize: 13, fontWeight: '600', color: '#FFFFFF' }}>
                          Thi thử
                        </Text>
                      </HoverPillButton>
                    </View>
                  </SpotlightCard>
                </FadeInSlide>
              );
            })}

            {/* Balanced Add Quiz Hover Card on iPad/Web */}
            {isTablet && (
              <FadeInSlide
                delay={Math.min(220, subjectQuizzes.length * 35)}
                style={{ width: cardWidth }}
              >
                <SpotlightCard
                  colors={colors}
                  accentColor={colors.primary}
                  onPress={onCreateQuiz}
                  contentStyle={styles.addGhostCard}
                >
                  <View style={[styles.addGhostIcon, { backgroundColor: colors.primarySoft }]}>
                    <Ionicons name="add" size={22} color={colors.primary} />
                  </View>
                  <Text style={[TYPO.headline, { color: colors.text, fontSize: 15 }]}>
                    Tạo bộ đề mới
                  </Text>
                  <Text
                    style={[
                      TYPO.caption,
                      { color: colors.textMuted, textAlign: 'center', maxWidth: 210 },
                    ]}
                  >
                    Smart Import văn bản hoặc quét ảnh OCR
                  </Text>
                </SpotlightCard>
              </FadeInSlide>
            )}
          </View>
        )}
      </View>

      {/* Custom Mix Modal */}
      <Modal
        visible={mixOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setMixOpen(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.card },
              softShadow(colors.isDark, 'lg'),
            ]}
          >
            <View style={styles.spaceBetween}>
              <Text style={[TYPO.title3, { color: colors.text }]}>Trộn đề tổng hợp</Text>
              <BouncePressable
                onPress={() => setMixOpen(false)}
                contentStyle={[styles.smallIconBtn, { backgroundColor: colors.cardAlt }]}
              >
                <Ionicons name="close" size={16} color={colors.text} />
              </BouncePressable>
            </View>

            <Text style={{ fontSize: 12.5, fontWeight: '500', color: colors.textSecondary }}>
              Chọn các bộ đề muốn trộn:
            </Text>
            <ScrollView style={{ maxHeight: 190 }} contentContainerStyle={{ gap: 8 }}>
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

            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: '500', color: colors.textSecondary }}>
                  Số lượng câu
                </Text>
                <TextInput
                  value={mixCountText}
                  onChangeText={setMixCountText}
                  keyboardType="number-pad"
                  style={[styles.input, { backgroundColor: colors.cardAlt, color: colors.text }]}
                />
              </View>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: '500', color: colors.textSecondary }}>
                  Chế độ
                </Text>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {(['practice', 'exam'] as const).map(m => (
                    <HoverPillButton
                      key={m}
                      colors={colors}
                      variant={mixMode === m ? 'primary' : 'subtle'}
                      onPress={() => setMixMode(m)}
                      style={{ flex: 1 }}
                      contentStyle={{ height: 42 }}
                    >
                      <Text
                        style={{
                          fontSize: 12.5,
                          fontWeight: '600',
                          color: mixMode === m ? '#FFFFFF' : colors.textSecondary,
                        }}
                      >
                        {m === 'practice' ? 'Luyện tập' : 'Thi thử'}
                      </Text>
                    </HoverPillButton>
                  ))}
                </View>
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
                  Bắt đầu trộn
                </Text>
              </HoverPillButton>
            </View>
          </View>
        </View>
      </Modal>

      {/* Cross-platform Quiz Actions Sheet */}
      <ActionSheetModal
        visible={Boolean(actionQuiz)}
        title={actionQuiz?.title || ''}
        subtitle={actionQuiz ? `${actionQuiz.questions.length} câu hỏi · ${actionQuiz.timeLimitMinutes} phút` : undefined}
        colors={colors}
        onClose={() => setActionQuiz(null)}
        items={
          actionQuiz
            ? [
                {
                  id: 'share-qr',
                  label: 'Chia sẻ mã QR & Link',
                  icon: 'qr-code-outline',
                  onPress: () => onShareQuiz(actionQuiz),
                },
                {
                  id: 'edit-quiz',
                  label: 'Chỉnh sửa bộ đề',
                  icon: 'create-outline',
                  onPress: () => onEditQuiz(actionQuiz),
                },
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
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: 18, gap: 22, paddingBottom: 108 },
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
  utilityCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingHorizontal: 4,
    height: 38,
  },
  capsuleIconBtn: { width: 32, height: 30, borderRadius: 999 },
  capsuleDivider: { width: 1, height: 15, marginHorizontal: 2 },
  secondaryPill: {
    gap: 6,
    paddingHorizontal: 14,
    height: 38,
  },
  primaryPill: {
    gap: 5,
    paddingHorizontal: 16,
    height: 38,
  },
  primaryPillText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },

  // Hero Bento
  heroBentoRow: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'stretch',
  },
  subjectHero: {
    padding: 22,
    gap: 18,
    justifyContent: 'space-between',
    minHeight: 152,
  },
  heroTopRow: { flexDirection: 'row', alignItems: 'center', gap: 15 },
  subIconBox: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subjectTitle: { fontSize: 23, fontWeight: '600', letterSpacing: -0.5 },

  // Quiz Grid
  spaceBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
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
  quizGrid: { gap: 14 },
  quizCard: {
    padding: 20,
    gap: 15,
    justifyContent: 'space-between',
    minHeight: 214,
  },
  badgesRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, flex: 1 },
  metaBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  metaBadgeText: { fontSize: 11.5, fontWeight: '600' },
  cardIcons: { flexDirection: 'row', gap: 6 },
  smallIconBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quizTitle: { fontSize: 16.5, fontWeight: '600', letterSpacing: -0.25, lineHeight: 22 },
  startBtnsRow: { flexDirection: 'row', gap: 8, marginTop: 2 },
  startBtn: { gap: 6, height: 38 },
  addGhostCard: {
    padding: 20,
    minHeight: 214,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  addGhostIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Mix Modal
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
