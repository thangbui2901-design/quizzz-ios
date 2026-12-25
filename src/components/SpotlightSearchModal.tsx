import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  View,
  Text,
  Modal,
  TextInput,
  ScrollView,
  Pressable,
  Animated,
  Easing,
  Platform,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import Svg, { Circle, Defs, RadialGradient, Stop, Rect } from 'react-native-svg';
import Ionicons from './AppIcon';
import { Subject, Quiz, Question, MainTab } from '../types';
import {
  AppColors,
  MODAL_SUPPORTED_ORIENTATIONS,
  hexToRgba,
  resolveSubjectIonicon,
  softShadow,
  useResponsive,
} from '../theme/theme';
import { SlidingSegmentedControl, getGlobalReduceMotion } from './AnimatedPrimitives';
import { getDaysUntilExam, isQuestionReady } from '../utils/parser';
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
  onOpenQuickImport?: () => void;
  onToggleDarkLight: () => void;
  onReplayWelcome: () => void;
}

type SpotlightItem =
  | {
      kind: 'subject';
      group: 'subjects';
      id: string;
      title: string;
      metaRight: string;
      accent: string;
      icon: keyof typeof Ionicons.glyphMap;
      subject: Subject;
      subQuizzes: Quiz[];
      questionCount: number;
      masteredCount: number;
      masteryPct: number;
      daysLeft: number | null;
    }
  | {
      kind: 'quiz';
      group: 'quizzes';
      id: string;
      title: string;
      metaRight: string;
      accent: string;
      icon: keyof typeof Ionicons.glyphMap;
      quiz: Quiz;
      subject?: Subject;
      readyCount: number;
      masteryPct: number;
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

const WEB_INPUT_CLEAN =
  Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as object) : undefined;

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

/** Crisp Apple-style sculpted squircle icon (matches Home Screen subject cards). */
function SculptedSquircle({
  icon,
  color,
  size = 34,
  solid = true,
  isDark = true,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  size?: number;
  solid?: boolean;
  isDark?: boolean;
}) {
  const radius = Math.round(size * 0.295);
  const iconSize = Math.round(size * 0.48);

  return (
    <View
      style={[
        {
          width: size,
          height: size,
          borderRadius: radius,
          backgroundColor: solid ? color : hexToRgba(color, isDark ? 0.18 : 0.12),
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        },
        solid && Platform.OS === 'web'
          ? ({
              boxShadow: `0 8px 18px -6px ${hexToRgba(color, isDark ? 0.55 : 0.42)}, inset 0 1px 0 rgba(255,255,255,0.28)`,
            } as unknown as ViewStyle)
          : undefined,
      ]}
    >
      {solid && (
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(255,255,255,0.22)', 'rgba(255,255,255,0)', 'rgba(0,0,0,0.14)']}
          start={{ x: 0.2, y: 0 }}
          end={{ x: 0.8, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      )}
      <Ionicons name={icon} size={iconSize} color={solid ? '#FFFFFF' : color} />
    </View>
  );
}

/** Delicate SVG Circular Mastery Ring for the Preview Stage. */
function SpotlightMasteryRing({
  percent,
  color,
  trackColor,
  textColor,
  size = 48,
}: {
  percent: number;
  color: string;
  trackColor: string;
  textColor: string;
  size?: number;
}) {
  const strokeWidth = 4;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circumference * (1 - clamped / 100);

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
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
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={offset}
          strokeLinecap="round"
          fill="none"
        />
      </Svg>
      <Text
        style={{
          position: 'absolute',
          fontSize: 11,
          fontWeight: '700',
          color: textColor,
          fontVariant: ['tabular-nums'],
        }}
      >
        {clamped}%
      </Text>
    </View>
  );
}

function Keycap({ label, colors }: { label: string; colors: AppColors }) {
  return (
    <View
      style={[
        styles.keycap,
        {
          backgroundColor: colors.isDark
            ? 'rgba(255,255,255,0.08)'
            : 'rgba(15,23,42,0.06)',
        },
      ]}
    >
      <Text style={[styles.keycapText, { color: colors.textSecondary }]}>{label}</Text>
    </View>
  );
}

function SpotlightDesktopRow({
  item,
  selected,
  query,
  colors,
  onPress,
  onHover,
}: {
  item: SpotlightItem;
  selected: boolean;
  query: string;
  colors: AppColors;
  onPress: () => void;
  onHover: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      onHoverIn={onHover}
      style={({ pressed }) => [
        styles.desktopRow,
        {
          backgroundColor: selected
            ? colors.isDark
              ? 'rgba(255,255,255,0.105)'
              : 'rgba(15,23,42,0.065)'
            : 'transparent',
          opacity: pressed ? 0.78 : 1,
        },
        selected && Platform.OS === 'web'
          ? ({
              boxShadow: colors.isDark
                ? 'inset 0 1px 0 rgba(255,255,255,0.12)'
                : 'inset 0 1px 0 rgba(255,255,255,0.85)',
            } as unknown as ViewStyle)
          : undefined,
        Platform.OS === 'web'
          ? ({
              cursor: 'pointer',
              transition: 'background-color 110ms ease',
            } as unknown as ViewStyle)
          : undefined,
      ]}
    >
      <SculptedSquircle
        icon={item.icon}
        color={item.accent}
        size={32}
        solid={selected}
        isDark={colors.isDark}
      />

      <View style={{ flex: 1, minWidth: 0 }}>
        <HighlightedText
          text={item.title}
          query={query}
          baseColor={colors.text}
          highlightColor={colors.primary}
          style={{
            fontSize: 14,
            fontWeight: selected ? '600' : '500',
            letterSpacing: -0.15,
          }}
          numberOfLines={1}
        />
      </View>

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        {item.kind === 'action' ? (
          selected ? (
            <Ionicons name="return-down-back" size={13.5} color={colors.text} />
          ) : (
            item.keys?.map(k => <Keycap key={k} label={k} colors={colors} />)
          )
        ) : (
          <>
            <Text
              style={{
                fontSize: 12,
                fontWeight: '500',
                color: selected ? colors.textSecondary : colors.textMuted,
                fontVariant: ['tabular-nums'],
              }}
            >
              {item.metaRight}
            </Text>
            {selected && <Ionicons name="return-down-back" size={13} color={colors.text} />}
          </>
        )}
      </View>
    </Pressable>
  );
}

/**
 * Liquid Glass Detached Spotlight (iOS 26 × macOS Tahoe × Arc Aesthetic):
 * - Floating translucent glass Search Capsule detached cleanly above the Results Glass Stage
 * - iPhone: Native iOS App-Icon Launcher Grid (4-col sculpted squircles) + Recent Quizzes + 2x2 Shortcuts
 * - iPad / Desktop: Luminous Frosted Split Stage with Velvet Ambient Preview, SVG Mastery Ring & Apple High-Contrast Pill CTAs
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
  onOpenQuickImport,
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

  const backdropOpacity = useRef(new Animated.Value(0)).current;
  const searchScale = useRef(new Animated.Value(0.94)).current;
  const searchY = useRef(new Animated.Value(-14)).current;
  const searchOpacity = useRef(new Animated.Value(0)).current;
  const stageY = useRef(new Animated.Value(12)).current;
  const stageOpacity = useRef(new Animated.Value(0)).current;
  const previewFade = useRef(new Animated.Value(1)).current;

  const finishClose = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;

    if (getGlobalReduceMotion()) {
      isClosingRef.current = false;
      setMounted(false);
      onClose();
      return;
    }

    Animated.parallel([
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 145,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(searchOpacity, {
        toValue: 0,
        duration: 130,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(stageOpacity, {
        toValue: 0,
        duration: 120,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(searchScale, {
        toValue: 0.96,
        duration: 140,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(stageY, {
        toValue: 10,
        duration: 140,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      isClosingRef.current = false;
      setMounted(false);
      onClose();
    });
  }, [backdropOpacity, onClose, searchOpacity, searchScale, stageOpacity, stageY]);

  useEffect(() => {
    if (visible) {
      isClosingRef.current = false;
      setMounted(true);
      setQuery('');
      setScope('all');
      setSelectedIndex(0);
      haptics.playSlide();

      if (getGlobalReduceMotion()) {
        backdropOpacity.setValue(1);
        searchOpacity.setValue(1);
        searchScale.setValue(1);
        searchY.setValue(0);
        stageOpacity.setValue(1);
        stageY.setValue(0);
      } else {
        backdropOpacity.setValue(0);
        searchOpacity.setValue(0);
        searchScale.setValue(0.94);
        searchY.setValue(-14);
        stageOpacity.setValue(0);
        stageY.setValue(14);

        Animated.parallel([
          Animated.timing(backdropOpacity, {
            toValue: 1,
            duration: 190,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(searchOpacity, {
            toValue: 1,
            duration: 165,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.spring(searchScale, {
            toValue: 1,
            speed: 28,
            bounciness: 5,
            useNativeDriver: true,
          }),
          Animated.spring(searchY, {
            toValue: 0,
            speed: 28,
            bounciness: 5,
            useNativeDriver: true,
          }),
          Animated.sequence([
            Animated.delay(35),
            Animated.parallel([
              Animated.timing(stageOpacity, {
                toValue: 1,
                duration: 185,
                easing: Easing.out(Easing.cubic),
                useNativeDriver: true,
              }),
              Animated.spring(stageY, {
                toValue: 0,
                speed: 26,
                bounciness: 4,
                useNativeDriver: true,
              }),
            ]),
          ]),
        ]).start();
      }

      const focusTimer = setTimeout(() => {
        inputRef.current?.focus();
      }, 95);
      return () => clearTimeout(focusTimer);
    } else if (mounted && !isClosingRef.current) {
      finishClose();
    }
  }, [visible]);

  const quickActions = useMemo<SpotlightItem[]>(
    () => [
      ...(onOpenQuickImport
        ? [
            {
              kind: 'action' as const,
              group: 'actions' as const,
              id: 'act-quick-import',
              title: 'Import đề mới',
              description:
                'Mở Smart Import 2.0 để dán văn bản, tải file Word/Excel/PDF hoặc quét ảnh OCR.',
              accent: '#0A84FF',
              icon: 'cloud-upload-outline' as keyof typeof Ionicons.glyphMap,
              keywords: 'import nhap de word docx excel csv pdf ocr tai file',
              keys: ['Import'],
              run: () => {
                finishClose();
                setTimeout(onOpenQuickImport, 140);
              },
            },
          ]
        : []),
      {
        kind: 'action',
        group: 'actions',
        id: 'act-revision',
        title: 'Ôn câu hay sai',
        description:
          revisionCount > 0
            ? `Hiện có ${revisionCount} câu đánh dấu và làm sai cần củng cố theo lịch SRS.`
            : 'Kiểm tra hàng đợi câu hỏi đã đánh dấu hoặc từng làm sai.',
        accent: '#FF9F0A',
        icon: 'flame-outline',
        keywords: 'on cau sai revision bookmark danh dau srs',
        keys: revisionCount > 0 ? [`${revisionCount}`] : ['⌘', '2'],
        run: () => {
          finishClose();
          setTimeout(() => onNavigateTab('revision'), 130);
        },
      },
      {
        kind: 'action',
        group: 'actions',
        id: 'act-history',
        title: 'Thống kê & Nhật ký',
        description:
          'Xem điểm trung bình, biểu đồ phong độ, lịch sử làm bài và tiến độ từng môn.',
        accent: '#30D158',
        icon: 'stats-chart-outline',
        keywords: 'lich su thong ke diem history analytics heatmap',
        keys: ['⌘', '3'],
        run: () => {
          finishClose();
          setTimeout(() => onNavigateTab('history'), 130);
        },
      },
      {
        kind: 'action',
        group: 'actions',
        id: 'act-qr',
        title: 'Quét mã QR',
        description: 'Mở camera quét mã QR hoặc dán mã chia sẻ bộ đề từ bạn bè.',
        accent: '#38BDF8',
        icon: 'qr-code-outline',
        keywords: 'quet qr scan camera chia se share link',
        keys: ['QR'],
        run: () => {
          finishClose();
          setTimeout(onOpenScanQR, 140);
        },
      },
      {
        kind: 'action',
        group: 'actions',
        id: 'act-theme-toggle',
        title: colors.isDark ? 'Chuyển giao diện Sáng' : 'Chuyển giao diện Tối',
        description: 'Đổi nhanh giữa chế độ Tối OLED và giao diện Sáng / Kem dịu.',
        accent: colors.isDark ? '#F59E0B' : '#6366F1',
        icon: colors.isDark ? 'sunny-outline' : 'moon-outline',
        keywords: 'sang toi dark light mode giao dien theme apple',
        keys: ['⌘', 'D'],
        run: () => {
          onToggleDarkLight();
          haptics.playCorrect();
        },
      },
      {
        kind: 'action',
        group: 'actions',
        id: 'act-settings',
        title: 'Cài đặt & Gia sư AI',
        description: 'Tùy chỉnh giao diện, cỡ chữ đề thi, mức suy nghĩ AI và sao lưu Cloud.',
        accent: '#8B5CF6',
        icon: 'settings-outline',
        keywords: 'cai dat settings theme mau sac backup sao luu ai gemini',
        keys: ['⌘', ','],
        run: () => {
          finishClose();
          setTimeout(onOpenSettings, 140);
        },
      },
      {
        kind: 'action',
        group: 'actions',
        id: 'act-home',
        title: 'Về Thư viện Trang chủ',
        description: 'Quay về danh sách môn học và mục tiêu ôn tập hôm nay.',
        accent: '#0EA5E9',
        icon: 'home-outline',
        keywords: 'trang chu home thu vien tong quan dashboard',
        keys: ['⌘', '1'],
        run: () => {
          finishClose();
          setTimeout(() => onNavigateTab('exam'), 130);
        },
      },
      {
        kind: 'action',
        group: 'actions',
        id: 'act-welcome',
        title: 'Phát lại màn chào Quizzz',
        description: 'Xem lại hoạt ảnh logo Quizzz bóc tách 8 lớp và bay lên góc trên trái.',
        accent: '#EC4899',
        icon: 'play-circle',
        keywords: 'welcome splash logo chao mung hoat anh',
        run: () => {
          finishClose();
          setTimeout(onReplayWelcome, 140);
        },
      },
    ],
    [
      colors,
      revisionCount,
      finishClose,
      onOpenQuickImport,
      onOpenScanQR,
      onNavigateTab,
      onOpenSettings,
      onToggleDarkLight,
      onReplayWelcome,
    ]
  );

  const isCommandPrefix = query.trimStart().startsWith('>');
  const effectiveScope: SpotlightScope = isCommandPrefix ? 'actions' : scope;

  const { subjectItems, quizItems, questionItems, actionItems, flatResults } = useMemo(() => {
    const raw = query.trim();
    const q = normalizeVN(raw.replace(/^>/, '').trim());

    const subjectMap = new Map<string, Subject>();
    subjects.forEach(s => subjectMap.set(s.id, s));

    const subList: SpotlightItem[] = [];
    const quizList: SpotlightItem[] = [];
    const questionList: SpotlightItem[] = [];
    const actList: SpotlightItem[] = [];

    if (effectiveScope === 'all' || effectiveScope === 'study') {
      subjects.forEach(sub => {
        if (q && !normalizeVN(sub.name).includes(q)) return;
        const subQuizzes = quizzes.filter(qz => qz.subjectId === sub.id);
        const questionCount = subQuizzes.reduce((s, qz) => s + qz.questions.length, 0);
        const masteredCount = subQuizzes.reduce(
          (s, qz) => s + qz.questions.filter(item => (item.correctStreak || 0) >= 1).length,
          0
        );
        const masteryPct = questionCount > 0 ? Math.round((masteredCount / questionCount) * 100) : 0;
        const daysLeft = sub.examDate ? getDaysUntilExam(sub.examDate) : null;

        subList.push({
          kind: 'subject',
          group: 'subjects',
          id: `sub-${sub.id}`,
          title: sub.name,
          metaRight: `${subQuizzes.length} bộ đề`,
          accent: sub.color || colors.primary,
          icon: resolveSubjectIonicon(sub.icon, sub.name) as keyof typeof Ionicons.glyphMap,
          subject: sub,
          subQuizzes,
          questionCount,
          masteredCount,
          masteryPct,
          daysLeft,
        });
      });

      const sortedQuizzes = [...quizzes].sort((a, b) => b.updatedAt - a.updatedAt);
      let quizMatches = 0;
      for (const qz of sortedQuizzes) {
        const sub = subjectMap.get(qz.subjectId);
        const haystack = normalizeVN(`${qz.title} ${qz.description || ''} ${sub?.name || ''}`);
        if (q && !haystack.includes(q)) continue;
        if (!q && effectiveScope === 'all' && quizMatches >= 4) break;
        if (q && quizMatches >= 12) break;
        quizMatches++;

        const readyCount = qz.questions.filter(isQuestionReady).length;
        const mastered = qz.questions.filter(item => (item.correctStreak || 0) >= 1).length;
        const masteryPct =
          qz.questions.length > 0 ? Math.round((mastered / qz.questions.length) * 100) : 0;

        quizList.push({
          kind: 'quiz',
          group: 'quizzes',
          id: `quiz-${qz.id}`,
          title: qz.title,
          metaRight: `${qz.questions.length} câu`,
          accent: sub?.color || colors.info,
          icon: 'document-text-outline',
          quiz: qz,
          subject: sub,
          readyCount,
          masteryPct,
        });
      }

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
            questionList.push({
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

    if (effectiveScope === 'all' || effectiveScope === 'actions') {
      for (const act of quickActions) {
        if (act.kind !== 'action') continue;
        if (q) {
          const haystack = normalizeVN(`${act.title} ${act.description} ${act.keywords}`);
          if (!haystack.includes(q)) continue;
        }
        actList.push(act);
      }
    }

    return {
      subjectItems: subList,
      quizItems: quizList,
      questionItems: questionList,
      actionItems: actList,
      flatResults: [...subList, ...quizList, ...questionList, ...actList],
    };
  }, [query, effectiveScope, subjects, quizzes, quickActions, colors]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, scope]);

  const activeItem =
    flatResults[Math.min(selectedIndex, Math.max(0, flatResults.length - 1))] || null;

  useEffect(() => {
    if (!activeItem || getGlobalReduceMotion()) {
      previewFade.setValue(1);
      return;
    }
    previewFade.setValue(0.55);
    Animated.timing(previewFade, {
      toValue: 1,
      duration: 140,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [activeItem?.id]);

  const executeItem = useCallback(
    (item: SpotlightItem) => {
      haptics.playSelect();
      if (item.kind === 'subject') {
        finishClose();
        setTimeout(() => onSelectSubject(item.subject.id), 130);
      } else if (item.kind === 'quiz') {
        finishClose();
        setTimeout(() => onStartQuiz(item.quiz, 'practice'), 140);
      } else if (item.kind === 'question') {
        finishClose();
        setTimeout(() => onStartQuiz(item.quiz, 'practice', [item.question], true), 140);
      } else {
        item.run();
      }
    },
    [finishClose, onSelectSubject, onStartQuiz]
  );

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

  const containerWidth = isTablet ? Math.min(width - 48, 840) : Math.min(width - 24, 460);
  const desktopStageHeight = Math.min(height * 0.56, 444);

  const webBackdropBlur: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(18px) saturate(140%)',
          WebkitBackdropFilter: 'blur(18px) saturate(140%)',
        } as unknown as ViewStyle)
      : undefined;

  const webGlassSurface = (radius: number): ViewStyle | undefined =>
    Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(46px) saturate(210%)',
          WebkitBackdropFilter: 'blur(46px) saturate(210%)',
          borderRadius: radius,
          boxShadow: colors.isDark
            ? '0 26px 64px -16px rgba(0,0,0,0.82), inset 0 1px 0 rgba(255,255,255,0.16), 0 0 0 1px rgba(255,255,255,0.085)'
            : '0 24px 60px -18px rgba(15,23,42,0.18), inset 0 1px 0 rgba(255,255,255,0.95), 0 0 0 1px rgba(15,23,42,0.06)',
        } as unknown as ViewStyle)
      : undefined;

  const glassCapsuleBg = colors.isDark
    ? 'rgba(26, 26, 33, 0.74)'
    : 'rgba(255, 255, 255, 0.82)';

  const glassStageBg = colors.isDark
    ? 'rgba(20, 20, 26, 0.78)'
    : 'rgba(255, 255, 255, 0.85)';

  const glassSubCardBg = colors.isDark
    ? 'rgba(255, 255, 255, 0.055)'
    : 'rgba(15, 23, 42, 0.04)';

  const hairline = colors.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.075)';
  const appleCtaBg = colors.isDark ? '#F5F5F7' : '#1D1D1F';
  const appleCtaText = colors.isDark ? '#0B0B0F' : '#FFFFFF';

  const indexOfItem = (id: string) => flatResults.findIndex(r => r.id === id);

  const renderDesktopSection = (label: string, items: SpotlightItem[]) => {
    if (items.length === 0) return null;
    return (
      <View style={{ gap: 3 }}>
        <Text style={[styles.sectionEyebrow, { color: colors.textMuted }]}>{label}</Text>
        {items.map(item => {
          const idx = indexOfItem(item.id);
          return (
            <SpotlightDesktopRow
              key={item.id}
              item={item}
              selected={idx === selectedIndex}
              query={query}
              colors={colors}
              onPress={() => executeItem(item)}
              onHover={() => {
                if (idx >= 0 && idx !== selectedIndex) setSelectedIndex(idx);
              }}
            />
          );
        })}
      </View>
    );
  };

  // --- RIGHT VELVET VISUAL STAGE (iPad / Desktop) ---
  const renderDesktopInspector = () => {
    if (!activeItem) {
      return (
        <View style={styles.emptyCenter}>
          <Ionicons name="search-outline" size={26} color={colors.textMuted} />
          <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>
            Không có kết quả
          </Text>
          <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center', maxWidth: 220 }}>
            Thử từ khóa khác hoặc gõ &gt; để tìm lệnh nhanh.
          </Text>
        </View>
      );
    }

    const accent = activeItem.accent;
    const glowGradId = `spotGlow_${accent.replace(/[^a-zA-Z0-9]/g, '')}`;

    return (
      <Animated.View style={[styles.inspectorCanvas, { opacity: previewFade }]}>
        {/* True Silky SVG Radial Studio Glow (zero hard edge on Web & iOS) */}
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%">
            <Defs>
              <RadialGradient id={glowGradId} cx="14%" cy="8%" rx="78%" ry="64%">
                <Stop offset="0%" stopColor={accent} stopOpacity={colors.isDark ? 0.28 : 0.14} />
                <Stop offset="48%" stopColor={accent} stopOpacity={colors.isDark ? 0.08 : 0.035} />
                <Stop offset="100%" stopColor={accent} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${glowGradId})`} />
          </Svg>
        </View>

        {activeItem.kind === 'subject' && (
          <View style={styles.inspectorContent}>
            {/* Hero Subject Header + SVG Mastery Ring */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <SculptedSquircle
                icon={activeItem.icon}
                color={accent}
                size={52}
                solid
                isDark={colors.isDark}
              />
              <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
                <Text
                  style={{
                    fontSize: 18,
                    fontWeight: '700',
                    color: colors.text,
                    letterSpacing: -0.4,
                  }}
                  numberOfLines={2}
                >
                  {activeItem.title}
                </Text>
                <Text style={{ fontSize: 12.5, color: colors.textSecondary }}>
                  {activeItem.subQuizzes.length} bộ đề · {activeItem.questionCount} câu hỏi
                </Text>
              </View>
              <SpotlightMasteryRing
                percent={activeItem.masteryPct}
                color={accent}
                trackColor={colors.isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.08)'}
                textColor={colors.text}
                size={48}
              />
            </View>

            {/* Interactive Frosted Quiz Pills */}
            <View style={{ flex: 1, minHeight: 0, gap: 7 }}>
              <Text style={[styles.previewLabel, { color: colors.textMuted }]}>
                BỘ ĐỀ TRONG MÔN
              </Text>
              <ScrollView
                style={{ flex: 1 }}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ gap: 6, paddingBottom: 4 }}
              >
                {activeItem.subQuizzes.length === 0 ? (
                  <View style={[styles.glassQuizPill, { backgroundColor: glassSubCardBg }]}>
                    <Text style={{ fontSize: 12.5, color: colors.textMuted }}>
                      Môn học chưa có bộ đề — mở môn để thêm mới.
                    </Text>
                  </View>
                ) : (
                  activeItem.subQuizzes.slice(0, 6).map((qz, i) => (
                    <Pressable
                      key={qz.id}
                      onPress={() => {
                        haptics.playSelect();
                        finishClose();
                        setTimeout(() => onStartQuiz(qz, 'practice'), 130);
                      }}
                      style={state => {
                        const hovered = Boolean((state as { hovered?: boolean }).hovered);
                        return [
                          styles.glassQuizPill,
                          {
                            backgroundColor: hovered
                              ? colors.isDark
                                ? 'rgba(255,255,255,0.10)'
                                : 'rgba(15,23,42,0.07)'
                              : glassSubCardBg,
                            opacity: state.pressed ? 0.72 : 1,
                          },
                          Platform.OS === 'web'
                            ? ({
                                cursor: 'pointer',
                                transition: 'background-color 120ms ease',
                              } as unknown as ViewStyle)
                            : undefined,
                        ];
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '700',
                          color: accent,
                          width: 20,
                          fontVariant: ['tabular-nums'],
                        }}
                      >
                        {String(i + 1).padStart(2, '0')}
                      </Text>
                      <Text
                        style={{
                          flex: 1,
                          fontSize: 13,
                          fontWeight: '600',
                          color: colors.text,
                        }}
                        numberOfLines={1}
                      >
                        {qz.title}
                      </Text>
                      <Text
                        style={{
                          fontSize: 11.5,
                          color: colors.textMuted,
                          fontVariant: ['tabular-nums'],
                        }}
                      >
                        {qz.questions.length} câu
                      </Text>
                      <View
                        style={[
                          styles.miniPlayCircle,
                          { backgroundColor: hexToRgba(accent, colors.isDark ? 0.2 : 0.13) },
                        ]}
                      >
                        <Ionicons name="play" size={9} color={accent} />
                      </View>
                    </Pressable>
                  ))
                )}
              </ScrollView>
            </View>

            {/* Apple High-Contrast Capsule CTA Footer */}
            <View style={[styles.inspectorFooter, { borderTopColor: hairline }]}>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>
                {activeItem.daysLeft !== null && activeItem.daysLeft >= 0
                  ? `Còn ${activeItem.daysLeft} ngày đến kỳ thi`
                  : `${activeItem.masteredCount}/${activeItem.questionCount} câu đã thuộc`}
              </Text>
              <Pressable
                onPress={() => executeItem(activeItem)}
                style={({ pressed }) => [
                  styles.applePrimaryPill,
                  { backgroundColor: appleCtaBg, opacity: pressed ? 0.8 : 1 },
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer', transition: 'opacity 120ms ease' } as unknown as ViewStyle)
                    : undefined,
                ]}
              >
                <Text style={{ fontSize: 13, fontWeight: '700', color: appleCtaText }}>
                  Mở môn học
                </Text>
                <Ionicons name="arrow-forward" size={13.5} color={appleCtaText} />
              </Pressable>
            </View>
          </View>
        )}

        {activeItem.kind === 'quiz' && (
          <View style={styles.inspectorContent}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 13 }}>
              <SculptedSquircle
                icon="document-text-outline"
                color={accent}
                size={48}
                solid
                isDark={colors.isDark}
              />
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text
                  style={{
                    fontSize: 17,
                    fontWeight: '700',
                    color: colors.text,
                    letterSpacing: -0.35,
                  }}
                  numberOfLines={2}
                >
                  {activeItem.title}
                </Text>
                <Text style={{ fontSize: 12, color: colors.textSecondary }} numberOfLines={1}>
                  {activeItem.subject?.name || 'Bộ đề ôn tập'}
                </Text>
              </View>
              <SpotlightMasteryRing
                percent={activeItem.masteryPct}
                color={accent}
                trackColor={colors.isDark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.08)'}
                textColor={colors.text}
                size={46}
              />
            </View>

            {/* 3 Glass Metric Pills */}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <View style={[styles.glassMetricPill, { backgroundColor: glassSubCardBg }]}>
                <Text style={[styles.metricNum, { color: colors.text }]}>
                  {activeItem.quiz.questions.length}
                </Text>
                <Text style={[styles.metricSub, { color: colors.textMuted }]}>Tổng câu</Text>
              </View>
              <View style={[styles.glassMetricPill, { backgroundColor: glassSubCardBg }]}>
                <Text style={[styles.metricNum, { color: colors.success }]}>
                  {activeItem.readyCount}
                </Text>
                <Text style={[styles.metricSub, { color: colors.textMuted }]}>Có đáp án</Text>
              </View>
              <View style={[styles.glassMetricPill, { backgroundColor: glassSubCardBg }]}>
                <Text style={[styles.metricNum, { color: colors.text }]}>
                  {activeItem.quiz.timeLimitMinutes}p
                </Text>
                <Text style={[styles.metricSub, { color: colors.textMuted }]}>Thời gian</Text>
              </View>
            </View>

            {/* Quick Sample Question Cards */}
            <View style={{ flex: 1, minHeight: 0, gap: 7 }}>
              <Text style={[styles.previewLabel, { color: colors.textMuted }]}>
                XEM NHANH NỘI DUNG
              </Text>
              <ScrollView
                style={{ flex: 1 }}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ gap: 6 }}
              >
                {activeItem.quiz.questions.slice(0, 3).map((qItem, idx) => (
                  <View
                    key={qItem.id}
                    style={[styles.glassSampleCard, { backgroundColor: glassSubCardBg }]}
                  >
                    <Text
                      style={{
                        fontSize: 12.5,
                        color: colors.textSecondary,
                        lineHeight: 18,
                      }}
                      numberOfLines={2}
                    >
                      <Text style={{ fontWeight: '700', color: colors.text }}>
                        Câu {idx + 1}.{' '}
                      </Text>
                      {qItem.content.replace(/\s+/g, ' ').trim()}
                    </Text>
                  </View>
                ))}
              </ScrollView>
            </View>

            {/* Apple Capsule Action Bar */}
            <View style={[styles.inspectorFooter, { borderTopColor: hairline }]}>
              <View style={{ flexDirection: 'row', gap: 7 }}>
                <Pressable
                  onPress={() => {
                    haptics.playSelect();
                    finishClose();
                    setTimeout(() => onStartQuiz(activeItem.quiz, 'exam'), 140);
                  }}
                  style={({ pressed }) => [
                    styles.appleGhostPill,
                    { backgroundColor: glassSubCardBg, opacity: pressed ? 0.72 : 1 },
                    Platform.OS === 'web'
                      ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                      : undefined,
                  ]}
                >
                  <Ionicons name="timer-outline" size={14} color={colors.text} />
                  <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.text }}>
                    Thi thử
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    haptics.playSelect();
                    finishClose();
                    setTimeout(() => onEditQuiz(activeItem.quiz), 140);
                  }}
                  style={({ pressed }) => [
                    styles.appleGhostIcon,
                    { backgroundColor: glassSubCardBg, opacity: pressed ? 0.72 : 1 },
                    Platform.OS === 'web'
                      ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                      : undefined,
                  ]}
                >
                  <Ionicons name="create-outline" size={14.5} color={colors.textSecondary} />
                </Pressable>
              </View>

              <Pressable
                onPress={() => {
                  haptics.playSelect();
                  finishClose();
                  setTimeout(() => onStartQuiz(activeItem.quiz, 'practice'), 140);
                }}
                style={({ pressed }) => [
                  styles.applePrimaryPill,
                  { backgroundColor: appleCtaBg, opacity: pressed ? 0.8 : 1 },
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                    : undefined,
                ]}
              >
                <Ionicons name="play" size={11.5} color={appleCtaText} />
                <Text style={{ fontSize: 13, fontWeight: '700', color: appleCtaText }}>
                  Luyện tập
                </Text>
              </Pressable>
            </View>
          </View>
        )}

        {activeItem.kind === 'question' && (
          <View style={styles.inspectorContent}>
            <Text style={[styles.previewLabel, { color: colors.warning }]} numberOfLines={1}>
              {activeItem.subject?.name || 'CÂU HỎI'} · {activeItem.quiz.title}
            </Text>

            <ScrollView
              style={{ flex: 1 }}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: 7 }}
            >
              <Text
                style={{
                  fontSize: 14.5,
                  fontWeight: '600',
                  color: colors.text,
                  lineHeight: 21,
                  marginBottom: 4,
                }}
              >
                {activeItem.question.content}
              </Text>
              {(activeItem.question.options || []).map(opt => {
                const isCorr = activeItem.question.correctOptionId === opt.id;
                return (
                  <View
                    key={opt.id}
                    style={[
                      styles.glassSampleCard,
                      {
                        flexDirection: 'row',
                        alignItems: 'flex-start',
                        gap: 8,
                        backgroundColor: isCorr ? colors.successSoft : glassSubCardBg,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '700',
                        color: isCorr ? colors.success : colors.textMuted,
                        width: 18,
                      }}
                    >
                      {opt.id}.
                    </Text>
                    <Text
                      style={{
                        flex: 1,
                        fontSize: 12.5,
                        color: isCorr ? colors.success : colors.textSecondary,
                        fontWeight: isCorr ? '600' : '400',
                        lineHeight: 18,
                      }}
                      numberOfLines={3}
                    >
                      {opt.text}
                    </Text>
                  </View>
                );
              })}
            </ScrollView>

            <View style={[styles.inspectorFooter, { borderTopColor: hairline }]}>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>Luyện tập câu hỏi này</Text>
              <Pressable
                onPress={() => executeItem(activeItem)}
                style={({ pressed }) => [
                  styles.applePrimaryPill,
                  { backgroundColor: appleCtaBg, opacity: pressed ? 0.8 : 1 },
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                    : undefined,
                ]}
              >
                <Ionicons name="play" size={11.5} color={appleCtaText} />
                <Text style={{ fontSize: 13, fontWeight: '700', color: appleCtaText }}>
                  Luyện ngay
                </Text>
              </Pressable>
            </View>
          </View>
        )}

        {activeItem.kind === 'action' && (
          <View style={[styles.inspectorContent, { justifyContent: 'center', alignItems: 'center' }]}>
            <SculptedSquircle
              icon={activeItem.icon}
              color={accent}
              size={60}
              solid
              isDark={colors.isDark}
            />
            <Text
              style={{
                fontSize: 18,
                fontWeight: '700',
                color: colors.text,
                textAlign: 'center',
                letterSpacing: -0.35,
                marginTop: 4,
              }}
            >
              {activeItem.title}
            </Text>
            <Text
              style={{
                fontSize: 13,
                color: colors.textSecondary,
                textAlign: 'center',
                lineHeight: 19.5,
                maxWidth: 268,
              }}
            >
              {activeItem.description}
            </Text>
            <Pressable
              onPress={() => executeItem(activeItem)}
              style={({ pressed }) => [
                styles.applePrimaryPill,
                {
                  marginTop: 8,
                  paddingHorizontal: 22,
                  backgroundColor: appleCtaBg,
                  opacity: pressed ? 0.8 : 1,
                },
                Platform.OS === 'web'
                  ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                  : undefined,
              ]}
            >
              <Text style={{ fontSize: 13.5, fontWeight: '700', color: appleCtaText }}>
                Thực thi
              </Text>
              <Ionicons name="return-down-back" size={14} color={appleCtaText} />
            </Pressable>
          </View>
        )}
      </Animated.View>
    );
  };

  // --- MOBILE NATIVE iOS SPOTLIGHT BODY (App-Icon Launcher Grid + Recent Quizzes + 2x2 Shortcuts) ---
  const renderMobileBody = () => {
    const hasQuery = query.trim().length > 0;

    if (!hasQuery && effectiveScope !== 'actions') {
      const mobileShortcuts = [
        ...(onOpenQuickImport
          ? [
              {
                id: 'ms-import',
                label: 'Import đề',
                sub: 'Word · PDF · OCR',
                icon: 'cloud-upload-outline' as const,
                color: '#0A84FF',
                onPress: () => {
                  haptics.playSelect();
                  finishClose();
                  setTimeout(onOpenQuickImport, 140);
                },
              },
            ]
          : []),
        {
          id: 'ms-rev',
          label: 'Ôn câu sai',
          sub: revisionCount > 0 ? `${revisionCount} câu chờ ôn` : 'Luyện SRS',
          icon: 'flame-outline' as const,
          color: '#FF9F0A',
          onPress: () => {
            haptics.playSelect();
            finishClose();
            setTimeout(() => onNavigateTab('revision'), 130);
          },
        },
        {
          id: 'ms-qr',
          label: 'Quét mã QR',
          sub: 'Nhận bộ đề',
          icon: 'qr-code-outline' as const,
          color: '#38BDF8',
          onPress: () => {
            haptics.playSelect();
            finishClose();
            setTimeout(onOpenScanQR, 140);
          },
        },
        {
          id: 'ms-set',
          label: 'Cài đặt',
          sub: 'Giao diện & AI',
          icon: 'settings-outline' as const,
          color: '#8B5CF6',
          onPress: () => {
            haptics.playSelect();
            finishClose();
            setTimeout(onOpenSettings, 140);
          },
        },
      ].slice(0, 4);

      return (
        <ScrollView
          style={{ maxHeight: height * 0.68 }}
          contentContainerStyle={{ padding: 16, gap: 18 }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* iOS Siri-Style Sculpted App-Icon Grid for Subjects */}
          {subjectItems.length > 0 && (
            <View style={{ gap: 10 }}>
              <Text style={[styles.mobileSectionTitle, { color: colors.textMuted }]}>
                MÔN HỌC
              </Text>
              <View style={styles.mobileIconGrid}>
                {subjectItems.slice(0, 8).map(item => (
                  <Pressable
                    key={item.id}
                    onPress={() => executeItem(item)}
                    style={({ pressed }) => [
                      styles.mobileAppTile,
                      { opacity: pressed ? 0.72 : 1, transform: [{ scale: pressed ? 0.95 : 1 }] },
                    ]}
                  >
                    <SculptedSquircle
                      icon={item.icon}
                      color={item.accent}
                      size={52}
                      solid
                      isDark={colors.isDark}
                    />
                    <Text
                      style={{
                        fontSize: 11.5,
                        fontWeight: '600',
                        color: colors.text,
                        textAlign: 'center',
                        lineHeight: 15,
                      }}
                      numberOfLines={2}
                    >
                      {item.title}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          {/* Recent Quizzes */}
          {quizItems.length > 0 && (
            <View style={{ gap: 8 }}>
              <Text style={[styles.mobileSectionTitle, { color: colors.textMuted }]}>
                BỘ ĐỀ GẦN ĐÂY
              </Text>
              <View style={{ gap: 6 }}>
                {quizItems.slice(0, 4).map(item => (
                  <Pressable
                    key={item.id}
                    onPress={() => executeItem(item)}
                    style={({ pressed }) => [
                      styles.mobileQuizRow,
                      { backgroundColor: glassSubCardBg, opacity: pressed ? 0.72 : 1 },
                    ]}
                  >
                    <SculptedSquircle
                      icon="document-text-outline"
                      color={item.accent}
                      size={36}
                      solid={false}
                      isDark={colors.isDark}
                    />
                    <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                      <Text
                        style={{ fontSize: 13.5, fontWeight: '600', color: colors.text }}
                        numberOfLines={1}
                      >
                        {item.title}
                      </Text>
                      <Text style={{ fontSize: 11.5, color: colors.textMuted }} numberOfLines={1}>
                        {item.kind === 'quiz'
                          ? `${item.subject?.name || 'Bộ đề'} · ${item.metaRight}`
                          : ''}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.miniPlayCircle,
                        { backgroundColor: hexToRgba(item.accent, colors.isDark ? 0.2 : 0.13) },
                      ]}
                    >
                      <Ionicons name="play" size={9.5} color={item.accent} />
                    </View>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          {/* 2x2 Frosted Shortcut Bento */}
          <View style={{ gap: 8 }}>
            <Text style={[styles.mobileSectionTitle, { color: colors.textMuted }]}>
              LỐI TẮT NHANH
            </Text>
            <View style={{ gap: 8 }}>
              {[mobileShortcuts.slice(0, 2), mobileShortcuts.slice(2, 4)]
                .filter(row => row.length > 0)
                .map((row, rIdx) => (
                  <View key={rIdx} style={{ flexDirection: 'row', gap: 8 }}>
                    {row.map(sc => (
                      <Pressable
                        key={sc.id}
                        onPress={sc.onPress}
                        style={({ pressed }) => [
                          styles.mobileShortcutTile,
                          { backgroundColor: glassSubCardBg, opacity: pressed ? 0.72 : 1 },
                        ]}
                      >
                        <SculptedSquircle
                          icon={sc.icon}
                          color={sc.color}
                          size={34}
                          solid
                          isDark={colors.isDark}
                        />
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text
                            style={{ fontSize: 13, fontWeight: '700', color: colors.text }}
                            numberOfLines={1}
                          >
                            {sc.label}
                          </Text>
                          <Text style={{ fontSize: 11, color: colors.textMuted }} numberOfLines={1}>
                            {sc.sub}
                          </Text>
                        </View>
                      </Pressable>
                    ))}
                  </View>
                ))}
            </View>
          </View>
        </ScrollView>
      );
    }

    // Active typing search results on iPhone
    return (
      <ScrollView
        style={{ maxHeight: height * 0.62 }}
        contentContainerStyle={{ padding: 12, gap: 12 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {flatResults.length === 0 ? (
          <View style={styles.emptyCenter}>
            <Ionicons name="search-outline" size={24} color={colors.textMuted} />
            <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>
              Không tìm thấy "{query}"
            </Text>
          </View>
        ) : (
          <>
            {renderDesktopSection('MÔN HỌC', subjectItems)}
            {renderDesktopSection('BỘ ĐỀ', quizItems)}
            {renderDesktopSection('CÂU HỎI', questionItems)}
            {renderDesktopSection('LỆNH NHANH', actionItems)}
          </>
        )}
      </ScrollView>
    );
  };

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      supportedOrientations={MODAL_SUPPORTED_ORIENTATIONS}
      onRequestClose={finishClose}
    >
      <View style={styles.root}>
        {/* Deep Frosted Blur Backdrop */}
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: backdropOpacity,
              backgroundColor: colors.isDark
                ? 'rgba(0, 0, 0, 0.50)'
                : 'rgba(15, 23, 42, 0.22)',
            },
            webBackdropBlur,
          ]}
        >
          {Platform.OS !== 'web' && (
            <BlurView
              intensity={34}
              tint={colors.isDark ? 'dark' : 'light'}
              style={StyleSheet.absoluteFill}
            />
          )}
        </Animated.View>

        <Pressable style={StyleSheet.absoluteFill} onPress={finishClose} />

        {/* Detached 2-Piece Floating Liquid Glass Stack */}
        <View
          pointerEvents="box-none"
          style={[
            styles.floatingStack,
            {
              width: containerWidth,
              marginTop: isTablet ? Math.max(46, height * 0.095) : Math.max(54, height * 0.075),
            },
          ]}
        >
          {/* PIECE 1: FLOATING FROSTED GLASS SEARCH CAPSULE */}
          <Animated.View
            style={[
              styles.searchCapsule,
              {
                height: isTablet ? 60 : 54,
                backgroundColor: glassCapsuleBg,
                opacity: searchOpacity,
                transform: [{ translateY: searchY }, { scale: searchScale }],
              },
              webGlassSurface(22),
              Platform.OS !== 'web' ? softShadow(colors.isDark, 'lg') : undefined,
            ]}
          >
            {Platform.OS !== 'web' && (
              <BlurView
                intensity={72}
                tint={colors.isDark ? 'dark' : 'light'}
                style={StyleSheet.absoluteFill}
              />
            )}

            <View style={styles.searchCapsuleInner}>
              <Ionicons
                name="search"
                size={20}
                color={query.length > 0 ? colors.text : colors.textSecondary}
              />

              <TextInput
                ref={inputRef}
                value={query}
                onChangeText={setQuery}
                placeholder={
                  isTablet
                    ? 'Tìm kiếm Spotlight — môn học, bộ đề, câu hỏi hoặc > lệnh'
                    : 'Tìm môn học, bộ đề, câu hỏi...'
                }
                placeholderTextColor={colors.textMuted}
                returnKeyType="search"
                autoCorrect={false}
                spellCheck={false}
                style={[
                  styles.searchInput,
                  { color: colors.text, fontSize: isTablet ? 17 : 16 },
                  WEB_INPUT_CLEAN,
                ]}
              />

              {query.length > 0 && (
                <Pressable
                  hitSlop={8}
                  onPress={() => {
                    haptics.playSelect();
                    setQuery('');
                  }}
                  style={[styles.clearCircle, { backgroundColor: glassSubCardBg }]}
                >
                  <Ionicons name="close" size={13} color={colors.textSecondary} />
                </Pressable>
              )}

              {isTablet ? (
                <SlidingSegmentedControl
                  options={SCOPES}
                  value={effectiveScope}
                  onChange={next => {
                    if (isCommandPrefix && next !== 'actions') {
                      setQuery(query.replace(/^>\s*/, ''));
                    }
                    setScope(next);
                  }}
                  trackBg={colors.isDark ? 'rgba(255,255,255,0.07)' : 'rgba(15,23,42,0.06)'}
                  activeBg={colors.isDark ? 'rgba(255,255,255,0.16)' : '#FFFFFF'}
                  activeTextColor={colors.text}
                  inactiveTextColor={colors.textMuted}
                  height={32}
                  padding={3}
                  borderRadius={11}
                  style={{ width: 214 }}
                />
              ) : (
                <Pressable
                  hitSlop={8}
                  onPress={finishClose}
                  style={({ pressed }) => [
                    styles.mobileCancelPill,
                    { backgroundColor: glassSubCardBg, opacity: pressed ? 0.7 : 1 },
                  ]}
                >
                  <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>Hủy</Text>
                </Pressable>
              )}
            </View>
          </Animated.View>

          {/* PIECE 2: FLOATING LIQUID GLASS RESULTS STAGE */}
          <Animated.View
            style={[
              styles.resultsStage,
              {
                backgroundColor: glassStageBg,
                opacity: stageOpacity,
                transform: [{ translateY: stageY }],
              },
              webGlassSurface(24),
              Platform.OS !== 'web' ? softShadow(colors.isDark, 'lg') : undefined,
            ]}
          >
            {Platform.OS !== 'web' && (
              <BlurView
                intensity={76}
                tint={colors.isDark ? 'dark' : 'light'}
                style={StyleSheet.absoluteFill}
              />
            )}

            {isTablet ? (
              <>
                <View style={[styles.desktopSplitBody, { height: desktopStageHeight }]}>
                  {/* Left Navigation List */}
                  <ScrollView
                    style={{ flex: 1.02 }}
                    contentContainerStyle={styles.desktopListScroll}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                  >
                    {flatResults.length === 0 ? (
                      <View style={styles.emptyCenter}>
                        <Ionicons name="search-outline" size={24} color={colors.textMuted} />
                        <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>
                          Không tìm thấy "{query}"
                        </Text>
                      </View>
                    ) : (
                      <>
                        {renderDesktopSection('MÔN HỌC', subjectItems)}
                        {renderDesktopSection('BỘ ĐỀ', quizItems)}
                        {renderDesktopSection('CÂU HỎI', questionItems)}
                        {renderDesktopSection('LỆNH NHANH', actionItems)}
                      </>
                    )}
                  </ScrollView>

                  {/* Right Velvet Preview Stage */}
                  <View
                    style={[
                      styles.desktopInspectorCol,
                      { borderLeftColor: hairline },
                    ]}
                  >
                    {renderDesktopInspector()}
                  </View>
                </View>

                {/* Minimal Glass Keyboard Footer */}
                <View
                  style={[
                    styles.footerBar,
                    {
                      borderTopColor: hairline,
                      backgroundColor: colors.isDark
                        ? 'rgba(0,0,0,0.16)'
                        : 'rgba(15,23,42,0.02)',
                    },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                    <View style={styles.footerHint}>
                      <Keycap label="↑" colors={colors} />
                      <Keycap label="↓" colors={colors} />
                      <Text style={[styles.footerHintText, { color: colors.textMuted }]}>Chọn</Text>
                    </View>
                    <View style={styles.footerHint}>
                      <Keycap label="↵" colors={colors} />
                      <Text style={[styles.footerHintText, { color: colors.textMuted }]}>Mở</Text>
                    </View>
                    <View style={styles.footerHint}>
                      <Keycap label="Tab" colors={colors} />
                      <Text style={[styles.footerHintText, { color: colors.textMuted }]}>Lọc</Text>
                    </View>
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Text
                      style={{
                        fontSize: 11.5,
                        fontWeight: '500',
                        color: colors.textMuted,
                        fontVariant: ['tabular-nums'],
                      }}
                    >
                      {flatResults.length} kết quả
                    </Text>
                    <Pressable onPress={finishClose}>
                      <Keycap label="ESC" colors={colors} />
                    </Pressable>
                  </View>
                </View>
              </>
            ) : (
              renderMobileBody()
            )}
          </Animated.View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
  },
  floatingStack: {
    gap: 10,
  },
  searchCapsule: {
    borderRadius: 22,
    overflow: 'hidden',
    justifyContent: 'center',
  },
  searchCapsuleInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
  },
  searchInput: {
    flex: 1,
    fontWeight: '500',
    paddingVertical: 4,
    minWidth: 0,
  },
  clearCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileCancelPill: {
    paddingHorizontal: 12,
    height: 30,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resultsStage: {
    borderRadius: 24,
    overflow: 'hidden',
  },
  desktopSplitBody: {
    flexDirection: 'row',
  },
  desktopListScroll: {
    padding: 12,
    gap: 14,
  },
  sectionEyebrow: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.75,
    paddingHorizontal: 10,
    paddingBottom: 3,
  },
  desktopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    height: 46,
    paddingHorizontal: 10,
    borderRadius: 13,
  },
  desktopInspectorCol: {
    flex: 1,
    borderLeftWidth: StyleSheet.hairlineWidth,
  },
  inspectorCanvas: {
    flex: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  inspectorContent: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 14,
    gap: 15,
  },
  previewLabel: {
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.75,
  },
  glassQuizPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 13,
  },
  miniPlayCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glassMetricPill: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 10,
    alignItems: 'center',
    gap: 2,
  },
  metricNum: {
    fontSize: 17,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  metricSub: {
    fontSize: 11,
    fontWeight: '500',
  },
  glassSampleCard: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  inspectorFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  applePrimaryPill: {
    height: 36,
    paddingHorizontal: 16,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  appleGhostPill: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
  },
  appleGhostIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 28,
  },
  footerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  footerHintText: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  keycap: {
    minWidth: 21,
    height: 20,
    paddingHorizontal: 5.5,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keycapText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  mobileSectionTitle: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.75,
    paddingHorizontal: 2,
  },
  mobileIconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 14,
  },
  mobileAppTile: {
    width: '25%',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 4,
  },
  mobileQuizRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingHorizontal: 11,
    paddingVertical: 10,
    borderRadius: 14,
  },
  mobileShortcutTile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 14,
  },
});
