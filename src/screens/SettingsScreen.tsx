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
import { Subject, Quiz, QuizAttempt, BackupData, AppSettings } from '../types';
import {
  AppColors,
  AVATAR_PRESETS,
  THEME_PRESETS,
  ACCENT_SWATCHES,
  MODAL_SUPPORTED_ORIENTATIONS,
  TYPO,
  resolveThemeColors,
  hexToRgba,
  softShadow,
  useResponsive,
} from '../theme/theme';
import {
  BouncePressable,
  ScreenTransition,
  SlidingSegmentedControl,
} from '../components/AnimatedPrimitives';
import { HoverPillButton } from '../components/LuxuryPrimitives';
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

/**
 * Pixel-perfect cross-platform iOS Toggle Switch (always centered vertically on iOS, Android & Web).
 */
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
    Animated.spring(anim, {
      toValue: value ? 1 : 0,
      speed: 26,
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

const SIDEBAR_ITEMS: {
  id: SettingsSection;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  squircleBg: string;
}[] = [
  {
    id: 'appearance',
    label: 'Màn hình & Giao diện',
    icon: 'sunny',
    squircleBg: '#007AFF',
  },
  {
    id: 'study',
    label: 'Phòng thi & Luyện tập',
    icon: 'options',
    squircleBg: '#5856D6',
  },
  {
    id: 'ai',
    label: 'Trợ lý AI (Gemini)',
    icon: 'sparkles',
    squircleBg: '#AF52DE',
  },
  {
    id: 'data',
    label: 'Dữ liệu & Sao lưu',
    icon: 'cloud-upload',
    squircleBg: '#34C759',
  },
];

/**
 * Authentic iPadOS Settings.app Modal:
 * - Left sidebar with large "Cài đặt" title, Apple ID-style Profile Banner Card,
 *   and iconic Apple colored squircle navigation rows
 * - Right pane using authentic iPadOS Inset Grouped Lists (UITableViewStyle.insetGrouped),
 *   Display & Brightness side-by-side device previews, and Telegram circular theme ripple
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
  const modalOpacity = useRef(new Animated.Value(0)).current;
  const localThemeTransitionRef = useRef<ThemeTransitionHandle>(null);

  useEffect(() => {
    if (visible) {
      setMobilePage(null);
      modalScale.setValue(isTablet ? 0.96 : 1);
      modalSlideY.setValue(isTablet ? 0 : 32);
      modalOpacity.setValue(0);
      Animated.parallel([
        Animated.spring(modalScale, {
          toValue: 1,
          speed: 22,
          bounciness: 4,
          useNativeDriver: true,
        }),
        Animated.spring(modalSlideY, {
          toValue: 0,
          speed: 22,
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
    }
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
          backdropFilter: 'blur(10px) saturate(135%)',
          WebkitBackdropFilter: 'blur(10px) saturate(135%)',
        } as unknown as ViewStyle)
      : undefined;

  const sectionTitleMap: Record<SettingsSection, string> = {
    appearance: 'Màn hình & Giao diện',
    study: 'Phòng thi & Luyện tập',
    ai: 'Trợ lý AI (Gemini)',
    profile: 'Hồ sơ cá nhân',
    data: 'Dữ liệu & Sao lưu',
  };

  // --- PANE 1: iPadOS DISPLAY & BRIGHTNESS STYLE APPEARANCE ---
  const renderAppearancePane = () => {
    const currentId =
      THEME_PRESETS.find(p => p.id === settings.themeId)?.id ?? 'oled-obsidian';

    return (
      <View style={styles.paneStack}>
        <View style={styles.iosSection}>
          <Text style={[styles.iosSectionHeader, { color: colors.textMuted }]}>GIAO DIỆN</Text>
          <View style={[styles.iosGroupCard, { backgroundColor: colors.card, padding: 14 }]}>
            <View style={styles.iosThemeRow}>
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
                        styles.iosAppearanceOption,
                        {
                          transform: [{ scale: hovered ? 1.015 : 1 }],
                        },
                        Platform.OS === 'web'
                          ? ({
                              cursor: 'pointer',
                              transition: 'transform 160ms ease',
                            } as unknown as ViewStyle)
                          : undefined,
                      ];
                    }}
                  >
                    {/* Miniature iPad Device Screen Preview */}
                    <View
                      style={[
                        styles.miniDeviceFrame,
                        {
                          backgroundColor: pColors.bg,
                          borderColor: isSelected ? colors.primary : 'transparent',
                          borderWidth: isSelected ? 2 : 0,
                        },
                        softShadow(colors.isDark, 'sm'),
                      ]}
                    >
                      <View style={[styles.miniDeviceSidebar, { backgroundColor: pColors.sidebarBg }]}>
                        <View style={[styles.miniDotBar, { width: '75%', backgroundColor: preset.accent }]} />
                        <View
                          style={[
                            styles.miniDotBar,
                            {
                              width: '55%',
                              backgroundColor: preset.isDark ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.12)',
                            },
                          ]}
                        />
                      </View>
                      <View style={{ flex: 1, gap: 6, padding: 8 }}>
                        <View style={[styles.miniCardBlock, { backgroundColor: pColors.card }]}>
                          <View style={[styles.miniDotBar, { width: 26, backgroundColor: b1 }]} />
                          <View style={[styles.miniDotBar, { width: 42, backgroundColor: b2 }]} />
                        </View>
                        <View style={{ flexDirection: 'row', gap: 5, flex: 1 }}>
                          <View style={[styles.miniCardBlock, { flex: 1, backgroundColor: pColors.card }]}>
                            <View style={[styles.miniDotBar, { width: 18, backgroundColor: b3 }]} />
                          </View>
                          <View style={[styles.miniCardBlock, { flex: 1, backgroundColor: pColors.card }]}>
                            <View style={[styles.miniDotBar, { width: 22, backgroundColor: b1 }]} />
                          </View>
                        </View>
                      </View>
                    </View>

                    {/* Label + Authentic iOS Radio Checkmark underneath */}
                    <Text
                      style={[styles.iosThemeLabel, { color: colors.text }]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.82}
                    >
                      {preset.name}
                    </Text>
                    <View
                      style={[
                        styles.iosRadioCircle,
                        isSelected
                          ? { backgroundColor: colors.primary, borderColor: colors.primary }
                          : { borderColor: colors.textMuted },
                      ]}
                    >
                      {isSelected && <Ionicons name="checkmark" size={12} color="#FFFFFF" />}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>

        {/* Accent Color Inset Grouped Card */}
        <View style={styles.iosSection}>
          <Text style={[styles.iosSectionHeader, { color: colors.textMuted }]}>MÀU NHẤN</Text>
          <View style={[styles.iosGroupCard, { backgroundColor: colors.card, padding: 14 }]}>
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
                    { transform: [{ scale: hovered ? 1.1 : 1 }] },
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
                        selected && { borderColor: colors.text, borderWidth: 2 },
                        { transform: [{ scale: hovered ? 1.1 : 1 }] },
                        Platform.OS === 'web'
                          ? ({ cursor: 'pointer', transition: 'transform 140ms ease' } as unknown as ViewStyle)
                          : undefined,
                      ];
                    }}
                  >
                    <View style={[styles.accentFill, { backgroundColor: hex }]}>
                      {selected && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      </View>
    );
  };

  // --- PANE 2: iPadOS INSET GROUPED STUDY SETTINGS ---
  const renderStudyPane = () => {
    const fontSize = settings.examFontSize || 16;
    const autoSec = settings.autoNextSeconds || 2;

    return (
      <View style={styles.paneStack}>
        <View style={styles.iosSection}>
          <Text style={[styles.iosSectionHeader, { color: colors.textMuted }]}>
            HIỂN THỊ & MỤC TIÊU
          </Text>
          <View style={[styles.iosGroupCard, { backgroundColor: colors.card }]}>
            {/* Exam Font Size */}
            <View style={styles.iosRow}>
              <Text style={[styles.iosRowLabel, { color: colors.text }]}>Cỡ chữ đề thi</Text>
              <View style={[styles.iosStepper, { backgroundColor: colors.cardAlt }]}>
                <BouncePressable
                  onPress={() => onUpdateSettings({ examFontSize: Math.max(13, fontSize - 1) })}
                  contentStyle={styles.iosStepBtn}
                >
                  <Ionicons name="remove" size={15} color={colors.text} />
                </BouncePressable>
                <Text style={[styles.iosStepVal, { color: colors.text }]}>{fontSize}px</Text>
                <BouncePressable
                  onPress={() => onUpdateSettings({ examFontSize: Math.min(22, fontSize + 1) })}
                  contentStyle={styles.iosStepBtn}
                >
                  <Ionicons name="add" size={15} color={colors.text} />
                </BouncePressable>
              </View>
            </View>

            <View style={[styles.iosInsetDivider, { backgroundColor: colors.separator }]} />

            {/* Daily Goal */}
            <View style={styles.iosRow}>
              <Text style={[styles.iosRowLabel, { color: colors.text }]}>Mục tiêu mỗi ngày</Text>
              <View style={[styles.iosStepper, { backgroundColor: colors.cardAlt }]}>
                <BouncePressable
                  onPress={() =>
                    onUpdateSettings({ dailyGoal: Math.max(10, settings.dailyGoal - 10) })
                  }
                  contentStyle={styles.iosStepBtn}
                >
                  <Ionicons name="remove" size={15} color={colors.text} />
                </BouncePressable>
                <Text style={[styles.iosStepVal, { color: colors.text }]}>
                  {settings.dailyGoal} câu
                </Text>
                <BouncePressable
                  onPress={() =>
                    onUpdateSettings({ dailyGoal: Math.min(300, settings.dailyGoal + 10) })
                  }
                  contentStyle={styles.iosStepBtn}
                >
                  <Ionicons name="add" size={15} color={colors.text} />
                </BouncePressable>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.iosSection}>
          <Text style={[styles.iosSectionHeader, { color: colors.textMuted }]}>TƯƠNG TÁC</Text>
          <View style={[styles.iosGroupCard, { backgroundColor: colors.card }]}>
            <View style={styles.iosRow}>
              <Text style={[styles.iosRowLabel, { color: colors.text }]}>Tự chuyển câu</Text>
              <IosToggleSwitch
                value={settings.autoNextDefault}
                onValueChange={v => onUpdateSettings({ autoNextDefault: v })}
                activeColor={colors.success}
                inactiveColor={colors.isDark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)'}
              />
            </View>

            <View style={[styles.iosInsetDivider, { backgroundColor: colors.separator }]} />

            <View style={styles.iosRow}>
              <Text style={[styles.iosRowLabel, { color: colors.text }]}>Tốc độ chuyển câu</Text>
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
                style={{ width: 138 }}
              />
            </View>

            <View style={[styles.iosInsetDivider, { backgroundColor: colors.separator }]} />

            <View style={styles.iosRow}>
              <Text style={[styles.iosRowLabel, { color: colors.text }]}>Hiệu ứng rung (Haptics)</Text>
              <IosToggleSwitch
                value={settings.hapticsEnabled}
                onValueChange={v => onUpdateSettings({ hapticsEnabled: v })}
                activeColor={colors.success}
                inactiveColor={colors.isDark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)'}
              />
            </View>

            <View style={[styles.iosInsetDivider, { backgroundColor: colors.separator }]} />

            <View style={styles.iosRow}>
              <Text style={[styles.iosRowLabel, { color: colors.text }]}>Âm thanh đúng / sai</Text>
              <IosToggleSwitch
                value={settings.soundEnabled ?? true}
                onValueChange={v => onUpdateSettings({ soundEnabled: v })}
                activeColor={colors.success}
                inactiveColor={colors.isDark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)'}
              />
            </View>

            <View style={[styles.iosInsetDivider, { backgroundColor: colors.separator }]} />

            <View style={styles.iosRow}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[styles.iosRowLabel, { color: colors.text }]}>
                  Giảm hiệu ứng chuyển động
                </Text>
                <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                  Tắt hoạt ảnh lật thẻ, rung & trượt để phản hồi tức thì
                </Text>
              </View>
              <IosToggleSwitch
                value={Boolean(settings.reduceMotion)}
                onValueChange={v => onUpdateSettings({ reduceMotion: v })}
                activeColor={colors.primary}
                inactiveColor={colors.isDark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)'}
              />
            </View>
          </View>
        </View>

        {/* Daily KPI Local Notification Reminder (iOS / iPadOS) */}
        <View style={styles.iosSection}>
          <Text style={[styles.iosSectionHeader, { color: colors.textMuted }]}>
            NHẮC ÔN KPI HÀNG NGÀY (IOS)
          </Text>
          <View style={[styles.iosGroupCard, { backgroundColor: colors.card }]}>
            <View style={styles.iosRow}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.iosRowLabel, { color: colors.text }]}>
                  Thông báo nhắc học mỗi ngày
                </Text>
              </View>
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
                inactiveColor={colors.isDark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)'}
              />
            </View>

            {settings.kpiReminderEnabled && (
              <>
                <View style={[styles.iosInsetDivider, { backgroundColor: colors.separator }]} />
                <View style={styles.iosRow}>
                  <Text style={[styles.iosRowLabel, { color: colors.text }]}>Giờ nhắc ôn</Text>
                  <View style={[styles.iosStepper, { backgroundColor: colors.cardAlt }]}>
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
                      contentStyle={styles.iosStepBtn}
                    >
                      <Ionicons name="remove" size={15} color={colors.text} />
                    </BouncePressable>
                    <Text style={[styles.iosStepVal, { color: colors.text, minWidth: 54 }]}>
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
                      contentStyle={styles.iosStepBtn}
                    >
                      <Ionicons name="add" size={15} color={colors.text} />
                    </BouncePressable>
                  </View>
                </View>

                {Platform.OS !== 'web' && (
                  <>
                    <View style={[styles.iosInsetDivider, { backgroundColor: colors.separator }]} />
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
                      style={({ pressed }) => [styles.iosRow, pressed && { opacity: 0.7 }]}
                    >
                      <Text style={[styles.iosRowLabel, { color: colors.primary, fontWeight: '500' }]}>
                        Gửi thông báo thử ngay
                      </Text>
                      <Ionicons name="notifications-outline" size={16} color={colors.primary} />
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

  // --- PANE 3: APPLE ID STYLE PROFILE PANE ---
  const renderProfilePane = () => (
    <View style={styles.paneStack}>
      <View style={styles.profileHero}>
        <View style={[styles.profileAvatarLarge, { backgroundColor: currentAvatar.bg }]}>
          <Text style={{ fontSize: 34 }}>{currentAvatar.emoji}</Text>
        </View>
        <Text style={[TYPO.title3, { color: colors.text }]}>
          {settings.displayName || 'Học viên Quizzz'}
        </Text>
        <Text style={{ fontSize: 13, color: colors.textMuted }}>
          {settings.roleLabel || 'Sinh viên'}
        </Text>
      </View>

      <View style={styles.iosSection}>
        <Text style={[styles.iosSectionHeader, { color: colors.textMuted }]}>ẢNH ĐẠI DIỆN</Text>
        <View style={[styles.iosGroupCard, { backgroundColor: colors.card, padding: 14 }]}>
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

      <View style={styles.iosSection}>
        <Text style={[styles.iosSectionHeader, { color: colors.textMuted }]}>THÔNG TIN CÁ NHÂN</Text>
        <View style={[styles.iosGroupCard, { backgroundColor: colors.card }]}>
          <View style={styles.iosRow}>
            <Text style={[styles.iosRowLabel, { color: colors.text }]}>Tên hiển thị</Text>
            <TextInput
              value={settings.displayName}
              onChangeText={t => onUpdateSettings({ displayName: t })}
              placeholder="Học viên Quizzz"
              placeholderTextColor={colors.textMuted}
              style={[styles.iosTextInput, { color: colors.textSecondary }, WEB_INPUT_CLEAN]}
            />
          </View>

          <View style={[styles.iosInsetDivider, { backgroundColor: colors.separator }]} />

          <View style={styles.iosRow}>
            <Text style={[styles.iosRowLabel, { color: colors.text }]}>Vai trò</Text>
            <TextInput
              value={settings.roleLabel}
              onChangeText={t => onUpdateSettings({ roleLabel: t })}
              placeholder="Sinh viên"
              placeholderTextColor={colors.textMuted}
              style={[styles.iosTextInput, { color: colors.textSecondary }, WEB_INPUT_CLEAN]}
            />
          </View>
        </View>
      </View>
    </View>
  );

  // --- PANE 3.5: DEDICATED AI ASSISTANT (GEMINI) ---
  const renderAiPane = () => (
    <GeminiAiSettingsSection
      colors={colors}
      showToast={showToast}
      onStatusChange={setAiStatusSummary}
    />
  );

  // --- PANE 4: iPadOS DATA & BACKUP ---
  const renderDataPane = () => (
    <View style={styles.paneStack}>
      <FirebaseCloudSyncSection
        colors={colors}
        settings={settings}
        onUpdateSettings={onUpdateSettings}
        onReloadAll={onReloadAll}
        showToast={showToast}
      />

      <View style={styles.iosSection}>
        <Text style={[styles.iosSectionHeader, { color: colors.textMuted }]}>LƯU TRỮ TRÊN MÁY</Text>
        <View style={[styles.iosGroupCard, { backgroundColor: colors.card }]}>
          <View style={styles.iosRow}>
            <Text style={[styles.iosRowLabel, { color: colors.text }]}>Môn học</Text>
            <Text style={[styles.iosRowValue, { color: colors.textMuted }]}>{subjects.length}</Text>
          </View>
          <View style={[styles.iosInsetDivider, { backgroundColor: colors.separator }]} />
          <View style={styles.iosRow}>
            <Text style={[styles.iosRowLabel, { color: colors.text }]}>Bộ đề & Câu hỏi</Text>
            <Text style={[styles.iosRowValue, { color: colors.textMuted }]}>
              {quizzes.length} đề · {totalQuestions} câu
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.iosSection}>
        <Text style={[styles.iosSectionHeader, { color: colors.textMuted }]}>SAO LƯU JSON</Text>
        <View style={[styles.iosGroupCard, { backgroundColor: colors.card }]}>
          <Pressable
            onPress={handleExportBackup}
            style={({ pressed }) => [
              styles.iosRow,
              pressed && { opacity: 0.65 },
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
            ]}
          >
            <Text style={[styles.iosRowLabel, { color: colors.primary }]}>Xuất file sao lưu</Text>
            <Ionicons name="share-outline" size={18} color={colors.primary} />
          </Pressable>
          <View style={[styles.iosInsetDivider, { backgroundColor: colors.separator }]} />
          <Pressable
            onPress={handleImportBackup}
            style={({ pressed }) => [
              styles.iosRow,
              pressed && { opacity: 0.65 },
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
            ]}
          >
            <Text style={[styles.iosRowLabel, { color: colors.primary }]}>Khôi phục từ file JSON</Text>
            <Ionicons name="download-outline" size={18} color={colors.primary} />
          </Pressable>
        </View>
      </View>

      <View style={styles.iosSection}>
        <Text style={[styles.iosSectionHeader, { color: colors.textMuted }]}>ỨNG DỤNG</Text>
        <View style={[styles.iosGroupCard, { backgroundColor: colors.card }]}>
          <Pressable
            onPress={() => {
              onClose();
              onReplayWelcome();
            }}
            style={({ pressed }) => [
              styles.iosRow,
              pressed && { opacity: 0.65 },
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
            ]}
          >
            <Text style={[styles.iosRowLabel, { color: colors.text }]}>Phát lại màn chào Quizzz</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </Pressable>
          <View style={[styles.iosInsetDivider, { backgroundColor: colors.separator }]} />
          <Pressable
            onPress={() => {
              onClose();
              onReopenOnboarding();
            }}
            style={({ pressed }) => [
              styles.iosRow,
              pressed && { opacity: 0.65 },
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
            ]}
          >
            <Text style={[styles.iosRowLabel, { color: colors.text }]}>Xem hướng dẫn mở đầu</Text>
            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
          </Pressable>
        </View>
      </View>

      <View style={styles.iosSection}>
        <View style={[styles.iosGroupCard, { backgroundColor: colors.card }]}>
          <Pressable
            onPress={() => setClearConfirmOpen(true)}
            style={({ pressed }) => [
              styles.iosRow,
              { justifyContent: 'center' },
              pressed && { opacity: 0.65 },
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
            ]}
          >
            <Text style={[styles.iosRowLabel, { color: colors.danger, fontWeight: '500' }]}>
              Xóa toàn bộ dữ liệu trên máy
            </Text>
          </Pressable>
        </View>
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
          {
            backgroundColor:
              Platform.OS === 'web'
                ? hexToRgba(colors.bg, colors.isDark ? 0.44 : 0.28)
                : hexToRgba(colors.bg, colors.isDark ? 0.28 : 0.18),
          },
          webBackdropStyle,
        ]}
      >
        {Platform.OS !== 'web' && (
          <BlurView
            intensity={28}
            tint={colors.isDark ? 'dark' : 'light'}
            style={styles.backdropDismiss}
          />
        )}
        <Pressable style={styles.backdropDismiss} onPress={onClose} />

        <Animated.View
          style={[
            isTablet ? styles.windowCard : styles.mobileSheetCard,
            {
              backgroundColor: colors.bg,
              borderWidth: 0,
              opacity: modalOpacity,
              transform: [{ translateY: modalSlideY }, { scale: modalScale }],
              ...(isTablet
                ? {
                    width: isCompactLandscape ? '94%' : '90%',
                    maxWidth: 880,
                    height: isCompactLandscape ? '92%' : '82%',
                    maxHeight: 640,
                    flexDirection: 'row',
                  }
                : {
                    width: '100%',
                    maxWidth: 480,
                    height: '90%',
                    flexDirection: 'column',
                    borderBottomWidth: 0,
                  }),
            },
            softShadow(colors.isDark, 'lg'),
          ]}
        >
          {/* iPadOS / Landscape Left Sidebar */}
          {isTablet ? (
            <ScrollView
              style={[
                styles.iosSidebar,
                isCompactLandscape && { width: 224 },
                { backgroundColor: colors.sidebarBg },
              ]}
              contentContainerStyle={[
                styles.iosSidebarContent,
                isCompactLandscape && { paddingTop: 14, paddingBottom: 14, gap: 10 },
              ]}
              showsVerticalScrollIndicator={false}
            >
              <Text style={[styles.iosSidebarTitle, { color: colors.text }]}>Cài đặt</Text>

              {/* Apple ID-Style Profile Banner Card */}
              <Pressable
                onPress={() => {
                  haptics.playSelect();
                  setActiveSection('profile');
                }}
                style={({ pressed }) => [
                  styles.appleIdCard,
                  {
                    backgroundColor:
                      activeSection === 'profile' ? colors.primary : colors.card,
                    opacity: pressed ? 0.85 : 1,
                  },
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer', transition: 'background-color 140ms ease' } as unknown as ViewStyle)
                    : undefined,
                ]}
              >
                <View style={[styles.appleIdAvatar, { backgroundColor: currentAvatar.bg }]}>
                  <Text style={{ fontSize: 22 }}>{currentAvatar.emoji}</Text>
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text
                    style={{
                      fontSize: 14.5,
                      fontWeight: '600',
                      color: activeSection === 'profile' ? '#FFFFFF' : colors.text,
                    }}
                    numberOfLines={1}
                  >
                    {settings.displayName || 'Học viên Quizzz'}
                  </Text>
                  <Text
                    style={{
                      fontSize: 11.5,
                      color:
                        activeSection === 'profile'
                          ? 'rgba(255,255,255,0.82)'
                          : colors.textMuted,
                    }}
                    numberOfLines={1}
                  >
                    {settings.roleLabel || 'Sinh viên'} · Hồ sơ
                  </Text>
                </View>
              </Pressable>

              {/* Iconic Apple Colored Squircle Navigation Group */}
              <View style={[styles.iosSidebarGroup, { backgroundColor: colors.card }]}>
                {SIDEBAR_ITEMS.map((item, idx) => {
                  const active = activeSection === item.id;
                  return (
                    <React.Fragment key={item.id}>
                      {idx > 0 && !active && activeSection !== SIDEBAR_ITEMS[idx - 1].id && (
                        <View
                          style={[
                            styles.sidebarDivider,
                            { backgroundColor: colors.separator },
                          ]}
                        />
                      )}
                      <Pressable
                        onPress={() => {
                          haptics.playSelect();
                          setActiveSection(item.id);
                        }}
                        style={({ pressed }) => [
                          styles.iosSidebarRow,
                          active && { backgroundColor: colors.primary },
                          pressed && { opacity: 0.85 },
                          Platform.OS === 'web'
                            ? ({ cursor: 'pointer', transition: 'background-color 130ms ease' } as unknown as ViewStyle)
                            : undefined,
                        ]}
                      >
                        <View
                          style={[
                            styles.squircleIcon,
                            {
                              backgroundColor: active
                                ? 'rgba(255,255,255,0.22)'
                                : item.squircleBg,
                            },
                          ]}
                        >
                          <Ionicons name={item.icon} size={15} color="#FFFFFF" />
                        </View>
                        <Text
                          style={{
                            fontSize: 13.5,
                            fontWeight: active ? '600' : '400',
                            color: active ? '#FFFFFF' : colors.text,
                            flex: 1,
                          }}
                          numberOfLines={1}
                        >
                          {item.label}
                        </Text>
                      </Pressable>
                    </React.Fragment>
                  );
                })}
              </View>

              <View style={{ flex: 1 }} />
              <Text style={{ fontSize: 11.5, color: colors.textMuted, paddingHorizontal: 6 }}>
                Quizzz v2.0 · Tự động lưu
              </Text>
            </ScrollView>
          ) : (
            /* Authentic iPhone iOS Settings Top Chrome (Grabber + Nav Bar) */
            <View
              style={[
                styles.mobileTopChrome,
                {
                  borderBottomColor: mobilePage ? colors.separator : 'transparent',
                },
              ]}
            >
              <View
                style={[
                  styles.sheetGrabber,
                  {
                    backgroundColor: colors.isDark
                      ? 'rgba(255,255,255,0.22)'
                      : 'rgba(15,23,42,0.18)',
                  },
                ]}
              />
              <View style={styles.mobileNavRow}>
                {mobilePage ? (
                  <Pressable
                    onPress={backToMobileRoot}
                    hitSlop={10}
                    style={({ pressed }) => [
                      styles.mobileBackBtn,
                      pressed && { opacity: 0.6 },
                      Platform.OS === 'web'
                        ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                        : undefined,
                    ]}
                  >
                    <Ionicons name="chevron-back" size={20} color={colors.primary} />
                    <Text style={{ fontSize: 15, fontWeight: '500', color: colors.primary }}>
                      Cài đặt
                    </Text>
                  </Pressable>
                ) : (
                  <Text style={[styles.mobileLargeTitle, { color: colors.text }]}>Cài đặt</Text>
                )}

                {mobilePage ? (
                  <Text
                    style={[styles.mobileNavTitle, { color: colors.text }]}
                    numberOfLines={1}
                  >
                    {sectionTitleMap[mobilePage]}
                  </Text>
                ) : null}

                <Pressable
                  onPress={onClose}
                  hitSlop={8}
                  style={({ pressed }) => [
                    styles.mobileDonePill,
                    {
                      backgroundColor: colors.primarySoft,
                      opacity: pressed ? 0.72 : 1,
                    },
                    Platform.OS === 'web'
                      ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                      : undefined,
                  ]}
                >
                  <Text style={{ fontSize: 13.5, fontWeight: '600', color: colors.primary }}>
                    Xong
                  </Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* Right iPadOS Detail Pane OR Mobile 2-Level iOS Master/Detail View */}
          <View style={styles.detailPane}>
            {isTablet && (
              <View style={styles.detailHeader}>
                <Text style={[styles.detailTitle, { color: colors.text }]}>
                  {sectionTitleMap[activeSection]}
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
            )}

            <ScrollView
              style={{ flex: 1 }}
              contentContainerStyle={[
                styles.detailScroll,
                !isTablet && styles.mobileDetailScroll,
              ]}
              showsVerticalScrollIndicator={false}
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
                    /* Authentic iPhone Settings Root List */
                    <View style={styles.paneStack}>
                      {/* Apple ID-style Profile Row */}
                      <Pressable
                        onPress={() => openMobileSection('profile')}
                        style={({ pressed }) => [
                          styles.mobileProfileCard,
                          {
                            backgroundColor: colors.card,
                            opacity: pressed ? 0.78 : 1,
                          },
                          Platform.OS === 'web'
                            ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                            : undefined,
                        ]}
                      >
                        <View
                          style={[
                            styles.mobileProfileAvatar,
                            { backgroundColor: currentAvatar.bg },
                          ]}
                        >
                          <Text style={{ fontSize: 26 }}>{currentAvatar.emoji}</Text>
                        </View>
                        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                          <Text
                            style={{ fontSize: 16.5, fontWeight: '600', color: colors.text }}
                            numberOfLines={1}
                          >
                            {settings.displayName || 'Học viên Quizzz'}
                          </Text>
                          <Text
                            style={{ fontSize: 12.5, color: colors.textMuted }}
                            numberOfLines={1}
                          >
                            {settings.roleLabel || 'Sinh viên'} · Mục tiêu {settings.dailyGoal} câu/ngày
                          </Text>
                        </View>
                        <Ionicons name="chevron-forward" size={17} color={colors.textMuted} />
                      </Pressable>

                      {/* Primary iOS Inset Grouped Navigation List */}
                      <View style={[styles.iosGroupCard, { backgroundColor: colors.card }]}>
                        {SIDEBAR_ITEMS.map((item, idx) => {
                          const rightMeta =
                            item.id === 'appearance'
                              ? settings.themeId === 'warm-cream'
                                ? 'Kem Sáng'
                                : colors.isDark
                                ? 'Tối'
                                : 'Sáng'
                              : item.id === 'study'
                              ? `${settings.dailyGoal} câu`
                              : item.id === 'ai'
                              ? aiStatusSummary.hasKey
                                ? `Sẵn sàng · ${THINKING_LEVEL_META[aiStatusSummary.thinkingLevel].shortLabel}`
                                : 'Chưa bật'
                              : `${subjects.length} môn`;
                          return (
                            <React.Fragment key={item.id}>
                              {idx > 0 && (
                                <View
                                  style={[
                                    styles.mobileGroupDivider,
                                    { backgroundColor: colors.separator },
                                  ]}
                                />
                              )}
                              <Pressable
                                onPress={() => openMobileSection(item.id)}
                                style={({ pressed }) => [
                                  styles.mobileSettingsRow,
                                  pressed && {
                                    backgroundColor: hexToRgba(
                                      colors.text,
                                      colors.isDark ? 0.05 : 0.04
                                    ),
                                  },
                                  Platform.OS === 'web'
                                    ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                                    : undefined,
                                ]}
                              >
                                <View
                                  style={[
                                    styles.squircleIcon,
                                    { backgroundColor: item.squircleBg, width: 29, height: 29, borderRadius: 8 },
                                  ]}
                                >
                                  <Ionicons name={item.icon} size={16} color="#FFFFFF" />
                                </View>
                                <Text
                                  style={[
                                    styles.iosRowLabel,
                                    { color: colors.text, flex: 1, fontSize: 15 },
                                  ]}
                                >
                                  {item.label}
                                </Text>
                                <Text
                                  style={{
                                    fontSize: 13.5,
                                    color: colors.textMuted,
                                    marginRight: 2,
                                  }}
                                >
                                  {rightMeta}
                                </Text>
                                <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                              </Pressable>
                            </React.Fragment>
                          );
                        })}
                      </View>

                      {/* Quick Toggles Group right on Root */}
                      <View style={styles.iosSection}>
                        <Text style={[styles.iosSectionHeader, { color: colors.textMuted }]}>
                          TRUY CẬP NHANH
                        </Text>
                        <View style={[styles.iosGroupCard, { backgroundColor: colors.card }]}>
                          <View style={styles.mobileSettingsRow}>
                            <View
                              style={[
                                styles.squircleIcon,
                                {
                                  backgroundColor: colors.isDark ? '#1C1C22' : '#FF9500',
                                  width: 29,
                                  height: 29,
                                  borderRadius: 8,
                                },
                              ]}
                            >
                              <Ionicons
                                name={colors.isDark ? 'moon' : 'sunny'}
                                size={15}
                                color={colors.isDark ? '#A5B4FC' : '#FFFFFF'}
                              />
                            </View>
                            <Text style={[styles.iosRowLabel, { color: colors.text, flex: 1, fontSize: 15 }]}>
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
                              inactiveColor={
                                colors.isDark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)'
                              }
                            />
                          </View>

                          <View
                            style={[
                              styles.mobileGroupDivider,
                              { backgroundColor: colors.separator },
                            ]}
                          />

                          <Pressable
                            onPress={() => {
                              onClose();
                              onReplayWelcome();
                            }}
                            style={({ pressed }) => [
                              styles.mobileSettingsRow,
                              pressed && { opacity: 0.7 },
                              Platform.OS === 'web'
                                ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                                : undefined,
                            ]}
                          >
                            <View
                              style={[
                                styles.squircleIcon,
                                {
                                  backgroundColor: '#AF52DE',
                                  width: 29,
                                  height: 29,
                                  borderRadius: 8,
                                },
                              ]}
                            >
                              <Ionicons name="sparkles" size={15} color="#FFFFFF" />
                            </View>
                            <Text style={[styles.iosRowLabel, { color: colors.text, flex: 1, fontSize: 15 }]}>
                              Phát lại màn hình chào
                            </Text>
                            <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                          </Pressable>
                        </View>
                      </View>

                      <Text
                        style={{
                          fontSize: 12,
                          color: colors.textMuted,
                          textAlign: 'center',
                          paddingTop: 4,
                        }}
                      >
                        Quizzz v2.0 · {subjects.length} môn · {totalQuestions} câu hỏi
                      </Text>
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

        {/* Cross-platform Destructive Clear Confirmation */}
        {clearConfirmOpen && (
          <View style={[styles.confirmOverlay, { backgroundColor: colors.overlay }]}>
            <View
              style={[
                styles.confirmBox,
                { backgroundColor: colors.card },
                softShadow(colors.isDark, 'lg'),
              ]}
            >
              <Text style={[TYPO.title3, { color: colors.text, textAlign: 'center' }]}>
                Xóa toàn bộ dữ liệu?
              </Text>
              <Text
                style={{
                  fontSize: 13,
                  color: colors.textMuted,
                  textAlign: 'center',
                  lineHeight: 19,
                }}
              >
                Tất cả môn học, bộ đề và lịch sử thi trên thiết bị này sẽ bị xóa vĩnh viễn.
              </Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                <HoverPillButton
                  colors={colors}
                  variant="subtle"
                  onPress={() => setClearConfirmOpen(false)}
                  style={{ flex: 1 }}
                  contentStyle={{ height: 40 }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>Hủy</Text>
                </HoverPillButton>
                <HoverPillButton
                  colors={colors}
                  variant="subtle"
                  onPress={executeClearAll}
                  style={{ flex: 1 }}
                  contentStyle={{ height: 40, backgroundColor: colors.dangerSoft }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '600', color: colors.danger }}>
                    Xóa sạch
                  </Text>
                </HoverPillButton>
              </View>
            </View>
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
  backdropDismiss: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  windowCard: {
    borderRadius: 24,
    overflow: 'hidden',
  },
  mobileSheetCard: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    overflow: 'hidden',
  },
  mobileTopChrome: {
    paddingTop: 10,
    paddingBottom: 12,
    paddingHorizontal: 18,
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sheetGrabber: {
    width: 38,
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
  mobileLargeTitle: {
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  mobileBackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginLeft: -6,
    paddingVertical: 4,
    paddingRight: 8,
  },
  mobileNavTitle: {
    fontSize: 15.5,
    fontWeight: '600',
    letterSpacing: -0.25,
    flex: 1,
    textAlign: 'center',
  },
  mobileDonePill: {
    paddingHorizontal: 14,
    height: 32,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileDetailScroll: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 36,
  },
  mobileProfileCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    padding: 14,
    borderRadius: 16,
  },
  mobileProfileAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileSettingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    minHeight: 50,
  },
  mobileGroupDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 55,
  },

  // iPadOS Left Sidebar
  iosSidebar: {
    width: 264,
    flexGrow: 0,
    flexShrink: 0,
  },
  iosSidebarContent: {
    flexGrow: 1,
    paddingHorizontal: 14,
    paddingTop: 22,
    paddingBottom: 16,
    gap: 16,
  },
  iosSidebarTitle: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.5,
    paddingHorizontal: 6,
  },
  appleIdCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 11,
    borderRadius: 14,
  },
  appleIdAvatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iosSidebarGroup: {
    borderRadius: 14,
    overflow: 'hidden',
    padding: 4,
    gap: 2,
  },
  iosSidebarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 10,
  },
  squircleIcon: {
    width: 26,
    height: 26,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sidebarDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 46,
    marginRight: 8,
  },

  // Right Detail Pane
  detailPane: { flex: 1 },
  detailHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 26,
    paddingTop: 20,
    paddingBottom: 8,
  },
  detailTitle: {
    fontSize: 19,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  detailScroll: {
    paddingHorizontal: 26,
    paddingTop: 10,
    paddingBottom: 28,
  },
  paneStack: { gap: 22 },
  iosSection: { gap: 7 },
  iosSectionHeader: {
    fontSize: 11.5,
    fontWeight: '600',
    letterSpacing: 0.5,
    paddingHorizontal: 14,
  },
  iosGroupCard: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  iosRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    minHeight: 48,
    gap: 12,
  },
  iosRowLabel: { fontSize: 14.5, fontWeight: '400' },
  iosRowValue: { fontSize: 14, fontWeight: '400' },
  iosInsetDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 16,
  },

  // Display & Brightness Device Previews (3-Theme Row)
  iosThemeRow: {
    flexDirection: 'row',
    gap: 10,
    justifyContent: 'space-between',
  },
  iosAppearanceOption: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
    minWidth: 0,
  },
  miniDeviceFrame: {
    width: '100%',
    height: 92,
    borderRadius: 13,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  miniDeviceSidebar: {
    width: '28%',
    padding: 6,
    gap: 4,
  },
  miniCardBlock: {
    borderRadius: 5,
    padding: 5,
    gap: 3.5,
  },
  miniDotBar: {
    height: 3.5,
    borderRadius: 2,
  },
  iosThemeLabel: {
    fontSize: 12.5,
    fontWeight: '500',
    textAlign: 'center',
  },
  iosRadioCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Accent Swatches
  accentSwatchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  accentRing: {
    width: 31,
    height: 31,
    borderRadius: 15.5,
    padding: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accentFill: {
    width: '100%',
    height: '100%',
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Steppers & Mini Segmented Control
  iosStepper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    paddingHorizontal: 4,
    height: 32,
    gap: 6,
  },
  iosStepBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iosStepVal: {
    fontSize: 13,
    fontWeight: '600',
    minWidth: 44,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  iosMiniSeg: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: 3,
    gap: 2,
  },
  iosMiniSegBtn: {
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 999,
  },

  // Profile
  profileHero: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
  },
  profileAvatarLarge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  avatarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'center',
  },
  avatarChoice: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iosTextInput: {
    fontSize: 14.5,
    textAlign: 'right',
    minWidth: 160,
    flex: 1,
    paddingVertical: 8,
  },

  // Confirm Dialog
  confirmOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    zIndex: 50,
  },
  confirmBox: {
    width: '100%',
    maxWidth: 340,
    borderRadius: 22,
    padding: 22,
    gap: 12,
  },
});
