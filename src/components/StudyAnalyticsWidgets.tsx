import React, { useMemo, useState } from 'react';
import { View, Text, Pressable, Platform, StyleSheet, ViewStyle } from 'react-native';
import Ionicons from './AppIcon';
import { Quiz, QuizAttempt, Question } from '../types';
import { AppColors, hexToRgba, softShadow } from '../theme/theme';
import { AnimatedProgressBar } from './AnimatedPrimitives';
import { dateKeyFromTimestamp, isQuestionReady } from '../utils/parser';
import { haptics } from '../utils/haptics';

interface StudyHeatmapCardProps {
  attempts: QuizAttempt[];
  quizzes: Quiz[];
  colors: AppColors;
}

function formatKeyToDisplay(dateKey: string): string {
  const [, m, d] = dateKey.split('-');
  return `${d}/${m}`;
}

export function StudyHeatmapCard({ attempts, quizzes, colors }: StudyHeatmapCardProps) {
  const [selectedDay, setSelectedDay] = useState<{ dateKey: string; count: number } | null>(null);

  const heatmapData = useMemo(() => {
    const countsByDay = new Map<string, number>();

    attempts.forEach(att => {
      const k = dateKeyFromTimestamp(att.createdAt);
      const answered = (att.correctCount || 0) + (att.wrongCount || 0) || att.totalQuestions || 1;
      countsByDay.set(k, (countsByDay.get(k) || 0) + answered);
    });

    // Also include Flashcard / SRS reviews that happened on days without full attempts
    quizzes.forEach(qz => {
      qz.questions.forEach(q => {
        if (q.lastReviewedAt) {
          const k = dateKeyFromTimestamp(q.lastReviewedAt);
          if (!countsByDay.has(k)) {
            countsByDay.set(k, 1);
          }
        }
      });
    });

    // Build 12 weeks (84 days) ending today
    const today = new Date();
    const days: { dateKey: string; count: number }[] = [];
    for (let offset = 83; offset >= 0; offset--) {
      const dt = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, '0');
      const d = String(dt.getDate()).padStart(2, '0');
      const key = `${y}-${m}-${d}`;
      days.push({ dateKey: key, count: countsByDay.get(key) || 0 });
    }

    // Group into 12 columns of 7 days
    const weeks: { dateKey: string; count: number }[][] = [];
    for (let i = 0; i < days.length; i += 7) {
      weeks.push(days.slice(i, i + 7));
    }

    // Calculate current streak & best streak
    let currentStreak = 0;
    for (let i = days.length - 1; i >= 0; i--) {
      if (days[i].count > 0) {
        currentStreak++;
      } else if (i === days.length - 1) {
        // Allow today to still be 0 if yesterday had activity
        continue;
      } else {
        break;
      }
    }

    let bestStreak = 0;
    let running = 0;
    let activeDays = 0;
    days.forEach(d => {
      if (d.count > 0) {
        activeDays++;
        running++;
        if (running > bestStreak) bestStreak = running;
      } else {
        running = 0;
      }
    });

    const maxCount = Math.max(10, ...days.map(d => d.count));

    return { weeks, currentStreak, bestStreak, activeDays, maxCount };
  }, [attempts, quizzes]);

  const getCellColor = (count: number) => {
    if (count <= 0) return colors.cardAlt;
    const ratio = count / heatmapData.maxCount;
    if (ratio >= 0.72) return colors.primary;
    if (ratio >= 0.45) return hexToRgba(colors.primary, 0.72);
    if (ratio >= 0.2) return hexToRgba(colors.primary, 0.45);
    return hexToRgba(colors.primary, 0.24);
  };

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
        },
        softShadow(colors.isDark, 'sm'),
      ]}
    >
      <View style={styles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={[styles.eyebrow, { color: colors.textMuted }]}>
            CHUỖI NGÀY HỌC · 12 TUẦN GẦN NHẤT
          </Text>
          <Text style={{ fontSize: 12.5, color: colors.textSecondary, marginTop: 2 }}>
            {selectedDay
              ? `Ngày ${formatKeyToDisplay(selectedDay.dateKey)}: ${selectedDay.count} câu đã ôn`
              : `${heatmapData.activeDays} ngày có ôn tập · Chạm ô bất kỳ để xem chi tiết`}
          </Text>
        </View>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={[styles.streakPill, { backgroundColor: colors.warningSoft }]}>
            <Ionicons name="flame" size={13} color={colors.warning} />
            <Text style={{ fontSize: 12, fontWeight: '700', color: colors.warning }}>
              {heatmapData.currentStreak} ngày
            </Text>
          </View>
          <View style={[styles.streakPill, { backgroundColor: colors.cardAlt }]}>
            <Text style={{ fontSize: 11.5, fontWeight: '600', color: colors.textSecondary }}>
              Kỷ lục {heatmapData.bestStreak}
            </Text>
          </View>
        </View>
      </View>

      {/* 12x7 Heatmap Matrix */}
      <View style={styles.heatmapRow}>
        {heatmapData.weeks.map((week, wIdx) => (
          <View key={wIdx} style={styles.heatmapCol}>
            {week.map(day => {
              const isSelected = selectedDay?.dateKey === day.dateKey;
              return (
                <Pressable
                  key={day.dateKey}
                  onPress={() => {
                    haptics.playSelect();
                    setSelectedDay(day);
                  }}
                  style={[
                    styles.heatCell,
                    {
                      backgroundColor: getCellColor(day.count),
                      borderColor: isSelected ? colors.text : 'transparent',
                      borderWidth: isSelected ? 1.5 : 0,
                    },
                    Platform.OS === 'web'
                      ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                      : undefined,
                  ]}
                />
              );
            })}
          </View>
        ))}
      </View>

      {/* Subtle Intensity Legend */}
      <View style={styles.legendRow}>
        <Text style={{ fontSize: 11, color: colors.textMuted }}>Ít</Text>
        {[0, 0.24, 0.45, 0.72, 1].map((op, i) => (
          <View
            key={i}
            style={[
              styles.legendDot,
              {
                backgroundColor:
                  op === 0 ? colors.cardAlt : hexToRgba(colors.primary, op),
              },
            ]}
          />
        ))}
        <Text style={{ fontSize: 11, color: colors.textMuted }}>Nhiều</Text>
      </View>
    </View>
  );
}

interface TagWeaknessCardProps {
  quizzes: Quiz[];
  subjectId?: string;
  colors: AppColors;
  accentColor?: string;
  onPracticeTag: (tag: string, questions: Question[]) => void;
}

export function TagWeaknessCard({
  quizzes,
  subjectId,
  colors,
  accentColor,
  onPracticeTag,
}: TagWeaknessCardProps) {
  const accent = accentColor || colors.primary;

  const tagStats = useMemo(() => {
    const filteredQuizzes = subjectId
      ? quizzes.filter(q => q.subjectId === subjectId)
      : quizzes;

    const map = new Map<
      string,
      { tag: string; total: number; mastered: number; weak: number; readyQs: Question[] }
    >();

    filteredQuizzes.forEach(qz => {
      qz.questions.forEach(q => {
        const tags = q.tags || [];
        tags.forEach(rawTag => {
          const tag = rawTag.trim();
          if (!tag) return;
          if (!map.has(tag)) {
            map.set(tag, { tag, total: 0, mastered: 0, weak: 0, readyQs: [] });
          }
          const entry = map.get(tag)!;
          entry.total++;
          if ((q.wrongStreak || 0) > 0) entry.weak++;
          else if ((q.correctStreak || 0) >= 1) entry.mastered++;
          if (isQuestionReady(q)) {
            entry.readyQs.push({ ...q, sourceQuizId: qz.id });
          }
        });
      });
    });

    return Array.from(map.values())
      .map(item => ({
        ...item,
        masteryPct: item.total > 0 ? Math.round((item.mastered / item.total) * 100) : 0,
      }))
      .sort((a, b) => {
        // Weakest first (highest wrong count, then lowest mastery %)
        if (b.weak !== a.weak) return b.weak - a.weak;
        if (a.masteryPct !== b.masteryPct) return a.masteryPct - b.masteryPct;
        return b.total - a.total;
      });
  }, [quizzes, subjectId]);

  if (tagStats.length === 0) {
    return (
      <View
        style={[
          styles.card,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
          },
          softShadow(colors.isDark, 'sm'),
        ]}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View
            style={[
              styles.emptyTagIcon,
              { backgroundColor: hexToRgba(accent, colors.isDark ? 0.16 : 0.10) },
            ]}
          >
            <Ionicons name="pricetag-outline" size={18} color={accent} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontSize: 13.5, fontWeight: '700', color: colors.text }}>
              Phân tích điểm yếu theo Dạng bài
            </Text>
            <Text style={{ fontSize: 12, color: colors.textMuted, lineHeight: 17 }}>
              Chưa có câu hỏi nào gắn nhãn chủ đề. Mở trình soạn đề → nút Trợ lý AI → chọn{' '}
              <Text style={{ fontWeight: '600', color: colors.textSecondary }}>Gắn Tag</Text> để tự động phân loại dạng bài.
            </Text>
          </View>
        </View>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
        },
        softShadow(colors.isDark, 'sm'),
      ]}
    >
      <View style={styles.headerRow}>
        <View>
          <Text style={[styles.eyebrow, { color: colors.textMuted }]}>
            ĐIỂM YẾU THEO DẠNG BÀI · {tagStats.length} CHỦ ĐỀ
          </Text>
          <Text style={{ fontSize: 12, color: colors.textSecondary, marginTop: 2 }}>
            Sắp xếp từ dạng cần ưu tiên ôn nhất đến vững nhất
          </Text>
        </View>
      </View>

      <View style={{ gap: 11 }}>
        {tagStats.slice(0, 8).map(stat => {
          const barColor =
            stat.weak > 0
              ? colors.danger
              : stat.masteryPct >= 80
              ? colors.success
              : stat.masteryPct >= 40
              ? colors.warning
              : accent;

          return (
            <View key={stat.tag} style={{ gap: 6 }}>
              <View style={styles.tagTopRow}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1, minWidth: 0 }}>
                  <Text
                    style={{ fontSize: 13, fontWeight: '600', color: colors.text }}
                    numberOfLines={1}
                  >
                    #{stat.tag}
                  </Text>
                  <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                    ({stat.mastered}/{stat.total} thuộc{stat.weak > 0 ? ` · ${stat.weak} hay sai` : ''})
                  </Text>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: barColor,
                      fontVariant: ['tabular-nums'],
                    }}
                  >
                    {stat.masteryPct}%
                  </Text>
                  {stat.readyQs.length > 0 && (
                    <Pressable
                      onPress={() => {
                        haptics.playSelect();
                        onPracticeTag(stat.tag, stat.readyQs);
                      }}
                      style={[
                        styles.practiceTagBtn,
                        { backgroundColor: hexToRgba(barColor, colors.isDark ? 0.16 : 0.11) },
                        Platform.OS === 'web'
                          ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                          : undefined,
                      ]}
                    >
                      <Text style={{ fontSize: 11.5, fontWeight: '700', color: barColor }}>
                        Luyện
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>

              <AnimatedProgressBar
                percent={stat.masteryPct}
                fillColor={barColor}
                trackColor={colors.cardAlt}
                height={5}
              />
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    padding: 16,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.7,
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  heatmapRow: {
    flexDirection: 'row',
    gap: 4,
    justifyContent: 'space-between',
  },
  heatmapCol: {
    flex: 1,
    gap: 4,
  },
  heatCell: {
    width: '100%',
    aspectRatio: 1,
    maxHeight: 18,
    borderRadius: 4,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 2.5,
  },
  emptyTagIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  practiceTagBtn: {
    paddingHorizontal: 9,
    paddingVertical: 3.5,
    borderRadius: 8,
  },
});
