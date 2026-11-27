import { Question, OptionItem } from '../types';

export function generateId(): string {
  return Math.random().toString(36).substring(2, 10) + Date.now().toString(36);
}

export function shuffleArray<T>(array: T[]): T[] {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function isQuestionReady(q: Question): boolean {
  const qType = q.type || 'multiple_choice';
  if (!q.content.trim()) return false;
  if (qType === 'multiple_choice' || qType === 'true_false') {
    return Boolean(q.correctOptionId);
  }
  if (qType === 'fill_blank') {
    return Boolean(
      q.blankAnswers && q.blankAnswers.length > 0 && q.blankAnswers.some(b => b.trim() !== '')
    );
  }
  if (qType === 'matching') {
    return Boolean(
      q.matchingPairs &&
        q.matchingPairs.length >= 2 &&
        q.matchingPairs.every(p => p.left.trim() && p.right.trim())
    );
  }
  return false;
}

export function evaluateQuestionAnswer(q: Question, rawAnswer: string | null | undefined): boolean {
  if (!rawAnswer) return false;
  const qType = q.type || 'multiple_choice';

  if (qType === 'multiple_choice' || qType === 'true_false') {
    return rawAnswer === q.correctOptionId;
  }

  if (qType === 'fill_blank') {
    const expectedBlanks = q.blankAnswers || [];
    if (expectedBlanks.length === 0) return false;

    let userInputs: string[] = [];
    try {
      const parsed = JSON.parse(rawAnswer);
      userInputs = Array.isArray(parsed) ? parsed.map(String) : [String(rawAnswer)];
    } catch {
      userInputs = [String(rawAnswer)];
    }

    return expectedBlanks.every((expectedStr, idx) => {
      const userVal = (userInputs[idx] || '').trim().toLowerCase().replace(/\s+/g, ' ');
      if (!userVal) return false;
      const acceptedVariants = expectedStr
        .split('/')
        .map(v => v.trim().toLowerCase().replace(/\s+/g, ' '))
        .filter(Boolean);
      return acceptedVariants.includes(userVal);
    });
  }

  if (qType === 'matching') {
    const pairs = q.matchingPairs || [];
    if (pairs.length === 0) return false;
    try {
      const userMap = JSON.parse(rawAnswer) as Record<string, string>;
      return pairs.every(pair => {
        const pickedPairId = userMap[pair.id];
        if (!pickedPairId) return false;
        const pickedPair = pairs.find(p => p.id === pickedPairId);
        return Boolean(pickedPair && pickedPair.right.trim() === pair.right.trim());
      });
    } catch {
      return false;
    }
  }

  return false;
}

export function parseAnswerKeyString(rawKey: string, totalQuestions: number): Record<number, string> {
  const result: Record<number, string> = {};
  const cleaned = rawKey.trim().toUpperCase();
  if (!cleaned) return result;

  const numberedMatches = [...cleaned.matchAll(/(?:CÂU\s*)?(\d+)\s*[.:\-)\s]*([A-F])\b/g)];
  if (numberedMatches.length > 0) {
    const nums = numberedMatches.map(m => parseInt(m[1], 10));
    const minNum = Math.min(...nums);
    const useOffset = minNum > 1 && numberedMatches.length <= totalQuestions;

    numberedMatches.forEach(match => {
      const qNum = parseInt(match[1], 10);
      const ans = match[2];
      const idx = useOffset ? qNum - minNum : qNum - 1;
      if (idx >= 0 && idx < totalQuestions) {
        result[idx] = ans;
      }
    });
    return result;
  }

  const tokens = cleaned.match(/[A-F]/g);
  if (tokens && tokens.length > 0) {
    tokens.slice(0, totalQuestions).forEach((ans, idx) => {
      result[idx] = ans;
    });
  }

  return result;
}

export function parseSmartQuestions(
  rawText: string,
  defaultGroupId?: string,
  defaultPassageId?: string
): Question[] {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  if (!normalized) return [];

  const lines = normalized.split('\n');
  const questionBlocks: string[][] = [];
  let currentBlock: string[] = [];

  const questionHeaderRegex = /^\s*(?:Câu(?:\s+hỏi)?|Question|Bài)\s+\d+\s*(?:\[[^\]]*\])?\s*[:.)-]?\s*/i;

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    if (!line.trim()) continue;

    if (questionHeaderRegex.test(line)) {
      if (currentBlock.length > 0) {
        questionBlocks.push(currentBlock);
      }
      currentBlock = [line.trim()];
    } else {
      currentBlock.push(line.trim());
    }
  }
  if (currentBlock.length > 0) {
    questionBlocks.push(currentBlock);
  }

  const finalBlocks =
    questionBlocks.length > 1
      ? questionBlocks
      : normalized.includes('[<$>]') && questionBlocks.length <= 1
      ? splitByEmptyLineBlocks(normalized)
      : questionBlocks;

  return finalBlocks.map((blockLines, idx) =>
    parseSingleBlock(blockLines, idx, defaultGroupId, defaultPassageId)
  );
}

function splitByEmptyLineBlocks(text: string): string[][] {
  const parts = text
    .split(/\n\s*\n/)
    .map(p => p.trim())
    .filter(Boolean);
  if (parts.length > 1) {
    return parts.map(p => p.split('\n').map(l => l.trim()).filter(Boolean));
  }
  return [text.split('\n').map(l => l.trim()).filter(Boolean)];
}

function parseSingleBlock(
  blockLines: string[],
  index: number,
  defaultGroupId?: string,
  defaultPassageId?: string
): Question {
  const fullBlock = blockLines.join('\n');
  const optionIds = ['A', 'B', 'C', 'D'];

  if (fullBlock.includes('[<$>]')) {
    const segments = fullBlock.split(/\[<\?>\]|\[<\$>\]/);
    const rawQuestionHeader = segments[0]?.trim() || '';
    const cleanQuestion = rawQuestionHeader
      .replace(/^\s*(?:Câu(?:\s+hỏi)?|Question|Bài)\s+\d+\s*(?:\[[^\]]*\])?\s*[:.)-]?\s*/i, '')
      .trim();

    const rawOptions = segments.slice(1).map(s => s.trim()).filter(Boolean);
    const options: OptionItem[] = optionIds.map((id, i) => ({
      id,
      text: rawOptions[i] ?? '',
    }));

    const hasWarning = rawOptions.length !== 4 || !cleanQuestion;
    const warningMessage =
      rawOptions.length !== 4
        ? `Phát hiện ${rawOptions.length}/4 phương án [<$>]`
        : !cleanQuestion
        ? 'Nội dung câu hỏi đang trống'
        : undefined;

    return {
      id: generateId() + '_' + index,
      type: 'multiple_choice',
      groupId: defaultGroupId,
      passageId: defaultPassageId,
      content: cleanQuestion || rawQuestionHeader || `Câu hỏi ${index + 1}`,
      options,
      correctOptionId: null,
      hasWarning,
      warningMessage,
    };
  }

  const questionLines: string[] = [];
  const extractedOptions: string[] = [];
  let currentOptIndex = -1;

  const optionStartRegex = /^\s*([A-D])\s*[.:\-)]\s+(.*)$/i;

  for (let i = 0; i < blockLines.length; i++) {
    const line = blockLines[i];
    const inlineSplit = line.split(/(?=\b[A-D]\s*[.:\-)]\s+)/);
    if (inlineSplit.length > 1 && /^\s*A\s*[.:\-)]/i.test(inlineSplit[0])) {
      for (const part of inlineSplit) {
        const m = part.trim().match(optionStartRegex);
        if (m) {
          extractedOptions.push(m[2].trim());
          currentOptIndex = extractedOptions.length - 1;
        }
      }
      continue;
    }

    const match = line.match(optionStartRegex);
    if (match) {
      extractedOptions.push(match[2].trim());
      currentOptIndex = extractedOptions.length - 1;
    } else {
      if (currentOptIndex === -1) {
        questionLines.push(line);
      } else {
        extractedOptions[currentOptIndex] += '\n' + line;
      }
    }
  }

  const rawQ = questionLines.join('\n').trim();
  const cleanQuestion = rawQ
    .replace(/^\s*(?:Câu(?:\s+hỏi)?|Question|Bài)\s+\d+\s*(?:\[[^\]]*\])?\s*[:.)-]?\s*/i, '')
    .trim();

  if (extractedOptions.length === 0 && /(\[?_{3,}\]?)/.test(cleanQuestion)) {
    const blankMatches = cleanQuestion.match(/(\[?_{3,}\]?)/g) || ['[___]'];
    return {
      id: generateId() + '_' + index,
      type: 'fill_blank',
      groupId: defaultGroupId,
      passageId: defaultPassageId,
      content: cleanQuestion,
      options: [],
      correctOptionId: null,
      blankAnswers: blankMatches.map(() => ''),
    };
  }

  const lowerOpts = extractedOptions.map(o => o.toLowerCase());
  if (
    (extractedOptions.length === 2 || extractedOptions.length === 3) &&
    lowerOpts.includes('true') &&
    lowerOpts.includes('false')
  ) {
    const tfOptions: OptionItem[] = extractedOptions.map(txt => ({
      id: txt.toUpperCase(),
      text: txt,
    }));
    return {
      id: generateId() + '_' + index,
      type: 'true_false',
      groupId: defaultGroupId,
      passageId: defaultPassageId,
      content: cleanQuestion,
      options: tfOptions,
      correctOptionId: null,
    };
  }

  const options: OptionItem[] = optionIds.map((id, i) => ({
    id,
    text: extractedOptions[i] ?? '',
  }));

  const hasWarning = extractedOptions.length !== 4 || !cleanQuestion;
  const warningMessage =
    extractedOptions.length !== 4
      ? `Nhận diện được ${extractedOptions.length}/4 phương án A/B/C/D`
      : !cleanQuestion
      ? 'Thiếu nội dung câu hỏi'
      : undefined;

  return {
    id: generateId() + '_' + index,
    type: 'multiple_choice',
    groupId: defaultGroupId,
    passageId: defaultPassageId,
    content: cleanQuestion || rawQ || `Câu hỏi ${index + 1}`,
    options,
    correctOptionId: null,
    hasWarning,
    warningMessage,
  };
}

export function cleanOcrQuizText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/^\s+|\s+$/gm, '')
    .replace(/^(C[aâ]u|Question|Bài)\s*(\d+)\s*[:.]\s*/gim, 'Câu $2: ')
    .replace(/^\(?([A-D])\)?\s*[.:]\s*/gm, '$1. ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function dateKeyFromTimestamp(ts: number): string {
  const dt = new Date(ts);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDaysUntilExam(examDateStr: string): number {
  const [y, m, d] = examDateStr.split('-').map(Number);
  if (!y || !m || !d) return 0;
  const examDay = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((examDay.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function formatDateVi(examDateStr: string): string {
  const [y, m, d] = examDateStr.split('-');
  if (!y || !m || !d) return examDateStr;
  return `${d}/${m}/${y}`;
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
