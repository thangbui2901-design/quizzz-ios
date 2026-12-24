import { Question } from '../types';

const DAY_MS = 86_400_000;

/**
 * Leitner / SM-2 Lite Spaced Repetition intervals in days:
 * Box 0 (Wrong / Reset): immediate
 * Box 1: +1 day
 * Box 2: +3 days
 * Box 3: +7 days
 * Box 4 (Mastered, >= 3 consecutive correct): +21 days & auto-clears revision flag
 */
export const SRS_INTERVAL_DAYS = [0, 1, 3, 7, 21] as const;

export function getSrsBoxLabel(box: number): string {
  const clamped = Math.max(0, Math.min(4, Math.floor(box || 0)));
  const labels = ['Mới học · Hộp 0', 'Ôn sau 1 ngày', 'Ôn sau 3 ngày', 'Ôn sau 7 ngày', 'Đã thuộc vững'];
  return labels[clamped];
}

export function applySpacedRepetitionResult(
  q: Question,
  isRight: boolean,
  now: number = Date.now()
): Question {
  if (!isRight) {
    return {
      ...q,
      correctStreak: 0,
      wrongStreak: (q.wrongStreak || 0) + 1,
      srsBox: 0,
      lastReviewedAt: now,
      nextReviewAt: now,
      savedForRevision: true,
    };
  }

  const nextCorrect = (q.correctStreak || 0) + 1;
  const nextBox = Math.min(4, (q.srsBox ?? 0) + 1);
  const graduated = nextCorrect >= 3 || nextBox >= 4;
  const intervalDays = SRS_INTERVAL_DAYS[nextBox] ?? 21;

  return {
    ...q,
    correctStreak: nextCorrect,
    wrongStreak: 0,
    srsBox: nextBox,
    lastReviewedAt: now,
    nextReviewAt: now + intervalDays * DAY_MS,
    savedForRevision: graduated ? false : q.savedForRevision,
  };
}

export function isQuestionDueForSrs(q: Question, now: number = Date.now()): boolean {
  if ((q.wrongStreak || 0) > 0) return true;
  if (typeof q.nextReviewAt === 'number' && q.nextReviewAt <= now) {
    return (q.srsBox ?? 0) < 4;
  }
  return Boolean(q.savedForRevision && (q.correctStreak || 0) < 3);
}

export function computeSrsPriority(q: Question, now: number = Date.now()): number {
  let score = (q.wrongStreak || 0) * 100;
  if (typeof q.nextReviewAt === 'number' && q.nextReviewAt <= now) {
    const overdueDays = Math.min(30, (now - q.nextReviewAt) / DAY_MS);
    score += 40 + overdueDays * 10;
  }
  if (q.savedForRevision) score += 25;
  if (q.bookmarked) score += 15;
  score -= (q.correctStreak || 0) * 12;
  return score;
}
