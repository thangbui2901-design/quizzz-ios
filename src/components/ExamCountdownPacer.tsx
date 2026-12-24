import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  View,
  Text,
  Modal,
  ScrollView,
  Pressable,
  Animated,
  Easing,
  Platform,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { BlurView } from 'expo-blur';
import Ionicons from './AppIcon';
import { Subject, Quiz, Question, QuizAttempt, QuestionGroup } from '../types';
import {
  AppColors,
  MODAL_SUPPORTED_ORIENTATIONS,
  TYPO,
  hexToRgba,
  resolveSubjectIonicon,
  softShadow,
  useResponsive,
} from '../theme/theme';
import { BouncePressable, AnimatedProgressBar } from './AnimatedPrimitives';
import { SpotlightCard, HoverPillButton } from './LuxuryPrimitives';
import {
  evaluateQuestionAnswer,
  generateId,
  getDaysUntilExam,
  formatDateVi,
  getTodayDateKey,
  dateKeyFromTimestamp,
} from '../utils/parser';
import { haptics } from '../utils/haptics';

interface ExamCountdownPacerProps {
  subjects: Subject[];
  quizzes: Quiz[];
  attempts: QuizAttempt[];
  colors: AppColors;
  focusedSubjectId?: string | null;
  onUpdateSubjectExamDate: (subject: Subject, examDate: string | undefined) => Promise<void>;
  onStartKpiSession: (
    virtualQuiz: Quiz,
    mode: 'practice' | 'exam',
    customQuestions: Question[],
    isCustomMix: boolean
  ) => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

const WEEKDAYS_SHORT = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const WEEKDAYS_FULL = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

function toIsoDate(year: number, monthIndex: number, day: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function addDaysToToday(days: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() + days);
  return toIsoDate(dt.getFullYear(), dt.getMonth(), dt.getDate());
}

export function parseIsoParts(val: string): { year: number; month: number; day: number } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(val)) return null;
  const [year, m, day] = val.split('-').map(Number);
  const dt = new Date(year, m - 1, day);
  if (dt.getFullYear() !== year || dt.getMonth() !== m - 1 || dt.getDate() !== day) return null;
  return { year, month: m - 1, day };
}

export interface SubjectKpiStat {
  totalQuestions: number;
  masteredCount: number;
  remainingCount: number;
  todayPracticedCount: number;
  dailyKpi: number;
  daysLeft: number | null;
  prioritizedQuestions: Question[];
}

export function computeSubjectKpiStats(
  subjects: Subject[],
  quizzes: Quiz[],
  attempts: QuizAttempt[],
  todayKey: string
): Record<string, SubjectKpiStat> {
  const map: Record<string, SubjectKpiStat> = {};

  subjects.forEach(sub => {
    const subQuizzes = quizzes.filter(q => q.subjectId === sub.id);
    const subAttempts = attempts.filter(a => a.subjectId === sub.id);

    const everMasteredIds = new Set<string>();
    const todayMasteredIds = new Set<string>();

    subAttempts.forEach(att => {
      const attDateKey = dateKeyFromTimestamp(att.createdAt);
      subQuizzes.forEach(qz => {
        qz.questions.forEach(ques => {
          if (ques.id in att.answers && evaluateQuestionAnswer(ques, att.answers[ques.id])) {
            everMasteredIds.add(ques.id);
            if (attDateKey === todayKey) todayMasteredIds.add(ques.id);
          }
        });
      });
    });

    const unmasteredPool: Question[] = [];
    const masteredPool: Question[] = [];
    let totalQuestions = 0;

    subQuizzes.forEach(qz => {
      qz.questions.forEach(ques => {
        if (!ques.content.trim()) return;
        totalQuestions++;
        const isMastered =
          everMasteredIds.has(ques.id) || Boolean(ques.correctStreak && ques.correctStreak >= 1);
        const enrichedQ: Question = { ...ques, groupId: qz.id, sourceQuizId: qz.id };
        if (isMastered) masteredPool.push(enrichedQ);
        else unmasteredPool.push(enrichedQ);
      });
    });

    unmasteredPool.sort((a, b) => (b.wrongStreak || 0) - (a.wrongStreak || 0));

    const masteredCount = totalQuestions - unmasteredPool.length;
    const remainingCount = unmasteredPool.length;
    const todayPracticedCount = subAttempts
      .filter(att => dateKeyFromTimestamp(att.createdAt) === todayKey)
      .reduce((sum, att) => sum + att.totalQuestions, 0);

    const daysLeft = sub.examDate ? getDaysUntilExam(sub.examDate) : null;

    let dailyKpi = 0;
    if (daysLeft !== null && daysLeft >= 0 && totalQuestions > 0) {
      const remainingAtStartOfToday = remainingCount + todayMasteredIds.size;
      const effectiveDays = Math.max(1, daysLeft);
      dailyKpi =
        remainingAtStartOfToday > 0
          ? Math.ceil(remainingAtStartOfToday / effectiveDays)
          : Math.min(15, totalQuestions);
    }

    map[sub.id] = {
      totalQuestions,
      masteredCount,
      remainingCount,
      todayPracticedCount,
      dailyKpi,
      daysLeft,
      prioritizedQuestions: unmasteredPool.length > 0 ? unmasteredPool : masteredPool,
    };
  });

  return map;
}

export function buildKpiVirtualQuiz(
  sub: Subject,
  stat: SubjectKpiStat,
  quizzes: Quiz[]
): { virtualQuiz: Quiz; selectedQuestions: Question[] } {
  const takeCount = Math.max(1, Math.min(stat.dailyKpi || 20, stat.prioritizedQuestions.length));
  const selectedQuestions = stat.prioritizedQuestions.slice(0, takeCount);

  const groupMap = new Map<string, QuestionGroup>();
  selectedQuestions.forEach(q => {
    const qzId = q.sourceQuizId || 'default';
    if (!groupMap.has(qzId)) {
      const foundQuiz = quizzes.find(item => item.id === qzId);
      groupMap.set(qzId, { id: qzId, name: foundQuiz?.title || sub.name, type: 'SINGLE ANSWER' });
    }
  });

  const virtualQuiz: Quiz = {
    id: generateId(),
    subjectId: sub.id,
    title: `KPI Hôm Nay — ${sub.name} (${takeCount} câu)`,
    description: 'Bộ câu hỏi ưu tiên chưa thuộc / hay sai để đạt KPI ngày.',
    timeLimitMinutes: Math.max(10, Math.ceil(takeCount * 0.8)),
    defaultMode: 'practice',
    shuffleQuestions: false,
    shuffleOptions: true,
    groups: Array.from(groupMap.values()),
    questions: selectedQuestions,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  return { virtualQuiz, selectedQuestions };
}

function formatFullViDate(iso: string): string {
  const parts = parseIsoParts(iso);
  if (!parts) return 'Chưa chọn ngày';
  const dt = new Date(parts.year, parts.month, parts.day);
  return `${WEEKDAYS_FULL[dt.getDay()]}, ${String(parts.day).padStart(2, '0')}/${String(
    parts.month + 1
  ).padStart(2, '0')}/${parts.year}`;
}

interface ScheduleModalProps {
  visible: boolean;
  lockSubject: boolean;
  subjects: Subject[];
  selectedSubjectId: string;
  dateValue: string;
  remainingQuestionsMap: Record<string, { remaining: number; total: number }>;
  colors: AppColors;
  onChangeSubject: (subjectId: string, examDate?: string) => void;
  onChangeDate: (iso: string) => void;
  onClose: () => void;
  onSave: () => void;
}

export function ExamScheduleModal({
  visible,
  lockSubject,
  subjects,
  selectedSubjectId,
  dateValue,
  remainingQuestionsMap,
  colors,
  onChangeSubject,
  onChangeDate,
  onClose,
  onSave,
}: ScheduleModalProps) {
  const todayIso = useMemo(() => getTodayDateKey(), []);
  const initialParts = parseIsoParts(dateValue) || parseIsoParts(todayIso)!;
  const [viewYear, setViewYear] = useState(initialParts.year);
  const [viewMonth, setViewMonth] = useState(initialParts.month);

  const scaleAnim = useRef(new Animated.Value(0.94)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      const p = parseIsoParts(dateValue) || parseIsoParts(todayIso)!;
      setViewYear(p.year);
      setViewMonth(p.month);

      scaleAnim.setValue(0.94);
      opacityAnim.setValue(0);
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          speed: 22,
          bounciness: 5,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 180,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, onClose]);

  const activeSubject = subjects.find(s => s.id === selectedSubjectId) || subjects[0];
  const accent = activeSubject?.color || colors.primary;
  const qStats = activeSubject ? remainingQuestionsMap[activeSubject.id] : undefined;
  const daysLeft = dateValue ? getDaysUntilExam(dateValue) : null;
  const projectedKpi =
    daysLeft !== null && daysLeft >= 0 && qStats && qStats.total > 0
      ? qStats.remaining > 0
        ? Math.ceil(qStats.remaining / Math.max(1, daysLeft))
        : Math.min(15, qStats.total)
      : null;

  // Build Monday-first 6-week calendar cells
  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    // Convert JS getDay() (0=Sun..6=Sat) to Monday-first offset (0=Mon..6=Sun)
    const startOffset = (firstDay.getDay() + 6) % 7;

    const cells: { iso: string | null; day: number | null }[] = [];
    for (let i = 0; i < startOffset; i++) cells.push({ iso: null, day: null });
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ iso: toIsoDate(viewYear, viewMonth, d), day: d });
    }
    while (cells.length % 7 !== 0) cells.push({ iso: null, day: null });
    return cells;
  }, [viewYear, viewMonth]);

  const shiftMonth = (delta: number) => {
    haptics.playSelect();
    const dt = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
  };

  const selectPreset = (days: number) => {
    haptics.playSelect();
    const target = addDaysToToday(days);
    onChangeDate(target);
    const p = parseIsoParts(target);
    if (p) {
      setViewYear(p.year);
      setViewMonth(p.month);
    }
  };

  const webBlur: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(12px) saturate(140%)',
          WebkitBackdropFilter: 'blur(12px) saturate(140%)',
        } as unknown as ViewStyle)
      : undefined;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      supportedOrientations={MODAL_SUPPORTED_ORIENTATIONS}
      onRequestClose={onClose}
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
          webBlur,
        ]}
      >
        {Platform.OS !== 'web' && (
          <BlurView intensity={28} tint={colors.isDark ? 'dark' : 'light'} style={styles.absFill} />
        )}
        <Pressable style={styles.absFill} onPress={onClose} />

        <Animated.View
          style={[
            styles.modalCard,
            {
              backgroundColor: colors.card,
              opacity: opacityAnim,
              transform: [{ scale: scaleAnim }],
            },
            softShadow(colors.isDark, 'lg'),
          ]}
        >
          {/* Header */}
          <View style={styles.spaceBetween}>
            <Text style={[TYPO.title3, { color: colors.text, fontSize: 18 }]}>
              Đặt lịch thi & KPI
            </Text>
            <HoverPillButton
              colors={colors}
              variant="subtle"
              onPress={onClose}
              contentStyle={{ width: 32, height: 32 }}
            >
              <Ionicons name="close" size={16} color={colors.textSecondary} />
            </HoverPillButton>
          </View>

          {/* Live Countdown & Auto-KPI Preview Banner */}
          <View
            style={[
              styles.previewBanner,
              { backgroundColor: hexToRgba(accent, colors.isDark ? 0.14 : 0.09) },
            ]}
          >
            <View style={[styles.previewIconBox, { backgroundColor: accent }]}>
              <Ionicons
                name={
                  activeSubject
                    ? (resolveSubjectIonicon(activeSubject.icon) as keyof typeof Ionicons.glyphMap)
                    : 'calendar'
                }
                size={20}
                color="#FFFFFF"
              />
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text
                style={{ fontSize: 14.5, fontWeight: '600', color: colors.text }}
                numberOfLines={1}
              >
                {dateValue ? formatFullViDate(dateValue) : 'Chưa đặt ngày thi'}
              </Text>
              <Text style={{ fontSize: 12, color: colors.textMuted }} numberOfLines={1}>
                {projectedKpi !== null
                  ? `KPI dự kiến: ~${projectedKpi} câu/ngày (${qStats?.remaining || 0} câu chưa thuộc)`
                  : activeSubject
                  ? `${activeSubject.name} · Chọn ngày bên dưới`
                  : 'Chọn ngày thi dự kiến'}
              </Text>
            </View>
            {daysLeft !== null && daysLeft >= 0 && (
              <View
                style={[
                  styles.daysPill,
                  {
                    backgroundColor:
                      daysLeft <= 3 ? colors.dangerSoft : hexToRgba(accent, colors.isDark ? 0.28 : 0.18),
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: 11.5,
                    fontWeight: '700',
                    color: daysLeft <= 3 ? colors.danger : accent,
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {daysLeft === 0 ? 'Hôm nay' : `Còn ${daysLeft}d`}
                </Text>
              </View>
            )}
          </View>

          {/* Subject Chips (when not locked) */}
          {!lockSubject && subjects.length > 0 && (
            <View style={{ gap: 7 }}>
              <Text style={[styles.modalLabel, { color: colors.textSecondary }]}>Môn học</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 7 }}
              >
                {subjects.map(s => {
                  const active = selectedSubjectId === s.id;
                  const sColor = s.color || colors.primary;
                  return (
                    <Pressable
                      key={s.id}
                      onPress={() => {
                        haptics.playSelect();
                        onChangeSubject(s.id, s.examDate);
                        const p = parseIsoParts(s.examDate || dateValue);
                        if (p) {
                          setViewYear(p.year);
                          setViewMonth(p.month);
                        }
                      }}
                      style={[
                        styles.subjectPill,
                        {
                          backgroundColor: active
                            ? sColor
                            : colors.cardAlt,
                        },
                        Platform.OS === 'web'
                          ? ({ cursor: 'pointer', transition: 'background-color 140ms ease' } as unknown as ViewStyle)
                          : undefined,
                      ]}
                    >
                      <View
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: 3.5,
                          backgroundColor: active ? '#FFFFFF' : sColor,
                        }}
                      />
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: '600',
                          color: active ? '#FFFFFF' : colors.text,
                        }}
                      >
                        {s.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          )}

          {/* Quick Presets Row */}
          <View style={styles.presetRow}>
            {[
              { label: '+3 ngày', days: 3 },
              { label: '+7 ngày', days: 7 },
              { label: '+14 ngày', days: 14 },
              { label: '+30 ngày', days: 30 },
            ].map(p => {
              const target = addDaysToToday(p.days);
              const selected = dateValue === target;
              return (
                <Pressable
                  key={p.days}
                  onPress={() => selectPreset(p.days)}
                  style={[
                    styles.presetChip,
                    {
                      backgroundColor: selected
                        ? hexToRgba(accent, colors.isDark ? 0.24 : 0.14)
                        : colors.cardAlt,
                      borderColor: selected ? hexToRgba(accent, 0.55) : 'transparent',
                    },
                    Platform.OS === 'web'
                      ? ({ cursor: 'pointer', transition: 'all 140ms ease' } as unknown as ViewStyle)
                      : undefined,
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '600',
                      color: selected ? accent : colors.textSecondary,
                    }}
                  >
                    {p.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Interactive Mini Calendar Picker */}
          <View style={[styles.calendarBox, { backgroundColor: colors.cardAlt }]}>
            <View style={styles.calendarHeader}>
              <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>
                Tháng {viewMonth + 1}, {viewYear}
              </Text>
              <View style={{ flexDirection: 'row', gap: 6 }}>
                <Pressable
                  onPress={() => shiftMonth(-1)}
                  style={[
                    styles.calNavBtn,
                    { backgroundColor: colors.card },
                    Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
                  ]}
                >
                  <Ionicons name="chevron-back" size={15} color={colors.textSecondary} />
                </Pressable>
                <Pressable
                  onPress={() => shiftMonth(1)}
                  style={[
                    styles.calNavBtn,
                    { backgroundColor: colors.card },
                    Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
                  ]}
                >
                  <Ionicons name="chevron-forward" size={15} color={colors.textSecondary} />
                </Pressable>
              </View>
            </View>

            {/* Weekday Header */}
            <View style={styles.calRow}>
              {WEEKDAYS_SHORT.map(wd => (
                <View key={wd} style={styles.calCell}>
                  <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textMuted }}>
                    {wd}
                  </Text>
                </View>
              ))}
            </View>

            {/* Days Grid */}
            <View style={styles.calGrid}>
              {calendarCells.map((cell, idx) => {
                if (!cell.iso || cell.day === null) {
                  return <View key={`empty-${idx}`} style={styles.calCell} />;
                }
                const isSelected = cell.iso === dateValue;
                const isToday = cell.iso === todayIso;
                const isPast = cell.iso < todayIso;

                return (
                  <Pressable
                    key={cell.iso}
                    onPress={() => {
                      haptics.playSelect();
                      onChangeDate(cell.iso!);
                    }}
                    style={state => {
                      const hovered = Boolean((state as { hovered?: boolean }).hovered);
                      return [
                        styles.calCell,
                        Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
                      ];
                    }}
                  >
                    <View
                      style={[
                        styles.calDayCircle,
                        isSelected && { backgroundColor: accent },
                        !isSelected &&
                          isToday && {
                            borderWidth: 1.5,
                            borderColor: hexToRgba(accent, 0.7),
                          },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 12.5,
                          fontWeight: isSelected || isToday ? '700' : '500',
                          color: isSelected
                            ? '#FFFFFF'
                            : isPast
                            ? hexToRgba(colors.textMuted, 0.55)
                            : isToday
                            ? accent
                            : colors.text,
                          fontVariant: ['tabular-nums'],
                        }}
                      >
                        {cell.day}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Crisp Rounded Footer */}
          <View style={styles.spaceBetween}>
            {dateValue ? (
              <Pressable
                onPress={() => {
                  haptics.playSelect();
                  onChangeDate('');
                }}
                style={({ pressed }) => [
                  {
                    height: 42,
                    paddingHorizontal: 14,
                    borderRadius: 13,
                    backgroundColor: colors.dangerSoft,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    opacity: pressed ? 0.72 : 1,
                  },
                  Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
                ]}
              >
                <Ionicons name="trash-outline" size={14} color={colors.danger} />
                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.danger }}>
                  Xóa lịch
                </Text>
              </Pressable>
            ) : (
              <View />
            )}

            <View style={[styles.rowCenter, { gap: 8 }]}>
              <Pressable
                onPress={() => {
                  haptics.playSelect();
                  onClose();
                }}
                style={({ pressed }) => [
                  {
                    height: 42,
                    paddingHorizontal: 16,
                    borderRadius: 13,
                    backgroundColor: colors.cardAlt,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: pressed ? 0.72 : 1,
                  },
                  Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
                ]}
              >
                <Text style={{ fontSize: 13.5, fontWeight: '600', color: colors.textSecondary }}>
                  Hủy
                </Text>
              </Pressable>
              <Pressable
                onPress={onSave}
                style={({ pressed }) => [
                  {
                    height: 42,
                    paddingHorizontal: 20,
                    borderRadius: 13,
                    backgroundColor: accent,
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 6,
                    opacity: pressed ? 0.85 : 1,
                  },
                  Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
                ]}
              >
                <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                <Text style={{ fontSize: 13.5, fontWeight: '700', color: '#FFFFFF' }}>
                  {dateValue ? 'Lưu lịch' : 'Gỡ lịch'}
                </Text>
              </Pressable>
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

export function ExamCountdownPacer({
  subjects,
  quizzes,
  attempts,
  colors,
  focusedSubjectId,
  onUpdateSubjectExamDate,
  onStartKpiSession,
  showToast,
}: ExamCountdownPacerProps) {
  const { isTablet, isLargeTablet, isWideDesktop } = useResponsive();
  const [pickerModal, setPickerModal] = useState<{
    open: boolean;
    subjectId: string;
    dateValue: string;
  }>({
    open: false,
    subjectId: focusedSubjectId || subjects[0]?.id || '',
    dateValue: addDaysToToday(7),
  });

  const todayKey = useMemo(() => getTodayDateKey(), []);

  const subjectStatsMap = useMemo(
    () => computeSubjectKpiStats(subjects, quizzes, attempts, todayKey),
    [subjects, quizzes, attempts, todayKey]
  );

  const remainingQuestionsMap = useMemo(() => {
    const out: Record<string, { remaining: number; total: number }> = {};
    Object.entries(subjectStatsMap).forEach(([id, st]) => {
      out[id] = { remaining: st.remainingCount, total: st.totalQuestions };
    });
    return out;
  }, [subjectStatsMap]);

  const openDateModal = (subjectId: string, currentExamDate?: string) => {
    setPickerModal({
      open: true,
      subjectId,
      dateValue: currentExamDate || addDaysToToday(7),
    });
  };

  const handleSaveExamDate = async () => {
    const targetSub = subjects.find(s => s.id === pickerModal.subjectId);
    if (!targetSub) return;

    const val = pickerModal.dateValue.trim();
    if (val && !parseIsoParts(val)) {
      showToast('Ngày không hợp lệ!', 'error');
      return;
    }

    await onUpdateSubjectExamDate(targetSub, val || undefined);
    setPickerModal(prev => ({ ...prev, open: false }));
    haptics.playCorrect();
    showToast(
      val
        ? `Đã đặt lịch thi môn ${targetSub.name} ngày ${formatDateVi(val)}`
        : `Đã gỡ lịch thi môn ${targetSub.name}`
    );
  };

  const handleLaunchKpiSession = (sub: Subject) => {
    const stat = subjectStatsMap[sub.id];
    if (!stat || stat.totalQuestions === 0) {
      showToast('Môn học này chưa có câu hỏi nào để luyện!', 'error');
      return;
    }

    const takeCount = Math.max(1, Math.min(stat.dailyKpi || 20, stat.prioritizedQuestions.length));
    const selectedQuestions = stat.prioritizedQuestions.slice(0, takeCount);

    const groupMap = new Map<string, QuestionGroup>();
    selectedQuestions.forEach(q => {
      const qzId = q.sourceQuizId || 'default';
      if (!groupMap.has(qzId)) {
        const foundQuiz = quizzes.find(item => item.id === qzId);
        groupMap.set(qzId, { id: qzId, name: foundQuiz?.title || sub.name, type: 'SINGLE ANSWER' });
      }
    });

    const virtualQuiz: Quiz = {
      id: generateId(),
      subjectId: sub.id,
      title: `KPI Hôm Nay — ${sub.name} (${takeCount} câu)`,
      description: 'Bộ câu hỏi ưu tiên chưa thuộc / hay sai để đạt KPI ngày.',
      timeLimitMinutes: Math.max(10, Math.ceil(takeCount * 0.8)),
      defaultMode: 'practice',
      shuffleQuestions: false,
      shuffleOptions: true,
      groups: Array.from(groupMap.values()),
      questions: selectedQuestions,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    onStartKpiSession(virtualQuiz, 'practice', selectedQuestions, true);
  };

  const renderDateModal = (lockSubject = false) => (
    <ExamScheduleModal
      visible={pickerModal.open}
      lockSubject={lockSubject}
      subjects={subjects}
      selectedSubjectId={pickerModal.subjectId}
      dateValue={pickerModal.dateValue}
      remainingQuestionsMap={remainingQuestionsMap}
      colors={colors}
      onChangeSubject={(subjectId, examDate) =>
        setPickerModal(prev => ({
          ...prev,
          subjectId,
          dateValue: examDate || prev.dateValue,
        }))
      }
      onChangeDate={iso => setPickerModal(prev => ({ ...prev, dateValue: iso }))}
      onClose={() => setPickerModal(prev => ({ ...prev, open: false }))}
      onSave={handleSaveExamDate}
    />
  );

  // Mode 1: Focused inside Subject Detail
  if (focusedSubjectId) {
    const sub = subjects.find(s => s.id === focusedSubjectId);
    if (!sub) return null;
    const stat = subjectStatsMap[sub.id];

    if (!sub.examDate || stat.daysLeft === null) {
      return (
        <SpotlightCard
          colors={colors}
          accentColor={colors.primary}
          ambientCorner
          style={{ flex: 1 }}
          contentStyle={[styles.card, { flex: 1, justifyContent: 'space-between', minHeight: 152 }]}
        >
          <View style={styles.spaceBetween}>
            <View style={[styles.iconBox, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="calendar-outline" size={20} color={colors.primary} />
            </View>
            <HoverPillButton
              colors={colors}
              variant="primary"
              onPress={() => openDateModal(sub.id)}
              contentStyle={{ paddingHorizontal: 14, height: 34 }}
            >
              <Text style={styles.pillBtnText}>Đặt ngày thi</Text>
            </HoverPillButton>
          </View>
          <View style={{ gap: 3 }}>
            <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text }}>
              Chưa đặt ngày thi
            </Text>
            <Text style={{ fontSize: 12.5, color: colors.textMuted, lineHeight: 18 }}>
              Gắn ngày thi để tự động chia KPI số câu cần ôn mỗi ngày
            </Text>
          </View>
          {renderDateModal(true)}
        </SpotlightCard>
      );
    }

    const kpiDoneToday = stat.todayPracticedCount >= stat.dailyKpi && stat.dailyKpi > 0;
    const kpiPercent =
      stat.dailyKpi > 0
        ? Math.min(100, Math.round((stat.todayPracticedCount / stat.dailyKpi) * 100))
        : 100;

    return (
      <SpotlightCard
        colors={colors}
        accentColor={stat.daysLeft <= 2 && stat.daysLeft >= 0 ? colors.danger : colors.primary}
        ambientCorner
        style={{ flex: 1 }}
        contentStyle={[styles.card, { flex: 1, justifyContent: 'space-between', minHeight: 152 }]}
      >
        <View style={styles.spaceBetween}>
          <View
            style={[
              styles.badge,
              {
                backgroundColor:
                  stat.daysLeft < 0
                    ? colors.cardAlt
                    : stat.daysLeft <= 2
                    ? colors.dangerSoft
                    : colors.primarySoft,
              },
            ]}
          >
            <Text
              style={{
                fontSize: 12,
                fontWeight: '600',
                color:
                  stat.daysLeft < 0
                    ? colors.textMuted
                    : stat.daysLeft <= 2
                    ? colors.danger
                    : colors.primary,
              }}
            >
              {stat.daysLeft < 0
                ? 'Đã qua ngày thi'
                : stat.daysLeft === 0
                ? 'Hôm nay thi'
                : `Còn ${stat.daysLeft} ngày (${formatDateVi(sub.examDate)})`}
            </Text>
          </View>

          <BouncePressable onPress={() => openDateModal(sub.id, sub.examDate)}>
            <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>Đổi ngày</Text>
          </BouncePressable>
        </View>

        {stat.daysLeft >= 0 && stat.totalQuestions > 0 ? (
          <View style={{ gap: 10, marginTop: 10 }}>
            <View style={styles.spaceBetween}>
              <Text style={{ fontSize: 13, fontWeight: '500', color: colors.text }}>
                KPI hôm nay:{' '}
                <Text style={{ color: colors.primary, fontWeight: '700' }}>
                  {stat.todayPracticedCount}/{stat.dailyKpi} câu
                </Text>
              </Text>
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.success }}>
                {kpiPercent}%
              </Text>
            </View>
            <AnimatedProgressBar
              percent={kpiPercent}
              fillColor={colors.success}
              trackColor={colors.cardAlt}
              height={6}
            />
            <View style={[styles.spaceBetween, { marginTop: 2 }]}>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>
                Còn {stat.remainingCount}/{stat.totalQuestions} câu chưa thuộc
              </Text>
              <HoverPillButton
                colors={colors}
                variant="primary"
                onPress={() => handleLaunchKpiSession(sub)}
                contentStyle={[
                  { gap: 5, paddingHorizontal: 13, height: 32 },
                  kpiDoneToday && { backgroundColor: colors.success },
                ]}
              >
                <Ionicons name={kpiDoneToday ? 'checkmark' : 'play'} size={13} color="#FFF" />
                <Text style={styles.pillBtnText}>
                  {kpiDoneToday ? 'Ôn thêm' : `Ôn ${stat.dailyKpi} câu`}
                </Text>
              </HoverPillButton>
            </View>
          </View>
        ) : (
          <Text style={{ fontSize: 12.5, color: colors.textMuted, marginTop: 8 }}>
            {stat.totalQuestions === 0
              ? 'Thêm bộ đề vào môn này để hệ thống tự tính KPI.'
              : `Đã hoàn thành ${stat.masteredCount}/${stat.totalQuestions} câu hỏi.`}
          </Text>
        )}
        {renderDateModal(true)}
      </SpotlightCard>
    );
  }

  // Mode 2: Overview Dashboard
  if (subjects.length === 0) return null;

  const scheduledSubjects = subjects
    .filter(s => Boolean(s.examDate))
    .sort((a, b) => {
      const aDays = getDaysUntilExam(a.examDate!);
      const bDays = getDaysUntilExam(b.examDate!);
      const aPast = aDays < 0 ? 1 : 0;
      const bPast = bDays < 0 ? 1 : 0;
      if (aPast !== bPast) return aPast - bPast;
      return (a.examDate || '').localeCompare(b.examDate || '');
    });

  const cardWidth = isWideDesktop ? '23.8%' : isLargeTablet ? '31.8%' : isTablet ? '48.6%' : '100%';

  return (
    <View style={{ gap: 14 }}>
      <View style={styles.spaceBetween}>
        <Text style={[styles.sectionTitle, { color: colors.text }]}>
          Lịch thi & KPI ({scheduledSubjects.length})
        </Text>
        <HoverPillButton
          colors={colors}
          variant="subtle"
          onPress={() => openDateModal(subjects[0].id)}
          contentStyle={{ gap: 4, paddingHorizontal: 12, height: 32 }}
        >
          <Ionicons name="add" size={14} color={colors.primary} />
          <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.primary }}>
            Gắn ngày thi
          </Text>
        </HoverPillButton>
      </View>

      {scheduledSubjects.length === 0 ? (
        <SpotlightCard
          colors={colors}
          accentColor={colors.primary}
          ambientCorner
          contentStyle={styles.card}
        >
          <View style={styles.focusedRow}>
            <View style={[styles.iconBox, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="calendar-outline" size={20} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontSize: 14.5, fontWeight: '600', color: colors.text }}>
                Chưa có lịch thi nào
              </Text>
              <Text style={{ fontSize: 12.5, color: colors.textMuted, marginTop: 2 }}>
                Chọn ngày thi để tự động chia số câu hỏi cần ôn mỗi ngày
              </Text>
            </View>
            <HoverPillButton
              colors={colors}
              variant="subtle"
              onPress={() => openDateModal(subjects[0].id)}
              contentStyle={{ paddingHorizontal: 14, height: 34 }}
            >
              <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.primary }}>Đặt lịch</Text>
            </HoverPillButton>
          </View>
        </SpotlightCard>
      ) : (
        <View
          style={[
            styles.grid,
            isTablet && { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch' },
          ]}
        >
          {scheduledSubjects.map(sub => {
            const stat = subjectStatsMap[sub.id];
            const daysLeft = stat.daysLeft ?? 0;
            const isPast = daysLeft < 0;
            const isUrgent = daysLeft >= 0 && daysLeft <= 3;
            const kpiDoneToday = stat.todayPracticedCount >= stat.dailyKpi && stat.dailyKpi > 0;
            const kpiPercent =
              stat.dailyKpi > 0
                ? Math.min(100, Math.round((stat.todayPracticedCount / stat.dailyKpi) * 100))
                : 100;
            const overallPct =
              stat.totalQuestions > 0
                ? Math.round((stat.masteredCount / stat.totalQuestions) * 100)
                : 0;

            return (
              <SpotlightCard
                key={sub.id}
                colors={colors}
                accentColor={sub.color || colors.primary}
                ambientCorner
                style={{ width: cardWidth }}
                contentStyle={[styles.card, { flex: 1, justifyContent: 'space-between' }]}
              >
                <View>
                  <View style={styles.spaceBetween}>
                    <View style={[styles.rowCenter, { flex: 1 }]}>
                      <View style={[styles.dot, { backgroundColor: sub.color }]} />
                      <Text
                        style={{ fontSize: 15, fontWeight: '600', color: colors.text, flex: 1 }}
                        numberOfLines={1}
                      >
                        {sub.name}
                      </Text>
                    </View>
                    <View style={styles.rowCenter}>
                      <View
                        style={[
                          styles.badge,
                          {
                            backgroundColor: isPast
                              ? colors.cardAlt
                              : isUrgent
                              ? colors.dangerSoft
                              : colors.primarySoft,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: '600',
                            color: isPast
                              ? colors.textMuted
                              : isUrgent
                              ? colors.danger
                              : colors.primary,
                          }}
                        >
                          {isPast ? 'Đã thi' : daysLeft === 0 ? 'Hôm nay' : `Còn ${daysLeft} ngày`}
                        </Text>
                      </View>
                      <BouncePressable onPress={() => openDateModal(sub.id, sub.examDate)}>
                        <Ionicons name="create-outline" size={16} color={colors.textMuted} />
                      </BouncePressable>
                    </View>
                  </View>

                  <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 6 }}>
                    {formatDateVi(sub.examDate!)} · Đã thuộc {stat.masteredCount}/{stat.totalQuestions} câu
                  </Text>
                </View>

                {!isPast && stat.totalQuestions > 0 ? (
                  <View>
                    <View style={[styles.kpiBox, { backgroundColor: colors.cardAlt }]}>
                      <View style={styles.spaceBetween}>
                        <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary }}>
                          KPI hôm nay
                        </Text>
                        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>
                          {stat.todayPracticedCount} / {stat.dailyKpi} câu
                        </Text>
                      </View>
                      <AnimatedProgressBar
                        percent={kpiPercent}
                        fillColor={colors.success}
                        trackColor={colors.card}
                        height={6}
                      />
                    </View>

                    <HoverPillButton
                      colors={colors}
                      variant={kpiDoneToday ? 'subtle' : 'primary'}
                      onPress={() => handleLaunchKpiSession(sub)}
                      contentStyle={[
                        styles.fullBtn,
                        kpiDoneToday && { backgroundColor: colors.successSoft },
                      ]}
                    >
                      <Ionicons
                        name={kpiDoneToday ? 'checkmark-circle' : 'play'}
                        size={15}
                        color={kpiDoneToday ? colors.success : '#FFF'}
                      />
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: '600',
                          color: kpiDoneToday ? colors.success : '#FFF',
                        }}
                      >
                        {kpiDoneToday ? 'Hoàn thành KPI · Ôn thêm' : `Ôn ngay ${stat.dailyKpi} câu`}
                      </Text>
                    </HoverPillButton>
                  </View>
                ) : (
                  <View>
                    <View style={[styles.kpiBox, { backgroundColor: colors.cardAlt }]}>
                      <View style={styles.spaceBetween}>
                        <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary }}>
                          {isPast ? 'Mức độ hoàn thành' : 'Chưa có câu hỏi'}
                        </Text>
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: '700',
                            color: overallPct >= 80 ? colors.success : colors.textSecondary,
                          }}
                        >
                          {overallPct}%
                        </Text>
                      </View>
                      <AnimatedProgressBar
                        percent={overallPct}
                        fillColor={overallPct >= 80 ? colors.success : sub.color || colors.primary}
                        trackColor={colors.card}
                        height={6}
                      />
                    </View>

                    <HoverPillButton
                      colors={colors}
                      variant="subtle"
                      onPress={() =>
                        stat.totalQuestions > 0
                          ? handleLaunchKpiSession(sub)
                          : openDateModal(sub.id, sub.examDate)
                      }
                      contentStyle={styles.fullBtn}
                    >
                      <Ionicons
                        name={stat.totalQuestions > 0 ? 'refresh-outline' : 'calendar-outline'}
                        size={15}
                        color={colors.textSecondary}
                      />
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: '600',
                          color: colors.textSecondary,
                        }}
                      >
                        {stat.totalQuestions > 0 ? 'Ôn tập lại' : 'Cập nhật lịch thi'}
                      </Text>
                    </HoverPillButton>
                  </View>
                )}
              </SpotlightCard>
            );
          })}
        </View>
      )}

      {renderDateModal(false)}
    </View>
  );
}

const styles = StyleSheet.create({
  sectionTitle: { fontSize: 20, fontWeight: '600', letterSpacing: -0.4 },
  card: { borderRadius: 24, padding: 18 },
  focusedRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  iconBox: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  rowCenter: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  spaceBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  badge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  pillBtnText: { color: '#FFF', fontSize: 12, fontWeight: '600' },
  grid: { gap: 14 },
  kpiBox: { borderRadius: 16, padding: 12, gap: 8, marginTop: 12 },
  fullBtn: {
    marginTop: 12,
    height: 38,
    gap: 6,
  },

  // Redesigned Frosted Schedule Modal
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 18 },
  absFill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  modalCard: { width: '100%', maxWidth: 420, borderRadius: 28, padding: 20, gap: 15 },
  modalLabel: { fontSize: 12, fontWeight: '600' },
  previewBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 18,
  },
  previewIconBox: {
    width: 42,
    height: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  daysPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  subjectPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 13,
    height: 34,
    borderRadius: 999,
  },
  presetRow: {
    flexDirection: 'row',
    gap: 8,
  },
  presetChip: {
    flex: 1,
    height: 34,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendarBox: {
    borderRadius: 20,
    padding: 14,
    gap: 10,
  },
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  calNavBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calRow: {
    flexDirection: 'row',
  },
  calGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 4,
  },
  calCell: {
    width: '14.2857%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  calDayCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
