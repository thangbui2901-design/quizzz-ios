import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  Pressable,
  Modal,
  ScrollView,
  Share,
  Platform,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { BlurView } from 'expo-blur';
import * as Clipboard from 'expo-clipboard';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Subject, Quiz } from '../types';
import { AppColors, MODAL_SUPPORTED_ORIENTATIONS, TYPO, hexToRgba, softShadow } from '../theme/theme';
import { buildQuizShareUri, DecodedSharedQuiz } from '../utils/shareCodec';
import { HoverPillButton } from './LuxuryPrimitives';
import { haptics } from '../utils/haptics';

interface ShareQuizQRModalProps {
  visible: boolean;
  quiz: Quiz | null;
  subject?: Subject;
  colors: AppColors;
  onClose: () => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

export function ShareQuizQRModal({
  visible,
  quiz,
  subject,
  colors,
  onClose,
  showToast,
}: ShareQuizQRModalProps) {
  const [chunkIndex, setChunkIndex] = useState(0);
  const [copied, setCopied] = useState(false);

  const chunkSize = 35;
  const totalChunks =
    quiz && quiz.questions.length > chunkSize
      ? Math.ceil(quiz.questions.length / chunkSize)
      : 1;

  const activeSlice = useMemo(() => {
    if (!quiz) return [];
    if (chunkIndex === 0 || totalChunks <= 1) return quiz.questions;
    const start = (chunkIndex - 1) * chunkSize;
    return quiz.questions.slice(start, start + chunkSize);
  }, [quiz, chunkIndex, totalChunks]);

  const shareString = useMemo(() => {
    if (!quiz) return '';
    const subTitle =
      chunkIndex > 0 && totalChunks > 1
        ? `${quiz.title} (Phần ${chunkIndex}/${totalChunks})`
        : quiz.title;
    return buildQuizShareUri({ ...quiz, title: subTitle }, subject, activeSlice);
  }, [quiz, subject, activeSlice, chunkIndex, totalChunks]);

  useEffect(() => {
    if (Platform.OS !== 'web' || !visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, onClose]);

  if (!quiz) return null;

  const qrTooLarge = shareString.length > 2500;

  const handleCopy = async () => {
    await Clipboard.setStringAsync(shareString);
    setCopied(true);
    haptics.playCorrect();
    showToast('Đã sao chép mã chia sẻ!');
    setTimeout(() => setCopied(false), 2200);
  };

  const handleNativeShare = async () => {
    try {
      await Share.share({
        title: quiz.title,
        message: shareString,
      });
    } catch {
      handleCopy();
    }
  };

  const webBlur: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(10px) saturate(135%)',
          WebkitBackdropFilter: 'blur(10px) saturate(135%)',
        } as unknown as ViewStyle)
      : undefined;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      supportedOrientations={MODAL_SUPPORTED_ORIENTATIONS}
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.overlay,
          {
            backgroundColor:
              Platform.OS === 'web'
                ? hexToRgba(colors.bg, colors.isDark ? 0.38 : 0.26)
                : hexToRgba(colors.bg, colors.isDark ? 0.24 : 0.16),
          },
          webBlur,
        ]}
      >
        {Platform.OS !== 'web' && (
          <BlurView intensity={26} tint={colors.isDark ? 'dark' : 'light'} style={styles.absFill} />
        )}
        <Pressable style={styles.absFill} onPress={onClose} />

        <View
          style={[
            styles.card,
            { backgroundColor: colors.card },
            softShadow(colors.isDark, 'lg'),
          ]}
        >
          <View style={styles.header}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, flex: 1 }}>
              <View style={[styles.iconCircle, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name="qr-code-outline" size={18} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[TYPO.title3, { color: colors.text }]}>Chia sẻ bộ đề</Text>
                <Text style={{ fontSize: 12, color: colors.textMuted }} numberOfLines={1}>
                  {quiz.title}
                </Text>
              </View>
            </View>
            <HoverPillButton
              colors={colors}
              variant="subtle"
              onPress={onClose}
              contentStyle={{ width: 32, height: 32 }}
            >
              <Ionicons name="close" size={16} color={colors.textSecondary} />
            </HoverPillButton>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 14 }}>
            {totalChunks > 1 && (
              <View style={[styles.chunkBox, { backgroundColor: colors.cardAlt }]}>
                <Text style={{ fontSize: 12, fontWeight: '500', color: colors.textSecondary }}>
                  Chọn phần chia sẻ ({quiz.questions.length} câu):
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                  <HoverPillButton
                    colors={colors}
                    variant={chunkIndex === 0 ? 'primary' : 'glass'}
                    onPress={() => setChunkIndex(0)}
                    contentStyle={{ paddingHorizontal: 12, height: 30 }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '600',
                        color: chunkIndex === 0 ? '#FFFFFF' : colors.textSecondary,
                      }}
                    >
                      Tất cả
                    </Text>
                  </HoverPillButton>
                  {Array.from({ length: totalChunks }, (_, i) => i + 1).map(part => (
                    <HoverPillButton
                      key={part}
                      colors={colors}
                      variant={chunkIndex === part ? 'primary' : 'glass'}
                      onPress={() => setChunkIndex(part)}
                      contentStyle={{ paddingHorizontal: 12, height: 30 }}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '600',
                          color: chunkIndex === part ? '#FFFFFF' : colors.textSecondary,
                        }}
                      >
                        Phần {part}
                      </Text>
                    </HoverPillButton>
                  ))}
                </ScrollView>
              </View>
            )}

            <View style={[styles.qrStage, { backgroundColor: colors.cardAlt }]}>
              {qrTooLarge ? (
                <View style={{ alignItems: 'center', gap: 8, paddingVertical: 14 }}>
                  <Ionicons name="document-text-outline" size={32} color={colors.primary} />
                  <Text style={{ fontSize: 13.5, fontWeight: '600', color: colors.text, textAlign: 'center' }}>
                    {activeSlice.length} câu quá dài cho 1 mã QR đơn
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center' }}>
                    Sao chép mã chia sẻ bên dưới hoặc chọn chia theo từng Phần để quét QR.
                  </Text>
                </View>
              ) : (
                <>
                  <View style={styles.qrWhiteBox}>
                    <QRCode value={shareString} size={200} color="#141418" backgroundColor="#FFFFFF" />
                  </View>
                  <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center' }}>
                    Quét bằng Quizzz trên iPhone / iPad để nhận {activeSlice.length} câu hỏi
                  </Text>
                </>
              )}
            </View>

            <View style={styles.actionsRow}>
              <HoverPillButton
                colors={colors}
                variant="primary"
                onPress={handleCopy}
                style={{ flex: 1 }}
                contentStyle={[
                  { gap: 6, height: 42 },
                  copied && { backgroundColor: colors.success },
                ]}
              >
                <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={16} color="#FFFFFF" />
                <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '600' }}>
                  {copied ? 'Đã sao chép' : 'Sao chép mã'}
                </Text>
              </HoverPillButton>

              <HoverPillButton
                colors={colors}
                variant="subtle"
                onPress={handleNativeShare}
                style={{ flex: 1 }}
                contentStyle={{ gap: 6, height: 42 }}
              >
                <Ionicons name="share-outline" size={16} color={colors.text} />
                <Text style={{ color: colors.text, fontSize: 13, fontWeight: '600' }}>Chia sẻ</Text>
              </HoverPillButton>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

interface ReceiveSharedQuizModalProps {
  sharedData: DecodedSharedQuiz | null;
  subjects: Subject[];
  colors: AppColors;
  onConfirmImport: (targetSubjectId: string | 'NEW') => Promise<void>;
  onDismiss: () => void;
}

export function ReceiveSharedQuizModal({
  sharedData,
  subjects,
  colors,
  onConfirmImport,
  onDismiss,
}: ReceiveSharedQuizModalProps) {
  const matchedExisting = useMemo(() => {
    if (!sharedData) return undefined;
    return subjects.find(
      s => s.name.trim().toLowerCase() === sharedData.suggestedSubjectName.trim().toLowerCase()
    );
  }, [subjects, sharedData]);

  const [selectedTarget, setSelectedTarget] = useState<string>(
    matchedExisting ? matchedExisting.id : 'NEW'
  );
  const [saving, setSaving] = useState(false);

  if (!sharedData) return null;

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onConfirmImport(selectedTarget);
    } finally {
      setSaving(false);
    }
  };

  const webBlur: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(10px) saturate(135%)',
          WebkitBackdropFilter: 'blur(10px) saturate(135%)',
        } as unknown as ViewStyle)
      : undefined;

  return (
    <Modal
      visible={Boolean(sharedData)}
      transparent
      animationType="fade"
      supportedOrientations={MODAL_SUPPORTED_ORIENTATIONS}
      onRequestClose={onDismiss}
    >
      <View
        style={[
          styles.overlay,
          {
            backgroundColor:
              Platform.OS === 'web'
                ? hexToRgba(colors.bg, colors.isDark ? 0.38 : 0.26)
                : hexToRgba(colors.bg, colors.isDark ? 0.24 : 0.16),
          },
          webBlur,
        ]}
      >
        {Platform.OS !== 'web' && (
          <BlurView intensity={26} tint={colors.isDark ? 'dark' : 'light'} style={styles.absFill} />
        )}
        <Pressable style={styles.absFill} onPress={onDismiss} />

        <View
          style={[
            styles.card,
            { backgroundColor: colors.card },
            softShadow(colors.isDark, 'lg'),
          ]}
        >
          <View style={styles.header}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 11, flex: 1 }}>
              <View style={[styles.iconCircle, { backgroundColor: colors.successSoft }]}>
                <Ionicons name="sparkles" size={18} color={colors.success} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 11, fontWeight: '600', color: colors.success }}>
                  NHẬN BỘ ĐỀ CHIA SẺ
                </Text>
                <Text style={[TYPO.title3, { color: colors.text }]} numberOfLines={2}>
                  {sharedData.quiz.title}
                </Text>
              </View>
            </View>
            <HoverPillButton
              colors={colors}
              variant="subtle"
              onPress={onDismiss}
              contentStyle={{ width: 32, height: 32 }}
            >
              <Ionicons name="close" size={16} color={colors.textSecondary} />
            </HoverPillButton>
          </View>

          <View style={[styles.metaRow, { backgroundColor: colors.cardAlt }]}>
            <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
              {sharedData.quiz.questions.length} câu hỏi
            </Text>
            <Text style={{ fontSize: 13, color: colors.textMuted }}>
              {sharedData.quiz.timeLimitMinutes} phút
            </Text>
          </View>

          <Text style={{ fontSize: 12.5, fontWeight: '500', color: colors.textSecondary }}>
            Lưu vào môn học nào?
          </Text>

          <ScrollView style={{ maxHeight: 190 }} contentContainerStyle={{ gap: 8 }}>
            <Pressable
              onPress={() => setSelectedTarget('NEW')}
              style={[
                styles.subjectOption,
                {
                  backgroundColor: selectedTarget === 'NEW' ? colors.primarySoft : colors.cardAlt,
                },
              ]}
            >
              <Ionicons
                name={selectedTarget === 'NEW' ? 'checkmark-circle' : 'ellipse-outline'}
                size={18}
                color={selectedTarget === 'NEW' ? colors.primary : colors.textMuted}
              />
              <Text style={{ fontSize: 13.5, fontWeight: '600', color: colors.text, flex: 1 }}>
                + Tạo môn mới: "{sharedData.suggestedSubjectName}"
              </Text>
            </Pressable>

            {subjects.map(sub => {
              const active = selectedTarget === sub.id;
              return (
                <Pressable
                  key={sub.id}
                  onPress={() => setSelectedTarget(sub.id)}
                  style={[
                    styles.subjectOption,
                    {
                      backgroundColor: active ? colors.primarySoft : colors.cardAlt,
                    },
                  ]}
                >
                  <Ionicons
                    name={active ? 'checkmark-circle' : 'ellipse-outline'}
                    size={18}
                    color={active ? colors.primary : colors.textMuted}
                  />
                  <Text style={{ fontSize: 13.5, fontWeight: '500', color: colors.text, flex: 1 }}>
                    {sub.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.actionsRow}>
            <HoverPillButton
              colors={colors}
              variant="subtle"
              onPress={onDismiss}
              style={{ flex: 1 }}
              contentStyle={{ height: 42 }}
            >
              <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>Bỏ qua</Text>
            </HoverPillButton>
            <HoverPillButton
              colors={colors}
              variant="primary"
              onPress={handleSave}
              style={{ flex: 1, opacity: saving ? 0.6 : 1 }}
              contentStyle={{ gap: 6, height: 42, backgroundColor: colors.success }}
            >
              <Ionicons name="download-outline" size={16} color="#FFFFFF" />
              <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '600' }}>
                {saving ? 'Đang lưu...' : 'Lưu vào máy'}
              </Text>
            </HoverPillButton>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  absFill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  card: {
    width: '100%',
    maxWidth: 460,
    maxHeight: '88%',
    borderRadius: 26,
    padding: 22,
    gap: 15,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  iconCircle: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  chunkBox: { borderRadius: 16, padding: 12, gap: 8 },
  qrStage: { borderRadius: 20, padding: 20, alignItems: 'center', gap: 14 },
  qrWhiteBox: { padding: 14, backgroundColor: '#FFFFFF', borderRadius: 18 },
  actionsRow: { flexDirection: 'row', gap: 10 },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 14,
  },
  subjectOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 13,
    paddingVertical: 11,
    borderRadius: 14,
  },
});
