import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  Pressable,
  Modal,
  ScrollView,
  Share,
  ActivityIndicator,
  Platform,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { BlurView } from 'expo-blur';
import * as Clipboard from 'expo-clipboard';
import Ionicons from './AppIcon';
import { Subject, Quiz } from '../types';
import { AppColors, MODAL_SUPPORTED_ORIENTATIONS, TYPO, hexToRgba, softShadow } from '../theme/theme';
import { buildQuizShareUri, DecodedSharedQuiz } from '../utils/shareCodec';
import { firebaseSyncService } from '../services/firebaseSync';
import { exportQuizToPrintablePdf } from '../utils/pdfExporter';
import { HoverPillButton } from './LuxuryPrimitives';
import { SlidingSegmentedControl, SpringModalCard } from './AnimatedPrimitives';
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
  const [shareTab, setShareTab] = useState<'cloud' | 'pdf' | 'qr'>('cloud');
  const [chunkIndex, setChunkIndex] = useState(0);
  const [copied, setCopied] = useState(false);
  const [cloudPublishing, setCloudPublishing] = useState(false);
  const [cloudResult, setCloudResult] = useState<{ code: string; url: string } | null>(null);
  const [pdfIncludeAnswers, setPdfIncludeAnswers] = useState(false);
  const [pdfIncludeExplanations, setPdfIncludeExplanations] = useState(true);
  const [pdfExporting, setPdfExporting] = useState(false);

  useEffect(() => {
    if (visible) {
      setCloudResult(null);
      setCopied(false);
      // Default to Cloud Link for long quizzes, QR for tiny ones
      setShareTab(quiz && quiz.questions.length > 25 ? 'cloud' : 'qr');
    }
  }, [visible, quiz?.id]);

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
        message: cloudResult ? `${quiz.title}\nMã Quizzz Cloud: ${cloudResult.code}\n${cloudResult.url}` : shareString,
      });
    } catch {
      handleCopy();
    }
  };

  const handlePublishCloudLink = async () => {
    if (cloudPublishing) return;
    setCloudPublishing(true);
    try {
      const res = await firebaseSyncService.publishSharedQuiz(quiz, subject);
      setCloudResult(res);
      haptics.playCorrect();
      showToast(`Đã tạo Link Cloud chia sẻ cả ${quiz.questions.length} câu!`);
    } catch (err: unknown) {
      haptics.playWrong();
      showToast(err instanceof Error ? err.message : 'Không tạo được Link Cloud', 'error');
    } finally {
      setCloudPublishing(false);
    }
  };

  const handleCopyCloud = async (text: string, label: string) => {
    await Clipboard.setStringAsync(text);
    setCopied(true);
    haptics.playCorrect();
    showToast(`Đã sao chép ${label}!`);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleExportPdf = async () => {
    if (pdfExporting) return;
    setPdfExporting(true);
    try {
      const res = await exportQuizToPrintablePdf(quiz, subject, {
        includeAnswers: pdfIncludeAnswers,
        includeExplanations: pdfIncludeAnswers && pdfIncludeExplanations,
      });
      haptics.playCorrect();
      showToast(
        res.mode === 'print_window'
          ? 'Đã mở cửa sổ in PDF — chọn "Lưu dưới dạng PDF"!'
          : res.mode === 'download_html'
          ? 'Đã tải bản in HTML — mở file rồi nhấn Ctrl+P để lưu PDF!'
          : 'Đã mở hộp thoại chia sẻ đề thi!'
      );
    } catch (err: unknown) {
      haptics.playWrong();
      showToast(err instanceof Error ? err.message : 'Lỗi khi xuất đề PDF', 'error');
    } finally {
      setPdfExporting(false);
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
            backgroundColor: colors.isDark
              ? 'rgba(0, 0, 0, 0.54)'
              : 'rgba(15, 23, 42, 0.26)',
          },
          webBlur,
        ]}
      >
        {Platform.OS !== 'web' && (
          <BlurView intensity={26} tint={colors.isDark ? 'dark' : 'light'} style={styles.absFill} />
        )}
        <Pressable style={styles.absFill} onPress={onClose} />

        <SpringModalCard
          style={[
            styles.card,
            { backgroundColor: colors.card, borderRadius: 28, padding: 24, gap: 16 },
            Platform.OS === 'web'
              ? ({
                  boxShadow: colors.isDark
                    ? '0 28px 70px -14px rgba(0,0,0,0.82)'
                    : '0 28px 70px -18px rgba(15,23,42,0.22)',
                } as unknown as ViewStyle)
              : softShadow(colors.isDark, 'lg'),
          ]}
        >
          <View style={styles.header}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
              <View style={[styles.iconCircle, { backgroundColor: colors.primarySoft, borderRadius: 13 }]}>
                <Ionicons name="share-outline" size={18} color={colors.primary} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text, letterSpacing: -0.35 }}>
                  Chia sẻ bộ đề
                </Text>
                <Text style={{ fontSize: 12.5, color: colors.textMuted }} numberOfLines={1}>
                  {quiz.title}
                </Text>
              </View>
            </View>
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

          {/* Floating Sliding Segmented Tab Bar */}
          <SlidingSegmentedControl
            options={[
              {
                id: 'cloud',
                label: 'Link Cloud',
                icon: <Ionicons name="cloud-upload-outline" size={15} color={colors.textMuted} />,
                activeIcon: <Ionicons name="cloud-upload-outline" size={15} color={colors.primary} />,
              },
              {
                id: 'pdf',
                label: 'Xuất PDF',
                icon: <Ionicons name="document-text-outline" size={15} color={colors.textMuted} />,
                activeIcon: <Ionicons name="document-text-outline" size={15} color={colors.primary} />,
              },
              {
                id: 'qr',
                label: 'QR Offline',
                icon: <Ionicons name="qr-code-outline" size={15} color={colors.textMuted} />,
                activeIcon: <Ionicons name="qr-code-outline" size={15} color={colors.primary} />,
              },
            ]}
            value={shareTab}
            onChange={setShareTab}
            trackBg={colors.cardAlt}
            activeBg={colors.card}
            activeTextColor={colors.text}
            inactiveTextColor={colors.textSecondary}
            height={36}
            padding={4}
            borderRadius={14}
          />

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 14 }}>
            {shareTab === 'cloud' && (
              <View style={{ gap: 12 }}>
                {cloudResult ? (
                  <>
                    <View style={[styles.qrStage, { backgroundColor: colors.cardAlt }]}>
                      <View style={styles.qrWhiteBox}>
                        <QRCode value={cloudResult.url} size={172} color="#141418" backgroundColor="#FFFFFF" />
                      </View>
                      <Text style={{ fontSize: 18, fontWeight: '800', letterSpacing: 2, color: colors.primary }}>
                        {cloudResult.code}
                      </Text>
                      <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center' }} numberOfLines={2}>
                        {cloudResult.url}
                      </Text>
                    </View>
                    <View style={styles.actionsRow}>
                      <HoverPillButton
                        colors={colors}
                        variant="primary"
                        onPress={() => handleCopyCloud(cloudResult.url, 'Link Cloud')}
                        style={{ flex: 1 }}
                        contentStyle={{ gap: 6, height: 42 }}
                      >
                        <Ionicons name={copied ? 'checkmark' : 'link-outline'} size={16} color="#FFFFFF" />
                        <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '600' }}>
                          {copied ? 'Đã chép Link' : 'Chép Link'}
                        </Text>
                      </HoverPillButton>
                      <HoverPillButton
                        colors={colors}
                        variant="subtle"
                        onPress={() => handleCopyCloud(cloudResult.code, 'mã Cloud')}
                        style={{ flex: 1 }}
                        contentStyle={{ gap: 6, height: 42 }}
                      >
                        <Ionicons name="copy-outline" size={16} color={colors.text} />
                        <Text style={{ color: colors.text, fontSize: 13, fontWeight: '600' }}>
                          Chép mã
                        </Text>
                      </HoverPillButton>
                    </View>
                  </>
                ) : (
                  <View style={[styles.qrStage, { backgroundColor: colors.cardAlt, paddingVertical: 22 }]}>
                    <View
                      style={{
                        width: 52,
                        height: 52,
                        borderRadius: 16,
                        backgroundColor: colors.primarySoft,
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Ionicons name="cloud-upload-outline" size={26} color={colors.primary} />
                    </View>
                    <Text style={{ fontSize: 14.5, fontWeight: '700', color: colors.text, textAlign: 'center' }}>
                      Chia sẻ trọn bộ {quiz.questions.length} câu qua Link Cloud
                    </Text>
                    <Text style={{ fontSize: 12.5, color: colors.textMuted, textAlign: 'center', lineHeight: 18 }}>
                      Không giới hạn độ dài như mã QR offline. Tạo 1 đường link ngắn & mã 10 ký tự gửi bạn bè mở là nhập toàn bộ bộ đề ngay.
                    </Text>
                    <Pressable
                      onPress={handlePublishCloudLink}
                      style={({ pressed }) => [
                        {
                          width: '100%',
                          height: 44,
                          borderRadius: 14,
                          backgroundColor: colors.primary,
                          flexDirection: 'row',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 8,
                          marginTop: 4,
                          opacity: pressed ? 0.85 : 1,
                        },
                        Platform.OS === 'web'
                          ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                          : undefined,
                      ]}
                    >
                      {cloudPublishing ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <Ionicons name="cloud-upload-outline" size={16} color="#FFFFFF" />
                      )}
                      <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700' }}>
                        {cloudPublishing ? 'Đang tải lên Cloud...' : 'Tạo Link Cloud ngay'}
                      </Text>
                    </Pressable>
                  </View>
                )}
              </View>
            )}

            {shareTab === 'pdf' && (
              <View style={{ gap: 12 }}>
                <View style={[styles.chunkBox, { backgroundColor: colors.cardAlt, gap: 10 }]}>
                  <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                    Chọn định dạng bản in A4 ({quiz.questions.length} câu)
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    {(
                      [
                        { incAns: false, title: 'Đề trắng tự làm', sub: 'Không lộ đáp án, giữ bảng số liệu' },
                        { incAns: true, title: 'Kèm đáp án & giải', sub: 'Tô xanh đáp án đúng + bảng tra nhanh' },
                      ] as const
                    ).map(opt => {
                      const active = pdfIncludeAnswers === opt.incAns;
                      return (
                        <Pressable
                          key={String(opt.incAns)}
                          onPress={() => {
                            haptics.playSelect();
                            setPdfIncludeAnswers(opt.incAns);
                          }}
                          style={{
                            flex: 1,
                            padding: 11,
                            borderRadius: 12,
                            backgroundColor: active ? colors.primarySoft : colors.cardAlt,
                            gap: 3,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 12.5,
                              fontWeight: '700',
                              color: active ? colors.primary : colors.text,
                            }}
                          >
                            {opt.title}
                          </Text>
                          <Text style={{ fontSize: 11, color: colors.textMuted, lineHeight: 15 }}>
                            {opt.sub}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  {pdfIncludeAnswers && (
                    <Pressable
                      onPress={() => setPdfIncludeExplanations(v => !v)}
                      style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 2 }}
                    >
                      <Ionicons
                        name={pdfIncludeExplanations ? 'checkbox' : 'square-outline'}
                        size={18}
                        color={pdfIncludeExplanations ? colors.primary : colors.textMuted}
                      />
                      <Text style={{ fontSize: 12.5, color: colors.textSecondary }}>
                        Kèm phần giải thích chi tiết dưới mỗi câu
                      </Text>
                    </Pressable>
                  )}
                </View>

                <Pressable
                  onPress={handleExportPdf}
                  style={({ pressed }) => [
                    {
                      height: 44,
                      borderRadius: 14,
                      backgroundColor: colors.primary,
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 8,
                      opacity: pressed ? 0.85 : 1,
                    },
                    Platform.OS === 'web'
                      ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                      : undefined,
                  ]}
                >
                  <Ionicons name="download-outline" size={17} color="#FFFFFF" />
                  <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700' }}>
                    {pdfExporting ? 'Đang tạo bản in...' : 'Mở bản in / Lưu PDF'}
                  </Text>
                </Pressable>
              </View>
            )}

            {shareTab === 'qr' && (
              <>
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
              </>
            )}
          </ScrollView>
        </SpringModalCard>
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
