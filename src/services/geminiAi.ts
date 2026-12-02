import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { GoogleGenAI } from '@google/genai';
import { Question, Quiz, QuizAttempt } from '../types';
import { generateId } from '../utils/parser';

const GEMINI_KEY_STORAGE = '@quiznote/gemini_api_key';
const GEMINI_MODEL_STORAGE = '@quiznote/gemini_model';
const GEMINI_THINKING_STORAGE = '@quiznote/gemini_thinking_level';

export type GeminiModelId = 'gemini-3.8-flash' | 'gemini-3.5-flash-lite';
export type GeminiThinkingLevel = 'minimal' | 'low' | 'medium' | 'high';

export const DEFAULT_GEMINI_MODEL: GeminiModelId = 'gemini-3.8-flash';
export const DEFAULT_GEMINI_THINKING: GeminiThinkingLevel = 'medium';

export const THINKING_LEVEL_META: Record<
  GeminiThinkingLevel,
  { label: string; shortLabel: string; desc: string }
> = {
  minimal: {
    label: 'Tức thì (Tối thiểu)',
    shortLabel: 'Tức thì',
    desc: 'Phản hồi nhanh nhất, ít suy luận trung gian',
  },
  low: {
    label: 'Nhanh (Thấp)',
    shortLabel: 'Nhanh',
    desc: 'Cân bằng tốc độ cho giải thích ngắn & tạo đề nhanh',
  },
  medium: {
    label: 'Cân bằng (Vừa)',
    shortLabel: 'Vừa',
    desc: 'Khuyên dùng — phân tích chắc chắn, độ chính xác cao',
  },
  high: {
    label: 'Chuyên sâu (Cao)',
    shortLabel: 'Sâu',
    desc: 'Suy luận kỹ câu khó, bài tính toán & phân tích chuyên sâu',
  },
};

export interface AiSlideAttachment {
  base64: string;
  mimeType: string;
}

export interface AiDocumentAttachment {
  base64: string;
  mimeType: string;
  name: string;
}

export interface AiGenerateQuizParams {
  sourceText?: string;
  images?: AiSlideAttachment[];
  document?: AiDocumentAttachment | null;
  count: number;
  difficulty: 'easy' | 'medium' | 'hard';
  subjectName?: string;
  groupId?: string;
}

interface RawGeneratedQuestion {
  content: string;
  options: { id: string; text: string }[];
  correctOptionId: string;
  explanation?: string;
}

const explainCache = new Map<string, string>();

const QUIZ_JSON_SCHEMA = {
  type: 'object',
  properties: {
    questions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          content: { type: 'string' },
          options: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string', enum: ['A', 'B', 'C', 'D'] },
                text: { type: 'string' },
              },
              required: ['id', 'text'],
            },
          },
          correctOptionId: { type: 'string', enum: ['A', 'B', 'C', 'D'] },
          explanation: { type: 'string' },
        },
        required: ['content', 'options', 'correctOptionId', 'explanation'],
      },
    },
  },
  required: ['questions'],
};

const BATCH_EXPLAIN_SCHEMA = {
  type: 'object',
  properties: {
    explanations: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          explanation: { type: 'string' },
        },
        required: ['id', 'explanation'],
      },
    },
  },
  required: ['explanations'],
};

function readEnvApiKey(): string | null {
  const k = process.env.EXPO_PUBLIC_GEMINI_API_KEY?.trim();
  return k && k.length > 10 ? k : null;
}

function normalizeGeminiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  const lower = raw.toLowerCase();
  if (
    lower.includes('api key') ||
    lower.includes('401') ||
    lower.includes('403') ||
    lower.includes('permission')
  ) {
    return 'Gemini API Key chưa hợp lệ hoặc bị từ chối. Vui lòng kiểm tra lại trong Cài đặt → Trợ lý AI.';
  }
  if (lower.includes('429') || lower.includes('quota') || lower.includes('rate')) {
    return 'API Key đang chạm giới hạn tốc độ (429). Chờ vài giây rồi thử lại hoặc giảm mức suy nghĩ / đổi sang 3.5 Flash-Lite.';
  }
  if (lower.includes('network') || lower.includes('fetch')) {
    return 'Không kết nối được tới máy chủ Gemini. Kiểm tra kết nối mạng rồi thử lại.';
  }
  return raw || 'Đã xảy ra lỗi khi gọi Trợ lý AI Gemini.';
}

function stripJsonFences(rawText: string): string {
  return rawText
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

function formatQuestionContextBlock(
  question: Question,
  userAnswer?: string | null,
  subjectName?: string
): string {
  const optionsList =
    question.options && question.options.length > 0
      ? question.options.map(o => `${o.id}. ${o.text}`).join('\n')
      : '';

  const correctOpt = question.options.find(o => o.id === question.correctOptionId);
  const correctText = correctOpt
    ? `${correctOpt.id}. ${correctOpt.text}`
    : question.blankAnswers?.join(' | ') || question.correctOptionId || 'Chưa gắn đáp án';

  const userOpt = userAnswer ? question.options.find(o => o.id === userAnswer) : undefined;
  const userText = userOpt ? `${userOpt.id}. ${userOpt.text}` : userAnswer || 'Chưa chọn';

  return [
    subjectName ? `Môn học: ${subjectName}` : '',
    `Câu hỏi: ${question.content}`,
    optionsList ? `Các phương án:\n${optionsList}` : '',
    `Đáp án đúng: ${correctText}`,
    userAnswer ? `Người học đã chọn: ${userText}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

async function runTextInteraction(params: {
  apiKey: string;
  model: GeminiModelId;
  thinkingLevel: GeminiThinkingLevel;
  systemInstruction: string;
  input: string;
  store?: boolean;
  previousInteractionId?: string;
  onChunk?: (delta: string, fullText: string) => void;
}): Promise<{ text: string; interactionId?: string }> {
  const client = new GoogleGenAI({ apiKey: params.apiKey });
  const canStream = Platform.OS === 'web' && typeof params.onChunk === 'function';

  if (canStream) {
    try {
      const stream = await client.interactions.create({
        model: params.model,
        system_instruction: params.systemInstruction,
        input: params.input,
        store: params.store ?? false,
        previous_interaction_id: params.previousInteractionId,
        generation_config: {
          thinking_level: params.thinkingLevel,
        },
        stream: true,
      });

      let fullText = '';
      let interactionId: string | undefined;

      for await (const event of stream) {
        if (event.event_type === 'step.delta') {
          const delta = event.delta as { type?: string; text?: string } | undefined;
          if (delta?.type === 'text' && delta.text) {
            fullText += delta.text;
            params.onChunk?.(delta.text, fullText);
          }
        } else if (event.event_type === 'interaction.completed') {
          interactionId = event.interaction?.id;
        } else if (event.event_type === 'interaction.created' && !interactionId) {
          interactionId = event.interaction?.id;
        }
      }

      if (fullText.trim()) {
        return { text: fullText.trim(), interactionId };
      }
    } catch {
      // Fallback to unary call if streaming transport fails in browser/proxy
    }
  }

  const res = await client.interactions.create({
    model: params.model,
    system_instruction: params.systemInstruction,
    input: params.input,
    store: params.store ?? false,
    previous_interaction_id: params.previousInteractionId,
    generation_config: {
      thinking_level: params.thinkingLevel,
    },
  });

  const text = (res.output_text || '').trim();
  if (text && params.onChunk) {
    params.onChunk(text, text);
  }
  return { text, interactionId: res.id };
}

export const geminiAiService = {
  async getApiKey(): Promise<string | null> {
    try {
      const saved = await AsyncStorage.getItem(GEMINI_KEY_STORAGE);
      if (saved && saved.trim().length > 10) return saved.trim();
    } catch {
      // ignore
    }
    return readEnvApiKey();
  },

  async saveApiKey(apiKey: string): Promise<void> {
    const clean = apiKey.trim();
    if (!clean) {
      await AsyncStorage.removeItem(GEMINI_KEY_STORAGE);
      return;
    }
    await AsyncStorage.setItem(GEMINI_KEY_STORAGE, clean);
  },

  async clearApiKey(): Promise<void> {
    await AsyncStorage.removeItem(GEMINI_KEY_STORAGE);
  },

  async getModel(): Promise<GeminiModelId> {
    try {
      const saved = await AsyncStorage.getItem(GEMINI_MODEL_STORAGE);
      if (saved === 'gemini-3.8-flash' || saved === 'gemini-3.5-flash-lite') {
        return saved;
      }
    } catch {
      // ignore
    }
    return DEFAULT_GEMINI_MODEL;
  },

  async saveModel(model: GeminiModelId): Promise<void> {
    await AsyncStorage.setItem(GEMINI_MODEL_STORAGE, model);
  },

  async getThinkingLevel(): Promise<GeminiThinkingLevel> {
    try {
      const saved = await AsyncStorage.getItem(GEMINI_THINKING_STORAGE);
      if (saved === 'minimal' || saved === 'low' || saved === 'medium' || saved === 'high') {
        return saved;
      }
    } catch {
      // ignore
    }
    return DEFAULT_GEMINI_THINKING;
  },

  async saveThinkingLevel(level: GeminiThinkingLevel): Promise<void> {
    await AsyncStorage.setItem(GEMINI_THINKING_STORAGE, level);
  },

  async getRuntimeSummary(): Promise<{
    hasKey: boolean;
    model: GeminiModelId;
    thinkingLevel: GeminiThinkingLevel;
  }> {
    const [k, model, thinkingLevel] = await Promise.all([
      this.getApiKey(),
      this.getModel(),
      this.getThinkingLevel(),
    ]);
    return { hasKey: Boolean(k), model, thinkingLevel };
  },

  async testConnection(): Promise<string> {
    const apiKey = await this.getApiKey();
    if (!apiKey) {
      throw new Error('Chưa nhập Gemini API Key.');
    }
    const [model, thinkingLevel] = await Promise.all([
      this.getModel(),
      this.getThinkingLevel(),
    ]);
    try {
      const { text } = await runTextInteraction({
        apiKey,
        model,
        thinkingLevel,
        systemInstruction: 'Trả lời siêu ngắn gọn bằng tiếng Việt.',
        input: 'Xác nhận kết nối thành công với Quizzz trong đúng 1 câu ngắn.',
        store: false,
      });
      return text || 'Kết nối Gemini thành công!';
    } catch (err) {
      throw new Error(normalizeGeminiError(err));
    }
  },

  /**
   * Streaming AI Tutor turn — supports initial question breakdown AND stateful multi-turn follow-ups.
   */
  async streamTutorTurn(params: {
    question: Question;
    userAnswer?: string | null;
    subjectName?: string;
    followUpPrompt?: string;
    previousInteractionId?: string;
    historyFallback?: { role: 'user' | 'assistant'; text: string }[];
    thinkingOverride?: GeminiThinkingLevel;
    onChunk?: (delta: string, fullText: string) => void;
  }): Promise<{ text: string; interactionId?: string }> {
    const apiKey = await this.getApiKey();
    if (!apiKey) {
      throw new Error(
        'Chưa cấu hình Gemini API Key. Vào Cài đặt → Trợ lý AI (Gemini) để dán key miễn phí.'
      );
    }

    const [model, savedThinking] = await Promise.all([
      this.getModel(),
      this.getThinkingLevel(),
    ]);
    const thinkingLevel = params.thinkingOverride || savedThinking;

    const systemInstruction =
      'Bạn là gia sư ôn thi đại học. Trả lời thẳng vào vấn đề, không chào hỏi rườm rà, chính xác học thuật, ngắn gọn, mạch lạc bằng tiếng Việt.';

    const isInitial = !params.followUpPrompt;
    let prompt: string;

    if (isInitial) {
      const ctx = formatQuestionContextBlock(
        params.question,
        params.userAnswer,
        params.subjectName
      );
      prompt = [
        ctx,
        '',
        'Hãy giải thích ngắn gọn, rõ ràng theo 3 ý súc tích:',
        '• Vì sao đáp án đúng (chốt kiến thức cốt lõi).',
        params.userAnswer && params.userAnswer !== params.question.correctOptionId
          ? '• Vì sao phương án vừa chọn bị nhầm / bẫy nằm ở đâu.'
          : '• Điểm cần phân biệt với các đáp án gây nhiễu còn lại.',
        '• Mẹo nhớ nhanh trong 1 câu.',
        'Tối đa 160 từ, không dùng bảng markdown.',
      ].join('\n');
    } else if (params.previousInteractionId) {
      prompt = `${params.followUpPrompt}\n(Trả lời ngắn gọn, bám sát câu hỏi đang ôn, tối đa 150 từ.)`;
    } else {
      // Fallback full context if previous_interaction_id wasn't returned
      const ctx = formatQuestionContextBlock(
        params.question,
        params.userAnswer,
        params.subjectName
      );
      const historyLines = (params.historyFallback || [])
        .slice(-4)
        .map(m => `${m.role === 'user' ? 'Học viên' : 'Gia sư'}: ${m.text}`)
        .join('\n');
      prompt = [
        ctx,
        historyLines ? `\nHội thoại trước đó:\n${historyLines}` : '',
        `\nCâu hỏi tiếp theo của học viên: ${params.followUpPrompt}`,
        '(Trả lời ngắn gọn, bám sát câu hỏi trên, tối đa 150 từ.)',
      ]
        .filter(Boolean)
        .join('\n');
    }

    try {
      const result = await runTextInteraction({
        apiKey,
        model,
        thinkingLevel,
        systemInstruction,
        input: prompt,
        store: true,
        previousInteractionId: params.previousInteractionId,
        onChunk: params.onChunk,
      });

      if (!result.text) {
        throw new Error('Gia sư AI không trả về nội dung.');
      }

      if (isInitial) {
        const cacheKey = `${params.question.id}::${params.userAnswer || 'none'}`;
        explainCache.set(cacheKey, result.text);
      }

      return result;
    } catch (err) {
      throw new Error(normalizeGeminiError(err));
    }
  },

  async explainQuestion(params: {
    question: Question;
    userAnswer?: string | null;
    subjectName?: string;
    forceRefresh?: boolean;
  }): Promise<string> {
    const cacheKey = `${params.question.id}::${params.userAnswer || 'none'}`;
    if (!params.forceRefresh && explainCache.has(cacheKey)) {
      return explainCache.get(cacheKey)!;
    }
    const { text } = await this.streamTutorTurn({
      question: params.question,
      userAnswer: params.userAnswer,
      subjectName: params.subjectName,
    });
    return text;
  },

  /**
   * Batch Auto-Explain: fills missing explanations for 10..200 questions in clean chunks of 10.
   */
  async batchExplainQuestions(params: {
    questions: Question[];
    subjectName?: string;
    onProgress?: (done: number, total: number) => void;
    shouldAbort?: () => boolean;
  }): Promise<Record<string, string>> {
    const apiKey = await this.getApiKey();
    if (!apiKey) {
      throw new Error(
        'Chưa cấu hình Gemini API Key. Vào Cài đặt → Trợ lý AI (Gemini) để dán key.'
      );
    }

    const [model, thinkingLevel] = await Promise.all([
      this.getModel(),
      this.getThinkingLevel(),
    ]);

    const client = new GoogleGenAI({ apiKey });
    const resultMap: Record<string, string> = {};
    const CHUNK_SIZE = 10;
    const total = params.questions.length;

    for (let i = 0; i < total; i += CHUNK_SIZE) {
      if (params.shouldAbort?.()) break;
      const chunk = params.questions.slice(i, i + CHUNK_SIZE);

      const compactItems = chunk.map((q, idx) => {
        const opts = q.options.map(o => `${o.id}. ${o.text}`).join(' | ');
        return `#${idx + 1} [id="${q.id}"]\nCâu hỏi: ${q.content}\nĐáp án: ${opts}\nĐáp án đúng: ${q.correctOptionId || q.blankAnswers?.join(', ') || 'Chưa rõ'}`;
      });

      const prompt = [
        params.subjectName ? `Môn học: ${params.subjectName}` : '',
        `Hãy viết lời giải thích ngắn gọn (1-2 câu súc tích bằng tiếng Việt, nêu rõ lý do đúng và mẹo nhớ nếu có) cho từng câu hỏi sau. Giữ nguyên chính xác trường id của mỗi câu.`,
        '',
        compactItems.join('\n\n'),
      ]
        .filter(Boolean)
        .join('\n');

      try {
        const res = await client.interactions.create({
          model,
          system_instruction:
            'Bạn là giảng viên đại học soạn đáp án giải thích trắc nghiệm tiếng Việt. Trả về JSON đúng schema, ngắn gọn, chuẩn xác.',
          input: prompt,
          response_format: BATCH_EXPLAIN_SCHEMA,
          generation_config: {
            thinking_level: thinkingLevel === 'high' ? 'medium' : thinkingLevel,
          },
          store: false,
        });

        const parsed = JSON.parse(stripJsonFences(res.output_text || '')) as {
          explanations?: { id: string; explanation: string }[];
        };
        (parsed.explanations || []).forEach(item => {
          if (item?.id && item?.explanation?.trim()) {
            resultMap[item.id] = item.explanation.trim();
          }
        });
      } catch (err) {
        throw new Error(normalizeGeminiError(err));
      }

      params.onProgress?.(Math.min(total, i + chunk.length), total);
    }

    return resultMap;
  },

  /**
   * AI Study Coach: analyzes wrong + skipped + slowest questions after an exam attempt.
   */
  async streamStudyCoachDiagnosis(params: {
    attempt: QuizAttempt;
    quiz: Quiz;
    wrongQuestions: Question[];
    slowestQuestions: { q: Question; index: number; seconds: number; isCorrect: boolean }[];
    onChunk?: (delta: string, fullText: string) => void;
  }): Promise<string> {
    const apiKey = await this.getApiKey();
    if (!apiKey) {
      throw new Error(
        'Chưa cấu hình Gemini API Key. Vào Cài đặt → Trợ lý AI (Gemini) để dán key.'
      );
    }

    const [model, thinkingLevel] = await Promise.all([
      this.getModel(),
      this.getThinkingLevel(),
    ]);

    const wrongSummary = params.wrongQuestions
      .slice(0, 15)
      .map((q, idx) => {
        const picked = params.attempt.answers[q.id];
        const pickedOpt = q.options.find(o => o.id === picked);
        const corrOpt = q.options.find(o => o.id === q.correctOptionId);
        return `${idx + 1}. "${q.content}" | Chọn: ${pickedOpt ? `${pickedOpt.id}. ${pickedOpt.text}` : 'Bỏ qua'} | Đúng: ${corrOpt ? `${corrOpt.id}. ${corrOpt.text}` : q.correctOptionId || '?'}`;
      })
      .join('\n');

    const slowSummary = params.slowestQuestions
      .map(s => `Câu ${s.index} (${s.seconds}s, ${s.isCorrect ? 'Đúng' : 'Sai'}): ${s.q.content.slice(0, 90)}`)
      .join('\n');

    const prompt = [
      `Bài thi: ${params.attempt.quizTitle}`,
      `Kết quả: ${params.attempt.scoreTenScale.toFixed(1)}/10 (${params.attempt.accuracyPercent}%) · Đúng ${params.attempt.correctCount}/${params.attempt.totalQuestions} · Sai ${params.attempt.wrongCount} · Bỏ qua ${params.attempt.skippedCount}`,
      wrongSummary ? `\nDanh sách câu làm sai / bỏ qua:\n${wrongSummary}` : '\nHọc viên làm đúng toàn bộ bài!',
      slowSummary ? `\nCác câu tốn nhiều thời gian nhất:\n${slowSummary}` : '',
      '',
      'Hãy đóng vai AI Study Coach và đưa ra bản chẩn đoán ngắn gọn, truyền động lực bằng tiếng Việt gồm đúng 3 phần:',
      '1. Lỗ hổng kiến thức chính (nhóm chủ đề / khái niệm đang yếu).',
      '2. Kiểu bẫy hoặc thói quen làm bài cần chỉnh (dựa trên câu sai & thời gian làm).',
      '3. Kế hoạch ôn nhanh 15 phút tới (cụ thể, thực tế).',
      'Ngắn gọn tối đa 200 từ, không dùng bảng markdown.',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const { text } = await runTextInteraction({
        apiKey,
        model,
        thinkingLevel,
        systemInstruction:
          'Bạn là chuyên gia huấn luyện ôn thi (AI Study Coach). Phân tích sắc bén, cụ thể, tích cực bằng tiếng Việt.',
        input: prompt,
        store: false,
        onChunk: params.onChunk,
      });
      return text;
    } catch (err) {
      throw new Error(normalizeGeminiError(err));
    }
  },

  /**
   * Multimodal Quiz Generator: supports text, multiple slide images, AND native raw PDF/DOCX documents.
   */
  async generateQuestions(params: AiGenerateQuizParams): Promise<Question[]> {
    const apiKey = await this.getApiKey();
    if (!apiKey) {
      throw new Error(
        'Chưa cấu hình Gemini API Key. Vào Cài đặt → Trợ lý AI (Gemini) để dán key.'
      );
    }

    const cleanSource = (params.sourceText || '').trim();
    const images = params.images || [];
    const doc = params.document || null;

    if (!cleanSource && images.length === 0 && !doc) {
      throw new Error('Hãy dán tài liệu, tải file PDF/Word hoặc chọn ảnh slide để AI tạo đề.');
    }

    const [model, thinkingLevel] = await Promise.all([
      this.getModel(),
      this.getThinkingLevel(),
    ]);

    const diffLabel =
      params.difficulty === 'easy'
        ? 'cơ bản, nhận biết khái niệm trọng tâm'
        : params.difficulty === 'hard'
        ? 'vận dụng cao, có bẫy phân biệt sâu giữa các đáp án'
        : 'vừa sức, bám sát đề thi giữa kỳ và cuối kỳ đại học';

    const promptText = [
      `Hãy tạo đúng ${params.count} câu hỏi trắc nghiệm 4 lựa chọn (A, B, C, D) bằng tiếng Việt.`,
      params.subjectName ? `Môn học: ${params.subjectName}.` : '',
      `Mức độ: ${diffLabel}.`,
      'Yêu cầu bắt buộc:',
      '- Mỗi câu có đúng 4 đáp án A, B, C, D rõ ràng, chỉ 1 đáp án đúng duy nhất.',
      '- Phân bổ đều vị trí đáp án đúng giữa A, B, C, D.',
      '- Kèm trường explanation giải thích ngắn gọn (1-2 câu) vì sao đáp án đó đúng.',
      '- Chỉ trả về JSON đúng schema được yêu cầu.',
      cleanSource
        ? `\n--- NỘI DUNG TÀI LIỆU ---\n${cleanSource.slice(0, 28000)}`
        : '\nHãy đọc kỹ toàn bộ nội dung trong file tài liệu / các ảnh slide đính kèm (bao gồm cả chữ scan, bảng biểu, công thức) và tạo câu hỏi bám sát nội dung đó.',
    ]
      .filter(Boolean)
      .join('\n');

    const hasMultimodal = images.length > 0 || Boolean(doc);
    const inputPayload = hasMultimodal
      ? [
          { type: 'text' as const, text: promptText },
          ...(doc
            ? [
                {
                  type: 'document' as const,
                  data: doc.base64.replace(/^data:[^;]+;base64,/, ''),
                  mime_type: doc.mimeType as 'application/pdf',
                },
              ]
            : []),
          ...images.map(img => ({
            type: 'image' as const,
            data: img.base64.replace(/^data:[^;]+;base64,/, ''),
            mime_type: (img.mimeType || 'image/jpeg') as
              | 'image/jpeg'
              | 'image/png'
              | 'image/webp',
          })),
        ]
      : promptText;

    try {
      const client = new GoogleGenAI({ apiKey });
      const res = await client.interactions.create({
        model,
        system_instruction:
          'Bạn là chuyên gia biên soạn đề thi trắc nghiệm đại học tiếng Việt. Luôn tạo câu hỏi chính xác, bám sát tài liệu đính kèm và trả về JSON hợp lệ.',
        input: inputPayload,
        response_format: QUIZ_JSON_SCHEMA,
        generation_config: {
          thinking_level: thinkingLevel,
        },
        store: false,
      });

      const parsed = JSON.parse(stripJsonFences(res.output_text || '')) as {
        questions?: RawGeneratedQuestion[];
      };
      const list = Array.isArray(parsed?.questions) ? parsed.questions : [];
      const valid: Question[] = [];

      list.forEach(item => {
        if (!item?.content || !Array.isArray(item.options) || item.options.length < 2) return;
        const normalizedOpts = ['A', 'B', 'C', 'D']
          .map((letter, idx) => {
            const found =
              item.options.find(o => o.id?.toUpperCase() === letter) || item.options[idx];
            return found?.text ? { id: letter, text: String(found.text).trim() } : null;
          })
          .filter((o): o is { id: string; text: string } => Boolean(o));

        if (normalizedOpts.length < 2) return;
        const corr = String(item.correctOptionId || 'A').toUpperCase();
        const validCorr = normalizedOpts.some(o => o.id === corr) ? corr : normalizedOpts[0].id;

        valid.push({
          id: generateId(),
          type: 'multiple_choice',
          groupId: params.groupId,
          content: String(item.content).trim(),
          options: normalizedOpts,
          correctOptionId: validCorr,
          explanation: item.explanation ? String(item.explanation).trim() : undefined,
        });
      });

      if (valid.length === 0) {
        throw new Error(
          'AI không tạo được câu hỏi hợp lệ từ nội dung này. Hãy thử nội dung chi tiết hơn.'
        );
      }

      return valid;
    } catch (err) {
      throw new Error(normalizeGeminiError(err));
    }
  },
};
