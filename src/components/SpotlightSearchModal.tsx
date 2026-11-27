import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  View,
  Text,
  Modal,
  TextInput,
  ScrollView,
  TouchableOpacity,
  Pressable,
  Animated,
  Easing,
  Platform,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { Subject, Quiz, Question, MainTab } from '../types';
import {
  AppColors,
  TYPO,
  hexToRgba,
  resolveSubjectIonicon,
  softShadow,
  useResponsive,
} from '../theme/theme';
import { BouncePressable } from './AnimatedPrimitives';
import { getDaysUntilExam } from '../utils/parser';
import { haptics } from '../utils/haptics';

type SpotlightScope = 'all' | 'study' | 'actions';

export interface SpotlightSearchModalProps {
  visible: boolean;
  onClose: () => void;
  subjects: Subject[];
  quizzes: Quiz[];
  revisionCount: number;
  colors: AppColors;
  onSelectSubject: (subjectId: string) => void;
  onStartQuiz: (
    quiz: Quiz,
    mode?: 'practice' | 'exam',
    customQuestions?: Question[],
    isCustomMix?: boolean
  ) => void;
  onEditQuiz: (quiz: Quiz) => void;
  onNavigateTab: (tab: MainTab) => void;
  onOpenSettings: () => void;
  onOpenScanQR: () => void;
  onToggleDarkLight: () => void;
  onReplayWelcome: () => void;
}

type SpotlightItem =
  | {
      kind: 'subject';
      group: 'study';
      id: string;
      title: string;
      metaRight: string;
      accent: string;
      icon: keyof typeof Ionicons.glyphMap;
      subject: Subject;
      subQuizzes: Quiz[];
      questionCount: number;
      masteryPct: number;
      daysLeft: number | null;
    }
  | {
      kind: 'quiz';
      group: 'study';
      id: string;
      title: string;
      metaRight: string;
      accent: string;
      icon: keyof typeof Ionicons.glyphMap;
      quiz: Quiz;
      subject?: Subject;
    }
  | {
      kind: 'question';
      group: 'questions';
      id: string;
      title: string;
      metaRight: string;
      accent: string;
      icon: keyof typeof Ionicons.glyphMap;
      question: Question;
      quiz: Quiz;
      subject?: Subject;
    }
  | {
      kind: 'action';
      group: 'actions';
      id: string;
      title: string;
      description: string;
      accent: string;
      icon: keyof typeof Ionicons.glyphMap;
      keywords: string;
      keys?: string[];
      run: () => void;
    };

const SCOPES: { id: SpotlightScope; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'study', label: 'Học tập' },
  { id: 'actions', label: 'Lệnh' },
];

function normalizeVN(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase();
}

function HighlightedText({
  text,
  query,
  baseColor,
  highlightColor,
  style,
  numberOfLines = 1,
}: {
  text: string;
  query: string;
  baseColor: string;
  highlightColor: string;
  style?: object;
  numberOfLines?: number;
}) {
  const trimmed = query.replace(/^>/, '').trim();
  if (!trimmed) {
    return (
      <Text style={[style, { color: baseColor }]} numberOfLines={numberOfLines}>
        {text}
      </Text>
    );
  }
  const normText = normalizeVN(text);
  const normQuery = normalizeVN(trimmed);
  const idx = normText.indexOf(normQuery);
  if (idx === -1) {
    return (
      <Text style={[style, { color: baseColor }]} numberOfLines={numberOfLines}>
        {text}
      </Text>
    );
  }

  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + trimmed.length);
  const after = text.slice(idx + trimmed.length);

  return (
    <Text style={[style, { color: baseColor }]} numberOfLines={numberOfLines}>
      {before}
      <Text style={{ color: highlightColor, fontWeight: '700' }}>{match}</Text>
      {after}
    </Text>
  );
}

function Keycap({
  label,
  colors,
  onPress,
}: {
  label: string;
  colors: AppColors;
  onPress?: () => void;
}) {
  const bg = colors.isDark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(15, 23, 42, 0.06)';
  const content = (
    <View style={[styles.keycap, { backgroundColor: bg }]}>
      <Text style={[styles.keycapText, { color: colors.textSecondary }]}>{label}</Text>
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity onPress={onPress} activeOpacity={0.7}>
        {content}
      </TouchableOpacity>
    );
  }
  return content;
}

function StaggerResultRow({
  index,
  selected,
  item,
  query,
  colors,
  onPress,
  onHover,
}: {
  index: number;
  selected: boolean;
  item: SpotlightItem;
  query: string;
  colors: AppColors;
  onPress: () => void;
  onHover: () => void;
}) {
  const appear = useRef(new Animated.Value(0)).current;
  const slideY = useRef(new Animated.Value(8)).current;
  const focusAnim = useRef(new Animated.Value(selected ? 1 : 0)).current;

  useEffect(() => {
    const delay = Math.min(index * 18, 130);
    appear.setValue(0);
    slideY.setValue(8);
    Animated.parallel([
      Animated.timing(appear, {
        toValue: 1,
        duration: 180,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(slideY, {
        toValue: 0,
        speed: 24,
        bounciness: 4,
        delay,
        useNativeDriver: true,
      }),
    ]).start();
  }, [item.id]);

  // Smooth spring hover/selection motion (gentle forward glide + icon pop + return arrow reveal)
  useEffect(() => {
    Animated.spring(focusAnim, {
      toValue: selected ? 1 : 0,
      speed: 28,
      bounciness: 6,
      useNativeDriver: true,
    }).start();
  }, [selected]);

  const selectedBg = colors.isDark
    ? hexToRgba(item.accent, 0.17)
    : hexToRgba(item.accent, 0.11);
  const selectedBorder = hexToRgba(item.accent, colors.isDark ? 0.34 : 0.24);

  const nudgeX = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 4],
  });
  const iconScale = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.09],
  });
  const returnSlide = focusAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [8, 0],
  });

  return (
    <Animated.View
      style={{
        opacity: appear,
        transform: [{ translateY: slideY }],
      }}
    >
      <Pressable
        onPress={onPress}
        onHoverIn={onHover}
        style={({ pressed }) => [
          styles.resultRow,
          {
            borderWidth: 1,
            borderColor: selected ? selectedBorder : 'transparent',
            backgroundColor: selected ? selectedBg : 'transparent',
          },
          pressed && { opacity: 0.85, transform: [{ scale: 0.99 }] },
          Platform.OS === 'web'
            ? ({
                cursor: 'pointer',
                transition: 'background-color 150ms ease, border-color 150ms ease',
              } as unknown as ViewStyle)
            : undefined,
        ]}
      >
        <Animated.View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 11,
            flex: 1,
            minWidth: 0,
            transform: [{ translateX: nudgeX }],
          }}
        >
          <Animated.View
            style={[
              styles.resultIconBox,
              {
                backgroundColor: hexToRgba(
                  item.accent,
                  selected ? (colors.isDark ? 0.24 : 0.18) : colors.isDark ? 0.12 : 0.1
                ),
                borderWidth: 1,
                borderColor: selected ? hexToRgba(item.accent, 0.36) : 'transparent',
                transform: [{ scale: iconScale }],
              },
            ]}
          >
            <Ionicons name={item.icon} size={16} color={item.accent} />
          </Animated.View>

          <View style={{ flex: 1, minWidth: 0 }}>
            <HighlightedText
              text={item.title}
              query={query}
              baseColor={selected ? colors.text : colors.isDark ? '#E2E8F0' : colors.text}
              highlightColor={colors.primary}
              style={[styles.rowTitle, selected && { fontWeight: '600' }]}
              numberOfLines={1}
            />
          </View>
        </Animated.View>

        {item.kind === 'action' ? (
          <View style={styles.rowRightMeta}>
            {selected ? (
              <Animated.View
                style={{
                  opacity: focusAnim,
                  transform: [{ translateX: returnSlide }],
                }}
              >
                <Ionicons name="return-down-back" size={14} color={item.accent} />
              </Animated.View>
            ) : (
              item.keys?.map(k => <Keycap key={k} label={k} colors={colors} />)
            )}
          </View>
        ) : (
          <View style={styles.rowRightMeta}>
            <Text
              style={[
                styles.rowMetaText,
                { color: selected ? colors.textSecondary : colors.textMuted },
              ]}
            >
              {item.metaRight}
            </Text>
            {selected && (
              <Animated.View
                style={{
                  opacity: focusAnim,
                  transform: [{ translateX: returnSlide }],
                }}
              >
                <Ionicons name="return-down-back" size={14} color={item.accent} />
              </Animated.View>
            )}
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
}

/**
 * Borderless macOS Spotlight Global Search Overlay with Liquid-Glass Aesthetics,
 * Aurora Beam Entrance, Diagonal Glass Sheen Sweep, Inline Segmented Control,
 * Clean Single-Line List Rows, and Modern Preview Card.
 */
export function SpotlightSearchModal({
  visible,
  onClose,
  subjects,
  quizzes,
  revisionCount,
  colors,
  onSelectSubject,
  onStartQuiz,
  onEditQuiz,
  onNavigateTab,
  onOpenSettings,
  onOpenScanQR,
  onToggleDarkLight,
  onReplayWelcome,
}: SpotlightSearchModalProps) {
  const { isTablet, width, height } = useResponsive();
  const [mounted, setMounted] = useState(visible);
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<SpotlightScope>('all');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const isClosingRef = useRef(false);

  // Choreographed Animated Values
  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const panelScale = useRef(new Animated.Value(0.9)).current;
  const panelY = useRef(new Animated.Value(-22)).current;
  const panelOpacity = useRef(new Animated.Value(0)).current;
  const sheenX = useRef(new Animated.Value(-260)).current;
  const iconPop = useRef(new Animated.Value(0.7)).current;
  const iconSpin = useRef(new Animated.Value(0)).current;
  const previewFade = useRef(new Animated.Value(1)).current;
  const previewScale = useRef(new Animated.Value(1)).current;
  const previewY = useRef(new Animated.Value(0)).current;

  const finishClose = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;

    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 150,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(panelOpacity, {
        toValue: 0,
        duration: 140,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(panelScale, {
        toValue: 0.94,
        duration: 150,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(panelY, {
        toValue: -12,
        duration: 150,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      isClosingRef.current = false;
      setMounted(false);
      onClose();
    });
  }, [backdropOpacity, onClose, panelOpacity, panelScale, panelY]);

  useEffect(() => {
    if (visible) {
      isClosingRef.current = false;
      setMounted(true);
      setQuery('');
      setScope('all');
      setSelectedIndex(0);
      haptics.playSlide();

      backdropOpacity.setValue(0);
      panelScale.setValue(0.9);
      panelY.setValue(-24);
      panelOpacity.setValue(0);
      sheenX.setValue(-260);
      iconPop.setValue(0.65);
      iconSpin.setValue(0);

      Animated.parallel([
        Animated.timing(backdropOpacity, {
          toValue: 1,
          duration: 210,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(panelOpacity, {
          toValue: 1,
          duration: 190,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(panelScale, {
          toValue: 1,
          speed: 22,
          bounciness: 6,
          useNativeDriver: true,
        }),
        Animated.spring(panelY, {
          toValue: 0,
          speed: 22,
          bounciness: 6,
          useNativeDriver: true,
        }),
        Animated.sequence([
          Animated.spring(iconPop, {
            toValue: 1.14,
            speed: 26,
            bounciness: 10,
            useNativeDriver: true,
          }),
          Animated.spring(iconPop, {
            toValue: 1,
            speed: 22,
            bounciness: 6,
            useNativeDriver: true,
          }),
        ]),
        Animated.spring(iconSpin, {
          toValue: 1,
          speed: 18,
          bounciness: 7,
          useNativeDriver: true,
        }),
        Animated.timing(sheenX, {
          toValue: 860,
          duration: 680,
          delay: 70,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]).start();

      const focusTimer = setTimeout(() => {
        inputRef.current?.focus();
      }, 110);
      return () => {
        clearTimeout(focusTimer);
      };
    } else if (mounted && !isClosingRef.current) {
      finishClose();
    }
  }, [visible]);

  useEffect(() => {
    if (!visible || !query) return;
    iconPop.setValue(0.92);
    Animated.spring(iconPop, {
      toValue: 1,
      speed: 32,
      bounciness: 8,
      useNativeDriver: true,
    }).start();
  }, [query]);

  // Quick Commands (matching macOS Spotlight Command Launcher layout)
  const quickActions = useMemo<SpotlightItem[]>(
    () => [
      {
        kind: 'action',
        group: 'actions',
        id: 'act-home',
        title: 'Về Trang chủ (Tổng quan)',
        description: 'Quay về bảng điều khiển chính và danh sách môn học.',
        accent: '#38BDF8',
        icon: 'home-outline',
        keywords: 'trang chu home tong quan dashboard',
        keys: ['⌘', '1'],
        run: () => {
          finishClose();
          setTimeout(() => onNavigateTab('exam'), 140);
        },
      },
      {
        kind: 'action',
        group: 'actions',
        id: 'act-qr',
        title: 'Quét mã QR / Nhập link đề',
        description: 'Mở camera quét mã QR hoặc dán link chia sẻ bộ đề trực tiếp.',
        accent: colors.info,
        icon: 'qr-code-outline',
        keywords: 'quet qr scan camera chia se share link',
        keys: ['QR'],
        run: () => {
          finishClose();
          setTimeout(onOpenScanQR, 165);
        },
      },
      {
        kind: 'action',
        group: 'actions',
        id: 'act-flashcard',
        title: 'Mở Flashcard 3D',
        description: 'Ôn tập thẻ ghi nhớ lật 3D theo từng môn học.',
        accent: colors.primary,
        icon: 'layers-outline',
        keywords: 'flashcard the nho lat card on tap',
        keys: ['⌘', '2'],
        run: () => {
          finishClose();
          setTimeout(() => onNavigateTab('flashcard'), 140);
        },
      },
      {
        kind: 'action',
        group: 'actions',
        id: 'act-revision',
        title: 'Ôn câu hay sai',
        description:
          revisionCount > 0
            ? `Hiện có ${revisionCount} câu đánh dấu & làm sai cần củng cố.`
            : 'Kiểm tra danh sách các câu đã đánh dấu hoặc từng trả lời sai.',
        accent: colors.warning,
        icon: 'flame-outline',
        keywords: 'on cau sai revision bookmark danh dau',
        keys: revisionCount > 0 ? [`${revisionCount}`] : ['⌘', '3'],
        run: () => {
          finishClose();
          setTimeout(() => onNavigateTab('revision'), 140);
        },
      },
      {
        kind: 'action',
        group: 'actions',
        id: 'act-history',
        title: 'Lịch sử & Thống kê',
        description: 'Xem biểu đồ độ chính xác và các lượt làm bài gần đây.',
        accent: colors.success,
        icon: 'stats-chart-outline',
        keywords: 'lich su thong ke diem history analytics',
        keys: ['⌘', '4'],
        run: () => {
          finishClose();
          setTimeout(() => onNavigateTab('history'), 140);
        },
      },
      {
        kind: 'action',
        group: 'actions',
        id: 'act-settings',
        title: 'Cài đặt & Giao diện',
        description: 'Chuyển đổi OLED Obsidian & Lavender Light, cỡ chữ đề thi và sao lưu JSON.',
        accent: '#A855F7',
        icon: 'settings-outline',
        keywords: 'cai dat settings theme mau sac backup sao luu',
        keys: ['⌘', ','],
        run: () => {
          finishClose();
          setTimeout(onOpenSettings, 165);
        },
      },
      {
        kind: 'action',
        group: 'actions',
        id: 'act-theme-toggle',
        title: colors.isDark ? 'Chuyển sang Lavender Light' : 'Chuyển sang OLED Obsidian',
        description: 'Đổi nhanh giữa hai chủ đề chính OLED Obsidian và Lavender Light.',
        accent: colors.isDark ? '#F59E0B' : '#6366F1',
        icon: colors.isDark ? 'sunny-outline' : 'moon-outline',
        keywords: 'sang toi dark light mode giao dien theme',
        keys: ['⌘', 'D'],
        run: () => {
          onToggleDarkLight();
          haptics.playCorrect();
        },
      },
      {
        kind: 'action',
        group: 'actions',
        id: 'act-welcome',
        title: 'Phát lại màn hình chào Quizzz',
        description: 'Xem lại hoạt ảnh logo Quizzz tự vẽ & hiệu ứng Warp Zoom.',
        accent: '#EC4899',
        icon: 'sparkles-outline',
        keywords: 'welcome splash logo chao mung hoat anh warp',
        run: () => {
          finishClose();
          setTimeout(onReplayWelcome, 170);
        },
      },
    ],
    [
      colors,
      revisionCount,
      finishClose,
      onOpenScanQR,
      onNavigateTab,
      onOpenSettings,
      onToggleDarkLight,
      onReplayWelcome,
    ]
  );

  // Command prefix support: typing "> ..." focuses on commands just like macOS / VS Code
  const isCommandPrefix = query.trimStart().startsWith('>');
  const effectiveScope: SpotlightScope = isCommandPrefix ? 'actions' : scope;

  const { studyItems, questionItems, actionItems, flatResults } = useMemo(() => {
    const raw = query.trim();
    const q = normalizeVN(raw.replace(/^>/, '').trim());

    const subjectMap = new Map<string, Subject>();
    subjects.forEach(s => subjectMap.set(s.id, s));

    const study: SpotlightItem[] = [];
    const questions: SpotlightItem[] = [];
    const actions: SpotlightItem[] = [];

    // Subjects & Quizzes
    if (effectiveScope === 'all' || effectiveScope === 'study') {
      subjects.forEach(sub => {
        if (q && !normalizeVN(sub.name).includes(q)) return;
        const subQuizzes = quizzes.filter(qz => qz.subjectId === sub.id);
        const questionCount = subQuizzes.reduce((s, qz) => s + qz.questions.length, 0);
        const mastered = subQuizzes.reduce(
          (s, qz) => s + qz.questions.filter(item => (item.correctStreak || 0) >= 1).length,
          0
        );
        const masteryPct = questionCount > 0 ? Math.round((mastered / questionCount) * 100) : 0;
        const daysLeft = sub.examDate ? getDaysUntilExam(sub.examDate) : null;

        study.push({
          kind: 'subject',
          group: 'study',
          id: `sub-${sub.id}`,
          title: sub.name,
          metaRight: 'Môn học',
          accent: sub.color || colors.primary,
          icon: resolveSubjectIonicon(sub.icon) as keyof typeof Ionicons.glyphMap,
          subject: sub,
          subQuizzes,
          questionCount,
          masteryPct,
          daysLeft,
        });
      });

      const sortedQuizzes = [...quizzes].sort((a, b) => b.updatedAt - a.updatedAt);
      let quizMatches = 0;
      for (const qz of sortedQuizzes) {
        const sub = subjectMap.get(qz.subjectId);
        const haystack = normalizeVN(
          `${qz.title} ${qz.description || ''} ${sub?.name || ''}`
        );
        if (q && !haystack.includes(q)) continue;
        if (!q && effectiveScope === 'all' && quizMatches >= 3) break;
        quizMatches++;

        study.push({
          kind: 'quiz',
          group: 'study',
          id: `quiz-${qz.id}`,
          title: qz.title,
          metaRight: `${qz.questions.length} câu`,
          accent: sub?.color || colors.info,
          icon: 'document-text-outline',
          quiz: qz,
          subject: sub,
        });
      }

      // Questions (shown when typing >= 2 characters)
      if (q.length >= 2) {
        let qMatches = 0;
        outer: for (const qz of quizzes) {
          const sub = subjectMap.get(qz.subjectId);
          for (const question of qz.questions) {
            const optText = (question.options || []).map(o => o.text).join(' ');
            const haystack = normalizeVN(
              `${question.content} ${optText} ${question.explanation || ''}`
            );
            if (!haystack.includes(q)) continue;
            questions.push({
              kind: 'question',
              group: 'questions',
              id: `q-${qz.id}-${question.id}`,
              title: question.content.replace(/\s+/g, ' ').trim(),
              metaRight: 'Câu hỏi',
              accent: colors.warning,
              icon: 'help-circle-outline',
              question,
              quiz: qz,
              subject: sub,
            });
            qMatches++;
            if (qMatches >= 8) break outer;
          }
        }
      }
    }

    // Actions
    if (effectiveScope === 'all' || effectiveScope === 'actions') {
      for (const act of quickActions) {
        if (act.kind !== 'action') continue;
        if (q) {
          const haystack = normalizeVN(`${act.title} ${act.description} ${act.keywords}`);
          if (!haystack.includes(q)) continue;
        }
        actions.push(act);
      }
    }

    return {
      studyItems: study,
      questionItems: questions,
      actionItems: actions,
      flatResults: [...study, ...questions, ...actions],
    };
  }, [query, effectiveScope, subjects, quizzes, quickActions, colors]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, scope]);

  const activeItem =
    flatResults[Math.min(selectedIndex, Math.max(0, flatResults.length - 1))] || null;

  useEffect(() => {
    if (!activeItem) return;
    previewFade.setValue(0.35);
    previewScale.setValue(0.95);
    previewY.setValue(8);
    Animated.parallel([
      Animated.timing(previewFade, {
        toValue: 1,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(previewScale, {
        toValue: 1,
        speed: 26,
        bounciness: 6,
        useNativeDriver: true,
      }),
      Animated.spring(previewY, {
        toValue: 0,
        speed: 26,
        bounciness: 5,
        useNativeDriver: true,
      }),
    ]).start();
  }, [activeItem?.id]);

  const executeItem = useCallback(
    (item: SpotlightItem) => {
      haptics.playSelect();
      if (item.kind === 'subject') {
        finishClose();
        setTimeout(() => onSelectSubject(item.subject.id), 140);
      } else if (item.kind === 'quiz') {
        finishClose();
        setTimeout(() => onStartQuiz(item.quiz, 'practice'), 150);
      } else if (item.kind === 'question') {
        finishClose();
        setTimeout(() => onStartQuiz(item.quiz, 'practice', [item.question], true), 150);
      } else {
        item.run();
      }
    },
    [finishClose, onSelectSubject, onStartQuiz]
  );

  // Keyboard shortcuts (Web & iPad hardware keyboard)
  useEffect(() => {
    if (Platform.OS !== 'web' || !visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        finishClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex(prev => (flatResults.length > 0 ? (prev + 1) % flatResults.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex(prev =>
          flatResults.length > 0 ? (prev - 1 + flatResults.length) % flatResults.length : 0
        );
      } else if (e.key === 'Enter' && activeItem) {
        e.preventDefault();
        executeItem(activeItem);
      } else if (e.key === 'Tab') {
        e.preventDefault();
        const idx = SCOPES.findIndex(s => s.id === scope);
        setScope(SCOPES[(idx + 1) % SCOPES.length].id);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, flatResults, activeItem, scope, finishClose, executeItem]);

  if (!mounted) return null;

  const panelWidth = isTablet ? Math.min(width - 48, 780) : Math.min(width - 24, 520);
  const maxBodyHeight = Math.min(height * (isTablet ? 0.54 : 0.58), 430);

  const webBackdropBlur: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(9px) saturate(135%)',
          WebkitBackdropFilter: 'blur(9px) saturate(135%)',
        } as unknown as ViewStyle)
      : undefined;

  const webPanelGlass: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(30px) saturate(185%)',
          WebkitBackdropFilter: 'blur(30px) saturate(185%)',
        } as unknown as ViewStyle)
      : undefined;

  // Theme-synchronized frosted surfaces (100% derived from active OLED Obsidian / Lavender Light tokens)
  const panelBg =
    Platform.OS === 'web'
      ? hexToRgba(colors.sidebarBg, colors.isDark ? 0.84 : 0.88)
      : hexToRgba(colors.sidebarBg, colors.isDark ? 0.68 : 0.74);
  const previewCardBg = hexToRgba(colors.card, colors.isDark ? 0.82 : 0.92);
  const recessedBoxBg = hexToRgba(colors.bg, colors.isDark ? 0.72 : 0.86);
  const segmentTrackBg = hexToRgba(colors.cardAlt, colors.isDark ? 0.85 : 0.95);
  const segmentActiveBg = colors.card;
  const footerBg = hexToRgba(colors.bg, colors.isDark ? 0.56 : 0.72);

  const iconRotate = iconSpin.interpolate({
    inputRange: [0, 1],
    outputRange: ['-24deg', '0deg'],
  });

  // Render floating borderless right preview card (iPad / Web)
  const renderPreviewCard = () => {
    if (!isTablet || !activeItem) return null;

    let previewSubtitle = '';
    let footerLeft = '';
    let primaryActionLabel = 'Mở';

    if (activeItem.kind === 'subject') {
      previewSubtitle = `Môn học · ${activeItem.questionCount} câu`;
      footerLeft = `${activeItem.subQuizzes.length} bộ đề · Đã thuộc ${activeItem.masteryPct}%`;
      primaryActionLabel = 'Mở môn';
    } else if (activeItem.kind === 'quiz') {
      previewSubtitle = `${activeItem.subject?.name || 'Bộ đề'} · ${activeItem.quiz.timeLimitMinutes} phút`;
      footerLeft = `${activeItem.quiz.questions.length} câu hỏi`;
      primaryActionLabel = 'Luyện tập';
    } else if (activeItem.kind === 'question') {
      previewSubtitle = activeItem.quiz.title;
      footerLeft = activeItem.subject?.name || 'Câu hỏi';
      primaryActionLabel = 'Luyện câu này';
    } else {
      previewSubtitle = 'Lệnh nhanh';
      footerLeft = 'Chạm hoặc nhấn ↵';
      primaryActionLabel = 'Thực hiện';
    }

    // Centered Hero Command Preview (matching macOS Spotlight Command Card)
    if (activeItem.kind === 'action') {
      return (
        <Animated.View
          style={[
            styles.previewOuter,
            {
              opacity: previewFade,
              transform: [{ translateY: previewY }, { scale: previewScale }],
            },
          ]}
        >
          <View
            style={[
              styles.previewCard,
              styles.heroActionPreviewCard,
              { backgroundColor: previewCardBg },
            ]}
          >
            {/* Soft Ambient Halo behind Hero Icon */}
            <View style={styles.heroIconWrap}>
              <View
                pointerEvents="none"
                style={[
                  styles.heroIconGlow,
                  { backgroundColor: hexToRgba(activeItem.accent, colors.isDark ? 0.24 : 0.16) },
                ]}
              />
              <View
                style={[
                  styles.heroIconTile,
                  {
                    backgroundColor: hexToRgba(activeItem.accent, colors.isDark ? 0.16 : 0.12),
                    borderColor: hexToRgba(activeItem.accent, colors.isDark ? 0.35 : 0.22),
                  },
                ]}
              >
                <Ionicons name={activeItem.icon} size={28} color={activeItem.accent} />
              </View>
            </View>

            <View style={{ alignItems: 'center', gap: 6, paddingHorizontal: 8 }}>
              <Text
                style={[styles.heroActionTitle, { color: colors.text }]}
                numberOfLines={2}
              >
                {activeItem.title}
              </Text>
              <Text
                style={[styles.heroActionDesc, { color: colors.textMuted }]}
                numberOfLines={3}
              >
                {activeItem.description}
              </Text>
            </View>

            <BouncePressable
              onPress={() => executeItem(activeItem)}
              scaleTo={0.95}
              contentStyle={[
                styles.heroRunPill,
                { backgroundColor: colors.primary },
                Platform.OS === 'web'
                  ? ({
                      boxShadow: `0 8px 24px -4px ${hexToRgba(colors.primary, 0.55)}`,
                    } as unknown as ViewStyle)
                  : undefined,
              ]}
            >
              <Text style={styles.heroRunPillText}>Chạy lệnh</Text>
              <Ionicons name="return-down-back" size={14} color="#FFFFFF" />
            </BouncePressable>

            {activeItem.keys && activeItem.keys.length > 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }}>
                {activeItem.keys.map(k => (
                  <Keycap key={k} label={k} colors={colors} />
                ))}
              </View>
            )}
          </View>
        </Animated.View>
      );
    }

    return (
      <Animated.View
        style={[
          styles.previewOuter,
          {
            opacity: previewFade,
            transform: [{ translateY: previewY }, { scale: previewScale }],
          },
        ]}
      >
        <View style={[styles.previewCard, { backgroundColor: previewCardBg }]}>
          {/* Compact Top Header */}
          <View style={styles.previewTopRow}>
            <View
              style={[
                styles.previewTopIcon,
                { backgroundColor: hexToRgba(activeItem.accent, colors.isDark ? 0.2 : 0.14) },
              ]}
            >
              <Ionicons name={activeItem.icon} size={18} color={activeItem.accent} />
            </View>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text style={[styles.previewTitle, { color: colors.text }]} numberOfLines={1}>
                {activeItem.title}
              </Text>
              <Text style={[styles.previewMeta, { color: colors.textMuted }]} numberOfLines={1}>
                {previewSubtitle}
              </Text>
            </View>
          </View>

          {/* Recessed Rich Preview Box */}
          <View style={[styles.recessedBox, { backgroundColor: recessedBoxBg }]}>
            {activeItem.kind === 'subject' && (
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                {activeItem.daysLeft !== null && activeItem.daysLeft >= 0 && (
                  <View
                    style={[
                      styles.inlineBadgeRow,
                      { backgroundColor: hexToRgba(colors.primary, 0.14) },
                    ]}
                  >
                    <Ionicons name="calendar-outline" size={13} color={colors.primary} />
                    <Text style={[styles.inlineBadgeText, { color: colors.primary }]}>
                      {activeItem.daysLeft === 0
                        ? 'Thi hôm nay'
                        : `Còn ${activeItem.daysLeft} ngày đến kỳ thi`}
                    </Text>
                  </View>
                )}

                {activeItem.subQuizzes.length === 0 ? (
                  <Text style={[styles.recessedMuted, { color: colors.textMuted }]}>
                    Chưa có bộ đề nào trong môn này. Mở môn để nhập nhanh từ văn bản hoặc quét ảnh OCR.
                  </Text>
                ) : (
                  activeItem.subQuizzes.slice(0, 5).map((qz, idx) => (
                    <TouchableOpacity
                      key={qz.id}
                      activeOpacity={0.7}
                      onPress={() => {
                        haptics.playSelect();
                        finishClose();
                        setTimeout(() => onStartQuiz(qz, 'practice'), 150);
                      }}
                      style={styles.recessedLine}
                    >
                      <Text style={[styles.lineIndex, { color: colors.textMuted }]}>
                        {idx + 1}
                      </Text>
                      <Text
                        style={[styles.lineText, { color: colors.text }]}
                        numberOfLines={1}
                      >
                        {qz.title}
                      </Text>
                      <Text style={[styles.lineStat, { color: colors.textMuted }]}>
                        {qz.questions.length} câu
                      </Text>
                    </TouchableOpacity>
                  ))
                )}
              </ScrollView>
            )}

            {activeItem.kind === 'quiz' && (
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 9 }}>
                {activeItem.quiz.questions.length === 0 ? (
                  <Text style={[styles.recessedMuted, { color: colors.textMuted }]}>
                    Bộ đề chưa có câu hỏi nào.
                  </Text>
                ) : (
                  activeItem.quiz.questions.slice(0, 4).map((q, idx) => (
                    <View key={q.id} style={styles.recessedLine}>
                      <Text style={[styles.lineIndex, { color: colors.primary }]}>
                        {idx + 1}
                      </Text>
                      <Text
                        style={[styles.lineText, { color: colors.textSecondary }]}
                        numberOfLines={2}
                      >
                        {q.content.replace(/\s+/g, ' ').trim()}
                      </Text>
                    </View>
                  ))
                )}
              </ScrollView>
            )}

            {activeItem.kind === 'question' && (
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                <Text style={[styles.lineText, { color: colors.text, fontWeight: '500' }]} numberOfLines={3}>
                  {activeItem.question.content.replace(/\s+/g, ' ').trim()}
                </Text>
                {(activeItem.question.options || []).slice(0, 4).map((opt, idx) => {
                  const isCorrect = (activeItem.question.correctOptionId || '')
                    .split(',')
                    .map(s => s.trim())
                    .includes(opt.id);
                  return (
                    <View key={opt.id} style={styles.recessedLine}>
                      <Text
                        style={[
                          styles.lineIndex,
                          { color: isCorrect ? colors.success : colors.textMuted },
                        ]}
                      >
                        {String.fromCharCode(65 + idx)}
                      </Text>
                      <Text
                        style={[
                          styles.lineText,
                          { color: isCorrect ? colors.success : colors.textSecondary },
                        ]}
                        numberOfLines={2}
                      >
                        {opt.text}
                      </Text>
                    </View>
                  );
                })}
              </ScrollView>
            )}
          </View>

          {/* Sleek Modern Card Footer Actions */}
          <View style={styles.previewFooter}>
            <Text style={[styles.previewFooterMeta, { color: colors.textMuted }]} numberOfLines={1}>
              {footerLeft}
            </Text>

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              {activeItem.kind === 'quiz' && (
                <>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => {
                      haptics.playSelect();
                      finishClose();
                      setTimeout(() => onEditQuiz(activeItem.quiz), 150);
                    }}
                  >
                    <Text style={[styles.subtleActionLink, { color: colors.textSecondary }]}>
                      Sửa
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => {
                      haptics.playSelect();
                      finishClose();
                      setTimeout(() => onStartQuiz(activeItem.quiz, 'exam'), 150);
                    }}
                  >
                    <Text style={[styles.subtleActionLink, { color: colors.textSecondary }]}>
                      Thi thử
                    </Text>
                  </TouchableOpacity>
                </>
              )}

              <BouncePressable
                onPress={() => executeItem(activeItem)}
                scaleTo={0.94}
                contentStyle={styles.inlinePrimaryAction}
              >
                <Text style={[styles.inlinePrimaryText, { color: colors.primary }]}>
                  {primaryActionLabel}
                </Text>
                <Ionicons name="return-down-back" size={14} color={colors.primary} />
              </BouncePressable>
            </View>
          </View>
        </View>
      </Animated.View>
    );
  };

  let runningIndex = 0;

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={finishClose}
    >
      <View style={styles.root}>
        {/* See-Through Frosted Glass Backdrop (underlying dashboard clearly visible & softly blurred) */}
        <Animated.View
          style={[
            styles.backdrop,
            {
              opacity: backdropOpacity,
              backgroundColor:
                Platform.OS === 'web'
                  ? hexToRgba(colors.bg, colors.isDark ? 0.36 : 0.24)
                  : hexToRgba(colors.bg, colors.isDark ? 0.22 : 0.14),
            },
            webBackdropBlur,
          ]}
        >
          {Platform.OS !== 'web' && (
            <BlurView
              intensity={24}
              tint={colors.isDark ? 'dark' : 'light'}
              style={styles.absFill}
            />
          )}
          <Pressable style={styles.fullPress} onPress={finishClose} />
        </Animated.View>

        {/* Borderless Translucent macOS Spotlight Panel */}
        <Animated.View
          style={[
            styles.panelWrap,
            {
              marginTop: isTablet ? Math.max(58, height * 0.11) : Math.max(46, height * 0.08),
              width: panelWidth,
              opacity: panelOpacity,
              transform: [{ translateY: panelY }, { scale: panelScale }],
            },
            softShadow(colors.isDark, 'lg'),
          ]}
        >
          <View
            style={[
              styles.panel,
              { backgroundColor: panelBg },
              webPanelGlass,
            ]}
          >
            {/* Real Native iOS Frosted Glass Surface inside Spotlight */}
            {Platform.OS !== 'web' && (
              <BlurView
                intensity={60}
                tint={colors.isDark ? 'dark' : 'light'}
                style={styles.absFill}
              />
            )}

            {/* Subtle Specular Glass Top Sheen */}
            <LinearGradient
              pointerEvents="none"
              colors={
                colors.isDark
                  ? ['rgba(255,255,255,0.06)', 'rgba(255,255,255,0)']
                  : ['rgba(255,255,255,0.85)', 'rgba(255,255,255,0)']
              }
              style={styles.topSpecular}
            />

            {/* Animated Diagonal Light Sheen Sweep */}
            <Animated.View
              pointerEvents="none"
              style={[
                styles.sheenBeam,
                {
                  transform: [{ translateX: sheenX }, { skewX: '-22deg' }],
                },
              ]}
            >
              <LinearGradient
                colors={[
                  'rgba(255,255,255,0)',
                  colors.isDark ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.7)',
                  'rgba(255,255,255,0)',
                ]}
                start={{ x: 0, y: 0.5 }}
                end={{ x: 1, y: 0.5 }}
                style={{ flex: 1 }}
              />
            </Animated.View>

            {/* Unified Top Search Row + Inline Segmented Control */}
            <View style={styles.searchRow}>
              <Animated.View
                style={{
                  transform: [{ scale: iconPop }, { rotate: iconRotate }],
                }}
              >
                <Ionicons name="search" size={21} color={colors.textMuted} />
              </Animated.View>

              <TextInput
                ref={inputRef}
                value={query}
                onChangeText={setQuery}
                placeholder={
                  isTablet
                    ? 'Tìm kiếm Spotlight — môn, đề hoặc gõ > lệnh'
                    : 'Tìm kiếm Spotlight...'
                }
                placeholderTextColor={colors.textMuted}
                returnKeyType="search"
                autoCorrect={false}
                autoCapitalize="none"
                onSubmitEditing={() => {
                  if (activeItem) executeItem(activeItem);
                }}
                style={[
                  styles.searchInput,
                  { color: colors.text },
                  Platform.OS === 'web'
                    ? ({ outlineStyle: 'none' } as unknown as object)
                    : undefined,
                ]}
              />

              {query.length > 0 && (
                <TouchableOpacity
                  onPress={() => {
                    haptics.playSelect();
                    setQuery('');
                    inputRef.current?.focus();
                  }}
                  style={[
                    styles.clearBtn,
                    {
                      backgroundColor: colors.isDark
                        ? 'rgba(255,255,255,0.08)'
                        : 'rgba(15,23,42,0.07)',
                    },
                  ]}
                >
                  <Ionicons name="close" size={13} color={colors.textSecondary} />
                </TouchableOpacity>
              )}

              {/* Inline Segmented Scope Switcher (Tất cả | Học tập | Lệnh) */}
              <View style={[styles.segmentTrack, { backgroundColor: segmentTrackBg }]}>
                {SCOPES.map(s => {
                  const active = effectiveScope === s.id;
                  return (
                    <TouchableOpacity
                      key={s.id}
                      activeOpacity={0.75}
                      onPress={() => {
                        haptics.playSelect();
                        if (isCommandPrefix && s.id !== 'actions') {
                          setQuery(query.replace(/^>\s*/, ''));
                        }
                        setScope(s.id);
                      }}
                      style={[
                        styles.segmentBtn,
                        active && { backgroundColor: segmentActiveBg },
                      ]}
                    >
                      <Text
                        style={[
                          styles.segmentText,
                          {
                            color: active ? colors.text : colors.textMuted,
                            fontWeight: active ? '600' : '500',
                          },
                        ]}
                      >
                        {s.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Borderless 2-Pane Body */}
            <View style={[styles.bodyArea, { maxHeight: maxBodyHeight }]}>
              <ScrollView
                style={{ flex: 1.08 }}
                contentContainerStyle={styles.listContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {flatResults.length === 0 ? (
                  <View style={styles.emptyBox}>
                    <Ionicons name="search-outline" size={26} color={colors.textMuted} />
                    <Text style={[TYPO.subhead, { color: colors.textSecondary }]}>
                      Không tìm thấy kết quả phù hợp
                    </Text>
                  </View>
                ) : (
                  <>
                    {/* Group 1: Môn học & Bộ đề */}
                    {studyItems.length > 0 && (
                      <View style={styles.groupBlock}>
                        <Text style={[styles.groupEyebrow, { color: colors.textMuted }]}>
                          MÔN HỌC & BỘ ĐỀ
                        </Text>
                        {studyItems.map(item => {
                          const idx = runningIndex++;
                          return (
                            <StaggerResultRow
                              key={item.id}
                              index={idx}
                              selected={idx === selectedIndex}
                              item={item}
                              query={query}
                              colors={colors}
                              onHover={() => setSelectedIndex(idx)}
                              onPress={() => executeItem(item)}
                            />
                          );
                        })}
                      </View>
                    )}

                    {/* Group 2: Câu hỏi */}
                    {questionItems.length > 0 && (
                      <View style={styles.groupBlock}>
                        <Text style={[styles.groupEyebrow, { color: colors.textMuted }]}>
                          CÂU HỎI KHỚP TỪ KHÓA
                        </Text>
                        {questionItems.map(item => {
                          const idx = runningIndex++;
                          return (
                            <StaggerResultRow
                              key={item.id}
                              index={idx}
                              selected={idx === selectedIndex}
                              item={item}
                              query={query}
                              colors={colors}
                              onHover={() => setSelectedIndex(idx)}
                              onPress={() => executeItem(item)}
                            />
                          );
                        })}
                      </View>
                    )}

                    {/* Group 3: Lệnh nhanh */}
                    {actionItems.length > 0 && (
                      <View style={styles.groupBlock}>
                        <Text style={[styles.groupEyebrow, { color: colors.textMuted }]}>
                          LỆNH NHANH
                        </Text>
                        {actionItems.map(item => {
                          const idx = runningIndex++;
                          return (
                            <StaggerResultRow
                              key={item.id}
                              index={idx}
                              selected={idx === selectedIndex}
                              item={item}
                              query={query}
                              colors={colors}
                              onHover={() => setSelectedIndex(idx)}
                              onPress={() => executeItem(item)}
                            />
                          );
                        })}
                      </View>
                    )}
                  </>
                )}
              </ScrollView>

              {renderPreviewCard()}
            </View>

            {/* Minimal Borderless Footer with Crisp Keycaps */}
            <View style={[styles.footerBar, { backgroundColor: footerBg }]}>
              <View style={styles.footerLeft}>
                {isTablet ? (
                  <>
                    <View style={styles.footerHintGroup}>
                      <Keycap label="↑" colors={colors} />
                      <Keycap label="↓" colors={colors} />
                      <Text style={[styles.footerLabel, { color: colors.textMuted }]}>Chọn</Text>
                    </View>
                    <View style={styles.footerHintGroup}>
                      <Keycap label="↵" colors={colors} />
                      <Text style={[styles.footerLabel, { color: colors.textMuted }]}>Mở</Text>
                    </View>
                    <View style={styles.footerHintGroup}>
                      <Keycap label="Tab" colors={colors} />
                      <Text style={[styles.footerLabel, { color: colors.textMuted }]}>Đổi mục</Text>
                    </View>
                  </>
                ) : (
                  <Text style={[styles.footerLabel, { color: colors.textMuted }]}>
                    Chạm để mở nhanh
                  </Text>
                )}
              </View>

              <View style={styles.footerRight}>
                <Text style={[styles.footerLabel, { color: colors.textMuted }]}>
                  {flatResults.length} kết quả
                </Text>
                <Keycap label="ESC" colors={colors} onPress={finishClose} />
              </View>
            </View>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  absFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  fullPress: {
    flex: 1,
  },
  panelWrap: {
    borderRadius: 22,
  },
  panel: {
    borderRadius: 22,
    overflow: 'hidden',
    position: 'relative',
  },
  topSpecular: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 60,
  },
  sheenBeam: {
    position: 'absolute',
    top: -10,
    bottom: -10,
    width: 110,
    zIndex: 5,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingTop: 15,
    paddingBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '400',
    paddingVertical: 5,
    letterSpacing: -0.15,
  },
  clearBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    padding: 3,
    gap: 2,
  },
  segmentBtn: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  segmentText: {
    fontSize: 12,
  },
  bodyArea: {
    flexDirection: 'row',
    minHeight: 260,
  },
  listContent: {
    paddingHorizontal: 12,
    paddingTop: 2,
    paddingBottom: 14,
    gap: 12,
  },
  groupBlock: {
    gap: 2,
  },
  groupEyebrow: {
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 0.7,
    paddingHorizontal: 10,
    paddingTop: 4,
    paddingBottom: 5,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 12,
  },
  resultIconBox: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTitle: {
    fontSize: 14,
    fontWeight: '500',
    letterSpacing: -0.1,
  },
  rowRightMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rowMetaText: {
    fontSize: 12,
    fontWeight: '400',
  },
  emptyBox: {
    paddingVertical: 54,
    alignItems: 'center',
    gap: 10,
  },
  previewOuter: {
    flex: 0.95,
    paddingTop: 6,
    paddingBottom: 14,
    paddingRight: 14,
    paddingLeft: 4,
  },
  previewCard: {
    flex: 1,
    borderRadius: 16,
    padding: 14,
    gap: 12,
  },
  heroActionPreviewCard: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingHorizontal: 22,
    paddingVertical: 28,
  },
  heroIconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroIconGlow: {
    position: 'absolute',
    width: 94,
    height: 94,
    borderRadius: 47,
  },
  heroIconTile: {
    width: 62,
    height: 62,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroActionTitle: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  heroActionDesc: {
    fontSize: 12.5,
    lineHeight: 18,
    textAlign: 'center',
  },
  heroRunPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 22,
    height: 40,
    borderRadius: 999,
  },
  heroRunPillText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '600',
  },
  previewTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
  },
  previewTopIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    letterSpacing: -0.15,
  },
  previewMeta: {
    fontSize: 11.5,
    fontWeight: '400',
  },
  recessedBox: {
    flex: 1,
    borderRadius: 13,
    padding: 13,
    minHeight: 160,
  },
  recessedMuted: {
    fontSize: 12.5,
    lineHeight: 19,
  },
  inlineBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginBottom: 2,
  },
  inlineBadgeText: {
    fontSize: 11.5,
    fontWeight: '600',
  },
  recessedLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
  lineIndex: {
    fontSize: 12,
    fontWeight: '600',
    width: 16,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  lineText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
  },
  lineStat: {
    fontSize: 11.5,
    fontVariant: ['tabular-nums'],
  },
  previewFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingTop: 2,
  },
  previewFooterMeta: {
    fontSize: 11.5,
    flex: 1,
  },
  subtleActionLink: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  inlinePrimaryAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  inlinePrimaryText: {
    fontSize: 13,
    fontWeight: '600',
  },
  footerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 9,
  },
  footerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  footerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  footerHintGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  footerLabel: {
    fontSize: 11.5,
  },
  keycap: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keycapText: {
    fontSize: 10.5,
    fontWeight: '600',
  },
});
