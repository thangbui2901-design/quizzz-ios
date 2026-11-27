import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Pressable,
  ScrollView,
  TextInput,
  Modal,
  Image,
  Platform,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ExamSession,
  Subject,
  Quiz,
  Question,
  QuizAttempt,
  MatchingPair,
} from '../types';
import {
  AppColors,
  QUICK_TAGS,
  TYPO,
  hexToRgba,
  softShadow,
  useResponsive,
} from '../theme/theme';
import {
  evaluateQuestionAnswer,
  generateId,
  shuffleArray,
  formatDuration,
} from '../utils/parser';
import { MathText } from '../components/MathText';
import { ScreenTransition, AnimatedProgressBar } from '../components/AnimatedPrimitives';
import { SpotlightCard, HoverPillButton } from '../components/LuxuryPrimitives';
import { haptics } from '../utils/haptics';

interface ExamPlayerScreenProps {
  session: ExamSession;
  subject?: Subject;
  autoNextDefault: boolean;
  autoNextSeconds?: number;
  examFontSize?: number;
  colors: AppColors;
  onExit: () => void;
  onUpdateQuizMeta: (quiz: Quiz) => void;
  onComplete: (attempt: QuizAttempt) => void;
}

const WEB_INPUT_CLEAN =
  Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as object) : undefined;

export function ExamPlayerScreen({
  session,
  subject,
  autoNextDefault,
  autoNextSeconds = 2,
  examFontSize = 16,
  colors,
  onExit,
  onUpdateQuizMeta,
  onComplete,
}: ExamPlayerScreenProps) {
  const insets = useSafeAreaInsets();
  const { isTablet } = useResponsive();
  const { quiz, mode, questions } = session;

  const [currentIndex, setCurrentIndex] = useState(0);
  const [slideDir, setSlideDir] = useState<'left' | 'right'>('left');
  const [autoNext, setAutoNext] = useState(autoNextDefault);
  const [autoNextPending, setAutoNextPending] = useState(false);
  const autoNextTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [paletteOpen, setPaletteOpen] = useState(false);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);

  const [passageExpanded, setPassageExpanded] = useState(true);
  const [hideOptionsMode, setHideOptionsMode] = useState(false);
  const [revealedQuestions, setRevealedQuestions] = useState<Record<string, boolean>>({});

  const [answers, setAnswers] = useState<Record<string, string | null>>({});
  const [lockedPractice, setLockedPractice] = useState<Record<string, boolean>>({});
  const [eliminatedMap, setEliminatedMap] = useState<Record<string, Record<string, boolean>>>({});

  const [draftBlanks, setDraftBlanks] = useState<Record<string, string[]>>({});
  const [draftMatches, setDraftMatches] = useState<Record<string, Record<string, string>>>({});
  const [activeMatchLeftId, setActiveMatchLeftId] = useState<string | null>(null);

  const [bookmarkedIds, setBookmarkedIds] = useState<Record<string, boolean>>(() => {
    const m: Record<string, boolean> = {};
    quiz.questions.forEach(q => {
      if (q.bookmarked) m[q.id] = true;
    });
    return m;
  });
  const [revisionIds, setRevisionIds] = useState<Record<string, boolean>>(() => {
    const m: Record<string, boolean> = {};
    quiz.questions.forEach(q => {
      if (q.savedForRevision) m[q.id] = true;
    });
    return m;
  });
  const [notesMap, setNotesMap] = useState<Record<string, string>>(() => {
    const m: Record<string, string> = {};
    quiz.questions.forEach(q => {
      if (q.personalNote) m[q.id] = q.personalNote;
    });
    return m;
  });
  const [tagsMap, setTagsMap] = useState<Record<string, string[]>>(() => {
    const m: Record<string, string[]> = {};
    quiz.questions.forEach(q => {
      if (q.tags) m[q.id] = q.tags;
    });
    return m;
  });
  const [noteBoxOpen, setNoteBoxOpen] = useState(false);
  const [paletteFilter, setPaletteFilter] = useState<'all' | 'unanswered' | 'bookmarked'>('all');

  const questionTimesRef = useRef<Record<string, number>>({});
  const questionEnteredAtRef = useRef<number>(Date.now());
  const startTimeRef = useRef<number>(Date.now());
  const submittedRef = useRef(false);

  const totalSeconds = quiz.timeLimitMinutes > 0 ? quiz.timeLimitMinutes * 60 : 0;
  const [remainingSeconds, setRemainingSeconds] = useState(totalSeconds);

  const currentQ = questions[currentIndex];
  const activeQType = currentQ.type || 'multiple_choice';
  const accent = subject?.color || colors.primary;

  const currentPassage = useMemo(() => {
    if (!currentQ.passageId || !quiz.passages) return undefined;
    return quiz.passages.find(p => p.id === currentQ.passageId);
  }, [currentQ.passageId, quiz.passages]);

  const shuffledRightMatches = useMemo(() => {
    const map: Record<string, MatchingPair[]> = {};
    questions.forEach(q => {
      if ((q.type || 'multiple_choice') === 'matching' && q.matchingPairs) {
        map[q.id] = shuffleArray(q.matchingPairs);
      }
    });
    return map;
  }, [questions]);

  const cancelAutoNext = () => {
    if (autoNextTimerRef.current) {
      clearTimeout(autoNextTimerRef.current);
      autoNextTimerRef.current = null;
    }
    setAutoNextPending(false);
  };

  useEffect(() => {
    return () => cancelAutoNext();
  }, []);

  const recordCurrentQuestionTime = () => {
    const q = questions[currentIndex];
    if (!q) return;
    const elapsedSec = Math.round((Date.now() - questionEnteredAtRef.current) / 1000);
    questionTimesRef.current[q.id] = (questionTimesRef.current[q.id] || 0) + elapsedSec;
    questionEnteredAtRef.current = Date.now();
  };

  const navigateTo = (targetIndex: number) => {
    cancelAutoNext();
    if (targetIndex < 0 || targetIndex >= questions.length || targetIndex === currentIndex) return;
    recordCurrentQuestionTime();
    setActiveMatchLeftId(null);
    setNoteBoxOpen(false);
    setSlideDir(targetIndex > currentIndex ? 'left' : 'right');
    haptics.playSlide();
    setCurrentIndex(targetIndex);
  };

  const scheduleAutoAdvance = (fromIdx: number) => {
    cancelAutoNext();
    if (!autoNext || fromIdx >= questions.length - 1) return;
    setAutoNextPending(true);
    autoNextTimerRef.current = setTimeout(() => {
      setAutoNextPending(false);
      autoNextTimerRef.current = null;
      navigateTo(fromIdx + 1);
    }, Math.max(800, autoNextSeconds * 1000));
  };

  const finalizeSubmit = () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitModalOpen(false);
    setExitModalOpen(false);
    cancelAutoNext();
    recordCurrentQuestionTime();

    let correctCount = 0;
    let wrongCount = 0;
    let skippedCount = 0;

    questions.forEach(q => {
      const ans = answers[q.id];
      if (ans === undefined || ans === null || ans === '') {
        skippedCount++;
      } else if (evaluateQuestionAnswer(q, ans)) {
        correctCount++;
      } else {
        wrongCount++;
      }
    });

    const total = questions.length;
    const accuracyPercent = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    const scoreTenScale = total > 0 ? Number(((correctCount / total) * 10).toFixed(2)) : 0;
    const durationSeconds = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));

    const attempt: QuizAttempt = {
      id: generateId(),
      quizId: quiz.id,
      quizTitle: quiz.title,
      subjectId: quiz.subjectId,
      mode,
      totalQuestions: total,
      correctCount,
      wrongCount,
      skippedCount,
      scoreTenScale,
      accuracyPercent,
      durationSeconds,
      answers,
      questionTimes: { ...questionTimesRef.current },
      bookmarkedIds: Object.keys(bookmarkedIds).filter(id => bookmarkedIds[id]),
      revisionIds: Object.keys(revisionIds).filter(id => revisionIds[id]),
      createdAt: Date.now(),
    };

    haptics.playFinish();
    onComplete(attempt);
  };

  // Countdown timer for exam mode
  useEffect(() => {
    if (mode !== 'exam' || totalSeconds <= 0) return;
    const interval = setInterval(() => {
      setRemainingSeconds(prev => {
        if (prev <= 1) {
          clearInterval(interval);
          finalizeSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [mode, totalSeconds]);

  const syncQuestionMeta = (qId: string, patch: Partial<Question>) => {
    const updatedQuestions = quiz.questions.map(q => (q.id === qId ? { ...q, ...patch } : q));
    onUpdateQuizMeta({ ...quiz, questions: updatedQuestions });
  };

  const toggleBookmark = (qId: string) => {
    haptics.playSelect();
    const nextVal = !bookmarkedIds[qId];
    setBookmarkedIds(prev => ({ ...prev, [qId]: nextVal }));
    syncQuestionMeta(qId, { bookmarked: nextVal });
  };

  const toggleRevision = (qId: string) => {
    haptics.playSelect();
    const nextVal = !revisionIds[qId];
    setRevisionIds(prev => ({ ...prev, [qId]: nextVal }));
    syncQuestionMeta(qId, { savedForRevision: nextVal });
  };

  const toggleTag = (qId: string, tag: string) => {
    haptics.playSelect();
    const prev = tagsMap[qId] || [];
    const next = prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag];
    setTagsMap(m => ({ ...m, [qId]: next }));
    syncQuestionMeta(qId, { tags: next });
  };

  const handleSaveNote = (qId: string, note: string) => {
    setNotesMap(m => ({ ...m, [qId]: note }));
    syncQuestionMeta(qId, { personalNote: note });
  };

  const handleSelectOption = (optionId: string) => {
    if (mode === 'practice' && lockedPractice[currentQ.id]) return;

    const nextAnswers = { ...answers, [currentQ.id]: optionId };
    setAnswers(nextAnswers);

    if (mode === 'practice') {
      setLockedPractice(prev => ({ ...prev, [currentQ.id]: true }));
      const isRight = evaluateQuestionAnswer(currentQ, optionId);
      if (isRight) {
        haptics.playCorrect();
        scheduleAutoAdvance(currentIndex);
      } else {
        haptics.playWrong();
      }
    } else {
      haptics.playSelect();
      scheduleAutoAdvance(currentIndex);
    }
  };

  const handleToggleEliminate = (optionId: string) => {
    haptics.playSelect();
    setEliminatedMap(prev => ({
      ...prev,
      [currentQ.id]: {
        ...(prev[currentQ.id] || {}),
        [optionId]: !prev[currentQ.id]?.[optionId],
      },
    }));
  };

  const handleConfirmBlanks = () => {
    const vals = draftBlanks[currentQ.id] || (currentQ.blankAnswers || ['']).map(() => '');
    const serialized = JSON.stringify(vals);
    setAnswers(prev => ({ ...prev, [currentQ.id]: serialized }));
    if (mode === 'practice') {
      setLockedPractice(prev => ({ ...prev, [currentQ.id]: true }));
      if (evaluateQuestionAnswer(currentQ, serialized)) {
        haptics.playCorrect();
        scheduleAutoAdvance(currentIndex);
      } else {
        haptics.playWrong();
      }
    } else {
      haptics.playSelect();
    }
  };

  const handlePickRightMatch = (rightPairId: string) => {
    if (!activeMatchLeftId) return;
    if (mode === 'practice' && lockedPractice[currentQ.id]) return;

    const currentMap = { ...(draftMatches[currentQ.id] || {}) };
    currentMap[activeMatchLeftId] = rightPairId;
    setDraftMatches(prev => ({ ...prev, [currentQ.id]: currentMap }));
    setActiveMatchLeftId(null);

    const serialized = JSON.stringify(currentMap);
    setAnswers(prev => ({ ...prev, [currentQ.id]: serialized }));
    haptics.playSelect();
  };

  const handleCheckMatching = () => {
    const currentMap = draftMatches[currentQ.id] || {};
    const serialized = JSON.stringify(currentMap);
    setAnswers(prev => ({ ...prev, [currentQ.id]: serialized }));
    setLockedPractice(prev => ({ ...prev, [currentQ.id]: true }));
    if (evaluateQuestionAnswer(currentQ, serialized)) {
      haptics.playCorrect();
      scheduleAutoAdvance(currentIndex);
    } else {
      haptics.playWrong();
    }
  };

  const answeredCount = Object.keys(answers).filter(
    k => answers[k] !== null && answers[k] !== ''
  ).length;
  const practiceCorrectCount = useMemo(() => {
    if (mode !== 'practice') return 0;
    return questions.filter(q => lockedPractice[q.id] && evaluateQuestionAnswer(q, answers[q.id]))
      .length;
  }, [mode, questions, lockedPractice, answers]);
  const practiceWrongCount = useMemo(() => {
    if (mode !== 'practice') return 0;
    return questions.filter(q => lockedPractice[q.id] && !evaluateQuestionAnswer(q, answers[q.id]))
      .length;
  }, [mode, questions, lockedPractice, answers]);

  const progressPct =
    questions.length > 0 ? Math.round((answeredCount / questions.length) * 100) : 0;
  const isPracticeLocked = mode === 'practice' && Boolean(lockedPractice[currentQ.id]);
  const isCurrentCorrect = isPracticeLocked && evaluateQuestionAnswer(currentQ, answers[currentQ.id]);
  const optionsHiddenNow =
    hideOptionsMode && !revealedQuestions[currentQ.id] && !isPracticeLocked;

  // Use 2x2 Bento option cards when all options are concise on iPad/Web
  const useTwoColOptions = useMemo(() => {
    if (!isTablet || activeQType !== 'multiple_choice' || currentQ.options.length !== 4) {
      return false;
    }
    return currentQ.options.every(o => o.text.trim().length <= 54 && !o.text.includes('\n'));
  }, [isTablet, activeQType, currentQ.options]);

  // Fixed Cross-Platform Exit & Submit handlers (work 100% on Web, iPadOS & iOS!)
  const handlePressExit = () => {
    haptics.playSlide();
    cancelAutoNext();
    if (answeredCount === 0) {
      onExit();
      return;
    }
    setExitModalOpen(true);
  };

  const handlePressSubmit = () => {
    haptics.playSelect();
    cancelAutoNext();
    setSubmitModalOpen(true);
  };

  // Keyboard shortcuts on Web / iPad Hardware Keyboard
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === 'Escape') {
        e.preventDefault();
        if (submitModalOpen) setSubmitModalOpen(false);
        else if (exitModalOpen) setExitModalOpen(false);
        else if (paletteOpen) setPaletteOpen(false);
        else handlePressExit();
        return;
      }
      if (exitModalOpen || submitModalOpen || paletteOpen) return;

      if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (currentIndex < questions.length - 1) navigateTo(currentIndex + 1);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (currentIndex > 0) navigateTo(currentIndex - 1);
      } else if (
        (activeQType === 'multiple_choice' || activeQType === 'true_false') &&
        !optionsHiddenNow
      ) {
        const lower = e.key.toLowerCase();
        const keyMap: Record<string, number> = {
          '1': 0,
          a: 0,
          '2': 1,
          b: 1,
          '3': 2,
          c: 2,
          '4': 3,
          d: 3,
        };
        if (lower in keyMap && currentQ.options[keyMap[lower]]) {
          e.preventDefault();
          handleSelectOption(currentQ.options[keyMap[lower]].id);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    currentIndex,
    questions.length,
    activeQType,
    optionsHiddenNow,
    currentQ,
    exitModalOpen,
    submitModalOpen,
    paletteOpen,
    answeredCount,
    answers,
    lockedPractice,
  ]);

  const webModalBlur: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(10px) saturate(135%)',
          WebkitBackdropFilter: 'blur(10px) saturate(135%)',
        } as unknown as ViewStyle)
      : undefined;

  const modalBackdropColor =
    Platform.OS === 'web'
      ? hexToRgba(colors.bg, colors.isDark ? 0.40 : 0.26)
      : hexToRgba(colors.bg, colors.isDark ? 0.26 : 0.16);

  const renderPaletteContent = () => {
    const indices = questions
      .map((q, idx) => ({ q, idx }))
      .filter(({ q }) => {
        if (paletteFilter === 'bookmarked') return Boolean(bookmarkedIds[q.id]);
        if (paletteFilter === 'unanswered') return !answers[q.id];
        return true;
      });

    return (
      <View style={{ flex: 1, gap: 12 }}>
        {/* Live Mini Stats Strip */}
        <View style={styles.paletteStatsRow}>
          {mode === 'practice' ? (
            <>
              <View style={[styles.paletteStatChip, { backgroundColor: colors.successSoft }]}>
                <Ionicons name="checkmark-circle" size={13} color={colors.success} />
                <Text style={{ fontSize: 11.5, fontWeight: '600', color: colors.success }}>
                  {practiceCorrectCount} đúng
                </Text>
              </View>
              <View style={[styles.paletteStatChip, { backgroundColor: colors.dangerSoft }]}>
                <Ionicons name="close-circle" size={13} color={colors.danger} />
                <Text style={{ fontSize: 11.5, fontWeight: '600', color: colors.danger }}>
                  {practiceWrongCount} sai
                </Text>
              </View>
            </>
          ) : (
            <>
              <View style={[styles.paletteStatChip, { backgroundColor: colors.primarySoft }]}>
                <Text style={{ fontSize: 11.5, fontWeight: '600', color: colors.primary }}>
                  Đã làm {answeredCount}
                </Text>
              </View>
              <View style={[styles.paletteStatChip, { backgroundColor: colors.cardAlt }]}>
                <Text style={{ fontSize: 11.5, fontWeight: '600', color: colors.textMuted }}>
                  Còn {questions.length - answeredCount}
                </Text>
              </View>
            </>
          )}
        </View>

        {/* Rounded Filter Segment */}
        <View style={[styles.paletteFilterTrack, { backgroundColor: colors.cardAlt }]}>
          {[
            { id: 'all' as const, label: 'Tất cả' },
            { id: 'unanswered' as const, label: 'Chưa làm' },
            { id: 'bookmarked' as const, label: 'Lưu' },
          ].map(f => {
            const active = paletteFilter === f.id;
            return (
              <Pressable
                key={f.id}
                onPress={() => {
                  haptics.playSelect();
                  setPaletteFilter(f.id);
                }}
                style={[
                  styles.paletteFilterBtn,
                  active && { backgroundColor: colors.card },
                  Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
                ]}
              >
                <Text
                  style={{
                    fontSize: 11.5,
                    fontWeight: active ? '600' : '500',
                    color: active ? colors.text : colors.textMuted,
                  }}
                >
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Crisp Number Grid */}
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.paletteGrid}>
          {indices.map(({ q, idx }) => {
            const ans = answers[q.id];
            const locked = mode === 'practice' && lockedPractice[q.id];
            const right = locked && evaluateQuestionAnswer(q, ans);
            const isCurrent = idx === currentIndex;
            const marked = bookmarkedIds[q.id];

            let bg = colors.cardAlt;
            let txt = colors.textSecondary;
            if (isCurrent) {
              bg = colors.primary;
              txt = '#FFFFFF';
            } else if (locked) {
              bg = right ? colors.successSoft : colors.dangerSoft;
              txt = right ? colors.success : colors.danger;
            } else if (ans) {
              bg = colors.primarySoft;
              txt = colors.primary;
            }

            return (
              <Pressable
                key={q.id}
                onPress={() => {
                  navigateTo(idx);
                  setPaletteOpen(false);
                }}
                style={state => {
                  const hovered = Boolean((state as { hovered?: boolean }).hovered);
                  return [
                    styles.paletteCell,
                    {
                      backgroundColor: bg,
                      transform: [{ scale: hovered ? 1.07 : 1 }],
                    },
                    Platform.OS === 'web'
                      ? ({ cursor: 'pointer', transition: 'transform 130ms ease' } as unknown as ViewStyle)
                      : undefined,
                  ];
                }}
              >
                <Text
                  style={{
                    fontSize: 12.5,
                    fontWeight: isCurrent ? '700' : '600',
                    color: txt,
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {idx + 1}
                </Text>
                {marked && <View style={[styles.bookmarkDot, { backgroundColor: colors.warning }]} />}
              </Pressable>
            );
          })}
        </ScrollView>

        {isTablet && Platform.OS === 'web' && (
          <Text style={{ fontSize: 11, color: colors.textMuted, textAlign: 'center' }}>
            Phím A–D chọn · ← → chuyển câu
          </Text>
        )}
      </View>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.bg, paddingTop: insets.top }]}>
      {/* Floating 3-Zone Studio Top Header */}
      <View style={styles.topBarOuter}>
        <View style={styles.topBarInner}>
          {/* Left: Working Rounded Close Pill + Quiz Title */}
          <View style={styles.topLeft}>
            <HoverPillButton
              colors={colors}
              variant="glass"
              onPress={handlePressExit}
              contentStyle={styles.closeBtnCircle}
            >
              <Ionicons name="close" size={18} color={colors.text} />
            </HoverPillButton>

            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ fontSize: 14.5, fontWeight: '600', color: colors.text }} numberOfLines={1}>
                {quiz.title}
              </Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <View style={[styles.modeDot, { backgroundColor: accent }]} />
                <Text style={{ fontSize: 11.5, color: colors.textMuted }} numberOfLines={1}>
                  {subject?.name || 'Ôn thi'} · {mode === 'practice' ? 'Luyện tập' : 'Thi thử'}
                </Text>
              </View>
            </View>
          </View>

          {/* Center: Live Progress Strip (iPad / Web) */}
          {isTablet && (
            <View style={styles.topCenterProgress}>
              <View style={styles.spaceBetween}>
                <Text style={{ fontSize: 11.5, fontWeight: '600', color: colors.textSecondary }}>
                  Tiến độ · {answeredCount}/{questions.length} câu
                </Text>
                <Text
                  style={{
                    fontSize: 11.5,
                    fontWeight: '700',
                    color: colors.primary,
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {progressPct}%
                </Text>
              </View>
              <AnimatedProgressBar
                percent={progressPct}
                fillColor={colors.primary}
                trackColor={colors.cardAlt}
                height={5}
              />
            </View>
          )}

          {/* Right: Countdown Timer + Submit Primary Pill */}
          <View style={styles.topRight}>
            {mode === 'exam' && totalSeconds > 0 && (
              <View
                style={[
                  styles.timerPill,
                  {
                    backgroundColor:
                      remainingSeconds < 120 ? colors.dangerSoft : colors.card,
                  },
                ]}
              >
                <Ionicons
                  name="time-outline"
                  size={15}
                  color={remainingSeconds < 120 ? colors.danger : colors.primary}
                />
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: '700',
                    color: remainingSeconds < 120 ? colors.danger : colors.text,
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {formatDuration(remainingSeconds)}
                </Text>
              </View>
            )}

            <HoverPillButton
              colors={colors}
              variant="primary"
              onPress={handlePressSubmit}
              contentStyle={styles.submitPillBtn}
            >
              <Ionicons name="checkmark-done" size={16} color="#FFFFFF" />
              <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '600' }}>Nộp bài</Text>
            </HoverPillButton>
          </View>
        </View>

        {/* Compact Mobile Progress Bar */}
        {!isTablet && (
          <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
            <AnimatedProgressBar
              percent={progressPct}
              fillColor={colors.primary}
              trackColor={colors.cardAlt}
              height={4}
            />
          </View>
        )}
      </View>

      {/* Main Split Workspace */}
      <View
        style={[
          styles.workspaceShell,
          {
            flexDirection: isTablet ? 'row' : 'column',
            paddingHorizontal: isTablet ? 24 : 14,
            paddingBottom: Math.max(insets.bottom + 14, 18),
          },
        ]}
      >
        {/* Left Focus Stage */}
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.stageScroll}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.stageColumn}>
            {/* Attached Passage Card */}
            {currentPassage && (
              <SpotlightCard
                colors={colors}
                accentColor={accent}
                hoverLift={false}
                contentStyle={styles.passageCard}
              >
                <Pressable
                  onPress={() => setPassageExpanded(v => !v)}
                  style={[
                    styles.spaceBetween,
                    Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Ionicons name="book-outline" size={16} color={colors.primary} />
                    <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>
                      {currentPassage.title}
                    </Text>
                  </View>
                  <Ionicons
                    name={passageExpanded ? 'chevron-up' : 'chevron-down'}
                    size={16}
                    color={colors.textMuted}
                  />
                </Pressable>
                {passageExpanded && (
                  <Text
                    style={{
                      fontSize: 14,
                      lineHeight: 22,
                      color: colors.textSecondary,
                      marginTop: 10,
                    }}
                  >
                    {currentPassage.content}
                  </Text>
                )}
              </SpotlightCard>
            )}

            {/* Animated Question Stage */}
            <ScreenTransition
              transitionKey={`q-${currentQ.id}-${currentIndex}`}
              direction={slideDir}
              style={{ flex: undefined }}
            >
              <View style={{ gap: 16 }}>
                {/* HERO QUESTION PROMPT CARD */}
                <SpotlightCard
                  colors={colors}
                  accentColor={accent}
                  ambientCorner
                  hoverLift={false}
                  borderRadius={24}
                  contentStyle={styles.questionHeroCard}
                >
                  {/* Clean In-Card Micro Toolbar */}
                  <View style={styles.spaceBetween}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <View style={[styles.qNumBadge, { backgroundColor: colors.primarySoft }]}>
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: '700',
                            color: colors.primary,
                            fontVariant: ['tabular-nums'],
                          }}
                        >
                          CÂU {String(currentIndex + 1).padStart(2, '0')} / {questions.length}
                        </Text>
                      </View>

                      {autoNextPending && (
                        <HoverPillButton
                          colors={colors}
                          variant="subtle"
                          onPress={cancelAutoNext}
                          contentStyle={[
                            styles.microPill,
                            { backgroundColor: colors.warningSoft },
                          ]}
                        >
                          <Ionicons name="time-outline" size={12} color={colors.warning} />
                          <Text style={{ fontSize: 11.5, fontWeight: '600', color: colors.warning }}>
                            Tự chuyển... (Hủy)
                          </Text>
                        </HoverPillButton>
                      )}
                    </View>

                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <HoverPillButton
                        colors={colors}
                        variant="subtle"
                        onPress={() => {
                          setAutoNext(v => !v);
                          if (autoNext) cancelAutoNext();
                        }}
                        contentStyle={[
                          styles.microPill,
                          autoNext && { backgroundColor: colors.primarySoft },
                        ]}
                      >
                        <Ionicons
                          name="flash"
                          size={12}
                          color={autoNext ? colors.primary : colors.textMuted}
                        />
                        <Text
                          style={{
                            fontSize: 11.5,
                            fontWeight: '600',
                            color: autoNext ? colors.primary : colors.textMuted,
                          }}
                        >
                          Auto
                        </Text>
                      </HoverPillButton>

                      <HoverPillButton
                        colors={colors}
                        variant="subtle"
                        onPress={() => setHideOptionsMode(v => !v)}
                        contentStyle={[
                          styles.microPill,
                          hideOptionsMode && { backgroundColor: colors.infoSoft },
                        ]}
                      >
                        <Ionicons
                          name={hideOptionsMode ? 'eye-off-outline' : 'eye-outline'}
                          size={13}
                          color={hideOptionsMode ? colors.info : colors.textMuted}
                        />
                        {isTablet && (
                          <Text
                            style={{
                              fontSize: 11.5,
                              fontWeight: '600',
                              color: hideOptionsMode ? colors.info : colors.textMuted,
                            }}
                          >
                            Che Đ/A
                          </Text>
                        )}
                      </HoverPillButton>

                      <HoverPillButton
                        colors={colors}
                        variant="subtle"
                        onPress={() => toggleBookmark(currentQ.id)}
                        contentStyle={[
                          styles.microIconBtn,
                          bookmarkedIds[currentQ.id] && { backgroundColor: colors.warningSoft },
                        ]}
                      >
                        <Ionicons
                          name={bookmarkedIds[currentQ.id] ? 'bookmark' : 'bookmark-outline'}
                          size={15}
                          color={bookmarkedIds[currentQ.id] ? colors.warning : colors.textMuted}
                        />
                      </HoverPillButton>

                      <HoverPillButton
                        colors={colors}
                        variant="subtle"
                        onPress={() => toggleRevision(currentQ.id)}
                        contentStyle={[
                          styles.microIconBtn,
                          revisionIds[currentQ.id] && { backgroundColor: colors.dangerSoft },
                        ]}
                      >
                        <Ionicons
                          name={revisionIds[currentQ.id] ? 'flag' : 'flag-outline'}
                          size={15}
                          color={revisionIds[currentQ.id] ? colors.danger : colors.textMuted}
                        />
                      </HoverPillButton>
                    </View>
                  </View>

                  {/* Editorial Question Stem */}
                  <MathText
                    text={currentQ.content}
                    colors={colors}
                    style={{
                      fontSize: examFontSize + (isTablet ? 3 : 1),
                      fontWeight: '600',
                      lineHeight: Math.round((examFontSize + (isTablet ? 3 : 1)) * 1.5),
                      color: colors.text,
                      letterSpacing: -0.2,
                    }}
                  />

                  {currentQ.imageUrl && (
                    <Image
                      source={{ uri: currentQ.imageUrl }}
                      style={styles.qImage}
                      resizeMode="contain"
                    />
                  )}
                </SpotlightCard>

                {/* ANSWER OPTIONS AREA */}
                {optionsHiddenNow ? (
                  <SpotlightCard
                    colors={colors}
                    accentColor={colors.info}
                    onPress={() =>
                      setRevealedQuestions(prev => ({ ...prev, [currentQ.id]: true }))
                    }
                    contentStyle={styles.revealCard}
                  >
                    <View style={[styles.revealIconBox, { backgroundColor: colors.infoSoft }]}>
                      <Ionicons name="eye-outline" size={22} color={colors.info} />
                    </View>
                    <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text }}>
                      Chế độ tự nhớ lại đang bật
                    </Text>
                    <Text style={{ fontSize: 12.5, color: colors.textMuted }}>
                      Tự nghĩ đáp án trong đầu rồi chạm vào đây để hiện các phương án
                    </Text>
                  </SpotlightCard>
                ) : (
                  <>
                    {/* MULTIPLE CHOICE / TRUE-FALSE */}
                    {(activeQType === 'multiple_choice' || activeQType === 'true_false') && (
                      <View
                        style={[
                          styles.optionsWrap,
                          useTwoColOptions && { flexDirection: 'row', flexWrap: 'wrap' },
                        ]}
                      >
                        {currentQ.options.map(opt => {
                          const selected = answers[currentQ.id] === opt.id;
                          const isCorrectOpt = opt.id === currentQ.correctOptionId;
                          const eliminated = Boolean(eliminatedMap[currentQ.id]?.[opt.id]);

                          let optAccent = accent;
                          let cardTint: string | undefined;
                          let borderColor = 'transparent';
                          let badgeBg = colors.cardAlt;
                          let badgeTxt = colors.text;

                          if (isPracticeLocked) {
                            if (isCorrectOpt) {
                              optAccent = colors.success;
                              cardTint = colors.successSoft;
                              borderColor = colors.success;
                              badgeBg = colors.success;
                              badgeTxt = '#FFFFFF';
                            } else if (selected && !isCorrectOpt) {
                              optAccent = colors.danger;
                              cardTint = colors.dangerSoft;
                              borderColor = colors.danger;
                              badgeBg = colors.danger;
                              badgeTxt = '#FFFFFF';
                            }
                          } else if (selected) {
                            optAccent = colors.primary;
                            cardTint = colors.primarySoft;
                            borderColor = colors.primary;
                            badgeBg = colors.primary;
                            badgeTxt = '#FFFFFF';
                          }

                          return (
                            <SpotlightCard
                              key={opt.id}
                              colors={colors}
                              accentColor={optAccent}
                              onPress={() => handleSelectOption(opt.id)}
                              borderRadius={18}
                              hoverLift={!isPracticeLocked}
                              style={{
                                width: useTwoColOptions ? '48.9%' : '100%',
                                opacity: eliminated && !isPracticeLocked ? 0.38 : 1,
                              }}
                              contentStyle={[
                                styles.optionCard,
                                cardTint ? { backgroundColor: cardTint } : undefined,
                                borderColor !== 'transparent'
                                  ? { borderWidth: 1.5, borderColor }
                                  : undefined,
                              ]}
                            >
                              <View style={[styles.optKey, { backgroundColor: badgeBg }]}>
                                <Text style={{ fontSize: 13, fontWeight: '700', color: badgeTxt }}>
                                  {opt.id.length <= 2 ? opt.id : opt.id[0]}
                                </Text>
                              </View>

                              <View style={{ flex: 1 }}>
                                <MathText
                                  text={opt.text}
                                  colors={colors}
                                  style={{
                                    fontSize: Math.max(14, examFontSize - 1 + (isTablet ? 1 : 0)),
                                    fontWeight: selected || (isPracticeLocked && isCorrectOpt) ? '600' : '400',
                                    lineHeight: Math.round(
                                      Math.max(14, examFontSize - 1 + (isTablet ? 1 : 0)) * 1.45
                                    ),
                                    color: colors.text,
                                    textDecorationLine:
                                      eliminated && !isPracticeLocked ? 'line-through' : 'none',
                                  }}
                                />
                              </View>

                              {!isPracticeLocked && (
                                <TouchableOpacity
                                  hitSlop={10}
                                  onPress={() => handleToggleEliminate(opt.id)}
                                  style={styles.elimBtn}
                                >
                                  <Ionicons
                                    name={eliminated ? 'refresh-outline' : 'remove-circle-outline'}
                                    size={17}
                                    color={colors.textMuted}
                                  />
                                </TouchableOpacity>
                              )}

                              {isPracticeLocked && isCorrectOpt && (
                                <Ionicons name="checkmark-circle" size={22} color={colors.success} />
                              )}
                              {isPracticeLocked && selected && !isCorrectOpt && (
                                <Ionicons name="close-circle" size={22} color={colors.danger} />
                              )}
                            </SpotlightCard>
                          );
                        })}
                      </View>
                    )}

                    {/* FILL BLANK */}
                    {activeQType === 'fill_blank' && (
                      <SpotlightCard
                        colors={colors}
                        accentColor={colors.primary}
                        hoverLift={false}
                        contentStyle={styles.altAnswerCard}
                      >
                        {(currentQ.blankAnswers || ['']).map((_, idx) => {
                          const vals =
                            draftBlanks[currentQ.id] ||
                            (currentQ.blankAnswers || ['']).map(() => '');
                          return (
                            <TextInput
                              key={idx}
                              editable={!isPracticeLocked}
                              value={vals[idx] || ''}
                              onChangeText={txt => {
                                const next = [...vals];
                                next[idx] = txt;
                                setDraftBlanks(prev => ({ ...prev, [currentQ.id]: next }));
                                if (mode === 'exam') {
                                  setAnswers(prev => ({
                                    ...prev,
                                    [currentQ.id]: JSON.stringify(next),
                                  }));
                                }
                              }}
                              placeholder={`Nhập đáp án chỗ trống #${idx + 1}...`}
                              placeholderTextColor={colors.textMuted}
                              style={[
                                styles.input,
                                { backgroundColor: colors.cardAlt, color: colors.text },
                                WEB_INPUT_CLEAN,
                              ]}
                            />
                          );
                        })}

                        {!isPracticeLocked && mode === 'practice' && (
                          <HoverPillButton
                            colors={colors}
                            variant="primary"
                            onPress={handleConfirmBlanks}
                            style={{ alignSelf: 'flex-start' }}
                            contentStyle={{ paddingHorizontal: 20, height: 38 }}
                          >
                            <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '600' }}>
                              Kiểm tra đáp án
                            </Text>
                          </HoverPillButton>
                        )}

                        {isPracticeLocked && (
                          <View
                            style={[
                              styles.feedbackBanner,
                              {
                                backgroundColor: isCurrentCorrect
                                  ? colors.successSoft
                                  : colors.dangerSoft,
                              },
                            ]}
                          >
                            <Ionicons
                              name={isCurrentCorrect ? 'checkmark-circle' : 'close-circle'}
                              size={18}
                              color={isCurrentCorrect ? colors.success : colors.danger}
                            />
                            <Text
                              style={{
                                fontSize: 13.5,
                                fontWeight: '600',
                                color: isCurrentCorrect ? colors.success : colors.danger,
                                flex: 1,
                              }}
                            >
                              Đáp án đúng: {(currentQ.blankAnswers || []).join(' | ')}
                            </Text>
                          </View>
                        )}
                      </SpotlightCard>
                    )}

                    {/* MATCHING */}
                    {activeQType === 'matching' && currentQ.matchingPairs && (
                      <SpotlightCard
                        colors={colors}
                        accentColor={colors.primary}
                        hoverLift={false}
                        contentStyle={styles.altAnswerCard}
                      >
                        <Text style={{ fontSize: 12.5, color: colors.textMuted }}>
                          Chạm 1 mục ở cột Trái, sau đó chạm mục tương ứng ở cột Phải để nối cặp:
                        </Text>
                        <View style={{ flexDirection: 'row', gap: 10 }}>
                          <View style={{ flex: 1, gap: 8 }}>
                            {currentQ.matchingPairs.map((pair, idx) => {
                              const pickedRightId = draftMatches[currentQ.id]?.[pair.id];
                              const pickedRight = currentQ.matchingPairs?.find(
                                p => p.id === pickedRightId
                              );
                              const active = activeMatchLeftId === pair.id;
                              return (
                                <Pressable
                                  key={pair.id}
                                  disabled={isPracticeLocked}
                                  onPress={() => setActiveMatchLeftId(active ? null : pair.id)}
                                  style={[
                                    styles.matchBox,
                                    {
                                      backgroundColor: active
                                        ? colors.primarySoft
                                        : pickedRight
                                        ? colors.successSoft
                                        : colors.cardAlt,
                                      borderWidth: active ? 1.5 : 0,
                                      borderColor: active ? colors.primary : 'transparent',
                                    },
                                  ]}
                                >
                                  <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
                                    {idx + 1}. {pair.left}
                                  </Text>
                                  {pickedRight && (
                                    <Text
                                      style={{
                                        fontSize: 11.5,
                                        fontWeight: '600',
                                        color: colors.success,
                                        marginTop: 4,
                                      }}
                                    >
                                      → {pickedRight.right}
                                    </Text>
                                  )}
                                </Pressable>
                              );
                            })}
                          </View>

                          <View style={{ flex: 1, gap: 8 }}>
                            {(shuffledRightMatches[currentQ.id] || currentQ.matchingPairs).map(
                              pair => (
                                <Pressable
                                  key={pair.id}
                                  disabled={isPracticeLocked || !activeMatchLeftId}
                                  onPress={() => handlePickRightMatch(pair.id)}
                                  style={[
                                    styles.matchBox,
                                    {
                                      backgroundColor: colors.cardAlt,
                                      borderWidth: activeMatchLeftId ? 1 : 0,
                                      borderColor: activeMatchLeftId
                                        ? hexToRgba(colors.primary, 0.45)
                                        : 'transparent',
                                    },
                                  ]}
                                >
                                  <Text style={{ fontSize: 13, fontWeight: '500', color: colors.text }}>
                                    {pair.right}
                                  </Text>
                                </Pressable>
                              )
                            )}
                          </View>
                        </View>

                        {!isPracticeLocked && mode === 'practice' && (
                          <HoverPillButton
                            colors={colors}
                            variant="primary"
                            onPress={handleCheckMatching}
                            style={{ alignSelf: 'flex-start' }}
                            contentStyle={{ paddingHorizontal: 20, height: 38 }}
                          >
                            <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '600' }}>
                              Kiểm tra nối cặp
                            </Text>
                          </HoverPillButton>
                        )}
                      </SpotlightCard>
                    )}

                    {/* EXPLANATION CARD (Practice Mode after answering) */}
                    {isPracticeLocked && currentQ.explanation ? (
                      <View
                        style={[
                          styles.explanationCard,
                          {
                            backgroundColor: isCurrentCorrect
                              ? colors.successSoft
                              : colors.primarySoft,
                          },
                        ]}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Ionicons
                            name="bulb"
                            size={15}
                            color={isCurrentCorrect ? colors.success : colors.primary}
                          />
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: '700',
                              color: isCurrentCorrect ? colors.success : colors.primary,
                            }}
                          >
                            GIẢI THÍCH CHI TIẾT
                          </Text>
                        </View>
                        <MathText
                          text={currentQ.explanation}
                          colors={colors}
                          style={{ fontSize: 14, lineHeight: 22, color: colors.text }}
                        />
                      </View>
                    ) : null}
                  </>
                )}

                {/* INLINE CENTERED NAVIGATION BAR (Right under options — zero stretched bottom slab!) */}
                <View style={styles.inlineNavRow}>
                  <HoverPillButton
                    colors={colors}
                    variant="glass"
                    onPress={() => {
                      if (currentIndex > 0) navigateTo(currentIndex - 1);
                    }}
                    style={{ opacity: currentIndex === 0 ? 0.38 : 1 }}
                    contentStyle={styles.navPillBtn}
                  >
                    <Ionicons name="chevron-back" size={17} color={colors.text} />
                    <Text style={{ fontSize: 13.5, fontWeight: '600', color: colors.text }}>
                      Câu trước
                    </Text>
                  </HoverPillButton>

                  {!isTablet && (
                    <HoverPillButton
                      colors={colors}
                      variant="subtle"
                      onPress={() => setPaletteOpen(true)}
                      contentStyle={[
                        styles.navPillBtn,
                        { backgroundColor: colors.primarySoft, paddingHorizontal: 14 },
                      ]}
                    >
                      <Ionicons name="grid-outline" size={15} color={colors.primary} />
                      <Text style={{ fontSize: 13, fontWeight: '600', color: colors.primary }}>
                        {answeredCount}/{questions.length}
                      </Text>
                    </HoverPillButton>
                  )}

                  <HoverPillButton
                    colors={colors}
                    variant="primary"
                    onPress={() => {
                      if (currentIndex < questions.length - 1) {
                        navigateTo(currentIndex + 1);
                      } else {
                        handlePressSubmit();
                      }
                    }}
                    contentStyle={styles.navPillBtn}
                  >
                    <Text style={{ fontSize: 13.5, fontWeight: '600', color: '#FFFFFF' }}>
                      {currentIndex < questions.length - 1 ? 'Câu tiếp theo' : 'Hoàn tất & Nộp bài'}
                    </Text>
                    <Ionicons
                      name={currentIndex < questions.length - 1 ? 'chevron-forward' : 'checkmark'}
                      size={17}
                      color="#FFFFFF"
                    />
                  </HoverPillButton>
                </View>

                {/* COMPACT COLLAPSIBLE MNEMONIC NOTE & TAGS */}
                <View style={[styles.noteCard, { backgroundColor: colors.card }]}>
                  <Pressable
                    onPress={() => {
                      haptics.playSelect();
                      setNoteBoxOpen(v => !v);
                    }}
                    style={[
                      styles.noteHeader,
                      Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
                    ]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Ionicons name="pricetag-outline" size={15} color={colors.primary} />
                      <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
                        Ghi chú mẹo nhớ & Thẻ phân loại
                      </Text>
                      {(tagsMap[currentQ.id]?.length || 0) > 0 && (
                        <View style={[styles.tinyBadge, { backgroundColor: colors.primarySoft }]}>
                          <Text style={{ fontSize: 11, fontWeight: '600', color: colors.primary }}>
                            {tagsMap[currentQ.id].length}
                          </Text>
                        </View>
                      )}
                    </View>
                    <Ionicons
                      name={noteBoxOpen ? 'chevron-up' : 'chevron-down'}
                      size={16}
                      color={colors.textMuted}
                    />
                  </Pressable>

                  {(noteBoxOpen || Boolean(notesMap[currentQ.id])) && (
                    <View style={styles.noteBody}>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                        {QUICK_TAGS.map(tag => {
                          const active = (tagsMap[currentQ.id] || []).includes(tag);
                          return (
                            <HoverPillButton
                              key={tag}
                              colors={colors}
                              variant={active ? 'primary' : 'subtle'}
                              onPress={() => toggleTag(currentQ.id, tag)}
                              contentStyle={{ paddingHorizontal: 11, height: 28 }}
                            >
                              <Text
                                style={{
                                  fontSize: 11.5,
                                  fontWeight: '600',
                                  color: active ? '#FFFFFF' : colors.textSecondary,
                                }}
                              >
                                {tag}
                              </Text>
                            </HoverPillButton>
                          );
                        })}
                      </View>

                      <TextInput
                        value={notesMap[currentQ.id] || ''}
                        onChangeText={t => handleSaveNote(currentQ.id, t)}
                        multiline
                        placeholder="Viết mẹo nhớ cá nhân cho câu hỏi này..."
                        placeholderTextColor={colors.textMuted}
                        style={[
                          styles.input,
                          {
                            minHeight: 62,
                            textAlignVertical: 'top',
                            backgroundColor: colors.cardAlt,
                            color: colors.text,
                          },
                          WEB_INPUT_CLEAN,
                        ]}
                      />
                    </View>
                  )}
                </View>
              </View>
            </ScreenTransition>
          </View>
        </ScrollView>

        {/* Right Floating Question Palette (iPad / Web) */}
        {isTablet && (
          <View
            style={[
              styles.rightPaletteCard,
              { backgroundColor: colors.card },
              softShadow(colors.isDark, 'sm'),
            ]}
          >
            <View style={styles.spaceBetween}>
              <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>
                Bảng câu hỏi
              </Text>
              <Text
                style={{
                  fontSize: 12,
                  fontWeight: '600',
                  color: colors.textMuted,
                  fontVariant: ['tabular-nums'],
                }}
              >
                {answeredCount}/{questions.length}
              </Text>
            </View>
            {renderPaletteContent()}
          </View>
        )}
      </View>

      {/* MOBILE QUESTION PALETTE MODAL */}
      <Modal
        visible={paletteOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setPaletteOpen(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: modalBackdropColor }, webModalBlur]}>
          {Platform.OS !== 'web' && (
            <BlurView intensity={26} tint={colors.isDark ? 'dark' : 'light'} style={styles.absFill} />
          )}
          <Pressable style={styles.absFill} onPress={() => setPaletteOpen(false)} />
          <View
            style={[
              styles.modalCard,
              { maxWidth: 460, height: '72%', backgroundColor: colors.card },
              softShadow(colors.isDark, 'lg'),
            ]}
          >
            <View style={styles.spaceBetween}>
              <Text style={[TYPO.title3, { color: colors.text }]}>
                Bảng câu hỏi ({answeredCount}/{questions.length})
              </Text>
              <HoverPillButton
                colors={colors}
                variant="subtle"
                onPress={() => setPaletteOpen(false)}
                contentStyle={{ width: 32, height: 32 }}
              >
                <Ionicons name="close" size={16} color={colors.text} />
              </HoverPillButton>
            </View>
            {renderPaletteContent()}
          </View>
        </View>
      </Modal>

      {/* CROSS-PLATFORM EXIT CONFIRMATION MODAL (Fixes broken X button on Web!) */}
      <Modal
        visible={exitModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setExitModalOpen(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: modalBackdropColor }, webModalBlur]}>
          {Platform.OS !== 'web' && (
            <BlurView intensity={26} tint={colors.isDark ? 'dark' : 'light'} style={styles.absFill} />
          )}
          <Pressable style={styles.absFill} onPress={() => setExitModalOpen(false)} />
          <View
            style={[
              styles.modalCard,
              { maxWidth: 400, backgroundColor: colors.card },
              softShadow(colors.isDark, 'lg'),
            ]}
          >
            <View style={{ gap: 6 }}>
              <Text style={[TYPO.title3, { color: colors.text }]}>Thoát phòng làm bài?</Text>
              <Text style={{ fontSize: 13, color: colors.textMuted, lineHeight: 19 }}>
                Bạn đã hoàn thành {answeredCount}/{questions.length} câu. Nếu thoát ngay, tiến trình bài làm này sẽ không được lưu.
              </Text>
            </View>

            <View style={{ gap: 8, marginTop: 4 }}>
              <HoverPillButton
                colors={colors}
                variant="primary"
                onPress={() => setExitModalOpen(false)}
                contentStyle={{ height: 42 }}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '600' }}>
                  Tiếp tục làm bài
                </Text>
              </HoverPillButton>

              <View style={{ flexDirection: 'row', gap: 8 }}>
                <HoverPillButton
                  colors={colors}
                  variant="subtle"
                  onPress={finalizeSubmit}
                  style={{ flex: 1 }}
                  contentStyle={{ height: 40, backgroundColor: colors.primarySoft }}
                >
                  <Text style={{ color: colors.primary, fontSize: 13, fontWeight: '600' }}>
                    Nộp bài luôn
                  </Text>
                </HoverPillButton>

                <HoverPillButton
                  colors={colors}
                  variant="subtle"
                  onPress={() => {
                    setExitModalOpen(false);
                    onExit();
                  }}
                  style={{ flex: 1 }}
                  contentStyle={{ height: 40, backgroundColor: colors.dangerSoft }}
                >
                  <Text style={{ color: colors.danger, fontSize: 13, fontWeight: '600' }}>
                    Thoát luôn
                  </Text>
                </HoverPillButton>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* CROSS-PLATFORM SUBMIT CONFIRMATION MODAL */}
      <Modal
        visible={submitModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSubmitModalOpen(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: modalBackdropColor }, webModalBlur]}>
          {Platform.OS !== 'web' && (
            <BlurView intensity={26} tint={colors.isDark ? 'dark' : 'light'} style={styles.absFill} />
          )}
          <Pressable style={styles.absFill} onPress={() => setSubmitModalOpen(false)} />
          <View
            style={[
              styles.modalCard,
              { maxWidth: 420, backgroundColor: colors.card },
              softShadow(colors.isDark, 'lg'),
            ]}
          >
            <View style={{ gap: 6 }}>
              <Text style={[TYPO.title3, { color: colors.text }]}>Nộp bài & Xem kết quả?</Text>
              <Text style={{ fontSize: 13, color: colors.textMuted, lineHeight: 19 }}>
                {questions.length - answeredCount > 0
                  ? `Bạn vẫn còn ${questions.length - answeredCount} câu chưa trả lời.`
                  : 'Tuyệt vời! Bạn đã trả lời đầy đủ tất cả câu hỏi.'}
              </Text>
            </View>

            <View style={styles.submitSummaryGrid}>
              <View style={[styles.submitStatBox, { backgroundColor: colors.cardAlt }]}>
                <Text style={{ fontSize: 18, fontWeight: '700', color: colors.primary }}>
                  {answeredCount}
                </Text>
                <Text style={{ fontSize: 11.5, color: colors.textMuted }}>Đã làm</Text>
              </View>
              <View style={[styles.submitStatBox, { backgroundColor: colors.cardAlt }]}>
                <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text }}>
                  {questions.length - answeredCount}
                </Text>
                <Text style={{ fontSize: 11.5, color: colors.textMuted }}>Chưa làm</Text>
              </View>
              <View style={[styles.submitStatBox, { backgroundColor: colors.cardAlt }]}>
                <Text style={{ fontSize: 18, fontWeight: '700', color: colors.warning }}>
                  {Object.values(bookmarkedIds).filter(Boolean).length}
                </Text>
                <Text style={{ fontSize: 11.5, color: colors.textMuted }}>Đánh dấu</Text>
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
              <HoverPillButton
                colors={colors}
                variant="subtle"
                onPress={() => setSubmitModalOpen(false)}
                style={{ flex: 1 }}
                contentStyle={{ height: 42 }}
              >
                <Text style={{ color: colors.text, fontSize: 13.5, fontWeight: '600' }}>
                  Làm tiếp
                </Text>
              </HoverPillButton>
              <HoverPillButton
                colors={colors}
                variant="primary"
                onPress={finalizeSubmit}
                style={{ flex: 1 }}
                contentStyle={{ gap: 6, height: 42 }}
              >
                <Ionicons name="checkmark-done" size={16} color="#FFFFFF" />
                <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '600' }}>
                  Nộp bài ngay
                </Text>
              </HoverPillButton>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  absFill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  spaceBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },

  // Top Header
  topBarOuter: { width: '100%' },
  topBarInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    maxWidth: 1260,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 22,
    paddingVertical: 14,
    gap: 14,
  },
  topLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 },
  closeBtnCircle: { width: 38, height: 38 },
  modeDot: { width: 6.5, height: 6.5, borderRadius: 3.5 },
  topCenterProgress: {
    width: 240,
    gap: 6,
  },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  timerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    height: 38,
    borderRadius: 999,
  },
  submitPillBtn: { gap: 6, paddingHorizontal: 16, height: 38 },

  // Workspace
  workspaceShell: {
    flex: 1,
    maxWidth: 1260,
    width: '100%',
    alignSelf: 'center',
    gap: 18,
    paddingTop: 2,
  },
  stageScroll: { flexGrow: 1, paddingBottom: 24 },
  stageColumn: {
    maxWidth: 860,
    width: '100%',
    alignSelf: 'center',
    gap: 16,
  },

  // Passage & Question Hero
  passageCard: { padding: 20 },
  questionHeroCard: { padding: 26, gap: 18 },
  qNumBadge: { paddingHorizontal: 11, paddingVertical: 5, borderRadius: 999 },
  microPill: { gap: 5, paddingHorizontal: 10, height: 30 },
  microIconBtn: { width: 32, height: 32 },
  qImage: { width: '100%', height: 220, borderRadius: 16 },

  // Reveal Blind Mode
  revealCard: {
    padding: 36,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  revealIconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },

  // Answer Options
  optionsWrap: { gap: 11 },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    paddingHorizontal: 16,
    paddingVertical: 15,
    minHeight: 62,
  },
  optKey: {
    width: 32,
    height: 32,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  elimBtn: { padding: 4 },

  altAnswerCard: { padding: 20, gap: 12 },
  input: {
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
  },
  feedbackBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 13,
    borderRadius: 14,
  },
  matchBox: { padding: 13, borderRadius: 14 },
  explanationCard: {
    borderRadius: 20,
    padding: 18,
    gap: 8,
  },

  // Inline Navigation Bar
  inlineNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 4,
  },
  navPillBtn: {
    gap: 6,
    paddingHorizontal: 18,
    height: 42,
  },

  // Collapsible Note Card
  noteCard: { borderRadius: 20, overflow: 'hidden' },
  noteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  tinyBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
  noteBody: { paddingHorizontal: 18, paddingBottom: 18, gap: 10 },

  // Right Floating Palette
  rightPaletteCard: {
    width: 286,
    borderRadius: 24,
    padding: 18,
    gap: 14,
  },
  paletteStatsRow: { flexDirection: 'row', gap: 8 },
  paletteStatChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 7,
    borderRadius: 12,
  },
  paletteFilterTrack: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: 3,
    gap: 2,
  },
  paletteFilterBtn: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 999,
    alignItems: 'center',
  },
  paletteGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    paddingBottom: 6,
  },
  paletteCell: {
    width: 44,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bookmarkDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    position: 'absolute',
    top: 4,
    right: 4,
  },

  // Modals
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  modalCard: {
    width: '100%',
    borderRadius: 26,
    padding: 24,
    gap: 16,
  },
  submitSummaryGrid: { flexDirection: 'row', gap: 8 },
  submitStatBox: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    gap: 2,
  },
});
