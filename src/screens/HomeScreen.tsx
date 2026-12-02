import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Animated,
  Easing,
  Platform,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';
import Ionicons from '../components/AppIcon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Subject, Quiz, Question, QuizAttempt, AppSettings, ExamDraft } from '../types';
import {
  AppColors,
  SUBJECT_COLORS,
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
import { AppTopBar } from '../components/AppTopBar';
import { SpotlightCard, HoverPillButton } from '../components/LuxuryPrimitives';
import { SubjectBookCard, AddSubjectBookGhost } from '../components/SubjectBookCard';
import { BookOpenLaunchPayload } from '../components/BookOpenTransitionOverlay';
import { ActionSheetModal } from '../components/ActionSheetModal';
import { SubjectEditorModal } from '../components/SubjectEditorModal';
import {
  generateId,
  getTodayDateKey,
  dateKeyFromTimestamp,
  getDaysUntilExam,
  formatDateVi,
} from '../utils/parser';
import { haptics } from '../utils/haptics';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface HomeScreenProps {
  subjects: Subject[];
  quizzes: Quiz[];
  attempts: QuizAttempt[];
  settings: AppSettings;
  examDraft?: ExamDraft | null;
  colors: AppColors;
  revealTrigger?: number;
  onSelectSubject: (subjectId: string, bookLaunch?: BookOpenLaunchPayload) => void;
  onResumeDraft?: () => void;
  onDiscardDraft?: () => void;
  onSaveSubject: (subject: Subject) => Promise<void>;
  onDeleteSubject: (subject: Subject) => Promise<void>;
  onUpdateSubjectExamDate: (subject: Subject, examDate: string | undefined) => Promise<void>;
  onStartKpiSession: (
    virtualQuiz: Quiz,
    mode: 'practice' | 'exam',
    customQuestions: Question[],
    isCustomMix: boolean
  ) => void;
  onOpenRevision?: () => void;
  onOpenScanQR: () => void;
  onOpenSpotlight: () => void;
  onToggleThemeRipple: (origin?: { x?: number; y?: number }) => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

const WEEKDAY_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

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

function formatRelativeDayLabel(ts: number): string {
  const diffDays = Math.floor((Date.now() - ts) / 86400000);
  if (diffDays <= 0) return 'Hôm nay';
  if (diffDays === 1) return 'Hôm qua';
  if (diffDays < 7) return `${diffDays} ngày trước`;
  const dt = new Date(ts);
  return `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

function GradientActivityRing({
  percent,
  size = 82,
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
  const progressAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: clamped,
      duration: 680,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [clamped]);

  const animatedOffset = progressAnim.interpolate({
    inputRange: [0, 100],
    outputRange: [circumference, 0],
  });

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          width: size * 0.78,
          height: size * 0.78,
          borderRadius: size * 0.39,
          backgroundColor: hexToRgba(primaryColor, 0.14),
        }}
      />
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
        {Platform.OS === 'web' ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="url(#ringGrad)"
            strokeWidth={strokeWidth}
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={circumference * (1 - clamped / 100)}
            strokeLinecap="round"
            fill="none"
          />
        ) : (
          <AnimatedCircle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="url(#ringGrad)"
            strokeWidth={strokeWidth}
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={animatedOffset}
            strokeLinecap="round"
            fill="none"
          />
        )}
      </Svg>
      <Text
        style={{
          position: 'absolute',
          fontSize: 16.5,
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

/**
 * GPU-native staggered spring pop-up wrapper for HomeScreen cards after Welcome Splash.
 * Uses a fixed transform array `[{ translateY }, { scale }]` for 100% iOS Fabric safety.
 */
function PopUpCardReveal({
  children,
  delay = 0,
  offsetY = 26,
  revealTrigger = 1,
  style,
}: {
  children: React.ReactNode;
  delay?: number;
  offsetY?: number;
  revealTrigger?: number;
  style?: ViewStyle;
}) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(offsetY)).current;
  const scale = useRef(new Animated.Value(0.93)).current;

  useEffect(() => {
    if (revealTrigger <= 0) {
      opacity.setValue(0);
      translateY.setValue(offsetY);
      scale.setValue(0.93);
      return;
    }

    opacity.setValue(0);
    translateY.setValue(offsetY);
    scale.setValue(0.93);

    const anim = Animated.sequence([
      Animated.delay(delay),
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(translateY, {
          toValue: 0,
          speed: 16,
          bounciness: 8,
          useNativeDriver: true,
        }),
        Animated.spring(scale, {
          toValue: 1,
          speed: 16,
          bounciness: 8,
          useNativeDriver: true,
        }),
      ]),
    ]);

    anim.start();
    return () => anim.stop();
  }, [revealTrigger, delay, offsetY]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity,
          transform: [{ translateY }, { scale }],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

export function HomeScreen({
  subjects,
  quizzes,
  attempts,
  settings,
  examDraft,
  colors,
  revealTrigger = 1,
  onSelectSubject,
  onResumeDraft,
  onDiscardDraft,
  onSaveSubject,
  onDeleteSubject,
  onUpdateSubjectExamDate,
  onStartKpiSession,
  onOpenRevision,
  onOpenScanQR,
  onOpenSpotlight,
  onToggleThemeRipple,
  showToast,
}: HomeScreenProps) {
  const { isTablet, isLargeTablet } = useResponsive();
  const insets = useSafeAreaInsets();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [iconInput, setIconInput] = useState('BookOpen');
  const [colorInput, setColorInput] = useState(SUBJECT_COLORS[0]);
  const [actionSubject, setActionSubject] = useState<Subject | null>(null);
  const [confirmDeleteSubject, setConfirmDeleteSubject] = useState<Subject | null>(null);

  const [scheduleModal, setScheduleModal] = useState<{
    open: boolean;
    subjectId: string;
    dateValue: string;
  }>({
    open: false,
    subjectId: subjects[0]?.id || '',
    dateValue: addDaysToToday(7),
  });

  const todayKey = useMemo(() => getTodayDateKey(), []);
  const todayLabel = useMemo(() => getVietnameseTodayLabel(), []);
  const timeGreeting = useMemo(() => getTimeGreeting(), []);

  // Unified Subject KPI stats (no duplicate Lịch thi & KPI section!)
  const subjectKpiMap = useMemo(
    () => computeSubjectKpiStats(subjects, quizzes, attempts, todayKey),
    [subjects, quizzes, attempts, todayKey]
  );

  const remainingQuestionsMap = useMemo(() => {
    const out: Record<string, { remaining: number; total: number }> = {};
    Object.entries(subjectKpiMap).forEach(([id, st]) => {
      out[id] = { remaining: st.remainingCount, total: st.totalQuestions };
    });
    return out;
  }, [subjectKpiMap]);

  const stats = useMemo(() => {
    const dayCounts: Record<string, number> = {};
    attempts.forEach(a => {
      const k = dateKeyFromTimestamp(a.createdAt);
      dayCounts[k] = (dayCounts[k] || 0) + a.totalQuestions;
    });

    const todayQuestions = dayCounts[todayKey] || 0;

    const weeklyBars: { key: string; label: string; count: number; isToday: boolean }[] = [];
    for (let offset = 6; offset >= 0; offset--) {
      const dt = new Date();
      dt.setDate(dt.getDate() - offset);
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, '0');
      const d = String(dt.getDate()).padStart(2, '0');
      const key = `${y}-${m}-${d}`;
      weeklyBars.push({
        key,
        label: WEEKDAY_SHORT[dt.getDay()],
        count: dayCounts[key] || 0,
        isToday: offset === 0,
      });
    }
    const weeklyTotal = weeklyBars.reduce((s, b) => s + b.count, 0);
    const weeklyMax = Math.max(
      1,
      Math.round(settings.dailyGoal * 0.6),
      ...weeklyBars.map(b => b.count)
    );

    const activeDates = new Set(Object.keys(dayCounts));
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
    const wrongRevisionCount = quizzes.reduce(
      (sum, q) =>
        sum +
        q.questions.filter(item => (item.wrongStreak || 0) > 0 || item.savedForRevision).length,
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
    const remainingToday = Math.max(0, settings.dailyGoal - todayQuestions);

    const upcomingExam = subjects
      .filter(s => Boolean(s.examDate))
      .map(s => ({ subject: s, daysLeft: getDaysUntilExam(s.examDate!) }))
      .filter(item => item.daysLeft >= 0)
      .sort((a, b) => a.daysLeft - b.daysLeft)[0];

    const latestReadyQuiz = [...quizzes]
      .filter(q => q.questions.length > 0)
      .sort((a, b) => b.updatedAt - a.updatedAt)[0];

    return {
      todayQuestions,
      remainingToday,
      weeklyBars,
      weeklyTotal,
      weeklyMax,
      streak,
      totalQuestions,
      totalMastered,
      wrongRevisionCount,
      overallMasteryPct,
      avgAccuracy,
      goalPercent,
      upcomingExam,
      latestReadyQuiz,
    };
  }, [attempts, quizzes, subjects, todayKey, settings.dailyGoal]);

  const subjectAvgScoreMap = useMemo(() => {
    const acc: Record<string, { sum: number; count: number }> = {};
    attempts.forEach(a => {
      if (!acc[a.subjectId]) acc[a.subjectId] = { sum: 0, count: 0 };
      acc[a.subjectId].sum += a.scoreTenScale;
      acc[a.subjectId].count += 1;
    });
    const out: Record<string, number> = {};
    Object.entries(acc).forEach(([subId, v]) => {
      out[subId] = Number((v.sum / v.count).toFixed(1));
    });
    return out;
  }, [attempts]);

  // Up to 4 recent quizzes displayed in ONE clean iOS grouped list (zero extra boxes!)
  const recentQuizzes = useMemo(() => {
    const items: {
      quiz: Quiz;
      subject?: Subject;
      lastAttempt?: QuizAttempt;
      timestamp: number;
    }[] = [];
    const seen = new Set<string>();

    const sortedAttempts = [...attempts].sort((a, b) => b.createdAt - a.createdAt);
    for (const att of sortedAttempts) {
      if (seen.has(att.quizId)) continue;
      const foundQuiz = quizzes.find(q => q.id === att.quizId && q.questions.length > 0);
      if (!foundQuiz) continue;
      seen.add(foundQuiz.id);
      items.push({
        quiz: foundQuiz,
        subject: subjects.find(s => s.id === foundQuiz.subjectId),
        lastAttempt: att,
        timestamp: att.createdAt,
      });
      if (items.length >= 4) break;
    }

    if (items.length < 3) {
      const fallbackQuizzes = [...quizzes]
        .filter(q => q.questions.length > 0 && !seen.has(q.id))
        .sort((a, b) => b.updatedAt - a.updatedAt);
      for (const qz of fallbackQuizzes) {
        seen.add(qz.id);
        items.push({
          quiz: qz,
          subject: subjects.find(s => s.id === qz.subjectId),
          timestamp: qz.updatedAt,
        });
        if (items.length >= 3) break;
      }
    }

    return items;
  }, [attempts, quizzes, subjects]);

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

  const openScheduleForSubject = (sub: Subject) => {
    haptics.playSelect();
    setScheduleModal({
      open: true,
      subjectId: sub.id,
      dateValue: sub.examDate || addDaysToToday(7),
    });
  };

  const handleSaveScheduleDate = async () => {
    const targetSub = subjects.find(s => s.id === scheduleModal.subjectId);
    if (!targetSub) return;
    const val = scheduleModal.dateValue.trim();
    if (val && !parseIsoParts(val)) {
      showToast('Ngày không hợp lệ!', 'error');
      return;
    }
    await onUpdateSubjectExamDate(targetSub, val || undefined);
    setScheduleModal(prev => ({ ...prev, open: false }));
    haptics.playCorrect();
    showToast(
      val
        ? `Đã đặt lịch thi môn ${targetSub.name} ngày ${formatDateVi(val)}`
        : `Đã gỡ lịch thi môn ${targetSub.name}`
    );
  };

  const handleLaunchSubjectKpi = (sub: Subject) => {
    const stat = subjectKpiMap[sub.id];
    if (!stat || stat.totalQuestions === 0) {
      showToast('Môn học này chưa có câu hỏi nào để luyện!', 'error');
      return;
    }
    const { virtualQuiz, selectedQuestions } = buildKpiVirtualQuiz(sub, stat, quizzes);
    onStartKpiSession(virtualQuiz, 'practice', selectedQuestions, true);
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

  const bookWidth = isLargeTablet ? '23.4%' : isTablet ? '31.5%' : '47.2%';
  const subtlePillBg = colors.isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.05)';
  const ringTrack = colors.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)';
  const topRimHighlight = colors.isDark
    ? 'rgba(255, 255, 255, 0.11)'
    : 'rgba(255, 255, 255, 0.85)';

  const heroSubtitle =
    stats.goalPercent >= 100
      ? 'Xuất sắc! Bạn đã hoàn thành mục tiêu hôm nay'
      : stats.upcomingExam
      ? `Ưu tiên ${stats.upcomingExam.subject.name} (còn ${
          stats.upcomingExam.daysLeft === 0 ? 'hôm nay' : `${stats.upcomingExam.daysLeft} ngày`
        })`
      : `Còn ${stats.remainingToday} câu nữa để đạt mục tiêu ngày`;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: 'transparent' }}
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={[
        styles.container,
        {
          paddingTop: insets.top + 14,
          paddingBottom: Math.max(insets.bottom + 124, 142),
          paddingHorizontal: isTablet ? 36 : 18,
          maxWidth: 1180,
          alignSelf: 'center',
          width: '100%',
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Bar + Greeting Row */}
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

        <View style={styles.greetingWrap}>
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

          {isTablet && stats.upcomingExam && (
            <Pressable
              onPress={() => {
                haptics.playSelect();
                onSelectSubject(stats.upcomingExam!.subject.id);
              }}
              style={({ pressed }) => [
                styles.urgentExamPill,
                {
                  backgroundColor:
                    stats.upcomingExam!.daysLeft <= 3 ? colors.dangerSoft : colors.primarySoft,
                  borderColor: hexToRgba(
                    stats.upcomingExam!.daysLeft <= 3 ? colors.danger : colors.primary,
                    0.22
                  ),
                  opacity: pressed ? 0.78 : 1,
                },
                Platform.OS === 'web'
                  ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                  : undefined,
              ]}
            >
              <View
                style={[
                  styles.urgentDot,
                  {
                    backgroundColor:
                      stats.upcomingExam.daysLeft <= 3 ? colors.danger : colors.primary,
                  },
                ]}
              />
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: '600',
                  color: stats.upcomingExam.daysLeft <= 3 ? colors.danger : colors.primary,
                }}
                numberOfLines={1}
              >
                Sắp thi: {stats.upcomingExam.subject.name} ·{' '}
                {stats.upcomingExam.daysLeft === 0
                  ? 'Hôm nay'
                  : `còn ${stats.upcomingExam.daysLeft} ngày`}
              </Text>
              <Ionicons
                name="chevron-forward"
                size={14}
                color={stats.upcomingExam.daysLeft <= 3 ? colors.danger : colors.primary}
              />
            </Pressable>
          )}
        </View>
      </View>

      {/* Auto-Saved Resume Exam Draft Banner */}
      {examDraft && onResumeDraft && (
        <PopUpCardReveal delay={40} offsetY={20} revealTrigger={revealTrigger}>
          <SpotlightCard
            colors={colors}
            accentColor={colors.primary}
            ambientCorner
            onPress={onResumeDraft}
            contentStyle={styles.resumeDraftCard}
          >
            <View style={[styles.resumeIconBox, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="play-circle" size={22} color={colors.primary} />
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: colors.primary, letterSpacing: 0.4 }}>
                TIẾP TỤC BÀI LÀM DỞ
              </Text>
              <Text style={{ fontSize: 14.5, fontWeight: '600', color: colors.text }} numberOfLines={1}>
                {examDraft.session.quiz.title}
              </Text>
              <Text style={{ fontSize: 12, color: colors.textMuted }} numberOfLines={1}>
                Câu {examDraft.currentIndex + 1}/{examDraft.session.questions.length} · Đã trả lời{' '}
                {Object.values(examDraft.answers).filter(v => v !== null && v !== '').length} câu
              </Text>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <HoverPillButton
                colors={colors}
                variant="primary"
                onPress={onResumeDraft}
                contentStyle={{ paddingHorizontal: 14, height: 34, gap: 5 }}
              >
                <Ionicons name="play" size={12} color="#FFFFFF" />
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: '#FFFFFF' }}>Tiếp tục</Text>
              </HoverPillButton>
              {onDiscardDraft && (
                <Pressable
                  hitSlop={8}
                  onPress={e => {
                    e?.stopPropagation?.();
                    haptics.playSelect();
                    onDiscardDraft();
                  }}
                  style={[styles.ellipsisBtn, { backgroundColor: colors.cardAlt }]}
                >
                  <Ionicons name="close" size={14} color={colors.textMuted} />
                </Pressable>
              )}
            </View>
          </SpotlightCard>
        </PopUpCardReveal>
      )}

      {/* ZONE 1: Balanced 2-Column Bento Hero */}
      <View style={[styles.bentoRow, !isTablet && { flexDirection: 'column' }]}>
        <PopUpCardReveal
          delay={65}
          offsetY={26}
          revealTrigger={revealTrigger}
          style={isTablet ? { flex: 1.25 } : undefined}
        >
          <SpotlightCard
            colors={colors}
            accentColor={stats.goalPercent >= 100 ? colors.success : colors.primary}
            ambientCorner
            hoverLift={false}
            style={{ flex: 1 }}
            contentStyle={[
              styles.bentoHeroLeft,
              { borderTopWidth: 1, borderTopColor: topRimHighlight },
            ]}
          >
          <View style={styles.heroMainRow}>
            <GradientActivityRing
              percent={stats.goalPercent}
              size={isTablet ? 80 : 68}
              strokeWidth={7}
              primaryColor={stats.goalPercent >= 100 ? colors.success : colors.primary}
              secondaryColor={stats.goalPercent >= 100 ? '#34D399' : colors.info}
              trackColor={ringTrack}
              textColor={colors.text}
            />

            <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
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

              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 5 }}>
                <Text style={[styles.heroNumber, { color: colors.text }]}>
                  {stats.todayQuestions}
                </Text>
                <Text style={[styles.heroUnit, { color: colors.textMuted }]}>
                  / {settings.dailyGoal} câu
                </Text>
              </View>

              <Text style={[styles.heroSubline, { color: colors.textSecondary }]} numberOfLines={1}>
                {heroSubtitle}
              </Text>
            </View>
          </View>

          <View style={styles.heroActionsRow}>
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
                contentStyle={styles.heroActionPill}
              >
                <Ionicons name="play" size={12} color="#FFFFFF" />
                <Text style={styles.heroActionText}>Luyện tập nhanh</Text>
              </HoverPillButton>
            ) : (
              <HoverPillButton
                colors={colors}
                variant="subtle"
                onPress={() => openCreateModal()}
                contentStyle={styles.heroActionPill}
              >
                <Ionicons name="add" size={14} color={colors.primary} />
                <Text style={[styles.heroActionText, { color: colors.primary }]}>
                  Tạo môn học
                </Text>
              </HoverPillButton>
            )}

            {onOpenRevision && stats.wrongRevisionCount > 0 && (
              <HoverPillButton
                colors={colors}
                variant="subtle"
                onPress={onOpenRevision}
                contentStyle={[
                  styles.heroActionPill,
                  { backgroundColor: colors.warningSoft },
                ]}
              >
                <Ionicons name="flash-outline" size={13} color={colors.warning} />
                <Text style={[styles.heroActionText, { color: colors.warning }]}>
                  Ôn câu sai ({stats.wrongRevisionCount})
                </Text>
              </HoverPillButton>
            )}
          </View>
          </SpotlightCard>
        </PopUpCardReveal>

        <PopUpCardReveal
          delay={135}
          offsetY={26}
          revealTrigger={revealTrigger}
          style={isTablet ? { flex: 1 } : undefined}
        >
          <SpotlightCard
            colors={colors}
            accentColor={colors.info}
            ambientCorner
            hoverLift={false}
            style={{ flex: 1 }}
            contentStyle={[
              styles.bentoHeroRight,
              { borderTopWidth: 1, borderTopColor: topRimHighlight },
            ]}
          >
          <View style={styles.spaceBetween}>
            <Text style={[styles.cardEyebrow, { color: colors.textMuted }]}>
              NHỊP HỌC 7 NGÀY
            </Text>
            <View style={[styles.weekTotalPill, { backgroundColor: subtlePillBg }]}>
              <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textSecondary }}>
                {stats.weeklyTotal} câu tuần này
              </Text>
            </View>
          </View>

          <View style={styles.weekChartRow}>
            {stats.weeklyBars.map(bar => {
              const fillPct =
                bar.count > 0
                  ? Math.max(18, Math.min(100, Math.round((bar.count / stats.weeklyMax) * 100)))
                  : 0;
              return (
                <View key={bar.key} style={styles.weekBarCol}>
                  <Text
                    style={[
                      styles.weekBarCount,
                      { color: bar.count > 0 ? colors.textSecondary : 'transparent' },
                    ]}
                  >
                    {bar.count > 0 ? bar.count : '0'}
                  </Text>
                  <View style={[styles.weekBarTrack, { backgroundColor: ringTrack }]}>
                    {fillPct > 0 && (
                      <View
                        style={[
                          styles.weekBarFill,
                          {
                            height: `${fillPct}%`,
                            backgroundColor: bar.isToday
                              ? colors.primary
                              : hexToRgba(colors.primary, 0.58),
                          },
                        ]}
                      />
                    )}
                  </View>
                  <Text
                    style={[
                      styles.weekBarLabel,
                      {
                        color: bar.isToday ? colors.primary : colors.textMuted,
                        fontWeight: bar.isToday ? '700' : '500',
                      },
                    ]}
                  >
                    {bar.label}
                  </Text>
                </View>
              );
            })}
          </View>

          <View
            style={[
              styles.compactStatsStrip,
              {
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: colors.separator,
                paddingTop: 10,
              },
            ]}
          >
            <View style={styles.stripMetric}>
              <Text style={[styles.stripMetricVal, { color: colors.text }]}>
                {stats.streak}
                <Text style={[styles.stripMetricUnit, { color: colors.textMuted }]}> ngày</Text>
              </Text>
              <Text style={[styles.stripMetricLabel, { color: colors.textMuted }]}>Chuỗi học</Text>
            </View>

            <View style={[styles.stripDivider, { backgroundColor: colors.separator }]} />

            <View style={styles.stripMetric}>
              <Text style={[styles.stripMetricVal, { color: colors.text }]}>
                {stats.avgAccuracy > 0 ? `${stats.avgAccuracy}%` : '—'}
              </Text>
              <Text style={[styles.stripMetricLabel, { color: colors.textMuted }]}>Chính xác</Text>
            </View>

            <View style={[styles.stripDivider, { backgroundColor: colors.separator }]} />

            <View style={styles.stripMetric}>
              <Text style={[styles.stripMetricVal, { color: colors.text }]}>
                {stats.overallMasteryPct}%
              </Text>
              <Text style={[styles.stripMetricLabel, { color: colors.textMuted }]}>
                {stats.totalMastered}/{stats.totalQuestions} câu
              </Text>
            </View>
          </View>
          </SpotlightCard>
        </PopUpCardReveal>
      </View>

      {/* ZONE 2: Unified Môn học + Lịch thi & KPI (Single Primary Card Row — Zero Redundancy!) */}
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
              onPress={() => openScheduleForSubject(subjects[0])}
              contentStyle={{ gap: 5, paddingHorizontal: 12, height: 32 }}
            >
              <Ionicons name="calendar-outline" size={14} color={colors.primary} />
              <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.primary }}>
                Lịch thi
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
              Tạo môn học đầu tiên để nhập đề từ Word/PDF, quét ảnh OCR và luyện tập mỗi ngày.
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
          <View style={[styles.bookshelfGrid, { gap: isTablet ? 16 : 12, rowGap: isTablet ? 18 : 14 }]}>
            {subjects.map((sub, idx) => {
              const subQuizzes = quizzes.filter(q => q.subjectId === sub.id);
              const kpi = subjectKpiMap[sub.id];
              const avgScore = subjectAvgScoreMap[sub.id];

              return (
                <PopUpCardReveal
                  key={sub.id}
                  delay={210 + Math.min(idx, 6) * 65}
                  offsetY={30}
                  revealTrigger={revealTrigger}
                  style={{ width: bookWidth }}
                >
                  <SubjectBookCard
                    subject={sub}
                    quizCount={subQuizzes.length}
                    kpi={kpi}
                    avgScore={avgScore}
                    colors={colors}
                    compact={!isTablet}
                    onPress={rect =>
                      onSelectSubject(
                        sub.id,
                        rect ? { rect, subject: sub, colors } : undefined
                      )
                    }
                    onPressMenu={() => openSubjectActions(sub)}
                    onPressSchedule={() => openScheduleForSubject(sub)}
                    onPressLaunchKpi={() => handleLaunchSubjectKpi(sub)}
                  />
                </PopUpCardReveal>
              );
            })}

            <PopUpCardReveal
              delay={210 + Math.min(subjects.length, 6) * 65}
              offsetY={30}
              revealTrigger={revealTrigger}
              style={{ width: bookWidth }}
            >
              <AddSubjectBookGhost
                colors={colors}
                compact={!isTablet}
                onPress={openCreateModal}
              />
            </PopUpCardReveal>
          </View>
        )}
      </View>

      {/* ZONE 3: Single Sleek iOS Grouped List — Làm gần đây (Contrasts cleanly with cards above!) */}
      {recentQuizzes.length > 0 && (
        <PopUpCardReveal delay={330} offsetY={26} revealTrigger={revealTrigger}>
          <View style={{ gap: 10 }}>
            <View style={styles.spaceBetween}>
              <Text style={[TYPO.title2, { color: colors.text }]}>Làm gần đây</Text>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>
                Chạm để ôn ngay
              </Text>
            </View>

            <View
              style={[
                styles.groupedListCard,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  borderTopColor: topRimHighlight,
                },
                softShadow(colors.isDark, 'sm'),
              ]}
            >
            {recentQuizzes.map(({ quiz, subject, lastAttempt, timestamp }, idx) => {
              const accent = subject?.color || colors.primary;
              const scoreColor =
                lastAttempt && lastAttempt.accuracyPercent >= 80
                  ? colors.success
                  : lastAttempt && lastAttempt.accuracyPercent >= 50
                  ? colors.warning
                  : colors.danger;
              const scoreSoft =
                lastAttempt && lastAttempt.accuracyPercent >= 80
                  ? colors.successSoft
                  : lastAttempt && lastAttempt.accuracyPercent >= 50
                  ? colors.warningSoft
                  : colors.dangerSoft;

              return (
                <React.Fragment key={quiz.id}>
                  {idx > 0 && (
                    <View
                      style={[
                        styles.groupedDivider,
                        { backgroundColor: colors.separator },
                      ]}
                    />
                  )}
                  <Pressable
                    onPress={() => {
                      haptics.playSelect();
                      onStartKpiSession(quiz, 'practice', quiz.questions, false);
                    }}
                    style={state => {
                      const hovered = Boolean((state as { hovered?: boolean }).hovered);
                      return [
                        styles.groupedRow,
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
                        styles.groupedDotBadge,
                        { backgroundColor: hexToRgba(accent, 0.16) },
                      ]}
                    >
                      <View style={[styles.groupedDot, { backgroundColor: accent }]} />
                    </View>

                    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                      <Text
                        style={{ fontSize: 14.5, fontWeight: '600', color: colors.text }}
                        numberOfLines={1}
                      >
                        {quiz.title}
                      </Text>
                      <Text
                        style={{ fontSize: 12, color: colors.textMuted }}
                        numberOfLines={1}
                      >
                        {subject?.name || 'Bộ đề'} · {quiz.questions.length} câu ·{' '}
                        {formatRelativeDayLabel(timestamp)}
                      </Text>
                    </View>

                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      {lastAttempt && (
                        <View style={[styles.scoreMiniPill, { backgroundColor: scoreSoft }]}>
                          <Text
                            style={{
                              fontSize: 11.5,
                              fontWeight: '700',
                              color: scoreColor,
                              fontVariant: ['tabular-nums'],
                            }}
                          >
                            {lastAttempt.scoreTenScale.toFixed(1)}đ · {lastAttempt.accuracyPercent}%
                          </Text>
                        </View>
                      )}
                      <View
                        style={[
                          styles.recentPlayBadge,
                          { backgroundColor: hexToRgba(accent, 0.14) },
                        ]}
                      >
                        <Ionicons name="play" size={11} color={accent} />
                      </View>
                    </View>
                  </Pressable>
                </React.Fragment>
              );
            })}
            </View>
          </View>
        </PopUpCardReveal>
      )}

      {/* Interactive Exam Schedule Calendar Modal */}
      {subjects.length > 0 && (
        <ExamScheduleModal
          visible={scheduleModal.open}
          lockSubject={false}
          subjects={subjects}
          selectedSubjectId={scheduleModal.subjectId || subjects[0].id}
          dateValue={scheduleModal.dateValue}
          remainingQuestionsMap={remainingQuestionsMap}
          colors={colors}
          onChangeSubject={(subjectId, examDate) =>
            setScheduleModal(prev => ({
              ...prev,
              subjectId,
              dateValue: examDate || prev.dateValue,
            }))
          }
          onChangeDate={iso => setScheduleModal(prev => ({ ...prev, dateValue: iso }))}
          onClose={() => setScheduleModal(prev => ({ ...prev, open: false }))}
          onSave={handleSaveScheduleDate}
        />
      )}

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
                  id: 'schedule-subject',
                  label: actionSubject.examDate ? 'Đổi ngày thi & KPI' : 'Gắn ngày thi & KPI',
                  icon: 'calendar-outline',
                  onPress: () => openScheduleForSubject(actionSubject),
                },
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
  container: { paddingVertical: 18, gap: 22, paddingBottom: 142 },
  headerBlock: { gap: 16 },
  greetingWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
    flexWrap: 'wrap',
  },
  greetingRow: {
    gap: 3,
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
  urgentExamPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 13,
    height: 34,
    borderRadius: 999,
    borderWidth: 1,
    maxWidth: 340,
  },
  urgentDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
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

  // Resume Draft Banner
  resumeDraftCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  resumeIconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Zone 1: 2-Column Bento Hero
  bentoRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 14,
  },
  bentoHeroLeft: {
    padding: 20,
    gap: 16,
    flex: 1,
    justifyContent: 'space-between',
  },
  bentoHeroRight: {
    padding: 18,
    gap: 12,
    flex: 1,
    justifyContent: 'space-between',
  },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  liveDot: { width: 6.5, height: 6.5, borderRadius: 3.25 },
  cardEyebrow: { fontSize: 11, fontWeight: '600', letterSpacing: 0.7 },
  heroMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  heroNumber: {
    fontSize: 34,
    fontWeight: '700',
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  heroUnit: { fontSize: 15, fontWeight: '500' },
  heroSubline: { fontSize: 12.5, lineHeight: 17 },
  heroActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  heroActionPill: {
    gap: 6,
    paddingHorizontal: 14,
    height: 35,
  },
  heroActionText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '600' },

  // 7-Day Activity Mini Chart
  weekTotalPill: {
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  weekChartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 6,
    paddingTop: 2,
  },
  weekBarCol: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  weekBarCount: {
    fontSize: 9.5,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  weekBarTrack: {
    width: '100%',
    maxWidth: 26,
    height: 44,
    borderRadius: 8,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  weekBarFill: {
    width: '100%',
    borderRadius: 8,
  },
  weekBarLabel: {
    fontSize: 10.5,
  },
  compactStatsStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  stripMetric: {
    flex: 1,
    alignItems: 'center',
    gap: 1,
  },
  stripMetricVal: {
    fontSize: 16.5,
    fontWeight: '700',
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
  },
  stripMetricUnit: {
    fontSize: 11,
    fontWeight: '400',
  },
  stripMetricLabel: {
    fontSize: 11,
    fontWeight: '500',
  },
  stripDivider: {
    width: StyleSheet.hairlineWidth,
    height: 24,
  },

  // Zone 2: Unified Subject + KPI Cards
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
  emptyCard: { padding: 38, alignItems: 'center', gap: 10 },
  emptyIconBox: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookshelfGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    rowGap: 18,
  },
  ellipsisBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Zone 3: Single Sleek iOS Grouped List (Recent Quizzes)
  groupedListCard: {
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
  },
  groupedDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 52,
  },
  groupedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  groupedDotBadge: {
    width: 26,
    height: 26,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupedDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  scoreMiniPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  recentPlayBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
