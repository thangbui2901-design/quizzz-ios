import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { Subject, Quiz, QuizAttempt } from '../types';
import { getDaysUntilExam } from './parser';

if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}

export interface KpiReminderPayload {
  enabled: boolean;
  hour: number;
  minute: number;
  subjects: Subject[];
  quizzes: Quiz[];
  attempts: QuizAttempt[];
  dailyGoal: number;
}

export function buildKpiReminderCopy(
  subjects: Subject[],
  quizzes: Quiz[],
  dailyGoal: number
): { title: string; body: string } {
  const upcoming = subjects
    .filter(s => Boolean(s.examDate))
    .map(s => ({ subject: s, daysLeft: getDaysUntilExam(s.examDate!) }))
    .filter(item => item.daysLeft !== null && item.daysLeft >= 0)
    .sort((a, b) => (a.daysLeft ?? 999) - (b.daysLeft ?? 999));

  if (upcoming.length > 0) {
    const nearest = upcoming[0];
    const subQuizzes = quizzes.filter(q => q.subjectId === nearest.subject.id);
    const totalQ = subQuizzes.reduce((sum, q) => sum + q.questions.length, 0);
    const unmastered = subQuizzes.reduce(
      (sum, q) => sum + q.questions.filter(item => !(item.correctStreak && item.correctStreak >= 1)).length,
      0
    );
    const days = Math.max(1, nearest.daysLeft ?? 1);
    const kpi = unmastered > 0 ? Math.ceil(unmastered / days) : Math.min(15, totalQ || dailyGoal);

    const dayLabel =
      nearest.daysLeft === 0
        ? `Hôm nay thi môn ${nearest.subject.name}`
        : `Còn ${nearest.daysLeft} ngày thi ${nearest.subject.name}`;

    return {
      title: `Quizzz · ${dayLabel}`,
      body:
        totalQ > 0
          ? `Mục tiêu KPI hôm nay: ôn ${kpi} câu (còn ${unmastered} câu chưa thuộc). Bắt đầu ngay!`
          : `Đừng quên vào ôn tập môn ${nearest.subject.name} để giữ vững phong độ nhé!`,
    };
  }

  return {
    title: 'Quizzz · Đến giờ ôn thi rồi!',
    body: `Hoàn thành mục tiêu ${dailyGoal} câu hôm nay để duy trì chuỗi học của bạn nhé.`,
  };
}

export async function requestKpiNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const existing = await Notifications.getPermissionsAsync();
    if (existing.status === 'granted') return true;
    const req = await Notifications.requestPermissionsAsync();
    return req.status === 'granted';
  } catch {
    return false;
  }
}

export async function syncDailyKpiReminder(payload: KpiReminderPayload): Promise<boolean> {
  if (Platform.OS === 'web') return false;

  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    if (!payload.enabled) return true;

    const granted = await requestKpiNotificationPermission();
    if (!granted) return false;

    const { title, body } = buildKpiReminderCopy(
      payload.subjects,
      payload.quizzes,
      payload.dailyGoal
    );

    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour: payload.hour,
        minute: payload.minute,
      },
    });
    return true;
  } catch {
    return false;
  }
}

export async function sendTestKpiNotification(
  subjects: Subject[],
  quizzes: Quiz[],
  dailyGoal: number
): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const granted = await requestKpiNotificationPermission();
    if (!granted) return false;
    const { title, body } = buildKpiReminderCopy(subjects, quizzes, dailyGoal);
    await Notifications.scheduleNotificationAsync({
      content: { title, body, sound: true },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
        seconds: 2,
      },
    });
    return true;
  } catch {
    return false;
  }
}
