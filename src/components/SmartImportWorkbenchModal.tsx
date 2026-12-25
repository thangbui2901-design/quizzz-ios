import React, { useState, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  Modal,
  ScrollView,
  TextInput,
  Pressable,
  Image,
  ActivityIndicator,
  Platform,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { BlurView } from 'expo-blur';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import Ionicons from './AppIcon';
import { Question, Subject } from '../types';
import {
  AppColors,
  MODAL_SUPPORTED_ORIENTATIONS,
  TYPO,
  hexToRgba,
  softShadow,
  useResponsive,
} from '../theme/theme';
import { HoverPillButton } from './LuxuryPrimitives';
import { SlidingSegmentedControl, SpringModalCard } from './AnimatedPrimitives';
import { RichQuestionContent, hasStructuredTable } from './RichQuestionContent';
import { SlideOcrScanner } from './SlideOcrScannerModal';
import {
  SmartImportPreset,
  DetectedChapter,
  parseSmartQuestionsDetailed,
  parseAnswerKeyString,
  isQuestionReady,
  deduplicateQuestions,
} from '../utils/parser';
import {
  extractTextFromDocument,
  readFileAsBase64,
  downloadExcelCsvTemplate,
} from '../utils/documentExtractor';
import { geminiAiService, AiDocumentAttachment } from '../services/geminiAi';
import { haptics } from '../utils/haptics';

const WEB_INPUT_CLEAN =
  Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as object) : undefined;

const SAMPLE_MULTI_FORMAT = `Chương 1: Đại cương Tài chính – Ngân hàng
Câu 1: Thủ đô của Việt Nam là thành phố nào?
A. TP. Hồ Chí Minh
*B. Hà Nội
C. Đà Nẵng
D. Cần Thơ
Giải thích: Hà Nội là thủ đô của nước CHXHCN Việt Nam.
Tag: Địa lý

Câu 2: Trong thẩm định tín dụng ngắn hạn, Hạn mức tín dụng (HMTD) được xác định trên cơ sở nào?
Đáp án: A. Tổng tài sản dài hạn; B. Nhu cầu VLĐ cần thiết trừ vốn tự có và nợ chiếm dụng hợp lý; C. Nguyên giá TSCĐ; D. Tổng doanh thu năm trước
Đáp án đúng: B
Tag: Hạn mức tín dụng`;

export interface SmartImportCommitPayload {
  questions: Question[];
  dedupeMode: 'skip' | 'update' | 'keep_all';
  splitMode: 'none' | 'chapters' | 'chunk';
  chunkSize?: number;
  chapters?: DetectedChapter[];
  suggestedTitle?: string;
  targetSubjectId?: string | 'NEW';
  newSubjectName?: string;
}

interface SmartImportWorkbenchModalProps {
  visible: boolean;
  mode: 'builder' | 'home_quick_import';
  colors: AppColors;
  subjects?: Subject[];
  currentSubject?: Subject;
  existingQuestions?: Question[];
  defaultGroupId?: string;
  initialRawText?: string;
  initialFileName?: string;
  initialPreParsed?: Question[];
  initialExtractedImages?: Record<string, string>;
  onClose: () => void;
  onCommitImport: (payload: SmartImportCommitPayload) => Promise<void> | void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

export function SmartImportWorkbenchModal({
  visible,
  mode,
  colors,
  subjects = [],
  currentSubject,
  existingQuestions = [],
  defaultGroupId,
  initialRawText,
  initialFileName,
  initialPreParsed,
  initialExtractedImages,
  onClose,
  onCommitImport,
  showToast,
}: SmartImportWorkbenchModalProps) {
  const { isTablet } = useResponsive();
  const [activeTab, setActiveTab] = useState<'input' | 'preview' | 'ocr' | 'ai'>('input');

  // Input & Parsing state
  const [rawText, setRawText] = useState('');
  const [rawAnswerKey, setRawAnswerKey] = useState('');
  const [preset, setPreset] = useState<SmartImportPreset>('auto');
  const [customRuleOpen, setCustomRuleOpen] = useState(false);
  const [customPrefix, setCustomPrefix] = useState('');
  const [customCorrectMarker, setCustomCorrectMarker] = useState('');
  const [extractedImages, setExtractedImages] = useState<Record<string, string>>({});
  const [suggestedTitle, setSuggestedTitle] = useState('');
  const [isExtractingDoc, setIsExtractingDoc] = useState(false);

  // Editable preview override state (when user edits answers, merges, deletes, or runs AI repair/extract)
  const [overrideQuestions, setOverrideQuestions] = useState<Question[] | null>(null);
  const [previewFilter, setPreviewFilter] = useState<'all' | 'ready' | 'missing' | 'error'>('all');
  const [dedupeMode, setDedupeMode] = useState<'skip' | 'update' | 'keep_all'>('skip');
  const [splitChoice, setSplitChoice] = useState<'none' | 'chapters' | '25' | '50' | '100'>('none');

  // Home 1-Tap Book Target
  const [targetSubjectId, setTargetSubjectId] = useState<string>('NEW');
  const [newSubjectName, setNewSubjectName] = useState('');

  // Hybrid AI Repair state
  const [isRepairingAi, setIsRepairingAi] = useState(false);
  const [repairProgress, setRepairProgress] = useState({ done: 0, total: 0 });

  // AI Tab state (Verbatim Extractor vs Lecture Generator)
  const [aiSubMode, setAiSubMode] = useState<'verbatim' | 'generate'>('verbatim');
  const [aiSourceText, setAiSourceText] = useState('');
  const [aiImages, setAiImages] = useState<{ base64: string; mimeType: string; uri: string }[]>([]);
  const [aiPdfDoc, setAiPdfDoc] = useState<AiDocumentAttachment | null>(null);
  const [aiQuestionCount, setAiQuestionCount] = useState(10);
  const [aiDifficulty, setAiDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [isRunningAi, setIsRunningAi] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [formatDrawerOpen, setFormatDrawerOpen] = useState(false);
  const [answerKeyOpen, setAnswerKeyOpen] = useState(false);

  // Sync incoming preloaded file / drop payload when modal opens
  useEffect(() => {
    if (!visible) return;
    if (initialRawText !== undefined && initialRawText !== '') {
      setRawText(initialRawText);
      setOverrideQuestions(initialPreParsed && initialPreParsed.length > 0 ? initialPreParsed : null);
      setExtractedImages(initialExtractedImages || {});
      if (initialFileName) {
        const cleanBase = initialFileName.replace(/\.(docx|pdf|xlsx|csv|txt|md)$/i, '').trim();
        setSuggestedTitle(cleanBase);
        if (!newSubjectName) setNewSubjectName(cleanBase);
      }
      setActiveTab('preview');
    } else if (mode === 'home_quick_import' && !rawText) {
      setActiveTab('input');
    }
  }, [visible, initialRawText, initialFileName]);

  // Live deterministic parse from rawText + preset + custom rules + standalone answer key
  const parsedDetailed = useMemo(() => {
    const res = parseSmartQuestionsDetailed(rawText, {
      preset,
      customQuestionPrefix: customPrefix.trim() || undefined,
      customCorrectMarker: customCorrectMarker.trim() || undefined,
      defaultGroupId,
      extractedImages,
    });

    if (rawAnswerKey.trim() && res.questions.length > 0) {
      const keyMap = parseAnswerKeyString(rawAnswerKey, res.questions.length);
      const patched = res.questions.map((q, idx) =>
        keyMap[idx] && (q.type || 'multiple_choice') === 'multiple_choice'
          ? { ...q, correctOptionId: keyMap[idx] }
          : q
      );
      let ready = 0;
      let missingAnswer = 0;
      let hasError = 0;
      patched.forEach(q => {
        if (q.hasWarning) hasError++;
        if (isQuestionReady(q)) ready++;
        else missingAnswer++;
      });
      return {
        ...res,
        questions: patched,
        stats: { total: patched.length, ready, missingAnswer, hasError },
      };
    }

    return res;
  }, [rawText, rawAnswerKey, preset, customPrefix, customCorrectMarker, defaultGroupId, extractedImages]);

  // Active working questions (either live-parsed or manually/AI edited override)
  const workingQuestions = overrideQuestions ?? parsedDetailed.questions;

  const workingStats = useMemo(() => {
    let ready = 0;
    let missing = 0;
    let error = 0;
    workingQuestions.forEach(q => {
      if (q.hasWarning) error++;
      if (isQuestionReady(q)) ready++;
      else missing++;
    });
    return { total: workingQuestions.length, ready, missing, error };
  }, [workingQuestions]);

  // Duplicate preview against existing quiz questions
  const duplicatePreview = useMemo(() => {
    if (mode !== 'builder' || existingQuestions.length === 0 || workingQuestions.length === 0) {
      return { duplicateCount: 0, addedCount: workingQuestions.length };
    }
    return deduplicateQuestions(existingQuestions, workingQuestions, 'skip');
  }, [mode, existingQuestions, workingQuestions]);

  const filteredPreviewItems = useMemo(() => {
    return workingQuestions
      .map((q, idx) => ({ q, idx }))
      .filter(({ q }) => {
        if (previewFilter === 'ready') return isQuestionReady(q) && !q.hasWarning;
        if (previewFilter === 'missing') return !isQuestionReady(q);
        if (previewFilter === 'error') return Boolean(q.hasWarning);
        return true;
      });
  }, [workingQuestions, previewFilter]);

  const mutateWorkingQuestions = (updater: (list: Question[]) => Question[]) => {
    setOverrideQuestions(prev => updater([...(prev ?? parsedDetailed.questions)]));
  };

  const handleResetRawText = (next: string) => {
    setRawText(next);
    setOverrideQuestions(null);
  };

  const handlePickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'text/csv',
          'application/pdf',
          'text/plain',
          'text/markdown',
          '*/*',
        ],
        copyToCacheDirectory: true,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      setIsExtractingDoc(true);

      const extracted = await extractTextFromDocument(asset.uri, asset.name, asset.mimeType);
      const cleanTitle = asset.name.replace(/\.(docx|pdf|xlsx|csv|txt|md)$/i, '').trim();
      setSuggestedTitle(cleanTitle);
      if (mode === 'home_quick_import' && !newSubjectName.trim()) {
        setNewSubjectName(cleanTitle);
      }

      if (extracted.warning) {
        showToast(extracted.warning, 'error');
        if (extracted.fileType === 'pdf') {
          // Offer smooth jump to AI Verbatim PDF reader!
          try {
            const b64 = await readFileAsBase64(asset.uri);
            setAiPdfDoc({ base64: b64, mimeType: 'application/pdf', name: asset.name });
            setAiSubMode('verbatim');
            setActiveTab('ai');
          } catch {
            // ignore
          }
          return;
        }
      }

      if (extracted.preParsedQuestions && extracted.preParsedQuestions.length > 0) {
        setRawText(extracted.text);
        setOverrideQuestions(extracted.preParsedQuestions);
        setExtractedImages({});
        setActiveTab('preview');
        haptics.playCorrect();
        showToast(
          `Đã đọc ${extracted.preParsedQuestions.length} câu từ ${extracted.fileType.toUpperCase()} "${asset.name}"!`
        );
        return;
      }

      if (extracted.text) {
        setRawText(extracted.text);
        setOverrideQuestions(null);
        setExtractedImages(extracted.extractedImages || {});
        setActiveTab('preview');
        haptics.playCorrect();
        const imgCount = Object.keys(extracted.extractedImages || {}).length;
        showToast(
          imgCount > 0
            ? `Đã đọc "${asset.name}" kèm ${imgCount} hình ảnh nhúng!`
            : `Đã trích xuất nội dung từ "${asset.name}"!`
        );
      }
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Không đọc được tệp tài liệu', 'error');
      haptics.playWrong();
    } finally {
      setIsExtractingDoc(false);
    }
  };

  // Hybrid AI Auto-Repair: surgically fixes ONLY broken questions!
  const handleHybridRepairWithAi = async () => {
    const brokenItems = workingQuestions
      .map((q, index) => ({
        index,
        q,
        rawBlock:
          parsedDetailed.rawBlocks[index] ||
          `${q.content}\n${q.options.map(o => `${o.id}. ${o.text}`).join('\n')}`,
      }))
      .filter(item => item.q.hasWarning);

    if (brokenItems.length === 0) {
      showToast('Không có câu hỏi nào bị lỗi định dạng!', 'success');
      return;
    }

    setIsRepairingAi(true);
    setRepairProgress({ done: 0, total: brokenItems.length });
    try {
      const repairedMap = await geminiAiService.repairBrokenQuestions({
        brokenItems: brokenItems.map(b => ({ index: b.index, rawBlock: b.rawBlock })),
        subjectName: currentSubject?.name || newSubjectName || suggestedTitle,
        onProgress: (done, total) => setRepairProgress({ done, total }),
      });

      const fixedCount = Object.keys(repairedMap).length;
      if (fixedCount > 0) {
        mutateWorkingQuestions(list =>
          list.map((orig, idx) =>
            repairedMap[idx]
              ? {
                  ...repairedMap[idx],
                  groupId: defaultGroupId,
                  imageUrl: orig.imageUrl,
                  correctOptionId: repairedMap[idx].correctOptionId ?? orig.correctOptionId,
                }
              : orig
          )
        );
        haptics.playCorrect();
        showToast(`AI đã cứu thành công ${fixedCount}/${brokenItems.length} câu lỗi!`);
      } else {
        showToast('AI không sửa thêm được câu nào. Bạn có thể bấm sửa tay hoặc gộp câu.', 'error');
      }
    } catch (err: unknown) {
      haptics.playWrong();
      showToast(err instanceof Error ? err.message : 'Lỗi khi gọi AI cứu câu lỗi', 'error');
    } finally {
      setIsRepairingAi(false);
    }
  };

  // AI Tab: Pick images or PDF
  const handlePickAiImages = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: 8,
        quality: 0.72,
        base64: true,
      });
      if (res.canceled || !res.assets?.length) return;
      const added = res.assets
        .filter(a => Boolean(a.base64))
        .map(a => ({
          base64: a.base64!,
          mimeType: a.mimeType || 'image/jpeg',
          uri: a.uri,
        }));
      setAiImages(prev => [...prev, ...added].slice(0, 8));
      haptics.playSelect();
    } catch {
      showToast('Không mở được thư viện ảnh', 'error');
    }
  };

  const handlePickAiPdf = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf'],
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets?.[0]) return;
      const asset = res.assets[0];
      const b64 = await readFileAsBase64(asset.uri);
      setAiPdfDoc({ base64: b64, mimeType: 'application/pdf', name: asset.name });
      const cleanName = asset.name.replace(/\.pdf$/i, '').trim();
      if (!suggestedTitle) setSuggestedTitle(cleanName);
      if (mode === 'home_quick_import' && !newSubjectName.trim()) setNewSubjectName(cleanName);
      haptics.playSelect();
    } catch {
      showToast('Không đọc được file PDF', 'error');
    }
  };

  const handleRunAiExtractOrGenerate = async () => {
    if (isRunningAi) return;
    setIsRunningAi(true);
    try {
      const subjectLabel = currentSubject?.name || newSubjectName || suggestedTitle;
      const resultQs =
        aiSubMode === 'verbatim'
          ? await geminiAiService.extractVerbatimQuestions({
              sourceText: aiSourceText,
              images: aiImages.map(i => ({ base64: i.base64, mimeType: i.mimeType })),
              document: aiPdfDoc,
              subjectName: subjectLabel,
              groupId: defaultGroupId,
            })
          : await geminiAiService.generateQuestions({
              sourceText: aiSourceText,
              images: aiImages.map(i => ({ base64: i.base64, mimeType: i.mimeType })),
              document: aiPdfDoc,
              count: aiQuestionCount,
              difficulty: aiDifficulty,
              subjectName: subjectLabel,
              groupId: defaultGroupId,
            });

      setOverrideQuestions(resultQs);
      setActiveTab('preview');
      haptics.playCorrect();
      showToast(
        aiSubMode === 'verbatim'
          ? `AI đã bóc nguyên văn ${resultQs.length} câu — kiểm tra nhanh rồi bấm Nhập!`
          : `AI đã tạo ${resultQs.length} câu hỏi mới — xem trước rồi bấm Nhập!`
      );
    } catch (err: unknown) {
      haptics.playWrong();
      showToast(err instanceof Error ? err.message : 'Lỗi khi xử lý bằng AI Gemini', 'error');
    } finally {
      setIsRunningAi(false);
    }
  };

  const handleFinalCommit = async () => {
    if (committing || workingQuestions.length === 0) return;
    if (mode === 'home_quick_import' && targetSubjectId === 'NEW' && !newSubjectName.trim()) {
      showToast('Hãy nhập tên Book môn học mới hoặc chọn Book có sẵn!', 'error');
      return;
    }

    setCommitting(true);
    try {
      const splitMode =
        splitChoice === 'chapters' && parsedDetailed.detectedChapters.length >= 2
          ? 'chapters'
          : splitChoice === '25' || splitChoice === '50' || splitChoice === '100'
          ? 'chunk'
          : 'none';

      await onCommitImport({
        questions: workingQuestions,
        dedupeMode,
        splitMode,
        chunkSize:
          splitChoice === '25' || splitChoice === '50' || splitChoice === '100'
            ? Number(splitChoice)
            : undefined,
        chapters: splitMode === 'chapters' ? parsedDetailed.detectedChapters : undefined,
        suggestedTitle: suggestedTitle.trim() || newSubjectName.trim() || undefined,
        targetSubjectId: mode === 'home_quick_import' ? targetSubjectId : undefined,
        newSubjectName:
          mode === 'home_quick_import' && targetSubjectId === 'NEW'
            ? newSubjectName.trim()
            : undefined,
      });

      // Reset cleanly after successful commit
      setRawText('');
      setRawAnswerKey('');
      setOverrideQuestions(null);
      setExtractedImages({});
      setAiImages([]);
      setAiPdfDoc(null);
      setAiSourceText('');
      setSplitChoice('none');
      onClose();
    } finally {
      setCommitting(false);
    }
  };

  const modalBackdropColor =
    Platform.OS === 'web'
      ? hexToRgba(colors.bg, colors.isDark ? 0.42 : 0.28)
      : hexToRgba(colors.bg, colors.isDark ? 0.28 : 0.18);
  const webModalBlur: ViewStyle | undefined =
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
      <View style={[styles.overlay, { backgroundColor: modalBackdropColor }, webModalBlur]}>
        {Platform.OS !== 'web' && (
          <BlurView intensity={26} tint={colors.isDark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
        )}
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <SpringModalCard
          style={[
            styles.card,
            {
              backgroundColor: colors.card,
              maxWidth: isTablet ? 700 : 520,
              padding: isTablet ? 24 : 16,
              gap: isTablet ? 16 : 12,
              overflow: 'hidden',
            },
            Platform.OS === 'web'
              ? ({
                  boxShadow: colors.isDark
                    ? '0 28px 70px -14px rgba(0,0,0,0.82)'
                    : '0 28px 70px -18px rgba(15,23,42,0.22), 0 4px 12px rgba(15,23,42,0.05)',
                } as unknown as ViewStyle)
              : softShadow(colors.isDark, 'lg'),
          ]}
        >
          {/* Refined Header */}
          <View style={styles.headerRow}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
              <View style={[styles.iconBadge, { backgroundColor: colors.primarySoft }]}>
                <Ionicons name="cloud-upload-outline" size={19} color={colors.primary} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text
                  style={{
                    fontSize: 18,
                    fontWeight: '700',
                    color: colors.text,
                    letterSpacing: -0.35,
                  }}
                >
                  {mode === 'home_quick_import' ? 'Import đề mới' : 'Nhập câu hỏi'}
                </Text>
                <Text style={{ fontSize: 12.5, color: colors.textMuted }} numberOfLines={1}>
                  Word, Excel, PDF, ảnh OCR hoặc dán văn bản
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
                styles.closeCircleBtn,
                { backgroundColor: colors.cardAlt, opacity: pressed ? 0.65 : 1 },
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
              ]}
            >
              <Ionicons name="close" size={16} color={colors.textSecondary} />
            </Pressable>
          </View>

          {/* macOS / iPadOS Floating Sliding Segmented Tab Bar */}
          <SlidingSegmentedControl
            options={[
              { id: 'input', label: isTablet ? 'File / Văn bản' : 'Nhập đề' },
              {
                id: 'preview',
                label: isTablet
                  ? `Xem trước (${workingStats.total})`
                  : `Xem (${workingStats.total})`,
              },
              { id: 'ocr', label: isTablet ? 'Quét OCR' : 'OCR' },
              { id: 'ai', label: isTablet ? 'Trợ lý AI' : 'AI' },
            ]}
            value={activeTab}
            onChange={setActiveTab}
            trackBg={colors.cardAlt}
            activeBg={colors.card}
            activeTextColor={colors.text}
            inactiveTextColor={colors.textSecondary}
            height={isTablet ? 36 : 34}
            padding={4}
            borderRadius={14}
            fontSize={isTablet ? 13 : 12}
          />

          {/* TAB 1: FILE / TEXT INPUT */}
          {activeTab === 'input' && (
            <ScrollView
              style={{ flexShrink: 1 }}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: 14, paddingBottom: 4 }}
            >
              {/* Clean Tactile File Drop / Picker Row */}
              <Pressable
                onPress={() => {
                  haptics.playSelect();
                  if (!isExtractingDoc) handlePickDocument();
                }}
                style={({ pressed }) => [
                  styles.uploadCard,
                  {
                    backgroundColor: hexToRgba(colors.primary, colors.isDark ? 0.14 : 0.08),
                    opacity: pressed ? 0.8 : 1,
                  },
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer', transition: 'opacity 140ms ease' } as unknown as ViewStyle)
                    : undefined,
                ]}
              >
                <View style={[styles.uploadIconTile, { backgroundColor: colors.card }]}>
                  <Ionicons
                    name={isExtractingDoc ? 'hourglass-outline' : 'document-attach-outline'}
                    size={18}
                    color={colors.primary}
                  />
                </View>
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                    {isExtractingDoc ? 'Đang trích xuất tài liệu...' : 'Chọn file Word, Excel, PDF hoặc TXT'}
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.textSecondary }} numberOfLines={1}>
                    Hỗ trợ bảng số liệu, ảnh, đáp án tô màu & kéo thả trực tiếp
                  </Text>
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Pressable
                    hitSlop={6}
                    onPress={e => {
                      e?.stopPropagation?.();
                      haptics.playSelect();
                      downloadExcelCsvTemplate();
                      showToast('Đã tải file mẫu Excel (CSV UTF-8)!');
                    }}
                    style={[styles.uploadSubAction, { backgroundColor: colors.card }]}
                  >
                    <Ionicons name="download-outline" size={13} color={colors.textSecondary} />
                    <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary }}>
                      Mẫu Excel
                    </Text>
                  </Pressable>
                  <Pressable
                    hitSlop={6}
                    onPress={e => {
                      e?.stopPropagation?.();
                      haptics.playSelect();
                      handleResetRawText(SAMPLE_MULTI_FORMAT);
                      showToast('Đã điền đề mẫu đa định dạng!');
                    }}
                    style={[styles.uploadSubAction, { backgroundColor: colors.card }]}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '600', color: colors.primary }}>
                      Mẫu thử
                    </Text>
                  </Pressable>
                </View>
              </Pressable>

              {/* Main Clean Paste Textarea */}
              <TextInput
                value={rawText}
                onChangeText={handleResetRawText}
                multiline
                textAlignVertical="top"
                placeholder="Dán nội dung đề trắc nghiệm vào đây (Câu 1:, 1., A. B. C. D., *A., bảng đáp án cuối file hoặc Quizlet)..."
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.bigTextarea,
                  { backgroundColor: colors.cardAlt, color: colors.text },
                  WEB_INPUT_CLEAN,
                ]}
              />

              {/* Compact Collapsible Controls Row (Format Presets + Separate Answer Key) */}
              <View style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <Pressable
                    onPress={() => {
                      haptics.playSelect();
                      setFormatDrawerOpen(v => !v);
                    }}
                    style={[
                      styles.subtleToggleBtn,
                      {
                        backgroundColor:
                          formatDrawerOpen || preset !== 'auto'
                            ? colors.primarySoft
                            : colors.cardAlt,
                      },
                      Platform.OS === 'web'
                        ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                        : undefined,
                    ]}
                  >
                    <Ionicons
                      name="options"
                      size={14}
                      color={
                        formatDrawerOpen || preset !== 'auto'
                          ? colors.primary
                          : colors.textSecondary
                      }
                    />
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: '600',
                        color:
                          formatDrawerOpen || preset !== 'auto'
                            ? colors.primary
                            : colors.textSecondary,
                      }}
                    >
                      Định dạng:{' '}
                      {preset === 'auto'
                        ? 'Tự động'
                        : preset === 'vn_standard'
                        ? 'Đề VN'
                        : preset === 'numbered'
                        ? 'Đánh số'
                        : preset === 'blank_line'
                        ? 'Dòng trống'
                        : 'Quizlet'}
                    </Text>
                    <Ionicons
                      name={formatDrawerOpen ? 'chevron-up' : 'chevron-down'}
                      size={13}
                      color={colors.textMuted}
                    />
                  </Pressable>

                  <Pressable
                    onPress={() => {
                      haptics.playSelect();
                      setAnswerKeyOpen(v => !v);
                    }}
                    style={[
                      styles.subtleToggleBtn,
                      {
                        backgroundColor:
                          answerKeyOpen || rawAnswerKey.trim()
                            ? colors.primarySoft
                            : colors.cardAlt,
                      },
                      Platform.OS === 'web'
                        ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                        : undefined,
                    ]}
                  >
                    <Ionicons
                      name="key-outline"
                      size={14}
                      color={
                        answerKeyOpen || rawAnswerKey.trim()
                          ? colors.primary
                          : colors.textSecondary
                      }
                    />
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: '600',
                        color:
                          answerKeyOpen || rawAnswerKey.trim()
                            ? colors.primary
                            : colors.textSecondary,
                      }}
                    >
                      Bảng đáp án rời
                    </Text>
                  </Pressable>
                </View>

                {formatDrawerOpen && (
                  <View style={{ gap: 10 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                        {(
                          [
                            { id: 'auto' as const, label: 'Tự động' },
                            { id: 'vn_standard' as const, label: 'Đề VN (Câu 1:)' },
                            { id: 'numbered' as const, label: 'Đánh số (1. 2.)' },
                            { id: 'blank_line' as const, label: 'Cách dòng trống' },
                            { id: 'quizlet' as const, label: 'Quizlet (Tab / -)' },
                          ]
                        ).map(p => {
                          const active = preset === p.id;
                          return (
                            <Pressable
                              key={p.id}
                              onPress={() => {
                                haptics.playSelect();
                                setPreset(p.id);
                                setOverrideQuestions(null);
                              }}
                              style={[
                                styles.chipPill,
                                {
                                  backgroundColor: active ? colors.primarySoft : colors.cardAlt,
                                },
                              ]}
                            >
                              <Text
                                style={{
                                  fontSize: 12,
                                  fontWeight: active ? '700' : '500',
                                  color: active ? colors.primary : colors.textSecondary,
                                }}
                              >
                                {p.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </ScrollView>
                      <Pressable onPress={() => setCustomRuleOpen(v => !v)} hitSlop={6} style={{ marginLeft: 8 }}>
                        <Text style={{ fontSize: 12, fontWeight: '600', color: colors.primary }}>
                          {customRuleOpen ? 'Ẩn ký hiệu' : '+ Ký hiệu'}
                        </Text>
                      </Pressable>
                    </View>

                    {customRuleOpen && (
                      <View style={[styles.customRuleBox, { backgroundColor: colors.cardAlt }]}>
                        <View style={{ flex: 1, gap: 4 }}>
                          <Text style={{ fontSize: 11.5, fontWeight: '600', color: colors.textMuted }}>
                            Ký hiệu đầu câu (VD: &gt;&gt;, ###)
                          </Text>
                          <TextInput
                            value={customPrefix}
                            onChangeText={t => {
                              setCustomPrefix(t);
                              setOverrideQuestions(null);
                            }}
                            placeholder="Để trống = tự động"
                            placeholderTextColor={colors.textMuted}
                            style={[styles.miniInput, { backgroundColor: colors.card, color: colors.text }, WEB_INPUT_CLEAN]}
                          />
                        </View>
                        <View style={{ flex: 1, gap: 4 }}>
                          <Text style={{ fontSize: 11.5, fontWeight: '600', color: colors.textMuted }}>
                            Ký hiệu đáp án đúng (VD: @@, [x])
                          </Text>
                          <TextInput
                            value={customCorrectMarker}
                            onChangeText={t => {
                              setCustomCorrectMarker(t);
                              setOverrideQuestions(null);
                            }}
                            placeholder="Mặc định: *, [x], ✔, (Đúng)"
                            placeholderTextColor={colors.textMuted}
                            style={[styles.miniInput, { backgroundColor: colors.card, color: colors.text }, WEB_INPUT_CLEAN]}
                          />
                        </View>
                      </View>
                    )}
                  </View>
                )}

                {(answerKeyOpen || rawAnswerKey.trim().length > 0) && (
                  <TextInput
                    value={rawAnswerKey}
                    onChangeText={t => {
                      setRawAnswerKey(t);
                      setOverrideQuestions(null);
                    }}
                    placeholder="Dán chuỗi đáp án rời: 1A 2C 3B... hoặc 34.A 35.B..."
                    placeholderTextColor={colors.textMuted}
                    style={[
                      styles.miniInput,
                      { backgroundColor: colors.cardAlt, color: colors.text, height: 42, borderRadius: 12 },
                      WEB_INPUT_CLEAN,
                    ]}
                  />
                )}
              </View>

              {/* Instant Live Summary Bar */}
              {workingStats.total > 0 && (
                <View
                  style={[
                    styles.summaryStrip,
                    { backgroundColor: colors.cardAlt, borderColor: colors.border },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap', flex: 1 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                      Nhận diện {workingStats.total} câu:
                    </Text>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.success }}>
                      🟢 {workingStats.ready} đủ Đ/A
                    </Text>
                    {workingStats.missing > 0 && (
                      <Text style={{ fontSize: 12, fontWeight: '700', color: colors.warning }}>
                        🟡 {workingStats.missing} thiếu Đ/A
                      </Text>
                    )}
                    {workingStats.error > 0 && (
                      <Text style={{ fontSize: 12, fontWeight: '700', color: colors.danger }}>
                        🔴 {workingStats.error} lỗi cấu trúc
                      </Text>
                    )}
                    {parsedDetailed.detectedTrailingKeyCount > 0 && (
                      <Text style={{ fontSize: 11.5, fontWeight: '600', color: colors.primary }}>
                        · Tự khớp {parsedDetailed.detectedTrailingKeyCount} Đ/A cuối file
                      </Text>
                    )}
                  </View>
                  <HoverPillButton
                    colors={colors}
                    variant="primary"
                    onPress={() => setActiveTab('preview')}
                    contentStyle={{ paddingHorizontal: 14, height: 34, gap: 5 }}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' }}>
                      Xem trước & Sửa
                    </Text>
                    <Ionicons name="arrow-forward" size={14} color="#FFFFFF" />
                  </HoverPillButton>
                </View>
              )}
            </ScrollView>
          )}

          {/* TAB 2: INTERACTIVE LIVE PREVIEW WORKBENCH */}
          {activeTab === 'preview' && (
            <ScrollView
              style={{ flexShrink: 1 }}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: 10, paddingBottom: 4 }}
            >
              {/* Home Mode: Target Book Picker */}
              {mode === 'home_quick_import' && (
                <View style={[styles.targetBookBox, { backgroundColor: colors.cardAlt }]}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.text }}>
                    Lưu vào Book ôn thi:
                  </Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                    <Pressable
                      onPress={() => setTargetSubjectId('NEW')}
                      style={[
                        styles.chipPill,
                        {
                          backgroundColor: targetSubjectId === 'NEW' ? colors.primary : colors.card,
                          borderColor: targetSubjectId === 'NEW' ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          fontWeight: '700',
                          color: targetSubjectId === 'NEW' ? '#FFFFFF' : colors.textSecondary,
                        }}
                      >
                        + Tạo Book mới
                      </Text>
                    </Pressable>
                    {subjects.map(sub => {
                      const active = targetSubjectId === sub.id;
                      return (
                        <Pressable
                          key={sub.id}
                          onPress={() => setTargetSubjectId(sub.id)}
                          style={[
                            styles.chipPill,
                            {
                              backgroundColor: active ? sub.color || colors.primary : colors.card,
                              borderColor: active ? sub.color || colors.primary : colors.border,
                            },
                          ]}
                        >
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: '600',
                              color: active ? '#FFFFFF' : colors.textSecondary,
                            }}
                          >
                            {sub.name}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                  {targetSubjectId === 'NEW' && (
                    <TextInput
                      value={newSubjectName}
                      onChangeText={setNewSubjectName}
                      placeholder="Nhập tên Book môn học mới (VD: Kinh tế vĩ mô)..."
                      placeholderTextColor={colors.textMuted}
                      style={[styles.miniInput, { backgroundColor: colors.card, color: colors.text }, WEB_INPUT_CLEAN]}
                    />
                  )}
                </View>
              )}

              {/* Filter Pills + Hybrid AI Repair CTA */}
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                  {(
                    [
                      { id: 'all' as const, label: `Tất cả (${workingStats.total})` },
                      { id: 'ready' as const, label: `Đủ Đ/A (${workingStats.ready})` },
                      { id: 'missing' as const, label: `Thiếu Đ/A (${workingStats.missing})` },
                      { id: 'error' as const, label: `Cần sửa (${workingStats.error})` },
                    ]
                  ).map(f => {
                    const active = previewFilter === f.id;
                    return (
                      <Pressable
                        key={f.id}
                        onPress={() => setPreviewFilter(f.id)}
                        style={[
                          styles.chipPill,
                          {
                            backgroundColor: active
                              ? f.id === 'error'
                                ? colors.danger
                                : colors.primary
                              : colors.cardAlt,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 11.5,
                            fontWeight: '700',
                            color: active ? '#FFFFFF' : colors.textSecondary,
                          }}
                        >
                          {f.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                {workingStats.error > 0 && (
                  <HoverPillButton
                    colors={colors}
                    variant="primary"
                    onPress={() => {
                      if (!isRepairingAi) handleHybridRepairWithAi();
                    }}
                    contentStyle={{
                      paddingHorizontal: 13,
                      height: 32,
                      gap: 6,
                      backgroundColor: colors.danger,
                    }}
                  >
                    {isRepairingAi ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Ionicons name="sparkles" size={13} color="#FFFFFF" />
                    )}
                    <Text style={{ fontSize: 12, fontWeight: '700', color: '#FFFFFF' }}>
                      {isRepairingAi
                        ? `Đang cứu ${repairProgress.done}/${repairProgress.total}...`
                        : `AI cứu ${workingStats.error} câu lỗi`}
                    </Text>
                  </HoverPillButton>
                )}
              </View>

              {/* Deduplicate & Split Options Strip */}
              {workingStats.total > 0 && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
                  {duplicatePreview.duplicateCount > 0 && (
                    <View style={[styles.dedupeBanner, { backgroundColor: colors.warningSoft }]}>
                      <Text style={{ fontSize: 11.5, fontWeight: '700', color: colors.warning }}>
                        Trùng {duplicatePreview.duplicateCount} câu:
                      </Text>
                      {(
                        [
                          { id: 'skip' as const, label: 'Bỏ qua' },
                          { id: 'update' as const, label: 'Cập nhật Đ/A' },
                          { id: 'keep_all' as const, label: 'Giữ cả hai' },
                        ]
                      ).map(d => (
                        <Pressable
                          key={d.id}
                          onPress={() => setDedupeMode(d.id)}
                          style={{
                            paddingHorizontal: 7,
                            paddingVertical: 3,
                            borderRadius: 7,
                            backgroundColor: dedupeMode === d.id ? colors.warning : colors.card,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 11,
                              fontWeight: '700',
                              color: dedupeMode === d.id ? '#FFFFFF' : colors.textSecondary,
                            }}
                          >
                            {d.label}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  )}

                  {(parsedDetailed.detectedChapters.length >= 2 || workingStats.total > 30) && (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                      <Text style={{ fontSize: 11.5, color: colors.textMuted, fontWeight: '600' }}>
                        Chia bộ đề:
                      </Text>
                      <Pressable
                        onPress={() => setSplitChoice('none')}
                        style={[
                          styles.miniChip,
                          { backgroundColor: splitChoice === 'none' ? colors.primarySoft : colors.cardAlt },
                        ]}
                      >
                        <Text style={{ fontSize: 11, fontWeight: '700', color: splitChoice === 'none' ? colors.primary : colors.textSecondary }}>
                          1 bộ
                        </Text>
                      </Pressable>
                      {parsedDetailed.detectedChapters.length >= 2 && (
                        <Pressable
                          onPress={() => setSplitChoice('chapters')}
                          style={[
                            styles.miniChip,
                            { backgroundColor: splitChoice === 'chapters' ? colors.primarySoft : colors.cardAlt },
                          ]}
                        >
                          <Text style={{ fontSize: 11, fontWeight: '700', color: splitChoice === 'chapters' ? colors.primary : colors.textSecondary }}>
                            Theo {parsedDetailed.detectedChapters.length} chương
                          </Text>
                        </Pressable>
                      )}
                      {(['25', '50', '100'] as const).map(sz =>
                        workingStats.total > Number(sz) ? (
                          <Pressable
                            key={sz}
                            onPress={() => setSplitChoice(sz)}
                            style={[
                              styles.miniChip,
                              { backgroundColor: splitChoice === sz ? colors.primarySoft : colors.cardAlt },
                            ]}
                          >
                            <Text style={{ fontSize: 11, fontWeight: '700', color: splitChoice === sz ? colors.primary : colors.textSecondary }}>
                              {sz}/phần
                            </Text>
                          </Pressable>
                        ) : null
                      )}
                    </View>
                  )}
                </View>
              )}

              {/* Scrollable Interactive Preview List */}
              {workingStats.total === 0 ? (
                <View style={[styles.emptyPreview, { backgroundColor: colors.cardAlt }]}>
                  <Ionicons name="document-text-outline" size={28} color={colors.textMuted} />
                  <Text style={{ fontSize: 13.5, fontWeight: '600', color: colors.text }}>
                    Chưa có câu hỏi nào để xem trước
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center' }}>
                    Dán đề hoặc chọn file Word / Excel / PDF ở tab "File / Văn bản", hoặc dùng tab "AI Thông minh".
                  </Text>
                </View>
              ) : (
                <View style={{ gap: 10, paddingBottom: 4 }}>
                  {filteredPreviewItems.slice(0, 120).map(({ q, idx }) => {
                    const statusColor = q.hasWarning
                      ? colors.danger
                      : isQuestionReady(q)
                      ? colors.success
                      : colors.warning;

                    return (
                      <View
                        key={q.id + '_' + idx}
                        style={[
                          styles.previewCard,
                          {
                            backgroundColor: colors.cardAlt,
                            borderColor: q.hasWarning
                              ? hexToRgba(colors.danger, 0.45)
                              : colors.border,
                          },
                        ]}
                      >
                        <View style={styles.previewCardTop}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <View
                              style={{
                                width: 8,
                                height: 8,
                                borderRadius: 4,
                                backgroundColor: statusColor,
                              }}
                            />
                            <Text style={{ fontSize: 12, fontWeight: '800', color: colors.text }}>
                              Câu {idx + 1}
                            </Text>
                            {q.hasWarning && q.warningMessage && (
                              <Text style={{ fontSize: 11, fontWeight: '600', color: colors.danger }}>
                                · {q.warningMessage}
                              </Text>
                            )}
                            {!q.hasWarning && !q.correctOptionId && (
                              <Text style={{ fontSize: 11, fontWeight: '600', color: colors.warning }}>
                                · Chưa chọn Đ/A (chạm A/B/C/D bên dưới)
                              </Text>
                            )}
                          </View>

                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                            {idx > 0 && (
                              <Pressable
                                onPress={() => {
                                  haptics.playSelect();
                                  mutateWorkingQuestions(list => {
                                    const target = list[idx];
                                    const prev = list[idx - 1];
                                    list[idx - 1] = {
                                      ...prev,
                                      content: `${prev.content}\n${target.content}`,
                                      options:
                                        prev.options.filter(o => o.text).length >= 4
                                          ? prev.options
                                          : target.options.filter(o => o.text).length >= 2
                                          ? target.options
                                          : prev.options,
                                      correctOptionId: prev.correctOptionId || target.correctOptionId,
                                    };
                                    list.splice(idx, 1);
                                    return list;
                                  });
                                }}
                                style={[styles.tinyActionBtn, { backgroundColor: colors.card }]}
                              >
                                <Text style={{ fontSize: 10.5, fontWeight: '600', color: colors.textSecondary }}>
                                  Gộp lên
                                </Text>
                              </Pressable>
                            )}
                            <Pressable
                              onPress={() => {
                                haptics.playSelect();
                                mutateWorkingQuestions(list => list.filter((_, i) => i !== idx));
                              }}
                              style={[styles.tinyActionBtn, { backgroundColor: colors.dangerSoft }]}
                            >
                              <Ionicons name="trash-outline" size={12} color={colors.danger} />
                            </Pressable>
                          </View>
                        </View>

                        {hasStructuredTable(q.content) ? (
                          <RichQuestionContent
                            text={q.content}
                            colors={colors}
                            fontSize={12.5}
                            compact
                          />
                        ) : (
                          <Text
                            style={{ fontSize: 13, lineHeight: 19, color: colors.text, fontWeight: '500' }}
                            numberOfLines={q.hasWarning ? undefined : 5}
                          >
                            {q.content}
                          </Text>
                        )}

                        {q.imageUrl && (
                          <Image
                            source={{ uri: q.imageUrl }}
                            style={{ width: '100%', height: 96, borderRadius: 10, backgroundColor: colors.card }}
                            resizeMode="contain"
                          />
                        )}

                        {/* Interactive Clickable A / B / C / D Options */}
                        {q.options.length > 0 && (
                          <View style={{ gap: 4 }}>
                            {q.options.map(opt => {
                              const isCorr = q.correctOptionId === opt.id;
                              return (
                                <Pressable
                                  key={opt.id}
                                  onPress={() => {
                                    haptics.playSelect();
                                    mutateWorkingQuestions(list =>
                                      list.map((item, i) =>
                                        i === idx
                                          ? {
                                              ...item,
                                              correctOptionId:
                                                item.correctOptionId === opt.id ? null : opt.id,
                                            }
                                          : item
                                      )
                                    );
                                  }}
                                  style={[
                                    styles.previewOptRow,
                                    {
                                      backgroundColor: isCorr ? colors.successSoft : colors.card,
                                      borderColor: isCorr ? colors.success : 'transparent',
                                    },
                                  ]}
                                >
                                  <Text
                                    style={{
                                      fontSize: 11.5,
                                      fontWeight: '800',
                                      color: isCorr ? colors.success : colors.textMuted,
                                      width: 18,
                                    }}
                                  >
                                    {opt.id}.
                                  </Text>
                                  <Text
                                    style={{
                                      flex: 1,
                                      fontSize: 12,
                                      color: opt.text ? colors.text : colors.danger,
                                      fontWeight: isCorr ? '700' : '400',
                                    }}
                                    numberOfLines={2}
                                  >
                                    {opt.text || '(Trống — thiếu phương án này)'}
                                  </Text>
                                  {isCorr && (
                                    <Ionicons name="checkmark-circle" size={14} color={colors.success} />
                                  )}
                                </Pressable>
                              );
                            })}
                          </View>
                        )}

                        {q.explanation ? (
                          <Text style={{ fontSize: 11.5, color: colors.textMuted }} numberOfLines={2}>
                            Giải thích: {q.explanation}
                          </Text>
                        ) : null}
                      </View>
                    );
                  })}
                  {filteredPreviewItems.length > 120 && (
                    <Text style={{ fontSize: 12, color: colors.textMuted, textAlign: 'center', paddingVertical: 6 }}>
                      Đang hiển thị 120 / {filteredPreviewItems.length} câu — toàn bộ {workingStats.total} câu sẽ được nhập đầy đủ.
                    </Text>
                  )}
                </View>
              )}
            </ScrollView>
          )}

          {/* TAB 3: SLIDE OCR SCANNER */}
          {activeTab === 'ocr' && (
            <ScrollView
              style={{ flexShrink: 1 }}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: 4 }}
            >
              <SlideOcrScanner
                colors={colors}
                onAppendExtractedText={ocrText => {
                  const next = rawText.trim() ? `${rawText.trim()}\n\n${ocrText}` : ocrText;
                  handleResetRawText(next);
                  setActiveTab('preview');
                  showToast('Đã trích xuất chữ OCR — kiểm tra trong Xem trước!');
                }}
                showToast={showToast}
              />
            </ScrollView>
          )}

          {/* TAB 4: AI VERBATIM EXTRACTOR & LECTURE GENERATOR */}
          {activeTab === 'ai' && (
            <ScrollView
              style={{ flexShrink: 1 }}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ gap: 12, paddingBottom: 4 }}
            >
              {/* Sub-mode Toggle */}
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {(
                  [
                    {
                      id: 'verbatim' as const,
                      title: 'Bóc đề nguyên văn',
                      sub: 'PDF scan, ảnh chụp tờ đề, đề nát → giữ 100% nội dung gốc',
                    },
                    {
                      id: 'generate' as const,
                      title: 'Tạo câu hỏi mới',
                      sub: 'Từ slide/giáo trình → AI tự biên soạn câu hỏi trắc nghiệm',
                    },
                  ] as const
                ).map(m => {
                  const active = aiSubMode === m.id;
                  return (
                    <Pressable
                      key={m.id}
                      onPress={() => setAiSubMode(m.id)}
                      style={{
                        flex: 1,
                        padding: 11,
                        borderRadius: 13,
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
                        {m.title}
                      </Text>
                      <Text style={{ fontSize: 11, color: colors.textMuted, lineHeight: 15 }}>
                        {m.sub}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Multimodal Pickers: PDF + Photos */}
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <HoverPillButton
                  colors={colors}
                  variant="subtle"
                  onPress={handlePickAiPdf}
                  style={{ flex: 1 }}
                  contentStyle={{ height: 40, gap: 6 }}
                >
                  <Ionicons name="document-attach-outline" size={16} color={colors.primary} />
                  <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.text }} numberOfLines={1}>
                    {aiPdfDoc ? `PDF: ${aiPdfDoc.name}` : 'Đính kèm PDF scan'}
                  </Text>
                </HoverPillButton>
                <HoverPillButton
                  colors={colors}
                  variant="subtle"
                  onPress={handlePickAiImages}
                  style={{ flex: 1 }}
                  contentStyle={{ height: 40, gap: 6 }}
                >
                  <Ionicons name="images-outline" size={16} color={colors.primary} />
                  <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.text }}>
                    {aiImages.length > 0 ? `${aiImages.length} ảnh đã chọn` : 'Chọn ảnh đề / slide'}
                  </Text>
                </HoverPillButton>
              </View>

              {aiImages.length > 0 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {aiImages.map((img, i) => (
                    <View key={i} style={{ position: 'relative' }}>
                      <Image source={{ uri: img.uri }} style={{ width: 64, height: 64, borderRadius: 10 }} />
                      <Pressable
                        onPress={() => setAiImages(prev => prev.filter((_, idx) => idx !== i))}
                        style={{
                          position: 'absolute',
                          top: -4,
                          right: -4,
                          width: 20,
                          height: 20,
                          borderRadius: 10,
                          backgroundColor: colors.danger,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Ionicons name="close" size={11} color="#FFFFFF" />
                      </Pressable>
                    </View>
                  ))}
                </ScrollView>
              )}

              <TextInput
                value={aiSourceText}
                onChangeText={setAiSourceText}
                multiline
                textAlignVertical="top"
                placeholder={
                  aiSubMode === 'verbatim'
                    ? 'Hoặc dán đoạn đề bị vỡ định dạng vào đây để Gemini tách lại nguyên văn 100%...'
                    : 'Dán nội dung bài giảng, giáo trình hoặc ghi chú để AI tự biên soạn câu hỏi...'
                }
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.bigTextarea,
                  {
                    minHeight: 130,
                    backgroundColor: colors.cardAlt,
                    color: colors.text,
                    borderColor: colors.border,
                  },
                  WEB_INPUT_CLEAN,
                ]}
              />

              {aiSubMode === 'generate' && (
                <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <Text style={{ fontSize: 12, color: colors.textMuted }}>Số câu:</Text>
                    {[5, 10, 15, 20].map(c => (
                      <Pressable
                        key={c}
                        onPress={() => setAiQuestionCount(c)}
                        style={[
                          styles.miniChip,
                          { backgroundColor: aiQuestionCount === c ? colors.primary : colors.cardAlt },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: '700',
                            color: aiQuestionCount === c ? '#FFFFFF' : colors.textSecondary,
                          }}
                        >
                          {c}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                    <Text style={{ fontSize: 12, color: colors.textMuted }}>Độ khó:</Text>
                    {(
                      [
                        { id: 'easy' as const, label: 'Dễ' },
                        { id: 'medium' as const, label: 'Vừa' },
                        { id: 'hard' as const, label: 'Khó' },
                      ]
                    ).map(d => (
                      <Pressable
                        key={d.id}
                        onPress={() => setAiDifficulty(d.id)}
                        style={[
                          styles.miniChip,
                          { backgroundColor: aiDifficulty === d.id ? colors.primary : colors.cardAlt },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: '700',
                            color: aiDifficulty === d.id ? '#FFFFFF' : colors.textSecondary,
                          }}
                        >
                          {d.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}

              <HoverPillButton
                colors={colors}
                variant="primary"
                onPress={handleRunAiExtractOrGenerate}
                contentStyle={{ height: 44, gap: 8 }}
              >
                {isRunningAi ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Ionicons name="sparkles" size={16} color="#FFFFFF" />
                )}
                <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' }}>
                  {isRunningAi
                    ? 'Gemini đang xử lý tài liệu...'
                    : aiSubMode === 'verbatim'
                    ? 'Bóc tách đề nguyên văn vào Xem trước'
                    : `Tạo ${aiQuestionCount} câu hỏi mới vào Xem trước`}
                </Text>
              </HoverPillButton>
            </ScrollView>
          )}

          {/* Unified Crisp Footer Action Bar */}
          {(activeTab === 'input' || activeTab === 'preview') && (
            <View style={[styles.footerRow, { borderTopColor: colors.separator }]}>
              <Pressable
                onPress={() => {
                  haptics.playSelect();
                  onClose();
                }}
                style={({ pressed }) => [
                  styles.footerSecondaryBtn,
                  { backgroundColor: colors.cardAlt, opacity: pressed ? 0.72 : 1 },
                  Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
                ]}
              >
                <Text style={{ fontSize: 14, fontWeight: '600', color: colors.textSecondary }}>
                  Đóng
                </Text>
              </Pressable>

              <Pressable
                disabled={workingStats.total === 0 || committing}
                onPress={handleFinalCommit}
                style={({ pressed }) => [
                  styles.footerPrimaryBtn,
                  {
                    backgroundColor: colors.primary,
                    opacity: workingStats.total === 0 ? 0.42 : pressed ? 0.86 : 1,
                  },
                  Platform.OS === 'web'
                    ? ({
                        cursor: workingStats.total === 0 ? 'default' : 'pointer',
                        boxShadow:
                          workingStats.total > 0
                            ? `0 8px 20px -6px ${hexToRgba(colors.primary, 0.5)}`
                            : undefined,
                      } as unknown as ViewStyle)
                    : undefined,
                ]}
              >
                {committing ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Ionicons name="checkmark-done" size={17} color="#FFFFFF" />
                )}
                <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700' }}>
                  {workingStats.total === 0
                    ? 'Chưa có câu hỏi để nhập'
                    : mode === 'home_quick_import'
                    ? `Tạo & Lưu ${workingStats.total} câu ngay`
                    : splitChoice === 'chapters' && parsedDetailed.detectedChapters.length >= 2
                    ? `Tách & Lưu ${parsedDetailed.detectedChapters.length} phần theo Chương`
                    : splitChoice !== 'none'
                    ? `Tách & Lưu (${splitChoice} câu/phần)`
                    : `Nhập ${workingStats.total} câu vào bộ đề`}
                </Text>
              </Pressable>
            </View>
          )}
        </SpringModalCard>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 14,
  },
  card: {
    width: '100%',
    maxHeight: '90%',
    borderRadius: 28,
    padding: 24,
    gap: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeCircleBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabBar: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 14,
    gap: 4,
  },
  tabPill: {
    flex: 1,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  uploadCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    flexWrap: 'wrap',
  },
  uploadIconTile: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadSubAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    height: 32,
    borderRadius: 10,
  },
  subtleToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    height: 34,
    borderRadius: 10,
  },
  footerSecondaryBtn: {
    paddingHorizontal: 18,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerPrimaryBtn: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  chipPill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  miniChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  customRuleBox: {
    flexDirection: 'row',
    gap: 10,
    padding: 10,
    borderRadius: 12,
  },
  miniInput: {
    height: 36,
    borderRadius: 10,
    paddingHorizontal: 11,
    fontSize: 12.5,
  },
  bigTextarea: {
    minHeight: 196,
    maxHeight: 260,
    borderRadius: 16,
    padding: 15,
    fontSize: 14,
    lineHeight: 21,
  },
  summaryStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 11,
    borderRadius: 14,
    flexWrap: 'wrap',
  },
  targetBookBox: {
    padding: 11,
    borderRadius: 14,
    gap: 8,
  },
  dedupeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    flexWrap: 'wrap',
  },
  emptyPreview: {
    paddingVertical: 40,
    paddingHorizontal: 20,
    borderRadius: 16,
    alignItems: 'center',
    gap: 8,
  },
  previewCard: {
    padding: 12,
    borderRadius: 14,
    gap: 8,
  },
  previewCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  tinyActionBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
  },
  previewOptRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 9,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
