import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  ActivityIndicator,
  Animated,
  Easing,
  Platform,
  StyleSheet,
} from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgLinearGradient, Stop } from 'react-native-svg';
import Ionicons from '../components/AppIcon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { QuizAttempt, Quiz, Question } from '../types';
import { AppColors, TYPO, useResponsive } from '../theme/theme';
import { evaluateQuestionAnswer, formatDuration } from '../utils/parser';
import { MathText } from '../components/MathText';
import { FadeInSlide } from '../components/AnimatedPrimitives';
import { SpotlightCard, HoverPillButton } from '../components/LuxuryPrimitives';
import { haptics } from '../utils/haptics';
import { soundEffects } from '../utils/soundEffects';
import { geminiAiService } from '../services/geminiAi';
import { AiTutorModal, AiTutorContext, FormattedProse } from '../components/AiTutorModal';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const CONFETTI_PIECES = Array.from({ length: 22 }, (_, i) => {
  const spread = ((i % 11) - 5) * 34 + (i % 2 === 0 ? 10 : -10);
  const colors = ['#6366F1', '#34D399', '#FACC15', '#38BDF8', '#F472B6', '#FB923C'];
  return {
    id: i,
    dx: spread,
    dy: 170 + (i % 5) * 44,
    rot: (i % 2 === 0 ? 1 : -1) * (180 + (i % 4) * 90),
    w: i % 3 === 0 ? 9 : 7,
    h: i % 3 === 0 ? 9 : 13,
    color: colors[i % colors.length],
    delay: (i % 6) * 45,
  };
});

/** Lightweight 60fps native-driver celebratory confetti burst (auto-unmounts after finishing). */
function ConfettiBurst() {
  const [done, setDone] = useState(false);
  const anims = useRef(CONFETTI_PIECES.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    const parallel = Animated.parallel(
      anims.map((val, idx) =>
        Animated.sequence([
          Animated.delay(CONFETTI_PIECES[idx].delay),
          Animated.timing(val, {
            toValue: 1,
            duration: 1550,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ])
      )
    );
    parallel.start(({ finished }) => {
      if (finished) setDone(true);
    });
    return () => parallel.stop();
  }, []);

  if (done) return null;

  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 64,
        left: 0,
        right: 0,
        height: 320,
        alignItems: 'center',
        zIndex: 50,
        overflow: 'hidden',
      }}
    >
      {CONFETTI_PIECES.map((piece, idx) => {
        const a = anims[idx];
        return (
          <Animated.View
            key={piece.id}
            style={{
              position: 'absolute',
              width: piece.w,
              height: piece.h,
              borderRadius: piece.w === piece.h ? piece.w / 2 : 3,
              backgroundColor: piece.color,
              opacity: a.interpolate({
                inputRange: [0, 0.15, 0.75, 1],
                outputRange: [0, 1, 0.9, 0],
              }),
              transform: [
                {
                  translateX: a.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, piece.dx],
                  }),
                },
                {
                  translateY: a.interpolate({
                    inputRange: [0, 0.25, 1],
                    outputRange: [0, -36, piece.dy],
                  }),
                },
                {
                  rotate: a.interpolate({
                    inputRange: [0, 1],
                    outputRange: ['0deg', `${piece.rot}deg`],
                  }),
                },
                {
                  scale: a.interpolate({
                    inputRange: [0, 0.2, 1],
                    outputRange: [0.4, 1.15, 0.75],
                  }),
                },
              ],
            }}
          />
        );
      })}
    </View>
  );
}

interface ResultScreenProps {
  attempt: QuizAttempt;
  quiz: Quiz;
  colors: AppColors;
  onClose: () => void;
  onRetryAll: () => void;
  onRetryWrong: (wrongQuestions: Question[]) => void;
}

function ScoreRing({
  percent,
  size = 104,
  strokeWidth = 8.5,
  color,
  secondaryColor,
  trackColor,
  textColor,
}: {
  percent: number;
  size?: number;
  strokeWidth?: number;
  color: string;
  secondaryColor: string;
  trackColor: string;
  textColor: string;
}) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const ringAnim = useRef(new Animated.Value(0)).current;
  const [displayPct, setDisplayPct] = useState(0);

  useEffect(() => {
    ringAnim.setValue(0);
    const id = ringAnim.addListener(({ value }) => {
      setDisplayPct(Math.round(value));
    });
    Animated.timing(ringAnim, {
      toValue: clamped,
      duration: 780,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
    return () => ringAnim.removeListener(id);
  }, [clamped]);

  const animatedOffset = ringAnim.interpolate({
    inputRange: [0, 100],
    outputRange: [circumference, 0],
  });

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Defs>
          <SvgLinearGradient id="scoreRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={color} />
            <Stop offset="100%" stopColor={secondaryColor} />
          </SvgLinearGradient>
        </Defs>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="none"
        />
        {Platform.OS === 'web' ? (
          <Circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="url(#scoreRingGrad)"
            strokeWidth={strokeWidth}
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={circumference * (1 - displayPct / 100)}
            strokeLinecap="round"
            fill="none"
          />
        ) : (
          <AnimatedCircle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            stroke="url(#scoreRingGrad)"
            strokeWidth={strokeWidth}
            strokeDasharray={`${circumference} ${circumference}`}
            strokeDashoffset={animatedOffset}
            strokeLinecap="round"
            fill="none"
          />
        )}
      </Svg>
      <View style={{ position: 'absolute', alignItems: 'center' }}>
        <Text
          style={{
            fontSize: 22,
            fontWeight: '700',
            color: textColor,
            fontVariant: ['tabular-nums'],
            letterSpacing: -0.6,
          }}
        >
          {displayPct}%
        </Text>
        <Text style={{ fontSize: 10.5, fontWeight: '500', color: color }}>Chính xác</Text>
      </View>
    </View>
  );
}

export function ResultScreen({
  attempt,
  quiz,
  colors,
  onClose,
  onRetryAll,
  onRetryWrong,
}: ResultScreenProps) {
  const insets = useSafeAreaInsets();
  const { isTablet } = useResponsive();
  const [filter, setFilter] = useState<'all' | 'wrong' | 'correct' | 'bookmarked'>('all');
  const [displayScore, setDisplayScore] = useState(0);
  const [tutorContext, setTutorContext] = useState<AiTutorContext | null>(null);
  const [coachText, setCoachText] = useState('');
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachError, setCoachError] = useState('');
  const scoreAnim = useRef(new Animated.Value(0)).current;

  const handleOpenAiTutor = (q: Question, qNumber: number, userAns: string | null) => {
    haptics.playSelect();
    setTutorContext({
      question: q,
      questionNumber: qNumber,
      userAnswer: userAns,
      subjectName: attempt.quizTitle,
      canSaveExplanation: false,
    });
  };

  const handleRunStudyCoach = async () => {
    if (coachLoading) return;
    setCoachLoading(true);
    setCoachError('');
    setCoachText('');
    haptics.playSelect();
    try {
      const full = await geminiAiService.streamStudyCoachDiagnosis({
        attempt,
        quiz,
        wrongQuestions,
        slowestQuestions,
        onChunk: (_delta, text) => {
          setCoachText(text);
        },
      });
      setCoachText(full);
      haptics.playCorrect();
    } catch (err: unknown) {
      setCoachError(err instanceof Error ? err.message : 'Không thể phân tích bài thi lúc này.');
      haptics.playWrong();
    } finally {
      setCoachLoading(false);
    }
  };

  useEffect(() => {
    scoreAnim.setValue(0);
    const id = scoreAnim.addListener(({ value }) => {
      setDisplayScore(Number(value.toFixed(1)));
    });
    Animated.timing(scoreAnim, {
      toValue: attempt.scoreTenScale,
      duration: 780,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();

    if (attempt.accuracyPercent >= 80) {
      soundEffects.playCelebration();
    }
    return () => scoreAnim.removeListener(id);
  }, [attempt.id, attempt.scoreTenScale, attempt.accuracyPercent]);

  const wrongQuestions = useMemo(() => {
    return quiz.questions.filter(q => {
      const ans = attempt.answers[q.id];
      return !ans || !evaluateQuestionAnswer(q, ans);
    });
  }, [quiz.questions, attempt.answers]);

  const slowestQuestions = useMemo(() => {
    const times = attempt.questionTimes;
    if (!times) return [];
    return quiz.questions
      .map((q, idx) => ({
        q,
        index: idx + 1,
        seconds: times[q.id] || 0,
        isCorrect: Boolean(attempt.answers[q.id] && evaluateQuestionAnswer(q, attempt.answers[q.id])),
      }))
      .filter(item => item.seconds >= 3)
      .sort((a, b) => b.seconds - a.seconds)
      .slice(0, 3);
  }, [quiz.questions, attempt.questionTimes, attempt.answers]);

  const filteredQuestions = useMemo(() => {
    return quiz.questions
      .map((q, index) => ({ q, index }))
      .filter(({ q }) => {
        const ans = attempt.answers[q.id];
        const isCorrect = evaluateQuestionAnswer(q, ans);
        if (filter === 'wrong') return !isCorrect;
        if (filter === 'correct') return isCorrect;
        if (filter === 'bookmarked') return attempt.bookmarkedIds?.includes(q.id);
        return true;
      });
  }, [quiz.questions, attempt, filter]);

  const scoreColor =
    attempt.accuracyPercent >= 80
      ? colors.success
      : attempt.accuracyPercent >= 50
      ? colors.warning
      : colors.danger;
  const scoreSecondary =
    attempt.accuracyPercent >= 80
      ? '#34D399'
      : attempt.accuracyPercent >= 50
      ? '#FBBF24'
      : '#FB7185';
  const scoreSoft =
    attempt.accuracyPercent >= 80
      ? colors.successSoft
      : attempt.accuracyPercent >= 50
      ? colors.warningSoft
      : colors.dangerSoft;

  const verdictLabel =
    attempt.accuracyPercent >= 90
      ? 'Xuất sắc!'
      : attempt.accuracyPercent >= 80
      ? 'Làm rất tốt!'
      : attempt.accuracyPercent >= 65
      ? 'Khá ổn định'
      : attempt.accuracyPercent >= 50
      ? 'Cần củng cố thêm'
      : 'Hãy ôn kỹ lại nhé';

  const filterOptions = [
    { id: 'all' as const, label: `Tất cả (${quiz.questions.length})` },
    { id: 'wrong' as const, label: `Sai / Bỏ qua (${wrongQuestions.length})` },
    { id: 'correct' as const, label: `Đúng (${attempt.correctCount})` },
    { id: 'bookmarked' as const, label: `Đánh dấu (${attempt.bookmarkedIds?.length || 0})` },
  ];

  return (
    <View style={[styles.root, { backgroundColor: colors.bg }]}>
      {attempt.accuracyPercent >= 80 && <ConfettiBurst />}
      <ScrollView
        style={{ flex: 1 }}
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={[
          styles.container,
          {
            paddingTop: insets.top + 16,
            paddingHorizontal: isTablet ? 36 : 18,
            paddingBottom: Math.max(insets.bottom + 36, 48),
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Clean Floating Top Navigation */}
        <View style={styles.topNav}>
          <HoverPillButton
            colors={colors}
            variant="glass"
            onPress={() => {
              haptics.playSlide();
              onClose();
            }}
            contentStyle={styles.backBtn}
          >
            <Ionicons name="chevron-back" size={16} color={colors.text} />
            <Text style={{ fontSize: 13.5, fontWeight: '600', color: colors.text }}>Quay lại</Text>
          </HoverPillButton>

          <HoverPillButton
            colors={colors}
            variant="primary"
            onPress={() => {
              haptics.playSelect();
              onClose();
            }}
            contentStyle={styles.doneBtn}
          >
            <Ionicons name="checkmark" size={16} color="#FFFFFF" />
            <Text style={{ fontSize: 13, fontWeight: '600', color: '#FFFFFF' }}>Xong</Text>
          </HoverPillButton>
        </View>

        {/* Asymmetrical Bento Hero Summary */}
        <FadeInSlide delay={20}>
          <View style={[styles.heroBentoRow, !isTablet && { flexDirection: 'column' }]}>
            {/* Left Hero Card: Score Ring + Verdict + Refined Actions */}
            <SpotlightCard
              colors={colors}
              accentColor={scoreColor}
              ambientCorner
              hoverLift={false}
              style={{ flex: isTablet ? 1.38 : undefined }}
              contentStyle={styles.heroScoreCard}
            >
              <View style={styles.spaceBetween}>
                <View style={[styles.verdictChip, { backgroundColor: scoreSoft }]}>
                  <View style={[styles.verdictDot, { backgroundColor: scoreColor }]} />
                  <Text style={{ fontSize: 12, fontWeight: '600', color: scoreColor }}>
                    {verdictLabel}
                  </Text>
                </View>

                <View style={[styles.modeChip, { backgroundColor: colors.cardAlt }]}>
                  <Text style={{ fontSize: 11.5, fontWeight: '600', color: colors.textSecondary }}>
                    {attempt.mode === 'exam' ? 'Thi thử' : 'Luyện tập'}
                  </Text>
                </View>
              </View>

              <View style={styles.scoreMainRow}>
                <ScoreRing
                  percent={attempt.accuracyPercent}
                  size={isTablet ? 106 : 92}
                  strokeWidth={8.5}
                  color={scoreColor}
                  secondaryColor={scoreSecondary}
                  trackColor={colors.cardAlt}
                  textColor={colors.text}
                />

                <View style={{ flex: 1, gap: 6 }}>
                  <Text style={[styles.quizHeading, { color: colors.text }]} numberOfLines={2}>
                    {attempt.quizTitle}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                    <Text style={[styles.bigScore, { color: scoreColor }]}>
                      {displayScore.toFixed(1)}
                    </Text>
                    <Text style={{ fontSize: 14, fontWeight: '500', color: colors.textMuted }}>
                      / 10 điểm
                    </Text>
                  </View>
                </View>
              </View>

              {/* Refined Compact Rounded Action Pills */}
              <View style={styles.heroActions}>
                {wrongQuestions.length > 0 && (
                  <HoverPillButton
                    colors={colors}
                    variant="subtle"
                    onPress={() => onRetryWrong(wrongQuestions)}
                    contentStyle={[styles.heroActionBtn, { backgroundColor: colors.dangerSoft }]}
                  >
                    <Ionicons name="flame" size={15} color={colors.danger} />
                    <Text style={{ fontSize: 13, fontWeight: '600', color: colors.danger }}>
                      Ôn {wrongQuestions.length} câu sai
                    </Text>
                  </HoverPillButton>
                )}

                <HoverPillButton
                  colors={colors}
                  variant="primary"
                  onPress={onRetryAll}
                  contentStyle={styles.heroActionBtn}
                >
                  <Ionicons name="refresh" size={15} color="#FFFFFF" />
                  <Text style={{ fontSize: 13, fontWeight: '600', color: '#FFFFFF' }}>
                    Làm lại toàn bộ
                  </Text>
                </HoverPillButton>
              </View>
            </SpotlightCard>

            {/* Right 2x2 Bento Stat Cluster */}
            <View style={[styles.statsBentoGrid, { flex: isTablet ? 1 : undefined }]}>
              <SpotlightCard
                colors={colors}
                accentColor={colors.success}
                ambientCorner
                borderRadius={20}
                style={styles.statTileWrap}
                contentStyle={styles.statTile}
              >
                <View style={[styles.statMedallion, { backgroundColor: colors.successSoft }]}>
                  <Ionicons name="checkmark-circle" size={17} color={colors.success} />
                </View>
                <View>
                  <Text style={[styles.statValue, { color: colors.success }]}>
                    {attempt.correctCount}
                  </Text>
                  <Text style={[styles.statLabel, { color: colors.textMuted }]}>Câu đúng</Text>
                </View>
              </SpotlightCard>

              <SpotlightCard
                colors={colors}
                accentColor={colors.danger}
                ambientCorner
                borderRadius={20}
                style={styles.statTileWrap}
                contentStyle={styles.statTile}
              >
                <View style={[styles.statMedallion, { backgroundColor: colors.dangerSoft }]}>
                  <Ionicons name="close-circle" size={17} color={colors.danger} />
                </View>
                <View>
                  <Text style={[styles.statValue, { color: colors.danger }]}>
                    {attempt.wrongCount}
                  </Text>
                  <Text style={[styles.statLabel, { color: colors.textMuted }]}>Câu sai</Text>
                </View>
              </SpotlightCard>

              <SpotlightCard
                colors={colors}
                accentColor={colors.textMuted}
                ambientCorner
                borderRadius={20}
                style={styles.statTileWrap}
                contentStyle={styles.statTile}
              >
                <View style={[styles.statMedallion, { backgroundColor: colors.cardAlt }]}>
                  <Ionicons name="remove-circle-outline" size={17} color={colors.textSecondary} />
                </View>
                <View>
                  <Text style={[styles.statValue, { color: colors.text }]}>
                    {attempt.skippedCount}
                  </Text>
                  <Text style={[styles.statLabel, { color: colors.textMuted }]}>Bỏ qua</Text>
                </View>
              </SpotlightCard>

              <SpotlightCard
                colors={colors}
                accentColor={colors.primary}
                ambientCorner
                borderRadius={20}
                style={styles.statTileWrap}
                contentStyle={styles.statTile}
              >
                <View style={[styles.statMedallion, { backgroundColor: colors.primarySoft }]}>
                  <Ionicons name="time-outline" size={17} color={colors.primary} />
                </View>
                <View>
                  <Text style={[styles.statValue, { color: colors.text }]}>
                    {formatDuration(attempt.durationSeconds)}
                  </Text>
                  <Text style={[styles.statLabel, { color: colors.textMuted }]}>Thời gian</Text>
                </View>
              </SpotlightCard>
            </View>
          </View>
        </FadeInSlide>

        {/* Top 3 Slowest Questions Time-Sink Insight */}
        {slowestQuestions.length > 0 && (
          <FadeInSlide delay={70}>
            <SpotlightCard
              colors={colors}
              accentColor={colors.warning}
              hoverLift={false}
              borderRadius={20}
              contentStyle={{ padding: 16, gap: 10 }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                  <Ionicons name="hourglass-outline" size={15} color={colors.warning} />
                  <Text style={{ fontSize: 13, fontWeight: '700', color: colors.text }}>
                    Câu tốn nhiều thời gian nhất
                  </Text>
                </View>
                <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                  Phân tích tốc độ làm bài
                </Text>
              </View>
              <View style={{ gap: 8 }}>
                {slowestQuestions.map(item => (
                  <View
                    key={item.q.id}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 10,
                      paddingVertical: 6,
                      paddingHorizontal: 10,
                      borderRadius: 12,
                      backgroundColor: colors.cardAlt,
                    }}
                  >
                    <View
                      style={{
                        paddingHorizontal: 8,
                        paddingVertical: 3,
                        borderRadius: 8,
                        backgroundColor: item.isCorrect ? colors.successSoft : colors.dangerSoft,
                      }}
                    >
                      <Text
                        style={{
                          fontSize: 11.5,
                          fontWeight: '700',
                          color: item.isCorrect ? colors.success : colors.danger,
                        }}
                      >
                        Câu {item.index}
                      </Text>
                    </View>
                    <Text
                      style={{ flex: 1, fontSize: 12.5, color: colors.textSecondary }}
                      numberOfLines={1}
                    >
                      {item.q.content}
                    </Text>
                    <Text
                      style={{
                        fontSize: 12.5,
                        fontWeight: '700',
                        color: colors.warning,
                        fontVariant: ['tabular-nums'],
                      }}
                    >
                      {formatDuration(item.seconds)}
                    </Text>
                  </View>
                ))}
              </View>
            </SpotlightCard>
          </FadeInSlide>
        )}

        {/* AI Study Coach Diagnostic Card (Weakness + Trap Analysis + 15-min Plan) */}
        <FadeInSlide delay={95}>
          <SpotlightCard
            colors={colors}
            accentColor={colors.primary}
            ambientCorner
            hoverLift={false}
            borderRadius={20}
            contentStyle={{ padding: 16, gap: 11 }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <View
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 11,
                    backgroundColor: colors.primarySoft,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Ionicons name="sparkles" size={16} color={colors.primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13.5, fontWeight: '700', color: colors.text }}>
                    AI Study Coach · Chẩn đoán bài làm
                  </Text>
                  <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                    Phân tích lỗ hổng kiến thức, kiểu bẫy hay mắc & kế hoạch ôn 15 phút
                  </Text>
                </View>
              </View>

              <HoverPillButton
                colors={colors}
                variant={coachText ? 'subtle' : 'primary'}
                onPress={handleRunStudyCoach}
                contentStyle={{ paddingHorizontal: 14, height: 34, gap: 6 }}
              >
                {coachLoading ? (
                  <ActivityIndicator
                    size="small"
                    color={coachText ? colors.primary : '#FFFFFF'}
                  />
                ) : (
                  <Ionicons
                    name={coachText ? 'refresh-outline' : 'sparkles-outline'}
                    size={14}
                    color={coachText ? colors.primary : '#FFFFFF'}
                  />
                )}
                <Text
                  style={{
                    fontSize: 12.5,
                    fontWeight: '600',
                    color: coachText ? colors.primary : '#FFFFFF',
                  }}
                >
                  {coachLoading
                    ? 'Đang phân tích...'
                    : coachText
                    ? 'Phân tích lại'
                    : 'Phân tích điểm yếu'}
                </Text>
              </HoverPillButton>
            </View>

            {coachText ? (
              <View
                style={{
                  backgroundColor: colors.cardAlt,
                  borderRadius: 14,
                  padding: 14,
                }}
              >
                <FormattedProse
                  text={coachLoading ? `${coachText}▍` : coachText}
                  colors={colors}
                />
              </View>
            ) : null}

            {coachError ? (
              <Text style={{ fontSize: 12, color: colors.danger }}>{coachError}</Text>
            ) : null}
          </SpotlightCard>
        </FadeInSlide>

        {/* Section Header + Clean Rounded Filter Pills */}
        <View style={[styles.reviewHeaderRow, !isTablet && { flexDirection: 'column', alignItems: 'flex-start' }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
            <Text style={[TYPO.title2, { color: colors.text }]}>Chi tiết bài làm</Text>
            <View style={[styles.countChip, { backgroundColor: colors.cardAlt }]}>
              <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary }}>
                {filteredQuestions.length}
              </Text>
            </View>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 7 }}>
            {filterOptions.map(item => {
              const active = filter === item.id;
              return (
                <HoverPillButton
                  key={item.id}
                  colors={colors}
                  variant={active ? 'primary' : 'glass'}
                  onPress={() => setFilter(item.id)}
                  contentStyle={styles.filterPill}
                >
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: '600',
                      color: active ? '#FFFFFF' : colors.textSecondary,
                    }}
                  >
                    {item.label}
                  </Text>
                </HoverPillButton>
              );
            })}
          </ScrollView>
        </View>

        {/* Detailed Question Review Cards */}
        {filteredQuestions.length === 0 ? (
          <SpotlightCard colors={colors} accentColor={colors.primary} contentStyle={styles.emptyCard}>
            <Ionicons name="checkmark-done-outline" size={26} color={colors.textMuted} />
            <Text style={{ fontSize: 14.5, fontWeight: '600', color: colors.text }}>
              Không có câu hỏi nào trong mục này
            </Text>
          </SpotlightCard>
        ) : (
          <View style={{ gap: 12 }}>
            {filteredQuestions.map(({ q, index }) => {
              const userAns = attempt.answers[q.id];
              const isCorrect = evaluateQuestionAnswer(q, userAns);
              const isSkipped = !userAns;
              const spentSec = attempt.questionTimes?.[q.id];
              const isMarked = attempt.bookmarkedIds?.includes(q.id);
              const qType = q.type || 'multiple_choice';

              const correctLabel =
                qType === 'fill_blank'
                  ? (q.blankAnswers || []).join(' | ')
                  : qType === 'matching'
                  ? (q.matchingPairs || []).map(p => `${p.left} → ${p.right}`).join('\n')
                  : (() => {
                      const opt = q.options.find(o => o.id === q.correctOptionId);
                      return opt ? `${opt.id}. ${opt.text}` : q.correctOptionId || '—';
                    })();

              const userLabel = isSkipped
                ? 'Chưa trả lời'
                : qType === 'fill_blank'
                ? (() => {
                    try {
                      return (JSON.parse(userAns) as string[]).join(' | ');
                    } catch {
                      return userAns;
                    }
                  })()
                : qType === 'matching'
                ? isCorrect
                  ? 'Đã nối đúng toàn bộ cặp'
                  : 'Có cặp nối chưa đúng'
                : (() => {
                    const opt = q.options.find(o => o.id === userAns);
                    return opt ? `${opt.id}. ${opt.text}` : userAns;
                  })();

              const statusColor = isCorrect
                ? colors.success
                : isSkipped
                ? colors.textMuted
                : colors.danger;
              const statusBg = isCorrect
                ? colors.successSoft
                : isSkipped
                ? colors.cardAlt
                : colors.dangerSoft;

              return (
                <SpotlightCard
                  key={q.id}
                  colors={colors}
                  accentColor={statusColor}
                  hoverLift={false}
                  borderRadius={20}
                  contentStyle={styles.reviewCard}
                >
                  {/* Top Row */}
                  <View style={styles.spaceBetween}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <View style={[styles.qStatusPill, { backgroundColor: statusBg }]}>
                        <Ionicons
                          name={
                            isCorrect
                              ? 'checkmark-circle'
                              : isSkipped
                              ? 'remove-circle-outline'
                              : 'close-circle'
                          }
                          size={14}
                          color={statusColor}
                        />
                        <Text style={{ fontSize: 12, fontWeight: '600', color: statusColor }}>
                          Câu {index + 1} · {isCorrect ? 'Đúng' : isSkipped ? 'Bỏ qua' : 'Sai'}
                        </Text>
                      </View>
                      {isMarked && (
                        <Ionicons name="bookmark" size={14} color={colors.warning} />
                      )}
                    </View>

                    {typeof spentSec === 'number' && spentSec > 0 && (
                      <View style={[styles.timeChip, { backgroundColor: colors.cardAlt }]}>
                        <Ionicons name="time-outline" size={11} color={colors.textMuted} />
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: '600',
                            color: colors.textMuted,
                            fontVariant: ['tabular-nums'],
                          }}
                        >
                          {spentSec}s
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Question Stem */}
                  <MathText
                    text={q.content}
                    colors={colors}
                    style={{
                      fontSize: 15,
                      fontWeight: '600',
                      lineHeight: 22,
                      color: colors.text,
                    }}
                  />

                  {/* Clean Side-by-Side Answer Comparison */}
                  <View style={[styles.compareRow, !isTablet && { flexDirection: 'column' }]}>
                    <View
                      style={[
                        styles.compareBox,
                        {
                          backgroundColor: isCorrect
                            ? colors.successSoft
                            : isSkipped
                            ? colors.cardAlt
                            : colors.dangerSoft,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '600',
                          color: statusColor,
                          marginBottom: 3,
                        }}
                      >
                        BẠN CHỌN
                      </Text>
                      <Text
                        style={{
                          fontSize: 13.5,
                          fontWeight: '500',
                          color: isCorrect ? colors.success : isSkipped ? colors.textSecondary : colors.danger,
                          lineHeight: 19,
                        }}
                      >
                        {userLabel}
                      </Text>
                    </View>

                    {!isCorrect && (
                      <View style={[styles.compareBox, { backgroundColor: colors.successSoft }]}>
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: '600',
                            color: colors.success,
                            marginBottom: 3,
                          }}
                        >
                          ĐÁP ÁN ĐÚNG
                        </Text>
                        <Text
                          style={{
                            fontSize: 13.5,
                            fontWeight: '600',
                            color: colors.success,
                            lineHeight: 19,
                          }}
                        >
                          {correctLabel}
                        </Text>
                      </View>
                    )}
                  </View>

                  {q.explanation ? (
                    <View style={[styles.extraNoteBox, { backgroundColor: colors.cardAlt }]}>
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '700',
                          color: colors.primary,
                          marginBottom: 3,
                        }}
                      >
                        GIẢI THÍCH
                      </Text>
                      <MathText
                        text={q.explanation}
                        colors={colors}
                        style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 20 }}
                      />
                    </View>
                  ) : null}

                  <HoverPillButton
                    colors={colors}
                    variant="subtle"
                    onPress={() => handleOpenAiTutor(q, index + 1, userAns)}
                    style={{ alignSelf: 'flex-start' }}
                    contentStyle={{
                      paddingHorizontal: 13,
                      height: 32,
                      gap: 6,
                      backgroundColor: colors.primarySoft,
                    }}
                  >
                    <Ionicons name="sparkles" size={13} color={colors.primary} />
                    <Text
                      style={{
                        fontSize: 12,
                        fontWeight: '600',
                        color: colors.primary,
                      }}
                    >
                      Hỏi Gia sư AI
                    </Text>
                    <Ionicons name="chevron-forward" size={12} color={colors.primary} />
                  </HoverPillButton>

                  {q.personalNote ? (
                    <View style={[styles.extraNoteBox, { backgroundColor: colors.warningSoft }]}>
                      <Text style={{ fontSize: 12.5, fontWeight: '500', color: colors.warning }}>
                        Mẹo nhớ: {q.personalNote}
                      </Text>
                    </View>
                  ) : null}
                </SpotlightCard>
              );
            })}
          </View>
        )}
      </ScrollView>

      {/* Dedicated AI Tutor Follow-Up Chat Sheet */}
      <AiTutorModal
        visible={Boolean(tutorContext)}
        context={tutorContext}
        colors={colors}
        onClose={() => setTutorContext(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  container: {
    maxWidth: 1120,
    width: '100%',
    alignSelf: 'center',
    paddingTop: 16,
    gap: 22,
  },
  topNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  backBtn: { gap: 4, paddingHorizontal: 14, height: 38 },
  doneBtn: { gap: 5, paddingHorizontal: 18, height: 38 },
  spaceBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    flexWrap: 'wrap',
  },

  // Hero Bento
  heroBentoRow: {
    flexDirection: 'row',
    gap: 14,
  },
  heroScoreCard: {
    padding: 24,
    gap: 20,
    justifyContent: 'space-between',
  },
  verdictChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  verdictDot: { width: 7, height: 7, borderRadius: 3.5 },
  modeChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  scoreMainRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 22,
  },
  quizHeading: { fontSize: 17.5, fontWeight: '600', letterSpacing: -0.3, lineHeight: 23 },
  bigScore: {
    fontSize: 36,
    fontWeight: '700',
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  heroActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  heroActionBtn: {
    gap: 6,
    paddingHorizontal: 16,
    height: 38,
  },

  // Right 2x2 Stats Bento
  statsBentoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  statTileWrap: {
    width: '48%',
    flexGrow: 1,
  },
  statTile: {
    padding: 16,
    gap: 12,
    minHeight: 112,
    justifyContent: 'space-between',
  },
  statMedallion: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statValue: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.5,
    fontVariant: ['tabular-nums'],
  },
  statLabel: { fontSize: 12, fontWeight: '500', marginTop: 1 },

  // Review Section
  reviewHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  countChip: { paddingHorizontal: 9, paddingVertical: 2, borderRadius: 999 },
  filterPill: { paddingHorizontal: 14, height: 34 },
  emptyCard: { padding: 36, alignItems: 'center', gap: 10 },
  reviewCard: { padding: 20, gap: 13 },
  qStatusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  timeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  compareRow: {
    flexDirection: 'row',
    gap: 10,
  },
  compareBox: {
    flex: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  extraNoteBox: {
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
});
