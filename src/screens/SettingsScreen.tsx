import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  View,
  Text,
  Modal,
  Pressable,
  ScrollView,
  TextInput,
  Alert,
  Animated,
  Easing,
  PanResponder,
  Platform,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import Ionicons from '../components/AppIcon';
import { BrandLogo } from '../components/BrandLogo';
import { Subject, Quiz, QuizAttempt, BackupData, AppSettings } from '../types';
import {
  AppColors,
  AVATAR_PRESETS,
  THEME_PRESETS,
  ACCENT_SWATCHES,
  MODAL_SUPPORTED_ORIENTATIONS,
  resolveThemeColors,
  hexToRgba,
  softShadow,
  useResponsive,
} from '../theme/theme';
import {
  BouncePressable,
  ScreenTransition,
  SlidingSegmentedControl,
  SpringModalCard,
  LivePulseDot,
  getGlobalReduceMotion,
} from '../components/AnimatedPrimitives';
import {
  ThemeTransitionOverlay,
  ThemeTransitionHandle,
} from '../components/ThemeTransitionOverlay';
import { FirebaseCloudSyncSection } from '../components/FirebaseCloudSyncSection';
import { GeminiAiSettingsSection } from '../components/GeminiAiSettingsSection';
import {
  geminiAiService,
  GeminiThinkingLevel,
  THINKING_LEVEL_META,
} from '../services/geminiAi';
import { storageService } from '../storage/storage';
import { haptics } from '../utils/haptics';
import {
  requestKpiNotificationPermission,
  sendTestKpiNotification,
  syncDailyKpiReminder,
} from '../utils/notifications';

interface SettingsModalProps {
  visible: boolean;
  onClose: () => void;
  subjects: Subject[];
  quizzes: Quiz[];
  attempts: QuizAttempt[];
  settings: AppSettings;
  colors: AppColors;
  onUpdateSettings: (patch: Partial<AppSettings>) => Promise<void>;
  onUpdateThemeWithRipple?: (
    patch: Partial<AppSettings>,
    origin?: { x?: number; y?: number }
  ) => void;
  onReloadAll: () => Promise<void>;
  onReopenOnboarding: () => void;
  onReplayWelcome: () => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

type SettingsSection = 'appearance' | 'study' | 'ai' | 'profile' | 'data';

const WEB_INPUT_CLEAN =
  Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as object) : undefined;

const DAILY_GOAL_PRESETS = [30, 50, 80, 100] as const;

/** Silky Cross-Platform Apple iOS Toggle Switch. */
function IosToggleSwitch({
  value,
  onValueChange,
  activeColor,
  inactiveColor,
}: {
  value: boolean;
  onValueChange: (next: boolean, origin?: { x?: number; y?: number }) => void;
  activeColor: string;
  inactiveColor: string;
}) {
  const anim = useRef(new Animated.Value(value ? 1 : 0)).current;

  useEffect(() => {
    if (getGlobalReduceMotion()) {
      anim.setValue(value ? 1 : 0);
      return;
    }
    Animated.spring(anim, {
      toValue: value ? 1 : 0,
      speed: 28,
      bounciness: 5,
      useNativeDriver: true,
    }).start();
  }, [value]);

  const thumbX = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 20],
  });

  return (
    <Pressable
      onPress={e => {
        haptics.playSelect();
        const x = e?.nativeEvent?.pageX;
        const y = e?.nativeEvent?.pageY;
        onValueChange(
          !value,
          typeof x === 'number' && typeof y === 'number' ? { x, y } : undefined
        );
      }}
      hitSlop={6}
      style={[
        {
          width: 48,
          height: 28,
          borderRadius: 14,
          padding: 2,
          justifyContent: 'center',
          backgroundColor: value ? activeColor : inactiveColor,
        },
        Platform.OS === 'web'
          ? ({
              cursor: 'pointer',
              transition: 'background-color 180ms ease',
            } as unknown as ViewStyle)
          : undefined,
      ]}
    >
      <Animated.View
        style={{
          width: 24,
          height: 24,
          borderRadius: 12,
          backgroundColor: '#FFFFFF',
          transform: [{ translateX: thumbX }],
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 1 },
          shadowOpacity: 0.22,
          shadowRadius: 2.5,
          elevation: 2,
        }}
      />
    </Pressable>
  );
}

/** Glossy Colored Row Icon Badge matching macOS Sequoia × iPadOS 18. */
function SettingRowIcon({
  icon,
  tint,
  isDark,
  solid = false,
  size = 32,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  tint: string;
  isDark: boolean;
  solid?: boolean;
  size?: number;
}) {
  const radius = Math.round(size * 0.31);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radius,
        backgroundColor: solid ? tint : hexToRgba(tint, isDark ? 0.2 : 0.12),
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
      }}
    >
      {solid && (
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(255,255,255,0.28)', 'rgba(0,0,0,0.14)']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      )}
      <Ionicons name={icon} size={Math.round(size * 0.52)} color={solid ? '#FFFFFF' : tint} />
    </View>
  );
}

const SIDEBAR_ITEMS: {
  id: SettingsSection;
  label: string;
  shortLabel: string;
  icon: keyof typeof Ionicons.glyphMap;
  tint: string;
}[] = [
  {
    id: 'appearance',
    label: 'Màn hình & Giao diện',
    shortLabel: 'Giao diện',
    icon: 'sunny-outline',
    tint: '#0EA5E9',
  },
  {
    id: 'study',
    label: 'Phòng thi & Luyện tập',
    shortLabel: 'Học tập',
    icon: 'options',
    tint: '#6366F1',
  },
  {
    id: 'ai',
    label: 'Trợ lý AI (Gemini)',
    shortLabel: 'Gia sư AI',
    icon: 'sparkles',
    tint: '#8B5CF6',
  },
  {
    id: 'data',
    label: 'Dữ liệu & Sao lưu',
    shortLabel: 'Dữ liệu',
    icon: 'cloud-upload-outline',
    tint: '#10B981',
  },
];

/**
 * Redesigned macOS Sequoia × iPadOS 18 Studio Settings:
 * - Zero box borders, elevated floating active sidebar pill with glossy squircles
 * - Live Typography Preview Card, visual miniature theme studio cards, Daily Goal presets
 * - Seamless 2-level native iOS sheet navigation on iPhone
 */
export function SettingsScreen({
  visible,
  onClose,
  subjects,
  quizzes,
  attempts,
  settings,
  colors,
  onUpdateSettings,
  onUpdateThemeWithRipple,
  onReloadAll,
  onReopenOnboarding,
  onReplayWelcome,
  showToast,
}: SettingsModalProps) {
  const { isTablet, height } = useResponsive();
  const isCompactLandscape = isTablet && height < 520;
  const [activeSection, setActiveSection] = useState<SettingsSection>('appearance');
  const [mobilePage, setMobilePage] = useState<SettingsSection | null>(null);
  const [mobileNavDir, setMobileNavDir] = useState<'left' | 'right'>('left');
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [aiStatusSummary, setAiStatusSummary] = useState<{
    hasKey: boolean;
    thinkingLevel: GeminiThinkingLevel;
  }>({ hasKey: false, thinkingLevel: 'medium' });

  useEffect(() => {
    if (!visible) return;
    geminiAiService.getRuntimeSummary().then(s => {
      setAiStatusSummary({ hasKey: s.hasKey, thinkingLevel: s.thinkingLevel });
    });
  }, [visible]);

  const modalScale = useRef(new Animated.Value(1)).current;
  const modalSlideY = useRef(new Animated.Value(0)).current;
  const dragY = useRef(new Animated.Value(0)).current;
  const combinedSlideY = useRef(Animated.add(modalSlideY, dragY)).current;
  const modalOpacity = useRef(new Animated.Value(0)).current;
  const dragBackdropOpacity = useRef(
    dragY.interpolate({
      inputRange: [0, 340],
      outputRange: [1, 0.25],
      extrapolate: 'clamp',
    })
  ).current;
  const backdropOpacity = useRef(Animated.multiply(modalOpacity, dragBackdropOpacity)).current;
  const localThemeTransitionRef = useRef<ThemeTransitionHandle>(null);

  const isDismissingRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const heightRef = useRef(height);
  heightRef.current = height;

  const dismissSheetWithSlide = () => {
    if (isDismissingRef.current) return;
    isDismissingRef.current = true;
    haptics.playSlide();
    if (getGlobalReduceMotion()) {
      isDismissingRef.current = false;
      onCloseRef.current();
      return;
    }
    Animated.parallel([
      Animated.timing(dragY, {
        toValue: Math.max(heightRef.current, 680),
        duration: 215,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(modalOpacity, {
        toValue: 0,
        duration: 185,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      isDismissingRef.current = false;
      onCloseRef.current();
    });
  };

  const snapSheetBack = () => {
    Animated.spring(dragY, {
      toValue: 0,
      speed: 28,
      bounciness: 6,
      useNativeDriver: true,
    }).start();
  };

  const handleSheetPanMove = (dy: number) => {
    if (dy >= 0) {
      dragY.setValue(dy);
    } else {
      // Subtle iOS rubber-band resistance when pulling slightly upward
      dragY.setValue(Math.max(-18, dy * 0.16));
    }
  };

  const handleSheetPanEnd = (dy: number, vy: number) => {
    if (dy > 86 || (vy > 0.5 && dy > 24)) {
      dismissSheetWithSlide();
    } else {
      snapSheetBack();
    }
  };

  // Dedicated grabber bar responder: immediate 0px grab on touch & mouse
  const grabberPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderMove: (_, gs) => handleSheetPanMove(gs.dy),
      onPanResponderRelease: (_, gs) => handleSheetPanEnd(gs.dy, gs.vy),
      onPanResponderTerminate: () => snapSheetBack(),
    })
  ).current;

  // Header bar responder: lets taps on Back / Xong pass through, claims downward drags
  const headerPanResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => false,
      onMoveShouldSetPanResponder: (_, gs) =>
        gs.dy > 6 && Math.abs(gs.dy) > Math.abs(gs.dx) * 1.2,
      onMoveShouldSetPanResponderCapture: (_, gs) =>
        gs.dy > 10 && Math.abs(gs.dy) > Math.abs(gs.dx) * 1.35,
      onPanResponderMove: (_, gs) => handleSheetPanMove(gs.dy),
      onPanResponderRelease: (_, gs) => handleSheetPanEnd(gs.dy, gs.vy),
      onPanResponderTerminate: () => snapSheetBack(),
    })
  ).current;

  useEffect(() => {
    if (!visible) return;
    isDismissingRef.current = false;
    dragY.setValue(0);
    setMobilePage(null);
    if (getGlobalReduceMotion()) {
      modalScale.setValue(1);
      modalSlideY.setValue(0);
      modalOpacity.setValue(1);
      return;
    }
    modalScale.setValue(isTablet ? 0.95 : 1);
    modalSlideY.setValue(isTablet ? 10 : 34);
    modalOpacity.setValue(0);
    Animated.parallel([
      Animated.spring(modalScale, {
        toValue: 1,
        speed: 24,
        bounciness: 5,
        useNativeDriver: true,
      }),
      Animated.spring(modalSlideY, {
        toValue: 0,
        speed: 24,
        bounciness: 4,
        useNativeDriver: true,
      }),
      Animated.timing(modalOpacity, {
        toValue: 1,
        duration: 180,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [visible]);

  const openMobileSection = (sec: SettingsSection) => {
    haptics.playSelect();
    setMobileNavDir('left');
    setMobilePage(sec);
  };

  const backToMobileRoot = () => {
    haptics.playSlide();
    setMobileNavDir('right');
    setMobilePage(null);
  };

  useEffect(() => {
    if (Platform.OS !== 'web' || !visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (clearConfirmOpen) setClearConfirmOpen(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, clearConfirmOpen, onClose]);

  const totalQuestions = useMemo(
    () => quizzes.reduce((s, q) => s + q.questions.length, 0),
    [quizzes]
  );

  const currentAvatar =
    AVATAR_PRESETS.find(a => a.id === settings.avatarId) || AVATAR_PRESETS[0];

  const lastLightThemeRef = useRef<string>(
    settings.themeId === 'warm-cream' ? 'warm-cream' : 'lavender-daylight'
  );
  if (settings.themeId === 'warm-cream' || settings.themeId === 'lavender-daylight') {
    lastLightThemeRef.current = settings.themeId;
  }

  const handleSelectTheme = (
    themeId: string,
    isDarkPreset: boolean,
    origin?: { x?: number; y?: number }
  ) => {
    haptics.playSelect();
    if (!isDarkPreset) {
      lastLightThemeRef.current = themeId;
    }
    const patch: Partial<AppSettings> = {
      themeId,
      theme: isDarkPreset ? 'dark' : 'light',
    };
    const nextBg = resolveThemeColors(themeId, settings.accentColor).bg;
    if (Platform.OS !== 'web' && localThemeTransitionRef.current) {
      localThemeTransitionRef.current.triggerThemeChange(
        nextBg,
        () => {
          onUpdateSettings(patch);
        },
        { ...origin, showEmblem: true }
      );
      return;
    }
    if (onUpdateThemeWithRipple) {
      onUpdateThemeWithRipple(patch, origin);
    } else {
      onUpdateSettings(patch);
    }
  };

  const handleSelectAccent = (
    hex: string | null,
    origin?: { x?: number; y?: number }
  ) => {
    haptics.playSelect();
    if (Platform.OS !== 'web' && localThemeTransitionRef.current) {
      localThemeTransitionRef.current.triggerThemeChange(
        colors.bg,
        () => {
          onUpdateSettings({ accentColor: hex });
        },
        { ...origin, showEmblem: false }
      );
      return;
    }
    if (onUpdateThemeWithRipple) {
      onUpdateThemeWithRipple({ accentColor: hex }, origin);
    } else {
      onUpdateSettings({ accentColor: hex });
    }
  };

  const handleExportBackup = async () => {
    try {
      const payload: BackupData = {
        version: 5,
        exportedAt: Date.now(),
        subjects,
        quizzes,
        attempts,
      };
      const jsonStr = JSON.stringify(payload, null, 2);
      const filename = `quizzz-backup-${new Date().toISOString().slice(0, 10)}.json`;

      if (Platform.OS === 'web') {
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
        showToast('Đã tải xuống file sao lưu JSON');
        return;
      }

      const backupFile = new File(Paths.cache, filename);
      backupFile.write(jsonStr);

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(backupFile.uri, {
          mimeType: 'application/json',
          dialogTitle: 'Lưu bản sao lưu Quizzz',
        });
      } else {
        showToast('Đã xuất file sao lưu');
      }
      haptics.playCorrect();
    } catch {
      showToast('Không thể xuất file sao lưu', 'error');
    }
  };

  const handleImportBackup = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: 'application/json',
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets[0]) return;
      const uri = res.assets[0].uri;
      const content =
        Platform.OS === 'web'
          ? await (await fetch(uri)).text()
          : await new File(uri).text();
      const parsed = JSON.parse(content) as BackupData;

      if (!Array.isArray(parsed.subjects) || !Array.isArray(parsed.quizzes)) {
        showToast('File sao lưu không đúng định dạng Quizzz JSON', 'error');
        return;
      }

      if (Platform.OS === 'web') {
        await storageService.importBackup(parsed);
        await onReloadAll();
        haptics.playCorrect();
        showToast(`Đã khôi phục ${parsed.subjects.length} môn & ${parsed.quizzes.length} bộ đề!`);
        return;
      }

      Alert.alert(
        'Khôi phục dữ liệu?',
        `Nhập ${parsed.subjects.length} môn học và ${parsed.quizzes.length} bộ đề từ bản sao lưu này?`,
        [
          { text: 'Hủy', style: 'cancel' },
          {
            text: 'Khôi phục',
            onPress: async () => {
              await storageService.importBackup(parsed);
              await onReloadAll();
              haptics.playCorrect();
              showToast('Đã khôi phục dữ liệu thành công!');
            },
          },
        ]
      );
    } catch {
      showToast('Không thể đọc file JSON sao lưu', 'error');
    }
  };

  const executeClearAll = async () => {
    await storageService.clearAllData();
    await onReloadAll();
    setClearConfirmOpen(false);
    haptics.playWrong();
    showToast('Đã xóa toàn bộ dữ liệu');
  };

  const webBackdropStyle: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(14px) saturate(140%)',
          WebkitBackdropFilter: 'blur(14px) saturate(140%)',
        } as unknown as ViewStyle)
      : undefined;

  const elevatedCardShadow: ViewStyle =
    Platform.OS === 'web'
      ? ({
          boxShadow: colors.isDark
            ? '0 6px 20px -6px rgba(0,0,0,0.55)'
            : '0 6px 20px -8px rgba(15,23,42,0.08), 0 1px 3px rgba(15,23,42,0.03)',
        } as unknown as ViewStyle)
      : softShadow(colors.isDark, 'sm');

  const switchInactiveBg = colors.isDark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)';

  const sectionTitleMap: Record<SettingsSection, string> = {
    appearance: 'Màn hình & Giao diện',
    study: 'Phòng thi & Luyện tập',
    ai: 'Trợ lý AI (Gemini)',
    profile: 'Hồ sơ cá nhân',
    data: 'Dữ liệu & Sao lưu',
  };

  const sectionSubtitleMap: Record<SettingsSection, string> = {
    appearance: 'Chọn tông nền Sáng, Tối OLED, Kem dịu và màu nhấn toàn ứng dụng',
    study: 'Tinh chỉnh cỡ chữ đề thi, mục tiêu mỗi ngày và phản hồi tương tác',
    ai: 'Kết nối Gemini API, điều chỉnh mức độ suy nghĩ sâu của Gia sư AI',
    profile: 'Tùy chỉnh tên hiển thị, vai trò và ảnh đại diện của bạn',
    data: 'Đồng bộ Firebase Cloud, xuất nhập file JSON và quản lý dữ liệu',
  };

  const getSectionMeta = (id: SettingsSection) => {
    if (id === 'appearance') {
      return settings.themeId === 'warm-cream'
        ? 'Kem Sáng'
        : colors.isDark
        ? 'Tối OLED'
        : 'Sáng';
    }
    if (id === 'study') return `${settings.dailyGoal} câu`;
    if (id === 'ai') {
      return aiStatusSummary.hasKey
        ? THINKING_LEVEL_META[aiStatusSummary.thinkingLevel].shortLabel
        : 'Chưa bật';
    }
    return `${subjects.length} môn`;
  };

  // --- PANE 1: APPEARANCE & ACCENT STUDIO ---
  const renderAppearancePane = () => {
    const currentId =
      THEME_PRESETS.find(p => p.id === settings.themeId)?.id ?? 'oled-obsidian';

    return (
      <View style={styles.paneStack}>
        {/* Theme Studio Gallery */}
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionEyebrow, { color: colors.textMuted }]}>PHONG CÁCH NỀN</Text>
          <View style={[styles.surfaceCard, { backgroundColor: colors.card, padding: 16 }, elevatedCardShadow]}>
            <View style={styles.themeGrid}>
              {THEME_PRESETS.map(preset => {
                const isSelected = currentId === preset.id;
                const pColors = preset.colors;
                const [b1, b2, b3] = preset.previewBars;

                return (
                  <Pressable
                    key={preset.id}
                    onPress={e => {
                      const x = e?.nativeEvent?.pageX;
                      const y = e?.nativeEvent?.pageY;
                      handleSelectTheme(
                        preset.id,
                        preset.isDark,
                        typeof x === 'number' && typeof y === 'number' ? { x, y } : undefined
                      );
                    }}
                    style={state => {
                      const hovered = Boolean((state as { hovered?: boolean }).hovered);
                      return [
                        styles.themeOptionCol,
                        {
                          backgroundColor: isSelected
                            ? hexToRgba(colors.primary, colors.isDark ? 0.14 : 0.08)
                            : 'transparent',
                          transform: [{ scale: hovered ? 1.02 : 1 }],
                        },
                        Platform.OS === 'web'
                          ? ({
                              cursor: 'pointer',
                              transition: 'transform 160ms ease, background-color 160ms ease',
                            } as unknown as ViewStyle)
                          : undefined,
                      ];
                    }}
                  >
                    {/* Miniature Device App Preview */}
                    <View
                      style={[
                        styles.miniDeviceFrame,
                        {
                          backgroundColor: pColors.bg,
                        },
                        isSelected && Platform.OS === 'web'
                          ? ({
                              boxShadow: `0 0 0 2.5px ${colors.primary}, 0 10px 24px -6px ${hexToRgba(colors.primary, 0.35)}`,
                            } as unknown as ViewStyle)
                          : isSelected
                          ? { borderWidth: 2, borderColor: colors.primary }
                          : softShadow(colors.isDark, 'sm'),
                      ]}
                    >
                      <View style={[styles.miniDeviceSidebar, { backgroundColor: pColors.sidebarBg }]}>
                        <View style={[styles.miniBar, { width: '72%', backgroundColor: preset.accent }]} />
                        <View
                          style={[
                            styles.miniBar,
                            {
                              width: '54%',
                              backgroundColor: preset.isDark
                                ? 'rgba(255,255,255,0.18)'
                                : 'rgba(0,0,0,0.12)',
                            },
                          ]}
                        />
                        <View
                          style={[
                            styles.miniBar,
                            {
                              width: '62%',
                              backgroundColor: preset.isDark
                                ? 'rgba(255,255,255,0.12)'
                                : 'rgba(0,0,0,0.08)',
                            },
                          ]}
                        />
                      </View>
                      <View style={{ flex: 1, gap: 5, padding: 7 }}>
                        <View style={[styles.miniCard, { backgroundColor: pColors.card }]}>
                          <View style={[styles.miniBar, { width: 28, backgroundColor: b1 }]} />
                          <View style={[styles.miniBar, { width: 44, backgroundColor: b2 }]} />
                        </View>
                        <View style={{ flexDirection: 'row', gap: 5, flex: 1 }}>
                          <View style={[styles.miniCard, { flex: 1, backgroundColor: pColors.card }]}>
                            <View style={[styles.miniBar, { width: 16, backgroundColor: b3 }]} />
                          </View>
                          <View style={[styles.miniCard, { flex: 1, backgroundColor: pColors.card }]}>
                            <View style={[styles.miniBar, { width: 20, backgroundColor: b1 }]} />
                          </View>
                        </View>
                      </View>

                      {isSelected && (
                        <View style={[styles.themeCheckBadge, { backgroundColor: colors.primary }]}>
                          <Ionicons name="checkmark" size={11} color="#FFFFFF" />
                        </View>
                      )}
                    </View>

                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: isSelected ? '700' : '500',
                        color: isSelected ? colors.primary : colors.text,
                        textAlign: 'center',
                      }}
                      numberOfLines={1}
                    >
                      {preset.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        {/* Accent Color Swatches + Live Preview Strip */}
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionEyebrow, { color: colors.textMuted }]}>MÀU NHẤN CHỦ ĐẠO</Text>
          <View style={[styles.surfaceCard, { backgroundColor: colors.card, padding: 16, gap: 14 }, elevatedCardShadow]}>
            <View style={styles.accentSwatchRow}>
              <Pressable
                onPress={e => {
                  const x = e?.nativeEvent?.pageX;
                  const y = e?.nativeEvent?.pageY;
                  handleSelectAccent(
                    null,
                    typeof x === 'number' && typeof y === 'number' ? { x, y } : undefined
                  );
                }}
                style={state => {
                  const hovered = Boolean((state as { hovered?: boolean }).hovered);
                  return [
                    styles.accentRing,
                    !settings.accentColor && { borderColor: colors.text, borderWidth: 2 },
                    { transform: [{ scale: hovered ? 1.12 : 1 }] },
                    Platform.OS === 'web'
                      ? ({ cursor: 'pointer', transition: 'transform 140ms ease' } as unknown as ViewStyle)
                      : undefined,
                  ];
                }}
              >
                <LinearGradient
                  colors={['#007AFF', '#5856D6', '#34C759', '#FF9500', '#FF2D55']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.accentFill}
                >
                  {!settings.accentColor && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                </LinearGradient>
              </Pressable>

              {ACCENT_SWATCHES.map(hex => {
                const selected = settings.accentColor === hex;
                return (
                  <Pressable
                    key={hex}
                    onPress={e => {
                      const x = e?.nativeEvent?.pageX;
                      const y = e?.nativeEvent?.pageY;
                      handleSelectAccent(
                        hex,
                        typeof x === 'number' && typeof y === 'number' ? { x, y } : undefined
                      );
                    }}
                    style={state => {
                      const hovered = Boolean((state as { hovered?: boolean }).hovered);
                      return [
                        styles.accentRing,
                        selected && { borderColor: hex, borderWidth: 2 },
                        { transform: [{ scale: hovered ? 1.12 : 1 }] },
                        Platform.OS === 'web'
                          ? ({ cursor: 'pointer', transition: 'transform 140ms ease' } as unknown as ViewStyle)
                          : undefined,
                      ];
                    }}
                  >
                    <View
                      style={[
                        styles.accentFill,
                        { backgroundColor: hex },
                        selected && Platform.OS === 'web'
                          ? ({ boxShadow: `0 4px 12px ${hexToRgba(hex, 0.55)}` } as unknown as ViewStyle)
                          : undefined,
                      ]}
                    >
                      {selected && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {/* Mini Live Accent Preview Strip */}
            <View
              style={[
                styles.livePreviewStrip,
                { backgroundColor: hexToRgba(colors.primary, colors.isDark ? 0.12 : 0.07) },
              ]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <View style={[styles.miniAccentDot, { backgroundColor: colors.primary }]} />
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.text }}>
                  Màu nhấn đang áp dụng cho nút bấm & thanh tiến độ
                </Text>
              </View>
              <View
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: 8,
                  backgroundColor: colors.primary,
                }}
              >
                <Text style={{ fontSize: 11.5, fontWeight: '700', color: '#FFFFFF' }}>Xem mẫu</Text>
              </View>
            </View>
          </View>
        </View>
      </View>
    );
  };

  // --- PANE 2: STUDY, TYPOGRAPHY LIVE PREVIEW & INTERACTIONS ---
  const renderStudyPane = () => {
    const fontSize = settings.examFontSize || 16;
    const autoSec = settings.autoNextSeconds || 2;
    const goalIntensity =
      settings.dailyGoal >= 100
        ? 'Nước rút'
        : settings.dailyGoal >= 70
        ? 'Tăng tốc'
        : settings.dailyGoal >= 40
        ? 'Tiêu chuẩn'
        : 'Nhẹ nhàng';

    return (
      <View style={styles.paneStack}>
        {/* Live Exam Font Preview + Daily Goal */}
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionEyebrow, { color: colors.textMuted }]}>
            HIỂN THỊ ĐỀ THI & MỤC TIÊU NGÀY
          </Text>
          <View style={[styles.surfaceCard, { backgroundColor: colors.card }, elevatedCardShadow]}>
            {/* Exam Font Size + Live Miniature Question Preview */}
            <View style={{ padding: 16, gap: 12 }}>
              <View style={styles.spaceBetween}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
                  <SettingRowIcon icon="document-text-outline" tint="#6366F1" isDark={colors.isDark} />
                  <View>
                    <Text style={[styles.rowTitle, { color: colors.text }]}>Cỡ chữ phòng thi</Text>
                    <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                      Xem trực tiếp kích thước hiển thị
                    </Text>
                  </View>
                </View>

                <View style={[styles.stepperPill, { backgroundColor: colors.cardAlt }]}>
                  <BouncePressable
                    onPress={() => onUpdateSettings({ examFontSize: Math.max(13, fontSize - 1) })}
                    contentStyle={styles.stepperBtn}
                  >
                    <Ionicons name="remove" size={15} color={colors.text} />
                  </BouncePressable>
                  <Text style={[styles.stepperVal, { color: colors.text }]}>{fontSize}px</Text>
                  <BouncePressable
                    onPress={() => onUpdateSettings({ examFontSize: Math.min(22, fontSize + 1) })}
                    contentStyle={styles.stepperBtn}
                  >
                    <Ionicons name="add" size={15} color={colors.text} />
                  </BouncePressable>
                </View>
              </View>

              {/* Live Typography Preview Card */}
              <View style={[styles.fontPreviewBox, { backgroundColor: colors.cardAlt }]}>
                <Text style={{ fontSize: 10.5, fontWeight: '700', color: colors.primary, letterSpacing: 0.5 }}>
                  XEM TRƯỚC CÂU HỎI
                </Text>
                <Text
                  style={{
                    fontSize,
                    fontWeight: '600',
                    color: colors.text,
                    lineHeight: Math.round(fontSize * 1.45),
                  }}
                >
                  Đâu là ưu điểm chính của cơ chế ôn tập ngắt quãng SRS?
                </Text>
              </View>
            </View>

            <View style={[styles.insetDivider, { backgroundColor: colors.separator }]} />

            {/* Daily Goal Stepper + Quick Chips */}
            <View style={{ padding: 16, gap: 12 }}>
              <View style={styles.spaceBetween}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11 }}>
                  <SettingRowIcon icon="flame" tint="#F59E0B" isDark={colors.isDark} />
                  <View>
                    <Text style={[styles.rowTitle, { color: colors.text }]}>Mục tiêu mỗi ngày</Text>
                    <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                      Cường độ: {goalIntensity}
                    </Text>
                  </View>
                </View>

                <View style={[styles.stepperPill, { backgroundColor: colors.cardAlt }]}>
                  <BouncePressable
                    onPress={() =>
                      onUpdateSettings({ dailyGoal: Math.max(10, settings.dailyGoal - 10) })
                    }
                    contentStyle={styles.stepperBtn}
                  >
                    <Ionicons name="remove" size={15} color={colors.text} />
                  </BouncePressable>
                  <Text style={[styles.stepperVal, { color: colors.text }]}>
                    {settings.dailyGoal}
                  </Text>
                  <BouncePressable
                    onPress={() =>
                      onUpdateSettings({ dailyGoal: Math.min(300, settings.dailyGoal + 10) })
                    }
                    contentStyle={styles.stepperBtn}
                  >
                    <Ionicons name="add" size={15} color={colors.text} />
                  </BouncePressable>
                </View>
              </View>

              <View style={{ flexDirection: 'row', gap: 7 }}>
                {DAILY_GOAL_PRESETS.map(preset => {
                  const active = settings.dailyGoal === preset;
                  return (
                    <Pressable
                      key={preset}
                      onPress={() => {
                        haptics.playSelect();
                        onUpdateSettings({ dailyGoal: preset });
                      }}
                      style={[
                        styles.goalChip,
                        {
                          backgroundColor: active
                            ? hexToRgba(colors.primary, colors.isDark ? 0.24 : 0.13)
                            : colors.cardAlt,
                        },
                        Platform.OS === 'web'
                          ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                          : undefined,
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: active ? '700' : '600',
                          color: active ? colors.primary : colors.textSecondary,
                          fontVariant: ['tabular-nums'],
                        }}
                      >
                        {preset} câu
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </View>
        </View>

        {/* Interactions & Motion Group */}
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionEyebrow, { color: colors.textMuted }]}>
            TƯƠNG TÁC & HIỆU ỨNG
          </Text>
          <View style={[styles.surfaceCard, { backgroundColor: colors.card }, elevatedCardShadow]}>
            <View style={styles.settingRow}>
              <SettingRowIcon icon="flash" tint="#10B981" isDark={colors.isDark} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: colors.text }]}>Tự chuyển câu tiếp theo</Text>
                <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                  Tự động lướt sang câu kế sau khi trả lời đúng
                </Text>
              </View>
              <IosToggleSwitch
                value={settings.autoNextDefault}
                onValueChange={v => onUpdateSettings({ autoNextDefault: v })}
                activeColor={colors.success}
                inactiveColor={switchInactiveBg}
              />
            </View>

            <View style={[styles.insetDivider, { backgroundColor: colors.separator }]} />

            <View style={styles.settingRow}>
              <SettingRowIcon icon="timer-outline" tint="#0EA5E9" isDark={colors.isDark} />
              <Text style={[styles.rowTitle, { color: colors.text, flex: 1 }]}>
                Độ trễ chuyển câu
              </Text>
              <SlidingSegmentedControl
                options={[
                  { id: '1', label: '1s' },
                  { id: '2', label: '2s' },
                  { id: '3', label: '3s' },
                ]}
                value={String(autoSec)}
                onChange={next => onUpdateSettings({ autoNextSeconds: Number(next) as 1 | 2 | 3 })}
                trackBg={colors.cardAlt}
                activeBg={colors.card}
                activeTextColor={colors.text}
                inactiveTextColor={colors.textMuted}
                height={28}
                padding={3}
                borderRadius={10}
                style={{ width: 132 }}
              />
            </View>

            <View style={[styles.insetDivider, { backgroundColor: colors.separator }]} />

            <View style={styles.settingRow}>
              <SettingRowIcon icon="phone-portrait-outline" tint="#8B5CF6" isDark={colors.isDark} />
              <Text style={[styles.rowTitle, { color: colors.text, flex: 1 }]}>
                Phản hồi rung (Haptics)
              </Text>
              <IosToggleSwitch
                value={settings.hapticsEnabled}
                onValueChange={v => onUpdateSettings({ hapticsEnabled: v })}
                activeColor={colors.success}
                inactiveColor={switchInactiveBg}
              />
            </View>

            <View style={[styles.insetDivider, { backgroundColor: colors.separator }]} />

            <View style={styles.settingRow}>
              <SettingRowIcon icon="notifications-outline" tint="#F59E0B" isDark={colors.isDark} />
              <Text style={[styles.rowTitle, { color: colors.text, flex: 1 }]}>
                Âm thanh đúng / sai
              </Text>
              <IosToggleSwitch
                value={settings.soundEnabled ?? true}
                onValueChange={v => onUpdateSettings({ soundEnabled: v })}
                activeColor={colors.success}
                inactiveColor={switchInactiveBg}
              />
            </View>

            <View style={[styles.insetDivider, { backgroundColor: colors.separator }]} />

            <View style={styles.settingRow}>
              <SettingRowIcon icon="eye-outline" tint="#EC4899" isDark={colors.isDark} />
              <View style={{ flex: 1, gap: 1 }}>
                <Text style={[styles.rowTitle, { color: colors.text }]}>
                  Giảm hiệu ứng chuyển động
                </Text>
                <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                  Tắt lật thẻ 3D, rung & trượt để phản hồi tức thì
                </Text>
              </View>
              <IosToggleSwitch
                value={Boolean(settings.reduceMotion)}
                onValueChange={v => onUpdateSettings({ reduceMotion: v })}
                activeColor={colors.primary}
                inactiveColor={switchInactiveBg}
              />
            </View>
          </View>
        </View>

        {/* Daily KPI Local Notification Reminder */}
        <View style={styles.sectionBlock}>
          <Text style={[styles.sectionEyebrow, { color: colors.textMuted }]}>
            NHẮC ÔN KPI HÀNG NGÀY (IOS)
          </Text>
          <View style={[styles.surfaceCard, { backgroundColor: colors.card }, elevatedCardShadow]}>
            <View style={styles.settingRow}>
              <SettingRowIcon icon="calendar-outline" tint="#0EA5E9" isDark={colors.isDark} />
              <Text style={[styles.rowTitle, { color: colors.text, flex: 1 }]}>
                Thông báo nhắc học mỗi ngày
              </Text>
              <IosToggleSwitch
                value={Boolean(settings.kpiReminderEnabled)}
                onValueChange={async v => {
                  const hour = settings.kpiReminderHour ?? 20;
                  const minute = settings.kpiReminderMinute ?? 0;
                  if (v && Platform.OS !== 'web') {
                    const ok = await requestKpiNotificationPermission();
                    if (!ok) {
                      showToast('Vui lòng cấp quyền Thông báo cho Quizzz trong Cài đặt iOS', 'error');
                      return;
                    }
                  }
                  await onUpdateSettings({
                    kpiReminderEnabled: v,
                    kpiReminderHour: hour,
                    kpiReminderMinute: minute,
                  });
                  if (Platform.OS === 'web') {
                    showToast(
                      v
                        ? `Đã lưu giờ nhắc ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} (hoạt động tự động trên app iOS)`
                        : 'Đã tắt nhắc ôn KPI hàng ngày'
                    );
                  } else {
                    await syncDailyKpiReminder({
                      enabled: v,
                      hour,
                      minute,
                      subjects,
                      quizzes,
                      attempts,
                      dailyGoal: settings.dailyGoal,
                    });
                    showToast(
                      v
                        ? `Đã đặt lịch nhắc KPI lúc ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} mỗi ngày`
                        : 'Đã tắt nhắc ôn KPI hàng ngày'
                    );
                  }
                }}
                activeColor={colors.primary}
                inactiveColor={switchInactiveBg}
              />
            </View>

            {settings.kpiReminderEnabled && (
              <>
                <View style={[styles.insetDivider, { backgroundColor: colors.separator }]} />
                <View style={styles.settingRow}>
                  <SettingRowIcon icon="time-outline" tint="#6366F1" isDark={colors.isDark} />
                  <Text style={[styles.rowTitle, { color: colors.text, flex: 1 }]}>Giờ nhắc ôn</Text>
                  <View style={[styles.stepperPill, { backgroundColor: colors.cardAlt }]}>
                    <BouncePressable
                      onPress={() => {
                        const totalMin =
                          ((settings.kpiReminderHour ?? 20) * 60 +
                            (settings.kpiReminderMinute ?? 0) -
                            30 +
                            1440) %
                          1440;
                        onUpdateSettings({
                          kpiReminderHour: Math.floor(totalMin / 60),
                          kpiReminderMinute: totalMin % 60,
                        });
                      }}
                      contentStyle={styles.stepperBtn}
                    >
                      <Ionicons name="remove" size={15} color={colors.text} />
                    </BouncePressable>
                    <Text style={[styles.stepperVal, { color: colors.text, minWidth: 52 }]}>
                      {String(settings.kpiReminderHour ?? 20).padStart(2, '0')}:
                      {String(settings.kpiReminderMinute ?? 0).padStart(2, '0')}
                    </Text>
                    <BouncePressable
                      onPress={() => {
                        const totalMin =
                          ((settings.kpiReminderHour ?? 20) * 60 +
                            (settings.kpiReminderMinute ?? 0) +
                            30) %
                          1440;
                        onUpdateSettings({
                          kpiReminderHour: Math.floor(totalMin / 60),
                          kpiReminderMinute: totalMin % 60,
                        });
                      }}
                      contentStyle={styles.stepperBtn}
                    >
                      <Ionicons name="add" size={15} color={colors.text} />
                    </BouncePressable>
                  </View>
                </View>

                {Platform.OS !== 'web' && (
                  <>
                    <View style={[styles.insetDivider, { backgroundColor: colors.separator }]} />
                    <Pressable
                      onPress={async () => {
                        const ok = await sendTestKpiNotification(
                          subjects,
                          quizzes,
                          settings.dailyGoal
                        );
                        showToast(
                          ok
                            ? 'Sẽ gửi thông báo thử sau 2 giây!'
                            : 'Chưa có quyền gửi thông báo trên máy',
                          ok ? 'success' : 'error'
                        );
                      }}
                      style={({ pressed }) => [styles.settingRow, pressed && { opacity: 0.7 }]}
                    >
                      <SettingRowIcon icon="notifications-outline" tint={colors.primary} isDark={colors.isDark} />
                      <Text style={[styles.rowTitle, { color: colors.primary, flex: 1 }]}>
                        Gửi thông báo thử ngay
                      </Text>
                      <Ionicons name="chevron-forward" size={16} color={colors.primary} />
                    </Pressable>
                  </>
                )}
              </>
            )}
          </View>
        </View>
      </View>
    );
  };

  // --- PANE 3: PROFILE IDENTITY STUDIO ---
  const renderProfilePane = () => (
    <View style={styles.paneStack}>
      {/* Hero Profile Card with Ambient Wash */}
      <View
        style={[
          styles.heroBannerCard,
          { backgroundColor: colors.card },
          elevatedCardShadow,
        ]}
      >
        <LinearGradient
          pointerEvents="none"
          colors={[
            hexToRgba(colors.primary, colors.isDark ? 0.2 : 0.11),
            'rgba(0,0,0,0)',
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <View style={[styles.profileAvatarLarge, { backgroundColor: currentAvatar.bg }]}>
          <Text style={{ fontSize: 34 }}>{currentAvatar.emoji}</Text>
        </View>
        <View style={{ alignItems: 'center', gap: 3 }}>
          <Text style={{ fontSize: 20, fontWeight: '700', color: colors.text, letterSpacing: -0.4 }}>
            {settings.displayName || 'Học viên Quizzz'}
          </Text>
          <Text style={{ fontSize: 13, color: colors.textSecondary }}>
            {settings.roleLabel || 'Sinh viên'} · Mục tiêu {settings.dailyGoal} câu/ngày
          </Text>
        </View>

        <View style={styles.profileStatsRow}>
          <View style={[styles.profileStatBox, { backgroundColor: colors.cardAlt }]}>
            <Text style={{ fontSize: 17, fontWeight: '800', color: colors.text }}>
              {subjects.length}
            </Text>
            <Text style={{ fontSize: 11, color: colors.textMuted }}>Môn học</Text>
          </View>
          <View style={[styles.profileStatBox, { backgroundColor: colors.cardAlt }]}>
            <Text style={{ fontSize: 17, fontWeight: '800', color: colors.primary }}>
              {totalQuestions}
            </Text>
            <Text style={{ fontSize: 11, color: colors.textMuted }}>Câu hỏi</Text>
          </View>
          <View style={[styles.profileStatBox, { backgroundColor: colors.cardAlt }]}>
            <Text style={{ fontSize: 17, fontWeight: '800', color: colors.success }}>
              {attempts.length}
            </Text>
            <Text style={{ fontSize: 11, color: colors.textMuted }}>Lượt thi</Text>
          </View>
        </View>
      </View>

      <View style={styles.sectionBlock}>
        <Text style={[styles.sectionEyebrow, { color: colors.textMuted }]}>ẢNH ĐẠI DIỆN</Text>
        <View style={[styles.surfaceCard, { backgroundColor: colors.card, padding: 16 }, elevatedCardShadow]}>
          <View style={styles.avatarGrid}>
            {AVATAR_PRESETS.map(av => {
              const selected = settings.avatarId === av.id;
              return (
                <BouncePressable
                  key={av.id}
                  onPress={() => onUpdateSettings({ avatarId: av.id })}
                  contentStyle={[
                    styles.avatarChoice,
                    {
                      backgroundColor: av.bg,
                      borderWidth: selected ? 2.5 : 0,
                      borderColor: selected ? colors.primary : 'transparent',
                    },
                  ]}
                >
                  <Text style={{ fontSize: 22 }}>{av.emoji}</Text>
                </BouncePressable>
              );
            })}
          </View>
        </View>
      </View>

      <View style={styles.sectionBlock}>
        <Text style={[styles.sectionEyebrow, { color: colors.textMuted }]}>THÔNG TIN CÁ NHÂN</Text>
        <View style={[styles.surfaceCard, { backgroundColor: colors.card }, elevatedCardShadow]}>
          <View style={styles.settingRow}>
            <Text style={[styles.rowTitle, { color: colors.text }]}>Tên hiển thị</Text>
            <TextInput
              value={settings.displayName}
              onChangeText={t => onUpdateSettings({ displayName: t })}
              placeholder="Học viên Quizzz"
              placeholderTextColor={colors.textMuted}
              spellCheck={false}
              autoCorrect={false}
              style={[styles.inlineInput, { color: colors.textSecondary }, WEB_INPUT_CLEAN]}
            />
          </View>

          <View style={[styles.insetDivider, { backgroundColor: colors.separator }]} />

          <View style={styles.settingRow}>
            <Text style={[styles.rowTitle, { color: colors.text }]}>Vai trò</Text>
            <TextInput
              value={settings.roleLabel}
              onChangeText={t => onUpdateSettings({ roleLabel: t })}
              placeholder="Sinh viên"
              placeholderTextColor={colors.textMuted}
              spellCheck={false}
              autoCorrect={false}
              style={[styles.inlineInput, { color: colors.textSecondary }, WEB_INPUT_CLEAN]}
            />
          </View>
        </View>
      </View>
    </View>
  );

  // --- PANE 4: DEDICATED AI ASSISTANT ---
  const renderAiPane = () => (
    <View style={styles.paneStack}>
      {/* Luminous AI Runtime Hero Banner */}
      <View
        style={[
          styles.aiHeroStrip,
          { backgroundColor: colors.card },
          elevatedCardShadow,
        ]}
      >
        <LinearGradient
          pointerEvents="none"
          colors={[
            hexToRgba('#8B5CF6', colors.isDark ? 0.22 : 0.11),
            'rgba(0,0,0,0)',
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
        <SettingRowIcon icon="sparkles" tint="#8B5CF6" isDark={colors.isDark} solid size={42} />
        <View style={{ flex: 1, minWidth: 0, gap: 3 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }}>
              Gemini Gia sư AI
            </Text>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
                paddingHorizontal: 8,
                paddingVertical: 3,
                borderRadius: 8,
                backgroundColor: aiStatusSummary.hasKey
                  ? colors.successSoft
                  : colors.warningSoft,
              }}
            >
              <LivePulseDot
                color={aiStatusSummary.hasKey ? colors.success : colors.warning}
                size={6}
                active={aiStatusSummary.hasKey}
              />
              <Text
                style={{
                  fontSize: 10.5,
                  fontWeight: '700',
                  color: aiStatusSummary.hasKey ? colors.success : colors.warning,
                }}
              >
                {aiStatusSummary.hasKey ? 'Sẵn sàng' : 'Chưa gắn khóa'}
              </Text>
            </View>
          </View>
          <Text style={{ fontSize: 12, color: colors.textSecondary }}>
            Mức suy nghĩ: {THINKING_LEVEL_META[aiStatusSummary.thinkingLevel].shortLabel} · Giải thích & tự giải đề hàng loạt
          </Text>
        </View>
      </View>

      <GeminiAiSettingsSection
        colors={colors}
        showToast={showToast}
        onStatusChange={setAiStatusSummary}
      />
    </View>
  );

  // --- PANE 5: CLOUD SYNC, STORAGE BENTO & BACKUP ---
  const renderDataPane = () => (
    <View style={styles.paneStack}>
      {/* 3-Tile Storage Summary Strip */}
      <View style={styles.storageBentoRow}>
        {[
          { label: 'Môn học', val: subjects.length, icon: 'book-outline' as const, tint: '#6366F1' },
          { label: 'Bộ đề', val: quizzes.length, icon: 'document-text-outline' as const, tint: '#0EA5E9' },
          { label: 'Câu hỏi', val: totalQuestions, icon: 'layers' as const, tint: '#10B981' },
        ].map(stat => (
          <View
            key={stat.label}
            style={[
              styles.storageTile,
              { backgroundColor: colors.card },
              elevatedCardShadow,
            ]}
          >
            <SettingRowIcon
              icon={stat.icon === 'layers' ? 'albums-outline' : stat.icon}
              tint={stat.tint}
              isDark={colors.isDark}
              size={30}
            />
            <Text
              style={{
                fontSize: 20,
                fontWeight: '800',
                color: colors.text,
                fontVariant: ['tabular-nums'],
                marginTop: 4,
              }}
            >
              {stat.val}
            </Text>
            <Text style={{ fontSize: 11.5, fontWeight: '500', color: colors.textMuted }}>
              {stat.label}
            </Text>
          </View>
        ))}
      </View>

      <FirebaseCloudSyncSection
        colors={colors}
        settings={settings}
        onUpdateSettings={onUpdateSettings}
        onReloadAll={onReloadAll}
        showToast={showToast}
      />

      <View style={styles.sectionBlock}>
        <Text style={[styles.sectionEyebrow, { color: colors.textMuted }]}>SAO LƯU JSON</Text>
        <View style={[styles.surfaceCard, { backgroundColor: colors.card }, elevatedCardShadow]}>
          <Pressable
            onPress={handleExportBackup}
            style={({ pressed }) => [
              styles.settingRow,
              pressed && { opacity: 0.65 },
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
            ]}
          >
            <SettingRowIcon icon="share-outline" tint={colors.primary} isDark={colors.isDark} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowTitle, { color: colors.text }]}>Xuất file sao lưu</Text>
              <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                Tải toàn bộ môn học, bộ đề & lịch sử về máy
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </Pressable>

          <View style={[styles.insetDivider, { backgroundColor: colors.separator }]} />

          <Pressable
            onPress={handleImportBackup}
            style={({ pressed }) => [
              styles.settingRow,
              pressed && { opacity: 0.65 },
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
            ]}
          >
            <SettingRowIcon icon="download-outline" tint="#10B981" isDark={colors.isDark} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowTitle, { color: colors.text }]}>Khôi phục từ file JSON</Text>
              <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                Nhập lại dữ liệu từ bản sao lưu Quizzz trước đó
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </Pressable>
        </View>
      </View>

      <View style={styles.sectionBlock}>
        <Text style={[styles.sectionEyebrow, { color: colors.textMuted }]}>ỨNG DỤNG</Text>
        <View style={[styles.surfaceCard, { backgroundColor: colors.card }, elevatedCardShadow]}>
          <Pressable
            onPress={() => {
              onClose();
              onReplayWelcome();
            }}
            style={({ pressed }) => [
              styles.settingRow,
              pressed && { opacity: 0.65 },
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
            ]}
          >
            <SettingRowIcon icon="play-circle" tint="#F59E0B" isDark={colors.isDark} />
            <Text style={[styles.rowTitle, { color: colors.text, flex: 1 }]}>
              Phát lại màn chào Quizzz
            </Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </Pressable>

          <View style={[styles.insetDivider, { backgroundColor: colors.separator }]} />

          <Pressable
            onPress={() => {
              onClose();
              onReopenOnboarding();
            }}
            style={({ pressed }) => [
              styles.settingRow,
              pressed && { opacity: 0.65 },
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
            ]}
          >
            <SettingRowIcon icon="bulb-outline" tint="#0EA5E9" isDark={colors.isDark} />
            <Text style={[styles.rowTitle, { color: colors.text, flex: 1 }]}>
              Xem hướng dẫn mở đầu
            </Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </Pressable>
        </View>
      </View>

      <View style={styles.sectionBlock}>
        <Pressable
          onPress={() => {
            haptics.playSelect();
            setClearConfirmOpen(true);
          }}
          style={({ pressed }) => [
            styles.dangerActionCard,
            {
              backgroundColor: colors.dangerSoft,
              opacity: pressed ? 0.72 : 1,
            },
            Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
          ]}
        >
          <Ionicons name="trash-outline" size={16} color={colors.danger} />
          <Text style={{ fontSize: 14, fontWeight: '700', color: colors.danger }}>
            Xóa toàn bộ dữ liệu trên máy
          </Text>
        </Pressable>
      </View>
    </View>
  );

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
          styles.backdrop,
          !isTablet && styles.mobileBackdrop,
          isCompactLandscape && { padding: 10 },
        ]}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              opacity: backdropOpacity,
              backgroundColor: colors.isDark
                ? 'rgba(4, 4, 8, 0.60)'
                : 'rgba(15, 23, 42, 0.28)',
            },
            webBackdropStyle,
          ]}
        >
          {Platform.OS !== 'web' && (
            <BlurView
              intensity={28}
              tint={colors.isDark ? 'dark' : 'light'}
              style={StyleSheet.absoluteFill}
            />
          )}
        </Animated.View>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={() => (isTablet ? onClose() : dismissSheetWithSlide())}
        />

        <Animated.View
          style={[
            isTablet ? styles.windowCard : styles.mobileSheetCard,
            {
              backgroundColor: colors.bg,
              opacity: modalOpacity,
              transform: [{ translateY: combinedSlideY }, { scale: modalScale }],
              ...(isTablet
                ? {
                    width: isCompactLandscape ? '94%' : '90%',
                    maxWidth: 920,
                    height: isCompactLandscape ? '92%' : '84%',
                    maxHeight: 670,
                    flexDirection: 'row',
                  }
                : {
                    width: '100%',
                    maxWidth: 500,
                    height: '92%',
                    flexDirection: 'column',
                  }),
            },
            Platform.OS === 'web'
              ? ({
                  boxShadow: colors.isDark
                    ? '0 32px 80px -14px rgba(0,0,0,0.88)'
                    : '0 32px 80px -18px rgba(15,23,42,0.22)',
                } as unknown as ViewStyle)
              : softShadow(colors.isDark, 'lg'),
          ]}
        >
          {/* Ambient Top-Right Glow inside Studio Window */}
          <LinearGradient
            pointerEvents="none"
            colors={[
              hexToRgba(colors.primary, colors.isDark ? 0.12 : 0.06),
              'rgba(0,0,0,0)',
            ]}
            start={{ x: 1, y: 0 }}
            end={{ x: 0.3, y: 0.45 }}
            style={styles.windowAmbientGlow}
          />

          {/* LEFT macOS SEQUOIA SIDEBAR (iPad / Desktop) */}
          {isTablet ? (
            <View
              style={[
                styles.sidebar,
                isCompactLandscape && { width: 236 },
                { backgroundColor: colors.sidebarBg },
              ]}
            >
              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={[
                  styles.sidebarContent,
                  isCompactLandscape && { paddingVertical: 14, gap: 12 },
                ]}
                showsVerticalScrollIndicator={false}
              >
                <View style={styles.spaceBetween}>
                  <Text style={[styles.sidebarTitle, { color: colors.text }]}>Cài đặt</Text>
                </View>

                {/* Luminous Profile Identity Pill */}
                <Pressable
                  onPress={() => {
                    haptics.playSelect();
                    setActiveSection('profile');
                  }}
                  style={({ pressed }) => [
                    styles.profileSidebarCard,
                    {
                      backgroundColor: colors.card,
                      opacity: pressed ? 0.85 : 1,
                    },
                    activeSection === 'profile' ? elevatedCardShadow : undefined,
                    Platform.OS === 'web'
                      ? ({ cursor: 'pointer', transition: 'all 140ms ease' } as unknown as ViewStyle)
                      : undefined,
                  ]}
                >
                  {activeSection === 'profile' && (
                    <LinearGradient
                      pointerEvents="none"
                      colors={[
                        hexToRgba(colors.primary, colors.isDark ? 0.22 : 0.12),
                        'rgba(0,0,0,0)',
                      ]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={StyleSheet.absoluteFill}
                    />
                  )}
                  <View style={[styles.sidebarAvatar, { backgroundColor: currentAvatar.bg }]}>
                    <Text style={{ fontSize: 22 }}>{currentAvatar.emoji}</Text>
                  </View>
                  <View style={{ flex: 1, minWidth: 0, gap: 1 }}>
                    <Text
                      style={{ fontSize: 14.5, fontWeight: '700', color: colors.text }}
                      numberOfLines={1}
                    >
                      {settings.displayName || 'Học viên Quizzz'}
                    </Text>
                    <Text
                      style={{
                        fontSize: 11.5,
                        color: activeSection === 'profile' ? colors.primary : colors.textMuted,
                        fontWeight: activeSection === 'profile' ? '600' : '400',
                      }}
                      numberOfLines={1}
                    >
                      {settings.roleLabel || 'Sinh viên'} · Hồ sơ
                    </Text>
                  </View>
                  <Ionicons
                    name="chevron-forward"
                    size={15}
                    color={activeSection === 'profile' ? colors.primary : colors.textMuted}
                  />
                </Pressable>

                {/* Floating Elevated Nav Items (macOS Sequoia Style) */}
                <View style={{ gap: 5 }}>
                  {SIDEBAR_ITEMS.map(item => {
                    const active = activeSection === item.id;
                    return (
                      <Pressable
                        key={item.id}
                        onPress={() => {
                          haptics.playSelect();
                          setActiveSection(item.id);
                        }}
                        style={state => {
                          const hovered = Boolean((state as { hovered?: boolean }).hovered);
                          return [
                            styles.sidebarNavRow,
                            active
                              ? [{ backgroundColor: colors.card }, elevatedCardShadow]
                              : hovered
                              ? {
                                  backgroundColor: colors.isDark
                                    ? 'rgba(255,255,255,0.05)'
                                    : 'rgba(15,23,42,0.04)',
                                }
                              : undefined,
                            state.pressed && { opacity: 0.78 },
                            Platform.OS === 'web'
                              ? ({
                                  cursor: 'pointer',
                                  transition: 'background-color 140ms ease',
                                } as unknown as ViewStyle)
                              : undefined,
                          ];
                        }}
                      >
                        <SettingRowIcon
                          icon={item.icon}
                          tint={item.tint}
                          isDark={colors.isDark}
                          solid={active}
                          size={30}
                        />
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text
                            style={{
                              fontSize: 13.5,
                              fontWeight: active ? '700' : '500',
                              color: active ? colors.text : colors.textSecondary,
                            }}
                            numberOfLines={1}
                          >
                            {item.shortLabel}
                          </Text>
                        </View>
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: '600',
                            color: active ? item.tint : colors.textMuted,
                          }}
                          numberOfLines={1}
                        >
                          {getSectionMeta(item.id)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>

              {/* Quiet Brand Version Footer */}
              <View style={styles.sidebarFooter}>
                <BrandLogo size={22} withShadow={false} />
                <Text style={{ fontSize: 11.5, fontWeight: '600', color: colors.textMuted }}>
                  Quizzz v2.0 · Tự động lưu
                </Text>
              </View>
            </View>
          ) : (
            /* iPhone Native Top Sheet Chrome (Swipe down from grabber or header to dismiss) */
            <View
              style={[
                styles.mobileTopChrome,
                { borderBottomColor: mobilePage ? colors.separator : 'transparent' },
              ]}
            >
              <View
                {...grabberPanResponder.panHandlers}
                style={[
                  styles.grabberHitZone,
                  Platform.OS === 'web'
                    ? ({
                        cursor: 'grab',
                        touchAction: 'none',
                        userSelect: 'none',
                      } as unknown as ViewStyle)
                    : undefined,
                ]}
              >
                <View
                  style={[
                    styles.sheetGrabber,
                    {
                      backgroundColor: colors.isDark
                        ? 'rgba(255,255,255,0.28)'
                        : 'rgba(15,23,42,0.20)',
                    },
                  ]}
                />
              </View>
              <View
                {...headerPanResponder.panHandlers}
                style={[
                  styles.mobileNavRow,
                  Platform.OS === 'web'
                    ? ({ touchAction: 'none', userSelect: 'none' } as unknown as ViewStyle)
                    : undefined,
                ]}
              >
                {mobilePage ? (
                  <Pressable
                    onPress={backToMobileRoot}
                    hitSlop={10}
                    style={({ pressed }) => [styles.mobileBackBtn, pressed && { opacity: 0.6 }]}
                  >
                    <Ionicons name="chevron-back" size={20} color={colors.primary} />
                    <Text style={{ fontSize: 15, fontWeight: '600', color: colors.primary }}>
                      Cài đặt
                    </Text>
                  </Pressable>
                ) : (
                  <Text style={[styles.mobileLargeTitle, { color: colors.text }]}>Cài đặt</Text>
                )}

                {mobilePage ? (
                  <Text
                    style={{
                      flex: 1,
                      textAlign: 'center',
                      fontSize: 15.5,
                      fontWeight: '700',
                      color: colors.text,
                    }}
                    numberOfLines={1}
                  >
                    {sectionTitleMap[mobilePage]}
                  </Text>
                ) : null}

                <Pressable
                  onPress={dismissSheetWithSlide}
                  hitSlop={8}
                  style={({ pressed }) => [
                    styles.mobileDonePill,
                    { backgroundColor: colors.primarySoft, opacity: pressed ? 0.72 : 1 },
                  ]}
                >
                  <Text style={{ fontSize: 13.5, fontWeight: '700', color: colors.primary }}>
                    Xong
                  </Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* RIGHT DETAIL PANE / MOBILE 2-LEVEL MASTER-DETAIL */}
          <View style={{ flex: 1, minWidth: 0 }}>
            {isTablet && (
              <View style={styles.detailHeader}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[styles.detailTitle, { color: colors.text }]}>
                    {sectionTitleMap[activeSection]}
                  </Text>
                  <Text style={{ fontSize: 12.5, color: colors.textMuted }} numberOfLines={1}>
                    {sectionSubtitleMap[activeSection]}
                  </Text>
                </View>

                <Pressable
                  onPress={() => {
                    haptics.playSelect();
                    onClose();
                  }}
                  hitSlop={8}
                  style={({ pressed }) => [
                    styles.closeCircleBtn,
                    { backgroundColor: colors.cardAlt, opacity: pressed ? 0.65 : 1 },
                    Platform.OS === 'web'
                      ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                      : undefined,
                  ]}
                >
                  <Ionicons name="close" size={16} color={colors.textSecondary} />
                </Pressable>
              </View>
            )}

            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={[
                styles.detailScroll,
                !isTablet && styles.mobileDetailScroll,
              ]}
              showsVerticalScrollIndicator={false}
              onScrollEndDrag={
                !isTablet && Platform.OS !== 'web'
                  ? e => {
                      if (e.nativeEvent.contentOffset.y < -72) {
                        dismissSheetWithSlide();
                      }
                    }
                  : undefined
              }
            >
              {isTablet ? (
                <ScreenTransition
                  transitionKey={`ipad-settings-${activeSection}`}
                  direction="fade"
                  style={{ flex: undefined }}
                >
                  {activeSection === 'appearance' && renderAppearancePane()}
                  {activeSection === 'study' && renderStudyPane()}
                  {activeSection === 'ai' && renderAiPane()}
                  {activeSection === 'profile' && renderProfilePane()}
                  {activeSection === 'data' && renderDataPane()}
                </ScreenTransition>
              ) : (
                <ScreenTransition
                  transitionKey={`mobile-settings-${mobilePage || 'root'}`}
                  direction={mobileNavDir}
                  style={{ flex: undefined }}
                >
                  {mobilePage === null ? (
                    /* iPhone Studio Settings Root */
                    <View style={styles.paneStack}>
                      {/* Luminous Hero Profile Banner */}
                      <Pressable
                        onPress={() => openMobileSection('profile')}
                        style={({ pressed }) => [
                          styles.mobileProfileHero,
                          {
                            backgroundColor: colors.card,
                            opacity: pressed ? 0.85 : 1,
                          },
                          elevatedCardShadow,
                        ]}
                      >
                        <LinearGradient
                          pointerEvents="none"
                          colors={[
                            hexToRgba(colors.primary, colors.isDark ? 0.18 : 0.09),
                            'rgba(0,0,0,0)',
                          ]}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 1, y: 1 }}
                          style={StyleSheet.absoluteFill}
                        />
                        <View style={[styles.mobileProfileAvatar, { backgroundColor: currentAvatar.bg }]}>
                          <Text style={{ fontSize: 26 }}>{currentAvatar.emoji}</Text>
                        </View>
                        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                          <Text
                            style={{ fontSize: 16.5, fontWeight: '700', color: colors.text }}
                            numberOfLines={1}
                          >
                            {settings.displayName || 'Học viên Quizzz'}
                          </Text>
                          <Text
                            style={{ fontSize: 12.5, color: colors.textSecondary }}
                            numberOfLines={1}
                          >
                            {settings.roleLabel || 'Sinh viên'} · {subjects.length} môn · {totalQuestions} câu
                          </Text>
                        </View>
                        <Ionicons name="chevron-forward" size={17} color={colors.textMuted} />
                      </Pressable>

                      {/* Primary Settings Sections */}
                      <View style={[styles.surfaceCard, { backgroundColor: colors.card }, elevatedCardShadow]}>
                        {SIDEBAR_ITEMS.map((item, idx) => (
                          <React.Fragment key={item.id}>
                            {idx > 0 && (
                              <View style={[styles.insetDivider, { backgroundColor: colors.separator }]} />
                            )}
                            <Pressable
                              onPress={() => openMobileSection(item.id)}
                              style={({ pressed }) => [
                                styles.settingRow,
                                pressed && { opacity: 0.72 },
                              ]}
                            >
                              <SettingRowIcon
                                icon={item.icon}
                                tint={item.tint}
                                isDark={colors.isDark}
                                solid
                                size={32}
                              />
                              <Text style={[styles.rowTitle, { color: colors.text, flex: 1 }]}>
                                {item.label}
                              </Text>
                              <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.textMuted }}>
                                {getSectionMeta(item.id)}
                              </Text>
                              <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                            </Pressable>
                          </React.Fragment>
                        ))}
                      </View>

                      {/* Quick Access Toggles */}
                      <View style={styles.sectionBlock}>
                        <Text style={[styles.sectionEyebrow, { color: colors.textMuted }]}>
                          TRUY CẬP NHANH
                        </Text>
                        <View style={[styles.surfaceCard, { backgroundColor: colors.card }, elevatedCardShadow]}>
                          <View style={styles.settingRow}>
                            <SettingRowIcon
                              icon={colors.isDark ? 'moon' : 'sunny'}
                              tint={colors.isDark ? '#6366F1' : '#F59E0B'}
                              isDark={colors.isDark}
                              solid
                              size={32}
                            />
                            <Text style={[styles.rowTitle, { color: colors.text, flex: 1 }]}>
                              Chế độ tối (OLED)
                            </Text>
                            <IosToggleSwitch
                              value={colors.isDark}
                              onValueChange={(v, origin) =>
                                handleSelectTheme(
                                  v ? 'oled-obsidian' : lastLightThemeRef.current,
                                  v,
                                  origin
                                )
                              }
                              activeColor={colors.primary}
                              inactiveColor={switchInactiveBg}
                            />
                          </View>

                          <View style={[styles.insetDivider, { backgroundColor: colors.separator }]} />

                          <Pressable
                            onPress={() => {
                              onClose();
                              onReplayWelcome();
                            }}
                            style={({ pressed }) => [styles.settingRow, pressed && { opacity: 0.7 }]}
                          >
                            <SettingRowIcon
                              icon="play-circle"
                              tint="#F59E0B"
                              isDark={colors.isDark}
                              solid
                              size={32}
                            />
                            <Text style={[styles.rowTitle, { color: colors.text, flex: 1 }]}>
                              Phát lại màn hình chào
                            </Text>
                            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                          </Pressable>
                        </View>
                      </View>

                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingTop: 4 }}>
                        <BrandLogo size={20} withShadow={false} />
                        <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textMuted }}>
                          Quizzz v2.0 · {subjects.length} môn · {totalQuestions} câu hỏi
                        </Text>
                      </View>
                    </View>
                  ) : (
                    <>
                      {mobilePage === 'appearance' && renderAppearancePane()}
                      {mobilePage === 'study' && renderStudyPane()}
                      {mobilePage === 'ai' && renderAiPane()}
                      {mobilePage === 'profile' && renderProfilePane()}
                      {mobilePage === 'data' && renderDataPane()}
                    </>
                  )}
                </ScreenTransition>
              )}
            </ScrollView>
          </View>
        </Animated.View>

        {/* Cross-Platform Spring Destructive Clear Confirmation */}
        {clearConfirmOpen && (
          <View style={[styles.confirmOverlay, { backgroundColor: colors.overlay }]}>
            <SpringModalCard
              style={[
                styles.confirmBox,
                { backgroundColor: colors.card },
                softShadow(colors.isDark, 'lg'),
              ]}
            >
              <View style={{ alignItems: 'center', gap: 10 }}>
                <SettingRowIcon icon="trash-outline" tint={colors.danger} isDark={colors.isDark} size={46} />
                <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text, textAlign: 'center' }}>
                  Xóa toàn bộ dữ liệu?
                </Text>
                <Text
                  style={{
                    fontSize: 13,
                    color: colors.textSecondary,
                    textAlign: 'center',
                    lineHeight: 19,
                  }}
                >
                  Tất cả môn học, bộ đề và lịch sử thi trên thiết bị này sẽ bị xóa vĩnh viễn.
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
                <Pressable
                  onPress={() => {
                    haptics.playSelect();
                    setClearConfirmOpen(false);
                  }}
                  style={({ pressed }) => [
                    styles.confirmBtn,
                    { backgroundColor: colors.cardAlt, opacity: pressed ? 0.75 : 1 },
                    Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
                  ]}
                >
                  <Text style={{ fontSize: 13.5, fontWeight: '600', color: colors.text }}>Hủy</Text>
                </Pressable>
                <Pressable
                  onPress={executeClearAll}
                  style={({ pressed }) => [
                    styles.confirmBtn,
                    { backgroundColor: colors.danger, opacity: pressed ? 0.85 : 1 },
                    Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
                  ]}
                >
                  <Text style={{ fontSize: 13.5, fontWeight: '700', color: '#FFFFFF' }}>
                    Xóa sạch
                  </Text>
                </Pressable>
              </View>
            </SpringModalCard>
          </View>
        )}

        {Platform.OS !== 'web' && <ThemeTransitionOverlay ref={localThemeTransitionRef} />}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  mobileBackdrop: {
    justifyContent: 'flex-end',
    padding: 0,
  },
  windowCard: {
    borderRadius: 28,
    overflow: 'hidden',
    position: 'relative',
  },
  mobileSheetCard: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
    position: 'relative',
  },
  windowAmbientGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 180,
  },
  sidebar: {
    width: 268,
    paddingHorizontal: 14,
  },
  sidebarContent: {
    paddingTop: 22,
    paddingBottom: 14,
    gap: 14,
  },
  sidebarTitle: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.6,
    paddingHorizontal: 6,
  },
  profileSidebarCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 11,
    borderRadius: 17,
    overflow: 'hidden',
  },
  sidebarAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sidebarNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 14,
  },
  sidebarFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 8,
    paddingVertical: 14,
  },
  mobileTopChrome: {
    paddingTop: 0,
    paddingBottom: 12,
    paddingHorizontal: 18,
    gap: 2,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  grabberHitZone: {
    width: '100%',
    paddingTop: 10,
    paddingBottom: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetGrabber: {
    width: 40,
    height: 4.5,
    borderRadius: 999,
    alignSelf: 'center',
  },
  mobileNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 34,
    gap: 8,
  },
  mobileBackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginLeft: -4,
  },
  mobileLargeTitle: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  mobileDonePill: {
    paddingHorizontal: 13,
    height: 32,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 26,
    paddingTop: 22,
    paddingBottom: 14,
  },
  detailTitle: {
    fontSize: 21,
    fontWeight: '700',
    letterSpacing: -0.45,
  },
  closeCircleBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  detailScroll: {
    paddingHorizontal: 26,
    paddingTop: 4,
    paddingBottom: 32,
  },
  mobileDetailScroll: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 38,
  },
  paneStack: {
    gap: 20,
  },
  sectionBlock: {
    gap: 8,
  },
  sectionEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.75,
    paddingHorizontal: 6,
  },
  surfaceCard: {
    borderRadius: 20,
    overflow: 'hidden',
  },
  spaceBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 13,
  },
  rowTitle: {
    fontSize: 14.5,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  insetDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 60,
  },
  themeGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  themeOptionCol: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
    padding: 8,
    borderRadius: 16,
  },
  miniDeviceFrame: {
    width: '100%',
    aspectRatio: 1.38,
    borderRadius: 12,
    flexDirection: 'row',
    overflow: 'hidden',
    position: 'relative',
  },
  miniDeviceSidebar: {
    width: '28%',
    padding: 6,
    gap: 4,
  },
  miniBar: {
    height: 4,
    borderRadius: 2,
  },
  miniCard: {
    borderRadius: 6,
    padding: 5,
    gap: 3,
  },
  themeCheckBadge: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    width: 19,
    height: 19,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accentSwatchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  accentRing: {
    width: 36,
    height: 36,
    borderRadius: 18,
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accentFill: {
    width: '100%',
    height: '100%',
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  livePreviewStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 13,
  },
  miniAccentDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  stepperPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 11,
    padding: 3,
    gap: 2,
  },
  stepperBtn: {
    width: 30,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperVal: {
    fontSize: 13.5,
    fontWeight: '700',
    minWidth: 42,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  fontPreviewBox: {
    borderRadius: 14,
    padding: 13,
    gap: 5,
  },
  goalChip: {
    flex: 1,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBannerCard: {
    borderRadius: 22,
    padding: 20,
    alignItems: 'center',
    gap: 12,
    overflow: 'hidden',
  },
  profileAvatarLarge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileStatsRow: {
    flexDirection: 'row',
    gap: 9,
    width: '100%',
    marginTop: 4,
  },
  profileStatBox: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 11,
    alignItems: 'center',
    gap: 2,
  },
  avatarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  avatarChoice: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inlineInput: {
    flex: 1,
    fontSize: 14.5,
    textAlign: 'right',
    paddingVertical: 2,
  },
  aiHeroStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    padding: 16,
    borderRadius: 20,
    overflow: 'hidden',
  },
  storageBentoRow: {
    flexDirection: 'row',
    gap: 10,
  },
  storageTile: {
    flex: 1,
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: 'center',
    gap: 2,
  },
  dangerActionCard: {
    height: 48,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  mobileProfileHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    padding: 16,
    borderRadius: 20,
    overflow: 'hidden',
  },
  mobileProfileAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  confirmBox: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 24,
    padding: 24,
    gap: 16,
  },
  confirmBtn: {
    flex: 1,
    height: 42,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
