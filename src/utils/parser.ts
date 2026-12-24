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

  // Support tabular 2-row keys: "1 | 2 | 3\nA | C | B"
  const lines = cleaned.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (lines.length >= 2) {
    let tabularHit = 0;
    for (let i = 0; i + 1 < lines.length; i += 2) {
      const nums = lines[i].match(/\b\d+\b/g);
      const lets = lines[i + 1].match(/\b[A-F]\b/g);
      if (nums && lets && nums.length >= 2 && nums.length === lets.length) {
        const parsedNums = nums.map(n => parseInt(n, 10));
        const minNum = Math.min(...parsedNums);
        const useOffset = minNum > 1 && parsedNums.length <= totalQuestions;
        parsedNums.forEach((qNum, k) => {
          const idx = useOffset ? qNum - minNum : qNum - 1;
          if (idx >= 0 && idx < totalQuestions) {
            result[idx] = lets[k];
            tabularHit++;
          }
        });
      }
    }
    if (tabularHit > 0) return result;
  }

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

  const tokens = cleaned.match(/\b[A-F]\b/g) || cleaned.match(/[A-F]/g);
  if (tokens && tokens.length > 0) {
    tokens.slice(0, totalQuestions).forEach((ans, idx) => {
      result[idx] = ans;
    });
  }

  return result;
}

// =====================================================================
// SMART IMPORT 2.0 — Ultra-Forgiving Multi-Format Parser
// =====================================================================

export type SmartImportPreset = 'auto' | 'vn_standard' | 'numbered' | 'blank_line' | 'quizlet';

export interface SmartParseOptions {
  preset?: SmartImportPreset;
  customQuestionPrefix?: string;
  customCorrectMarker?: string;
  defaultGroupId?: string;
  defaultPassageId?: string;
  extractedImages?: Record<string, string>;
  stripPageNumbers?: boolean;
}

export interface DetectedChapter {
  title: string;
  startIndex: number;
  endIndex: number;
}

export interface SmartParseDetailedResult {
  questions: Question[];
  rawBlocks: string[];
  detectedTrailingKeyCount: number;
  detectedChapters: DetectedChapter[];
  stats: {
    total: number;
    ready: number;
    missingAnswer: number;
    hasError: number;
  };
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Strips stray standalone sequential PDF page numbers (e.g. 49, 50, ..., 82)
 * while preserving numeric lines inside tables (like "10", "30", "90").
 */
function stripStrayPdfPageNumbers(text: string): string {
  const lines = text.split('\n');
  // Find lines that are strictly 1-3 digits standalone
  const numericLineIndices: { idx: number; val: number }[] = [];
  lines.forEach((l, idx) => {
    const t = l.trim();
    if (/^\d{1,3}$/.test(t)) {
      numericLineIndices.push({ idx, val: parseInt(t, 10) });
    }
  });

  // Detect longest strictly +1 ascending subsequence (length >= 3) = true PDF page numbers
  const pageLineIndices = new Set<number>();
  if (numericLineIndices.length >= 3) {
    let bestSeq: number[] = [];
    for (let i = 0; i < numericLineIndices.length; i++) {
      const seq = [numericLineIndices[i].idx];
      let expected = numericLineIndices[i].val + 1;
      for (let j = i + 1; j < numericLineIndices.length; j++) {
        if (numericLineIndices[j].val === expected) {
          seq.push(numericLineIndices[j].idx);
          expected++;
        }
      }
      if (seq.length > bestSeq.length) bestSeq = seq;
    }
    if (bestSeq.length >= 3) {
      bestSeq.forEach(idx => pageLineIndices.add(idx));
    }
  }

  // Also strip explicit "Trang 12" / "Page 12" / "- 12 -" footer lines
  return lines
    .filter((l, idx) => {
      if (pageLineIndices.has(idx)) return false;
      const t = l.trim();
      if (/^(?:Trang|Page)\s+\d+(?:\s*\/\s*\d+)?$/i.test(t)) return false;
      if (/^[-–—]\s*\d{1,3}\s*[-–—]$/.test(t)) return false;
      return true;
    })
    .join('\n');
}

/**
 * Detects and separates a trailing Answer Key block at the end of a document
 * (e.g. "BẢNG ĐÁP ÁN\n1.A 2.C 3.B..." or "ĐÁP ÁN:\n1A 2B 3C...").
 */
function extractTrailingAnswerKey(text: string): { body: string; trailingKey: string } {
  const lines = text.split('\n');
  const markerRe = /^\s*(?:BẢNG\s+ĐÁP\s+ÁN|ĐÁP\s+ÁN\s*(?:THAM\s+KHẢO|CHÍNH\s+THỨC|CHI\s+TIẾT|TRẮC\s+NGHIỆM)?|ANSWER\s*KEY|KEY)\s*[:.\-–]?\s*$/i;

  // Search from bottom third of the document
  const searchStart = Math.max(2, Math.floor(lines.length * 0.45));
  for (let i = lines.length - 1; i >= searchStart; i--) {
    if (markerRe.test(lines[i])) {
      const tail = lines.slice(i + 1).join('\n').trim();
      const keyPairs = tail.match(/(?:CÂU\s*)?\d+\s*[.:\-)\s]*[A-F]\b/gi);
      if (keyPairs && keyPairs.length >= 3) {
        return {
          body: lines.slice(0, i).join('\n').trim(),
          trailingKey: tail,
        };
      }
    }
  }

  // Also check if last 1-6 lines are purely dense numbered keys like "1.A 2.B 3.C 4.D 5.A"
  for (let take = 1; take <= Math.min(8, Math.floor(lines.length / 3)); take++) {
    const tailSlice = lines.slice(-take).join('\n').trim();
    const pairs = tailSlice.match(/\b\d+\s*[.:\-)]?\s*[A-F]\b/gi) || [];
    const leftover = tailSlice
      .replace(/\b(?:CÂU\s*)?\d+\s*[.:\-)]?\s*[A-F]\b/gi, '')
      .replace(/[\s,;|\-–—]/g, '');
    if (pairs.length >= 4 && leftover.length <= 12) {
      return {
        body: lines.slice(0, lines.length - take).join('\n').trim(),
        trailingKey: tailSlice,
      };
    }
  }

  return { body: text, trailingKey: '' };
}

/**
 * Quizlet / Flashcard TSV / Dash parser:
 * Converts `Term <Tab> Definition` or `Term :: Definition` lines into valid Questions
 * with 3 auto-generated distractors from other entries in the deck.
 */
function parseQuizletFormat(
  rawText: string,
  options: SmartParseOptions
): SmartParseDetailedResult {
  const lines = rawText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map(l => l.trim())
    .filter(Boolean);

  const pairs: { term: string; def: string; raw: string }[] = [];
  for (const line of lines) {
    let parts: string[] = [];
    if (line.includes('\t')) {
      parts = line.split('\t').map(p => p.trim()).filter(Boolean);
    } else if (line.includes('::')) {
      parts = line.split('::').map(p => p.trim()).filter(Boolean);
    } else if (line.includes(' - ')) {
      const idx = line.indexOf(' - ');
      parts = [line.slice(0, idx).trim(), line.slice(idx + 3).trim()];
    } else if (line.includes(': ')) {
      const idx = line.indexOf(': ');
      parts = [line.slice(0, idx).trim(), line.slice(idx + 2).trim()];
    }
    if (parts.length >= 2 && parts[0] && parts[1]) {
      pairs.push({ term: parts[0], def: parts.slice(1).join(' — '), raw: line });
    }
  }

  const allDefs = pairs.map(p => p.def);
  const optionLetters = ['A', 'B', 'C', 'D'];

  const questions: Question[] = pairs.map((pair, idx) => {
    const distractors = shuffleArray(
      allDefs.filter((_, dIdx) => dIdx !== idx)
    ).slice(0, 3);

    while (distractors.length < 3) {
      distractors.push(`Phương án khác ${distractors.length + 1}`);
    }

    const correctPos = idx % 4;
    const mixed = [...distractors];
    mixed.splice(correctPos, 0, pair.def);

    return {
      id: generateId() + '_' + idx,
      type: 'multiple_choice',
      groupId: options.defaultGroupId,
      passageId: options.defaultPassageId,
      content: pair.term,
      options: optionLetters.map((id, oIdx) => ({ id, text: mixed[oIdx] })),
      correctOptionId: optionLetters[correctPos],
    };
  });

  return {
    questions,
    rawBlocks: pairs.map(p => p.raw),
    detectedTrailingKeyCount: 0,
    detectedChapters: [],
    stats: computeParseStats(questions),
  };
}

function computeParseStats(questions: Question[]) {
  let ready = 0;
  let missingAnswer = 0;
  let hasError = 0;
  for (const q of questions) {
    if (q.hasWarning) hasError++;
    if (isQuestionReady(q)) ready++;
    else missingAnswer++;
  }
  return { total: questions.length, ready, missingAnswer, hasError };
}

/**
 * Normalizes a single option line & checks whether it carries a correct-answer marker
 * (*A., A*., [x] A., ✔, (Đúng), customCorrectMarker, etc.).
 */
function stripCorrectMarkers(
  rawText: string,
  customCorrectMarker?: string
): { text: string; isCorrect: boolean } {
  let text = rawText.trim();
  let isCorrect = false;

  if (customCorrectMarker && customCorrectMarker.trim()) {
    const esc = escapeRegExp(customCorrectMarker.trim());
    const re = new RegExp(`(?:^${esc}\\s*|\\s*${esc}$)`, 'i');
    if (re.test(text)) {
      isCorrect = true;
      text = text.replace(re, '').trim();
    }
  }

  // Leading markers: *, **, [x], [✓], ✔, ✓, →, -->, >>
  const leadRe = /^(?:\*{1,2}|\[[xX✓✔]\]|[✓✔]|-->|->|=>)\s*/;
  if (leadRe.test(text)) {
    isCorrect = true;
    text = text.replace(leadRe, '').trim();
  }

  // Trailing markers: *, (Đúng), [Đúng], (Correct), ✔, ✓, <--
  const trailRe = /\s*(?:\*{1,2}|\(đúng\)|\[đúng\]|\(correct\)|[✓✔]|<--|<-)\s*$/i;
  if (trailRe.test(text)) {
    isCorrect = true;
    text = text.replace(trailRe, '').trim();
  }

  return { text, isCorrect };
}

/**
 * Fixes common OCR typos in option prefixes when A..D sequence is recognizable
 * (e.g., `A,` -> `A.`, `8.` between `A.` and `C.` -> `B.`, `0.` after `C.` -> `D.`).
 */
function repairOcrOptionLines(lines: string[]): string[] {
  const repaired = lines.map(l =>
    l
      .replace(/^(\s*\*?\s*)([A-D]),\s+/i, '$1$2. ')
      .replace(/^(\s*)\(([A-D])\)\s*/i, '$1$2. ')
  );

  for (let i = 1; i < repaired.length - 1; i++) {
    const prev = repaired[i - 1].trim();
    const cur = repaired[i].trim();
    const next = repaired[i + 1].trim();
    if (/^\*?A[.:\-)]/i.test(prev) && /^\*?C[.:\-)]/i.test(next) && /^\*?8[.:\-)]\s*/.test(cur)) {
      repaired[i] = cur.replace(/^(\*?)8([.:\-)])\s*/, '$1B. ');
    }
  }
  if (repaired.length >= 2) {
    const last = repaired[repaired.length - 1].trim();
    const prev = repaired[repaired.length - 2].trim();
    if (/^\*?C[.:\-)]/i.test(prev) && /^\*?0[.:\-)]\s*/.test(last)) {
      repaired[repaired.length - 1] = last.replace(/^(\*?)0([.:\-)])\s*/, '$1D. ');
    }
  }
  return repaired;
}

/**
 * Attempts to split inline options on a single line (e.g.
 * `A. 10; B. 20; C. 30; D. 40` or `Đáp án: A.13.400 trđ; B.8.400 trđ; C.9.400 trđ; D.10.400 trđ`
 * or `A. Foo   B. Bar` or `*A. Foo   B. Bar`).
 */
function splitInlineOptionsLine(
  rawLine: string,
  customCorrectMarker?: string
): { letter: string; text: string; isCorrect: boolean }[] | null {
  let line = rawLine.trim();
  // Strip optional leading "Đáp án:" / "Phương án:" / "Các phương án:" prefix ONLY when followed by A.
  line = line.replace(/^(?:Các\s+)?(?:Đáp\s+án|Phương\s+án|Lựa\s+chọn)\s*:\s*(?=(?:\*|\s|\[x\])*\(?A[.:\-)/])/i, '');

  const customEsc = customCorrectMarker?.trim()
    ? `(?:${escapeRegExp(customCorrectMarker.trim())})?`
    : '';
  const markPrefix = `(?:${customEsc}\\*{0,2}|\\[[xX✓✔]\\]|[✓✔])?`;

  // Match option tokens A..D with optional space (supports A.13.400, (A), a), *B., A/)
  const tokenRe = new RegExp(
    `(?:^|[;\\t]|\\s{1,})(${markPrefix}\\s*\\(?([A-Da-d])\\)?\\s*(?:\\*)?\\s*[.):\\-/])\\s*`,
    'g'
  );

  const hits: { letter: string; matchStart: number; contentStart: number; rawPrefix: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = tokenRe.exec(line)) !== null) {
    const letter = m[2].toUpperCase();
    // Avoid matching abbreviations inside a sentence like "NHTM A." or "Dự án B:" unless it progresses cleanly
    const prevIdx = hits.length > 0 ? hits[hits.length - 1].letter.charCodeAt(0) : 64;
    if (hits.length === 0 && m.index > 2) continue;
    if (letter.charCodeAt(0) === prevIdx + 1 || (hits.length === 0 && (letter === 'A' || letter === 'C'))) {
      hits.push({
        letter,
        matchStart: m.index,
        contentStart: m.index + m[0].length,
        rawPrefix: m[1],
      });
    }
  }

  if (hits.length < 2) return null;

  return hits.map((hit, idx) => {
    const end = idx + 1 < hits.length ? hits[idx + 1].matchStart : line.length;
    const rawSeg = line.slice(hit.contentStart, end).replace(/;\s*$/, '').trim();
    const prefixMarked =
      hit.rawPrefix.includes('*') ||
      /\[[xX✓✔]\]|[✓✔]/.test(hit.rawPrefix) ||
      Boolean(customCorrectMarker?.trim() && hit.rawPrefix.includes(customCorrectMarker.trim()));
    const cleaned = stripCorrectMarkers(rawSeg, customCorrectMarker);
    return {
      letter: hit.letter,
      text: cleaned.text,
      isCorrect: prefixMarked || cleaned.isCorrect,
    };
  });
}

function parseSingleBlock(
  blockLines: string[],
  index: number,
  options: SmartParseOptions
): Question {
  const repairedLines = repairOcrOptionLines(blockLines);
  const fullBlock = repairedLines.join('\n');
  const optionIds = ['A', 'B', 'C', 'D'];

  // Extract embedded Word image marker if present (`[[IMG:rId]]`)
  let extractedImageUrl: string | undefined;
  const imgMarkerMatch = fullBlock.match(/\[\[IMG:([^\]]+)\]\]/);
  if (imgMarkerMatch && options.extractedImages?.[imgMarkerMatch[1]]) {
    extractedImageUrl = options.extractedImages[imgMarkerMatch[1]];
  }
  const cleanLines = repairedLines
    .map(l => l.replace(/\[\[IMG:[^\]]+\]\]/g, '').trimEnd())
    .filter(l => l.trim().length > 0);

  // Format 1: Legacy Quizizz/Azota [<$>] separator
  if (fullBlock.includes('[<$>]')) {
    const segments = fullBlock.replace(/\[\[IMG:[^\]]+\]\]/g, '').split(/\[<\?>\]|\[<\$>\]/);
    const rawQuestionHeader = segments[0]?.trim() || '';
    const cleanQuestion = rawQuestionHeader
      .replace(/^\s*(?:Câu(?:\s+hỏi)?|Question|Bài|Q)\s*\d+\s*(?:\[[^\]]*\])?\s*[:.)-]\s*/i, '')
      .trim();

    let detectedCorrect: string | null = null;
    const rawOptions = segments.slice(1).map(s => s.trim()).filter(Boolean);
    const parsedOpts: OptionItem[] = optionIds.map((id, i) => {
      const cleaned = stripCorrectMarkers(rawOptions[i] ?? '', options.customCorrectMarker);
      if (cleaned.isCorrect && !detectedCorrect) detectedCorrect = id;
      return { id, text: cleaned.text };
    });

    const hasWarning = rawOptions.length !== 4 || !cleanQuestion;
    return {
      id: generateId() + '_' + index,
      type: 'multiple_choice',
      groupId: options.defaultGroupId,
      passageId: options.defaultPassageId,
      content: cleanQuestion || rawQuestionHeader || `Câu hỏi ${index + 1}`,
      imageUrl: extractedImageUrl,
      options: parsedOpts,
      correctOptionId: detectedCorrect,
      hasWarning,
      warningMessage:
        rawOptions.length !== 4
          ? `Phát hiện ${rawOptions.length}/4 phương án [<$>]`
          : !cleanQuestion
          ? 'Nội dung câu hỏi đang trống'
          : undefined,
    };
  }

  const questionLines: string[] = [];
  const extractedOptions: { letter: string; text: string; isCorrect: boolean }[] = [];
  const explanationLines: string[] = [];
  let inExplanation = false;
  let explicitAnswerLetter: string | null = null;
  let explicitTags: string[] = [];

  const customMarkEsc = options.customCorrectMarker?.trim()
    ? `(?:${escapeRegExp(options.customCorrectMarker.trim())}\\s*)?`
    : '';
  // Matches: A. text | *A. text | A*. text | a) text | (A) text | A.13.400 | [x] B. text | A/ text
  const singleOptionRe = new RegExp(
    `^\\s*(${customMarkEsc}(?:\\*{1,2}|\\[[xX✓✔]\\]|[✓✔])?\\s*)\\(?([A-Da-d])\\)?\\s*(\\*?)\\s*([.):\\-/])\\s*(.*)$`
  );

  // Explicit answer line under options: "Đáp án đúng: B", "ĐA: C", "Chọn A", "=> D", "Answer: B", "Key: C", or numeric "Đáp án: 2"
  const explicitAnsRe =
    /^\s*(?:Đáp\s+án(?:\s+đúng)?|ĐA|Chọn|Key|Answer|=>|->)\s*[:.\-–]?\s*\(?([A-D1-4])\)?(?:\s*[.):\-–]\s*(.*))?$/i;

  // Explanation line: "Giải thích: ...", "Lời giải: ...", "HD: ...", "Hướng dẫn: ..."
  const explanationRe = /^\s*(?:Giải\s+thích|Lời\s+giải|Hướng\s+dẫn(?:\s+giải)?|HD|Note|Ghi\s+chú)\s*[:.\-–]\s*(.*)$/i;

  // Tag line: "Tag: Hạn mức tín dụng" or "#Hạn_mức"
  const tagLineRe = /^\s*(?:Tags?|Chủ\s+đề|Dạng\s+bài)\s*[:.\-–]\s*(.+)$/i;

  // Pre-scan: check if an inline "Đáp án: A. ... B. ..." line appears
  for (let i = 0; i < cleanLines.length; i++) {
    const rawLine = cleanLines[i];
    const trimmed = rawLine.trim();

    if (inExplanation) {
      const tagM = trimmed.match(tagLineRe);
      if (tagM) {
        explicitTags = tagM[1]
          .split(/[,;#]/)
          .map(t => t.trim())
          .filter(Boolean);
        continue;
      }
      explanationLines.push(trimmed);
      continue;
    }

    // Check Explanation header (only after options started or near end)
    const expM = trimmed.match(explanationRe);
    if (expM && extractedOptions.length >= 2) {
      inExplanation = true;
      if (expM[1].trim()) explanationLines.push(expM[1].trim());
      continue;
    }

    // Check Tag header
    const tagM = trimmed.match(tagLineRe);
    if (tagM && extractedOptions.length >= 2) {
      explicitTags = tagM[1]
        .split(/[,;#]/)
        .map(t => t.trim())
        .filter(Boolean);
      continue;
    }

    // Check inline multi-options on a single line (e.g. `Đáp án: A. 10; B. 20; C. 30; D. 40` or `A. X  B. Y`)
    const inlineOpts = splitInlineOptionsLine(trimmed, options.customCorrectMarker);
    if (inlineOpts && inlineOpts.length >= 2) {
      inlineOpts.forEach(o => extractedOptions.push(o));
      continue;
    }

    // Check standalone "Đáp án:" header line right before A./B./C./D. on next line
    if (/^\s*(?:Các\s+)?(?:Đáp\s+án|Phương\s+án)\s*:\s*$/i.test(trimmed)) {
      continue;
    }

    // Check explicit single-letter/digit answer line ("Đáp án đúng: B" / "Chọn C" / "=> 2")
    const ansM = trimmed.match(explicitAnsRe);
    if (ansM && (extractedOptions.length >= 2 || i === cleanLines.length - 1)) {
      const rawAnsToken = ansM[1].toUpperCase();
      const digitToLetter: Record<string, string> = { '1': 'A', '2': 'B', '3': 'C', '4': 'D' };
      explicitAnswerLetter = digitToLetter[rawAnsToken] || rawAnsToken;
      if (ansM[2] && ansM[2].trim().length > 3) {
        // Sometimes people write "Đáp án: B (vì ...)"
        const tail = ansM[2].trim();
        if (!extractedOptions.some(o => o.text.toLowerCase() === tail.toLowerCase())) {
          explanationLines.push(tail);
        }
      }
      continue;
    }

    // Check single option on this line (must not be inside a Markdown table `| ... |` or balance sheet `A. Tài sản ngắn hạn`)
    const isTableOrBalanceHeading =
      trimmed.startsWith('|') ||
      /^[A-B]\.\s*(?:Tài\s+sản|Nợ\s+phải\s+trả|Vốn\s+chủ\s+sở\s+hữu)/i.test(trimmed);

    const optM = !isTableOrBalanceHeading ? trimmed.match(singleOptionRe) : null;
    if (optM) {
      const leadMark = optM[1] || '';
      const letter = optM[2].toUpperCase();
      const postStar = optM[3] || '';
      const restRaw = optM[5] || '';

      // Guard against false positive "A. ..." inside stem before any options if next lines aren't B.
      const isExpectedNext =
        extractedOptions.length > 0
          ? letter.charCodeAt(0) === extractedOptions[extractedOptions.length - 1].letter.charCodeAt(0) + 1 ||
            !extractedOptions.some(o => o.letter === letter)
          : letter === 'A';

      if (isExpectedNext) {
        const prefixMarked =
          leadMark.includes('*') ||
          postStar === '*' ||
          /\[[xX✓✔]\]|[✓✔]/.test(leadMark) ||
          Boolean(options.customCorrectMarker?.trim() && leadMark.includes(options.customCorrectMarker.trim()));
        const cleaned = stripCorrectMarkers(restRaw, options.customCorrectMarker);
        extractedOptions.push({
          letter,
          text: cleaned.text,
          isCorrect: prefixMarked || cleaned.isCorrect,
        });
        continue;
      }
    }

    // Otherwise append to either stem or the currently active option
    if (extractedOptions.length === 0) {
      questionLines.push(rawLine);
    } else {
      const lastOpt = extractedOptions[extractedOptions.length - 1];
      const cleanedCont = stripCorrectMarkers(trimmed, options.customCorrectMarker);
      if (cleanedCont.isCorrect) lastOpt.isCorrect = true;
      lastOpt.text = lastOpt.text ? `${lastOpt.text}\n${cleanedCont.text}` : cleanedCont.text;
    }
  }

  // Fallback for questions whose options are numbered (1. 2. 3. 4. / 1) 2) 3) 4)) or bulleted (- / •)
  // ONLY triggers when standard A/B/C/D options were NOT found (so stems with numbered items + A/B/C/D remain 100% untouched!)
  if (extractedOptions.length === 0 && questionLines.length >= 3) {
    const numOptRe = new RegExp(
      `^\\s*(${customMarkEsc}(?:\\*{1,2}|\\[[xX✓✔]\\]|[✓✔])?\\s*)\\(?([1-4])\\)?\\s*(\\*?)\\s*([.):\\-/])\\s+(.*)$`
    );
    const numMatches: { lineIdx: number; num: number; text: string; isCorrect: boolean }[] = [];
    for (let li = 1; li < questionLines.length; li++) {
      const t = questionLines[li].trim();
      const nm = t.match(numOptRe);
      if (nm) {
        const numVal = parseInt(nm[2], 10);
        const expected = numMatches.length + 1;
        if (numVal === expected) {
          const leadMark = nm[1] || '';
          const postStar = nm[3] || '';
          const prefixMarked =
            leadMark.includes('*') ||
            postStar === '*' ||
            /\[[xX✓✔]\]|[✓✔]/.test(leadMark) ||
            Boolean(options.customCorrectMarker?.trim() && leadMark.includes(options.customCorrectMarker.trim()));
          const cleaned = stripCorrectMarkers(nm[5] || '', options.customCorrectMarker);
          numMatches.push({
            lineIdx: li,
            num: numVal,
            text: cleaned.text,
            isCorrect: prefixMarked || cleaned.isCorrect,
          });
        } else if (numMatches.length > 0 && numVal === 1) {
          // Reset if a fresh 1..4 option list starts lower down in the stem
          numMatches.length = 0;
          const leadMark = nm[1] || '';
          const postStar = nm[3] || '';
          const prefixMarked =
            leadMark.includes('*') ||
            postStar === '*' ||
            /\[[xX✓✔]\]|[✓✔]/.test(leadMark) ||
            Boolean(options.customCorrectMarker?.trim() && leadMark.includes(options.customCorrectMarker.trim()));
          const cleaned = stripCorrectMarkers(nm[5] || '', options.customCorrectMarker);
          numMatches.push({
            lineIdx: li,
            num: 1,
            text: cleaned.text,
            isCorrect: prefixMarked || cleaned.isCorrect,
          });
        }
      } else if (numMatches.length > 0) {
        // Check if it's an explanation / answer line trailing after 1..4 options
        const expM = t.match(explanationRe);
        const ansM = t.match(explicitAnsRe);
        if (expM) {
          if (expM[1].trim()) explanationLines.push(expM[1].trim());
        } else if (ansM) {
          const rawAnsToken = ansM[1].toUpperCase();
          const digitToLetter: Record<string, string> = { '1': 'A', '2': 'B', '3': 'C', '4': 'D' };
          explicitAnswerLetter = digitToLetter[rawAnsToken] || rawAnsToken;
        } else {
          // Continuation line of the previous numbered option
          const prev = numMatches[numMatches.length - 1];
          const cleanedCont = stripCorrectMarkers(t, options.customCorrectMarker);
          if (cleanedCont.isCorrect) prev.isCorrect = true;
          prev.text = `${prev.text}\n${cleanedCont.text}`;
        }
      }
    }

    if (numMatches.length >= 2) {
      const firstOptLineIdx = numMatches[0].lineIdx;
      const letters = ['A', 'B', 'C', 'D'];
      numMatches.slice(0, 4).forEach((nm, idx) => {
        extractedOptions.push({
          letter: letters[idx],
          text: nm.text,
          isCorrect: nm.isCorrect,
        });
      });
      questionLines.splice(firstOptLineIdx);
    } else {
      // Secondary fallback: bulleted options (- / • / + / – / o) at end of block when stem asks a question
      const bulletRe = new RegExp(
        `^\\s*(${customMarkEsc}(?:\\*{1,2}|\\[[xX✓✔]\\]|[✓✔])?\\s*)(?:[-–•+○▪►]|o\\s)\\s*(.*)$`
      );
      const trailingBullets: { lineIdx: number; text: string; isCorrect: boolean }[] = [];
      for (let li = questionLines.length - 1; li >= 1; li--) {
        const t = questionLines[li].trim();
        const bm = t.match(bulletRe);
        if (bm && bm[2].trim().length > 0) {
          const leadMark = bm[1] || '';
          const prefixMarked =
            leadMark.includes('*') ||
            /\[[xX✓✔]\]|[✓✔]/.test(leadMark) ||
            Boolean(options.customCorrectMarker?.trim() && leadMark.includes(options.customCorrectMarker.trim()));
          const cleaned = stripCorrectMarkers(bm[2], options.customCorrectMarker);
          trailingBullets.unshift({
            lineIdx: li,
            text: cleaned.text,
            isCorrect: prefixMarked || cleaned.isCorrect,
          });
        } else {
          break;
        }
      }
      if (trailingBullets.length >= 3 && trailingBullets.length <= 4) {
        const stemBefore = questionLines.slice(0, trailingBullets[0].lineIdx).join(' ').trim();
        if (/[?:]$/.test(stemBefore) || stemBefore.length >= 12) {
          const letters = ['A', 'B', 'C', 'D'];
          trailingBullets.forEach((b, idx) => {
            extractedOptions.push({
              letter: letters[idx],
              text: b.text,
              isCorrect: b.isCorrect,
            });
          });
          questionLines.splice(trailingBullets[0].lineIdx);
        }
      }
    }
  }

  // Clean question stem (preserve leading "Câu 34:" only if number > 1 and user wants reference, or strip standard prefix cleanly)
  let rawQ = questionLines.join('\n').trim();
  if (options.customQuestionPrefix?.trim()) {
    const esc = escapeRegExp(options.customQuestionPrefix.trim());
    rawQ = rawQ.replace(new RegExp(`^\\s*${esc}\\s*`, 'i'), '').trim();
  }
  const cleanQuestion = rawQ
    .replace(/^\s*(?:Câu(?:\s+hỏi)?|Question|Bài|Q)\s*\d+\s*(?:\[[^\]]*\])?\s*[:.)\-–]?\s*/i, '')
    .replace(/^\s*(?:\[\d+\]|\(\d+\)|\d+\s*[.):\-–])\s+/, '')
    .trim();

  // Fill-in-the-blank detection
  if (extractedOptions.length === 0 && /(\[?_{3,}\]?)/.test(cleanQuestion)) {
    const blankMatches = cleanQuestion.match(/(\[?_{3,}\]?)/g) || ['[___]'];
    return {
      id: generateId() + '_' + index,
      type: 'fill_blank',
      groupId: options.defaultGroupId,
      passageId: options.defaultPassageId,
      content: cleanQuestion,
      imageUrl: extractedImageUrl,
      options: [],
      correctOptionId: null,
      blankAnswers: blankMatches.map(() => ''),
      explanation: explanationLines.join('\n').trim() || undefined,
      tags: explicitTags.length > 0 ? explicitTags : undefined,
    };
  }

  // True / False detection
  const lowerOpts = extractedOptions.map(o => o.text.toLowerCase());
  if (
    (extractedOptions.length === 2 || extractedOptions.length === 3) &&
    ((lowerOpts.includes('true') && lowerOpts.includes('false')) ||
      (lowerOpts.includes('đúng') && lowerOpts.includes('sai')))
  ) {
    let tfCorrect: string | null = null;
    const tfOptions: OptionItem[] = extractedOptions.map(o => {
      const id = o.text.toUpperCase();
      if (o.isCorrect || (explicitAnswerLetter && o.letter === explicitAnswerLetter)) {
        tfCorrect = id;
      }
      return { id, text: o.text };
    });
    return {
      id: generateId() + '_' + index,
      type: 'true_false',
      groupId: options.defaultGroupId,
      passageId: options.defaultPassageId,
      content: cleanQuestion || rawQ || `Câu hỏi ${index + 1}`,
      imageUrl: extractedImageUrl,
      options: tfOptions,
      correctOptionId: tfCorrect,
      explanation: explanationLines.join('\n').trim() || undefined,
      tags: explicitTags.length > 0 ? explicitTags : undefined,
    };
  }

  // Resolve correctOptionId: explicit answer line > single marked option
  const markedOpts = extractedOptions.filter(o => o.isCorrect);
  let resolvedCorrect: string | null = explicitAnswerLetter;
  if (!resolvedCorrect && markedOpts.length === 1) {
    resolvedCorrect = markedOpts[0].letter;
  }

  // Build final A..D options aligned by letter when available
  const finalOptions: OptionItem[] = optionIds.map((id, i) => {
    const byLetter = extractedOptions.find(o => o.letter === id);
    const fallback = extractedOptions[i];
    return {
      id,
      text: (byLetter?.text ?? fallback?.text ?? '').trim(),
    };
  });

  const nonEmptyOptCount = finalOptions.filter(o => o.text.length > 0).length;
  const hasWarning = nonEmptyOptCount < 4 || !cleanQuestion;
  const warningMessage =
    nonEmptyOptCount < 4
      ? `Nhận diện được ${nonEmptyOptCount}/4 phương án A/B/C/D`
      : !cleanQuestion
      ? 'Thiếu nội dung câu hỏi'
      : undefined;

  return {
    id: generateId() + '_' + index,
    type: 'multiple_choice',
    groupId: options.defaultGroupId,
    passageId: options.defaultPassageId,
    content: cleanQuestion || rawQ || `Câu hỏi ${index + 1}`,
    imageUrl: extractedImageUrl,
    options: finalOptions,
    correctOptionId: resolvedCorrect && optionIds.includes(resolvedCorrect) ? resolvedCorrect : null,
    explanation: explanationLines.join('\n').trim() || undefined,
    tags: explicitTags.length > 0 ? explicitTags : undefined,
    hasWarning,
    warningMessage,
  };
}

function splitByEmptyLineBlocks(text: string): string[][] {
  const parts = text
    .split(/\n\s*\n/)
    .map(p => p.trim())
    .filter(Boolean);
  if (parts.length > 1) {
    return parts.map(p => p.split('\n').map(l => l.trimEnd()).filter(l => l.trim().length > 0));
  }
  return [text.split('\n').map(l => l.trimEnd()).filter(l => l.trim().length > 0)];
}

/**
 * Full Smart Import 2.0 detailed parser:
 * Returns parsed questions, raw source blocks (for Hybrid AI Repair), detected trailing answer keys,
 * and detected chapter boundaries.
 */
export function parseSmartQuestionsDetailed(
  rawText: string,
  options: SmartParseOptions = {}
): SmartParseDetailedResult {
  const preset = options.preset || 'auto';
  let normalized = rawText.replace(/\r\n/g, '\n').trim();
  if (!normalized) {
    return {
      questions: [],
      rawBlocks: [],
      detectedTrailingKeyCount: 0,
      detectedChapters: [],
      stats: { total: 0, ready: 0, missingAnswer: 0, hasError: 0 },
    };
  }

  // Quizlet explicit preset
  if (preset === 'quizlet') {
    return parseQuizletFormat(normalized, options);
  }

  // 1. Strip stray PDF page numbers if enabled
  if (options.stripPageNumbers !== false) {
    normalized = stripStrayPdfPageNumbers(normalized);
  }

  // 2. Auto-detect and detach trailing answer key block at end of document
  const { body: bodyWithoutTrailingKey, trailingKey } = extractTrailingAnswerKey(normalized);
  normalized = bodyWithoutTrailingKey;

  // 3. Detect Chapter headers & split into question blocks
  const chapterHeaderRe = /^\s*(?:CHƯƠNG|PHẦN|PART|CHAPTER|MODULE|CHỦ ĐỀ)\s+(?:\d+|[IVXLCDM]+)\b[^\n]{0,120}$/i;
  const vnQuestionHeaderRe = /^\s*(?:Câu(?:\s+hỏi)?|Question|Bài|Q)\s*\d+\s*(?:\[[^\]]*\])?\s*[:.)\-–]?\s*/i;
  const numberedHeaderRe = /^\s*(?:\[\d+\]|\(\d+\)|\d+\s*[.):\-–])\s+\S/;
  const customPrefixRe = options.customQuestionPrefix?.trim()
    ? new RegExp(`^\\s*${escapeRegExp(options.customQuestionPrefix.trim())}`, 'i')
    : null;

  const lines = normalized.split('\n');

  // Auto-detect which question splitter fits best
  let vnHeaderHits = 0;
  let numHeaderHits = 0;
  let startsAtOneCount = 0;
  for (const l of lines) {
    const t = l.trim();
    if (vnQuestionHeaderRe.test(t)) vnHeaderHits++;
    else if (numberedHeaderRe.test(t) && !/^\d+\.\s*(?:Nguyên giá|Khấu hao|Nợ |Vay |Vốn |Hàng |Tài sản|TSLĐ|TSCĐ|Phải |Chi phí|Xây dựng|Đầu tư|Chứng khoán|Các quỹ|Tóm tắt|Thẩm định|Kế hoạch|Phương án|Phân tích|Về |Tình hình|Nguồn vốn|Sử dụng|TS ngắn)/i.test(t)) {
      numHeaderHits++;
      if (/^(?:\[1\]|\(1\)|1[.):\-–])\s+\S/.test(t)) startsAtOneCount++;
    }
  }

  // If `1.` repeats across blocks (or there are only 1..4 without A/B/C/D), those 1..4 lines are OPTIONS, not question headers!
  const hasLetterOptionsAnywhere = /(?:^|\n|\s)\*?\(?A\)?[.):\-/]\s*\S/i.test(normalized);
  const numbersLookLikeOptions =
    startsAtOneCount >= 2 || (!hasLetterOptionsAnywhere && numHeaderHits >= 2 && numHeaderHits <= 4);

  const useCustom = Boolean(customPrefixRe);
  const useBlankLineMode =
    preset === 'blank_line' ||
    (!useCustom &&
      preset === 'auto' &&
      vnHeaderHits === 0 &&
      (numHeaderHits < 2 || numbersLookLikeOptions));
  const useNumberedMode =
    preset === 'numbered' ||
    (!useCustom &&
      preset === 'auto' &&
      vnHeaderHits === 0 &&
      numHeaderHits >= 2 &&
      !numbersLookLikeOptions);

  const chapterMarkers: { title: string; questionIndex: number }[] = [];
  let blocks: string[][] = [];

  if (useBlankLineMode) {
    // Check if document actually has quizlet tab-separated pairs when auto mode finds no A/B/C/D
    if (
      preset === 'auto' &&
      !/\bA[.:\-)]/i.test(normalized) &&
      lines.filter(l => l.includes('\t')).length >= 3
    ) {
      return parseQuizletFormat(rawText, options);
    }
    const rawParts = splitByEmptyLineBlocks(normalized);
    for (const part of rawParts) {
      if (part.length === 1 && chapterHeaderRe.test(part[0].trim())) {
        chapterMarkers.push({ title: part[0].trim(), questionIndex: blocks.length });
      } else {
        blocks.push(part);
      }
    }
  } else {
    let currentBlock: string[] = [];
    for (const rawLine of lines) {
      const line = rawLine.trimEnd();
      const trimmed = line.trim();
      if (!trimmed) continue;

      if (chapterHeaderRe.test(trimmed) && currentBlock.length === 0) {
        chapterMarkers.push({ title: trimmed, questionIndex: blocks.length });
        continue;
      }
      if (chapterHeaderRe.test(trimmed) && currentBlock.length > 0 && /\b[A-D][.:\-)]/i.test(currentBlock.join('\n'))) {
        blocks.push(currentBlock);
        currentBlock = [];
        chapterMarkers.push({ title: trimmed, questionIndex: blocks.length });
        continue;
      }

      const isStart = useCustom
        ? customPrefixRe!.test(trimmed)
        : useNumberedMode
        ? numberedHeaderRe.test(trimmed)
        : vnQuestionHeaderRe.test(trimmed);

      if (isStart) {
        if (currentBlock.length > 0) {
          blocks.push(currentBlock);
        }
        currentBlock = [line];
      } else {
        currentBlock.push(line);
      }
    }
    if (currentBlock.length > 0) {
      blocks.push(currentBlock);
    }

    // If whole doc had [<$>] without Câu N headers, split by blank lines
    if (blocks.length <= 1 && normalized.includes('[<$>]')) {
      blocks = splitByEmptyLineBlocks(normalized);
    }
  }

  const rawBlocks = blocks.map(b => b.join('\n'));
  const questions = blocks.map((b, idx) => parseSingleBlock(b, idx, options));

  // 4. Apply trailing answer key if detected!
  let detectedTrailingKeyCount = 0;
  if (trailingKey && questions.length > 0) {
    const keyMap = parseAnswerKeyString(trailingKey, questions.length);
    questions.forEach((q, idx) => {
      if (keyMap[idx] && !q.correctOptionId && (q.type || 'multiple_choice') === 'multiple_choice') {
        q.correctOptionId = keyMap[idx];
        detectedTrailingKeyCount++;
      }
    });
  }

  // 5. Build detected chapter ranges
  const detectedChapters: DetectedChapter[] = [];
  if (chapterMarkers.length >= 2) {
    chapterMarkers.forEach((ch, idx) => {
      const nextStart =
        idx + 1 < chapterMarkers.length ? chapterMarkers[idx + 1].questionIndex : questions.length;
      if (nextStart > ch.questionIndex) {
        detectedChapters.push({
          title: ch.title,
          startIndex: ch.questionIndex,
          endIndex: nextStart,
        });
      }
    });
  }

  return {
    questions,
    rawBlocks,
    detectedTrailingKeyCount,
    detectedChapters,
    stats: computeParseStats(questions),
  };
}

/** Backwards-compatible wrapper used across the app */
export function parseSmartQuestions(
  rawText: string,
  defaultGroupId?: string,
  defaultPassageId?: string
): Question[] {
  return parseSmartQuestionsDetailed(rawText, { defaultGroupId, defaultPassageId }).questions;
}

/**
 * Normalizes question content for duplicate detection across imports.
 */
export function normalizeQuestionFingerprint(content: string): string {
  return content
    .toLowerCase()
    .replace(/^\s*(?:câu(?:\s+hỏi)?|question|bài)\s*\d+\s*[:.)\-–]?\s*/i, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .slice(0, 180);
}

export function deduplicateQuestions(
  existing: Question[],
  incoming: Question[],
  mode: 'skip' | 'update' | 'keep_all'
): {
  merged: Question[];
  addedCount: number;
  updatedCount: number;
  duplicateCount: number;
} {
  if (mode === 'keep_all' || existing.length === 0) {
    return {
      merged: [...existing, ...incoming],
      addedCount: incoming.length,
      updatedCount: 0,
      duplicateCount: 0,
    };
  }

  const fpIndex = new Map<string, number>();
  existing.forEach((q, idx) => {
    const fp = normalizeQuestionFingerprint(q.content);
    if (fp) fpIndex.set(fp, idx);
  });

  const next = [...existing];
  let addedCount = 0;
  let updatedCount = 0;
  let duplicateCount = 0;

  for (const inc of incoming) {
    const fp = normalizeQuestionFingerprint(inc.content);
    const existingIdx = fp ? fpIndex.get(fp) : undefined;
    if (existingIdx !== undefined) {
      duplicateCount++;
      if (mode === 'update') {
        const prev = next[existingIdx];
        next[existingIdx] = {
          ...prev,
          correctOptionId: inc.correctOptionId ?? prev.correctOptionId,
          explanation: inc.explanation || prev.explanation,
          tags: inc.tags && inc.tags.length > 0 ? inc.tags : prev.tags,
          imageUrl: inc.imageUrl || prev.imageUrl,
        };
        updatedCount++;
      }
    } else {
      if (fp) fpIndex.set(fp, next.length);
      next.push(inc);
      addedCount++;
    }
  }

  return { merged: next, addedCount, updatedCount, duplicateCount };
}

export function cleanOcrQuizText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/^\s+|\s+$/gm, '')
    .replace(/^(C[aâ]u|Question|Bài)\s*(\d+)\s*[:.]\s*/gim, 'Câu $2: ')
    .replace(/^\(?([A-D])\)?\s*[.:,]\s*/gm, '$1. ')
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
