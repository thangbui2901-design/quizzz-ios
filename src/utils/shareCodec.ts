import LZString from 'lz-string';
import {
  Subject,
  Quiz,
  Question,
  QuestionGroup,
  Passage,
  VocabItem,
  QuestionType,
} from '../types';
import { generateId } from './parser';

interface CompactPayload {
  v: 1;
  t: string;
  d?: string;
  m: number;
  sn?: string;
  sc?: string;
  si?: string;
  g?: { i: string; n: string; tp: QuestionGroup['type'] }[];
  p?: { i: string; t: string; c: string }[];
  vc?: { t: string; m: string; e?: string }[];
  q: {
    tp?: QuestionType;
    gi?: string;
    pi?: string;
    c: string;
    o?: [string, string][];
    a?: string | null;
    b?: string[];
    mt?: [string, string][];
    ex?: string;
  }[];
}

export interface DecodedSharedQuiz {
  quiz: Quiz;
  suggestedSubjectName: string;
  suggestedSubjectColor: string;
  suggestedSubjectIcon: string;
}

export function encodeQuizToShareHash(
  quiz: Quiz,
  subject?: Subject,
  questionSlice?: Question[]
): string {
  const targetQuestions = questionSlice ?? quiz.questions;

  const payload: CompactPayload = {
    v: 1,
    t: quiz.title,
    m: quiz.timeLimitMinutes,
    q: targetQuestions.map(item => {
      const qObj: CompactPayload['q'][number] = {
        c: item.content,
      };
      if (item.type && item.type !== 'multiple_choice') qObj.tp = item.type;
      if (item.groupId) qObj.gi = item.groupId;
      if (item.passageId) qObj.pi = item.passageId;
      if (item.options && item.options.length > 0) {
        qObj.o = item.options.map(opt => [opt.id, opt.text]);
      }
      if (item.correctOptionId !== undefined) qObj.a = item.correctOptionId;
      if (item.blankAnswers && item.blankAnswers.length > 0) qObj.b = item.blankAnswers;
      if (item.matchingPairs && item.matchingPairs.length > 0) {
        qObj.mt = item.matchingPairs.map(pair => [pair.left, pair.right]);
      }
      if (item.explanation && item.explanation.trim()) qObj.ex = item.explanation.trim();
      return qObj;
    }),
  };

  if (quiz.description && quiz.description.trim()) payload.d = quiz.description.trim();
  if (subject) {
    payload.sn = subject.name;
    payload.sc = subject.color;
    payload.si = subject.icon;
  }
  if (quiz.groups && quiz.groups.length > 0) {
    payload.g = quiz.groups.map(grp => ({ i: grp.id, n: grp.name, tp: grp.type }));
  }
  if (quiz.passages && quiz.passages.length > 0) {
    payload.p = quiz.passages.map(psg => ({ i: psg.id, t: psg.title, c: psg.content }));
  }
  if (quiz.vocabularies && quiz.vocabularies.length > 0) {
    payload.vc = quiz.vocabularies.map(v => ({
      t: v.term,
      m: v.meaning,
      ...(v.example ? { e: v.example } : {}),
    }));
  }

  return LZString.compressToEncodedURIComponent(JSON.stringify(payload));
}

export function buildQuizShareUri(
  quiz: Quiz,
  subject?: Subject,
  questionSlice?: Question[]
): string {
  const encoded = encodeQuizToShareHash(quiz, subject, questionSlice);
  return `quiznote://share?data=${encoded}`;
}

export function decodeQuizFromShareString(rawInput: string): DecodedSharedQuiz | null {
  try {
    let clean = rawInput.trim();
    if (!clean) return null;

    const hashIdx = clean.indexOf('#share=');
    if (hashIdx >= 0) {
      clean = clean.slice(hashIdx + '#share='.length);
    } else if (clean.includes('data=')) {
      const idx = clean.indexOf('data=');
      clean = clean.slice(idx + 'data='.length).split('&')[0];
    } else if (clean.startsWith('share=')) {
      clean = clean.slice('share='.length);
    }

    const decompressed = LZString.decompressFromEncodedURIComponent(clean.trim());
    if (!decompressed) return null;

    const raw = JSON.parse(decompressed) as CompactPayload;
    if (!raw || raw.v !== 1 || !Array.isArray(raw.q) || !raw.t) return null;

    const groupIdMap = new Map<string, string>();
    const groups: QuestionGroup[] = (raw.g || []).map(g => {
      const newId = generateId();
      groupIdMap.set(g.i, newId);
      return {
        id: newId,
        name: g.n,
        type: g.tp || 'SINGLE ANSWER',
      };
    });

    const passageIdMap = new Map<string, string>();
    const passages: Passage[] = (raw.p || []).map(p => {
      const newId = generateId();
      passageIdMap.set(p.i, newId);
      return {
        id: newId,
        title: p.t,
        content: p.c,
      };
    });

    const vocabularies: VocabItem[] = (raw.vc || []).map(v => ({
      id: generateId(),
      term: v.t,
      meaning: v.m,
      example: v.e,
    }));

    const questions: Question[] = raw.q.map(item => ({
      id: generateId(),
      type: item.tp || 'multiple_choice',
      groupId: item.gi ? groupIdMap.get(item.gi) || groups[0]?.id : groups[0]?.id,
      passageId: item.pi ? passageIdMap.get(item.pi) : undefined,
      content: item.c,
      options: (item.o || []).map(([id, text]) => ({ id, text })),
      correctOptionId: item.a ?? null,
      blankAnswers: item.b,
      matchingPairs: item.mt
        ? item.mt.map(([left, right]) => ({ id: generateId(), left, right }))
        : undefined,
      explanation: item.ex,
    }));

    const quiz: Quiz = {
      id: generateId(),
      subjectId: '',
      title: raw.t,
      description: raw.d || '',
      timeLimitMinutes: raw.m || 30,
      defaultMode: 'practice',
      shuffleQuestions: false,
      shuffleOptions: false,
      groups,
      passages,
      vocabularies,
      questions,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    return {
      quiz,
      suggestedSubjectName: raw.sn || 'Đề chia sẻ',
      suggestedSubjectColor: raw.sc || '#5B4FE9',
      suggestedSubjectIcon: raw.si || 'BookOpen',
    };
  } catch {
    return null;
  }
}
