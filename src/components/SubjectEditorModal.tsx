import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Modal,
  TextInput,
  Pressable,
  Animated,
  Easing,
  Platform,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { BlurView } from 'expo-blur';
import Ionicons from './AppIcon';
import {
  AppColors,
  SUBJECT_COLORS,
  MODAL_SUPPORTED_ORIENTATIONS,
  SUBJECT_ICONS,
  TYPO,
  hexToRgba,
  resolveSubjectIonicon,
  softShadow,
} from '../theme/theme';
import { HoverPillButton } from './LuxuryPrimitives';
import { haptics } from '../utils/haptics';

interface SubjectEditorModalProps {
  visible: boolean;
  isEditing: boolean;
  name: string;
  icon: string;
  color: string;
  colors: AppColors;
  onChangeName: (val: string) => void;
  onChangeIcon: (val: string) => void;
  onChangeColor: (val: string) => void;
  onClose: () => void;
  onSave: () => void;
}

/**
 * Frosted iPadOS-style Create / Edit Subject Modal with Live Tinted Preview,
 * clean focusable input, symmetric 5x2 icon grid, and halo color swatches.
 */
export function SubjectEditorModal({
  visible,
  isEditing,
  name,
  icon,
  color,
  colors,
  onChangeName,
  onChangeIcon,
  onChangeColor,
  onClose,
  onSave,
}: SubjectEditorModalProps) {
  const [nameFocused, setNameFocused] = useState(false);
  const scaleAnim = useRef(new Animated.Value(0.94)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;
  const previewPop = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (visible) {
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
    } else {
      setNameFocused(false);
    }
  }, [visible]);

  // Subtle tactile pop on live preview badge when icon or color changes
  useEffect(() => {
    if (!visible) return;
    previewPop.setValue(0.9);
    Animated.spring(previewPop, {
      toValue: 1,
      speed: 26,
      bounciness: 10,
      useNativeDriver: true,
    }).start();
  }, [icon, color]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, onClose]);

  const webBlur: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(12px) saturate(140%)',
          WebkitBackdropFilter: 'blur(12px) saturate(140%)',
        } as unknown as ViewStyle)
      : undefined;

  const canSave = name.trim().length > 0;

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
          styles.overlay,
          {
            backgroundColor: colors.isDark
              ? 'rgba(0, 0, 0, 0.54)'
              : 'rgba(15, 23, 42, 0.26)',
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
            styles.card,
            {
              backgroundColor: colors.card,
              opacity: opacityAnim,
              transform: [{ scale: scaleAnim }],
            },
            Platform.OS === 'web'
              ? ({
                  boxShadow: colors.isDark
                    ? '0 28px 70px -14px rgba(0,0,0,0.82)'
                    : '0 28px 70px -18px rgba(15,23,42,0.22)',
                } as unknown as ViewStyle)
              : softShadow(colors.isDark, 'lg'),
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text, letterSpacing: -0.35 }}>
              {isEditing ? 'Chỉnh sửa môn học' : 'Tạo môn học mới'}
            </Text>
            <Pressable
              onPress={() => {
                haptics.playSelect();
                onClose();
              }}
              hitSlop={8}
              style={({ pressed }) => [
                {
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: colors.cardAlt,
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: pressed ? 0.65 : 1,
                },
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
              ]}
            >
              <Ionicons name="close" size={16} color={colors.textSecondary} />
            </Pressable>
          </View>

          {/* Live Subject Preview Banner */}
          <View
            style={[
              styles.previewCard,
              {
                backgroundColor: hexToRgba(color, colors.isDark ? 0.14 : 0.09),
              },
            ]}
          >
            <Animated.View
              style={[
                styles.previewIconBox,
                {
                  backgroundColor: color,
                  transform: [{ scale: previewPop }],
                },
              ]}
            >
              <Ionicons
                name={resolveSubjectIonicon(icon, name) as keyof typeof Ionicons.glyphMap}
                size={24}
                color="#FFFFFF"
              />
            </Animated.View>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text
                style={{
                  fontSize: 16,
                  fontWeight: '600',
                  color: canSave ? colors.text : colors.textMuted,
                  letterSpacing: -0.25,
                }}
                numberOfLines={1}
              >
                {canSave ? name.trim() : 'Tên môn học của bạn'}
              </Text>
              <Text style={{ fontSize: 12, color: colors.textMuted }}>
                Xem trước thẻ môn học
              </Text>
            </View>
            <View
              style={[
                styles.previewDot,
                { backgroundColor: hexToRgba(color, colors.isDark ? 0.28 : 0.18) },
              ]}
            >
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
            </View>
          </View>

          {/* Subject Name Input (No ugly browser outline) */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>Tên môn học</Text>
            <View
              style={[
                styles.inputShell,
                {
                  backgroundColor: colors.cardAlt,
                  borderColor: nameFocused ? hexToRgba(color, 0.72) : 'transparent',
                },
              ]}
            >
              <TextInput
                value={name}
                onChangeText={onChangeName}
                onFocus={() => setNameFocused(true)}
                onBlur={() => setNameFocused(false)}
                onSubmitEditing={onSave}
                returnKeyType="done"
                placeholder="VD: Giải tích 1, Triết học, Sinh học..."
                placeholderTextColor={colors.textMuted}
                style={[
                  TYPO.body,
                  styles.inputText,
                  { color: colors.text },
                  Platform.OS === 'web'
                    ? ({ outlineStyle: 'none' } as unknown as ViewStyle)
                    : undefined,
                ]}
                autoFocus
              />
              {name.length > 0 && (
                <Pressable
                  onPress={() => onChangeName('')}
                  hitSlop={8}
                  style={[styles.clearBtn, { backgroundColor: hexToRgba(colors.textMuted, 0.18) }]}
                >
                  <Ionicons name="close" size={12} color={colors.textSecondary} />
                </Pressable>
              )}
            </View>
          </View>

          {/* Symmetric 5x2 Icon Grid */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>Biểu tượng</Text>
            <View style={styles.iconGrid}>
              {SUBJECT_ICONS.map(ic => {
                const active = icon === ic.key;
                return (
                  <Pressable
                    key={ic.key}
                    onPress={() => {
                      haptics.playSelect();
                      onChangeIcon(ic.key);
                    }}
                    style={state => {
                      const hovered = Boolean((state as { hovered?: boolean }).hovered);
                      return [
                        styles.iconChoice,
                        {
                          backgroundColor: active
                            ? hexToRgba(color, colors.isDark ? 0.24 : 0.16)
                            : hovered
                            ? hexToRgba(colors.text, colors.isDark ? 0.08 : 0.05)
                            : colors.cardAlt,
                          borderColor: active ? hexToRgba(color, 0.7) : 'transparent',
                          transform: [{ scale: state.pressed ? 0.93 : 1 }],
                        },
                        Platform.OS === 'web'
                          ? ({
                              cursor: 'pointer',
                              transition: 'all 140ms ease',
                            } as unknown as ViewStyle)
                          : undefined,
                      ];
                    }}
                  >
                    <Ionicons
                      name={ic.ionicon as keyof typeof Ionicons.glyphMap}
                      size={20}
                      color={active ? color : colors.textSecondary}
                    />
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Evenly Distributed Color Swatches with Apple Halo Ring */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>Màu sắc</Text>
            <View style={styles.colorRow}>
              {SUBJECT_COLORS.map(c => {
                const active = color === c;
                return (
                  <Pressable
                    key={c}
                    onPress={() => {
                      haptics.playSelect();
                      onChangeColor(c);
                    }}
                    style={state => [
                      styles.colorHalo,
                      {
                        borderColor: active ? c : 'transparent',
                        transform: [{ scale: state.pressed ? 0.9 : active ? 1.06 : 1 }],
                      },
                      Platform.OS === 'web'
                        ? ({
                            cursor: 'pointer',
                            transition: 'transform 140ms ease, border-color 140ms ease',
                          } as unknown as ViewStyle)
                        : undefined,
                    ]}
                  >
                    <View style={[styles.colorSwatch, { backgroundColor: c }]}>
                      {active && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                    </View>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* Crisp Rounded Footer Actions */}
          <View style={styles.footer}>
            <Pressable
              onPress={() => {
                haptics.playSelect();
                onClose();
              }}
              style={({ pressed }) => [
                {
                  height: 44,
                  paddingHorizontal: 18,
                  borderRadius: 14,
                  backgroundColor: colors.cardAlt,
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: pressed ? 0.72 : 1,
                },
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
              ]}
            >
              <Text style={{ fontSize: 14, fontWeight: '600', color: colors.textSecondary }}>
                Hủy
              </Text>
            </Pressable>
            <Pressable
              onPress={onSave}
              style={({ pressed }) => [
                {
                  flex: 1,
                  height: 44,
                  paddingHorizontal: 20,
                  borderRadius: 14,
                  backgroundColor: color,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  opacity: !canSave ? 0.55 : pressed ? 0.85 : 1,
                },
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
              ]}
            >
              <Ionicons name={isEditing ? 'checkmark' : 'add'} size={17} color="#FFFFFF" />
              <Text style={{ fontSize: 14, fontWeight: '700', color: '#FFFFFF' }}>
                {isEditing ? 'Lưu thay đổi' : 'Tạo môn học'}
              </Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  absFill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: 28,
    padding: 22,
    gap: 18,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  previewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    padding: 13,
    borderRadius: 18,
  },
  previewIconBox: {
    width: 48,
    height: 48,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fieldGroup: {
    gap: 8,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.1,
  },
  inputShell: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 15,
    paddingHorizontal: 14,
    height: 46,
    gap: 8,
  },
  inputText: {
    flex: 1,
    fontSize: 14.5,
    paddingVertical: 0,
  },
  clearBtn: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 9,
  },
  iconChoice: {
    width: '18.4%',
    height: 46,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  colorHalo: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  colorSwatch: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    marginTop: 2,
  },
  footerBtn: {
    paddingHorizontal: 18,
    height: 40,
  },
  footerPrimaryBtn: {
    gap: 6,
    paddingHorizontal: 20,
    height: 40,
  },
});
