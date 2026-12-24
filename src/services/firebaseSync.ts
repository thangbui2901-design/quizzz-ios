import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { initializeApp, getApps, deleteApp, FirebaseApp } from 'firebase/app';
import {
  getAuth,
  Auth,
  User,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
} from 'firebase/auth';
import {
  getFirestore,
  Firestore,
  collection,
  doc,
  getDoc,
  getDocs,
  writeBatch,
  setDoc,
} from 'firebase/firestore';
import { Subject, Quiz, QuizAttempt } from '../types';
import { storageService } from '../storage/storage';
import { generateId } from '../utils/parser';

const FIREBASE_CONFIG_KEY = '@quiznote/firebase_config';
const FIREBASE_APP_NAME = 'quizzz-cloud-sync';

export interface FirebaseClientConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
}

export interface CloudSyncStatus {
  configured: boolean;
  projectId: string | null;
  userEmail: string | null;
  uid: string | null;
}

export interface CloudSyncResult {
  subjectsCount: number;
  quizzesCount: number;
  attemptsCount: number;
  syncedAt: number;
}

let activeApp: FirebaseApp | null = null;
let activeAuth: Auth | null = null;
let activeDb: Firestore | null = null;
let activeConfigHash: string | null = null;

function readEnvConfig(): FirebaseClientConfig | null {
  const apiKey = process.env.EXPO_PUBLIC_FIREBASE_API_KEY?.trim();
  const authDomain = process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim();
  const projectId = process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  const appId = process.env.EXPO_PUBLIC_FIREBASE_APP_ID?.trim();
  if (!apiKey || !projectId || !appId) return null;
  return {
    apiKey,
    authDomain: authDomain || `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() || undefined,
    messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim() || undefined,
    appId,
  };
}

/**
 * Accepts either valid JSON or a copied JS `const firebaseConfig = { ... };` snippet from Firebase Console.
 */
export function parseFirebaseConfigInput(raw: string): FirebaseClientConfig | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const extractField = (key: string): string => {
    const re = new RegExp(`["']?${key}["']?\\s*:\\s*["']([^"']+)["']`);
    const m = trimmed.match(re);
    return m ? m[1].trim() : '';
  };

  try {
    const jsonMatch = trimmed.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]) as Partial<FirebaseClientConfig>;
      if (parsed.apiKey && parsed.projectId && parsed.appId) {
        return {
          apiKey: String(parsed.apiKey).trim(),
          authDomain: String(parsed.authDomain || `${parsed.projectId}.firebaseapp.com`).trim(),
          projectId: String(parsed.projectId).trim(),
          storageBucket: parsed.storageBucket ? String(parsed.storageBucket).trim() : undefined,
          messagingSenderId: parsed.messagingSenderId
            ? String(parsed.messagingSenderId).trim()
            : undefined,
          appId: String(parsed.appId).trim(),
        };
      }
    }
  } catch {
    // Fallback to regex extraction for JS object literal pasted directly from Firebase Console
  }

  const apiKey = extractField('apiKey');
  const projectId = extractField('projectId');
  const appId = extractField('appId');
  if (!apiKey || !projectId || !appId) return null;

  return {
    apiKey,
    authDomain: extractField('authDomain') || `${projectId}.firebaseapp.com`,
    projectId,
    storageBucket: extractField('storageBucket') || undefined,
    messagingSenderId: extractField('messagingSenderId') || undefined,
    appId,
  };
}

/** Recursively removes `undefined` keys because Cloud Firestore rejects undefined fields. */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map(item => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    Object.entries(value as Record<string, unknown>).forEach(([k, v]) => {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    });
    return out as T;
  }
  return value;
}

function mergeById<T extends { id: string; createdAt: number; updatedAt?: number }>(
  localItems: T[],
  remoteItems: T[]
): T[] {
  const map = new Map<string, T>();
  localItems.forEach(item => map.set(item.id, item));
  remoteItems.forEach(remote => {
    const existing = map.get(remote.id);
    if (!existing) {
      map.set(remote.id, remote);
      return;
    }
    const existingTs = existing.updatedAt ?? existing.createdAt ?? 0;
    const remoteTs = remote.updatedAt ?? remote.createdAt ?? 0;
    if (remoteTs >= existingTs) {
      map.set(remote.id, remote);
    }
  });
  return Array.from(map.values());
}

async function commitBatchedDocs(
  db: Firestore,
  uid: string,
  subcollection: 'subjects' | 'quizzes' | 'attempts',
  items: { id: string }[]
) {
  const CHUNK_SIZE = 400; // Firestore writeBatch limit is 500 ops
  for (let i = 0; i < items.length; i += CHUNK_SIZE) {
    const slice = items.slice(i, i + CHUNK_SIZE);
    const batch = writeBatch(db);
    slice.forEach(item => {
      const ref = doc(db, 'users', uid, subcollection, item.id);
      batch.set(ref, stripUndefined(item), { merge: true });
    });
    await batch.commit();
  }
}

export const firebaseSyncService = {
  async getSavedConfig(): Promise<FirebaseClientConfig | null> {
    try {
      const raw = await AsyncStorage.getItem(FIREBASE_CONFIG_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as FirebaseClientConfig;
        if (parsed?.apiKey && parsed?.projectId && parsed?.appId) return parsed;
      }
    } catch {
      // Ignore storage parse error
    }
    return readEnvConfig();
  },

  async saveConfig(config: FirebaseClientConfig): Promise<void> {
    await AsyncStorage.setItem(FIREBASE_CONFIG_KEY, JSON.stringify(config));
    await this.ensureInitialized(config);
  },

  async clearConfig(): Promise<void> {
    if (activeAuth) {
      try {
        await signOut(activeAuth);
      } catch {
        // ignore
      }
    }
    if (activeApp) {
      try {
        await deleteApp(activeApp);
      } catch {
        // ignore
      }
    }
    activeApp = null;
    activeAuth = null;
    activeDb = null;
    activeConfigHash = null;
    await AsyncStorage.removeItem(FIREBASE_CONFIG_KEY);
  },

  async ensureInitialized(explicitConfig?: FirebaseClientConfig): Promise<{
    app: FirebaseApp;
    auth: Auth;
    db: Firestore;
    config: FirebaseClientConfig;
  } | null> {
    const config = explicitConfig ?? (await this.getSavedConfig());
    if (!config) return null;

    const hash = `${config.projectId}|${config.apiKey}|${config.appId}`;
    if (activeApp && activeAuth && activeDb && activeConfigHash === hash) {
      return { app: activeApp, auth: activeAuth, db: activeDb, config };
    }

    const existing = getApps().find(a => a.name === FIREBASE_APP_NAME);
    if (existing) {
      await deleteApp(existing).catch(() => {});
    }

    activeApp = initializeApp(config, FIREBASE_APP_NAME);
    activeAuth = getAuth(activeApp);
    activeDb = getFirestore(activeApp);
    activeConfigHash = hash;
    return { app: activeApp, auth: activeAuth, db: activeDb, config };
  },

  async getStatus(): Promise<CloudSyncStatus> {
    const ctx = await this.ensureInitialized();
    if (!ctx) {
      return { configured: false, projectId: null, userEmail: null, uid: null };
    }
    const user = ctx.auth.currentUser;
    return {
      configured: true,
      projectId: ctx.config.projectId,
      userEmail: user?.email ?? null,
      uid: user?.uid ?? null,
    };
  },

  async subscribeAuth(callback: (user: User | null) => void): Promise<() => void> {
    const ctx = await this.ensureInitialized();
    if (!ctx) {
      callback(null);
      return () => {};
    }
    return onAuthStateChanged(ctx.auth, callback);
  },

  async signIn(email: string, password: string): Promise<User> {
    const ctx = await this.ensureInitialized();
    if (!ctx) throw new Error('Chưa cấu hình Firebase Project.');
    const cred = await signInWithEmailAndPassword(ctx.auth, email.trim(), password);
    return cred.user;
  },

  async signUp(email: string, password: string): Promise<User> {
    const ctx = await this.ensureInitialized();
    if (!ctx) throw new Error('Chưa cấu hình Firebase Project.');
    const cred = await createUserWithEmailAndPassword(ctx.auth, email.trim(), password);
    return cred.user;
  },

  async signOutUser(): Promise<void> {
    const ctx = await this.ensureInitialized();
    if (!ctx) return;
    await signOut(ctx.auth);
  },

  /**
   * Smart Two-Way Cloud Sync:
   * 1. Pulls remote subjects/quizzes/attempts from `users/{uid}/...`
   * 2. Merges with local AsyncStorage data keeping the newest `updatedAt`/`createdAt`
   * 3. Saves merged dataset locally AND pushes merged documents back to Cloud Firestore
   */
  async syncNow(displayName?: string): Promise<CloudSyncResult> {
    const ctx = await this.ensureInitialized();
    if (!ctx) throw new Error('Chưa cấu hình Firebase Project.');
    const user = ctx.auth.currentUser;
    if (!user) throw new Error('Vui lòng đăng nhập tài khoản Firebase trước khi đồng bộ.');

    const uid = user.uid;
    const [localData, subSnap, quizSnap, attSnap] = await Promise.all([
      storageService.getAllData(),
      getDocs(collection(ctx.db, 'users', uid, 'subjects')),
      getDocs(collection(ctx.db, 'users', uid, 'quizzes')),
      getDocs(collection(ctx.db, 'users', uid, 'attempts')),
    ]);

    const remoteSubjects = subSnap.docs.map(d => d.data() as Subject);
    const remoteQuizzes = quizSnap.docs.map(d => d.data() as Quiz);
    const remoteAttempts = attSnap.docs.map(d => d.data() as QuizAttempt);

    const mergedSubjects = mergeById(localData.subjects, remoteSubjects);
    const mergedQuizzes = mergeById(localData.quizzes, remoteQuizzes);
    const mergedAttempts = mergeById(localData.attempts, remoteAttempts);

    // Save merged truth locally first
    await storageService.importBackup({
      version: 5,
      exportedAt: Date.now(),
      subjects: mergedSubjects,
      quizzes: mergedQuizzes,
      attempts: mergedAttempts,
    });

    // Push merged truth to Cloud Firestore in safe batches
    await Promise.all([
      commitBatchedDocs(ctx.db, uid, 'subjects', mergedSubjects),
      commitBatchedDocs(ctx.db, uid, 'quizzes', mergedQuizzes),
      commitBatchedDocs(ctx.db, uid, 'attempts', mergedAttempts),
    ]);

    const syncedAt = Date.now();
    await setDoc(
      doc(ctx.db, 'users', uid),
      stripUndefined({
        updatedAt: syncedAt,
        displayName: (displayName || localData.settings.displayName || 'Học viên Quizzz').slice(0, 120),
        lastDevice: Platform.OS === 'web' ? 'Web' : Platform.OS === 'ios' ? 'iPhone / iPad' : Platform.OS,
        subjectsCount: mergedSubjects.length,
        quizzesCount: mergedQuizzes.length,
        attemptsCount: mergedAttempts.length,
      }),
      { merge: true }
    );

    return {
      subjectsCount: mergedSubjects.length,
      quizzesCount: mergedQuizzes.length,
      attemptsCount: mergedAttempts.length,
      syncedAt,
    };
  },

  /**
   * Publishes a full-length quiz (up to 500 questions) to `shared_quizzes/{shareCode}`
   * so friends can import long exam banks via a short cloud link or 10-char code.
   */
  async publishSharedQuiz(
    quiz: Quiz,
    subject?: Subject
  ): Promise<{ code: string; url: string }> {
    const ctx = await this.ensureInitialized();
    if (!ctx) {
      throw new Error('Chưa cấu hình Firebase. Vào Cài đặt → Đồng bộ Đám mây để kết nối Firebase.');
    }
    const user = ctx.auth.currentUser;
    if (!user) {
      throw new Error('Hãy đăng nhập tài khoản Firebase (trong Cài đặt) để tạo Link Cloud chia sẻ.');
    }

    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = '';
    for (let i = 0; i < 10; i++) {
      code += alphabet[Math.floor(Math.random() * alphabet.length)];
    }

    const payload = stripUndefined({
      code,
      ownerUid: user.uid,
      subjectName: (subject?.name || 'Môn học chia sẻ').slice(0, 200),
      subjectIcon: (subject?.icon || 'book-outline').slice(0, 60),
      subjectColor: (subject?.color || '#5B5AF7').slice(0, 32),
      title: quiz.title.slice(0, 300),
      description: (quiz.description || '').slice(0, 2000),
      timeLimitMinutes: quiz.timeLimitMinutes || 45,
      questions: quiz.questions.slice(0, 500).map(q => ({
        id: q.id,
        type: q.type || 'multiple_choice',
        content: q.content,
        options: q.options || [],
        correctOptionId: q.correctOptionId ?? null,
        blankAnswers: q.blankAnswers,
        matchingPairs: q.matchingPairs,
        explanation: q.explanation,
        tags: q.tags,
      })),
      createdAt: Date.now(),
    });

    await setDoc(doc(ctx.db, 'shared_quizzes', code), payload);

    const origin =
      Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin
        ? window.location.origin
        : 'https://quizzz.app';
    return {
      code,
      url: `${origin}/?share=${code}`,
    };
  },

  /**
   * Fetches a cloud-shared quiz by its share code (or full URL containing `?share=CODE`).
   */
  async fetchSharedQuiz(rawCodeOrUrl: string): Promise<{
    quiz: Quiz;
    suggestedSubjectName: string;
    suggestedSubjectIcon: string;
    suggestedSubjectColor: string;
  }> {
    const ctx = await this.ensureInitialized();
    if (!ctx) {
      throw new Error('Cần cấu hình Firebase (trong Cài đặt) để mở mã Cloud Share.');
    }

    const trimmed = rawCodeOrUrl.trim();
    const urlMatch = trimmed.match(/[?&]share=([A-Za-z0-9_-]{8,32})/);
    const code = (urlMatch ? urlMatch[1] : trimmed.replace(/^QUIZZZ-CLOUD:/i, '')).trim().toUpperCase();

    if (!/^[A-Z0-9_-]{8,32}$/.test(code)) {
      throw new Error('Mã Cloud Share không hợp lệ (cần mã 10 ký tự hoặc link ?share=...).');
    }

    const snap = await getDoc(doc(ctx.db, 'shared_quizzes', code));
    if (!snap.exists()) {
      throw new Error(`Không tìm thấy bộ đề Cloud với mã "${code}".`);
    }

    const data = snap.data() as {
      title: string;
      description?: string;
      timeLimitMinutes?: number;
      subjectName?: string;
      subjectIcon?: string;
      subjectColor?: string;
      questions?: Quiz['questions'];
    };

    const now = Date.now();
    const importedQuiz: Quiz = {
      id: generateId(),
      subjectId: '',
      title: data.title || 'Bộ đề chia sẻ từ Cloud',
      description: data.description || '',
      timeLimitMinutes: data.timeLimitMinutes || 45,
      defaultMode: 'practice',
      shuffleQuestions: false,
      shuffleOptions: false,
      questions: Array.isArray(data.questions) ? data.questions : [],
      createdAt: now,
      updatedAt: now,
    };

    return {
      quiz: importedQuiz,
      suggestedSubjectName: data.subjectName || 'Môn học chia sẻ',
      suggestedSubjectIcon: data.subjectIcon || 'book-outline',
      suggestedSubjectColor: data.subjectColor || '#5B5AF7',
    };
  },
};
