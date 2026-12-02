import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  ActivityIndicator,
  Platform,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import Ionicons from './AppIcon';
import { AppColors } from '../theme/theme';
import {
  geminiAiService,
  GeminiModelId,
  GeminiThinkingLevel,
  DEFAULT_GEMINI_MODEL,
  DEFAULT_GEMINI_THINKING,
  THINKING_LEVEL_META,
} from '../services/geminiAi';
import { haptics } from '../utils/haptics';

interface GeminiAiSettingsSectionProps {
  colors: AppColors;
  showToast: (msg: string, type?: 'success' | 'error') => void;
  onStatusChange?: (summary: { hasKey: boolean; thinkingLevel: GeminiThinkingLevel }) => void;
}

const WEB_INPUT_CLEAN: ViewStyle | undefined =
  Platform.OS === 'web'
    ? ({ outlineStyle: 'none', outlineWidth: 0 } as unknown as ViewStyle)
    : undefined;

const MODEL_OPTIONS: { id: GeminiModelId; label: string; subtitle: string }[] = [
  {
    id: 'gemini-3.8-flash',
    label: 'Gemini 3.8 Flash',
    subtitle: 'Cân bằng · Hỗ trợ ảnh slide & PDF',
  },
  {
    id: 'gemini-3.5-flash-lite',
    label: 'Gemini 3.5 Flash-Lite',
    subtitle: 'Phản hồi nhanh · Tiết kiệm lượt gọi',
  },
];

const THINKING_ORDER: GeminiThinkingLevel[] = ['minimal', 'low', 'medium', 'high'];

/**
 * Authentic iOS / iPadOS Settings.app Inset-Grouped UI (UITableViewStyle.insetGrouped):
 * Clean borderless grouped rows, subtle inset hairlines, right-aligned checkmarks,
 * and quiet Apple footnote captions.
 */
export function GeminiAiSettingsSection({
  colors,
  showToast,
  onStatusChange,
}: GeminiAiSettingsSectionProps) {
  const [hasKey, setHasKey] = useState(false);
  const [maskedKey, setMaskedKey] = useState('');
  const [keyInput, setKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [model, setModel] = useState<GeminiModelId>(DEFAULT_GEMINI_MODEL);
  const [thinkingLevel, setThinkingLevel] = useState<GeminiThinkingLevel>(DEFAULT_GEMINI_THINKING);
  const [busy, setBusy] = useState(false);

  const loadState = async () => {
    const [k, m, t] = await Promise.all([
      geminiAiService.getApiKey(),
      geminiAiService.getModel(),
      geminiAiService.getThinkingLevel(),
    ]);
    setHasKey(Boolean(k));
    setMaskedKey(k ? `${k.slice(0, 6)}••••${k.slice(-4)}` : '');
    setModel(m);
    setThinkingLevel(t);
    onStatusChange?.({ hasKey: Boolean(k), thinkingLevel: t });
  };

  useEffect(() => {
    loadState();
  }, []);

  const handleSaveKey = async () => {
    const clean = keyInput.trim();
    if (clean.length < 15) {
      showToast('Gemini API Key không hợp lệ (quá ngắn).', 'error');
      return;
    }
    setBusy(true);
    try {
      await geminiAiService.saveApiKey(clean);
      setKeyInput('');
      setEditorOpen(false);
      await loadState();
      haptics.playCorrect();
      showToast('Đã lưu Gemini API Key.');
    } finally {
      setBusy(false);
    }
  };

  const handleClearKey = async () => {
    await geminiAiService.clearApiKey();
    setEditorOpen(false);
    await loadState();
    haptics.playSelect();
    showToast('Đã xóa Gemini API Key.');
  };

  const handleSelectModel = async (next: GeminiModelId) => {
    setModel(next);
    await geminiAiService.saveModel(next);
    haptics.playSelect();
  };

  const handleSelectThinking = async (next: GeminiThinkingLevel) => {
    setThinkingLevel(next);
    await geminiAiService.saveThinkingLevel(next);
    onStatusChange?.({ hasKey, thinkingLevel: next });
    haptics.playSelect();
  };

  const handleTest = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const reply = await geminiAiService.testConnection();
      haptics.playCorrect();
      showToast(reply.slice(0, 90));
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Lỗi kết nối Gemini', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.paneStack}>
      {/* GROUP 1: API KEY & CONNECTION (Authentic iOS Inset Grouped List) */}
      <View style={styles.iosSection}>
        <Text style={[styles.iosSectionHeader, { color: colors.textMuted }]}>KẾT NỐI GEMINI</Text>
        <View style={[styles.iosGroupCard, { backgroundColor: colors.card }]}>
          <Pressable
            onPress={() => {
              haptics.playSelect();
              setEditorOpen(v => !v);
            }}
            style={({ pressed }) => [
              styles.iosRow,
              pressed && { opacity: 0.65 },
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
            ]}
          >
            <Text style={[styles.iosRowLabel, { color: colors.text }]}>API Key</Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text
                style={[
                  styles.iosRowValue,
                  { color: hasKey ? colors.textSecondary : colors.textMuted },
                ]}
              >
                {hasKey ? maskedKey : 'Chưa nhập'}
              </Text>
              <Ionicons
                name={editorOpen ? 'chevron-down' : 'chevron-forward'}
                size={15}
                color={colors.textMuted}
              />
            </View>
          </Pressable>

          {(editorOpen || !hasKey) && (
            <>
              <View style={[styles.iosInsetDivider, { backgroundColor: colors.separator }]} />
              <View style={styles.iosInputRow}>
                <TextInput
                  value={keyInput}
                  onChangeText={setKeyInput}
                  secureTextEntry={!showKey}
                  autoCapitalize="none"
                  placeholder="Dán khóa AIzaSy..."
                  placeholderTextColor={colors.textMuted}
                  returnKeyType="done"
                  onSubmitEditing={handleSaveKey}
                  style={[styles.iosPlainInput, { color: colors.text }, WEB_INPUT_CLEAN]}
                />
                <Pressable
                  onPress={() => setShowKey(v => !v)}
                  hitSlop={8}
                  style={{ paddingHorizontal: 6 }}
                >
                  <Ionicons
                    name={showKey ? 'eye-off-outline' : 'eye-outline'}
                    size={17}
                    color={colors.textMuted}
                  />
                </Pressable>
                <Pressable
                  onPress={handleSaveKey}
                  hitSlop={6}
                  style={({ pressed }) => [
                    { paddingLeft: 8, opacity: pressed ? 0.6 : 1 },
                    Platform.OS === 'web'
                      ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                      : undefined,
                  ]}
                >
                  <Text style={{ fontSize: 14.5, fontWeight: '600', color: colors.primary }}>
                    Lưu
                  </Text>
                </Pressable>
              </View>
            </>
          )}

          {hasKey && (
            <>
              <View style={[styles.iosInsetDivider, { backgroundColor: colors.separator }]} />
              <Pressable
                onPress={handleTest}
                style={({ pressed }) => [
                  styles.iosRow,
                  pressed && { opacity: 0.65 },
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                    : undefined,
                ]}
              >
                <Text style={[styles.iosRowLabel, { color: colors.primary }]}>
                  {busy ? 'Đang kiểm tra kết nối...' : 'Kiểm tra kết nối'}
                </Text>
                {busy ? (
                  <ActivityIndicator size="small" color={colors.primary} />
                ) : (
                  <Ionicons name="checkmark-circle-outline" size={18} color={colors.primary} />
                )}
              </Pressable>

              <View style={[styles.iosInsetDivider, { backgroundColor: colors.separator }]} />
              <Pressable
                onPress={handleClearKey}
                style={({ pressed }) => [
                  styles.iosRow,
                  pressed && { opacity: 0.65 },
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                    : undefined,
                ]}
              >
                <Text style={[styles.iosRowLabel, { color: colors.danger }]}>Xóa API Key</Text>
              </Pressable>
            </>
          )}
        </View>
        <Text style={[styles.iosFootnote, { color: colors.textMuted }]}>
          Lấy API Key miễn phí tại aistudio.google.com/apikey. Khóa chỉ lưu cục bộ trên thiết bị này.
        </Text>
      </View>

      {/* GROUP 2: MODEL SELECTION (Native iOS Radio Checkmark List) */}
      <View style={styles.iosSection}>
        <Text style={[styles.iosSectionHeader, { color: colors.textMuted }]}>MÔ HÌNH</Text>
        <View style={[styles.iosGroupCard, { backgroundColor: colors.card }]}>
          {MODEL_OPTIONS.map((item, idx) => {
            const active = model === item.id;
            return (
              <React.Fragment key={item.id}>
                {idx > 0 && (
                  <View style={[styles.iosInsetDivider, { backgroundColor: colors.separator }]} />
                )}
                <Pressable
                  onPress={() => handleSelectModel(item.id)}
                  style={({ pressed }) => [
                    styles.iosDetailRow,
                    pressed && { opacity: 0.65 },
                    Platform.OS === 'web'
                      ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                      : undefined,
                  ]}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.iosRowLabel, { color: colors.text }]}>{item.label}</Text>
                    <Text style={{ fontSize: 12, color: colors.textMuted }}>{item.subtitle}</Text>
                  </View>
                  {active && <Ionicons name="checkmark" size={19} color={colors.primary} />}
                </Pressable>
              </React.Fragment>
            );
          })}
        </View>
      </View>

      {/* GROUP 3: THINKING LEVEL (Native iOS Radio Checkmark List) */}
      <View style={styles.iosSection}>
        <Text style={[styles.iosSectionHeader, { color: colors.textMuted }]}>MỨC ĐỘ SUY NGHĨ</Text>
        <View style={[styles.iosGroupCard, { backgroundColor: colors.card }]}>
          {THINKING_ORDER.map((level, idx) => {
            const active = thinkingLevel === level;
            const meta = THINKING_LEVEL_META[level];
            return (
              <React.Fragment key={level}>
                {idx > 0 && (
                  <View style={[styles.iosInsetDivider, { backgroundColor: colors.separator }]} />
                )}
                <Pressable
                  onPress={() => handleSelectThinking(level)}
                  style={({ pressed }) => [
                    styles.iosDetailRow,
                    pressed && { opacity: 0.65 },
                    Platform.OS === 'web'
                      ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                      : undefined,
                  ]}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.iosRowLabel, { color: colors.text }]}>{meta.label}</Text>
                    <Text style={{ fontSize: 12, color: colors.textMuted }}>{meta.desc}</Text>
                  </View>
                  {active && <Ionicons name="checkmark" size={19} color={colors.primary} />}
                </Pressable>
              </React.Fragment>
            );
          })}
        </View>
        <Text style={[styles.iosFootnote, { color: colors.textMuted }]}>
          Mức độ suy nghĩ cao giúp phân tích sâu câu khó hoặc bài tập tính toán, nhưng thời gian phản hồi sẽ lâu hơn một chút.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
  iosDetailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 11,
    gap: 12,
  },
  iosInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    minHeight: 48,
    gap: 6,
  },
  iosPlainInput: {
    flex: 1,
    fontSize: 14.5,
    height: 44,
  },
  iosRowLabel: {
    fontSize: 14.5,
    fontWeight: '400',
  },
  iosRowValue: {
    fontSize: 14,
    fontWeight: '400',
  },
  iosInsetDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 16,
  },
  iosFootnote: {
    fontSize: 12,
    lineHeight: 17,
    paddingHorizontal: 14,
  },
});
