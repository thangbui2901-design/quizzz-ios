import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  ActivityIndicator,
  Animated,
  Easing,
  Platform,
  useColorScheme,
  StyleSheet,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import * as Linking from 'expo-linking';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Subject,
  Quiz,
  Question,
  QuizAttempt,
  AppSettings,
  MainTab,
  ExamSession,
  ExamDraft,
} from './src/types';
import {
  THEME_PRESETS,
  resolveThemeColors,
  hexToRgba,
} from './src/theme/theme';
import { storageService, DEFAULT_SETTINGS } from './src/storage/storage';
import { firebaseSyncService } from './src/services/firebaseSync';
import {
  generateId,
  isQuestionReady,
  evaluateQuestionAnswer,
  shuffleArray,
} from './src/utils/parser';
import { applySpacedRepetitionResult } from './src/utils/spacedRepetition';
import { decodeQuizFromShareString, DecodedSharedQuiz } from './src/utils/shareCodec';
import { haptics } from './src/utils/haptics';
import { soundEffects } from './src/utils/soundEffects';
import { syncDailyKpiReminder } from './src/utils/notifications';

import { ToastBanner } from './src/components/ToastBanner';
import { WebDropZoneOverlay } from './src/components/WebDropZoneOverlay';
import { FloatingGlassDock, DockTabItem } from './src/components/FloatingGlassDock';
import { ScreenTransition } from './src/components/AnimatedPrimitives';
import { ShareQuizQRModal, ReceiveSharedQuizModal } from './src/components/QuizShareQRModal';
import { ScanQRModal } from './src/components/ScanQRModal';
import { SpotlightSearchModal } from './src/components/SpotlightSearchModal';
import { AmbientBackdrop } from './src/components/AmbientBackdrop';
import {
  ThemeTransitionOverlay,
  ThemeTransitionHandle,
  RippleOrigin,
} from './src/components/ThemeTransitionOverlay';
import {
  BookOpenTransitionOverlay,
  BookOpenTransitionHandle,
  BookOpenLaunchPayload,
} from './src/components/BookOpenTransitionOverlay';

import { WelcomeSplashScreen } from './src/screens/WelcomeSplashScreen';
import { OnboardingScreen } from './src/screens/OnboardingScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { SubjectDetailScreen } from './src/screens/SubjectDetailScreen';
import { QuizBuilderScreen } from './src/screens/QuizBuilderScreen';
import { ExamPlayerScreen } from './src/screens/ExamPlayerScreen';
import { ResultScreen } from './src/screens/ResultScreen';
import { RevisionScreen } from './src/screens/RevisionScreen';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';

const NAV_TABS: DockTabItem[] = [
  { id: 'exam', label: 'Tổng quan', icon: 'home-outline', activeIcon: 'home' },
  { id: 'revision', label: 'Ôn câu sai', icon: 'play-outline', activeIcon: 'play' },
  { id: 'history', label: 'Lịch sử', icon: 'stats-chart-outline', activeIcon: 'stats-chart' },
  { id: 'settings', label: 'Cài đặt', icon: 'ellipsis-horizontal', activeIcon: 'ellipsis-horizontal' },
];

function QuizNoteRoot() {
  const insets = useSafeAreaInsets();
  const systemScheme = useColorScheme();

  const [isLoading, setIsLoading] = useState(true);
  const [showWelcomeSplash, setShowWelcomeSplash] = useState(true);
  const [homeRevealTrigger, setHomeRevealTrigger] = useState(0);
  const homeRevealScale = useRef(new Animated.Value(0.96)).current;
  const homeRevealOpacity = useRef(new Animated.Value(0)).current;
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);

  const [activeTab, setActiveTab] = useState<MainTab>('exam');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(null);
  const [transitionDir, setTransitionDir] = useState<'up' | 'left' | 'right' | 'fade' | 'zoom'>('fade');
  const [editingQuiz, setEditingQuiz] = useState<Quiz | null>(null);
  const [examSession, setExamSession] = useState<ExamSession | null>(null);
  const [examDraft, setExamDraft] = useState<ExamDraft | null>(null);
  const [activeDraftForResume, setActiveDraftForResume] = useState<ExamDraft | null>(null);
  const [viewingResult, setViewingResult] = useState<{
    attempt: QuizAttempt;
    quiz: Quiz;
  } | null>(null);

  const [sharingQuiz, setSharingQuiz] = useState<Quiz | null>(null);
  const [scanQrOpen, setScanQrOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [spotlightOpen, setSpotlightOpen] = useState(false);
  const [incomingSharedQuiz, setIncomingSharedQuiz] = useState<DecodedSharedQuiz | null>(null);

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const themeRippleRef = useRef<ThemeTransitionHandle>(null);
  const bookOpenRef = useRef<BookOpenTransitionHandle>(null);

  const resolvedThemeId = useMemo(() => {
    if (THEME_PRESETS.some(p => p.id === settings.themeId)) {
      return settings.themeId;
    }
    if (
      settings.theme === 'light' ||
      (settings.theme === 'system' && systemScheme !== 'dark')
    ) {
      return 'lavender-daylight';
    }
    return 'oled-obsidian';
  }, [settings.themeId, settings.theme, systemScheme]);

  const lastLightThemeRef = useRef<string>('lavender-daylight');
  if (resolvedThemeId !== 'oled-obsidian') {
    lastLightThemeRef.current = resolvedThemeId;
  }

  const colors = useMemo(
    () => resolveThemeColors(resolvedThemeId, settings.accentColor),
    [resolvedThemeId, settings.accentColor]
  );
  const isDark = colors.isDark;

  // Web PWA polish: sync browser chrome theme-color & root canvas with active theme
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    document.documentElement.style.backgroundColor = colors.bg;
    document.body.style.backgroundColor = colors.bg;
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute('name', 'theme-color');
      document.head.appendChild(meta);
    }
    meta.setAttribute('content', colors.bg);
  }, [colors.bg]);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, type });
    toastTimerRef.current = setTimeout(() => setToast(null), 3000);
  };

  const reloadAllData = async () => {
    try {
      const [data, savedDraft] = await Promise.all([
        storageService.getAllData(),
        storageService.getExamDraft(),
      ]);
      setSubjects(data.subjects);
      setQuizzes(data.quizzes);
      setAttempts(data.attempts);
      setSettings(data.settings);
      setExamDraft(savedDraft);
      haptics.setEnabled(data.settings.hapticsEnabled);
      soundEffects.setEnabled(data.settings.soundEnabled ?? true);
    } catch {
      showToast('Không thể tải dữ liệu lưu trữ trên máy', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    reloadAllData();
  }, []);

  // Keep daily KPI local notification synced on iOS/Android whenever settings/exams change
  useEffect(() => {
    if (isLoading || Platform.OS === 'web') return;
    if (!settings.kpiReminderEnabled) return;
    syncDailyKpiReminder({
      enabled: true,
      hour: settings.kpiReminderHour ?? 20,
      minute: settings.kpiReminderMinute ?? 0,
      subjects,
      quizzes,
      attempts,
      dailyGoal: settings.dailyGoal,
    }).catch(() => {});
  }, [
    isLoading,
    settings.kpiReminderEnabled,
    settings.kpiReminderHour,
    settings.kpiReminderMinute,
    settings.dailyGoal,
    subjects,
    quizzes,
  ]);

  // Global macOS Spotlight shortcut (⌘K / Ctrl+K) on Web & iPad hardware keyboard
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSpotlightOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Sync Safari iOS theme-color & viewport background with active color theme
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.body.style.backgroundColor = colors.bg;
      document.documentElement.style.backgroundColor = colors.bg;
      let meta = document.querySelector('meta[name="theme-color"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('name', 'theme-color');
        document.head.appendChild(meta);
      }
      meta.setAttribute('content', colors.bg);
    }
  }, [colors.bg]);

  // Smooth GPU-friendly arrival: HomeScreen glides into focus and triggers staggered card pop-ups
  const triggerHomeWarpArrival = () => {
    setHomeRevealTrigger(prev => prev + 1);
    homeRevealScale.setValue(0.98);
    homeRevealOpacity.setValue(0);
    Animated.parallel([
      Animated.timing(homeRevealScale, {
        toValue: 1,
        duration: 280,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(homeRevealOpacity, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  };

  const replayWelcomeSplash = () => {
    homeRevealScale.setValue(0.96);
    homeRevealOpacity.setValue(0);
    setShowWelcomeSplash(true);
  };

  useEffect(() => {
    const handleIncomingUrl = (url: string | null) => {
      if (!url) return;
      if (url.includes('share') || url.includes('data=')) {
        const decoded = decodeQuizFromShareString(url);
        if (decoded) setIncomingSharedQuiz(decoded);
      }
    };
    Linking.getInitialURL().then(handleIncomingUrl).catch(() => {});
    const sub = Linking.addEventListener('url', event => handleIncomingUrl(event.url));
    return () => sub.remove();
  }, []);

  const handleUpdateSettings = async (patch: Partial<AppSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    haptics.setEnabled(next.hapticsEnabled);
    soundEffects.setEnabled(next.soundEnabled ?? true);
    await storageService.saveSettings(next);
  };

  // Telegram-style circular expanding theme transition
  const handleThemeChangeWithRipple = (
    patch: Partial<AppSettings>,
    origin?: RippleOrigin
  ) => {
    const nextThemeId = patch.themeId ?? resolvedThemeId;
    const nextAccent =
      patch.accentColor !== undefined ? patch.accentColor : settings.accentColor;
    const nextResolved = resolveThemeColors(nextThemeId, nextAccent);

    if (themeRippleRef.current) {
      themeRippleRef.current.triggerThemeChange(
        nextResolved.bg,
        () => {
          handleUpdateSettings(patch);
        },
        origin
      );
    } else {
      handleUpdateSettings(patch);
    }
  };

  const handleSaveSubject = async (sub: Subject) => {
    await storageService.saveSubject(sub);
    await reloadAllData();
    triggerBackgroundCloudSync();
  };

  const triggerBackgroundCloudSync = () => {
    if (settings.autoCloudSync === false) return;
    firebaseSyncService
      .getStatus()
      .then(st => {
        if (!st.uid) return;
        return firebaseSyncService.syncNow(settings.displayName).then(res => {
          handleUpdateSettings({ lastCloudSyncAt: res.syncedAt });
        });
      })
      .catch(() => {
        // Silent background failure when offline
      });
  };

  const handleDeleteSubject = async (sub: Subject) => {
    await storageService.deleteSubjectAndChildren(sub.id);
    if (selectedSubjectId === sub.id) setSelectedSubjectId(null);
    await reloadAllData();
    showToast(`Đã xóa môn "${sub.name}"`);
  };

  const handleUpdateSubjectExamDate = async (subject: Subject, examDate: string | undefined) => {
    await storageService.saveSubject({ ...subject, examDate });
    await reloadAllData();
  };

  const handleSaveQuiz = async (quiz: Quiz) => {
    await storageService.saveQuiz(quiz);
    await reloadAllData();
    triggerBackgroundCloudSync();
  };

  const handleSaveQuizzesBatch = async (newQuizzes: Quiz[], deleteOriginalId?: string) => {
    if (deleteOriginalId) {
      await storageService.deleteQuiz(deleteOriginalId);
    }
    await storageService.saveQuizzesBatch(newQuizzes);
    await reloadAllData();
    triggerBackgroundCloudSync();
  };

  const handleDeleteQuiz = async (quizId: string) => {
    await storageService.deleteQuiz(quizId);
    await reloadAllData();
    showToast('Đã xóa bộ đề');
  };

  const handleDuplicateQuiz = async (quiz: Quiz) => {
    const copy: Quiz = {
      ...quiz,
      id: generateId(),
      title: `${quiz.title} (Bản sao)`,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    await storageService.saveQuiz(copy);
    await reloadAllData();
    haptics.playCorrect();
    showToast('Đã nhân bản bộ đề');
  };

  const handleCreateQuizInSubject = (subjectId: string) => {
    const draft: Quiz = {
      id: generateId(),
      subjectId,
      title: `Bộ đề mới ${quizzes.filter(q => q.subjectId === subjectId).length + 1}`,
      description: '',
      timeLimitMinutes: 30,
      defaultMode: 'practice',
      shuffleQuestions: false,
      shuffleOptions: false,
      passages: [],
      groups: [{ id: generateId(), name: 'Phần 1', type: 'SINGLE ANSWER' }],
      vocabularies: [],
      questions: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    setEditingQuiz(draft);
  };

  const startQuizSession = (
    quiz: Quiz,
    modeOverride?: 'practice' | 'exam',
    customQuestions?: Question[],
    isCustomMix?: boolean
  ) => {
    const baseQuestions = customQuestions ?? quiz.questions;
    if (baseQuestions.length === 0) {
      showToast('Bộ đề này chưa có câu hỏi nào!', 'error');
      return;
    }

    const notReady = baseQuestions.filter(q => !isQuestionReady(q));
    if (notReady.length > 0) {
      showToast(
        `Còn ${notReady.length} câu hỏi chưa có đáp án đúng. Hãy hoàn thiện trước khi làm bài!`,
        'error'
      );
      if (!isCustomMix) setEditingQuiz(quiz);
      return;
    }

    let workingQuestions: Question[] = baseQuestions.map(q => ({
      ...q,
      options: q.options ? q.options.map(o => ({ ...o })) : [],
      matchingPairs: q.matchingPairs ? q.matchingPairs.map(p => ({ ...p })) : undefined,
    }));

    if (quiz.shuffleQuestions && !customQuestions) {
      workingQuestions = shuffleArray(workingQuestions);
    }

    if (quiz.shuffleOptions) {
      workingQuestions = workingQuestions.map(q => {
        if ((q.type || 'multiple_choice') === 'multiple_choice') {
          return { ...q, options: shuffleArray(q.options) };
        }
        return q;
      });
    }

    setViewingResult(null);
    setActiveDraftForResume(null);
    setExamSession({
      quiz,
      mode: modeOverride ?? quiz.defaultMode,
      questions: workingQuestions,
      isCustomMix,
    });
  };

  const handleResumeExamDraft = () => {
    if (!examDraft) return;
    setViewingResult(null);
    setActiveDraftForResume(examDraft);
    setExamSession(examDraft.session);
  };

  const handleDiscardExamDraft = async () => {
    await storageService.clearExamDraft();
    setExamDraft(null);
    setActiveDraftForResume(null);
  };

  const updateSpacedRepetitionStreaks = async (
    sessionQuiz: Quiz,
    attempt: QuizAttempt,
    isCustomMix?: boolean
  ) => {
    const targetQuizzes = isCustomMix
      ? quizzes.filter(q => q.subjectId === sessionQuiz.subjectId)
      : quizzes.filter(q => q.id === sessionQuiz.id);

    const updatedBatch: Quiz[] = [];

    targetQuizzes.forEach(qz => {
      let modified = false;
      const now = Date.now();
      const updatedQuestions = qz.questions.map(q => {
        if (!(q.id in attempt.answers)) return q;
        const ans = attempt.answers[q.id];
        if (!ans) return q;
        modified = true;
        const isRight = evaluateQuestionAnswer(q, ans);
        return applySpacedRepetitionResult(q, isRight, now);
      });

      if (modified) {
        updatedBatch.push({ ...qz, questions: updatedQuestions, updatedAt: Date.now() });
      }
    });

    if (updatedBatch.length > 0) {
      await storageService.saveQuizzesBatch(updatedBatch);
    }
  };

  const handleCompleteExam = async (attempt: QuizAttempt) => {
    if (!examSession) return;
    const finishedSession = examSession;
    await storageService.saveAttempt(attempt);
    await storageService.clearExamDraft();
    setExamDraft(null);
    setActiveDraftForResume(null);
    await updateSpacedRepetitionStreaks(
      finishedSession.quiz,
      attempt,
      finishedSession.isCustomMix
    );
    await reloadAllData();
    triggerBackgroundCloudSync();
    setExamSession(null);
    setViewingResult({
      attempt,
      quiz: {
        ...finishedSession.quiz,
        questions: finishedSession.questions,
      },
    });
  };

  const handleConfirmImportSharedQuiz = async (targetSubjectId: string | 'NEW') => {
    if (!incomingSharedQuiz) return;
    let subjectId = targetSubjectId;
    if (targetSubjectId === 'NEW') {
      const newSub: Subject = {
        id: generateId(),
        name: incomingSharedQuiz.suggestedSubjectName,
        icon: incomingSharedQuiz.suggestedSubjectIcon || 'BookOpen',
        color: incomingSharedQuiz.suggestedSubjectColor || '#5B5AF7',
        createdAt: Date.now(),
      };
      await storageService.saveSubject(newSub);
      subjectId = newSub.id;
    }
    await storageService.saveQuiz({
      ...incomingSharedQuiz.quiz,
      subjectId,
      updatedAt: Date.now(),
    });
    await reloadAllData();
    setIncomingSharedQuiz(null);
    setTransitionDir('left');
    setActiveTab('exam');
    setSelectedSubjectId(subjectId);
    haptics.playCorrect();
    showToast(`Đã lưu bộ đề "${incomingSharedQuiz.quiz.title}"!`);
  };

  const revisionBadgeCount = useMemo(() => {
    let count = 0;
    quizzes.forEach(q =>
      q.questions.forEach(item => {
        if (item.bookmarked || item.savedForRevision || (item.wrongStreak && item.wrongStreak > 0)) {
          count++;
        }
      })
    );
    return count;
  }, [quizzes]);

  const selectedSubject = useMemo(
    () => subjects.find(s => s.id === selectedSubjectId) || null,
    [subjects, selectedSubjectId]
  );

  const switchTab = (nextTab: MainTab) => {
    if (nextTab === 'settings') {
      setSettingsOpen(true);
      return;
    }
    if (nextTab === 'exam' && activeTab === 'exam' && selectedSubjectId) {
      setTransitionDir('right');
      setSelectedSubjectId(null);
      return;
    }
    const prevIdx = NAV_TABS.findIndex(t => t.id === activeTab);
    const nextIdx = NAV_TABS.findIndex(t => t.id === nextTab);
    setTransitionDir(nextIdx >= prevIdx ? 'left' : 'right');
    setActiveTab(nextTab);
    if (nextTab !== 'exam') setSelectedSubjectId(null);
  };

  const openSubject = (subjectId: string, bookLaunch?: BookOpenLaunchPayload) => {
    if (bookLaunch && bookOpenRef.current) {
      bookOpenRef.current.triggerBookOpen(bookLaunch, () => {
        setTransitionDir('zoom');
        setActiveTab('exam');
        setSelectedSubjectId(subjectId);
      });
      return;
    }
    setTransitionDir('left');
    setActiveTab('exam');
    setSelectedSubjectId(subjectId);
  };

  if (isLoading) {
    return (
      <View style={[styles.centerFull, { backgroundColor: colors.bg }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!settings.hasSeenOnboarding && !showWelcomeSplash) {
    return (
      <ScreenTransition transitionKey="onboarding" direction="fade" style={{ backgroundColor: colors.bg }}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <OnboardingScreen
          colors={colors}
          onFinish={() => handleUpdateSettings({ hasSeenOnboarding: true })}
        />
      </ScreenTransition>
    );
  }

  if (editingQuiz) {
    return (
      <ScreenTransition transitionKey={`builder-${editingQuiz.id}`} direction="up" style={{ backgroundColor: colors.bg }}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <QuizBuilderScreen
          quiz={editingQuiz}
          subject={subjects.find(s => s.id === editingQuiz.subjectId)}
          colors={colors}
          onClose={() => setEditingQuiz(null)}
          onSaveQuiz={handleSaveQuiz}
          onSaveQuizzesBatch={handleSaveQuizzesBatch}
          showToast={showToast}
        />
        <ToastBanner toast={toast} colors={colors} />
      </ScreenTransition>
    );
  }

  if (examSession) {
    return (
      <ScreenTransition transitionKey={`exam-${examSession.quiz.id}`} direction="up" style={{ backgroundColor: colors.bg }}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <ExamPlayerScreen
          session={examSession}
          initialDraft={activeDraftForResume}
          subject={subjects.find(s => s.id === examSession.quiz.subjectId)}
          autoNextDefault={settings.autoNextDefault}
          autoNextSeconds={settings.autoNextSeconds || 2}
          examFontSize={settings.examFontSize || 16}
          colors={colors}
          onSaveDraft={draft => {
            setExamDraft(draft);
            storageService.saveExamDraft(draft).catch(() => {});
          }}
          onExit={() => {
            setExamSession(null);
            setActiveDraftForResume(null);
          }}
          onDiscardExit={() => {
            handleDiscardExamDraft();
            setExamSession(null);
          }}
          onUpdateQuizMeta={async updatedQuiz => {
            if (!examSession.isCustomMix) {
              await storageService.saveQuiz(updatedQuiz);
              setQuizzes(prev => prev.map(q => (q.id === updatedQuiz.id ? updatedQuiz : q)));
            }
          }}
          onComplete={handleCompleteExam}
        />
        <ToastBanner toast={toast} colors={colors} />
      </ScreenTransition>
    );
  }

  if (viewingResult) {
    return (
      <ScreenTransition transitionKey={`result-${viewingResult.attempt.id}`} direction="up" style={{ backgroundColor: colors.bg }}>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <ResultScreen
          attempt={viewingResult.attempt}
          quiz={viewingResult.quiz}
          colors={colors}
          onClose={() => setViewingResult(null)}
          onRetryAll={() => {
            const qz = viewingResult.quiz;
            const mode = viewingResult.attempt.mode;
            setViewingResult(null);
            startQuizSession(qz, mode);
          }}
          onRetryWrong={wrongQs => {
            const qz = viewingResult.quiz;
            setViewingResult(null);
            startQuizSession(qz, 'practice', wrongQs, true);
          }}
        />
        <ToastBanner toast={toast} colors={colors} />
      </ScreenTransition>
    );
  }

  const screenKey = `${activeTab}-${selectedSubjectId || 'root'}`;

  const renderActiveContent = () => {
    if (activeTab === 'exam') {
      if (selectedSubject) {
        return (
          <SubjectDetailScreen
            subject={selectedSubject}
            subjects={subjects}
            quizzes={quizzes}
            attempts={attempts}
            colors={colors}
            onBack={() => {
              setTransitionDir('right');
              setSelectedSubjectId(null);
            }}
            onCreateQuiz={() => handleCreateQuizInSubject(selectedSubject.id)}
            onEditQuiz={qz => setEditingQuiz(qz)}
            onDuplicateQuiz={handleDuplicateQuiz}
            onSplitQuiz={handleSaveQuizzesBatch}
            onDeleteQuiz={handleDeleteQuiz}
            onShareQuiz={qz => setSharingQuiz(qz)}
            onStartQuiz={startQuizSession}
            onUpdateSubjectExamDate={handleUpdateSubjectExamDate}
            onOpenSpotlight={() => setSpotlightOpen(true)}
            onToggleThemeRipple={origin =>
              handleThemeChangeWithRipple(
                {
                  themeId: isDark ? lastLightThemeRef.current : 'oled-obsidian',
                  theme: isDark ? 'light' : 'dark',
                },
                origin
              )
            }
            showToast={showToast}
          />
        );
      }

      return (
        <HomeScreen
          subjects={subjects}
          quizzes={quizzes}
          attempts={attempts}
          settings={settings}
          examDraft={examDraft}
          colors={colors}
          revealTrigger={homeRevealTrigger}
          onSelectSubject={openSubject}
          onResumeDraft={handleResumeExamDraft}
          onDiscardDraft={handleDiscardExamDraft}
          onSaveSubject={handleSaveSubject}
          onDeleteSubject={handleDeleteSubject}
          onUpdateSubjectExamDate={handleUpdateSubjectExamDate}
          onStartKpiSession={startQuizSession}
          onOpenRevision={() => switchTab('revision')}
          onOpenScanQR={() => setScanQrOpen(true)}
          onOpenSpotlight={() => setSpotlightOpen(true)}
          onToggleThemeRipple={origin =>
            handleThemeChangeWithRipple(
              {
                themeId: isDark ? lastLightThemeRef.current : 'oled-obsidian',
                theme: isDark ? 'light' : 'dark',
              },
              origin
            )
          }
          showToast={showToast}
        />
      );
    }

    const toggleDarkLightWithRipple = (origin?: RippleOrigin) =>
      handleThemeChangeWithRipple(
        {
          themeId: isDark ? lastLightThemeRef.current : 'oled-obsidian',
          theme: isDark ? 'light' : 'dark',
        },
        origin
      );

    if (activeTab === 'revision') {
      return (
        <RevisionScreen
          quizzes={quizzes}
          subjects={subjects}
          colors={colors}
          onStartRevisionQuiz={(qz, qs) => startQuizSession(qz, 'practice', qs, true)}
          onOpenSpotlight={() => setSpotlightOpen(true)}
          onToggleThemeRipple={toggleDarkLightWithRipple}
          onOpenScanQR={() => setScanQrOpen(true)}
        />
      );
    }

    return (
      <HistoryScreen
        attempts={attempts}
        subjects={subjects}
        quizzes={quizzes}
        colors={colors}
        onReviewAttempt={att => {
          const foundQuiz = quizzes.find(q => q.id === att.quizId);
          if (!foundQuiz) {
            showToast('Bộ đề gốc đã bị xóa nên không thể xem chi tiết từng câu', 'error');
            return;
          }
          setViewingResult({ attempt: att, quiz: foundQuiz });
        }}
        onDeleteAttempt={async id => {
          await storageService.deleteAttempt(id);
          await reloadAllData();
          showToast('Đã xóa lượt làm bài');
        }}
        onSelectSubject={openSubject}
        onOpenSpotlight={() => setSpotlightOpen(true)}
        onToggleThemeRipple={toggleDarkLightWithRipple}
        onOpenScanQR={() => setScanQrOpen(true)}
      />
    );
  };

  return (
    <View style={[styles.shell, { backgroundColor: colors.bg }]}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <AmbientBackdrop colors={colors} />

      <Animated.View
        style={[
          styles.shell,
          {
            opacity: homeRevealOpacity,
            transform: [{ scale: homeRevealScale }],
          },
        ]}
      >
        <View style={styles.bodyRow}>
          {/* Full-Bleed Edge-to-Edge Content Canvas (Zero top/bottom ScrollView clipping!) */}
          <ScreenTransition
            transitionKey={screenKey}
            direction={transitionDir}
          >
            {renderActiveContent()}
          </ScreenTransition>

          {/* Soft Feathered Top Status-Bar Scrim so scrolling text melts gently behind clock/notch */}
          {insets.top > 0 && (
            <LinearGradient
              pointerEvents="none"
              colors={[
                hexToRgba(colors.bg, 0.92),
                hexToRgba(colors.bg, 0.42),
                hexToRgba(colors.bg, 0),
              ]}
              locations={[0, 0.62, 1]}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                height: insets.top + 16,
                zIndex: 40,
              }}
            />
          )}
        </View>

        {/* Floating Apple Liquid-Glass Pill Dock + Detached Spotlight Search Orb */}
        <FloatingGlassDock
          tabs={NAV_TABS}
          activeTab={settingsOpen ? 'settings' : activeTab}
          colors={colors}
          revisionBadgeCount={revisionBadgeCount}
          onSelectTab={switchTab}
          onOpenSpotlight={() => setSpotlightOpen(true)}
          spotlightOpen={spotlightOpen}
        />

      {/* macOS Spotlight Global Search Modal */}
      <SpotlightSearchModal
        visible={spotlightOpen}
        onClose={() => setSpotlightOpen(false)}
        subjects={subjects}
        quizzes={quizzes}
        revisionCount={revisionBadgeCount}
        colors={colors}
        onSelectSubject={openSubject}
        onStartQuiz={startQuizSession}
        onEditQuiz={qz => setEditingQuiz(qz)}
        onNavigateTab={switchTab}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenScanQR={() => setScanQrOpen(true)}
        onToggleDarkLight={() =>
          handleThemeChangeWithRipple({
            themeId: isDark ? lastLightThemeRef.current : 'oled-obsidian',
            theme: isDark ? 'light' : 'dark',
          })
        }
        onReplayWelcome={replayWelcomeSplash}
      />

      {/* Lazy-Mounted Heavy Modals (Zero cold-start RAM or background re-renders when closed) */}
      {settingsOpen && (
        <SettingsScreen
          visible={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          subjects={subjects}
          quizzes={quizzes}
          attempts={attempts}
          settings={settings}
          colors={colors}
          onUpdateSettings={handleUpdateSettings}
          onUpdateThemeWithRipple={handleThemeChangeWithRipple}
          onReloadAll={reloadAllData}
          onReopenOnboarding={() => handleUpdateSettings({ hasSeenOnboarding: false })}
          onReplayWelcome={replayWelcomeSplash}
          showToast={showToast}
        />
      )}

      {Boolean(sharingQuiz) && (
        <ShareQuizQRModal
          visible={Boolean(sharingQuiz)}
          quiz={sharingQuiz}
          subject={subjects.find(s => s.id === sharingQuiz?.subjectId)}
          colors={colors}
          onClose={() => setSharingQuiz(null)}
          showToast={showToast}
        />
      )}

      {scanQrOpen && (
        <ScanQRModal
          visible={scanQrOpen}
          colors={colors}
          onClose={() => setScanQrOpen(false)}
          onDecodedQuiz={decoded => setIncomingSharedQuiz(decoded)}
          showToast={showToast}
        />
      )}

      {Boolean(incomingSharedQuiz) && (
        <ReceiveSharedQuizModal
          sharedData={incomingSharedQuiz}
          subjects={subjects}
          colors={colors}
          onConfirmImport={handleConfirmImportSharedQuiz}
          onDismiss={() => setIncomingSharedQuiz(null)}
        />
      )}

      <ToastBanner toast={toast} colors={colors} />
      </Animated.View>

      {showWelcomeSplash && (
        <WelcomeSplashScreen
          colors={colors}
          onWarpStart={triggerHomeWarpArrival}
          onFinish={() => setShowWelcomeSplash(false)}
        />
      )}

      {/* 3D Book-Open Hero Zoom Transition Overlay */}
      <BookOpenTransitionOverlay ref={bookOpenRef} />

      {/* Apple Celestial Silk Veil Theme Transition Overlay */}
      <ThemeTransitionOverlay ref={themeRippleRef} />

      {/* Web-Only Global Drag & Drop Importer (.docx / .pdf / .txt / .json) */}
      <WebDropZoneOverlay
        colors={colors}
        disabled={Boolean(examSession)}
        defaultSubjectId={selectedSubjectId || subjects[0]?.id || ''}
        onImportBackup={async parsed => {
          await storageService.importBackup(parsed);
          await reloadAllData();
          haptics.playCorrect();
          showToast(
            `Đã khôi phục ${parsed.subjects.length} môn & ${parsed.quizzes.length} bộ đề!`
          );
        }}
        onImportQuizDraft={async (draftQuiz, parsedCount, warning) => {
          let targetSubId = draftQuiz.subjectId;
          if (!targetSubId) {
            const autoSub: Subject = {
              id: generateId(),
              name: 'Tổng hợp',
              icon: 'BookOpen',
              color: colors.primary,
              createdAt: Date.now(),
            };
            await storageService.saveSubject(autoSub);
            await reloadAllData();
            targetSubId = autoSub.id;
          }
          setEditingQuiz({ ...draftQuiz, subjectId: targetSubId });
          if (warning) {
            showToast(warning, 'error');
          } else {
            haptics.playCorrect();
            showToast(
              parsedCount > 0
                ? `Đã nhận diện ${parsedCount} câu hỏi từ file thả vào!`
                : 'Đã mở file trong trình soạn đề — hãy kiểm tra & bổ sung câu hỏi.'
            );
          }
        }}
        showToast={showToast}
      />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <QuizNoteRoot />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  shell: { flex: 1 },
  bodyRow: { flex: 1, flexDirection: 'row' },
  centerFull: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
