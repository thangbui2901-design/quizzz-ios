import React, { useEffect, useRef, useState } from 'react';
import { View, Text, Platform, StyleSheet, ViewStyle } from 'react-native';
import Ionicons from './AppIcon';
import { BackupData, Question, Quiz } from '../types';
import { AppColors, hexToRgba } from '../theme/theme';
import { extractTextFromBytes } from '../utils/documentExtractor';
import { generateId, parseSmartQuestions } from '../utils/parser';

interface WebDropZoneOverlayProps {
  colors: AppColors;
  disabled?: boolean;
  defaultSubjectId: string;
  onImportBackup: (data: BackupData) => Promise<void>;
  onImportQuizDraft: (quiz: Quiz, parsedCount: number, warning?: string) => void;
  onDropForWorkbench?: (payload: {
    rawText: string;
    fileName: string;
    preParsed?: Question[];
    extractedImages?: Record<string, string>;
  }) => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

/**
 * Web-only Global Drag & Drop Importer:
 * Drop a `.docx`, `.pdf`, `.txt`, `.md` file anywhere to immediately parse into a Quizzz draft,
 * or drop a `.json` Quizzz backup to restore subjects/quizzes/attempts in one step.
 */
export function WebDropZoneOverlay({
  colors,
  disabled = false,
  defaultSubjectId,
  onImportBackup,
  onImportQuizDraft,
  onDropForWorkbench,
  showToast,
}: WebDropZoneOverlayProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const dragDepthRef = useRef(0);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined' || disabled) return;

    const hasFiles = (e: DragEvent) =>
      Boolean(e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files'));

    const onDragEnter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepthRef.current += 1;
      setIsDragging(true);
    };

    const onDragOver = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    };

    const onDragLeave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) setIsDragging(false);
    };

    const onDrop = async (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepthRef.current = 0;
      setIsDragging(false);

      const file = e.dataTransfer?.files?.[0];
      if (!file) return;

      const lower = file.name.toLowerCase();
      setIsProcessing(true);
      try {
        if (lower.endsWith('.json')) {
          const text = await file.text();
          const parsed = JSON.parse(text) as BackupData;
          if (!Array.isArray(parsed.subjects) || !Array.isArray(parsed.quizzes)) {
            showToast('File JSON không đúng định dạng sao lưu Quizzz', 'error');
            return;
          }
          await onImportBackup(parsed);
          return;
        }

        if (
          lower.endsWith('.docx') ||
          lower.endsWith('.xlsx') ||
          lower.endsWith('.csv') ||
          lower.endsWith('.pdf') ||
          lower.endsWith('.txt') ||
          lower.endsWith('.md')
        ) {
          const buf = await file.arrayBuffer();
          const extracted = await extractTextFromBytes(new Uint8Array(buf), file.name, file.type);
          if (
            (!extracted.text || extracted.text.trim().length < 5) &&
            (!extracted.preParsedQuestions || extracted.preParsedQuestions.length === 0)
          ) {
            showToast(
              extracted.warning || 'Không trích xuất được nội dung từ file này.',
              'error'
            );
            return;
          }

          if (onDropForWorkbench) {
            onDropForWorkbench({
              rawText: extracted.text,
              fileName: file.name,
              preParsed: extracted.preParsedQuestions,
              extractedImages: extracted.extractedImages,
            });
            return;
          }

          const questions =
            extracted.preParsedQuestions || parseSmartQuestions(extracted.text);
          const cleanTitle = file.name.replace(/\.(docx|xlsx|csv|pdf|txt|md)$/i, '').trim() || 'Bộ đề nhập mới';
          const now = Date.now();
          const draftQuiz: Quiz = {
            id: generateId(),
            subjectId: defaultSubjectId,
            title: cleanTitle,
            description: `Nhập nhanh từ ${file.name}`,
            timeLimitMinutes: Math.max(15, Math.ceil(Math.max(10, questions.length) * 0.8)),
            defaultMode: 'practice',
            shuffleQuestions: false,
            shuffleOptions: false,
            questions,
            createdAt: now,
            updatedAt: now,
          };
          onImportQuizDraft(draftQuiz, questions.length, extracted.warning);
          return;
        }

        showToast('Chỉ hỗ trợ kéo thả file .docx, .xlsx, .csv, .pdf, .txt, .md hoặc .json', 'error');
      } catch {
        showToast('Không thể đọc file vừa thả. Vui lòng thử lại.', 'error');
      } finally {
        setIsProcessing(false);
      }
    };

    window.addEventListener('dragenter', onDragEnter);
    window.addEventListener('dragover', onDragOver);
    window.addEventListener('dragleave', onDragLeave);
    window.addEventListener('drop', onDrop);
    return () => {
      window.removeEventListener('dragenter', onDragEnter);
      window.removeEventListener('dragover', onDragOver);
      window.removeEventListener('dragleave', onDragLeave);
      window.removeEventListener('drop', onDrop);
    };
  }, [disabled, defaultSubjectId, onImportBackup, onImportQuizDraft, onDropForWorkbench, showToast]);

  if (Platform.OS !== 'web' || (!isDragging && !isProcessing)) return null;

  const webBlur: ViewStyle = {
    backdropFilter: 'blur(12px)',
    WebkitBackdropFilter: 'blur(12px)',
  } as unknown as ViewStyle;

  return (
    <View
      pointerEvents="none"
      style={[
        styles.overlay,
        { backgroundColor: hexToRgba(colors.bg, colors.isDark ? 0.8 : 0.78) },
        webBlur,
      ]}
    >
      <View
        style={[
          styles.dropBox,
          {
            backgroundColor: colors.card,
            borderColor: colors.primary,
          },
        ]}
      >
        <View style={[styles.iconRing, { backgroundColor: colors.primarySoft }]}>
          <Ionicons
            name={isProcessing ? 'hourglass-outline' : 'cloud-upload-outline'}
            size={34}
            color={colors.primary}
          />
        </View>
        <Text style={[styles.title, { color: colors.text }]}>
          {isProcessing ? 'Đang phân tích file...' : 'Thả file vào đây để nhập ngay'}
        </Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Hỗ trợ đề thi Word (.docx), Excel (.xlsx/.csv), PDF, văn bản (.txt/.md) hoặc sao lưu (.json)
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9998,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  dropBox: {
    width: '100%',
    maxWidth: 440,
    borderRadius: 26,
    borderWidth: 2,
    borderStyle: 'dashed',
    paddingVertical: 38,
    paddingHorizontal: 28,
    alignItems: 'center',
    gap: 12,
  },
  iconRing: {
    width: 68,
    height: 68,
    borderRadius: 34,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
  },
});
