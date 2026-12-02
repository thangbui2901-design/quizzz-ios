import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Pressable,
  ScrollView,
  TextInput,
  Modal,
  Switch,
  Image,
  ActivityIndicator,
  Platform,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { BlurView } from 'expo-blur';
import Ionicons from '../components/AppIcon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Quiz,
  Subject,
  Question,
  QuestionType,
  Passage,
  QuestionGroup,
  VocabItem,
} from '../types';
import {
  AppColors,
  MODAL_SUPPORTED_ORIENTATIONS,
  QUICK_TAGS,
  TYPO,
  hexToRgba,
  softShadow,
  useResponsive,
} from '../theme/theme';
import {
  generateId,
  isQuestionReady,
  parseSmartQuestions,
  parseAnswerKeyString,
} from '../utils/parser';
import { MathText } from '../components/MathText';
import { SlideOcrScanner } from '../components/SlideOcrScannerModal';
import { SpotlightCard, HoverPillButton } from '../components/LuxuryPrimitives';
import { haptics } from '../utils/haptics';
import { extractTextFromDocument, readFileAsBase64 } from '../utils/documentExtractor';
import {
  geminiAiService,
  AiDocumentAttachment,
} from '../services/geminiAi';

interface QuizBuilderScreenProps {
  quiz: Quiz;
  subject?: Subject;
  colors: AppColors;
  onClose: () => void;
  onSaveQuiz: (quiz: Quiz) => Promise<void>;
  onSaveQuizzesBatch?: (quizzes: Quiz[], deleteOriginalId?: string) => Promise<void>;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

type BuilderStep = 1 | 2 | 3 | 4;

const WEB_INPUT_CLEAN =
  Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as object) : undefined;

const OPTION_ACCENTS = ['#6366F1', '#0EA5E9', '#F59E0B', '#EC4899'];

const SAMPLE_IMPORT_TEXT = `Câu 1: Thủ đô của Việt Nam là thành phố nào?
A. TP. Hồ Chí Minh
B. Hà Nội
C. Đà Nẵng
D. Hải Phòng

Câu 2: Hệ Mặt Trời có bao nhiêu hành tinh?
A. 7
B. 8
C. 9
D. 10`;

export function QuizBuilderScreen({
  quiz,
  subject,
  colors,
  onClose,
  onSaveQuiz,
  onSaveQuizzesBatch,
  showToast,
}: QuizBuilderScreenProps) {
  const insets = useSafeAreaInsets();
  const { isTablet } = useResponsive();

  const [step, setStep] = useState<BuilderStep>(3);
  const [isDirty, setIsDirty] = useState(false);

  const [title, setTitle] = useState(quiz.title);
  const [description, setDescription] = useState(quiz.description || '');
  const [timeLimitText, setTimeLimitText] = useState(String(quiz.timeLimitMinutes || 30));
  const [defaultMode, setDefaultMode] = useState<'practice' | 'exam'>(quiz.defaultMode);
  const [shuffleQuestions, setShuffleQuestions] = useState(quiz.shuffleQuestions);
  const [shuffleOptions, setShuffleOptions] = useState(quiz.shuffleOptions);

  const [passages, setPassages] = useState<Passage[]>(quiz.passages || []);
  const [groups, setGroups] = useState<QuestionGroup[]>(() =>
    quiz.groups && quiz.groups.length > 0
      ? quiz.groups
      : [{ id: generateId(), name: 'Phần 1', type: 'SINGLE ANSWER' }]
  );
  const [activeGroupId, setActiveGroupId] = useState<string>(groups[0]?.id || '');

  const [questions, setQuestions] = useState<Question[]>(() => {
    if (quiz.questions.length > 0) return quiz.questions;
    return [
      {
        id: generateId(),
        type: 'multiple_choice',
        groupId: groups[0]?.id,
        content: '',
        options: [
          { id: 'A', text: '' },
          { id: 'B', text: '' },
          { id: 'C', text: '' },
          { id: 'D', text: '' },
        ],
        correctOptionId: null,
      },
    ];
  });
  const [activeQuestionId, setActiveQuestionId] = useState<string>(questions[0]?.id || '');
  const [onlyMissingKey, setOnlyMissingKey] = useState(false);
  const [showExtras, setShowExtras] = useState(false);

  const [vocabularies, setVocabularies] = useState<VocabItem[]>(quiz.vocabularies || []);
  const [newVocabTerm, setNewVocabTerm] = useState('');
  const [newVocabMeaning, setNewVocabMeaning] = useState('');
  const [newVocabExample, setNewVocabExample] = useState('');

  // Cross-platform Modals
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importTab, setImportTab] = useState<'text' | 'ocr' | 'ai'>('text');
  const [rawImportText, setRawImportText] = useState('');
  const [rawAnswerKey, setRawAnswerKey] = useState('');
  const [isExtractingDoc, setIsExtractingDoc] = useState(false);
  const [autoSplitChunk, setAutoSplitChunk] = useState<number | null>(null);

  // AI Quiz Generator state (Multi-Image + Native PDF + Text)
  const [aiSourceText, setAiSourceText] = useState('');
  const [aiImages, setAiImages] = useState<{ base64: string; mimeType: string; uri: string }[]>([]);
  const [aiPdfDoc, setAiPdfDoc] = useState<AiDocumentAttachment | null>(null);
  const [aiQuestionCount, setAiQuestionCount] = useState<number>(10);
  const [aiDifficulty, setAiDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [isGeneratingAi, setIsGeneratingAi] = useState(false);

  // Batch AI Auto-Explain Modal state
  const [batchExplainOpen, setBatchExplainOpen] = useState(false);
  const [batchExplainOnlyMissing, setBatchExplainOnlyMissing] = useState(true);
  const [batchExplainRunning, setBatchExplainRunning] = useState(false);
  const [batchExplainProgress, setBatchExplainProgress] = useState({ done: 0, total: 0 });
  const batchAbortRef = useRef(false);

  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const [standaloneKey, setStandaloneKey] = useState('');

  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');

  const [exitConfirmOpen, setExitConfirmOpen] = useState(false);

  const markDirty = () => {
    if (!isDirty) setIsDirty(true);
  };

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (importModalOpen) setImportModalOpen(false);
        else if (keyModalOpen) setKeyModalOpen(false);
        else if (groupModalOpen) setGroupModalOpen(false);
        else if (exitConfirmOpen) setExitConfirmOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [importModalOpen, keyModalOpen, groupModalOpen, exitConfirmOpen]);

  const filteredQuestions = useMemo(() => {
    return questions.filter(q => {
      if (onlyMissingKey && isQuestionReady(q)) return false;
      return true;
    });
  }, [questions, onlyMissingKey]);

  const currentQuestion = useMemo(() => {
    return (
      questions.find(q => q.id === activeQuestionId) ||
      filteredQuestions[0] ||
      questions[0]
    );
  }, [questions, activeQuestionId, filteredQuestions]);

  const currentIndex = currentQuestion
    ? questions.findIndex(q => q.id === currentQuestion.id)
    : 0;

  const missingCount = useMemo(
    () => questions.filter(q => !isQuestionReady(q)).length,
    [questions]
  );

  const readyCount = questions.length - missingCount;

  const previewImportCount = useMemo(() => {
    if (!rawImportText.trim()) return 0;
    return parseSmartQuestions(rawImportText, activeGroupId || groups[0]?.id).length;
  }, [rawImportText, activeGroupId, groups]);

  // Auto-open extras if current question already has explanation or tags
  useEffect(() => {
    if (
      currentQuestion &&
      (Boolean(currentQuestion.explanation?.trim()) ||
        Boolean(currentQuestion.tags && currentQuestion.tags.length > 0))
    ) {
      setShowExtras(true);
    }
  }, [currentQuestion?.id]);

  const updateCurrentQuestion = (patch: Partial<Question>) => {
    if (!currentQuestion) return;
    markDirty();
    setQuestions(prev => prev.map(q => (q.id === currentQuestion.id ? { ...q, ...patch } : q)));
  };

  const handleAddQuestion = (qType: QuestionType = 'multiple_choice') => {
    haptics.playSelect();
    markDirty();
    const newQ: Question = {
      id: generateId(),
      type: qType,
      groupId: activeGroupId || groups[0]?.id,
      content: '',
      options:
        qType === 'true_false'
          ? [
              { id: 'TRUE', text: 'True' },
              { id: 'FALSE', text: 'False' },
              { id: 'NOT GIVEN', text: 'Not Given' },
            ]
          : qType === 'multiple_choice'
          ? [
              { id: 'A', text: '' },
              { id: 'B', text: '' },
              { id: 'C', text: '' },
              { id: 'D', text: '' },
            ]
          : [],
      correctOptionId: null,
      blankAnswers: qType === 'fill_blank' ? [''] : undefined,
      matchingPairs:
        qType === 'matching'
          ? [
              { id: generateId(), left: '', right: '' },
              { id: generateId(), left: '', right: '' },
            ]
          : undefined,
    };
    setQuestions(prev => [...prev, newQ]);
    setActiveQuestionId(newQ.id);
    setShowExtras(false);
  };

  const handleChangeQuestionType = (nextType: QuestionType) => {
    if (!currentQuestion) return;
    haptics.playSelect();
    if (nextType === 'multiple_choice') {
      updateCurrentQuestion({
        type: nextType,
        options:
          currentQuestion.options.length === 4
            ? currentQuestion.options
            : [
                { id: 'A', text: '' },
                { id: 'B', text: '' },
                { id: 'C', text: '' },
                { id: 'D', text: '' },
              ],
        correctOptionId: null,
      });
    } else if (nextType === 'true_false') {
      updateCurrentQuestion({
        type: nextType,
        options: [
          { id: 'TRUE', text: 'True' },
          { id: 'FALSE', text: 'False' },
          { id: 'NOT GIVEN', text: 'Not Given' },
        ],
        correctOptionId: null,
      });
    } else if (nextType === 'fill_blank') {
      updateCurrentQuestion({
        type: nextType,
        options: [],
        correctOptionId: null,
        blankAnswers: currentQuestion.blankAnswers?.length ? currentQuestion.blankAnswers : [''],
      });
    } else if (nextType === 'matching') {
      updateCurrentQuestion({
        type: nextType,
        options: [],
        correctOptionId: null,
        matchingPairs:
          currentQuestion.matchingPairs?.length
            ? currentQuestion.matchingPairs
            : [
                { id: generateId(), left: '', right: '' },
                { id: generateId(), left: '', right: '' },
              ],
      });
    }
  };

  const handleDeleteCurrentQuestion = () => {
    if (!currentQuestion) return;
    if (questions.length <= 1) {
      showToast('Bộ đề cần ít nhất 1 câu hỏi', 'error');
      return;
    }
    markDirty();
    const idx = questions.findIndex(q => q.id === currentQuestion.id);
    const nextList = questions.filter(q => q.id !== currentQuestion.id);
    setQuestions(nextList);
    setActiveQuestionId(nextList[Math.max(0, idx - 1)].id);
    haptics.playSelect();
  };

  const handlePickQuestionImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showToast('Cần cấp quyền Thư viện ảnh', 'error');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.75,
      base64: true,
    });
    if (res.canceled || !res.assets[0]) return;
    const asset = res.assets[0];
    const dataUri = asset.base64
      ? `data:${asset.mimeType || 'image/jpeg'};base64,${asset.base64}`
      : asset.uri;
    updateCurrentQuestion({ imageUrl: dataUri });
    haptics.playCorrect();
  };

  const handlePickDocumentFile = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: [
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'application/pdf',
          'text/plain',
        ],
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets[0]) return;
      const asset = res.assets[0];
      setIsExtractingDoc(true);
      const result = await extractTextFromDocument(asset.uri, asset.name, asset.mimeType);
      setIsExtractingDoc(false);

      if (result.warning) {
        showToast(result.warning, 'error');
        return;
      }
      if (!result.text.trim()) {
        showToast('Không đọc được nội dung chữ trong file này', 'error');
        return;
      }

      setRawImportText(prev => (prev.trim() ? `${prev}\n\n${result.text}` : result.text));
      const cleanName = asset.name.replace(/\.(docx|pdf|txt)$/i, '').trim();
      if (cleanName && title.startsWith('Bộ đề mới')) {
        setTitle(cleanName);
        markDirty();
      }
      const detected = parseSmartQuestions(result.text, activeGroupId || groups[0]?.id).length;
      haptics.playCorrect();
      showToast(
        detected > 0
          ? `Đã trích xuất ${detected} câu hỏi từ "${asset.name}"!`
          : `Đã đọc văn bản từ "${asset.name}" — kiểm tra lại định dạng trước khi nhập`
      );
    } catch {
      setIsExtractingDoc(false);
      showToast('Không thể đọc file Word / PDF này', 'error');
    }
  };

  const handlePickAiDocument = async () => {
    try {
      const res = await DocumentPicker.getDocumentAsync({
        type: [
          'application/pdf',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'text/plain',
        ],
        copyToCacheDirectory: true,
      });
      if (res.canceled || !res.assets[0]) return;
      const asset = res.assets[0];
      const lowerName = (asset.name || '').toLowerCase();
      setIsExtractingDoc(true);

      // Native PDF Multimodal: attach raw PDF directly so Gemini reads scanned pages, tables & formulas!
      if (lowerName.endsWith('.pdf') || (asset.mimeType || '').includes('pdf')) {
        const base64 = await readFileAsBase64(asset.uri);
        setIsExtractingDoc(false);
        setAiPdfDoc({
          base64,
          mimeType: 'application/pdf',
          name: asset.name || 'tai-lieu.pdf',
        });
        const cleanName = asset.name.replace(/\.pdf$/i, '').trim();
        if (cleanName && title.startsWith('Bộ đề mới')) {
          setTitle(cleanName);
          markDirty();
        }
        haptics.playCorrect();
        showToast(`Đã đính kèm PDF gốc "${asset.name}" cho Gemini đọc trực tiếp!`);
        return;
      }

      const result = await extractTextFromDocument(asset.uri, asset.name, asset.mimeType);
      setIsExtractingDoc(false);
      if (result.warning) {
        showToast(result.warning, 'error');
        return;
      }
      if (!result.text.trim()) {
        showToast('Không đọc được nội dung chữ trong file này', 'error');
        return;
      }
      setAiSourceText(prev => (prev.trim() ? `${prev}\n\n${result.text}` : result.text));
      const cleanName = asset.name.replace(/\.(docx|pdf|txt)$/i, '').trim();
      if (cleanName && title.startsWith('Bộ đề mới')) {
        setTitle(cleanName);
        markDirty();
      }
      haptics.playCorrect();
      showToast(`Đã nạp tài liệu "${asset.name}" cho AI!`);
    } catch {
      setIsExtractingDoc(false);
      showToast('Không thể đọc file tài liệu này', 'error');
    }
  };

  const handlePickAiSlideImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showToast('Cần cấp quyền Thư viện ảnh để chọn slide/trang sách', 'error');
      return;
    }
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.76,
      base64: true,
      allowsMultipleSelection: true,
      selectionLimit: 5,
    });
    if (res.canceled || !res.assets?.length) return;
    const valid = res.assets
      .filter(a => Boolean(a.base64))
      .map(a => ({
        base64: a.base64!,
        mimeType: a.mimeType || 'image/jpeg',
        uri: a.uri,
      }));
    if (valid.length === 0) {
      showToast('Không đọc được dữ liệu ảnh — hãy thử ảnh khác.', 'error');
      return;
    }
    setAiImages(prev => [...prev, ...valid].slice(0, 5));
    haptics.playCorrect();
    showToast(`Đã đính kèm ${valid.length} ảnh slide (tối đa 5 ảnh)!`);
  };

  const handleGenerateQuestionsWithAi = async () => {
    if (!aiSourceText.trim() && aiImages.length === 0 && !aiPdfDoc) {
      showToast('Hãy dán ghi chú, đính kèm PDF/Word hoặc chọn ảnh slide cho AI!', 'error');
      return;
    }
    setIsGeneratingAi(true);
    try {
      const generated = await geminiAiService.generateQuestions({
        sourceText: aiSourceText,
        images: aiImages.map(({ base64, mimeType }) => ({ base64, mimeType })),
        document: aiPdfDoc,
        count: aiQuestionCount,
        difficulty: aiDifficulty,
        subjectName: subject?.name,
        groupId: activeGroupId || groups[0]?.id,
      });

      const isSingleEmptyPlaceholder =
        questions.length === 1 && !questions[0].content.trim();
      const nextList = isSingleEmptyPlaceholder ? generated : [...questions, ...generated];
      setQuestions(nextList);
      setActiveQuestionId(generated[0].id);
      markDirty();
      setImportModalOpen(false);
      setAiSourceText('');
      setAiImages([]);
      setAiPdfDoc(null);
      haptics.playCorrect();
      showToast(`AI Gemini đã tạo xong ${generated.length} câu hỏi kèm đáp án & giải thích!`);
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Lỗi khi tạo đề bằng AI', 'error');
      haptics.playWrong();
    } finally {
      setIsGeneratingAi(false);
    }
  };

  const missingExplanationCount = useMemo(
    () => questions.filter(q => q.content.trim() && !(q.explanation || '').trim()).length,
    [questions]
  );

  const handleRunBatchAutoExplain = async () => {
    const targets = questions.filter(q => {
      if (!q.content.trim()) return false;
      return batchExplainOnlyMissing ? !(q.explanation || '').trim() : true;
    });
    if (targets.length === 0) {
      showToast('Tất cả câu hỏi hợp lệ đều đã có lời giải thích!', 'success');
      return;
    }
    batchAbortRef.current = false;
    setBatchExplainRunning(true);
    setBatchExplainProgress({ done: 0, total: targets.length });
    try {
      const map = await geminiAiService.batchExplainQuestions({
        questions: targets,
        subjectName: subject?.name || title,
        onProgress: (done, total) => setBatchExplainProgress({ done, total }),
        shouldAbort: () => batchAbortRef.current,
      });
      const updatedCount = Object.keys(map).length;
      if (updatedCount > 0) {
        setQuestions(prev =>
          prev.map(q => (map[q.id] ? { ...q, explanation: map[q.id] } : q))
        );
        markDirty();
        haptics.playCorrect();
        showToast(
          batchAbortRef.current
            ? `Đã dừng sớm — lưu được ${updatedCount} lời giải thích!`
            : `Đã điền lời giải thích AI cho ${updatedCount} câu hỏi (dùng 100% offline)!`
        );
        setBatchExplainOpen(false);
      } else if (!batchAbortRef.current) {
        showToast('AI không trả về lời giải thích nào. Hãy thử lại.', 'error');
      }
    } catch (err: unknown) {
      showToast(err instanceof Error ? err.message : 'Lỗi khi giải thích hàng loạt', 'error');
      haptics.playWrong();
    } finally {
      setBatchExplainRunning(false);
    }
  };

  const handleExecuteSmartImport = async () => {
    const parsed = parseSmartQuestions(rawImportText, activeGroupId || groups[0]?.id);
    if (parsed.length === 0) {
      showToast(
        'Không nhận diện được câu hỏi nào! Kiểm tra định dạng A. B. C. D. hoặc [<$>]',
        'error'
      );
      return;
    }

    if (rawAnswerKey.trim()) {
      const keyMap = parseAnswerKeyString(rawAnswerKey, parsed.length);
      parsed.forEach((q, idx) => {
        if (keyMap[idx] && (q.type || 'multiple_choice') === 'multiple_choice') {
          q.correctOptionId = keyMap[idx];
        }
      });
    }

    // Auto-split into multiple quizzes if requested for long exam banks
    if (autoSplitChunk && parsed.length > autoSplitChunk && onSaveQuizzesBatch) {
      const baseTitle = title.trim() || subject?.name || 'Bộ đề ôn tập';
      const totalParts = Math.ceil(parsed.length / autoSplitChunk);
      const now = Date.now();
      const splitQuizzes: Quiz[] = [];

      for (let i = 0; i < totalParts; i++) {
        const start = i * autoSplitChunk;
        const slice = parsed.slice(start, start + autoSplitChunk);
        const end = start + slice.length;
        splitQuizzes.push({
          id: generateId(),
          subjectId: quiz.subjectId,
          title: `${baseTitle} — Phần ${i + 1}/${totalParts} (Câu ${start + 1}–${end})`,
          description: description.trim(),
          timeLimitMinutes: Math.max(10, Math.ceil(slice.length * 0.8)),
          defaultMode,
          shuffleQuestions,
          shuffleOptions,
          passages,
          groups,
          vocabularies: i === 0 ? vocabularies : [],
          questions: slice,
          createdAt: now + i,
          updatedAt: now + i,
        });
      }

      await onSaveQuizzesBatch(splitQuizzes);
      setRawImportText('');
      setRawAnswerKey('');
      setAutoSplitChunk(null);
      setImportModalOpen(false);
      haptics.playCorrect();
      showToast(`Đã tự động tách thành ${totalParts} bộ đề (${parsed.length} câu)!`);
      onClose();
      return;
    }

    markDirty();
    const shouldReplaceEmpty = questions.length === 1 && !questions[0].content.trim();
    const merged = shouldReplaceEmpty ? parsed : [...questions, ...parsed];
    setQuestions(merged);
    setActiveQuestionId(parsed[0].id);
    setRawImportText('');
    setRawAnswerKey('');
    setAutoSplitChunk(null);
    setImportModalOpen(false);
    haptics.playCorrect();
    showToast(`Đã nhập thành công ${parsed.length} câu hỏi!`);
  };

  const handleApplyStandaloneKey = () => {
    const keyMap = parseAnswerKeyString(standaloneKey, questions.length);
    const appliedCount = Object.keys(keyMap).length;
    if (appliedCount === 0) {
      showToast('Không tìm thấy đáp án hợp lệ (VD: 1A 2B 3C hoặc ABCD...)', 'error');
      return;
    }

    markDirty();
    setQuestions(prev =>
      prev.map((q, idx) => {
        const ans = keyMap[idx];
        if (ans && (q.type || 'multiple_choice') === 'multiple_choice') {
          return { ...q, correctOptionId: ans };
        }
        return q;
      })
    );
    setStandaloneKey('');
    setKeyModalOpen(false);
    haptics.playCorrect();
    showToast(`Đã gán tự động ${appliedCount} đáp án đúng!`);
  };

  const handleAddGroup = () => {
    const trimmed = newGroupName.trim();
    if (!trimmed) return;
    markDirty();
    const g: QuestionGroup = { id: generateId(), name: trimmed, type: 'CUSTOM' };
    setGroups(prev => [...prev, g]);
    setActiveGroupId(g.id);
    setNewGroupName('');
    setGroupModalOpen(false);
    haptics.playCorrect();
  };

  const handleSaveAll = async () => {
    const trimmedTitle = title.trim() || 'Bộ đề không tên';
    const cleanedQuestions = questions.filter(q => q.content.trim().length > 0);
    if (cleanedQuestions.length === 0) {
      showToast('Hãy nhập nội dung cho ít nhất 1 câu hỏi', 'error');
      return;
    }
    const updated: Quiz = {
      ...quiz,
      title: trimmedTitle,
      description: description.trim(),
      timeLimitMinutes: Math.max(1, parseInt(timeLimitText, 10) || 30),
      defaultMode,
      shuffleQuestions,
      shuffleOptions,
      passages,
      groups,
      vocabularies,
      questions: cleanedQuestions,
      updatedAt: Date.now(),
    };
    await onSaveQuiz(updated);
    setExitConfirmOpen(false);
    haptics.playCorrect();
    showToast(`Đã lưu "${trimmedTitle}" (${cleanedQuestions.length} câu)`);
    onClose();
  };

  const handlePressExit = () => {
    haptics.playSlide();
    if (!isDirty) {
      onClose();
      return;
    }
    setExitConfirmOpen(true);
  };

  const webModalBlur: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(10px) saturate(135%)',
          WebkitBackdropFilter: 'blur(10px) saturate(135%)',
        } as unknown as ViewStyle)
      : undefined;

  const modalBackdropColor =
    Platform.OS === 'web'
      ? hexToRgba(colors.bg, colors.isDark ? 0.40 : 0.26)
      : hexToRgba(colors.bg, colors.isDark ? 0.26 : 0.16);

  const stepItems: { id: BuilderStep; label: string; badge?: number }[] = [
    { id: 3, label: 'Câu hỏi', badge: questions.length },
    { id: 1, label: 'Cài đặt đề' },
    { id: 2, label: 'Đoạn văn', badge: passages.length > 0 ? passages.length : undefined },
  ];

  const renderTopTabs = () => (
    <View style={[styles.topSegmentTrack, { backgroundColor: colors.card }]}>
      {stepItems.map(tab => {
        const active = step === tab.id;
        return (
          <HoverPillButton
            key={tab.id}
            colors={colors}
            variant={active ? 'primary' : 'ghost'}
            onPress={() => setStep(tab.id)}
            style={!isTablet ? { flex: 1 } : undefined}
            contentStyle={styles.topSegmentPill}
          >
            <Text
              style={{
                fontSize: 12.5,
                fontWeight: '600',
                color: active ? '#FFFFFF' : colors.textSecondary,
              }}
              numberOfLines={1}
            >
              {tab.label}
              {tab.badge !== undefined ? ` · ${tab.badge}` : ''}
            </Text>
          </HoverPillButton>
        );
      })}
    </View>
  );

  // Keynote-style Visual Slide Deck Sidebar
  const renderSlideDeckRail = () => (
    <View
      style={[
        styles.deckRail,
        {
          backgroundColor: colors.sidebarBg,
          width: isTablet ? 254 : '100%',
        },
      ]}
    >
      {/* Rail Header */}
      <View style={styles.deckHeader}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
          <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
            Câu hỏi
          </Text>
          <View style={[styles.tinyCount, { backgroundColor: colors.cardAlt }]}>
            <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textSecondary }}>
              {readyCount}/{questions.length}
            </Text>
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
          {missingCount > 0 && (
            <HoverPillButton
              colors={colors}
              variant="subtle"
              onPress={() => setOnlyMissingKey(v => !v)}
              contentStyle={[
                styles.deckMiniPill,
                onlyMissingKey && { backgroundColor: colors.warningSoft },
              ]}
            >
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: '600',
                  color: onlyMissingKey ? colors.warning : colors.textMuted,
                }}
              >
                Thiếu {missingCount}
              </Text>
            </HoverPillButton>
          )}
          <HoverPillButton
            colors={colors}
            variant="subtle"
            onPress={() => setBatchExplainOpen(true)}
            contentStyle={[styles.deckIconBtn, { backgroundColor: colors.primarySoft }]}
          >
            <Ionicons name="sparkles-outline" size={14} color={colors.primary} />
          </HoverPillButton>
          <HoverPillButton
            colors={colors}
            variant="subtle"
            onPress={() => setKeyModalOpen(true)}
            contentStyle={styles.deckIconBtn}
          >
            <Ionicons name="key-outline" size={14} color={colors.success} />
          </HoverPillButton>
          <HoverPillButton
            colors={colors}
            variant="subtle"
            onPress={() => setGroupModalOpen(true)}
            contentStyle={styles.deckIconBtn}
          >
            <Ionicons name="folder-outline" size={14} color={colors.textSecondary} />
          </HoverPillButton>
        </View>
      </View>

      {/* Slide Cards */}
      <ScrollView
        horizontal={!isTablet}
        showsHorizontalScrollIndicator={false}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, padding: 12, paddingTop: 6 }}
        style={isTablet ? { flex: 1 } : undefined}
      >
        {filteredQuestions.map(q => {
          const globalIdx = questions.findIndex(x => x.id === q.id);
          const ready = isQuestionReady(q);
          const active = currentQuestion?.id === q.id;
          const numStr = String(globalIdx + 1).padStart(2, '0');

          if (!isTablet) {
            return (
              <Pressable
                key={q.id}
                onPress={() => {
                  haptics.playSelect();
                  setActiveQuestionId(q.id);
                }}
                style={[
                  styles.mobileSlidePill,
                  {
                    backgroundColor: active ? colors.primary : colors.card,
                  },
                ]}
              >
                <View
                  style={[
                    styles.miniStatusDot,
                    {
                      backgroundColor: active
                        ? '#FFFFFF'
                        : ready
                        ? colors.success
                        : colors.warning,
                    },
                  ]}
                />
                <Text
                  style={{
                    fontSize: 12.5,
                    fontWeight: '600',
                    color: active ? '#FFFFFF' : colors.text,
                  }}
                >
                  {globalIdx + 1}
                </Text>
              </Pressable>
            );
          }

          return (
            <Pressable
              key={q.id}
              onPress={() => {
                haptics.playSelect();
                setActiveQuestionId(q.id);
              }}
              style={state => {
                const hovered = Boolean((state as { hovered?: boolean }).hovered);
                return [
                  styles.slideThumbCard,
                  {
                    backgroundColor: active
                      ? hexToRgba(colors.primary, colors.isDark ? 0.18 : 0.12)
                      : hovered
                      ? colors.cardAlt
                      : colors.card,
                    borderWidth: active ? 1.5 : 0,
                    borderColor: active ? colors.primary : 'transparent',
                  },
                  Platform.OS === 'web'
                    ? ({
                        cursor: 'pointer',
                        transition: 'all 150ms ease',
                      } as unknown as ViewStyle)
                    : undefined,
                ];
              }}
            >
              <View style={styles.spaceBetween}>
                <Text
                  style={{
                    fontSize: 11,
                    fontWeight: '700',
                    color: active ? colors.primary : colors.textMuted,
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  CÂU {numStr}
                </Text>
                <View
                  style={[
                    styles.slideAnswerTag,
                    {
                      backgroundColor: ready ? colors.successSoft : colors.warningSoft,
                    },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 10,
                      fontWeight: '700',
                      color: ready ? colors.success : colors.warning,
                    }}
                  >
                    {ready
                      ? q.correctOptionId || '✓'
                      : 'Thiếu Đ/A'}
                  </Text>
                </View>
              </View>

              <Text
                numberOfLines={2}
                style={{
                  fontSize: 12.5,
                  fontWeight: active ? '600' : '400',
                  color: q.content.trim() ? colors.text : colors.textMuted,
                  lineHeight: 17,
                }}
              >
                {q.content.trim() || 'Chạm để nhập nội dung câu hỏi...'}
              </Text>
            </Pressable>
          );
        })}

        {!isTablet && (
          <HoverPillButton
            colors={colors}
            variant="subtle"
            onPress={() => handleAddQuestion('multiple_choice')}
            contentStyle={[styles.mobileSlidePill, { backgroundColor: colors.primarySoft }]}
          >
            <Ionicons name="add" size={16} color={colors.primary} />
          </HoverPillButton>
        )}
      </ScrollView>

      {/* Bottom Sticky Add Question Button */}
      {isTablet && (
        <View style={styles.deckFooter}>
          <HoverPillButton
            colors={colors}
            variant="primary"
            onPress={() => handleAddQuestion('multiple_choice')}
            contentStyle={{ gap: 6, height: 40 }}
          >
            <Ionicons name="add" size={17} color="#FFFFFF" />
            <Text style={{ fontSize: 13, fontWeight: '600', color: '#FFFFFF' }}>
              Thêm câu hỏi
            </Text>
          </HoverPillButton>
        </View>
      )}
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.bg, paddingTop: insets.top }]}>
      {/* Clean 3-Zone Floating Studio Header */}
      <View style={styles.topBarWrap}>
        <View style={styles.topBarInner}>
          {/* Left: Working Rounded Close + Inline Editable Quiz Title */}
          <View style={styles.topLeft}>
            <HoverPillButton
              colors={colors}
              variant="glass"
              onPress={handlePressExit}
              contentStyle={styles.closeBtnCircle}
            >
              <Ionicons name="close" size={18} color={colors.text} />
            </HoverPillButton>

            <View style={{ flex: 1, minWidth: 0 }}>
              <TextInput
                value={title}
                onChangeText={t => {
                  markDirty();
                  setTitle(t);
                }}
                placeholder="Tên bộ đề..."
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.inlineTitleInput,
                  { color: colors.text },
                  WEB_INPUT_CLEAN,
                ]}
              />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                {subject && (
                  <View
                    style={[
                      styles.miniStatusDot,
                      { backgroundColor: subject.color || colors.primary },
                    ]}
                  />
                )}
                <Text style={{ fontSize: 11.5, color: colors.textMuted }} numberOfLines={1}>
                  {subject?.name || 'Trình soạn đề'}
                  {isDirty ? ' · Chưa lưu' : ' · Đã đồng bộ'}
                </Text>
              </View>
            </View>
          </View>

          {/* Center: Clean Pill Tabs (iPad / Web) */}
          {isTablet && <View style={styles.topCenter}>{renderTopTabs()}</View>}

          {/* Right: Import/OCR + Primary Save */}
          <View style={styles.topRight}>
            <HoverPillButton
              colors={colors}
              variant="glass"
              onPress={() => setImportModalOpen(true)}
              contentStyle={styles.importPillBtn}
            >
              <Ionicons name="sparkles-outline" size={15} color={colors.primary} />
              <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
                Import / OCR
              </Text>
            </HoverPillButton>

            <HoverPillButton
              colors={colors}
              variant="primary"
              onPress={handleSaveAll}
              contentStyle={styles.savePillBtn}
            >
              <Ionicons name="checkmark" size={16} color="#FFFFFF" />
              <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '600' }}>Lưu đề</Text>
            </HoverPillButton>
          </View>
        </View>

        {!isTablet && (
          <View style={{ paddingHorizontal: 16, paddingBottom: 10 }}>{renderTopTabs()}</View>
        )}
      </View>

      {/* STEP 3: Visual Question Studio (Default) */}
      {step === 3 && (
        <View
          style={[
            styles.studioShell,
            {
              flexDirection: isTablet ? 'row' : 'column',
              paddingHorizontal: isTablet ? 24 : 14,
              paddingBottom: isTablet ? Math.max(insets.bottom + 16, 20) : 0,
            },
          ]}
        >
          {renderSlideDeckRail()}

          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={[
              styles.canvasScroll,
              { paddingBottom: insets.bottom + 44 },
            ]}
            showsVerticalScrollIndicator={false}
          >
            {currentQuestion && (
              <View style={styles.canvasColumn}>
                {/* HERO QUESTION PROMPT STAGE */}
                <SpotlightCard
                  colors={colors}
                  accentColor={subject?.color || colors.primary}
                  ambientCorner
                  hoverLift={false}
                  contentStyle={styles.promptStageCard}
                >
                  {/* Clean Micro-Header inside the Prompt Stage */}
                  <View style={styles.promptTopBar}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <View style={[styles.slideNumBadge, { backgroundColor: colors.primarySoft }]}>
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: '700',
                            color: colors.primary,
                            fontVariant: ['tabular-nums'],
                          }}
                        >
                          Câu {currentIndex + 1} / {questions.length}
                        </Text>
                      </View>

                      {/* Clean Inline Type Selector */}
                      <View style={[styles.typeSegment, { backgroundColor: colors.cardAlt }]}>
                        {[
                          { id: 'multiple_choice' as QuestionType, label: 'Trắc nghiệm' },
                          { id: 'true_false' as QuestionType, label: 'Đúng/Sai' },
                          { id: 'fill_blank' as QuestionType, label: 'Điền khuyết' },
                          { id: 'matching' as QuestionType, label: 'Nối cặp' },
                        ].map(t => {
                          const active = (currentQuestion.type || 'multiple_choice') === t.id;
                          return (
                            <Pressable
                              key={t.id}
                              onPress={() => handleChangeQuestionType(t.id)}
                              style={[
                                styles.typeTabBtn,
                                active && { backgroundColor: colors.card },
                                Platform.OS === 'web'
                                  ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                                  : undefined,
                              ]}
                            >
                              <Text
                                style={{
                                  fontSize: 12,
                                  fontWeight: active ? '600' : '500',
                                  color: active ? colors.text : colors.textMuted,
                                }}
                              >
                                {t.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>

                    {/* Minimal Utility Icons (Image, Prev/Next, Delete) */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <HoverPillButton
                        colors={colors}
                        variant="subtle"
                        onPress={handlePickQuestionImage}
                        contentStyle={styles.stageIconBtn}
                      >
                        <Ionicons
                          name="image-outline"
                          size={16}
                          color={currentQuestion.imageUrl ? colors.primary : colors.textSecondary}
                        />
                      </HoverPillButton>

                      {questions.length > 1 && (
                        <>
                          <HoverPillButton
                            colors={colors}
                            variant="subtle"
                            onPress={() => {
                              const prevIdx = (currentIndex - 1 + questions.length) % questions.length;
                              setActiveQuestionId(questions[prevIdx].id);
                            }}
                            contentStyle={styles.stageIconBtn}
                          >
                            <Ionicons name="chevron-back" size={16} color={colors.textSecondary} />
                          </HoverPillButton>
                          <HoverPillButton
                            colors={colors}
                            variant="subtle"
                            onPress={() => {
                              const nextIdx = (currentIndex + 1) % questions.length;
                              setActiveQuestionId(questions[nextIdx].id);
                            }}
                            contentStyle={styles.stageIconBtn}
                          >
                            <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
                          </HoverPillButton>
                        </>
                      )}

                      <HoverPillButton
                        colors={colors}
                        variant="subtle"
                        onPress={handleDeleteCurrentQuestion}
                        contentStyle={[styles.stageIconBtn, { backgroundColor: colors.dangerSoft }]}
                      >
                        <Ionicons name="trash-outline" size={15} color={colors.danger} />
                      </HoverPillButton>
                    </View>
                  </View>

                  {/* Editorial Large Question Prompt Input */}
                  <TextInput
                    value={currentQuestion.content}
                    onChangeText={content => updateCurrentQuestion({ content })}
                    multiline
                    placeholder="Nhập nội dung câu hỏi tại đây..."
                    placeholderTextColor={colors.textMuted}
                    style={[
                      styles.heroPromptInput,
                      { color: colors.text },
                      WEB_INPUT_CLEAN,
                    ]}
                  />

                  {/* Live Math Preview if LaTeX detected */}
                  {currentQuestion.content.includes('$') && (
                    <View style={[styles.mathPreviewBar, { backgroundColor: colors.cardAlt }]}>
                      <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textMuted }}>
                        Xem trước công thức
                      </Text>
                      <MathText
                        text={currentQuestion.content}
                        colors={colors}
                        style={{ fontSize: 15, color: colors.text }}
                      />
                    </View>
                  )}

                  {/* Attached Image Preview */}
                  {currentQuestion.imageUrl && (
                    <View style={styles.imgPreviewWrap}>
                      <Image
                        source={{ uri: currentQuestion.imageUrl }}
                        style={styles.questionImgPreview}
                        resizeMode="contain"
                      />
                      <HoverPillButton
                        colors={colors}
                        variant="glass"
                        onPress={() => updateCurrentQuestion({ imageUrl: undefined })}
                        style={styles.removeImgFloat}
                        contentStyle={{ paddingHorizontal: 10, height: 28, gap: 4 }}
                      >
                        <Ionicons name="close" size={13} color={colors.danger} />
                        <Text style={{ fontSize: 11.5, fontWeight: '600', color: colors.danger }}>
                          Gỡ ảnh
                        </Text>
                      </HoverPillButton>
                    </View>
                  )}

                  {/* Optional Passage Selector Pill if passages exist */}
                  {passages.length > 0 && (
                    <View style={styles.passageInlineRow}>
                      <Ionicons name="book-outline" size={14} color={colors.textMuted} />
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                        <HoverPillButton
                          colors={colors}
                          variant={!currentQuestion.passageId ? 'primary' : 'subtle'}
                          onPress={() => updateCurrentQuestion({ passageId: undefined })}
                          contentStyle={styles.miniChip}
                        >
                          <Text
                            style={{
                              fontSize: 11.5,
                              fontWeight: '600',
                              color: !currentQuestion.passageId ? '#FFFFFF' : colors.textSecondary,
                            }}
                          >
                            Không gắn đoạn văn
                          </Text>
                        </HoverPillButton>
                        {passages.map(p => {
                          const active = currentQuestion.passageId === p.id;
                          return (
                            <HoverPillButton
                              key={p.id}
                              colors={colors}
                              variant={active ? 'primary' : 'subtle'}
                              onPress={() => updateCurrentQuestion({ passageId: p.id })}
                              contentStyle={styles.miniChip}
                            >
                              <Text
                                style={{
                                  fontSize: 11.5,
                                  fontWeight: '600',
                                  color: active ? '#FFFFFF' : colors.textSecondary,
                                }}
                              >
                                {p.title}
                              </Text>
                            </HoverPillButton>
                          );
                        })}
                      </ScrollView>
                    </View>
                  )}
                </SpotlightCard>

                {/* 2x2 BENTO ANSWER OPTION CARDS (Multiple Choice) */}
                {(currentQuestion.type || 'multiple_choice') === 'multiple_choice' && (
                  <View style={{ gap: 10 }}>
                    <View style={styles.spaceBetween}>
                      <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.textSecondary }}>
                        Các phương án trả lời
                      </Text>
                      <Text style={{ fontSize: 12, color: colors.textMuted }}>
                        Chạm nút tròn góc thẻ để chọn đáp án đúng
                      </Text>
                    </View>

                    <View
                      style={[
                        styles.optionsBentoGrid,
                        isTablet && { flexDirection: 'row', flexWrap: 'wrap' },
                      ]}
                    >
                      {currentQuestion.options.map((opt, idx) => {
                        const isCorrect = currentQuestion.correctOptionId === opt.id;
                        const optAccent = isCorrect
                          ? colors.success
                          : OPTION_ACCENTS[idx % OPTION_ACCENTS.length];

                        return (
                          <SpotlightCard
                            key={opt.id}
                            colors={colors}
                            accentColor={optAccent}
                            ambientCorner
                            hoverLift={false}
                            borderRadius={20}
                            style={{ width: isTablet ? '48.9%' : '100%' }}
                            contentStyle={[
                              styles.optionBentoCard,
                              isCorrect && {
                                backgroundColor: hexToRgba(
                                  colors.success,
                                  colors.isDark ? 0.14 : 0.10
                                ),
                                borderWidth: 1.5,
                                borderColor: colors.success,
                              },
                            ]}
                          >
                            <View style={styles.spaceBetween}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                <View
                                  style={[
                                    styles.optionLetterBadge,
                                    {
                                      backgroundColor: isCorrect
                                        ? colors.success
                                        : hexToRgba(optAccent, colors.isDark ? 0.2 : 0.14),
                                    },
                                  ]}
                                >
                                  <Text
                                    style={{
                                      fontSize: 13,
                                      fontWeight: '700',
                                      color: isCorrect ? '#FFFFFF' : optAccent,
                                    }}
                                  >
                                    {opt.id}
                                  </Text>
                                </View>
                                {isCorrect && (
                                  <Text style={{ fontSize: 12, fontWeight: '600', color: colors.success }}>
                                    Đáp án đúng
                                  </Text>
                                )}
                              </View>

                              <HoverPillButton
                                colors={colors}
                                variant={isCorrect ? 'primary' : 'subtle'}
                                onPress={() => updateCurrentQuestion({ correctOptionId: opt.id })}
                                contentStyle={[
                                  styles.correctToggleBtn,
                                  isCorrect && { backgroundColor: colors.success },
                                ]}
                              >
                                <Ionicons
                                  name={isCorrect ? 'checkmark' : 'ellipse-outline'}
                                  size={14}
                                  color={isCorrect ? '#FFFFFF' : colors.textMuted}
                                />
                                {!isCorrect && (
                                  <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textMuted }}>
                                    Chọn đúng
                                  </Text>
                                )}
                              </HoverPillButton>
                            </View>

                            <TextInput
                              value={opt.text}
                              onChangeText={txt => {
                                const nextOpts = currentQuestion.options.map((o, i) =>
                                  i === idx ? { ...o, text: txt } : o
                                );
                                updateCurrentQuestion({ options: nextOpts });
                              }}
                              multiline
                              placeholder={`Nhập phương án ${opt.id}...`}
                              placeholderTextColor={colors.textMuted}
                              style={[
                                styles.optionCardInput,
                                { color: colors.text },
                                WEB_INPUT_CLEAN,
                              ]}
                            />
                          </SpotlightCard>
                        );
                      })}
                    </View>
                  </View>
                )}

                {/* TRUE / FALSE / NOT GIVEN */}
                {currentQuestion.type === 'true_false' && (
                  <View style={{ gap: 10 }}>
                    <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.textSecondary }}>
                      Chọn đáp án đúng
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 12 }}>
                      {currentQuestion.options.map(opt => {
                        const isCorrect = currentQuestion.correctOptionId === opt.id;
                        return (
                          <SpotlightCard
                            key={opt.id}
                            colors={colors}
                            accentColor={isCorrect ? colors.success : colors.primary}
                            onPress={() => updateCurrentQuestion({ correctOptionId: opt.id })}
                            borderRadius={18}
                            style={{ flex: 1 }}
                            contentStyle={[
                              styles.tfCard,
                              isCorrect && {
                                backgroundColor: colors.successSoft,
                                borderWidth: 1.5,
                                borderColor: colors.success,
                              },
                            ]}
                          >
                            <Ionicons
                              name={isCorrect ? 'checkmark-circle' : 'ellipse-outline'}
                              size={20}
                              color={isCorrect ? colors.success : colors.textMuted}
                            />
                            <Text
                              style={{
                                fontSize: 14.5,
                                fontWeight: '600',
                                color: isCorrect ? colors.success : colors.text,
                              }}
                            >
                              {opt.text}
                            </Text>
                          </SpotlightCard>
                        );
                      })}
                    </View>
                  </View>
                )}

                {/* FILL BLANK */}
                {currentQuestion.type === 'fill_blank' && (
                  <SpotlightCard
                    colors={colors}
                    accentColor={colors.primary}
                    hoverLift={false}
                    contentStyle={styles.altTypeCard}
                  >
                    <View style={styles.spaceBetween}>
                      <Text style={{ fontSize: 13.5, fontWeight: '600', color: colors.text }}>
                        Đáp án điền khuyết
                      </Text>
                      <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                        Dùng dấu / để chấp nhận nhiều cách viết
                      </Text>
                    </View>
                    {(currentQuestion.blankAnswers || ['']).map((ans, idx) => (
                      <View key={idx} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <TextInput
                          value={ans}
                          onChangeText={val => {
                            const next = [...(currentQuestion.blankAnswers || [''])];
                            next[idx] = val;
                            updateCurrentQuestion({ blankAnswers: next });
                          }}
                          placeholder={`Đáp án chỗ trống #${idx + 1}...`}
                          placeholderTextColor={colors.textMuted}
                          style={[
                            styles.input,
                            { flex: 1, backgroundColor: colors.cardAlt, color: colors.text },
                            WEB_INPUT_CLEAN,
                          ]}
                        />
                        {(currentQuestion.blankAnswers?.length || 0) > 1 && (
                          <HoverPillButton
                            colors={colors}
                            variant="ghost"
                            onPress={() => {
                              const next = (currentQuestion.blankAnswers || []).filter(
                                (_, i) => i !== idx
                              );
                              updateCurrentQuestion({ blankAnswers: next });
                            }}
                            contentStyle={{ width: 32, height: 32 }}
                          >
                            <Ionicons name="close" size={16} color={colors.danger} />
                          </HoverPillButton>
                        )}
                      </View>
                    ))}
                    <HoverPillButton
                      colors={colors}
                      variant="subtle"
                      onPress={() =>
                        updateCurrentQuestion({
                          blankAnswers: [...(currentQuestion.blankAnswers || []), ''],
                        })
                      }
                      style={{ alignSelf: 'flex-start' }}
                      contentStyle={{ gap: 5, paddingHorizontal: 14, height: 34 }}
                    >
                      <Ionicons name="add" size={15} color={colors.primary} />
                      <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.primary }}>
                        Thêm chỗ trống
                      </Text>
                    </HoverPillButton>
                  </SpotlightCard>
                )}

                {/* MATCHING PAIRS */}
                {currentQuestion.type === 'matching' && (
                  <SpotlightCard
                    colors={colors}
                    accentColor={colors.primary}
                    hoverLift={false}
                    contentStyle={styles.altTypeCard}
                  >
                    <Text style={{ fontSize: 13.5, fontWeight: '600', color: colors.text }}>
                      Các cặp nối tương ứng (Trái ↔ Phải)
                    </Text>
                    {(currentQuestion.matchingPairs || []).map((pair, idx) => (
                      <View key={pair.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <TextInput
                          value={pair.left}
                          onChangeText={val => {
                            const next = (currentQuestion.matchingPairs || []).map((p, i) =>
                              i === idx ? { ...p, left: val } : p
                            );
                            updateCurrentQuestion({ matchingPairs: next });
                          }}
                          placeholder={`Vế trái ${idx + 1}`}
                          placeholderTextColor={colors.textMuted}
                          style={[
                            styles.input,
                            { flex: 1, backgroundColor: colors.cardAlt, color: colors.text },
                            WEB_INPUT_CLEAN,
                          ]}
                        />
                        <Ionicons name="swap-horizontal" size={16} color={colors.textMuted} />
                        <TextInput
                          value={pair.right}
                          onChangeText={val => {
                            const next = (currentQuestion.matchingPairs || []).map((p, i) =>
                              i === idx ? { ...p, right: val } : p
                            );
                            updateCurrentQuestion({ matchingPairs: next });
                          }}
                          placeholder={`Vế phải ${idx + 1}`}
                          placeholderTextColor={colors.textMuted}
                          style={[
                            styles.input,
                            { flex: 1, backgroundColor: colors.cardAlt, color: colors.text },
                            WEB_INPUT_CLEAN,
                          ]}
                        />
                      </View>
                    ))}
                    <HoverPillButton
                      colors={colors}
                      variant="subtle"
                      onPress={() =>
                        updateCurrentQuestion({
                          matchingPairs: [
                            ...(currentQuestion.matchingPairs || []),
                            { id: generateId(), left: '', right: '' },
                          ],
                        })
                      }
                      style={{ alignSelf: 'flex-start' }}
                      contentStyle={{ gap: 5, paddingHorizontal: 14, height: 34 }}
                    >
                      <Ionicons name="add" size={15} color={colors.primary} />
                      <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.primary }}>
                        Thêm cặp nối
                      </Text>
                    </HoverPillButton>
                  </SpotlightCard>
                )}

                {/* TIDY COLLAPSIBLE EXTRAS: EXPLANATION & TAGS */}
                <View style={[styles.extrasCard, { backgroundColor: colors.card }]}>
                  <Pressable
                    onPress={() => {
                      haptics.playSelect();
                      setShowExtras(v => !v);
                    }}
                    style={[
                      styles.extrasHeader,
                      Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
                    ]}
                  >
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Ionicons name="bulb-outline" size={16} color={colors.primary} />
                      <Text style={{ fontSize: 13.5, fontWeight: '600', color: colors.text }}>
                        Giải thích & Thẻ phân loại
                      </Text>
                      {(currentQuestion.tags?.length || 0) > 0 && (
                        <View style={[styles.tinyCount, { backgroundColor: colors.primarySoft }]}>
                          <Text style={{ fontSize: 11, fontWeight: '600', color: colors.primary }}>
                            {currentQuestion.tags?.length}
                          </Text>
                        </View>
                      )}
                    </View>
                    <Ionicons
                      name={showExtras ? 'chevron-up' : 'chevron-down'}
                      size={16}
                      color={colors.textMuted}
                    />
                  </Pressable>

                  {showExtras && (
                    <View style={styles.extrasBody}>
                      <TextInput
                        value={currentQuestion.explanation || ''}
                        onChangeText={explanation => updateCurrentQuestion({ explanation })}
                        multiline
                        placeholder="Giải thích ngắn gọn tại sao chọn đáp án đúng..."
                        placeholderTextColor={colors.textMuted}
                        style={[
                          styles.input,
                          {
                            minHeight: 72,
                            textAlignVertical: 'top',
                            backgroundColor: colors.cardAlt,
                            color: colors.text,
                          },
                          WEB_INPUT_CLEAN,
                        ]}
                      />

                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                        {QUICK_TAGS.map(tag => {
                          const active = currentQuestion.tags?.includes(tag);
                          return (
                            <HoverPillButton
                              key={tag}
                              colors={colors}
                              variant={active ? 'primary' : 'subtle'}
                              onPress={() => {
                                const prev = currentQuestion.tags || [];
                                const next = active
                                  ? prev.filter(t => t !== tag)
                                  : [...prev, tag];
                                updateCurrentQuestion({ tags: next });
                              }}
                              contentStyle={styles.miniChip}
                            >
                              <Text
                                style={{
                                  fontSize: 12,
                                  fontWeight: '600',
                                  color: active ? '#FFFFFF' : colors.textSecondary,
                                }}
                              >
                                {tag}
                              </Text>
                            </HoverPillButton>
                          );
                        })}
                      </View>
                    </View>
                  )}
                </View>
              </View>
            )}
          </ScrollView>
        </View>
      )}

      {/* STEP 1: Quiz Info */}
      {step === 1 && (
        <ScrollView
          contentContainerStyle={[
            styles.centeredStepBody,
            { paddingHorizontal: isTablet ? 36 : 16, paddingBottom: insets.bottom + 40 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.formCard, { backgroundColor: colors.card }, softShadow(colors.isDark, 'sm')]}>
            <Text style={[TYPO.title3, { color: colors.text }]}>Cài đặt bộ đề</Text>

            <View style={{ gap: 6 }}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Tên bộ đề</Text>
              <TextInput
                value={title}
                onChangeText={t => {
                  markDirty();
                  setTitle(t);
                }}
                placeholder="VD: Đề cương giữa kỳ Chương 1–3"
                placeholderTextColor={colors.textMuted}
                style={[styles.input, { backgroundColor: colors.cardAlt, color: colors.text }, WEB_INPUT_CLEAN]}
              />
            </View>

            <View style={{ gap: 6 }}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Mô tả</Text>
              <TextInput
                value={description}
                onChangeText={t => {
                  markDirty();
                  setDescription(t);
                }}
                multiline
                placeholder="Ghi chú phạm vi ôn tập..."
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.input,
                  { minHeight: 82, textAlignVertical: 'top', backgroundColor: colors.cardAlt, color: colors.text },
                  WEB_INPUT_CLEAN,
                ]}
              />
            </View>

            <View style={{ flexDirection: 'row', gap: 12 }}>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Thời gian (phút)</Text>
                <TextInput
                  value={timeLimitText}
                  onChangeText={t => {
                    markDirty();
                    setTimeLimitText(t);
                  }}
                  keyboardType="number-pad"
                  style={[styles.input, { backgroundColor: colors.cardAlt, color: colors.text }, WEB_INPUT_CLEAN]}
                />
              </View>
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Chế độ mặc định</Text>
                <View style={[styles.inlineSegment, { backgroundColor: colors.cardAlt }]}>
                  {(['practice', 'exam'] as const).map(m => (
                    <HoverPillButton
                      key={m}
                      colors={colors}
                      variant={defaultMode === m ? 'primary' : 'ghost'}
                      onPress={() => {
                        markDirty();
                        setDefaultMode(m);
                      }}
                      style={{ flex: 1 }}
                      contentStyle={{ height: 34 }}
                    >
                      <Text
                        style={{
                          fontSize: 12.5,
                          fontWeight: '600',
                          color: defaultMode === m ? '#FFFFFF' : colors.textSecondary,
                        }}
                      >
                        {m === 'practice' ? 'Luyện tập' : 'Thi thử'}
                      </Text>
                    </HoverPillButton>
                  ))}
                </View>
              </View>
            </View>

            <View style={[styles.settingsGroup, { backgroundColor: colors.cardAlt }]}>
              <View style={styles.switchRow}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '500', color: colors.text }}>
                    Đảo thứ tự câu hỏi
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>
                    Xáo trộn câu mỗi khi bắt đầu bài thi
                  </Text>
                </View>
                <Switch
                  value={shuffleQuestions}
                  onValueChange={v => {
                    markDirty();
                    setShuffleQuestions(v);
                  }}
                  trackColor={{ false: colors.separator, true: colors.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>

              <View style={[styles.hairline, { backgroundColor: colors.separator }]} />

              <View style={styles.switchRow}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 14, fontWeight: '500', color: colors.text }}>
                    Đảo thứ tự đáp án A/B/C/D
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>
                    Tránh học thuộc vị trí phương án
                  </Text>
                </View>
                <Switch
                  value={shuffleOptions}
                  onValueChange={v => {
                    markDirty();
                    setShuffleOptions(v);
                  }}
                  trackColor={{ false: colors.separator, true: colors.primary }}
                  thumbColor="#FFFFFF"
                />
              </View>
            </View>
          </View>
        </ScrollView>
      )}

      {/* STEP 2: Passages */}
      {step === 2 && (
        <ScrollView
          contentContainerStyle={[
            styles.centeredStepBody,
            { paddingHorizontal: isTablet ? 36 : 16, paddingBottom: insets.bottom + 40 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.spaceBetween}>
            <View>
              <Text style={[TYPO.title3, { color: colors.text }]}>Đoạn văn dùng chung</Text>
              <Text style={{ fontSize: 12.5, color: colors.textMuted, marginTop: 2 }}>
                Dùng cho nhóm câu hỏi đọc hiểu hoặc tình huống chung
              </Text>
            </View>
            <HoverPillButton
              colors={colors}
              variant="primary"
              onPress={() => {
                markDirty();
                setPassages(prev => [
                  ...prev,
                  { id: generateId(), title: `Đoạn văn ${prev.length + 1}`, content: '' },
                ]);
              }}
              contentStyle={{ gap: 5, paddingHorizontal: 15, height: 36 }}
            >
              <Ionicons name="add" size={16} color="#FFFFFF" />
              <Text style={{ fontSize: 13, fontWeight: '600', color: '#FFFFFF' }}>Thêm đoạn văn</Text>
            </HoverPillButton>
          </View>

          {passages.length === 0 ? (
            <View style={[styles.emptyCard, { backgroundColor: colors.card }]}>
              <Ionicons name="document-text-outline" size={28} color={colors.textMuted} />
              <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text }}>
                Chưa có đoạn văn nào
              </Text>
              <Text style={{ fontSize: 12.5, color: colors.textMuted, textAlign: 'center', maxWidth: 320 }}>
                Bấm "Thêm đoạn văn" nếu bộ đề có bài đọc hiểu hoặc tình huống dùng chung cho nhiều câu.
              </Text>
            </View>
          ) : (
            passages.map((p, idx) => (
              <View key={p.id} style={[styles.formCard, { backgroundColor: colors.card }]}>
                <View style={styles.switchRow}>
                  <TextInput
                    value={p.title}
                    onChangeText={t => {
                      markDirty();
                      setPassages(prev =>
                        prev.map(item => (item.id === p.id ? { ...item, title: t } : item))
                      );
                    }}
                    style={[
                      { flex: 1, fontSize: 15.5, fontWeight: '600', color: colors.text },
                      WEB_INPUT_CLEAN,
                    ]}
                    placeholder={`Tiêu đề đoạn ${idx + 1}`}
                    placeholderTextColor={colors.textMuted}
                  />
                  <HoverPillButton
                    colors={colors}
                    variant="ghost"
                    onPress={() => {
                      markDirty();
                      setPassages(prev => prev.filter(item => item.id !== p.id));
                    }}
                    contentStyle={{ width: 32, height: 32 }}
                  >
                    <Ionicons name="trash-outline" size={16} color={colors.danger} />
                  </HoverPillButton>
                </View>
                <TextInput
                  value={p.content}
                  onChangeText={c => {
                    markDirty();
                    setPassages(prev =>
                      prev.map(item => (item.id === p.id ? { ...item, content: c } : item))
                    );
                  }}
                  multiline
                  placeholder="Dán nội dung đoạn văn / tình huống..."
                  placeholderTextColor={colors.textMuted}
                  style={[
                    styles.input,
                    { minHeight: 130, textAlignVertical: 'top', backgroundColor: colors.cardAlt, color: colors.text },
                    WEB_INPUT_CLEAN,
                  ]}
                />
              </View>
            ))
          )}
        </ScrollView>
      )}

      {/* STEP 4: Vocabularies */}
      {step === 4 && (
        <ScrollView
          contentContainerStyle={[
            styles.centeredStepBody,
            { paddingHorizontal: isTablet ? 36 : 16, paddingBottom: insets.bottom + 40 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.formCard, { backgroundColor: colors.card }]}>
            <Text style={[TYPO.title3, { color: colors.text }]}>
              Thêm thẻ Flashcard kèm bộ đề
            </Text>
            <TextInput
              value={newVocabTerm}
              onChangeText={setNewVocabTerm}
              placeholder="Mặt trước (Thuật ngữ / Công thức / Từ khóa)"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { backgroundColor: colors.cardAlt, color: colors.text }, WEB_INPUT_CLEAN]}
            />
            <TextInput
              value={newVocabMeaning}
              onChangeText={setNewVocabMeaning}
              placeholder="Mặt sau (Định nghĩa / Ý nghĩa)"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { backgroundColor: colors.cardAlt, color: colors.text }, WEB_INPUT_CLEAN]}
            />
            <TextInput
              value={newVocabExample}
              onChangeText={setNewVocabExample}
              placeholder="Ví dụ / Mẹo nhớ (tùy chọn)"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { backgroundColor: colors.cardAlt, color: colors.text }, WEB_INPUT_CLEAN]}
            />
            <HoverPillButton
              colors={colors}
              variant="primary"
              onPress={() => {
                if (!newVocabTerm.trim() || !newVocabMeaning.trim()) {
                  showToast('Nhập đầy đủ mặt trước và mặt sau', 'error');
                  return;
                }
                markDirty();
                setVocabularies(prev => [
                  ...prev,
                  {
                    id: generateId(),
                    term: newVocabTerm.trim(),
                    meaning: newVocabMeaning.trim(),
                    example: newVocabExample.trim() || undefined,
                  },
                ]);
                setNewVocabTerm('');
                setNewVocabMeaning('');
                setNewVocabExample('');
                haptics.playCorrect();
              }}
              style={{ alignSelf: 'flex-start' }}
              contentStyle={{ gap: 5, paddingHorizontal: 18, height: 38 }}
            >
              <Ionicons name="add" size={16} color="#FFFFFF" />
              <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '600' }}>Thêm thẻ</Text>
            </HoverPillButton>
          </View>

          {vocabularies.map(v => (
            <View key={v.id} style={[styles.vocabItem, { backgroundColor: colors.card }]}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontSize: 14.5, fontWeight: '600', color: colors.text }}>{v.term}</Text>
                <Text style={{ fontSize: 13, color: colors.textSecondary }}>{v.meaning}</Text>
                {v.example ? (
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>{v.example}</Text>
                ) : null}
              </View>
              <HoverPillButton
                colors={colors}
                variant="ghost"
                onPress={() => {
                  markDirty();
                  setVocabularies(prev => prev.filter(item => item.id !== v.id));
                }}
                contentStyle={{ width: 32, height: 32 }}
              >
                <Ionicons name="trash-outline" size={16} color={colors.danger} />
              </HoverPillButton>
            </View>
          ))}
        </ScrollView>
      )}

      {/* SMART IMPORT & OCR MODAL */}
      <Modal
        visible={importModalOpen}
        transparent
        animationType="fade"
        supportedOrientations={MODAL_SUPPORTED_ORIENTATIONS}
        onRequestClose={() => setImportModalOpen(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: modalBackdropColor }, webModalBlur]}>
          {Platform.OS !== 'web' && (
            <BlurView intensity={26} tint={colors.isDark ? 'dark' : 'light'} style={styles.absFill} />
          )}
          <Pressable style={styles.absFill} onPress={() => setImportModalOpen(false)} />

          <View
            style={[
              styles.modalCard,
              { maxWidth: 620, backgroundColor: colors.card },
              softShadow(colors.isDark, 'lg'),
            ]}
          >
            <View style={styles.spaceBetween}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={[styles.modalIconBadge, { backgroundColor: colors.primarySoft }]}>
                  <Ionicons name="sparkles" size={16} color={colors.primary} />
                </View>
                <View>
                  <Text style={[TYPO.title3, { color: colors.text }]}>Smart Import · OCR · AI</Text>
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>
                    Nhập file Word/PDF, quét ảnh OCR hoặc để AI Gemini tự biên soạn đề
                  </Text>
                </View>
              </View>

              <HoverPillButton
                colors={colors}
                variant="subtle"
                onPress={() => setImportModalOpen(false)}
                contentStyle={{ width: 32, height: 32 }}
              >
                <Ionicons name="close" size={16} color={colors.text} />
              </HoverPillButton>
            </View>

            {/* Top Switcher + Live Counter */}
            <View style={[styles.spaceBetween, { flexWrap: 'wrap', gap: 8 }]}>
              <View style={[styles.inlineSegment, { backgroundColor: colors.cardAlt, flex: 1, minWidth: 260 }]}>
                <HoverPillButton
                  colors={colors}
                  variant={importTab === 'text' ? 'primary' : 'ghost'}
                  onPress={() => setImportTab('text')}
                  style={{ flex: 1 }}
                  contentStyle={{ height: 32 }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '600',
                      color: importTab === 'text' ? '#FFFFFF' : colors.textSecondary,
                    }}
                  >
                    Dán văn bản
                  </Text>
                </HoverPillButton>
                <HoverPillButton
                  colors={colors}
                  variant={importTab === 'ocr' ? 'primary' : 'ghost'}
                  onPress={() => setImportTab('ocr')}
                  style={{ flex: 1 }}
                  contentStyle={{ height: 32 }}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '600',
                      color: importTab === 'ocr' ? '#FFFFFF' : colors.textSecondary,
                    }}
                  >
                    Quét OCR
                  </Text>
                </HoverPillButton>
                <HoverPillButton
                  colors={colors}
                  variant={importTab === 'ai' ? 'primary' : 'ghost'}
                  onPress={() => setImportTab('ai')}
                  style={{ flex: 1 }}
                  contentStyle={{ height: 32, gap: 4 }}
                >
                  <Ionicons
                    name="sparkles"
                    size={12}
                    color={importTab === 'ai' ? '#FFFFFF' : colors.primary}
                  />
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '600',
                      color: importTab === 'ai' ? '#FFFFFF' : colors.primary,
                    }}
                  >
                    AI tạo đề
                  </Text>
                </HoverPillButton>
              </View>

              {importTab === 'text' && (
                <HoverPillButton
                  colors={colors}
                  variant="subtle"
                  onPress={() => {
                    setRawImportText(SAMPLE_IMPORT_TEXT);
                    setRawAnswerKey('1B 2B');
                  }}
                  contentStyle={{ paddingHorizontal: 12, height: 30 }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: '600', color: colors.primary }}>
                    Điền mẫu thử
                  </Text>
                </HoverPillButton>
              )}
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
              {importTab === 'text' ? (
                <>
                  {/* Direct Word (.docx) / PDF / TXT Upload Pill */}
                  <HoverPillButton
                    colors={colors}
                    variant="subtle"
                    onPress={() => {
                      if (!isExtractingDoc) handlePickDocumentFile();
                    }}
                    contentStyle={{
                      height: 44,
                      gap: 8,
                      paddingHorizontal: 16,
                      backgroundColor: colors.primarySoft,
                    }}
                  >
                    <Ionicons
                      name={isExtractingDoc ? 'hourglass-outline' : 'document-attach-outline'}
                      size={17}
                      color={colors.primary}
                    />
                    <Text style={{ fontSize: 13.5, fontWeight: '600', color: colors.primary }}>
                      {isExtractingDoc
                        ? 'Đang trích xuất nội dung file...'
                        : 'Tải lên file Word (.docx), PDF hoặc TXT'}
                    </Text>
                  </HoverPillButton>

                  <TextInput
                    value={rawImportText}
                    onChangeText={setRawImportText}
                    multiline
                    placeholder={'Câu 1: Thủ đô của Việt Nam là gì?\nA. TP.HCM\nB. Hà Nội\nC. Đà Nẵng\nD. Huế'}
                    placeholderTextColor={colors.textMuted}
                    style={[
                      styles.input,
                      {
                        minHeight: 168,
                        textAlignVertical: 'top',
                        backgroundColor: colors.cardAlt,
                        color: colors.text,
                        lineHeight: 22,
                      },
                      WEB_INPUT_CLEAN,
                    ]}
                  />
                  <TextInput
                    value={rawAnswerKey}
                    onChangeText={setRawAnswerKey}
                    placeholder="Bảng đáp án nhanh (tùy chọn): VD 1B 2A 3D hoặc BAD..."
                    placeholderTextColor={colors.textMuted}
                    style={[
                      styles.input,
                      { backgroundColor: colors.cardAlt, color: colors.text },
                      WEB_INPUT_CLEAN,
                    ]}
                  />

                  {/* Smart Auto-Split Option for Long Exam Banks (> 40 questions) */}
                  {previewImportCount > 40 && onSaveQuizzesBatch && (
                    <View
                      style={{
                        backgroundColor: colors.cardAlt,
                        borderRadius: 16,
                        padding: 12,
                        gap: 8,
                      }}
                    >
                      <View style={styles.spaceBetween}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Ionicons name="cut-outline" size={14} color={colors.primary} />
                          <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.text }}>
                            Tách nhanh đề dài ({previewImportCount} câu)
                          </Text>
                        </View>
                        {autoSplitChunk && (
                          <Text style={{ fontSize: 11.5, fontWeight: '600', color: colors.primary }}>
                            {Math.ceil(previewImportCount / autoSplitChunk)} phần
                          </Text>
                        )}
                      </View>
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        {[
                          { label: 'Gộp 1 đề', val: null },
                          { label: '30 câu/phần', val: 30 },
                          { label: '50 câu/phần', val: 50 },
                          { label: '100 câu/phần', val: 100 },
                        ].map(opt => {
                          const active = autoSplitChunk === opt.val;
                          return (
                            <HoverPillButton
                              key={opt.label}
                              colors={colors}
                              variant={active ? 'primary' : 'subtle'}
                              onPress={() => setAutoSplitChunk(opt.val)}
                              style={{ flex: 1 }}
                              contentStyle={{ height: 32 }}
                            >
                              <Text
                                style={{
                                  fontSize: 11.5,
                                  fontWeight: '600',
                                  color: active ? '#FFFFFF' : colors.textSecondary,
                                }}
                                numberOfLines={1}
                              >
                                {opt.label}
                              </Text>
                            </HoverPillButton>
                          );
                        })}
                      </View>
                    </View>
                  )}

                  <HoverPillButton
                    colors={colors}
                    variant="primary"
                    onPress={handleExecuteSmartImport}
                    contentStyle={[
                      { gap: 8, height: 44 },
                      previewImportCount > 0 && { backgroundColor: colors.success },
                    ]}
                  >
                    <Ionicons
                      name={previewImportCount > 0 ? 'checkmark-circle' : 'sparkles'}
                      size={17}
                      color="#FFFFFF"
                    />
                    <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '600' }}>
                      {previewImportCount > 0
                        ? autoSplitChunk && previewImportCount > autoSplitChunk
                          ? `Nhập & tách thành ${Math.ceil(previewImportCount / autoSplitChunk)} phần (${previewImportCount} câu)`
                          : `Nhập ngay ${previewImportCount} câu hỏi đã nhận diện`
                        : 'Phân tích & Thêm câu hỏi'}
                    </Text>
                  </HoverPillButton>
                </>
              ) : importTab === 'ocr' ? (
                <SlideOcrScanner
                  colors={colors}
                  showToast={showToast}
                  onAppendExtractedText={extracted => {
                    setRawImportText(prev => (prev.trim() ? `${prev}\n\n${extracted}` : extracted));
                    setImportTab('text');
                  }}
                />
              ) : (
                <View style={{ gap: 12 }}>
                  {/* Source Buttons: Document OR Slide Image */}
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <HoverPillButton
                      colors={colors}
                      variant="subtle"
                      onPress={() => {
                        if (!isExtractingDoc) handlePickAiDocument();
                      }}
                      style={{ flex: 1 }}
                      contentStyle={{ height: 40, gap: 6, backgroundColor: colors.primarySoft }}
                    >
                      <Ionicons
                        name={isExtractingDoc ? 'hourglass-outline' : 'document-text-outline'}
                        size={15}
                        color={colors.primary}
                      />
                      <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.primary }}>
                        {isExtractingDoc ? 'Đang đọc...' : 'Word / PDF / TXT'}
                      </Text>
                    </HoverPillButton>

                    <HoverPillButton
                      colors={colors}
                      variant="subtle"
                      onPress={handlePickAiSlideImage}
                      style={{ flex: 1 }}
                      contentStyle={{ height: 40, gap: 6, backgroundColor: colors.cardAlt }}
                    >
                      <Ionicons name="images-outline" size={15} color={colors.text} />
                      <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.text }}>
                        Ảnh slide ({aiImages.length}/5)
                      </Text>
                    </HoverPillButton>
                  </View>

                  {aiPdfDoc && (
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                        padding: 10,
                        borderRadius: 14,
                        backgroundColor: colors.primarySoft,
                      }}
                    >
                      <Ionicons name="document-text" size={22} color={colors.primary} />
                      <View style={{ flex: 1 }}>
                        <Text
                          style={{ fontSize: 13, fontWeight: '600', color: colors.text }}
                          numberOfLines={1}
                        >
                          {aiPdfDoc.name}
                        </Text>
                        <Text style={{ fontSize: 11.5, color: colors.textSecondary }}>
                          PDF gốc (hỗ trợ cả trang scan, bảng biểu & công thức)
                        </Text>
                      </View>
                      <Pressable onPress={() => setAiPdfDoc(null)} hitSlop={8} style={{ padding: 4 }}>
                        <Ionicons name="close-circle" size={20} color={colors.primary} />
                      </Pressable>
                    </View>
                  )}

                  {aiImages.length > 0 && (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ gap: 8 }}
                    >
                      {aiImages.map((img, idx) => (
                        <View key={`${img.uri}-${idx}`} style={{ position: 'relative' }}>
                          <Image
                            source={{ uri: img.uri }}
                            style={{ width: 64, height: 64, borderRadius: 12 }}
                          />
                          <Pressable
                            onPress={() =>
                              setAiImages(prev => prev.filter((_, i) => i !== idx))
                            }
                            style={{
                              position: 'absolute',
                              top: -5,
                              right: -5,
                              backgroundColor: colors.card,
                              borderRadius: 10,
                            }}
                          >
                            <Ionicons name="close-circle" size={18} color={colors.danger} />
                          </Pressable>
                        </View>
                      ))}
                    </ScrollView>
                  )}

                  <TextInput
                    value={aiSourceText}
                    onChangeText={setAiSourceText}
                    multiline
                    placeholder="Dán đoạn giáo trình, ghi chú bài học hoặc chủ đề muốn tạo câu hỏi trắc nghiệm..."
                    placeholderTextColor={colors.textMuted}
                    style={[
                      styles.input,
                      {
                        minHeight: 138,
                        textAlignVertical: 'top',
                        backgroundColor: colors.cardAlt,
                        color: colors.text,
                        lineHeight: 21,
                      },
                      WEB_INPUT_CLEAN,
                    ]}
                  />

                  {/* Question count + Difficulty */}
                  <View style={{ gap: 8 }}>
                    <View style={styles.spaceBetween}>
                      <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary }}>
                        Số câu cần tạo
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        {[5, 10, 15, 20, 30].map(cnt => {
                          const active = aiQuestionCount === cnt;
                          return (
                            <Pressable
                              key={cnt}
                              onPress={() => setAiQuestionCount(cnt)}
                              style={{
                                paddingHorizontal: 10,
                                paddingVertical: 4,
                                borderRadius: 999,
                                backgroundColor: active ? colors.primary : colors.cardAlt,
                              }}
                            >
                              <Text
                                style={{
                                  fontSize: 12,
                                  fontWeight: '600',
                                  color: active ? '#FFFFFF' : colors.textSecondary,
                                }}
                              >
                                {cnt}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>

                    <View style={styles.spaceBetween}>
                      <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary }}>
                        Độ khó
                      </Text>
                      <View style={{ flexDirection: 'row', gap: 6 }}>
                        {(
                          [
                            { id: 'easy', label: 'Cơ bản' },
                            { id: 'medium', label: 'Vừa sức' },
                            { id: 'hard', label: 'Nâng cao' },
                          ] as const
                        ).map(d => {
                          const active = aiDifficulty === d.id;
                          return (
                            <Pressable
                              key={d.id}
                              onPress={() => setAiDifficulty(d.id)}
                              style={{
                                paddingHorizontal: 11,
                                paddingVertical: 5,
                                borderRadius: 999,
                                backgroundColor: active ? colors.primarySoft : colors.cardAlt,
                                borderWidth: 1,
                                borderColor: active ? colors.primary : 'transparent',
                              }}
                            >
                              <Text
                                style={{
                                  fontSize: 12,
                                  fontWeight: '600',
                                  color: active ? colors.primary : colors.textSecondary,
                                }}
                              >
                                {d.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  </View>

                  <HoverPillButton
                    colors={colors}
                    variant="primary"
                    onPress={() => {
                      if (!isGeneratingAi) handleGenerateQuestionsWithAi();
                    }}
                    contentStyle={{ gap: 8, height: 44 }}
                  >
                    {isGeneratingAi ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Ionicons name="sparkles" size={17} color="#FFFFFF" />
                    )}
                    <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '600' }}>
                      {isGeneratingAi
                        ? `Gemini đang biên soạn ${aiQuestionCount} câu hỏi...`
                        : `Tạo ${aiQuestionCount} câu hỏi bằng AI Gemini`}
                    </Text>
                  </HoverPillButton>
                </View>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* BATCH AI AUTO-EXPLAIN MODAL */}
      <Modal
        visible={batchExplainOpen}
        transparent
        animationType="fade"
        supportedOrientations={MODAL_SUPPORTED_ORIENTATIONS}
        onRequestClose={() => {
          if (!batchExplainRunning) setBatchExplainOpen(false);
        }}
      >
        <View style={[styles.modalOverlay, { backgroundColor: modalBackdropColor }, webModalBlur]}>
          {Platform.OS !== 'web' && (
            <BlurView intensity={26} tint={colors.isDark ? 'dark' : 'light'} style={styles.absFill} />
          )}
          <Pressable
            style={styles.absFill}
            onPress={() => {
              if (!batchExplainRunning) setBatchExplainOpen(false);
            }}
          />
          <View
            style={[
              styles.modalCard,
              { maxWidth: 460, backgroundColor: colors.card },
              softShadow(colors.isDark, 'lg'),
            ]}
          >
            <View style={styles.spaceBetween}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <View style={[styles.modalIconBadge, { backgroundColor: colors.primarySoft }]}>
                  <Ionicons name="sparkles" size={16} color={colors.primary} />
                </View>
                <View>
                  <Text style={[TYPO.title3, { color: colors.text }]}>
                    AI giải thích hàng loạt
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>
                    Điền sẵn lời giải offline cho cả ngân hàng đề
                  </Text>
                </View>
              </View>
              {!batchExplainRunning && (
                <HoverPillButton
                  colors={colors}
                  variant="subtle"
                  onPress={() => setBatchExplainOpen(false)}
                  contentStyle={{ width: 32, height: 32 }}
                >
                  <Ionicons name="close" size={16} color={colors.text} />
                </HoverPillButton>
              )}
            </View>

            <View style={{ padding: 12, borderRadius: 14, backgroundColor: colors.cardAlt, gap: 4 }}>
              <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>
                Hiện có {missingExplanationCount} / {questions.length} câu chưa có lời giải thích
              </Text>
              <Text style={{ fontSize: 12, color: colors.textMuted, lineHeight: 17 }}>
                Gemini sẽ xử lý theo từng cụm 10 câu. Sau khi bấm Lưu bộ đề, toàn bộ lời giải sẽ hiển thị tức thì 100% offline.
              </Text>
            </View>

            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(
                [
                  { onlyMissing: true, label: `Chỉ câu trống (${missingExplanationCount})` },
                  { onlyMissing: false, label: `Viết lại toàn bộ (${questions.length})` },
                ] as const
              ).map(opt => {
                const active = batchExplainOnlyMissing === opt.onlyMissing;
                return (
                  <Pressable
                    key={String(opt.onlyMissing)}
                    disabled={batchExplainRunning}
                    onPress={() => setBatchExplainOnlyMissing(opt.onlyMissing)}
                    style={{
                      flex: 1,
                      paddingVertical: 9,
                      paddingHorizontal: 10,
                      borderRadius: 12,
                      alignItems: 'center',
                      backgroundColor: active ? colors.primarySoft : colors.cardAlt,
                      borderWidth: 1,
                      borderColor: active ? colors.primary : 'transparent',
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '600',
                        color: active ? colors.primary : colors.textSecondary,
                      }}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {batchExplainRunning && (
              <View style={{ gap: 6 }}>
                <View style={styles.spaceBetween}>
                  <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.primary }}>
                    Đang tạo lời giải thích...
                  </Text>
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: '700',
                      color: colors.text,
                      fontVariant: ['tabular-nums'],
                    }}
                  >
                    {batchExplainProgress.done} / {batchExplainProgress.total} câu
                  </Text>
                </View>
                <View
                  style={{
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: colors.cardAlt,
                    overflow: 'hidden',
                  }}
                >
                  <View
                    style={{
                      height: '100%',
                      borderRadius: 3,
                      backgroundColor: colors.primary,
                      width: `${
                        batchExplainProgress.total > 0
                          ? Math.round((batchExplainProgress.done / batchExplainProgress.total) * 100)
                          : 0
                      }%`,
                    }}
                  />
                </View>
              </View>
            )}

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
              {batchExplainRunning ? (
                <HoverPillButton
                  colors={colors}
                  variant="subtle"
                  onPress={() => {
                    batchAbortRef.current = true;
                  }}
                  contentStyle={{ paddingHorizontal: 18, height: 40, backgroundColor: colors.dangerSoft }}
                >
                  <Text style={{ fontSize: 13, fontWeight: '600', color: colors.danger }}>
                    Dừng lại (giữ phần đã xong)
                  </Text>
                </HoverPillButton>
              ) : (
                <>
                  <HoverPillButton
                    colors={colors}
                    variant="subtle"
                    onPress={() => setBatchExplainOpen(false)}
                    contentStyle={{ paddingHorizontal: 16, height: 40 }}
                  >
                    <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>Đóng</Text>
                  </HoverPillButton>
                  <HoverPillButton
                    colors={colors}
                    variant="primary"
                    onPress={handleRunBatchAutoExplain}
                    contentStyle={{ paddingHorizontal: 18, height: 40, gap: 6 }}
                  >
                    <Ionicons name="sparkles" size={15} color="#FFFFFF" />
                    <Text style={{ fontSize: 13, fontWeight: '600', color: '#FFFFFF' }}>
                      Bắt đầu điền lời giải
                    </Text>
                  </HoverPillButton>
                </>
              )}
            </View>
          </View>
        </View>
      </Modal>

      {/* QUICK ANSWER KEY MODAL */}
      <Modal
        visible={keyModalOpen}
        transparent
        animationType="fade"
        supportedOrientations={MODAL_SUPPORTED_ORIENTATIONS}
        onRequestClose={() => setKeyModalOpen(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: modalBackdropColor }, webModalBlur]}>
          {Platform.OS !== 'web' && (
            <BlurView intensity={26} tint={colors.isDark ? 'dark' : 'light'} style={styles.absFill} />
          )}
          <Pressable style={styles.absFill} onPress={() => setKeyModalOpen(false)} />
          <View
            style={[
              styles.modalCard,
              { maxWidth: 460, backgroundColor: colors.card },
              softShadow(colors.isDark, 'lg'),
            ]}
          >
            <View style={styles.spaceBetween}>
              <Text style={[TYPO.title3, { color: colors.text }]}>Dán bảng đáp án tự động</Text>
              <HoverPillButton
                colors={colors}
                variant="subtle"
                onPress={() => setKeyModalOpen(false)}
                contentStyle={{ width: 32, height: 32 }}
              >
                <Ionicons name="close" size={16} color={colors.text} />
              </HoverPillButton>
            </View>
            <Text style={{ fontSize: 12.5, color: colors.textMuted, lineHeight: 18 }}>
              Nhập chuỗi đáp án dạng "1A 2B 3C 4D" hoặc "ABCD..." để gán đồng loạt cho {questions.length} câu hỏi.
            </Text>
            <TextInput
              value={standaloneKey}
              onChangeText={setStandaloneKey}
              multiline
              placeholder="1A 2C 3B 4D..."
              placeholderTextColor={colors.textMuted}
              style={[
                styles.input,
                { minHeight: 96, textAlignVertical: 'top', backgroundColor: colors.cardAlt, color: colors.text },
                WEB_INPUT_CLEAN,
              ]}
            />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
              <HoverPillButton
                colors={colors}
                variant="subtle"
                onPress={() => setKeyModalOpen(false)}
                contentStyle={{ paddingHorizontal: 18, height: 38 }}
              >
                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>Hủy</Text>
              </HoverPillButton>
              <HoverPillButton
                colors={colors}
                variant="primary"
                onPress={handleApplyStandaloneKey}
                contentStyle={{ paddingHorizontal: 20, height: 38, backgroundColor: colors.success }}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '600' }}>
                  Áp dụng ngay
                </Text>
              </HoverPillButton>
            </View>
          </View>
        </View>
      </Modal>

      {/* ADD GROUP MODAL */}
      <Modal
        visible={groupModalOpen}
        transparent
        animationType="fade"
        supportedOrientations={MODAL_SUPPORTED_ORIENTATIONS}
        onRequestClose={() => setGroupModalOpen(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: modalBackdropColor }, webModalBlur]}>
          {Platform.OS !== 'web' && (
            <BlurView intensity={26} tint={colors.isDark ? 'dark' : 'light'} style={styles.absFill} />
          )}
          <Pressable style={styles.absFill} onPress={() => setGroupModalOpen(false)} />
          <View
            style={[
              styles.modalCard,
              { maxWidth: 420, backgroundColor: colors.card },
              softShadow(colors.isDark, 'lg'),
            ]}
          >
            <View style={styles.spaceBetween}>
              <Text style={[TYPO.title3, { color: colors.text }]}>Thêm nhóm câu hỏi</Text>
              <HoverPillButton
                colors={colors}
                variant="subtle"
                onPress={() => setGroupModalOpen(false)}
                contentStyle={{ width: 32, height: 32 }}
              >
                <Ionicons name="close" size={16} color={colors.text} />
              </HoverPillButton>
            </View>
            <TextInput
              value={newGroupName}
              onChangeText={setNewGroupName}
              placeholder="VD: Chương 2, Phần tự luận..."
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { backgroundColor: colors.cardAlt, color: colors.text }, WEB_INPUT_CLEAN]}
              autoFocus
            />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
              <HoverPillButton
                colors={colors}
                variant="subtle"
                onPress={() => setGroupModalOpen(false)}
                contentStyle={{ paddingHorizontal: 18, height: 38 }}
              >
                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>Hủy</Text>
              </HoverPillButton>
              <HoverPillButton
                colors={colors}
                variant="primary"
                onPress={handleAddGroup}
                contentStyle={{ paddingHorizontal: 20, height: 38 }}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '600' }}>Thêm nhóm</Text>
              </HoverPillButton>
            </View>
          </View>
        </View>
      </Modal>

      {/* EXIT CONFIRM MODAL */}
      <Modal
        visible={exitConfirmOpen}
        transparent
        animationType="fade"
        supportedOrientations={MODAL_SUPPORTED_ORIENTATIONS}
        onRequestClose={() => setExitConfirmOpen(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: modalBackdropColor }, webModalBlur]}>
          {Platform.OS !== 'web' && (
            <BlurView intensity={26} tint={colors.isDark ? 'dark' : 'light'} style={styles.absFill} />
          )}
          <Pressable style={styles.absFill} onPress={() => setExitConfirmOpen(false)} />
          <View
            style={[
              styles.modalCard,
              { maxWidth: 400, backgroundColor: colors.card },
              softShadow(colors.isDark, 'lg'),
            ]}
          >
            <View style={{ gap: 6 }}>
              <Text style={[TYPO.title3, { color: colors.text }]}>Chưa lưu thay đổi</Text>
              <Text style={{ fontSize: 13, color: colors.textMuted, lineHeight: 19 }}>
                Bạn có muốn lưu bộ đề trước khi thoát khỏi trình soạn thảo không?
              </Text>
            </View>
            <View style={{ gap: 8, marginTop: 4 }}>
              <HoverPillButton
                colors={colors}
                variant="primary"
                onPress={handleSaveAll}
                contentStyle={{ gap: 6, height: 42 }}
              >
                <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '600' }}>
                  Lưu & Thoát
                </Text>
              </HoverPillButton>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <HoverPillButton
                  colors={colors}
                  variant="subtle"
                  onPress={() => setExitConfirmOpen(false)}
                  style={{ flex: 1 }}
                  contentStyle={{ height: 40 }}
                >
                  <Text style={{ color: colors.text, fontSize: 13, fontWeight: '600' }}>
                    Tiếp tục sửa
                  </Text>
                </HoverPillButton>
                <HoverPillButton
                  colors={colors}
                  variant="subtle"
                  onPress={() => {
                    setExitConfirmOpen(false);
                    onClose();
                  }}
                  style={{ flex: 1 }}
                  contentStyle={{ height: 40, backgroundColor: colors.dangerSoft }}
                >
                  <Text style={{ color: colors.danger, fontSize: 13, fontWeight: '600' }}>
                    Thoát không lưu
                  </Text>
                </HoverPillButton>
              </View>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  absFill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  spaceBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },

  // Top Header
  topBarWrap: { width: '100%' },
  topBarInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    maxWidth: 1260,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 22,
    paddingVertical: 14,
    gap: 12,
  },
  topLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 },
  closeBtnCircle: { width: 38, height: 38 },
  inlineTitleInput: {
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.2,
    paddingVertical: 1,
  },
  topCenter: { alignItems: 'center', justifyContent: 'center' },
  topSegmentTrack: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: 4,
    gap: 3,
  },
  topSegmentPill: { paddingHorizontal: 13, height: 30 },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  importPillBtn: { gap: 6, paddingHorizontal: 14, height: 38 },
  savePillBtn: { gap: 5, paddingHorizontal: 16, height: 38 },

  // Studio Workspace
  studioShell: {
    flex: 1,
    maxWidth: 1260,
    width: '100%',
    alignSelf: 'center',
    gap: 18,
    paddingTop: 2,
  },
  deckRail: {
    borderRadius: 24,
    overflow: 'hidden',
  },
  deckHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 6,
  },
  tinyCount: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  deckMiniPill: { paddingHorizontal: 9, height: 26 },
  deckIconBtn: { width: 28, height: 28 },
  slideThumbCard: {
    borderRadius: 16,
    padding: 12,
    gap: 6,
  },
  slideAnswerTag: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  mobileSlidePill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    minWidth: 42,
    height: 34,
    paddingHorizontal: 10,
    borderRadius: 999,
  },
  miniStatusDot: { width: 6.5, height: 6.5, borderRadius: 3.5 },
  deckFooter: { padding: 12, paddingTop: 6 },

  // Right Question Canvas
  canvasScroll: { flexGrow: 1 },
  canvasColumn: {
    maxWidth: 880,
    width: '100%',
    alignSelf: 'center',
    gap: 18,
  },
  promptStageCard: {
    padding: 24,
    gap: 16,
  },
  promptTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },
  slideNumBadge: { paddingHorizontal: 11, paddingVertical: 5, borderRadius: 999 },
  typeSegment: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: 3,
    gap: 2,
  },
  typeTabBtn: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  stageIconBtn: { width: 32, height: 32 },
  heroPromptInput: {
    fontSize: 20,
    fontWeight: '500',
    lineHeight: 29,
    minHeight: 84,
    textAlignVertical: 'top',
    letterSpacing: -0.3,
    paddingVertical: 4,
  },
  mathPreviewBar: {
    borderRadius: 14,
    padding: 13,
    gap: 5,
  },
  imgPreviewWrap: { position: 'relative' },
  questionImgPreview: { width: '100%', height: 190, borderRadius: 16 },
  removeImgFloat: { position: 'absolute', top: 10, right: 10 },
  passageInlineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 2,
  },
  miniChip: { paddingHorizontal: 12, height: 30 },

  // 2x2 Bento Option Cards
  optionsBentoGrid: { gap: 12 },
  optionBentoCard: {
    padding: 16,
    gap: 10,
    minHeight: 112,
    justifyContent: 'space-between',
  },
  optionLetterBadge: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  correctToggleBtn: {
    gap: 4,
    paddingHorizontal: 10,
    height: 28,
  },
  optionCardInput: {
    fontSize: 14.5,
    lineHeight: 21,
    minHeight: 42,
    textAlignVertical: 'top',
  },

  // True/False & Alt Types
  tfCard: {
    paddingVertical: 20,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  altTypeCard: { padding: 20, gap: 12 },

  // Collapsible Extras
  extrasCard: {
    borderRadius: 20,
    overflow: 'hidden',
  },
  extrasHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  extrasBody: {
    paddingHorizontal: 18,
    paddingBottom: 18,
    gap: 12,
  },

  // Steps 1, 2, 4
  centeredStepBody: {
    maxWidth: 800,
    width: '100%',
    alignSelf: 'center',
    paddingTop: 8,
    gap: 16,
  },
  formCard: { borderRadius: 24, padding: 22, gap: 16 },
  label: { fontSize: 12.5, fontWeight: '500' },
  input: {
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
  },
  inlineSegment: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: 4,
    gap: 4,
  },
  settingsGroup: {
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 10,
  },
  hairline: { height: StyleSheet.hairlineWidth, width: '100%' },
  emptyCard: { borderRadius: 24, padding: 38, alignItems: 'center', gap: 10 },
  vocabItem: {
    borderRadius: 18,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },

  // Modals
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 18,
  },
  modalCard: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '88%',
    borderRadius: 26,
    padding: 24,
    gap: 16,
  },
  modalIconBadge: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
