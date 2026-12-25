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
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '../components/AppIcon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Subject, Quiz, Question, QuizAttempt, AppSettings, ExamDraft } from '../types';
import {
  AppColors,
  EDITORIAL_SERIF,
  SUBJECT_COLORS,
  TYPO,
  hexToRgba,
  resolveSubjectIonicon,
  softShadow,
  useResponsive,
} from '../theme/theme';
import {
  AnimatedProgressBar,
  LivePulseDot,
  AnimatedGoalHalo,
} from '../components/AnimatedPrimitives';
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
  onOpenQuickImport?: () => void;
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
  showLabel = true,
}: {
  percent: number;
  size?: number;
  strokeWidth?: number;
  primaryColor: string;
  secondaryColor: string;
  trackColor: string;
  textColor: string;
  showLabel?: boolean;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const progressAnim = useRef(new Animated.Value(0)).current;
  const gradId = useMemo(
    () => `ringGrad_${size}_${primaryColor.replace(/[^a-zA-Z0-9]/g, '')}`,
    [size, primaryColor]
  );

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
          <SvgLinearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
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
            stroke={`url(#${gradId})`}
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
            stroke={`url(#${gradId})`}
            strokeWidth={strokeWidth}
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={animatedOffset}
            strokeLinecap="round"
            fill="none"
          />
        )}
      </Svg>
      {showLabel ? (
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
      ) : clamped >= 100 ? (
        <View style={{ position: 'absolute' }}>
          <Ionicons name="checkmark" size={Math.round(size * 0.42)} color={primaryColor} />
        </View>
      ) : (
        <Text
          style={{
            position: 'absolute',
            fontSize: 9.5,
            fontWeight: '700',
            color: textColor,
            fontVariant: ['tabular-nums'],
          }}
        >
          {clamped}%
        </Text>
      )}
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
  onOpenQuickImport,
  onOpenScanQR,
  onOpenSpotlight,
  onToggleThemeRipple,
  showToast,
}: HomeScreenProps) {
  const { isTablet, isLargeTablet, width: viewportWidth } = useResponsive();
  const hasDesktopSidebar = viewportWidth >= 960;
  const insets = useSafeAreaInsets();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [iconInput, setIconInput] = useState('BookOpen');
  const [colorInput, setColorInput] = useState(SUBJECT_COLORS[0]);
  const [actionSubject, setActionSubject] = useState<Subject | null>(null);
  const [confirmDeleteSubject, setConfirmDeleteSubject] = useState<Subject | null>(null);
  const [gridWidth, setGridWidth] = useState(0);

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

  const gridGap = isTablet ? 18 : 14;
  const horizontalPad = isTablet ? 40 : 18;
  const fallbackGridWidth = Math.max(
    300,
    Math.min(viewportWidth - (hasDesktopSidebar ? 286 : 0), 1160) - horizontalPad * 2
  );
  const effectiveGridWidth = gridWidth > 0 ? gridWidth : fallbackGridWidth;
  const gridCols = effectiveGridWidth >= 820 ? 4 : effectiveGridWidth >= 520 ? 3 : 2;
  const bookWidth = Math.max(
    142,
    Math.floor((effectiveGridWidth - 2 - gridGap * (gridCols - 1)) / gridCols)
  );
  const ringTrack = colors.isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.08)';
  const goalReached = stats.goalPercent >= 100;
  const ringPrimary = goalReached ? '#10B981' : colors.primary;
  const ringSecondary = goalReached ? '#34D399' : '#A78BFA';

  const draftSubject = examDraft
    ? subjects.find(s => s.id === examDraft.session.quiz.subjectId)
    : undefined;
  const draftAccent = draftSubject?.color || colors.primary;
  const draftIcon = resolveSubjectIonicon(
    draftSubject?.icon || 'book',
    draftSubject?.name || examDraft?.session.quiz.title || ''
  ) as keyof typeof Ionicons.glyphMap;
  const draftAnsweredCount = examDraft
    ? Object.values(examDraft.answers).filter(v => v !== null && v !== '').length
    : 0;
  const draftTotalCount = examDraft?.session.questions.length || 1;
  const draftProgressPct = Math.round((draftAnsweredCount / Math.max(1, draftTotalCount)) * 100);
  const hasResumeDraft = Boolean(examDraft && onResumeDraft);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: 'transparent' }}
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={[
        styles.container,
        {
          paddingTop: insets.top + (hasDesktopSidebar ? 26 : 14),
          paddingBottom: hasDesktopSidebar ? 52 : Math.max(insets.bottom + 116, 134),
          paddingHorizontal: horizontalPad,
          maxWidth: 1160,
          alignSelf: 'center',
          width: '100%',
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Top Bar (mobile/portrait) + Editorial Greeting Masthead */}
      <View style={styles.headerBlock}>
        {!hasDesktopSidebar && (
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
        )}

        <View style={[styles.greetingWrap, hasDesktopSidebar && { marginTop: 0 }]}>
          <View style={styles.greetingRow}>
            <View style={styles.dateEyebrowRow}>
              <LivePulseDot
                color={goalReached ? '#10B981' : colors.primary}
                size={6.5}
                active={goalReached}
              />
              <Text style={[styles.dateEyebrowText, { color: colors.textMuted }]}>
                {todayLabel.toUpperCase()}
              </Text>
            </View>
            <Text
              style={[
                styles.greetingTitle,
                {
                  color: colors.text,
                  fontSize: isTablet ? 31 : 25,
                },
              ]}
            >
              {timeGreeting}
              {settings.displayName &&
              settings.displayName.trim() !== 'Học viên Quizzz' &&
              settings.displayName.trim() !== 'Học viên QuizNote'
                ? `, ${settings.displayName.trim()}`
                : ''}
            </Text>
          </View>

          <View style={styles.headerRightCluster}>
            {/* Apple Fitness-inspired Luminous Daily Goal + Streak Capsule */}
            <View
              style={[
                styles.dailyMetricPill,
                {
                  backgroundColor: colors.isDark ? '#16161E' : '#FFFFFF',
                  ...softShadow(colors.isDark, 'sm'),
                },
              ]}
            >
              <LinearGradient
                pointerEvents="none"
                colors={[
                  hexToRgba(ringPrimary, colors.isDark ? 0.16 : 0.08),
                  'rgba(0,0,0,0)',
                ]}
                start={{ x: 0, y: 0 }}
                end={{ x: 0.75, y: 1 }}
                style={StyleSheet.absoluteFill}
              />

              <View style={styles.metricSegment}>
                <View style={{ position: 'relative', alignItems: 'center', justifyContent: 'center' }}>
                  <AnimatedGoalHalo active={goalReached} size={36} color="#10B981" />
                  <GradientActivityRing
                    percent={stats.goalPercent}
                    size={36}
                    strokeWidth={3.8}
                    primaryColor={ringPrimary}
                    secondaryColor={ringSecondary}
                    trackColor={ringTrack}
                    textColor={colors.text}
                    showLabel={false}
                  />
                </View>
                <View style={{ gap: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 3 }}>
                    <Text style={[styles.metricValue, { color: colors.text }]}>
                      {stats.todayQuestions}
                      <Text style={{ fontSize: 12, fontWeight: '500', color: colors.textMuted }}>
                        /{settings.dailyGoal}
                      </Text>
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.textMuted }}>câu</Text>
                  </View>
                  <Text
                    style={{
                      fontSize: 11,
                      fontWeight: '600',
                      color: goalReached ? '#10B981' : colors.textMuted,
                    }}
                  >
                    {goalReached ? 'Đạt mục tiêu' : `Còn ${stats.remainingToday} câu`}
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.metricDivider,
                  {
                    backgroundColor: colors.isDark
                      ? 'rgba(255,255,255,0.09)'
                      : 'rgba(15,23,42,0.08)',
                  },
                ]}
              />

              <View style={styles.metricSegment}>
                <View
                  style={[
                    styles.streakIconWrap,
                    {
                      backgroundColor: hexToRgba(
                        stats.streak > 0 ? '#F59E0B' : colors.primary,
                        colors.isDark ? 0.18 : 0.12
                      ),
                    },
                  ]}
                >
                  <Ionicons
                    name={stats.streak > 0 ? 'flame' : 'trending-up'}
                    size={15}
                    color={stats.streak > 0 ? '#F59E0B' : colors.primary}
                  />
                </View>
                <View style={{ gap: 1 }}>
                  <Text style={[styles.metricValue, { color: colors.text }]}>
                    {stats.streak > 0 ? `${stats.streak} ngày` : `${stats.overallMasteryPct}%`}
                  </Text>
                  <Text style={{ fontSize: 11, fontWeight: '500', color: colors.textMuted }}>
                    {stats.streak > 0 ? 'Chuỗi học' : 'Thành thạo'}
                  </Text>
                </View>
              </View>
            </View>

            {/* Primary CTA — hidden when Resume Draft Hero Card is right below to avoid duplicate Play buttons */}
            {!hasResumeDraft &&
              (stats.latestReadyQuiz ? (
                <Pressable
                  onPress={() => {
                    haptics.playSelect();
                    onStartKpiSession(
                      stats.latestReadyQuiz!,
                      'practice',
                      stats.latestReadyQuiz!.questions,
                      false
                    );
                  }}
                  style={({ pressed }) => [
                    styles.headerPrimaryBtn,
                    {
                      transform: [{ scale: pressed ? 0.97 : 1 }],
                      ...softShadow(colors.isDark, 'md'),
                    },
                    Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
                  ]}
                >
                  <LinearGradient
                    colors={[colors.primary, colors.primaryDark || '#4F46E5']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.headerPrimaryBtnGrad}
                  >
                    <Ionicons name="play" size={14} color="#FFFFFF" />
                    <Text style={styles.headerPrimaryBtnText}>Luyện tiếp</Text>
                  </LinearGradient>
                </Pressable>
              ) : (
                <Pressable
                  onPress={() => {
                    haptics.playSelect();
                    openCreateModal();
                  }}
                  style={({ pressed }) => [
                    styles.headerPrimaryBtn,
                    {
                      transform: [{ scale: pressed ? 0.97 : 1 }],
                      ...softShadow(colors.isDark, 'md'),
                    },
                    Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
                  ]}
                >
                  <LinearGradient
                    colors={[colors.primary, colors.primaryDark || '#4F46E5']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.headerPrimaryBtnGrad}
                  >
                    <Ionicons name="add" size={16} color="#FFFFFF" />
                    <Text style={styles.headerPrimaryBtnText}>Thêm môn</Text>
                  </LinearGradient>
                </Pressable>
              ))}
          </View>
        </View>
      </View>

      {/* Auto-Saved Resume Exam Draft Hero Spotlight Banner */}
      {examDraft && onResumeDraft && (
        <PopUpCardReveal delay={40} offsetY={18} revealTrigger={revealTrigger}>
          <Pressable
            onPress={() => {
              haptics.playSelect();
              onResumeDraft();
            }}
            style={({ pressed }) => [
              styles.resumeHeroCard,
              !isTablet && styles.resumeHeroCardMobile,
              {
                backgroundColor: colors.isDark ? '#16161E' : '#FFFFFF',
                transform: [{ scale: pressed ? 0.992 : 1 }],
                ...softShadow(colors.isDark, 'md'),
              },
              Platform.OS === 'web'
                ? ({
                    cursor: 'pointer',
                    boxShadow: colors.isDark
                      ? `0 12px 32px -12px ${hexToRgba(draftAccent, 0.28)}, 0 2px 10px rgba(0,0,0,0.4)`
                      : `0 10px 28px -10px ${hexToRgba(draftAccent, 0.18)}, 0 2px 8px rgba(15,23,42,0.05)`,
                  } as unknown as ViewStyle)
                : undefined,
            ]}
          >
            {/* Full-bleed diagonal ambient subject color wash */}
            <LinearGradient
              pointerEvents="none"
              colors={
                colors.isDark
                  ? [
                      hexToRgba(draftAccent, 0.24),
                      hexToRgba(draftAccent, 0.08),
                      'rgba(22, 22, 30, 0)',
                    ]
                  : [
                      hexToRgba(draftAccent, 0.14),
                      hexToRgba(draftAccent, 0.04),
                      'rgba(255, 255, 255, 0)',
                    ]
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 0.92, y: 1 }}
              style={StyleSheet.absoluteFill}
            />

            {/* Soft luminous orb behind the icon squircle */}
            <View
              pointerEvents="none"
              style={[
                styles.resumeAmbientOrb,
                {
                  backgroundColor: hexToRgba(
                    draftAccent,
                    colors.isDark ? 0.18 : 0.11
                  ),
                },
              ]}
            />

            {/* Subtle architectural watermark glyph */}
            <View
              pointerEvents="none"
              style={[
                styles.resumeWatermark,
                !isTablet && { right: -12, bottom: -18 },
              ]}
            >
              <Ionicons
                name={draftIcon}
                size={isTablet ? 104 : 88}
                color={hexToRgba(draftAccent, colors.isDark ? 0.08 : 0.06)}
              />
            </View>

            {isTablet ? (
              <>
                {/* Desktop / iPad: Spacious Single-Row Spotlight */}
                <View
                  style={[
                    styles.resumeHeroSquircle,
                    {
                      backgroundColor: draftAccent,
                      ...softShadow(colors.isDark, 'sm'),
                    },
                    Platform.OS === 'web'
                      ? ({
                          boxShadow: `0 8px 20px -4px ${hexToRgba(draftAccent, 0.45)}`,
                        } as unknown as ViewStyle)
                      : undefined,
                  ]}
                >
                  <LinearGradient
                    pointerEvents="none"
                    colors={['rgba(255,255,255,0.28)', 'rgba(255,255,255,0)', 'rgba(0,0,0,0.14)']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                  <Ionicons name={draftIcon} size={24} color="#FFFFFF" />
                </View>

                <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
                  <View style={styles.resumeBadgeRow}>
                    <View
                      style={[
                        styles.resumeStatusPill,
                        {
                          backgroundColor: hexToRgba(
                            draftAccent,
                            colors.isDark ? 0.22 : 0.13
                          ),
                        },
                      ]}
                    >
                      <LivePulseDot color={draftAccent} size={6} active />
                      <Text
                        style={{
                          fontSize: 10.5,
                          fontWeight: '800',
                          color: draftAccent,
                          letterSpacing: 0.6,
                        }}
                      >
                        ĐANG LÀM DỞ
                      </Text>
                    </View>

                    {draftSubject && (
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '600',
                          color: colors.textSecondary,
                          flexShrink: 1,
                        }}
                        numberOfLines={1}
                      >
                        {draftSubject.name}
                      </Text>
                    )}

                    <View
                      style={[
                        styles.resumeModeTag,
                        {
                          backgroundColor: colors.isDark
                            ? 'rgba(255,255,255,0.07)'
                            : 'rgba(15,23,42,0.05)',
                        },
                      ]}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textMuted }}>
                        {examDraft.session.mode === 'exam' ? 'Thi thử' : 'Luyện tập'}
                      </Text>
                    </View>
                  </View>

                  <Text
                    style={[styles.resumeHeroTitle, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    {examDraft.session.quiz.title}
                  </Text>

                  <View style={styles.resumeProgressRow}>
                    <View style={{ flex: 1, maxWidth: 230 }}>
                      <AnimatedProgressBar
                        percent={Math.max(draftProgressPct, 4)}
                        height={6}
                        fillColor={draftAccent}
                        trackColor={
                          colors.isDark ? 'rgba(255,255,255,0.10)' : 'rgba(15,23,42,0.08)'
                        }
                      />
                    </View>
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: '600',
                        color: colors.textSecondary,
                        fontVariant: ['tabular-nums'],
                      }}
                      numberOfLines={1}
                    >
                      Câu {examDraft.currentIndex + 1}/{draftTotalCount}
                      <Text style={{ color: colors.textMuted, fontWeight: '500' }}>
                        {' · '}
                        {draftAnsweredCount} đã chọn ({draftProgressPct}%)
                      </Text>
                    </Text>
                  </View>
                </View>

                <View style={styles.resumeActionGroup}>
                  <Pressable
                    onPress={e => {
                      e?.stopPropagation?.();
                      haptics.playSelect();
                      onResumeDraft();
                    }}
                    style={({ pressed }) => [
                      styles.resumeCtaBtn,
                      {
                        backgroundColor: draftAccent,
                        transform: [{ scale: pressed ? 0.96 : 1 }],
                        ...softShadow(colors.isDark, 'sm'),
                      },
                      Platform.OS === 'web'
                        ? ({
                            cursor: 'pointer',
                            boxShadow: `0 8px 18px -4px ${hexToRgba(draftAccent, 0.45)}`,
                          } as unknown as ViewStyle)
                        : undefined,
                    ]}
                  >
                    <LinearGradient
                      pointerEvents="none"
                      colors={['rgba(255,255,255,0.14)', 'rgba(0,0,0,0.16)']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={StyleSheet.absoluteFill}
                    />
                    <Ionicons name="play" size={13} color="#FFFFFF" />
                    <Text style={styles.resumeCtaText}>Tiếp tục</Text>
                  </Pressable>

                  {onDiscardDraft && (
                    <Pressable
                      hitSlop={8}
                      onPress={e => {
                        e?.stopPropagation?.();
                        haptics.playSelect();
                        onDiscardDraft();
                      }}
                      style={({ pressed }) => [
                        styles.resumeDismissBtn,
                        {
                          backgroundColor: colors.isDark
                            ? 'rgba(255,255,255,0.08)'
                            : 'rgba(15,23,42,0.05)',
                          opacity: pressed ? 0.7 : 1,
                        },
                        Platform.OS === 'web'
                          ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                          : undefined,
                      ]}
                    >
                      <Ionicons name="close" size={16} color={colors.textMuted} />
                    </Pressable>
                  )}
                </View>
              </>
            ) : (
              <>
                {/* iPhone / Mobile: Clean 2-Tier Full-Width Card (Zero Truncation!) */}
                <View style={styles.resumeMobileTopRow}>
                  <View
                    style={[
                      styles.resumeHeroSquircle,
                      {
                        width: 44,
                        height: 44,
                        borderRadius: 14,
                        backgroundColor: draftAccent,
                        ...softShadow(colors.isDark, 'sm'),
                      },
                    ]}
                  >
                    <LinearGradient
                      pointerEvents="none"
                      colors={['rgba(255,255,255,0.28)', 'rgba(255,255,255,0)', 'rgba(0,0,0,0.14)']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={StyleSheet.absoluteFill}
                    />
                    <Ionicons name={draftIcon} size={20} color="#FFFFFF" />
                  </View>

                  <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <View
                        style={[
                          styles.resumeStatusPill,
                          {
                            backgroundColor: hexToRgba(
                              draftAccent,
                              colors.isDark ? 0.24 : 0.14
                            ),
                          },
                        ]}
                      >
                        <LivePulseDot color={draftAccent} size={5.5} active />
                        <Text
                          style={{
                            fontSize: 10,
                            fontWeight: '800',
                            color: draftAccent,
                            letterSpacing: 0.55,
                          }}
                        >
                          ĐANG LÀM DỞ
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.resumeModeTag,
                          {
                            backgroundColor: colors.isDark
                              ? 'rgba(255,255,255,0.08)'
                              : 'rgba(15,23,42,0.06)',
                          },
                        ]}
                      >
                        <Text style={{ fontSize: 10.5, fontWeight: '600', color: colors.textMuted }}>
                          {examDraft.session.mode === 'exam' ? 'Thi thử' : 'Luyện tập'}
                        </Text>
                      </View>
                    </View>
                    {draftSubject && (
                      <Text
                        style={{
                          fontSize: 12.5,
                          fontWeight: '600',
                          color: colors.textSecondary,
                        }}
                        numberOfLines={1}
                      >
                        {draftSubject.name}
                      </Text>
                    )}
                  </View>

                  {onDiscardDraft && (
                    <Pressable
                      hitSlop={10}
                      onPress={e => {
                        e?.stopPropagation?.();
                        haptics.playSelect();
                        onDiscardDraft();
                      }}
                      style={({ pressed }) => [
                        styles.resumeDismissBtn,
                        {
                          width: 32,
                          height: 32,
                          borderRadius: 10,
                          backgroundColor: colors.isDark
                            ? 'rgba(255,255,255,0.09)'
                            : 'rgba(15,23,42,0.06)',
                          opacity: pressed ? 0.7 : 1,
                        },
                      ]}
                    >
                      <Ionicons name="close" size={15} color={colors.textMuted} />
                    </Pressable>
                  )}
                </View>

                <View style={{ gap: 8 }}>
                  <Text
                    style={{
                      fontSize: 16.5,
                      fontWeight: '700',
                      color: colors.text,
                      letterSpacing: -0.3,
                      lineHeight: 22,
                    }}
                    numberOfLines={2}
                  >
                    {examDraft.session.quiz.title}
                  </Text>

                  <View style={{ gap: 6 }}>
                    <AnimatedProgressBar
                      percent={Math.max(draftProgressPct, 4)}
                      height={6}
                      fillColor={draftAccent}
                      trackColor={
                        colors.isDark ? 'rgba(255,255,255,0.10)' : 'rgba(15,23,42,0.08)'
                      }
                    />
                    <View style={styles.spaceBetween}>
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '600',
                          color: colors.textSecondary,
                          fontVariant: ['tabular-nums'],
                        }}
                      >
                        Câu {examDraft.currentIndex + 1} / {draftTotalCount}
                      </Text>
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '600',
                          color: colors.textMuted,
                          fontVariant: ['tabular-nums'],
                        }}
                      >
                        Đã chọn {draftAnsweredCount} câu ({draftProgressPct}%)
                      </Text>
                    </View>
                  </View>
                </View>

                <Pressable
                  onPress={e => {
                    e?.stopPropagation?.();
                    haptics.playSelect();
                    onResumeDraft();
                  }}
                  style={({ pressed }) => [
                    styles.resumeCtaBtn,
                    {
                      width: '100%',
                      height: 42,
                      borderRadius: 13,
                      backgroundColor: draftAccent,
                      transform: [{ scale: pressed ? 0.98 : 1 }],
                      ...softShadow(colors.isDark, 'sm'),
                    },
                  ]}
                >
                  <LinearGradient
                    pointerEvents="none"
                    colors={['rgba(255,255,255,0.14)', 'rgba(0,0,0,0.16)']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                  <Ionicons name="play" size={14} color="#FFFFFF" />
                  <Text style={[styles.resumeCtaText, { fontSize: 14 }]}>Tiếp tục làm bài</Text>
                </Pressable>
              </>
            )}
          </Pressable>
        </PopUpCardReveal>
      )}

      {/* Clean Subject Library — Front & Center */}
      <View style={{ gap: 18 }}>
        <View style={styles.spaceBetween}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Text style={[TYPO.title2, { color: colors.text, fontSize: 21 }]}>Môn học</Text>
            {subjects.length > 0 && (
              <View
                style={[
                  styles.countBadge,
                  {
                    backgroundColor: colors.isDark
                      ? 'rgba(255,255,255,0.07)'
                      : 'rgba(15,23,42,0.05)',
                  },
                ]}
              >
                <Text style={[styles.countBadgeText, { color: colors.textMuted }]}>
                  {subjects.length} môn · {stats.totalQuestions} câu
                </Text>
              </View>
            )}
          </View>

          {!hasDesktopSidebar && onOpenQuickImport && (
            <HoverPillButton
              colors={colors}
              variant="subtle"
              onPress={onOpenQuickImport}
              contentStyle={{
                gap: 5,
                paddingHorizontal: 14,
                height: 36,
                backgroundColor: colors.primarySoft,
              }}
            >
              <Ionicons name="add" size={16} color={colors.primary} />
              <Text style={{ fontSize: 13.5, fontWeight: '600', color: colors.primary }}>
                Import đề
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
          <View
            onLayout={e => {
              const measured = Math.floor(e.nativeEvent.layout.width);
              if (measured > 0 && Math.abs(measured - gridWidth) >= 1) {
                setGridWidth(measured);
              }
            }}
            style={[styles.bookshelfGrid, { width: '100%', gap: gridGap, rowGap: gridGap }]}
          >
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
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 14,
    flexWrap: 'wrap',
  },
  greetingRow: {
    gap: 4,
    paddingTop: 2,
    flexShrink: 1,
  },
  dateEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  dateEyebrowDot: {
    width: 6.5,
    height: 6.5,
    borderRadius: 3.25,
  },
  dateEyebrowText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.9,
  },
  greetingTitle: {
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.9,
  },
  greetingMeta: {
    fontSize: 13,
    fontWeight: '400',
  },
  headerRightCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  dailyMetricPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 18,
    overflow: 'hidden',
  },
  metricSegment: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  metricValue: {
    fontSize: 14.5,
    fontWeight: '700',
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
  },
  metricDivider: {
    width: 1,
    height: 24,
    borderRadius: 1,
  },
  streakIconWrap: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerPrimaryBtn: {
    borderRadius: 14,
    overflow: 'hidden',
  },
  headerPrimaryBtnGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 18,
    height: 44,
  },
  headerPrimaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.1,
  },
  urgentExamPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 13,
    height: 34,
    borderRadius: 999,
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
    borderRadius: 14,
  },
  primaryCtaText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: -0.1,
  },

  // Resume Draft Hero Spotlight Card
  resumeHeroCard: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 20,
    paddingVertical: 18,
    borderRadius: 24,
    overflow: 'hidden',
    flexWrap: 'wrap',
  },
  resumeHeroCardMobile: {
    flexDirection: 'column',
    alignItems: 'stretch',
    flexWrap: 'nowrap',
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 13,
    borderRadius: 22,
  },
  resumeMobileTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  resumeAmbientOrb: {
    position: 'absolute',
    left: -34,
    top: -54,
    width: 180,
    height: 180,
    borderRadius: 90,
  },
  resumeWatermark: {
    position: 'absolute',
    right: 118,
    bottom: -26,
    transform: [{ rotate: '-12deg' }],
  },
  resumeHeroSquircle: {
    width: 54,
    height: 54,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  resumeBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  resumeStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 8,
  },
  resumeLiveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  resumeModeTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 7,
  },
  resumeHeroTitle: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.35,
  },
  resumeProgressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexWrap: 'wrap',
    marginTop: 1,
  },
  resumeActionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginLeft: 'auto',
  },
  resumeCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 18,
    height: 40,
    borderRadius: 13,
    overflow: 'hidden',
  },
  resumeCtaText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.1,
  },
  resumeDismissBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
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
