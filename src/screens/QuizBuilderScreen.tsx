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
  Animated,
  Platform,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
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
  deduplicateQuestions,
} from '../utils/parser';
import {
  SmartImportWorkbenchModal,
  SmartImportCommitPayload,
} from '../components/SmartImportWorkbenchModal';
import { MathText } from '../components/MathText';
import { RichQuestionContent, hasStructuredTable } from '../components/RichQuestionContent';
import { SlideOcrScanner } from '../components/SlideOcrScannerModal';
import { SpotlightCard, HoverPillButton } from '../components/LuxuryPrimitives';
import {
  SlidingSegmentedControl,
  SpringModalCard,
  ShimmerSweep,
  getGlobalReduceMotion,
} from '../components/AnimatedPrimitives';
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

const OPTION_ACCENTS = ['#007AFF', '#34C759', '#FF9500', '#AF52DE'];

/** Crisp Custom Apple iOS Toggle Switch with native Animated.spring physics. */
function StudioToggleSwitch({
  value,
  onValueChange,
  activeColor,
  inactiveColor,
}: {
  value: boolean;
  onValueChange: (next: boolean) => void;
  activeColor: string;
  inactiveColor: string;
}) {
  const thumbX = useRef(new Animated.Value(value ? 20 : 0)).current;

  useEffect(() => {
    if (getGlobalReduceMotion()) {
      thumbX.setValue(value ? 20 : 0);
      return;
    }
    Animated.spring(thumbX, {
      toValue: value ? 20 : 0,
      speed: 28,
      bounciness: 6,
      useNativeDriver: true,
    }).start();
  }, [value]);

  return (
    <Pressable
      onPress={() => {
        haptics.playSelect();
        onValueChange(!value);
      }}
      style={[
        {
          width: 48,
          height: 28,
          borderRadius: 14,
          padding: 3,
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
        style={[
          {
            width: 22,
            height: 22,
            borderRadius: 11,
            backgroundColor: '#FFFFFF',
            transform: [{ translateX: thumbX }],
          },
          Platform.OS === 'web'
            ? ({
                boxShadow: '0 2px 6px rgba(0,0,0,0.22)',
              } as unknown as ViewStyle)
            : {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 1 },
                shadowOpacity: 0.22,
                shadowRadius: 3,
                elevation: 2,
              },
        ]}
      />
    </Pressable>
  );
}

/** Tactile spring highlight wrapper when toggling an option as the correct answer. */
function BuilderOptionPopWrapper({
  isCorrect,
  width,
  children,
}: {
  isCorrect: boolean;
  width: '48.8%' | '100%';
  children: React.ReactNode;
}) {
  const scale = useRef(new Animated.Value(1)).current;
  const prevRef = useRef(isCorrect);

  useEffect(() => {
    if (isCorrect && !prevRef.current && !getGlobalReduceMotion()) {
      scale.setValue(0.965);
      Animated.spring(scale, {
        toValue: 1,
        speed: 24,
        bounciness: 10,
        useNativeDriver: true,
      }).start();
    }
    prevRef.current = isCorrect;
  }, [isCorrect]);

  return (
    <Animated.View style={{ width, transform: [{ scale }] }}>
      {children}
    </Animated.View>
  );
}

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

  // Batch AI Studio Modal state (Explain + Auto-Solve + Auto-Tag)
  const [batchExplainOpen, setBatchExplainOpen] = useState(false);
  const [batchAiMode, setBatchAiMode] = useState<'explain' | 'solve' | 'tag'>('explain');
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

  const missingAnswerCount = useMemo(
    () =>
      questions.filter(
        q =>
          q.content.trim() &&
          (q.type || 'multiple_choice') === 'multiple_choice' &&
          !q.correctOptionId
      ).length,
    [questions]
  );

  const missingTagCount = useMemo(
    () => questions.filter(q => q.content.trim() && (!q.tags || q.tags.length === 0)).length,
    [questions]
  );

  const handleOpenBatchAiModal = () => {
    setBatchAiMode(missingAnswerCount > 0 ? 'solve' : 'explain');
    setBatchExplainOnlyMissing(true);
    setBatchExplainOpen(true);
  };

  const handleRunBatchAutoExplain = async () => {
    if (batchAiMode === 'solve') {
      const targets = questions.filter(q => {
        if (!q.content.trim() || (q.type || 'multiple_choice') !== 'multiple_choice') return false;
        if (!q.options || q.options.length < 2) return false;
        return batchExplainOnlyMissing ? !q.correctOptionId : true;
      });
      if (targets.length === 0) {
        showToast('Tất cả câu trắc nghiệm đã có đáp án đúng!', 'success');
        return;
      }
      batchAbortRef.current = false;
      setBatchExplainRunning(true);
      setBatchExplainProgress({ done: 0, total: targets.length });
      try {
        const solvedMap = await geminiAiService.batchSolveQuestions({
          questions: targets,
          subjectName: subject?.name || title,
          onProgress: (done, total) => setBatchExplainProgress({ done, total }),
          shouldAbort: () => batchAbortRef.current,
        });
        const solvedIds = Object.keys(solvedMap);
        if (solvedIds.length > 0) {
          let warnCount = 0;
          setQuestions(prev =>
            prev.map(q => {
              const s = solvedMap[q.id];
              if (!s) return q;
              const needsReview = s.confidence !== 'high';
              if (needsReview) warnCount++;
              const mergedTags = s.topicTag
                ? Array.from(new Set([...(q.tags || []), s.topicTag]))
                : q.tags;
              return {
                ...q,
                correctOptionId: s.correctOptionId,
                explanation: s.explanation || q.explanation,
                tags: mergedTags,
                hasWarning: needsReview ? true : q.hasWarning,
                warningMessage: needsReview
                  ? `AI độ tin cậy ${s.confidence === 'low' ? 'thấp' : 'trung bình'} — nên kiểm tra lại`
                  : undefined,
              };
            })
          );
          markDirty();
          haptics.playCorrect();
          showToast(
            warnCount > 0
              ? `AI đã giải ${solvedIds.length} câu (${warnCount} câu gắn cờ cần kiểm tra lại)!`
              : `AI đã tự giải & gắn đáp án kèm lời giải cho ${solvedIds.length} câu!`
          );
          setBatchExplainOpen(false);
        } else if (!batchAbortRef.current) {
          showToast('AI không trả về đáp án nào. Hãy thử lại.', 'error');
        }
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : 'Lỗi khi AI tự giải đề', 'error');
        haptics.playWrong();
      } finally {
        setBatchExplainRunning(false);
      }
      return;
    }

    if (batchAiMode === 'tag') {
      const targets = questions.filter(q => {
        if (!q.content.trim()) return false;
        return batchExplainOnlyMissing ? !q.tags || q.tags.length === 0 : true;
      });
      if (targets.length === 0) {
        showToast('Tất cả câu hỏi đều đã được gắn nhãn dạng bài!', 'success');
        return;
      }
      batchAbortRef.current = false;
      setBatchExplainRunning(true);
      setBatchExplainProgress({ done: 0, total: targets.length });
      try {
        const tagMap = await geminiAiService.batchAutoTagQuestions({
          questions: targets,
          subjectName: subject?.name || title,
          onProgress: (done, total) => setBatchExplainProgress({ done, total }),
          shouldAbort: () => batchAbortRef.current,
        });
        const updatedCount = Object.keys(tagMap).length;
        if (updatedCount > 0) {
          setQuestions(prev =>
            prev.map(q => (tagMap[q.id] ? { ...q, tags: tagMap[q.id] } : q))
          );
          markDirty();
          haptics.playCorrect();
          showToast(`Đã phân loại dạng bài (Tag) cho ${updatedCount} câu hỏi!`);
          setBatchExplainOpen(false);
        } else if (!batchAbortRef.current) {
          showToast('AI chưa phân loại được tag nào. Hãy thử lại.', 'error');
        }
      } catch (err: unknown) {
        showToast(err instanceof Error ? err.message : 'Lỗi khi phân loại tag bằng AI', 'error');
        haptics.playWrong();
      } finally {
        setBatchExplainRunning(false);
      }
      return;
    }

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

  const handleCommitWorkbenchImport = async (payload: SmartImportCommitPayload) => {
    const incoming = payload.questions.map(q => ({
      ...q,
      groupId: q.groupId || activeGroupId || groups[0]?.id,
    }));
    if (incoming.length === 0) return;

    // 1. Auto-split by detected Chapters
    if (
      payload.splitMode === 'chapters' &&
      payload.chapters &&
      payload.chapters.length >= 2 &&
      onSaveQuizzesBatch
    ) {
      const baseTitle = title.trim() || payload.suggestedTitle || subject?.name || 'Bộ đề ôn tập';
      const now = Date.now();
      const splitQuizzes: Quiz[] = [];
      payload.chapters.forEach((ch, idx) => {
        const slice = incoming.slice(ch.startIndex, ch.endIndex);
        if (slice.length === 0) return;
        splitQuizzes.push({
          id: generateId(),
          subjectId: quiz.subjectId,
          title: ch.title,
          description: description.trim() || `Tách tự động từ ${baseTitle}`,
          timeLimitMinutes: Math.max(10, Math.ceil(slice.length * 0.85)),
          defaultMode,
          shuffleQuestions,
          shuffleOptions,
          passages,
          groups,
          vocabularies: idx === 0 ? vocabularies : [],
          questions: slice,
          createdAt: now + idx,
          updatedAt: now + idx,
        });
      });
      if (splitQuizzes.length > 0) {
        await onSaveQuizzesBatch(splitQuizzes);
        setImportModalOpen(false);
        haptics.playCorrect();
        showToast(`Đã tự động tách thành ${splitQuizzes.length} bộ đề theo Chương (${incoming.length} câu)!`);
        onClose();
        return;
      }
    }

    // 2. Fixed chunk split (25 / 50 / 100)
    if (
      payload.splitMode === 'chunk' &&
      payload.chunkSize &&
      incoming.length > payload.chunkSize &&
      onSaveQuizzesBatch
    ) {
      const baseTitle = title.trim() || payload.suggestedTitle || subject?.name || 'Bộ đề ôn tập';
      const totalParts = Math.ceil(incoming.length / payload.chunkSize);
      const now = Date.now();
      const splitQuizzes: Quiz[] = [];
      for (let i = 0; i < totalParts; i++) {
        const start = i * payload.chunkSize;
        const slice = incoming.slice(start, start + payload.chunkSize);
        splitQuizzes.push({
          id: generateId(),
          subjectId: quiz.subjectId,
          title: `${baseTitle} — Phần ${i + 1}/${totalParts} (Câu ${start + 1}–${start + slice.length})`,
          description: description.trim(),
          timeLimitMinutes: Math.max(10, Math.ceil(slice.length * 0.85)),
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
      setImportModalOpen(false);
      haptics.playCorrect();
      showToast(`Đã tự động tách thành ${totalParts} bộ đề (${incoming.length} câu)!`);
      onClose();
      return;
    }

    // 3. Merge into current quiz with Deduplication
    const existingNonEmpty = questions.filter(q => q.content.trim().length > 0);
    const { merged, addedCount, updatedCount, duplicateCount } = deduplicateQuestions(
      existingNonEmpty,
      incoming,
      payload.dedupeMode
    );

    if (merged.length > 0) {
      setQuestions(merged);
      setActiveQuestionId(merged[Math.max(0, merged.length - addedCount)]?.id || merged[0].id);
      if ((!title.trim() || title.startsWith('Bộ đề mới')) && payload.suggestedTitle) {
        setTitle(payload.suggestedTitle);
      }
      markDirty();
    }
    setImportModalOpen(false);
    haptics.playCorrect();

    if (duplicateCount > 0 && payload.dedupeMode === 'skip') {
      showToast(`Đã thêm ${addedCount} câu mới (bỏ qua ${duplicateCount} câu trùng lặp)!`);
    } else if (updatedCount > 0) {
      showToast(`Đã thêm ${addedCount} câu mới & cập nhật ${updatedCount} câu trùng!`);
    } else {
      showToast(`Đã nhập thành công ${addedCount} câu hỏi!`);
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
    <SlidingSegmentedControl
      options={stepItems.map(tab => ({
        id: String(tab.id),
        label: tab.badge !== undefined ? `${tab.label} · ${tab.badge}` : tab.label,
      }))}
      value={String(step)}
      onChange={next => setStep(Number(next) as BuilderStep)}
      trackBg={colors.cardAlt}
      activeBg={colors.card}
      activeTextColor={colors.text}
      inactiveTextColor={colors.textSecondary}
      height={32}
      padding={3}
      borderRadius={12}
      intrinsic={isTablet}
      style={!isTablet ? { width: '100%' } : undefined}
    />
  );

  // Keynote / Linear-Grade Visual Slide Deck Sidebar (Zero Clipping!)
  const renderSlideDeckRail = () => {
    const completionPct =
      questions.length > 0 ? Math.round((readyCount / questions.length) * 100) : 0;
    const deckAccent = subject?.color || colors.primary;

    return (
      <View
        style={[
          styles.deckRail,
          {
            backgroundColor: colors.sidebarBg,
            width: isTablet ? 276 : '100%',
          },
        ]}
      >
        {/* Clean 2-Tier Rail Header (Zero Overflow!) */}
        <View style={styles.deckHeaderStack}>
          <View style={styles.spaceBetween}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text
                style={{
                  fontSize: 15,
                  fontWeight: '700',
                  color: colors.text,
                  letterSpacing: -0.25,
                }}
              >
                Câu hỏi
              </Text>
              <View style={[styles.tinyCount, { backgroundColor: colors.card }]}>
                <Text
                  style={{
                    fontSize: 11.5,
                    fontWeight: '700',
                    color: readyCount === questions.length ? colors.success : colors.textSecondary,
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  {readyCount}/{questions.length}
                </Text>
              </View>
            </View>

            {missingCount > 0 && (
              <Pressable
                onPress={() => {
                  haptics.playSelect();
                  setOnlyMissingKey(v => !v);
                }}
                style={[
                  styles.filterMissingPill,
                  {
                    backgroundColor: onlyMissingKey ? colors.warning : colors.warningSoft,
                  },
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                    : undefined,
                ]}
              >
                <Text
                  style={{
                    fontSize: 11.5,
                    fontWeight: '700',
                    color: onlyMissingKey ? '#FFFFFF' : colors.warning,
                    fontVariant: ['tabular-nums'],
                  }}
                >
                  Thiếu {missingCount}
                </Text>
              </Pressable>
            )}
          </View>

          {/* Subtle Completion Bar */}
          {isTablet && (
            <View
              style={{
                height: 4,
                borderRadius: 999,
                backgroundColor: colors.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.07)',
                overflow: 'hidden',
              }}
            >
              <View
                style={{
                  width: `${completionPct}%`,
                  height: '100%',
                  borderRadius: 999,
                  backgroundColor: completionPct === 100 ? colors.success : deckAccent,
                }}
              />
            </View>
          )}

          {/* Crisp 3-Action Micro Toolbar (AI Solve · Answer Key · Groups) */}
          <View style={styles.deckToolStrip}>
            <Pressable
              onPress={() => {
                haptics.playSelect();
                handleOpenBatchAiModal();
              }}
              style={({ pressed }) => [
                styles.deckToolChip,
                {
                  backgroundColor: colors.primarySoft,
                  opacity: pressed ? 0.72 : 1,
                },
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
              ]}
            >
              <Ionicons name="sparkles-outline" size={13.5} color={colors.primary} />
              <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>AI giải</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                haptics.playSelect();
                setKeyModalOpen(true);
              }}
              style={({ pressed }) => [
                styles.deckToolChip,
                {
                  backgroundColor: colors.card,
                  opacity: pressed ? 0.72 : 1,
                },
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
              ]}
            >
              <Ionicons name="key-outline" size={13.5} color={colors.success} />
              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary }}>
                Đáp án
              </Text>
            </Pressable>

            <Pressable
              onPress={() => {
                haptics.playSelect();
                setGroupModalOpen(true);
              }}
              style={({ pressed }) => [
                styles.deckToolChip,
                {
                  backgroundColor: colors.card,
                  opacity: pressed ? 0.72 : 1,
                },
                Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
              ]}
            >
              <Ionicons name="folder-outline" size={13.5} color={colors.textSecondary} />
              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary }}>
                Nhóm
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Slide Cards */}
        <ScrollView
          horizontal={!isTablet}
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ gap: 7, padding: 12, paddingTop: 4 }}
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
                        ? colors.card
                        : hovered
                        ? colors.isDark
                          ? 'rgba(255,255,255,0.06)'
                          : 'rgba(255,255,255,0.72)'
                        : colors.isDark
                        ? 'rgba(255,255,255,0.03)'
                        : 'rgba(255,255,255,0.52)',
                    },
                    active &&
                      (Platform.OS === 'web'
                        ? ({
                            boxShadow: colors.isDark
                              ? '0 6px 18px -4px rgba(0,0,0,0.6)'
                              : '0 6px 18px -6px rgba(15,23,42,0.10)',
                          } as unknown as ViewStyle)
                        : softShadow(colors.isDark, 'sm')),
                    Platform.OS === 'web'
                      ? ({
                          cursor: 'pointer',
                          transition: 'all 140ms ease',
                        } as unknown as ViewStyle)
                      : undefined,
                  ];
                }}
              >
                {/* Left Vertical Active Accent Indicator */}
                {active && (
                  <View
                    style={[
                      styles.slideActiveRail,
                      { backgroundColor: deckAccent },
                    ]}
                  />
                )}

                <View style={styles.spaceBetween}>
                  <Text
                    style={{
                      fontSize: 11.5,
                      fontWeight: '700',
                      color: active ? deckAccent : colors.textMuted,
                      fontVariant: ['tabular-nums'],
                    }}
                  >
                    Câu {numStr}
                  </Text>

                  {ready ? (
                    <View style={[styles.slideReadyChip, { backgroundColor: colors.successSoft }]}>
                      <Text
                        style={{
                          fontSize: 10.5,
                          fontWeight: '800',
                          color: colors.success,
                        }}
                      >
                        {q.correctOptionId || '✓'}
                      </Text>
                    </View>
                  ) : (
                    <View
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: 3.5,
                        backgroundColor: colors.warning,
                        opacity: 0.85,
                      }}
                    />
                  )}
                </View>

                <Text
                  numberOfLines={2}
                  style={{
                    fontSize: 13,
                    fontWeight: active ? '600' : '400',
                    color: q.content.trim() ? colors.text : colors.textMuted,
                    lineHeight: 18.5,
                  }}
                >
                  {q.content.trim() || 'Chạm để nhập câu hỏi...'}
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

        {/* Sleek Gradient Add Question CTA */}
        {isTablet && (
          <View style={styles.deckFooter}>
            <Pressable
              onPress={() => {
                haptics.playSelect();
                handleAddQuestion('multiple_choice');
              }}
              style={({ pressed }) => [
                {
                  borderRadius: 14,
                  overflow: 'hidden',
                  opacity: pressed ? 0.85 : 1,
                },
                Platform.OS === 'web'
                  ? ({
                      cursor: 'pointer',
                      boxShadow: `0 8px 18px -6px ${hexToRgba(colors.primary, 0.48)}`,
                    } as unknown as ViewStyle)
                  : undefined,
              ]}
            >
              <LinearGradient
                colors={[hexToRgba(colors.primary, 0.88), colors.primary]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{
                  height: 44,
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <Ionicons name="add" size={18} color="#FFFFFF" />
                <Text style={{ fontSize: 14, fontWeight: '700', color: '#FFFFFF' }}>
                  Thêm câu hỏi
                </Text>
              </LinearGradient>
            </Pressable>
          </View>
        )}
      </View>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.bg, paddingTop: insets.top }]}>
      {/* Clean 3-Zone Floating Studio Header */}
      <View style={styles.topBarWrap}>
        <View style={styles.topBarInner}>
          {/* Left: Crisp Close + Inline Editable Quiz Title */}
          <View style={styles.topLeft}>
            <Pressable
              onPress={() => {
                haptics.playSelect();
                handlePressExit();
              }}
              style={({ pressed }) => [
                styles.headerIconBox,
                { backgroundColor: colors.card, opacity: pressed ? 0.7 : 1 },
                Platform.OS === 'web'
                  ? ({
                      cursor: 'pointer',
                      boxShadow: colors.isDark
                        ? '0 2px 8px rgba(0,0,0,0.4)'
                        : '0 2px 8px rgba(15,23,42,0.06)',
                    } as unknown as ViewStyle)
                  : softShadow(colors.isDark, 'sm'),
              ]}
            >
              <Ionicons name="close" size={18} color={colors.text} />
            </Pressable>

            <View style={{ flex: 1, minWidth: 0 }}>
              <TextInput
                value={title}
                onChangeText={t => {
                  markDirty();
                  setTitle(t);
                }}
                spellCheck={false}
                autoCorrect={false}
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
                <Text style={{ fontSize: 12, color: colors.textMuted }} numberOfLines={1}>
                  {subject?.name || 'Trình soạn đề'}
                  {isDirty ? ' · Chưa lưu' : ' · Đã đồng bộ'}
                </Text>
              </View>
            </View>
          </View>

          {/* Center: Floating Segmented Tabs (iPad / Web) */}
          {isTablet && <View style={styles.topCenter}>{renderTopTabs()}</View>}

          {/* Right: Tactile Import + Primary Save */}
          <View style={styles.topRight}>
            <Pressable
              onPress={() => {
                haptics.playSelect();
                setImportModalOpen(true);
              }}
              style={({ pressed }) => [
                styles.headerActionBtn,
                { backgroundColor: colors.card, opacity: pressed ? 0.72 : 1 },
                Platform.OS === 'web'
                  ? ({
                      cursor: 'pointer',
                      boxShadow: colors.isDark
                        ? '0 2px 8px rgba(0,0,0,0.4)'
                        : '0 2px 8px rgba(15,23,42,0.06)',
                    } as unknown as ViewStyle)
                  : softShadow(colors.isDark, 'sm'),
              ]}
            >
              <Ionicons name="cloud-upload-outline" size={16} color={colors.primary} />
              <Text style={{ fontSize: 13.5, fontWeight: '600', color: colors.text }}>
                Import
              </Text>
            </Pressable>

            <Pressable
              onPress={handleSaveAll}
              style={({ pressed }) => [
                styles.headerActionBtn,
                {
                  backgroundColor: colors.primary,
                  paddingHorizontal: 18,
                  opacity: pressed ? 0.85 : 1,
                },
                Platform.OS === 'web'
                  ? ({
                      cursor: 'pointer',
                      boxShadow: `0 6px 16px -4px ${hexToRgba(colors.primary, 0.5)}`,
                    } as unknown as ViewStyle)
                  : undefined,
              ]}
            >
              <Ionicons name="checkmark" size={16} color="#FFFFFF" />
              <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' }}>Lưu đề</Text>
            </Pressable>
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
                  hoverLift={false}
                  borderRadius={24}
                  contentStyle={styles.promptStageCard}
                >
                  {/* Subtle Ambient Top Wash matching Subject Accent */}
                  <LinearGradient
                    pointerEvents="none"
                    colors={[
                      hexToRgba(subject?.color || colors.primary, colors.isDark ? 0.12 : 0.065),
                      hexToRgba(subject?.color || colors.primary, 0),
                    ]}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 0.7, y: 0.9 }}
                    style={{
                      position: 'absolute',
                      top: 0,
                      left: 0,
                      right: 0,
                      height: 92,
                    }}
                  />

                  {/* Clean Studio Header inside the Prompt Stage */}
                  <View style={styles.promptTopBar}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <View
                        style={[
                          styles.slideNumBadge,
                          {
                            backgroundColor: hexToRgba(
                              subject?.color || colors.primary,
                              colors.isDark ? 0.2 : 0.12
                            ),
                          },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 12.5,
                            fontWeight: '700',
                            color: subject?.color || colors.primary,
                            fontVariant: ['tabular-nums'],
                          }}
                        >
                          Câu {currentIndex + 1} / {questions.length}
                        </Text>
                      </View>

                      {/* Floating macOS Sliding Type Selector */}
                      <SlidingSegmentedControl
                        options={[
                          { id: 'multiple_choice' as QuestionType, label: 'Trắc nghiệm' },
                          { id: 'true_false' as QuestionType, label: 'Đúng/Sai' },
                          { id: 'fill_blank' as QuestionType, label: 'Điền khuyết' },
                          { id: 'matching' as QuestionType, label: 'Nối cặp' },
                        ]}
                        value={(currentQuestion.type || 'multiple_choice') as QuestionType}
                        onChange={handleChangeQuestionType}
                        trackBg={colors.cardAlt}
                        activeBg={colors.card}
                        activeTextColor={colors.text}
                        inactiveTextColor={colors.textSecondary}
                        height={30}
                        padding={3}
                        borderRadius={11}
                        intrinsic
                      />
                    </View>

                    {/* Clean Minimal Utility Capsule */}
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                      <Pressable
                        onPress={handlePickQuestionImage}
                        style={({ pressed }) => [
                          styles.stageIconSquare,
                          {
                            backgroundColor: currentQuestion.imageUrl
                              ? colors.primarySoft
                              : colors.cardAlt,
                            opacity: pressed ? 0.65 : 1,
                          },
                          Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
                        ]}
                      >
                        <Ionicons
                          name="image-outline"
                          size={16}
                          color={currentQuestion.imageUrl ? colors.primary : colors.textSecondary}
                        />
                      </Pressable>

                      {questions.length > 1 && (
                        <>
                          <Pressable
                            onPress={() => {
                              haptics.playSelect();
                              const prevIdx = (currentIndex - 1 + questions.length) % questions.length;
                              setActiveQuestionId(questions[prevIdx].id);
                            }}
                            style={({ pressed }) => [
                              styles.stageIconSquare,
                              { backgroundColor: colors.cardAlt, opacity: pressed ? 0.65 : 1 },
                              Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
                            ]}
                          >
                            <Ionicons name="chevron-back" size={16} color={colors.textSecondary} />
                          </Pressable>
                          <Pressable
                            onPress={() => {
                              haptics.playSelect();
                              const nextIdx = (currentIndex + 1) % questions.length;
                              setActiveQuestionId(questions[nextIdx].id);
                            }}
                            style={({ pressed }) => [
                              styles.stageIconSquare,
                              { backgroundColor: colors.cardAlt, opacity: pressed ? 0.65 : 1 },
                              Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
                            ]}
                          >
                            <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
                          </Pressable>
                        </>
                      )}

                      <Pressable
                        onPress={handleDeleteCurrentQuestion}
                        style={({ pressed }) => [
                          styles.stageIconSquare,
                          { backgroundColor: colors.dangerSoft, opacity: pressed ? 0.65 : 1 },
                          Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
                        ]}
                      >
                        <Ionicons name="trash-outline" size={15} color={colors.danger} />
                      </Pressable>
                    </View>
                  </View>

                  {/* Editorial Large Question Prompt Input (Zero red spellcheck!) */}
                  <TextInput
                    value={currentQuestion.content}
                    onChangeText={content => updateCurrentQuestion({ content })}
                    multiline
                    spellCheck={false}
                    autoCorrect={false}
                    placeholder="Nhập nội dung câu hỏi tại đây..."
                    placeholderTextColor={colors.textMuted}
                    style={[
                      styles.heroPromptInput,
                      { color: colors.text },
                      WEB_INPUT_CLEAN,
                    ]}
                  />

                  {/* Live Math or Balance Sheet Table Preview */}
                  {(currentQuestion.content.includes('$') ||
                    hasStructuredTable(currentQuestion.content)) && (
                    <View style={[styles.mathPreviewBar, { backgroundColor: colors.cardAlt }]}>
                      <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textMuted }}>
                        {hasStructuredTable(currentQuestion.content)
                          ? 'Xem trước bảng biểu & nội dung'
                          : 'Xem trước công thức'}
                      </Text>
                      {hasStructuredTable(currentQuestion.content) ? (
                        <RichQuestionContent
                          text={currentQuestion.content}
                          colors={colors}
                          accentColor={subject?.color || colors.primary}
                          fontSize={14}
                          compact
                        />
                      ) : (
                        <MathText
                          text={currentQuestion.content}
                          colors={colors}
                          style={{ fontSize: 15, color: colors.text }}
                        />
                      )}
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

                {/* 2x2 TACTILE STUDIO OPTION CARDS (Multiple Choice) */}
                {(currentQuestion.type || 'multiple_choice') === 'multiple_choice' && (
                  <View style={{ gap: 12 }}>
                    <View style={styles.spaceBetween}>
                      <Text
                        style={{
                          fontSize: 13.5,
                          fontWeight: '700',
                          color: colors.textSecondary,
                          letterSpacing: -0.1,
                        }}
                      >
                        Phương án trả lời
                      </Text>

                      <Pressable
                        onPress={() => {
                          haptics.playSelect();
                          handleOpenBatchAiModal();
                        }}
                        style={({ pressed }) => [
                          {
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 5,
                            paddingHorizontal: 11,
                            height: 28,
                            borderRadius: 9,
                            backgroundColor: colors.primarySoft,
                            opacity: pressed ? 0.72 : 1,
                          },
                          Platform.OS === 'web'
                            ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                            : undefined,
                        ]}
                      >
                        <Ionicons name="sparkles-outline" size={13} color={colors.primary} />
                        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.primary }}>
                          AI tự giải đáp án
                        </Text>
                      </Pressable>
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
                          <BuilderOptionPopWrapper
                            key={opt.id}
                            isCorrect={isCorrect}
                            width={isTablet ? '48.8%' : '100%'}
                          >
                          <SpotlightCard
                            colors={colors}
                            accentColor={optAccent}
                            hoverLift={false}
                            borderRadius={22}
                            style={{ width: '100%' }}
                            contentStyle={styles.optionBentoCard}
                          >
                            {/* Rich Subtle Emerald Wash when Selected as Correct */}
                            {isCorrect && (
                              <LinearGradient
                                pointerEvents="none"
                                colors={[
                                  hexToRgba(colors.success, colors.isDark ? 0.22 : 0.13),
                                  hexToRgba(colors.success, colors.isDark ? 0.08 : 0.04),
                                ]}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 1, y: 1 }}
                                style={StyleSheet.absoluteFill}
                              />
                            )}

                            <View style={styles.spaceBetween}>
                              <Pressable
                                onPress={() => {
                                  haptics.playSelect();
                                  updateCurrentQuestion({ correctOptionId: opt.id });
                                }}
                                hitSlop={8}
                                style={[
                                  { flexDirection: 'row', alignItems: 'center', gap: 9 },
                                  Platform.OS === 'web'
                                    ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                                    : undefined,
                                ]}
                              >
                                <View
                                  style={[
                                    styles.optionLetterBadge,
                                    {
                                      backgroundColor: isCorrect
                                        ? colors.success
                                        : hexToRgba(optAccent, colors.isDark ? 0.22 : 0.14),
                                    },
                                  ]}
                                >
                                  <Text
                                    style={{
                                      fontSize: 14,
                                      fontWeight: '800',
                                      color: isCorrect ? '#FFFFFF' : optAccent,
                                    }}
                                  >
                                    {opt.id}
                                  </Text>
                                </View>

                                {isCorrect && (
                                  <View
                                    style={{
                                      paddingHorizontal: 9,
                                      paddingVertical: 3,
                                      borderRadius: 8,
                                      backgroundColor: colors.successSoft,
                                    }}
                                  >
                                    <Text
                                      style={{
                                        fontSize: 11.5,
                                        fontWeight: '700',
                                        color: colors.success,
                                      }}
                                    >
                                      Đáp án đúng
                                    </Text>
                                  </View>
                                )}
                              </Pressable>

                              <Pressable
                                onPress={() => {
                                  haptics.playSelect();
                                  updateCurrentQuestion({ correctOptionId: opt.id });
                                }}
                                hitSlop={10}
                                style={({ pressed }) => [
                                  styles.correctCircleCheck,
                                  {
                                    backgroundColor: isCorrect
                                      ? colors.success
                                      : colors.cardAlt,
                                    opacity: pressed ? 0.7 : 1,
                                  },
                                  Platform.OS === 'web'
                                    ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                                    : undefined,
                                ]}
                              >
                                <Ionicons
                                  name="checkmark"
                                  size={14}
                                  color={isCorrect ? '#FFFFFF' : colors.textMuted}
                                />
                              </Pressable>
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
                              spellCheck={false}
                              autoCorrect={false}
                              placeholder={`Nhập phương án ${opt.id}...`}
                              placeholderTextColor={colors.textMuted}
                              style={[
                                styles.optionCardInput,
                                { color: colors.text },
                                WEB_INPUT_CLEAN,
                              ]}
                            />
                          </SpotlightCard>
                          </BuilderOptionPopWrapper>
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
                        spellCheck={false}
                        autoCorrect={false}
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

      {/* STEP 1: Refined Apple Settings Quiz Config Studio */}
      {step === 1 && (
        <ScrollView
          contentContainerStyle={[
            styles.centeredStepBody,
            { paddingHorizontal: isTablet ? 36 : 16, paddingBottom: insets.bottom + 44, maxWidth: 740 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Card 1: Basic Info */}
          <View
            style={[
              styles.formCard,
              { backgroundColor: colors.card, borderRadius: 24, padding: 24, gap: 18 },
              Platform.OS === 'web'
                ? ({
                    boxShadow: colors.isDark
                      ? '0 8px 24px -6px rgba(0,0,0,0.48)'
                      : '0 8px 24px -8px rgba(15,23,42,0.07)',
                  } as unknown as ViewStyle)
                : softShadow(colors.isDark, 'sm'),
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 13,
                  backgroundColor: colors.primarySoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Ionicons name="settings-outline" size={19} color={colors.primary} />
              </View>
              <View>
                <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text, letterSpacing: -0.35 }}>
                  Cài đặt bộ đề
                </Text>
                <Text style={{ fontSize: 12.5, color: colors.textMuted }}>
                  Thông tin chung, thời gian làm bài & quy tắc trộn đề
                </Text>
              </View>
            </View>

            <View style={{ gap: 7 }}>
              <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.textSecondary }}>
                Tên bộ đề
              </Text>
              <TextInput
                value={title}
                onChangeText={t => {
                  markDirty();
                  setTitle(t);
                }}
                spellCheck={false}
                autoCorrect={false}
                placeholder="VD: Đề cương giữa kỳ Chương 1–3"
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.cardAlt,
                    color: colors.text,
                    fontSize: 15,
                    fontWeight: '600',
                    height: 46,
                  },
                  WEB_INPUT_CLEAN,
                ]}
              />
            </View>

            <View style={{ gap: 7 }}>
              <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.textSecondary }}>
                Mô tả ngắn
              </Text>
              <TextInput
                value={description}
                onChangeText={t => {
                  markDirty();
                  setDescription(t);
                }}
                multiline
                spellCheck={false}
                autoCorrect={false}
                placeholder="Ghi chú phạm vi kiến thức, chương mục ôn tập..."
                placeholderTextColor={colors.textMuted}
                style={[
                  styles.input,
                  {
                    minHeight: 82,
                    textAlignVertical: 'top',
                    backgroundColor: colors.cardAlt,
                    color: colors.text,
                    lineHeight: 21,
                  },
                  WEB_INPUT_CLEAN,
                ]}
              />
            </View>
          </View>

          {/* Card 2: Time Limit + Default Mode + Apple iOS Switches */}
          <View
            style={[
              styles.formCard,
              { backgroundColor: colors.card, borderRadius: 24, padding: 24, gap: 20 },
              Platform.OS === 'web'
                ? ({
                    boxShadow: colors.isDark
                      ? '0 8px 24px -6px rgba(0,0,0,0.48)'
                      : '0 8px 24px -8px rgba(15,23,42,0.07)',
                  } as unknown as ViewStyle)
                : softShadow(colors.isDark, 'sm'),
            ]}
          >
            <View style={{ flexDirection: isTablet ? 'row' : 'column', gap: 16 }}>
              {/* Time Limit + Quick Presets */}
              <View style={{ flex: 1, gap: 8 }}>
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.textSecondary }}>
                  Thời gian làm bài (phút)
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <TextInput
                    value={timeLimitText}
                    onChangeText={t => {
                      markDirty();
                      setTimeLimitText(t);
                    }}
                    keyboardType="number-pad"
                    style={[
                      styles.input,
                      {
                        width: 82,
                        height: 44,
                        textAlign: 'center',
                        fontSize: 16,
                        fontWeight: '700',
                        backgroundColor: colors.cardAlt,
                        color: colors.text,
                      },
                      WEB_INPUT_CLEAN,
                    ]}
                  />
                  <View style={{ flexDirection: 'row', gap: 5, flex: 1, flexWrap: 'wrap' }}>
                    {[15, 30, 45, 60].map(mins => {
                      const active = timeLimitText === String(mins);
                      return (
                        <Pressable
                          key={mins}
                          onPress={() => {
                            haptics.playSelect();
                            markDirty();
                            setTimeLimitText(String(mins));
                          }}
                          style={[
                            {
                              paddingHorizontal: 10,
                              height: 36,
                              borderRadius: 10,
                              alignItems: 'center',
                              justifyContent: 'center',
                              backgroundColor: active ? colors.primarySoft : colors.cardAlt,
                            },
                            Platform.OS === 'web'
                              ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                              : undefined,
                          ]}
                        >
                          <Text
                            style={{
                              fontSize: 12.5,
                              fontWeight: active ? '700' : '500',
                              color: active ? colors.primary : colors.textSecondary,
                            }}
                          >
                            {mins}p
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </View>

              {/* Floating macOS Mode Switcher */}
              <View style={{ flex: 1, gap: 8 }}>
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.textSecondary }}>
                  Chế độ mặc định
                </Text>
                {/* Sliding macOS Mode Switcher (Luyện tập | Thi thử) */}
                <SlidingSegmentedControl
                  options={[
                    {
                      id: 'practice',
                      label: 'Luyện tập',
                      icon: <Ionicons name="bulb-outline" size={15} color={colors.textMuted} />,
                      activeIcon: <Ionicons name="bulb-outline" size={15} color={colors.primary} />,
                    },
                    {
                      id: 'exam',
                      label: 'Thi thử',
                      icon: <Ionicons name="timer-outline" size={15} color={colors.textMuted} />,
                      activeIcon: <Ionicons name="timer-outline" size={15} color={colors.primary} />,
                    },
                  ]}
                  value={defaultMode}
                  onChange={next => {
                    markDirty();
                    setDefaultMode(next);
                  }}
                  trackBg={colors.cardAlt}
                  activeBg={colors.card}
                  activeTextColor={colors.text}
                  inactiveTextColor={colors.textSecondary}
                  height={36}
                  padding={4}
                  borderRadius={13}
                  fontSize={13}
                />
              </View>
            </View>

            {/* Clean Apple iOS Toggle Rows */}
            <View style={{ borderRadius: 16, backgroundColor: colors.cardAlt, overflow: 'hidden' }}>
              <View style={[styles.switchRow, { paddingHorizontal: 16, paddingVertical: 14 }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                  <View
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 10,
                      backgroundColor: colors.card,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Ionicons name="shuffle-outline" size={16} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14.5, fontWeight: '600', color: colors.text }}>
                      Đảo thứ tự câu hỏi
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.textMuted }}>
                      Xáo trộn câu mỗi khi bắt đầu bài thi
                    </Text>
                  </View>
                </View>
                <StudioToggleSwitch
                  value={shuffleQuestions}
                  onValueChange={v => {
                    markDirty();
                    setShuffleQuestions(v);
                  }}
                  activeColor={colors.success}
                  inactiveColor={colors.isDark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)'}
                />
              </View>

              <View style={[styles.hairline, { backgroundColor: colors.separator, marginLeft: 62 }]} />

              <View style={[styles.switchRow, { paddingHorizontal: 16, paddingVertical: 14 }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                  <View
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 10,
                      backgroundColor: colors.card,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Ionicons name="swap-horizontal-outline" size={16} color={colors.primary} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14.5, fontWeight: '600', color: colors.text }}>
                      Đảo thứ tự đáp án A/B/C/D
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.textMuted }}>
                      Tránh học thuộc vị trí phương án
                    </Text>
                  </View>
                </View>
                <StudioToggleSwitch
                  value={shuffleOptions}
                  onValueChange={v => {
                    markDirty();
                    setShuffleOptions(v);
                  }}
                  activeColor={colors.success}
                  inactiveColor={colors.isDark ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)'}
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

      {/* SMART IMPORT 2.0 INTERACTIVE WORKBENCH MODAL */}
      <SmartImportWorkbenchModal
        visible={importModalOpen}
        mode="builder"
        colors={colors}
        currentSubject={subject}
        existingQuestions={questions.filter(q => q.content.trim().length > 0)}
        defaultGroupId={activeGroupId || groups[0]?.id}
        onClose={() => setImportModalOpen(false)}
        onCommitImport={handleCommitWorkbenchImport}
        showToast={showToast}
      />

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
          <SpringModalCard
            style={[
              styles.modalCard,
              {
                maxWidth: 480,
                backgroundColor: colors.card,
                borderRadius: 28,
                padding: 24,
                gap: 16,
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
            <View style={styles.spaceBetween}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
                <View
                  style={[
                    styles.modalIconBadge,
                    { backgroundColor: colors.primarySoft, width: 40, height: 40, borderRadius: 13 },
                  ]}
                >
                  <Ionicons name="sparkles" size={18} color={colors.primary} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontSize: 18, fontWeight: '700', color: colors.text, letterSpacing: -0.35 }}>
                    Trợ lý AI hàng loạt
                  </Text>
                  <Text style={{ fontSize: 12.5, color: colors.textMuted }}>
                    Giải đáp án, viết giải thích hoặc phân loại dạng bài
                  </Text>
                </View>
              </View>
              {!batchExplainRunning && (
                <Pressable
                  onPress={() => {
                    haptics.playSelect();
                    setBatchExplainOpen(false);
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
              )}
            </View>

            {/* Floating macOS Sliding 3-Mode Segmented Control */}
            <SlidingSegmentedControl
              options={[
                { id: 'solve', label: 'Tự giải Đ/A', subtitle: `Thiếu ${missingAnswerCount}` },
                { id: 'explain', label: 'Giải thích', subtitle: `Thiếu ${missingExplanationCount}` },
                { id: 'tag', label: 'Gắn Tag', subtitle: `Thiếu ${missingTagCount}` },
              ]}
              value={batchAiMode}
              onChange={next => {
                if (!batchExplainRunning) setBatchAiMode(next);
              }}
              trackBg={colors.cardAlt}
              activeBg={colors.card}
              activeTextColor={colors.text}
              inactiveTextColor={colors.textSecondary}
              height={46}
              padding={4}
              borderRadius={14}
            />

            {/* Concise Visual Status Card */}
            <View style={{ padding: 14, borderRadius: 16, backgroundColor: colors.cardAlt, gap: 5 }}>
              <Text style={{ fontSize: 14, fontWeight: '700', color: colors.text }}>
                {batchAiMode === 'solve'
                  ? `${missingAnswerCount} / ${questions.length} câu chưa có đáp án`
                  : batchAiMode === 'tag'
                  ? `${missingTagCount} / ${questions.length} câu chưa gắn Tag`
                  : `${missingExplanationCount} / ${questions.length} câu chưa có lời giải`}
              </Text>
              <Text style={{ fontSize: 12.5, color: colors.textSecondary, lineHeight: 19 }}>
                {batchAiMode === 'solve'
                  ? 'AI tính từng cụm 5 câu, chọn A/B/C/D, ghi lời giải chi tiết và gắn cờ câu chưa chắc chắn.'
                  : batchAiMode === 'tag'
                  ? 'Tự động gom nhóm theo chủ đề để thống kê điểm yếu theo từng dạng bài.'
                  : 'Tạo lời giải ngắn gọn để xem tức thì 100% offline sau khi bấm Lưu đề.'}
              </Text>
            </View>

            {/* Scope Selector */}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {(
                [
                  {
                    onlyMissing: true,
                    label: `Chỉ câu thiếu (${
                      batchAiMode === 'solve'
                        ? missingAnswerCount
                        : batchAiMode === 'tag'
                        ? missingTagCount
                        : missingExplanationCount
                    })`,
                  },
                  { onlyMissing: false, label: `Chạy toàn bộ (${questions.length})` },
                ] as const
              ).map(opt => {
                const active = batchExplainOnlyMissing === opt.onlyMissing;
                return (
                  <Pressable
                    key={String(opt.onlyMissing)}
                    disabled={batchExplainRunning}
                    onPress={() => {
                      haptics.playSelect();
                      setBatchExplainOnlyMissing(opt.onlyMissing);
                    }}
                    style={[
                      {
                        flex: 1,
                        height: 38,
                        borderRadius: 12,
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: active ? colors.primarySoft : colors.cardAlt,
                      },
                      Platform.OS === 'web'
                        ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                        : undefined,
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: active ? '700' : '500',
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
                    Đang xử lý...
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
                    height: 7,
                    borderRadius: 4,
                    backgroundColor: colors.cardAlt,
                    overflow: 'hidden',
                    position: 'relative',
                  }}
                >
                  <View
                    style={{
                      height: '100%',
                      borderRadius: 4,
                      backgroundColor: colors.primary,
                      width: `${
                        batchExplainProgress.total > 0
                          ? Math.round((batchExplainProgress.done / batchExplainProgress.total) * 100)
                          : 0
                      }%`,
                    }}
                  />
                  <ShimmerSweep active tint="rgba(255,255,255,0.45)" />
                </View>
              </View>
            )}

            {/* Crisp Rounded 14px Footer Actions */}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {batchExplainRunning ? (
                <Pressable
                  onPress={() => {
                    haptics.playSelect();
                    batchAbortRef.current = true;
                  }}
                  style={({ pressed }) => [
                    {
                      flex: 1,
                      height: 44,
                      borderRadius: 14,
                      backgroundColor: colors.dangerSoft,
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: pressed ? 0.72 : 1,
                    },
                    Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
                  ]}
                >
                  <Text style={{ fontSize: 13.5, fontWeight: '700', color: colors.danger }}>
                    Dừng lại (giữ phần đã xong)
                  </Text>
                </Pressable>
              ) : (
                <>
                  <Pressable
                    onPress={() => {
                      haptics.playSelect();
                      setBatchExplainOpen(false);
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
                      Đóng
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={handleRunBatchAutoExplain}
                    style={({ pressed }) => [
                      { flex: 1, borderRadius: 14, overflow: 'hidden', opacity: pressed ? 0.85 : 1 },
                      Platform.OS === 'web'
                        ? ({
                            cursor: 'pointer',
                            boxShadow: `0 8px 20px -6px ${hexToRgba(colors.primary, 0.5)}`,
                          } as unknown as ViewStyle)
                        : undefined,
                    ]}
                  >
                    <LinearGradient
                      colors={[hexToRgba(colors.primary, 0.88), colors.primary]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 1 }}
                      style={{
                        height: 44,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 7,
                      }}
                    >
                      <Ionicons name="sparkles" size={16} color="#FFFFFF" />
                      <Text style={{ fontSize: 14, fontWeight: '700', color: '#FFFFFF' }}>
                        {batchAiMode === 'solve'
                          ? 'Bắt đầu AI tự giải'
                          : batchAiMode === 'tag'
                          ? 'Bắt đầu phân loại Tag'
                          : 'Bắt đầu điền lời giải'}
                      </Text>
                    </LinearGradient>
                  </Pressable>
                </>
              )}
            </View>
          </SpringModalCard>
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
          <SpringModalCard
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
              <Pressable
                onPress={() => {
                  haptics.playSelect();
                  setKeyModalOpen(false);
                }}
                style={({ pressed }) => [
                  {
                    height: 42,
                    paddingHorizontal: 18,
                    borderRadius: 13,
                    backgroundColor: colors.cardAlt,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: pressed ? 0.72 : 1,
                  },
                  Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
                ]}
              >
                <Text style={{ fontSize: 13.5, fontWeight: '600', color: colors.textSecondary }}>
                  Hủy
                </Text>
              </Pressable>
              <Pressable
                onPress={handleApplyStandaloneKey}
                style={({ pressed }) => [
                  {
                    height: 42,
                    paddingHorizontal: 20,
                    borderRadius: 13,
                    backgroundColor: colors.success,
                    alignItems: 'center',
                    justifyContent: 'center',
                    opacity: pressed ? 0.85 : 1,
                  },
                  Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
                ]}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' }}>
                  Áp dụng ngay
                </Text>
              </Pressable>
            </View>
          </SpringModalCard>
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
            <View style={{ gap: 9, marginTop: 4 }}>
              <Pressable
                onPress={handleSaveAll}
                style={({ pressed }) => [
                  {
                    height: 46,
                    borderRadius: 14,
                    backgroundColor: colors.primary,
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 6,
                    opacity: pressed ? 0.85 : 1,
                  },
                  Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
                ]}
              >
                <Ionicons name="checkmark" size={17} color="#FFFFFF" />
                <Text style={{ color: '#FFFFFF', fontSize: 14, fontWeight: '700' }}>
                  Lưu & Thoát
                </Text>
              </Pressable>
              <View style={{ flexDirection: 'row', gap: 9 }}>
                <Pressable
                  onPress={() => {
                    haptics.playSelect();
                    setExitConfirmOpen(false);
                  }}
                  style={({ pressed }) => [
                    {
                      flex: 1,
                      height: 42,
                      borderRadius: 13,
                      backgroundColor: colors.cardAlt,
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: pressed ? 0.72 : 1,
                    },
                    Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
                  ]}
                >
                  <Text style={{ color: colors.text, fontSize: 13.5, fontWeight: '600' }}>
                    Tiếp tục sửa
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    haptics.playSelect();
                    setExitConfirmOpen(false);
                    onClose();
                  }}
                  style={({ pressed }) => [
                    {
                      flex: 1,
                      height: 42,
                      borderRadius: 13,
                      backgroundColor: colors.dangerSoft,
                      alignItems: 'center',
                      justifyContent: 'center',
                      opacity: pressed ? 0.72 : 1,
                    },
                    Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
                  ]}
                >
                  <Text style={{ color: colors.danger, fontSize: 13.5, fontWeight: '600' }}>
                    Thoát không lưu
                  </Text>
                </Pressable>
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
  headerIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    height: 38,
    borderRadius: 12,
  },
  closeBtnCircle: { width: 38, height: 38 },
  inlineTitleInput: {
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.25,
    paddingVertical: 1,
  },
  topCenter: { alignItems: 'center', justifyContent: 'center' },
  topSegmentTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 13,
    padding: 4,
    gap: 3,
  },
  topSegmentPill: {
    paddingHorizontal: 15,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  importPillBtn: { gap: 6, paddingHorizontal: 14, height: 38 },
  savePillBtn: { gap: 5, paddingHorizontal: 16, height: 38 },

  // Studio Workspace
  studioShell: {
    flex: 1,
    maxWidth: 1280,
    width: '100%',
    alignSelf: 'center',
    gap: 20,
    paddingTop: 4,
  },
  deckRail: {
    borderRadius: 24,
    overflow: 'hidden',
  },
  deckHeaderStack: {
    paddingHorizontal: 14,
    paddingTop: 16,
    paddingBottom: 10,
    gap: 10,
  },
  deckToolStrip: {
    flexDirection: 'row',
    gap: 6,
  },
  deckToolChip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 32,
    borderRadius: 10,
  },
  filterMissingPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 9,
  },
  deckHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 6,
  },
  tinyCount: { paddingHorizontal: 8, paddingVertical: 2.5, borderRadius: 8 },
  deckMiniPill: { paddingHorizontal: 9, height: 26 },
  deckIconBtn: { width: 28, height: 28 },
  slideThumbCard: {
    borderRadius: 15,
    padding: 13,
    paddingLeft: 15,
    gap: 6,
    position: 'relative',
    overflow: 'hidden',
  },
  slideActiveRail: {
    position: 'absolute',
    left: 0,
    top: 10,
    bottom: 10,
    width: 3.5,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
  },
  slideReadyChip: {
    minWidth: 22,
    height: 20,
    paddingHorizontal: 6,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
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
    padding: 26,
    gap: 18,
    position: 'relative',
    overflow: 'hidden',
  },
  promptTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },
  slideNumBadge: { paddingHorizontal: 11, paddingVertical: 5, borderRadius: 10 },
  typeSegment: {
    flexDirection: 'row',
    borderRadius: 11,
    padding: 3,
    gap: 2,
  },
  typeTabBtn: {
    paddingHorizontal: 12,
    paddingVertical: 5.5,
    borderRadius: 8.5,
  },
  stageIconBtn: { width: 32, height: 32 },
  stageIconSquare: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroPromptInput: {
    fontSize: 21,
    fontWeight: '600',
    lineHeight: 31,
    minHeight: 82,
    textAlignVertical: 'top',
    letterSpacing: -0.35,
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

  // 2x2 Tactile Studio Option Cards
  optionsBentoGrid: { gap: 14 },
  optionBentoCard: {
    padding: 18,
    gap: 12,
    minHeight: 118,
    justifyContent: 'space-between',
    position: 'relative',
    overflow: 'hidden',
  },
  optionLetterBadge: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  correctCircleCheck: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  correctToggleBtn: {
    gap: 4,
    paddingHorizontal: 10,
    height: 28,
  },
  optionCardInput: {
    fontSize: 15.5,
    fontWeight: '500',
    lineHeight: 23,
    minHeight: 44,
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
