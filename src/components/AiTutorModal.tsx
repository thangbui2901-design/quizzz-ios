import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Modal,
  Pressable,
  ScrollView,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { BlurView } from 'expo-blur';
import Ionicons from './AppIcon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Question } from '../types';
import {
  AppColors,
  MODAL_SUPPORTED_ORIENTATIONS,
  softShadow,
  useResponsive,
} from '../theme/theme';
import {
  geminiAiService,
  GeminiThinkingLevel,
  THINKING_LEVEL_META,
} from '../services/geminiAi';
import { haptics } from '../utils/haptics';
import { SpringModalCard, ShimmerSweep } from './AnimatedPrimitives';

export interface AiTutorContext {
  question: Question;
  questionNumber?: number;
  userAnswer?: string | null;
  subjectName?: string;
  canSaveExplanation?: boolean;
}

interface AiTutorModalProps {
  visible: boolean;
  context: AiTutorContext | null;
  colors: AppColors;
  onClose: () => void;
  onSaveExplanation?: (questionId: string, explanation: string) => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  isInitialExplanation?: boolean;
  streaming?: boolean;
  error?: boolean;
}

const QUICK_PROMPTS = [
  { label: 'Cho ví dụ dễ hiểu', prompt: 'Cho 1 ví dụ thực tế ngắn gọn dễ hiểu để minh họa câu này.' },
  { label: 'Vì sao các đáp án khác sai?', prompt: 'Giải thích ngắn gọn vì sao các đáp án còn lại sai.' },
  { label: 'Tóm tắt 1 dòng', prompt: 'Tóm tắt bản chất câu này trong đúng 1 câu ngắn để dễ nhớ.' },
  { label: 'Thử câu tương tự', prompt: 'Đặt 1 câu trắc nghiệm tương tự kèm đáp án ngắn để mình tự kiểm tra.' },
];

const THINKING_CYCLE: GeminiThinkingLevel[] = ['minimal', 'low', 'medium', 'high'];

const WEB_INPUT_CLEAN: ViewStyle | undefined =
  Platform.OS === 'web'
    ? ({ outlineStyle: 'none', outlineWidth: 0 } as unknown as ViewStyle)
    : undefined;

/**
 * Clean inline Markdown renderer for assistant prose:
 * Properly renders **bold**, *italic*, `code`, and tidy bullet lines without ever showing raw `**`.
 */
export function FormattedProse({
  text,
  colors,
  isError = false,
}: {
  text: string;
  colors: AppColors;
  isError?: boolean;
}) {
  const baseColor = isError ? colors.danger : colors.text;
  const lines = text.split('\n');

  const renderInline = (line: string, lineKey: string) => {
    const tokens = line.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g);
    return tokens.map((part, idx) => {
      if (!part) return null;
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        return (
          <Text key={`${lineKey}-${idx}`} style={{ fontWeight: '700', color: baseColor }}>
            {part.slice(2, -2)}
          </Text>
        );
      }
      if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        return (
          <Text key={`${lineKey}-${idx}`} style={{ fontStyle: 'italic', color: baseColor }}>
            {part.slice(1, -1)}
          </Text>
        );
      }
      if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
        return (
          <Text
            key={`${lineKey}-${idx}`}
            style={{
              fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
              fontSize: 13,
              backgroundColor: colors.cardAlt,
              color: colors.primary,
            }}
          >
            {` ${part.slice(1, -1)} `}
          </Text>
        );
      }
      return <Text key={`${lineKey}-${idx}`}>{part}</Text>;
    });
  };

  return (
    <View style={{ gap: 8 }}>
      {lines.map((rawLine, i) => {
        const trimmed = rawLine.trim();
        if (!trimmed) return null;

        const bulletMatch = trimmed.match(/^(?:[•\-*]|\d+\.)\s+(.*)$/);
        if (bulletMatch) {
          return (
            <View key={`ln-${i}`} style={styles.bulletRow}>
              <View style={[styles.bulletDot, { backgroundColor: colors.textMuted }]} />
              <Text style={[styles.proseText, { color: baseColor, flex: 1 }]}>
                {renderInline(bulletMatch[1], `b-${i}`)}
              </Text>
            </View>
          );
        }

        return (
          <Text key={`ln-${i}`} style={[styles.proseText, { color: baseColor }]}>
            {renderInline(trimmed, `p-${i}`)}
          </Text>
        );
      })}
    </View>
  );
}

/**
 * Calm, Borderless Apple-Notes × Claude Editorial Tutor Sheet:
 * Zero boxed bubbles, zero heavy borders, zero sparkle clutter — pure readable typography.
 */
export function AiTutorModal({
  visible,
  context,
  colors,
  onClose,
  onSaveExplanation,
}: AiTutorModalProps) {
  const insets = useSafeAreaInsets();
  const { isTablet } = useResponsive();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [contextExpanded, setContextExpanded] = useState(false);
  const [interactionId, setInteractionId] = useState<string | undefined>(undefined);
  const [thinkingLevel, setThinkingLevel] = useState<GeminiThinkingLevel>('medium');
  const [savedExplanation, setSavedExplanation] = useState(false);

  const runTokenRef = useRef(0);

  useEffect(() => {
    if (!visible || !context) return;

    const myRun = ++runTokenRef.current;
    setMessages([]);
    setInputText('');
    setInteractionId(undefined);
    setContextExpanded(false);
    setSavedExplanation(false);

    (async () => {
      const savedLevel = await geminiAiService.getThinkingLevel();
      if (runTokenRef.current !== myRun) return;
      setThinkingLevel(savedLevel);

      const assistantMsgId = `ai-init-${Date.now()}`;
      setMessages([
        {
          id: assistantMsgId,
          role: 'assistant',
          text: '',
          isInitialExplanation: true,
          streaming: true,
        },
      ]);
      setIsBusy(true);

      try {
        const result = await geminiAiService.streamTutorTurn({
          question: context.question,
          userAnswer: context.userAnswer,
          subjectName: context.subjectName,
          thinkingOverride: savedLevel,
          onChunk: (_delta, fullText) => {
            if (runTokenRef.current !== myRun) return;
            setMessages(prev =>
              prev.map(m =>
                m.id === assistantMsgId ? { ...m, text: fullText, streaming: true } : m
              )
            );
          },
        });
        if (runTokenRef.current !== myRun) return;
        setInteractionId(result.interactionId);
        setMessages(prev =>
          prev.map(m =>
            m.id === assistantMsgId ? { ...m, text: result.text, streaming: false } : m
          )
        );
        haptics.playCorrect();
      } catch (err: unknown) {
        if (runTokenRef.current !== myRun) return;
        const msg = err instanceof Error ? err.message : 'Không thể kết nối trợ lý học tập.';
        setMessages([
          {
            id: assistantMsgId,
            role: 'assistant',
            text: msg,
            streaming: false,
            error: true,
          },
        ]);
        haptics.playWrong();
      } finally {
        if (runTokenRef.current === myRun) {
          setIsBusy(false);
        }
      }
    })();

    return () => {
      runTokenRef.current += 1;
    };
  }, [visible, context?.question.id, context?.userAnswer]);

  useEffect(() => {
    if (!visible || Platform.OS !== 'web') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, onClose]);

  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 60);
    }
  }, [messages.length, isBusy]);

  const handleCycleThinking = async () => {
    const idx = THINKING_CYCLE.indexOf(thinkingLevel);
    const next = THINKING_CYCLE[(idx + 1) % THINKING_CYCLE.length];
    setThinkingLevel(next);
    await geminiAiService.saveThinkingLevel(next);
    haptics.playSelect();
  };

  const handleSendFollowUp = async (customText?: string) => {
    if (!context || isBusy) return;
    const prompt = (customText ?? inputText).trim();
    if (!prompt) return;

    const myRun = ++runTokenRef.current;
    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      text: prompt,
    };
    const aiMsgId = `ai-${Date.now() + 1}`;
    const historySnapshot = messages
      .filter(m => !m.error && m.text.trim())
      .map(m => ({ role: m.role, text: m.text }));

    setMessages(prev => [
      ...prev,
      userMsg,
      { id: aiMsgId, role: 'assistant', text: '', streaming: true },
    ]);
    if (!customText) setInputText('');
    setIsBusy(true);
    haptics.playSelect();

    try {
      const result = await geminiAiService.streamTutorTurn({
        question: context.question,
        userAnswer: context.userAnswer,
        subjectName: context.subjectName,
        followUpPrompt: prompt,
        previousInteractionId: interactionId,
        historyFallback: historySnapshot,
        thinkingOverride: thinkingLevel,
        onChunk: (_delta, fullText) => {
          if (runTokenRef.current !== myRun) return;
          setMessages(prev =>
            prev.map(m => (m.id === aiMsgId ? { ...m, text: fullText, streaming: true } : m))
          );
        },
      });
      if (runTokenRef.current !== myRun) return;
      if (result.interactionId) setInteractionId(result.interactionId);
      setMessages(prev =>
        prev.map(m => (m.id === aiMsgId ? { ...m, text: result.text, streaming: false } : m))
      );
      haptics.playCorrect();
    } catch (err: unknown) {
      if (runTokenRef.current !== myRun) return;
      const msg = err instanceof Error ? err.message : 'Lỗi khi gửi câu hỏi.';
      setMessages(prev =>
        prev.map(m =>
          m.id === aiMsgId ? { ...m, text: msg, streaming: false, error: true } : m
        )
      );
      haptics.playWrong();
    } finally {
      if (runTokenRef.current === myRun) {
        setIsBusy(false);
      }
    }
  };

  if (!visible || !context) return null;

  const { question, questionNumber, userAnswer, subjectName, canSaveExplanation } = context;
  const correctOpt = question.options.find(o => o.id === question.correctOptionId);
  const userOpt = userAnswer ? question.options.find(o => o.id === userAnswer) : undefined;
  const isRight = Boolean(userAnswer && userAnswer === question.correctOptionId);

  const sheetSurface = colors.isDark ? '#121216' : colors.bg;
  const softPillSurface = colors.isDark ? '#1D1D24' : colors.card;

  const webBlur: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({ backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)' } as unknown as ViewStyle)
      : undefined;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      supportedOrientations={MODAL_SUPPORTED_ORIENTATIONS}
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[
          styles.backdrop,
          {
            backgroundColor: colors.overlay,
            justifyContent: isTablet ? 'center' : 'flex-end',
            alignItems: isTablet ? 'center' : 'stretch',
            padding: isTablet ? 24 : 0,
          },
          webBlur,
        ]}
      >
        {Platform.OS !== 'web' && (
          <BlurView intensity={20} tint={colors.isDark ? 'dark' : 'light'} style={styles.absFill} />
        )}
        <Pressable style={styles.absFill} onPress={onClose} />

        <SpringModalCard
          style={[
            styles.sheet,
            isTablet ? styles.sheetTablet : styles.sheetMobile,
            { backgroundColor: sheetSurface },
            softShadow(colors.isDark, 'lg'),
          ]}
        >
          {/* Minimal Grabber on Mobile */}
          {!isTablet && (
            <View
              style={[
                styles.grabber,
                {
                  backgroundColor: colors.isDark
                    ? 'rgba(255,255,255,0.18)'
                    : 'rgba(15,23,42,0.16)',
                },
              ]}
            />
          )}

          {/* Clean Borderless Header */}
          <View style={styles.header}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.headerTitle, { color: colors.text }]} numberOfLines={1}>
                Hỏi đáp
              </Text>
              <Text style={{ fontSize: 12, color: colors.textMuted }} numberOfLines={1}>
                {subjectName ? `${subjectName} · ` : ''}
                {questionNumber ? `Câu ${questionNumber}` : 'Giải thích chi tiết'}
              </Text>
            </View>

            {/* Quiet Thinking Level Switcher */}
            <Pressable
              onPress={handleCycleThinking}
              style={({ pressed }) => [
                styles.thinkingBtn,
                { backgroundColor: softPillSurface, opacity: pressed ? 0.65 : 1 },
                Platform.OS === 'web'
                  ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                  : undefined,
              ]}
            >
              <Text style={{ fontSize: 12, fontWeight: '500', color: colors.textSecondary }}>
                Suy nghĩ: {THINKING_LEVEL_META[thinkingLevel].shortLabel}
              </Text>
            </Pressable>

            <Pressable
              onPress={onClose}
              hitSlop={8}
              style={({ pressed }) => [
                styles.closeBtn,
                { backgroundColor: softPillSurface, opacity: pressed ? 0.65 : 1 },
                Platform.OS === 'web'
                  ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                  : undefined,
              ]}
            >
              <Ionicons name="close" size={16} color={colors.textSecondary} />
            </Pressable>
          </View>

          {/* Quiet Flat Question Context Strip (Zero borders!) */}
          <Pressable
            onPress={() => setContextExpanded(v => !v)}
            style={[
              styles.contextStrip,
              { backgroundColor: softPillSurface },
              Platform.OS === 'web' ? ({ cursor: 'pointer' } as unknown as ViewStyle) : undefined,
            ]}
          >
            <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10 }}>
              <Text
                style={{
                  fontSize: 13.5,
                  fontWeight: '600',
                  lineHeight: 19,
                  color: colors.text,
                  flex: 1,
                }}
                numberOfLines={contextExpanded ? undefined : 2}
              >
                {question.content}
              </Text>
              <Ionicons
                name={contextExpanded ? 'chevron-up' : 'chevron-down'}
                size={15}
                color={colors.textMuted}
                style={{ marginTop: 2 }}
              />
            </View>

            <View style={styles.ctxMetaRow}>
              {correctOpt && (
                <View style={styles.ctxInlineMeta}>
                  <View style={[styles.metaDot, { backgroundColor: colors.success }]} />
                  <Text style={{ fontSize: 12, color: colors.textSecondary }} numberOfLines={1}>
                    Đáp án{' '}
                    <Text style={{ fontWeight: '600', color: colors.success }}>
                      {correctOpt.id}. {correctOpt.text.slice(0, 42)}
                      {correctOpt.text.length > 42 ? '…' : ''}
                    </Text>
                  </Text>
                </View>
              )}
              {userOpt && !isRight && (
                <View style={styles.ctxInlineMeta}>
                  <View style={[styles.metaDot, { backgroundColor: colors.danger }]} />
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>
                    Đã chọn <Text style={{ fontWeight: '600', color: colors.danger }}>{userOpt.id}</Text>
                  </Text>
                </View>
              )}
            </View>
          </Pressable>

          {/* Open Borderless Reading & Conversation Canvas */}
          <ScrollView
            ref={scrollRef}
            style={{ flex: 1 }}
            contentContainerStyle={styles.chatBody}
            showsVerticalScrollIndicator={false}
          >
            {messages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              return (
                <View
                  key={msg.id}
                  style={[
                    styles.msgRow,
                    idx > 0 && !isUser && { marginTop: 6 },
                    isUser ? { alignItems: 'flex-end' } : { alignItems: 'flex-start' },
                  ]}
                >
                  {isUser ? (
                    <View style={[styles.userPill, { backgroundColor: softPillSurface }]}>
                      <Text style={{ fontSize: 14.5, lineHeight: 21, color: colors.text, fontWeight: '500' }}>
                        {msg.text}
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.assistantBlock}>
                      {msg.streaming && !msg.text ? (
                        <View
                          style={{
                            width: '100%',
                            gap: 8,
                            padding: 12,
                            borderRadius: 14,
                            backgroundColor: softPillSurface,
                            overflow: 'hidden',
                          }}
                        >
                          <ShimmerSweep
                            active
                            tint={colors.isDark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.72)'}
                          />
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <ActivityIndicator size="small" color={colors.primary} />
                            <Text style={{ fontSize: 13, fontWeight: '600', color: colors.textSecondary }}>
                              Đang suy luận & giải thích...
                            </Text>
                          </View>
                          <View style={{ height: 9, width: '78%', borderRadius: 5, backgroundColor: colors.separator }} />
                          <View style={{ height: 9, width: '56%', borderRadius: 5, backgroundColor: colors.separator }} />
                        </View>
                      ) : (
                        <FormattedProse
                          text={msg.streaming ? `${msg.text}▍` : msg.text}
                          colors={colors}
                          isError={msg.error}
                        />
                      )}

                      {msg.isInitialExplanation &&
                        !msg.streaming &&
                        !msg.error &&
                        canSaveExplanation &&
                        onSaveExplanation && (
                          <Pressable
                            onPress={() => {
                              if (savedExplanation) return;
                              onSaveExplanation(question.id, msg.text);
                              setSavedExplanation(true);
                              haptics.playCorrect();
                            }}
                            style={({ pressed }) => [
                              styles.quietActionBtn,
                              { opacity: pressed ? 0.6 : 1 },
                              Platform.OS === 'web'
                                ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                                : undefined,
                            ]}
                          >
                            <Ionicons
                              name={savedExplanation ? 'checkmark-circle' : 'bookmark-outline'}
                              size={14}
                              color={savedExplanation ? colors.success : colors.textMuted}
                            />
                            <Text
                              style={{
                                fontSize: 12.5,
                                fontWeight: '500',
                                color: savedExplanation ? colors.success : colors.textMuted,
                              }}
                            >
                              {savedExplanation ? 'Đã lưu vào câu hỏi' : 'Lưu làm lời giải câu hỏi'}
                            </Text>
                          </Pressable>
                        )}
                    </View>
                  )}
                </View>
              );
            })}
          </ScrollView>

          {/* Clean Borderless Quick Follow-up Chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ flexGrow: 0 }}
            contentContainerStyle={styles.chipsRow}
          >
            {QUICK_PROMPTS.map(item => (
              <Pressable
                key={item.label}
                disabled={isBusy}
                onPress={() => handleSendFollowUp(item.prompt)}
                style={({ pressed }) => [
                  styles.suggestionChip,
                  {
                    backgroundColor: softPillSurface,
                    opacity: isBusy ? 0.4 : pressed ? 0.68 : 1,
                  },
                  Platform.OS === 'web'
                    ? ({ cursor: isBusy ? 'default' : 'pointer' } as unknown as ViewStyle)
                    : undefined,
                ]}
              >
                <Text style={{ fontSize: 12.5, fontWeight: '500', color: colors.textSecondary }}>
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          {/* Sleek Borderless Floating Pill Composer */}
          <View
            style={[
              styles.composerWrap,
              { paddingBottom: Math.max(insets.bottom, 14) },
            ]}
          >
            <View style={[styles.composerPill, { backgroundColor: softPillSurface }]}>
              <TextInput
                value={inputText}
                onChangeText={setInputText}
                placeholder="Hỏi thêm về câu này..."
                placeholderTextColor={colors.textMuted}
                returnKeyType="send"
                onSubmitEditing={() => handleSendFollowUp()}
                editable={!isBusy}
                style={[styles.composerInput, { color: colors.text }, WEB_INPUT_CLEAN]}
              />
              <Pressable
                disabled={isBusy || !inputText.trim()}
                onPress={() => handleSendFollowUp()}
                style={({ pressed }) => [
                  styles.sendBtn,
                  {
                    backgroundColor:
                      isBusy || !inputText.trim()
                        ? colors.isDark
                          ? 'rgba(255,255,255,0.08)'
                          : 'rgba(15,23,42,0.07)'
                        : colors.primary,
                    opacity: pressed ? 0.72 : 1,
                  },
                  Platform.OS === 'web'
                    ? ({
                        cursor: isBusy || !inputText.trim() ? 'default' : 'pointer',
                      } as unknown as ViewStyle)
                    : undefined,
                ]}
              >
                {isBusy ? (
                  <ActivityIndicator size="small" color={colors.textMuted} />
                ) : (
                  <Ionicons
                    name="arrow-up"
                    size={16}
                    color={inputText.trim() ? '#FFFFFF' : colors.textMuted}
                  />
                )}
              </Pressable>
            </View>
          </View>
        </SpringModalCard>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  absFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  backdrop: {
    flex: 1,
  },
  sheet: {
    overflow: 'hidden',
  },
  sheetMobile: {
    width: '100%',
    height: '86%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  sheetTablet: {
    width: '100%',
    maxWidth: 560,
    height: '82%',
    maxHeight: 720,
    borderRadius: 26,
  },
  grabber: {
    width: 36,
    height: 4,
    borderRadius: 999,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.35,
  },
  thinkingBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contextStrip: {
    marginHorizontal: 18,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 16,
    gap: 6,
  },
  ctxMetaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  ctxInlineMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: '100%',
  },
  metaDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  chatBody: {
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 16,
    gap: 16,
  },
  msgRow: {
    width: '100%',
  },
  userPill: {
    maxWidth: '82%',
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 20,
    borderBottomRightRadius: 6,
  },
  assistantBlock: {
    width: '100%',
    gap: 10,
  },
  proseText: {
    fontSize: 15,
    lineHeight: 24,
    letterSpacing: -0.1,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingLeft: 2,
  },
  bulletDot: {
    width: 4.5,
    height: 4.5,
    borderRadius: 2.25,
    marginTop: 10,
  },
  quietActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  chipsRow: {
    paddingHorizontal: 18,
    paddingBottom: 10,
    gap: 8,
  },
  suggestionChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 999,
  },
  composerWrap: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  composerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 24,
    paddingLeft: 16,
    paddingRight: 6,
    paddingVertical: 5,
    gap: 8,
  },
  composerInput: {
    flex: 1,
    height: 36,
    fontSize: 14.5,
  },
  sendBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
