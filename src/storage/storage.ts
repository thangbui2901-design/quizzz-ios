import AsyncStorage from '@react-native-async-storage/async-storage';
import { Subject, Quiz, QuizAttempt, BackupData, AppSettings, ExamDraft } from '../types';
import { PRELOADED_BOOKS } from '../data/preloadedBooks';

const KEYS = {
  SUBJECTS: '@quiznote/subjects',
  QUIZZES: '@quiznote/quizzes',
  ATTEMPTS: '@quiznote/attempts',
  SETTINGS: '@quiznote/settings',
  EXAM_DRAFT: '@quiznote/exam_draft',
  SEEDED_BOOKS: '@quiznote/seeded_books',
};

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  themeId: 'oled-obsidian',
  accentColor: null,
  dailyGoal: 50,
  examFontSize: 16,
  autoNextSeconds: 2,
  hapticsEnabled: true,
  soundEnabled: true,
  reduceMotion: false,
  autoNextDefault: true,
  displayName: 'Học viên Quizzz',
  roleLabel: 'Sinh viên',
  avatarId: 'student1',
  hasSeenOnboarding: false,
  favoriteSubjectIds: [],
  kpiReminderEnabled: false,
  kpiReminderHour: 20,
  kpiReminderMinute: 0,
  autoCloudSync: true,
  lastCloudSyncAt: undefined,
};

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJson<T>(key: string, value: T): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

export const storageService = {
  async getAllData(): Promise<{
    subjects: Subject[];
    quizzes: Quiz[];
    attempts: QuizAttempt[];
    settings: AppSettings;
  }> {
    const [subjectsRaw, quizzesRaw, attempts, settings, seededBookIds] = await Promise.all([
      readJson<Subject[]>(KEYS.SUBJECTS, []),
      readJson<Quiz[]>(KEYS.QUIZZES, []),
      readJson<QuizAttempt[]>(KEYS.ATTEMPTS, []),
      readJson<AppSettings>(KEYS.SETTINGS, DEFAULT_SETTINGS),
      readJson<string[]>(KEYS.SEEDED_BOOKS, []),
    ]);

    let subjects = subjectsRaw;
    let quizzes = quizzesRaw;

    const pendingBooks = PRELOADED_BOOKS.filter(b => !seededBookIds.includes(b.seedId));
    if (pendingBooks.length > 0) {
      let subjectsChanged = false;
      let quizzesChanged = false;
      const nextSubjects = [...subjects];
      const nextQuizzes = [...quizzes];
      const nextSeededIds = [...seededBookIds];

      for (const book of pendingBooks) {
        if (!nextSubjects.some(s => s.id === book.subject.id)) {
          nextSubjects.unshift(book.subject);
          subjectsChanged = true;
        }
        for (const qz of book.quizzes) {
          if (!nextQuizzes.some(q => q.id === qz.id)) {
            nextQuizzes.unshift(qz);
            quizzesChanged = true;
          }
        }
        nextSeededIds.push(book.seedId);
      }

      subjects = nextSubjects;
      quizzes = nextQuizzes;

      const writes: Promise<void>[] = [writeJson(KEYS.SEEDED_BOOKS, nextSeededIds)];
      if (subjectsChanged) writes.push(writeJson(KEYS.SUBJECTS, subjects));
      if (quizzesChanged) writes.push(writeJson(KEYS.QUIZZES, quizzes));
      await Promise.all(writes);
    }

    const mergedSettings: AppSettings = { ...DEFAULT_SETTINGS, ...settings };
    if (mergedSettings.displayName === 'Học viên QuizNote') {
      mergedSettings.displayName = 'Học viên Quizzz';
    }

    return {
      subjects: subjects.sort((a, b) => b.createdAt - a.createdAt),
      quizzes: quizzes.sort((a, b) => b.updatedAt - a.updatedAt),
      attempts: attempts.sort((a, b) => b.createdAt - a.createdAt),
      settings: mergedSettings,
    };
  },

  async saveSettings(settings: AppSettings): Promise<void> {
    await writeJson(KEYS.SETTINGS, settings);
  },

  async saveSubject(subject: Subject): Promise<void> {
    const list = await readJson<Subject[]>(KEYS.SUBJECTS, []);
    const exists = list.some(s => s.id === subject.id);
    const next = exists ? list.map(s => (s.id === subject.id ? subject : s)) : [subject, ...list];
    await writeJson(KEYS.SUBJECTS, next);
  },

  async deleteSubjectAndChildren(subjectId: string): Promise<void> {
    const [subjects, quizzes] = await Promise.all([
      readJson<Subject[]>(KEYS.SUBJECTS, []),
      readJson<Quiz[]>(KEYS.QUIZZES, []),
    ]);
    await Promise.all([
      writeJson(
        KEYS.SUBJECTS,
        subjects.filter(s => s.id !== subjectId)
      ),
      writeJson(
        KEYS.QUIZZES,
        quizzes.filter(q => q.subjectId !== subjectId)
      ),
    ]);
  },

  async saveQuiz(quiz: Quiz): Promise<void> {
    const list = await readJson<Quiz[]>(KEYS.QUIZZES, []);
    const exists = list.some(q => q.id === quiz.id);
    const next = exists ? list.map(q => (q.id === quiz.id ? quiz : q)) : [quiz, ...list];
    await writeJson(KEYS.QUIZZES, next);
  },

  async saveQuizzesBatch(updatedQuizzes: Quiz[]): Promise<void> {
    if (updatedQuizzes.length === 0) return;
    const list = await readJson<Quiz[]>(KEYS.QUIZZES, []);
    const map = new Map(list.map(q => [q.id, q]));
    updatedQuizzes.forEach(q => map.set(q.id, q));
    await writeJson(KEYS.QUIZZES, Array.from(map.values()));
  },

  async deleteQuiz(quizId: string): Promise<void> {
    const list = await readJson<Quiz[]>(KEYS.QUIZZES, []);
    await writeJson(
      KEYS.QUIZZES,
      list.filter(q => q.id !== quizId)
    );
  },

  async saveAttempt(attempt: QuizAttempt): Promise<void> {
    const list = await readJson<QuizAttempt[]>(KEYS.ATTEMPTS, []);
    const next = [attempt, ...list.filter(a => a.id !== attempt.id)];
    await writeJson(KEYS.ATTEMPTS, next);
  },

  async deleteAttempt(attemptId: string): Promise<void> {
    const list = await readJson<QuizAttempt[]>(KEYS.ATTEMPTS, []);
    await writeJson(
      KEYS.ATTEMPTS,
      list.filter(a => a.id !== attemptId)
    );
  },

  async getExamDraft(): Promise<ExamDraft | null> {
    const draft = await readJson<ExamDraft | null>(KEYS.EXAM_DRAFT, null);
    if (!draft || !draft.session?.quiz || !Array.isArray(draft.session.questions)) return null;
    if (draft.session.questions.length === 0) return null;
    return draft;
  },

  async saveExamDraft(draft: ExamDraft): Promise<void> {
    await writeJson(KEYS.EXAM_DRAFT, draft);
  },

  async clearExamDraft(): Promise<void> {
    await AsyncStorage.removeItem(KEYS.EXAM_DRAFT);
  },

  async clearAllData(): Promise<void> {
    await AsyncStorage.multiRemove([KEYS.SUBJECTS, KEYS.QUIZZES, KEYS.ATTEMPTS, KEYS.EXAM_DRAFT]);
  },

  async importBackup(data: BackupData): Promise<void> {
    await Promise.all([
      writeJson(KEYS.SUBJECTS, Array.isArray(data.subjects) ? data.subjects : []),
      writeJson(KEYS.QUIZZES, Array.isArray(data.quizzes) ? data.quizzes : []),
      writeJson(KEYS.ATTEMPTS, Array.isArray(data.attempts) ? data.attempts : []),
    ]);
  },
};
