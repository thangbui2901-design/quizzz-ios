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
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';
import { Subject, Quiz, Question, QuizAttempt, AppSettings } from '../types';
import {
  AppColors,
  SUBJECT_COLORS,
  TYPO,
  resolveSubjectIonicon,
  useResponsive,
} from '../theme/theme';
import { ExamCountdownPacer } from '../components/ExamCountdownPacer';
import { AppTopBar } from '../components/AppTopBar';
import {
  FadeInSlide,
  AnimatedProgressBar,
} from '../components/AnimatedPrimitives';
import { SpotlightCard, HoverPillButton } from '../components/LuxuryPrimitives';
import { ActionSheetModal } from '../components/ActionSheetModal';
import { SubjectEditorModal } from '../components/SubjectEditorModal';
import {
  generateId,
  getTodayDateKey,
  dateKeyFromTimestamp,
  getDaysUntilExam,
} from '../utils/parser';
import { haptics } from '../utils/haptics';

interface HomeScreenProps {
  subjects: Subject[];
  quizzes: Quiz[];
  attempts: QuizAttempt[];
  settings: AppSettings;
  colors: AppColors;
  onSelectSubject: (subjectId: string) => void;
  onSaveSubject: (subject: Subject) => Promise<void>;
  onDeleteSubject: (subject: Subject) => Promise<void>;
  onUpdateSubjectExamDate: (subject: Subject, examDate: string | undefined) => Promise<void>;
  onStartKpiSession: (
    virtualQuiz: Quiz,
    mode: 'practice' | 'exam',
    customQuestions: Question[],
    isCustomMix: boolean
  ) => void;
  onOpenScanQR: () => void;
  onOpenSpotlight: () => void;
  onToggleThemeRipple: (origin?: { x: number; y: number }) => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

function getVietnameseTodayLabel(): string {
  const now = new Date();
  const weekdays = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
  return `${weekdays[now.getDay()]}, ${now.getDate()} tháng ${now.getMonth() + 1}`;
}

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Chào buổi sáng';
  if (hour < 18) return 'Chào buổi chiều';
  return 'Chào buổi tối';
}

function GradientActivityRing({
  percent,
  size = 78,
  strokeWidth = 7,
  primaryColor,
  secondaryColor,
  trackColor,
  textColor,
}: {
  percent: number;
  size?: number;
  strokeWidth?: number;
  primaryColor: string;
  secondaryColor: string;
  trackColor: string;
  textColor: string;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const strokeDashoffset = circumference - (circumference * clamped) / 100;

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Defs>
          <SvgLinearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={primaryColor} />
            <Stop offset="100%" stopColor={secondaryColor} />
          </SvgLinearGradient>
        </Defs>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="url(#ringGrad)"
          strokeWidth={strokeWidth}
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
      <Text
        style={{
          position: 'absolute',
          fontSize: 16,
          fontWeight: '700',
          color: textColor,
          fontVariant: ['tabular-nums'],
          letterSpacing: -0.4,
        }}
      >
        {clamped}%
      </Text>
    </View>
  );
}

export function HomeScreen({
  subjects,
  quizzes,
  attempts,
  settings,
  colors,
  onSelectSubject,
  onSaveSubject,
  onDeleteSubject,
  onUpdateSubjectExamDate,
  onStartKpiSession,
  onOpenScanQR,
  onOpenSpotlight,
  onToggleThemeRipple,
  showToast,
}: HomeScreenProps) {
  const { isTablet, isLargeTablet } = useResponsive();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [iconInput, setIconInput] = useState('BookOpen');
  const [colorInput, setColorInput] = useState(SUBJECT_COLORS[0]);
  const [actionSubject, setActionSubject] = useState<Subject | null>(null);
  const [confirmDeleteSubject, setConfirmDeleteSubject] = useState<Subject | null>(null);

  const todayKey = useMemo(() => getTodayDateKey(), []);
  const todayLabel = useMemo(() => getVietnameseTodayLabel(), []);
  const timeGreeting = useMemo(() => getTimeGreeting(), []);

  const stats = useMemo(() => {
    const todayQuestions = attempts
      .filter(a => dateKeyFromTimestamp(a.createdAt) === todayKey)
      .reduce((sum, a) => sum + a.totalQuestions, 0);

    const activeDates = new Set(attempts.map(a => dateKeyFromTimestamp(a.createdAt)));
    let streak = 0;
    const cursor = new Date();
    while (true) {
      const y = cursor.getFullYear();
      const m = String(cursor.getMonth() + 1).padStart(2, '0');
      const d = String(cursor.getDate()).padStart(2, '0');
      const key = `${y}-${m}-${d}`;
      if (activeDates.has(key)) {
        streak++;
        cursor.setDate(cursor.getDate() - 1);
      } else if (streak === 0 && key === todayKey) {
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    }

    const totalQuestions = quizzes.reduce((sum, q) => sum + q.questions.length, 0);
    const totalMastered = quizzes.reduce(
      (sum, q) => sum + q.questions.filter(item => (item.correctStreak || 0) >= 1).length,
      0
    );
    const overallMasteryPct =
      totalQuestions > 0 ? Math.round((totalMastered / totalQuestions) * 100) : 0;

    const avgAccuracy =
      attempts.length > 0
        ? Math.round(attempts.reduce((s, a) => s + a.accuracyPercent, 0) / attempts.length)
        : 0;
    const goalPercent = Math.min(
      100,
      Math.round((todayQuestions / Math.max(1, settings.dailyGoal)) * 100)
    );

    const latestReadyQuiz = [...quizzes]
      .filter(q => q.questions.length > 0)
      .sort((a, b) => b.updatedAt - a.updatedAt)[0];

    return {
      todayQuestions,
      streak,
      totalQuestions,
      totalMastered,
      overallMasteryPct,
      avgAccuracy,
      goalPercent,
      latestReadyQuiz,
    };
  }, [attempts, quizzes, todayKey, settings.dailyGoal]);

  const openCreateModal = () => {
    setEditingSubject(null);
    setNameInput('');
    setIconInput('BookOpen');
    setColorInput(SUBJECT_COLORS[subjects.length % SUBJECT_COLORS.length]);
    setModalOpen(true);
  };

  const openEditModal = (sub: Subject) => {
    setEditingSubject(sub);
    setNameInput(sub.name);
    setIconInput(sub.icon || 'BookOpen');
    setColorInput(sub.color || SUBJECT_COLORS[0]);
    setModalOpen(true);
  };

  const openSubjectActions = (sub: Subject) => {
    haptics.playSelect();
    setActionSubject(sub);
  };

  const handleSave = async () => {
    const trimmed = nameInput.trim();
    if (!trimmed) {
      showToast('Vui lòng nhập tên môn học', 'error');
      return;
    }
    const payload: Subject = editingSubject
      ? { ...editingSubject, name: trimmed, icon: iconInput, color: colorInput }
      : {
          id: generateId(),
          name: trimmed,
          icon: iconInput,
          color: colorInput,
          createdAt: Date.now(),
        };

    await onSaveSubject(payload);
    setModalOpen(false);
    haptics.playCorrect();
    showToast(editingSubject ? 'Đã cập nhật môn học' : 'Đã tạo môn học mới');
  };

  const cardWidth = isLargeTablet ? '31.9%' : isTablet ? '48.6%' : '100%';
  const subtlePillBg = colors.isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.05)';
  const ringTrack = colors.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)';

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
      {/* Flagship 3-Zone Top App Bar (Brand — Centered Spotlight — Unified Pill Controls) */}
      <View style={styles.headerBlock}>
        <AppTopBar
          colors={colors}
          onOpenSpotlight={onOpenSpotlight}
          onToggleThemeRipple={onToggleThemeRipple}
          onOpenScanQR={onOpenScanQR}
          rightAction={{
            label: 'Thêm môn',
            icon: 'add',
            onPress: openCreateModal,
          }}
        />

        {/* Clean Editorial Greeting Row */}
        <View style={styles.greetingRow}>
          <Text style={[styles.greetingTitle, { color: colors.text }]}>
            {timeGreeting}
            {settings.displayName &&
            settings.displayName.trim() !== 'Học viên Quizzz' &&
            settings.displayName.trim() !== 'Học viên QuizNote'
              ? `, ${settings.displayName.trim()}`
              : ''}
          </Text>
          <Text style={[styles.greetingMeta, { color: colors.textMuted }]}>
            {todayLabel}
          </Text>
        </View>
      </View>

      {/* Asymmetrical Luxury Bento Hero Dashboard (Pixel-Aligned Left & Right Columns) */}
      <FadeInSlide delay={20}>
        <View style={[styles.bentoRow, !isTablet && { flexDirection: 'column' }]}>
          {/* Left Hero Focus Card: Daily Progress Ring + Quick Practice */}
          <SpotlightCard
            colors={colors}
            accentColor={stats.goalPercent >= 100 ? colors.success : colors.primary}
            ambientCorner
            style={{ flex: isTablet ? 1.38 : undefined }}
            contentStyle={[styles.heroCard, isTablet && { flex: 1 }]}
          >
            <View style={styles.spaceBetween}>
              <View style={styles.eyebrowRow}>
                <View
                  style={[
                    styles.liveDot,
                    { backgroundColor: stats.goalPercent >= 100 ? colors.success : colors.primary },
                  ]}
                />
                <Text style={[styles.cardEyebrow, { color: colors.textMuted }]}>
                  MỤC TIÊU HÔM NAY
                </Text>
              </View>

              {stats.goalPercent >= 100 && (
                <View style={[styles.statusChip, { backgroundColor: colors.successSoft }]}>
                  <Text style={{ fontSize: 11.5, fontWeight: '600', color: colors.success }}>
                    Đạt mục tiêu
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.heroMainRow}>
              <GradientActivityRing
                percent={stats.goalPercent}
                size={isTablet ? 86 : 74}
                strokeWidth={7.5}
                primaryColor={stats.goalPercent >= 100 ? colors.success : colors.primary}
                secondaryColor={stats.goalPercent >= 100 ? '#34D399' : colors.info}
                trackColor={ringTrack}
                textColor={colors.text}
              />

              <View style={{ flex: 1, gap: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                  <Text style={[styles.heroNumber, { color: colors.text }]}>
                    {stats.todayQuestions}
                  </Text>
                  <Text style={[styles.heroUnit, { color: colors.textMuted }]}>
                    / {settings.dailyGoal} câu
                  </Text>
                </View>

                {stats.latestReadyQuiz ? (
                  <HoverPillButton
                    colors={colors}
                    variant="primary"
                    onPress={() =>
                      onStartKpiSession(
                        stats.latestReadyQuiz!,
                        'practice',
                        stats.latestReadyQuiz!.questions,
                        false
                      )
                    }
                    style={{ alignSelf: 'flex-start' }}
                    contentStyle={styles.heroActionPill}
                  >
                    <Ionicons name="play" size={13} color="#FFFFFF" />
                    <Text style={styles.heroActionText}>Luyện tập nhanh</Text>
                  </HoverPillButton>
                ) : (
                  <HoverPillButton
                    colors={colors}
                    variant="subtle"
                    onPress={() => openCreateModal()}
                    style={{ alignSelf: 'flex-start' }}
                    contentStyle={styles.heroActionPill}
                  >
                    <Ionicons name="add" size={14} color={colors.primary} />
                    <Text style={[styles.heroActionText, { color: colors.primary }]}>
                      Tạo môn học
                    </Text>
                  </HoverPillButton>
                )}
              </View>
            </View>
          </SpotlightCard>

          {/* Right Bento Stat Cluster */}
          <View style={[styles.bentoRightCol, { flex: isTablet ? 1 : undefined }]}>
            <View style={styles.miniStatRow}>
              {/* Streak Tile */}
              <SpotlightCard
                colors={colors}
                accentColor={colors.warning}
                ambientCorner
                style={{ flex: 1 }}
                contentStyle={[styles.miniStatCard, isTablet && { flex: 1 }]}
              >
                <View style={[styles.statMedallion, { backgroundColor: colors.warningSoft }]}>
                  <Ionicons name="flame" size={17} color={colors.warning} />
                </View>
                <View style={{ gap: 2 }}>
                  <Text style={[styles.miniStatValue, { color: colors.text }]}>
                    {stats.streak}
                    <Text style={[styles.miniStatSuffix, { color: colors.textMuted }]}> ngày</Text>
                  </Text>
                  <Text style={[styles.miniStatLabel, { color: colors.textMuted }]}>
                    Chuỗi ngày
                  </Text>
                </View>
              </SpotlightCard>

              {/* Accuracy Tile */}
              <SpotlightCard
                colors={colors}
                accentColor={colors.success}
                ambientCorner
                style={{ flex: 1 }}
                contentStyle={[styles.miniStatCard, isTablet && { flex: 1 }]}
              >
                <View style={[styles.statMedallion, { backgroundColor: colors.successSoft }]}>
                  <Ionicons name="checkmark-circle" size={17} color={colors.success} />
                </View>
                <View style={{ gap: 2 }}>
                  <Text style={[styles.miniStatValue, { color: colors.text }]}>
                    {stats.avgAccuracy > 0 ? `${stats.avgAccuracy}%` : '—'}
                  </Text>
                  <Text style={[styles.miniStatLabel, { color: colors.textMuted }]}>
                    Chính xác
                  </Text>
                </View>
              </SpotlightCard>
            </View>

            {/* Question Bank Mastery Tile */}
            <SpotlightCard
              colors={colors}
              accentColor={colors.info}
              ambientCorner
              contentStyle={styles.bankCard}
            >
              <View style={styles.spaceBetween}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
                  <View style={[styles.statMedallion, { backgroundColor: colors.infoSoft }]}>
                    <Ionicons name="layers" size={17} color={colors.info} />
                  </View>
                  <View>
                    <Text style={[styles.bankValue, { color: colors.text }]}>
                      {stats.totalQuestions}
                      <Text style={[styles.miniStatSuffix, { color: colors.textMuted }]}> câu</Text>
                    </Text>
                    <Text style={[styles.miniStatLabel, { color: colors.textMuted }]}>
                      Ngân hàng câu hỏi
                    </Text>
                  </View>
                </View>
                <Text
                  style={{
                    fontSize: 13.5,
                    fontWeight: '700',
                    color: colors.info,
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {stats.overallMasteryPct}%
                </Text>
              </View>
              <AnimatedProgressBar
                percent={stats.overallMasteryPct}
                fillColor={colors.info}
                trackColor={ringTrack}
                height={5}
              />
            </SpotlightCard>
          </View>
        </View>
      </FadeInSlide>

      {/* Modern Subject Showcase Grid */}
      <View style={{ gap: 14 }}>
        <View style={styles.spaceBetween}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
            <Text style={[TYPO.title2, { color: colors.text }]}>Môn học</Text>
            <View style={[styles.countBadge, { backgroundColor: subtlePillBg }]}>
              <Text style={[styles.countBadgeText, { color: colors.textSecondary }]}>
                {subjects.length}
              </Text>
            </View>
          </View>

          {subjects.length > 0 && (
            <HoverPillButton
              colors={colors}
              variant="subtle"
              onPress={() => openCreateModal()}
              contentStyle={styles.sectionAddBtn}
            >
              <Ionicons name="add" size={15} color={colors.primary} />
              <Text style={{ fontSize: 13, fontWeight: '600', color: colors.primary }}>
                Môn mới
              </Text>
            </HoverPillButton>
          )}
        </View>

        {subjects.length === 0 ? (
          <SpotlightCard
            colors={colors}
            accentColor={colors.primary}
            ambientCorner
            contentStyle={styles.emptyCard}
          >
            <View style={[styles.emptyIconBox, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="book-outline" size={26} color={colors.primary} />
            </View>
            <Text style={[TYPO.title3, { color: colors.text }]}>Chưa có môn học nào</Text>
            <Text
              style={[
                TYPO.subhead,
                { color: colors.textMuted, textAlign: 'center', maxWidth: 340 },
              ]}
            >
              Tạo môn học đầu tiên để nhập bộ đề trắc nghiệm, quét ảnh OCR và luyện tập mỗi ngày.
            </Text>
            <HoverPillButton
              colors={colors}
              variant="primary"
              onPress={() => openCreateModal()}
              contentStyle={[styles.primaryCta, { marginTop: 6 }]}
            >
              <Ionicons name="add" size={17} color="#FFFFFF" />
              <Text style={styles.primaryCtaText}>Tạo môn học đầu tiên</Text>
            </HoverPillButton>
          </SpotlightCard>
        ) : (
          <View
            style={[
              styles.subjectGrid,
              isTablet && { flexDirection: 'row', flexWrap: 'wrap' },
            ]}
          >
            {subjects.map((sub, idx) => {
              const subQuizzes = quizzes.filter(q => q.subjectId === sub.id);
              const qCount = subQuizzes.reduce((s, q) => s + q.questions.length, 0);
              const masteredCount = subQuizzes.reduce(
                (s, q) => s + q.questions.filter(item => (item.correctStreak || 0) >= 1).length,
                0
              );
              const masteryPct = qCount > 0 ? Math.round((masteredCount / qCount) * 100) : 0;
              const daysLeft = sub.examDate ? getDaysUntilExam(sub.examDate) : null;

              return (
                <FadeInSlide
                  key={sub.id}
                  delay={Math.min(180, idx * 35)}
                  style={{ width: cardWidth }}
                >
                  <SpotlightCard
                    colors={colors}
                    accentColor={sub.color || colors.primary}
                    ambientCorner
                    onPress={() => onSelectSubject(sub.id)}
                    contentStyle={styles.subjectCard}
                  >
                    <View style={styles.spaceBetween}>
                      <View
                        style={[
                          styles.subjectIconBox,
                          {
                            backgroundColor: `${sub.color}1C`,
                          },
                        ]}
                      >
                        <Ionicons
                          name={resolveSubjectIonicon(sub.icon) as keyof typeof Ionicons.glyphMap}
                          size={21}
                          color={sub.color}
                        />
                      </View>

                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                        {daysLeft !== null && daysLeft >= 0 && (
                          <View
                            style={[
                              styles.miniPill,
                              {
                                backgroundColor:
                                  daysLeft <= 3 ? colors.dangerSoft : colors.primarySoft,
                              },
                            ]}
                          >
                            <Text
                              style={{
                                fontWeight: '600',
                                fontSize: 11,
                                color: daysLeft <= 3 ? colors.danger : colors.primary,
                              }}
                            >
                              {daysLeft === 0 ? 'Hôm nay' : `Còn ${daysLeft}d`}
                            </Text>
                          </View>
                        )}
                        <Pressable
                          hitSlop={8}
                          onPress={e => {
                            e?.stopPropagation?.();
                            openSubjectActions(sub);
                          }}
                          style={state => {
                            const hovered = Boolean((state as { hovered?: boolean }).hovered);
                            return [
                              styles.ellipsisBtn,
                              {
                                backgroundColor: hovered ? colors.primarySoft : subtlePillBg,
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

                    <View style={{ marginTop: 16 }}>
                      <Text
                        style={[styles.subjectTitle, { color: colors.text }]}
                        numberOfLines={1}
                      >
                        {sub.name}
                      </Text>
                    </View>

                    <View style={{ marginTop: 18, gap: 7 }}>
                      <View style={styles.spaceBetween}>
                        <Text style={[styles.subjectMeta, { color: colors.textMuted }]}>
                          {subQuizzes.length} bộ đề · {qCount} câu
                        </Text>
                        <Text
                          style={[
                            styles.progressLabel,
                            { fontWeight: '600', color: sub.color || colors.primary },
                          ]}
                        >
                          {masteryPct}%
                        </Text>
                      </View>
                      <AnimatedProgressBar
                        percent={masteryPct}
                        fillColor={sub.color || colors.primary}
                        trackColor={ringTrack}
                        height={5}
                      />
                    </View>
                  </SpotlightCard>
                </FadeInSlide>
              );
            })}

            {/* Sleek Hover-Luminous Add Subject Card */}
            {isTablet && (
              <FadeInSlide
                delay={Math.min(220, subjects.length * 35)}
                style={{ width: cardWidth }}
              >
                <SpotlightCard
                  colors={colors}
                  accentColor={colors.primary}
                  onPress={openCreateModal}
                  contentStyle={styles.addGhostCard}
                >
                  <View style={[styles.addGhostIcon, { backgroundColor: colors.primarySoft }]}>
                    <Ionicons name="add" size={22} color={colors.primary} />
                  </View>
                  <Text style={[TYPO.headline, { color: colors.text, fontSize: 15 }]}>
                    Thêm môn học
                  </Text>
                </SpotlightCard>
              </FadeInSlide>
            )}
          </View>
        )}
      </View>

      {/* Exam Countdown & KPI Section */}
      <FadeInSlide delay={140}>
        <ExamCountdownPacer
          subjects={subjects}
          quizzes={quizzes}
          attempts={attempts}
          colors={colors}
          onUpdateSubjectExamDate={onUpdateSubjectExamDate}
          onStartKpiSession={onStartKpiSession}
          showToast={showToast}
        />
      </FadeInSlide>

      {/* Create / Edit Subject Modal */}
      <SubjectEditorModal
        visible={modalOpen}
        isEditing={Boolean(editingSubject)}
        name={nameInput}
        icon={iconInput}
        color={colorInput}
        colors={colors}
        onChangeName={setNameInput}
        onChangeIcon={setIconInput}
        onChangeColor={setColorInput}
        onClose={() => setModalOpen(false)}
        onSave={handleSave}
      />

      {/* Cross-platform Subject Actions Sheet */}
      <ActionSheetModal
        visible={Boolean(actionSubject)}
        title={actionSubject?.name || ''}
        subtitle="Tùy chọn môn học"
        colors={colors}
        onClose={() => setActionSubject(null)}
        items={
          actionSubject
            ? [
                {
                  id: 'edit-subject',
                  label: 'Chỉnh sửa môn học',
                  icon: 'create-outline',
                  onPress: () => openEditModal(actionSubject),
                },
                {
                  id: 'delete-subject',
                  label: 'Xóa môn học',
                  icon: 'trash-outline',
                  destructive: true,
                  onPress: () => setConfirmDeleteSubject(actionSubject),
                },
              ]
            : []
        }
      />

      {/* Cross-platform Delete Subject Confirm */}
      <ActionSheetModal
        visible={Boolean(confirmDeleteSubject)}
        title={`Xóa "${confirmDeleteSubject?.name || ''}"?`}
        subtitle="Toàn bộ bộ đề bên trong môn học này sẽ bị xóa vĩnh viễn."
        colors={colors}
        onClose={() => setConfirmDeleteSubject(null)}
        items={
          confirmDeleteSubject
            ? [
                {
                  id: 'confirm-delete-subject',
                  label: 'Xác nhận xóa môn học',
                  icon: 'trash-outline',
                  destructive: true,
                  onPress: () => {
                    onDeleteSubject(confirmDeleteSubject);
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  brandZone: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 110,
  },
  brandWordmark: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.4,
  },
  centerZone: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  centerSpotlightBar: {
    width: '100%',
    maxWidth: 360,
    height: 38,
    paddingHorizontal: 14,
    justifyContent: 'space-between',
    borderRadius: 999,
  },
  searchPlaceholder: { fontSize: 13, fontWeight: '400' },
  keycap: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 999,
  },
  keycapText: { fontSize: 10.5, fontWeight: '600' },
  rightZone: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  utilityCapsule: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingHorizontal: 4,
    height: 38,
  },
  capsuleIconBtn: {
    width: 32,
    height: 30,
    borderRadius: 999,
  },
  capsuleDivider: {
    width: 1,
    height: 15,
    marginHorizontal: 2,
  },
  primaryCta: {
    gap: 5,
    paddingHorizontal: 16,
    height: 38,
    borderRadius: 999,
  },
  primaryCtaText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  greetingRow: {
    gap: 4,
    paddingTop: 2,
  },
  greetingTitle: {
    fontSize: 26,
    fontWeight: '600',
    letterSpacing: -0.6,
  },
  greetingMeta: {
    fontSize: 13,
    fontWeight: '400',
  },

  // Bento Hero
  bentoRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 14,
  },
  heroCard: {
    padding: 24,
    gap: 18,
    justifyContent: 'space-between',
    minHeight: 214,
  },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  liveDot: { width: 7, height: 7, borderRadius: 3.5 },
  cardEyebrow: { fontSize: 11, fontWeight: '600', letterSpacing: 0.7 },
  statusChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  heroMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
  },
  heroNumber: {
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  heroUnit: { fontSize: 15, fontWeight: '500' },
  heroSubline: { fontSize: 13, lineHeight: 19 },
  heroFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },
  heroActionPill: {
    gap: 6,
    paddingHorizontal: 14,
    height: 34,
  },
  heroActionText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '600' },
  heroFootHint: { fontSize: 12 },

  // Right Bento Cluster
  bentoRightCol: { gap: 14, justifyContent: 'space-between' },
  miniStatRow: { flexDirection: 'row', gap: 14, flex: 1 },
  miniStatCard: {
    padding: 16,
    justifyContent: 'space-between',
    gap: 12,
    minHeight: 112,
  },
  statMedallion: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniStatValue: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  miniStatSuffix: { fontSize: 12.5, fontWeight: '400' },
  miniStatLabel: { fontSize: 12, fontWeight: '500' },
  bankCard: {
    padding: 16,
    gap: 12,
  },
  bankValue: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
    marginTop: 1,
  },

  // Subjects
  spaceBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  countBadge: {
    paddingHorizontal: 9,
    paddingVertical: 2,
    borderRadius: 999,
  },
  countBadgeText: { fontSize: 12, fontWeight: '600' },
  sectionAddBtn: {
    gap: 4,
    paddingHorizontal: 12,
    height: 32,
  },
  emptyCard: { padding: 38, alignItems: 'center', gap: 10 },
  emptyIconBox: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subjectGrid: { gap: 14 },
  subjectCard: {
    padding: 20,
    minHeight: 174,
    justifyContent: 'space-between',
  },
  subjectIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subjectTitle: {
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  subjectMeta: { fontSize: 12.5, fontWeight: '400' },
  progressLabel: { fontSize: 11.5, fontVariant: ['tabular-nums'] },
  ellipsisBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniPill: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999 },
  addGhostCard: {
    padding: 20,
    minHeight: 174,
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

  // Modal
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalCard: { width: '100%', maxWidth: 440, borderRadius: 26, padding: 24, gap: 18 },
  modalInput: { borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12 },
  iconGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  iconChoice: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  colorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  colorSwatch: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  modalFooter: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 4 },
  secondaryBtn: { paddingHorizontal: 18, height: 38 },
});
