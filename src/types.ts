export type QuestionType = 'multiple_choice' | 'true_false' | 'fill_blank' | 'matching';

export interface Subject {
  id: string;
  name: string;
  icon: string;
  color: string;
  examDate?: string; // YYYY-MM-DD
  createdAt: number;
}

export interface OptionItem {
  id: string; // 'A' | 'B' | 'C' | 'D' | 'TRUE' | 'FALSE' | 'NOT GIVEN'
  text: string;
}

export interface MatchingPair {
  id: string;
  left: string;
  right: string;
}

export interface Passage {
  id: string;
  title: string;
  content: string;
}

export interface QuestionGroup {
  id: string;
  name: string;
  type: 'SINGLE ANSWER' | 'T/F/NG' | 'FILL BLANK' | 'MATCHING' | 'CUSTOM';
  instruction?: string;
}

export interface VocabItem {
  id: string;
  term: string;
  meaning: string;
  example?: string;
  isHard?: boolean;
}

export interface Question {
  id: string;
  type?: QuestionType;
  groupId?: string;
  passageId?: string;
  content: string;
  imageUrl?: string;
  options: OptionItem[];
  correctOptionId: string | null;
  blankAnswers?: string[];
  matchingPairs?: MatchingPair[];
  explanation?: string;
  personalNote?: string;
  tags?: string[];
  bookmarked?: boolean;
  savedForRevision?: boolean;
  wrongStreak?: number;
  correctStreak?: number;
  srsBox?: number;
  nextReviewAt?: number;
  lastReviewedAt?: number;
  sourceQuizId?: string;
  hasWarning?: boolean;
  warningMessage?: string;
}

export interface Quiz {
  id: string;
  subjectId: string;
  title: string;
  description: string;
  timeLimitMinutes: number;
  defaultMode: 'practice' | 'exam';
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  passages?: Passage[];
  groups?: QuestionGroup[];
  vocabularies?: VocabItem[];
  questions: Question[];
  createdAt: number;
  updatedAt: number;
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  quizTitle: string;
  subjectId: string;
  mode: 'practice' | 'exam';
  totalQuestions: number;
  correctCount: number;
  wrongCount: number;
  skippedCount: number;
  scoreTenScale: number;
  accuracyPercent: number;
  durationSeconds: number;
  answers: Record<string, string | null>;
  questionTimes?: Record<string, number>;
  bookmarkedIds?: string[];
  revisionIds?: string[];
  createdAt: number;
}

export interface BackupData {
  version: number;
  exportedAt: number;
  subjects: Subject[];
  quizzes: Quiz[];
  attempts: QuizAttempt[];
}

export type ThemePreference = 'system' | 'light' | 'dark';

export interface AppSettings {
  theme: ThemePreference;
  themeId: string;
  accentColor: string | null; // null = follow theme default accent
  dailyGoal: number;
  examFontSize: number; // 14..22
  autoNextSeconds: 1 | 2 | 3;
  hapticsEnabled: boolean;
  soundEnabled?: boolean;
  reduceMotion?: boolean;
  autoNextDefault: boolean;
  displayName: string;
  roleLabel: string;
  avatarId: string;
  hasSeenOnboarding: boolean;
  favoriteSubjectIds: string[];
  kpiReminderEnabled?: boolean;
  kpiReminderHour?: number;
  kpiReminderMinute?: number;
  autoCloudSync?: boolean;
  lastCloudSyncAt?: number;
}

export type MainTab = 'exam' | 'revision' | 'history' | 'settings';

export interface ExamSession {
  quiz: Quiz;
  mode: 'practice' | 'exam';
  questions: Question[];
  isCustomMix?: boolean;
  isPreviewStudy?: boolean;
}

export interface ExamDraft {
  session: ExamSession;
  currentIndex: number;
  answers: Record<string, string | null>;
  lockedPractice: Record<string, boolean>;
  remainingSeconds: number;
  elapsedSeconds: number;
  savedAt: number;
}
