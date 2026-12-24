import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  Pressable,
  Animated,
  Easing,
  PanResponder,
  Platform,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '../components/AppIcon';
import { Question, Quiz, Subject } from '../types';
import {
  AppColors,
  TYPO,
  hexToRgba,
  softShadow,
  useResponsive,
} from '../theme/theme';
import {
  AnimatedProgressBar,
  CelebrationConfetti,
  CountUpText,
  SpringModalCard,
  getGlobalReduceMotion,
} from '../components/AnimatedPrimitives';
import { HoverPillButton } from '../components/LuxuryPrimitives';
import { RichQuestionContent } from '../components/RichQuestionContent';
import { MathText } from '../components/MathText';
import { AiTutorModal, AiTutorContext } from '../components/AiTutorModal';
import { shuffleArray } from '../utils/parser';
import { getSrsBoxLabel } from '../utils/spacedRepetition';
import { haptics } from '../utils/haptics';
import { soundEffects } from '../utils/soundEffects';

export interface FlashcardSession {
  title: string;
  subject?: Subject;
  sourceQuiz?: Quiz;
  questions: Question[];
}

interface FlashcardScreenProps {
  session: FlashcardSession;
  colors: AppColors;
  onRateCard: (question: Question, known: boolean) => void;
  onSaveExplanation?: (questionId: string, explanation: string) => void;
  onExit: () => void;
}

export function FlashcardScreen({
  session,
  colors,
  onRateCard,
  onSaveExplanation,
  onExit,
}: FlashcardScreenProps) {
  const insets = useSafeAreaInsets();
  const { isTablet } = useResponsive();
  const accent = session.subject?.color || colors.primary;

  const [deck, setDeck] = useState<Question[]>(() => session.questions);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [showHints, setShowHints] = useState(false);
  const [knownIds, setKnownIds] = useState<string[]>([]);
  const [againIds, setAgainIds] = useState<string[]>([]);
  const [finished, setFinished] = useState(false);
  const [tutorCtx, setTutorCtx] = useState<AiTutorContext | null>(null);
  const [savedExpl, setSavedExpl] = useState<Record<string, string>>({});

  const flipRotateY = useRef(new Animated.Value(0)).current;
  const flipScale = useRef(new Animated.Value(1)).current;
  const swipeX = useRef(new Animated.Value(0)).current;
  const swipeOpacity = useRef(new Animated.Value(1)).current;
  const deckRise = useRef(new Animated.Value(1)).current;
  const isAnimatingRef = useRef(false);
  const flippedRef = useRef(flipped);
  flippedRef.current = flipped;

  const currentCard = deck[index];
  const nextCard = index + 1 < deck.length ? deck[index + 1] : null;
  const progressPct = deck.length > 0 ? Math.round(((finished ? deck.length : index) / deck.length) * 100) : 0;

  const triggerFlip = () => {
    if (isAnimatingRef.current) return;
    haptics.playSelect();
    if (getGlobalReduceMotion()) {
      setFlipped(v => !v);
      return;
    }
    isAnimatingRef.current = true;
    Animated.parallel([
      Animated.timing(flipRotateY, {
        toValue: 90,
        duration: 135,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(flipScale, {
        toValue: 0.955,
        duration: 135,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(() => {
      setFlipped(v => !v);
      flipRotateY.setValue(-90);
      Animated.parallel([
        Animated.timing(flipRotateY, {
          toValue: 0,
          duration: 185,
          easing: Easing.out(Easing.back(1.08)),
          useNativeDriver: true,
        }),
        Animated.spring(flipScale, {
          toValue: 1,
          speed: 24,
          bounciness: 6,
          useNativeDriver: true,
        }),
      ]).start(() => {
        isAnimatingRef.current = false;
      });
    });
  };

  const commitRate = (known: boolean) => {
    if (!currentCard) return;
    if (known) {
      haptics.playCorrect();
      soundEffects.playCorrect();
      setKnownIds(prev => (prev.includes(currentCard.id) ? prev : [...prev, currentCard.id]));
    } else {
      haptics.playWrong();
      setAgainIds(prev => (prev.includes(currentCard.id) ? prev : [...prev, currentCard.id]));
    }
    onRateCard(currentCard, known);

    if (index + 1 >= deck.length) {
      haptics.playFinish();
      setFinished(true);
    } else {
      setFlipped(false);
      setIndex(i => i + 1);
    }
  };

  const handleRate = (known: boolean) => {
    if (!currentCard || isAnimatingRef.current) return;
    if (getGlobalReduceMotion()) {
      commitRate(known);
      return;
    }
    isAnimatingRef.current = true;
    const targetX = known ? 460 : -460;
    Animated.parallel([
      Animated.timing(swipeX, {
        toValue: targetX,
        duration: 210,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(swipeOpacity, {
        toValue: 0,
        duration: 190,
        useNativeDriver: true,
      }),
    ]).start(() => {
      commitRate(known);
      swipeX.setValue(0);
      swipeOpacity.setValue(1);
      flipRotateY.setValue(0);
      flipScale.setValue(1);
      deckRise.setValue(0);
      Animated.spring(deckRise, {
        toValue: 1,
        speed: 22,
        bounciness: 5,
        useNativeDriver: true,
      }).start(() => {
        isAnimatingRef.current = false;
      });
    });
  };

  const handleRateRef = useRef(handleRate);
  handleRateRef.current = handleRate;

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          flippedRef.current &&
          !isAnimatingRef.current &&
          Math.abs(gesture.dx) > 16 &&
          Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.35,
        onPanResponderMove: (_, gesture) => {
          swipeX.setValue(gesture.dx);
        },
        onPanResponderRelease: (_, gesture) => {
          if (gesture.dx > 105 || gesture.vx > 0.75) {
            handleRateRef.current(true);
          } else if (gesture.dx < -105 || gesture.vx < -0.75) {
            handleRateRef.current(false);
          } else {
            Animated.spring(swipeX, {
              toValue: 0,
              speed: 24,
              bounciness: 7,
              useNativeDriver: true,
            }).start();
          }
        },
        onPanResponderTerminate: () => {
          Animated.spring(swipeX, {
            toValue: 0,
            speed: 24,
            bounciness: 7,
            useNativeDriver: true,
          }).start();
        },
      }),
    []
  );

  const handleShuffleDeck = () => {
    haptics.playSelect();
    setDeck(prev => shuffleArray(prev));
    setIndex(0);
    setFlipped(false);
    setKnownIds([]);
    setAgainIds([]);
    setFinished(false);
  };

  const handleRetryMissed = () => {
    const missedSet = new Set(againIds);
    const missedCards = deck.filter(q => missedSet.has(q.id));
    if (missedCards.length === 0) {
      setIndex(0);
      setFlipped(false);
      setKnownIds([]);
      setAgainIds([]);
      setFinished(false);
      return;
    }
    haptics.playSelect();
    setDeck(missedCards);
    setIndex(0);
    setFlipped(false);
    setKnownIds([]);
    setAgainIds([]);
    setFinished(false);
  };

  // Web & iPad keyboard shortcuts: Space flip, 1/Left = Chưa thuộc, 2/Right = Đã thuộc, Esc exit
  useEffect(() => {
    if (Platform.OS !== 'web' || tutorCtx) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onExit();
        return;
      }
      if (finished) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        triggerFlip();
      } else if (flipped && (e.key === '1' || e.key === 'ArrowLeft')) {
        e.preventDefault();
        handleRate(false);
      } else if (flipped && (e.key === '2' || e.key === 'ArrowRight')) {
        e.preventDefault();
        handleRate(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [flipped, finished, index, deck, tutorCtx]);

  const correctAnswerDisplay = useMemo(() => {
    if (!currentCard) return null;
    const qType = currentCard.type || 'multiple_choice';
    if (qType === 'fill_blank') {
      return currentCard.blankAnswers?.filter(Boolean).join(' · ') || null;
    }
    if (qType === 'matching' && currentCard.matchingPairs) {
      return currentCard.matchingPairs.map(p => `${p.left} → ${p.right}`).join('\n');
    }
    if (!currentCard.correctOptionId) return null;
    const opt = currentCard.options.find(o => o.id === currentCard.correctOptionId);
    return opt ? `${opt.id}. ${opt.text}` : currentCard.correctOptionId;
  }, [currentCard]);

  return (
    <View style={[styles.root, { backgroundColor: colors.bg, paddingTop: insets.top }]}>
      {/* Calm Editorial Top Header */}
      <View style={[styles.topBar, { paddingHorizontal: isTablet ? 28 : 16 }]}>
        <HoverPillButton
          colors={colors}
          variant="glass"
          onPress={onExit}
          contentStyle={{ width: 38, height: 38 }}
        >
          <Ionicons name="close" size={18} color={colors.text} />
        </HoverPillButton>

        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={{ fontSize: 15, fontWeight: '700', color: colors.text }} numberOfLines={1}>
            Flashcard · {session.title}
          </Text>
          <Text style={{ fontSize: 12, color: colors.textMuted }} numberOfLines={1}>
            {finished
              ? `Hoàn thành ${deck.length} thẻ`
              : `Thẻ ${index + 1} / ${deck.length} · Đồng bộ SRS Leitner`}
          </Text>
        </View>

        <View style={{ flexDirection: 'row', gap: 8 }}>
          {!finished && (
            <HoverPillButton
              colors={colors}
              variant="subtle"
              onPress={() => {
                haptics.playSelect();
                setShowHints(v => !v);
              }}
              contentStyle={{
                paddingHorizontal: 12,
                height: 36,
                gap: 6,
                backgroundColor: showHints ? hexToRgba(accent, 0.14) : colors.cardAlt,
              }}
            >
              <Ionicons
                name={showHints ? 'eye-outline' : 'eye-off-outline'}
                size={15}
                color={showHints ? accent : colors.textSecondary}
              />
              {isTablet && (
                <Text
                  style={{
                    fontSize: 12.5,
                    fontWeight: '600',
                    color: showHints ? accent : colors.textSecondary,
                  }}
                >
                  Gợi ý A–D
                </Text>
              )}
            </HoverPillButton>
          )}
          <HoverPillButton
            colors={colors}
            variant="subtle"
            onPress={handleShuffleDeck}
            contentStyle={{ width: 36, height: 36 }}
          >
            <Ionicons name="shuffle-outline" size={16} color={colors.textSecondary} />
          </HoverPillButton>
        </View>
      </View>

      {/* Hairline Progress Bar */}
      <View style={{ paddingHorizontal: isTablet ? 28 : 16, paddingBottom: 12 }}>
        <AnimatedProgressBar
          percent={progressPct}
          fillColor={accent}
          trackColor={colors.cardAlt}
          height={4}
        />
      </View>

      {finished ? (
        <View style={[styles.centerWrap, { paddingBottom: insets.bottom + 24 }]}>
          <CelebrationConfetti active={deck.length > 0 && knownIds.length >= deck.length * 0.75} />
          <SpringModalCard
            style={[
              styles.doneCard,
              {
                backgroundColor: colors.card,
              },
              softShadow(colors.isDark, 'md'),
            ]}
          >
            <View
              style={[
                styles.doneIconCircle,
                { backgroundColor: colors.successSoft },
              ]}
            >
              <Ionicons name="checkmark-done-circle" size={34} color={colors.success} />
            </View>
            <Text style={[TYPO.title2, { color: colors.text, textAlign: 'center' }]}>
              Hoàn tất phiên Flashcard!
            </Text>
            <Text style={{ fontSize: 13.5, color: colors.textMuted, textAlign: 'center', lineHeight: 20 }}>
              Lịch ôn tập ngắt quãng (SRS Leitner) đã được cập nhật cho từng câu hỏi bạn vừa đánh giá.
            </Text>

            <View style={styles.doneStatsRow}>
              <View style={[styles.doneStatBox, { backgroundColor: colors.successSoft }]}>
                <CountUpText
                  value={knownIds.length}
                  style={{ fontSize: 22, fontWeight: '800', color: colors.success }}
                />
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.success }}>
                  Đã thuộc
                </Text>
              </View>
              <View style={[styles.doneStatBox, { backgroundColor: colors.warningSoft }]}>
                <CountUpText
                  value={againIds.length}
                  style={{ fontSize: 22, fontWeight: '800', color: colors.warning }}
                />
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.warning }}>
                  Cần ôn lại
                </Text>
              </View>
            </View>

            <View style={{ flexDirection: 'row', gap: 10, width: '100%' }}>
              <HoverPillButton
                colors={colors}
                variant="subtle"
                onPress={onExit}
                style={{ flex: 1 }}
                contentStyle={{ height: 44 }}
              >
                <Text style={{ fontSize: 13.5, fontWeight: '600', color: colors.text }}>
                  Quay về
                </Text>
              </HoverPillButton>
              <HoverPillButton
                colors={colors}
                variant="primary"
                onPress={handleRetryMissed}
                style={{ flex: 1 }}
                contentStyle={{ height: 44, gap: 6, backgroundColor: accent }}
              >
                <Ionicons name="refresh-outline" size={16} color="#FFFFFF" />
                <Text style={{ fontSize: 13.5, fontWeight: '600', color: '#FFFFFF' }}>
                  {againIds.length > 0 ? `Ôn lại ${againIds.length} thẻ quên` : 'Học lại từ đầu'}
                </Text>
              </HoverPillButton>
            </View>
          </SpringModalCard>
        </View>
      ) : currentCard ? (
        <View style={styles.stageWrap}>
          <ScrollView
            style={{ flex: 1 }}
            contentContainerStyle={[
              styles.cardScroll,
              { paddingHorizontal: isTablet ? 28 : 16 },
            ]}
            showsVerticalScrollIndicator={false}
          >
            <View style={{ position: 'relative' }}>
              {/* Stacked Next Card Deck Peek behind the active card */}
              {nextCard && (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.stackedBackCard,
                    {
                      backgroundColor: colors.isDark ? '#1A1A23' : '#F4F4F6',
                      opacity: swipeX.interpolate({
                        inputRange: [-220, 0, 220],
                        outputRange: [0.92, 0.52, 0.92],
                        extrapolate: 'clamp',
                      }),
                      transform: [
                        {
                          scale: swipeX.interpolate({
                            inputRange: [-220, 0, 220],
                            outputRange: [0.99, 0.955, 0.99],
                            extrapolate: 'clamp',
                          }),
                        },
                        {
                          translateY: swipeX.interpolate({
                            inputRange: [-220, 0, 220],
                            outputRange: [2, 12, 2],
                            extrapolate: 'clamp',
                          }),
                        },
                      ],
                    },
                  ]}
                />
              )}

              <Animated.View
                {...panResponder.panHandlers}
                style={[
                  styles.flashcardShell,
                  {
                    backgroundColor: colors.card,
                    opacity: swipeOpacity,
                    transform: [
                      { perspective: 1100 },
                      { translateX: swipeX },
                      {
                        translateY: deckRise.interpolate({
                          inputRange: [0, 1],
                          outputRange: [12, 0],
                        }),
                      },
                      {
                        rotateZ: swipeX.interpolate({
                          inputRange: [-260, 0, 260],
                          outputRange: ['-12deg', '0deg', '12deg'],
                          extrapolate: 'clamp',
                        }),
                      },
                      {
                        rotateY: flipRotateY.interpolate({
                          inputRange: [-90, 0, 90],
                          outputRange: ['-90deg', '0deg', '90deg'],
                        }),
                      },
                      {
                        scale: Animated.multiply(
                          flipScale,
                          deckRise.interpolate({
                            inputRange: [0, 1],
                            outputRange: [0.955, 1],
                          })
                        ),
                      },
                    ],
                  },
                  softShadow(colors.isDark, 'md'),
                ]}
              >
                {/* Quizlet/Tinder Swipe Stamp Overlays */}
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.swipeStamp,
                    {
                      left: 18,
                      backgroundColor: hexToRgba(colors.success, 0.92),
                      opacity: swipeX.interpolate({
                        inputRange: [28, 115],
                        outputRange: [0, 1],
                        extrapolate: 'clamp',
                      }),
                      transform: [{ rotate: '-8deg' }],
                    },
                  ]}
                >
                  <Ionicons name="checkmark-circle" size={16} color="#FFFFFF" />
                  <Text style={styles.swipeStampText}>ĐÃ THUỘC</Text>
                </Animated.View>
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.swipeStamp,
                    {
                      right: 18,
                      backgroundColor: hexToRgba(colors.danger, 0.92),
                      opacity: swipeX.interpolate({
                        inputRange: [-115, -28],
                        outputRange: [1, 0],
                        extrapolate: 'clamp',
                      }),
                      transform: [{ rotate: '8deg' }],
                    },
                  ]}
                >
                  <Ionicons name="close-circle" size={16} color="#FFFFFF" />
                  <Text style={styles.swipeStampText}>CẦN ÔN LẠI</Text>
                </Animated.View>
              {/* Card Top Metadata Strip */}
              <View style={[styles.cardHeader, { borderBottomColor: colors.separator }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <View
                    style={[
                      styles.sideBadge,
                      {
                        backgroundColor: flipped
                          ? colors.successSoft
                          : hexToRgba(accent, colors.isDark ? 0.16 : 0.10),
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '700',
                        letterSpacing: 0.6,
                        color: flipped ? colors.success : accent,
                      }}
                    >
                      {flipped ? 'MẶT SAU · ĐÁP ÁN' : 'MẶT TRƯỚC · CÂU HỎI'}
                    </Text>
                  </View>

                  <View style={[styles.srsChip, { backgroundColor: colors.cardAlt }]}>
                    <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textMuted }}>
                      {getSrsBoxLabel(currentCard.srsBox || 0)}
                    </Text>
                  </View>

                  {(currentCard.tags || []).slice(0, 2).map(tag => (
                    <View
                      key={tag}
                      style={[styles.srsChip, { backgroundColor: colors.primarySoft }]}
                    >
                      <Text style={{ fontSize: 11, fontWeight: '600', color: colors.primary }}>
                        #{tag}
                      </Text>
                    </View>
                  ))}
                </View>

                <Pressable
                  onPress={triggerFlip}
                  hitSlop={8}
                  style={[
                    styles.flipPill,
                    { backgroundColor: colors.cardAlt },
                    Platform.OS === 'web'
                      ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                      : undefined,
                  ]}
                >
                  <Ionicons name="sync-outline" size={14} color={colors.textSecondary} />
                  <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary }}>
                    Lật thẻ
                  </Text>
                </Pressable>
              </View>

              {/* Card Body */}
              <Pressable
                onPress={triggerFlip}
                style={[
                  styles.cardBody,
                  Platform.OS === 'web'
                    ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                    : undefined,
                ]}
              >
                {!flipped ? (
                  <View style={{ gap: 16 }}>
                    <RichQuestionContent
                      text={currentCard.content}
                      colors={colors}
                      accentColor={accent}
                      fontSize={isTablet ? 17 : 15.5}
                    />

                    {showHints && currentCard.options.length > 0 && (
                      <View
                        style={{
                          gap: 8,
                          paddingTop: 12,
                          borderTopWidth: StyleSheet.hairlineWidth,
                          borderTopColor: colors.separator,
                        }}
                      >
                        {currentCard.options.map(opt => (
                          <View
                            key={opt.id}
                            style={[
                              styles.hintOptionRow,
                              { backgroundColor: colors.cardAlt },
                            ]}
                          >
                            <Text style={{ fontSize: 12.5, fontWeight: '700', color: accent }}>
                              {opt.id}.
                            </Text>
                            <Text
                              style={{
                                flex: 1,
                                fontSize: 13.5,
                                color: colors.textSecondary,
                                lineHeight: 20,
                              }}
                            >
                              {opt.text}
                            </Text>
                          </View>
                        ))}
                      </View>
                    )}

                    <View style={styles.tapHintRow}>
                      <Ionicons name="sparkles-outline" size={14} color={colors.textMuted} />
                      <Text style={{ fontSize: 12.5, color: colors.textMuted }}>
                        Tự nhớ lại câu trả lời rồi chạm vào thẻ (hoặc phím Space) để lật xem đáp án
                      </Text>
                    </View>
                  </View>
                ) : (
                  <View style={{ gap: 16 }}>
                    {/* Highlighted Correct Answer Box */}
                    <View
                      style={[
                        styles.answerHighlightBox,
                        {
                          backgroundColor: correctAnswerDisplay
                            ? colors.successSoft
                            : colors.warningSoft,
                          borderColor: hexToRgba(
                            correctAnswerDisplay ? colors.success : colors.warning,
                            0.32
                          ),
                        },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '700',
                          letterSpacing: 0.6,
                          color: correctAnswerDisplay ? colors.success : colors.warning,
                        }}
                      >
                        {correctAnswerDisplay ? 'ĐÁP ÁN ĐÚNG' : 'CHƯA GẮN ĐÁP ÁN'}
                      </Text>
                      <MathText
                        text={
                          correctAnswerDisplay ||
                          'Câu này chưa có đáp án đúng — bạn có thể bấm Hỏi Gia sư AI bên dưới để giải nhanh.'
                        }
                        colors={colors}
                        style={{
                          fontSize: isTablet ? 17.5 : 16,
                          fontWeight: '700',
                          lineHeight: 25,
                          color: colors.text,
                        }}
                      />
                    </View>

                    {/* Explanation */}
                    {(savedExpl[currentCard.id] || currentCard.explanation) ? (
                      <View
                        style={[
                          styles.explBox,
                          { backgroundColor: colors.cardAlt },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 11.5,
                            fontWeight: '700',
                            color: accent,
                            letterSpacing: 0.5,
                          }}
                        >
                          GIẢI THÍCH & CÔNG THỨC
                        </Text>
                        <MathText
                          text={savedExpl[currentCard.id] || currentCard.explanation || ''}
                          colors={colors}
                          style={{ fontSize: 14, lineHeight: 22, color: colors.text }}
                        />
                      </View>
                    ) : null}

                    {/* Personal Note */}
                    {currentCard.personalNote ? (
                      <View
                        style={[
                          styles.explBox,
                          { backgroundColor: colors.warningSoft },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 11.5,
                            fontWeight: '700',
                            color: colors.warning,
                          }}
                        >
                          GHI CHÚ CÁ NHÂN
                        </Text>
                        <Text style={{ fontSize: 13.5, lineHeight: 20, color: colors.text }}>
                          {currentCard.personalNote}
                        </Text>
                      </View>
                    ) : null}

                    {/* Ask AI Tutor right from Flashcard back */}
                    <HoverPillButton
                      colors={colors}
                      variant="subtle"
                      onPress={() => {
                        haptics.playSelect();
                        setTutorCtx({
                          question: currentCard,
                          questionNumber: index + 1,
                          subjectName: session.subject?.name,
                          canSaveExplanation: Boolean(onSaveExplanation),
                        });
                      }}
                      style={{ alignSelf: 'flex-start' }}
                      contentStyle={{
                        paddingHorizontal: 14,
                        height: 36,
                        gap: 7,
                        backgroundColor: colors.primarySoft,
                      }}
                    >
                      <Ionicons name="sparkles" size={14} color={colors.primary} />
                      <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.primary }}>
                        Hỏi Gia sư AI giải thích thêm
                      </Text>
                    </HoverPillButton>
                  </View>
                )}
              </Pressable>
            </Animated.View>
            </View>
          </ScrollView>

          {/* Bottom Action Bar */}
          <View
            style={[
              styles.bottomBar,
              {
                paddingBottom: Math.max(insets.bottom + 14, 18),
                paddingHorizontal: isTablet ? 28 : 16,
              },
            ]}
          >
            {!flipped ? (
              <HoverPillButton
                colors={colors}
                variant="primary"
                onPress={triggerFlip}
                style={{ width: '100%', maxWidth: 520 }}
                contentStyle={{ height: 48, gap: 8, backgroundColor: accent }}
              >
                <Ionicons name="eye-outline" size={18} color="#FFFFFF" />
                <Text style={{ fontSize: 15, fontWeight: '700', color: '#FFFFFF' }}>
                  Lật xem đáp án
                </Text>
              </HoverPillButton>
            ) : (
              <View style={styles.rateRow}>
                <HoverPillButton
                  colors={colors}
                  variant="subtle"
                  onPress={() => handleRate(false)}
                  style={{ flex: 1 }}
                  contentStyle={{
                    height: 48,
                    gap: 8,
                    backgroundColor: colors.dangerSoft,
                  }}
                >
                  <Ionicons name="close-circle" size={18} color={colors.danger} />
                  <Text style={{ fontSize: 14.5, fontWeight: '700', color: colors.danger }}>
                    Chưa thuộc {Platform.OS === 'web' && isTablet ? '(1)' : ''}
                  </Text>
                </HoverPillButton>

                <HoverPillButton
                  colors={colors}
                  variant="primary"
                  onPress={() => handleRate(true)}
                  style={{ flex: 1 }}
                  contentStyle={{
                    height: 48,
                    gap: 8,
                    backgroundColor: colors.success,
                  }}
                >
                  <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                  <Text style={{ fontSize: 14.5, fontWeight: '700', color: '#FFFFFF' }}>
                    Đã thuộc {Platform.OS === 'web' && isTablet ? '(2)' : ''}
                  </Text>
                </HoverPillButton>
              </View>
            )}
          </View>
        </View>
      ) : null}

      <AiTutorModal
        visible={Boolean(tutorCtx)}
        context={tutorCtx}
        colors={colors}
        onClose={() => setTutorCtx(null)}
        onSaveExplanation={
          onSaveExplanation
            ? (qId, text) => {
                setSavedExpl(prev => ({ ...prev, [qId]: text }));
                onSaveExplanation(qId, text);
              }
            : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    maxWidth: 920,
    width: '100%',
    alignSelf: 'center',
  },
  stageWrap: {
    flex: 1,
    width: '100%',
    maxWidth: 880,
    alignSelf: 'center',
  },
  cardScroll: {
    paddingTop: 6,
    paddingBottom: 20,
    flexGrow: 1,
    justifyContent: 'center',
  },
  flashcardShell: {
    borderRadius: 24,
    overflow: 'hidden',
    minHeight: 340,
  },
  stackedBackCard: {
    position: 'absolute',
    left: 10,
    right: 10,
    top: 8,
    bottom: -10,
    borderRadius: 24,
  },
  swipeStamp: {
    position: 'absolute',
    top: 56,
    zIndex: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 12,
  },
  swipeStampText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.6,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  sideBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  srsChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  flipPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
  },
  cardBody: {
    padding: 22,
    minHeight: 280,
    justifyContent: 'space-between',
  },
  hintOptionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 11,
  },
  tapHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingTop: 14,
    opacity: 0.78,
  },
  answerHighlightBox: {
    padding: 16,
    borderRadius: 16,
    gap: 6,
  },
  explBox: {
    padding: 14,
    borderRadius: 14,
    gap: 6,
  },
  bottomBar: {
    paddingTop: 10,
    alignItems: 'center',
  },
  rateRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    maxWidth: 520,
  },
  centerWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  doneCard: {
    width: '100%',
    maxWidth: 440,
    borderRadius: 24,
    padding: 26,
    alignItems: 'center',
    gap: 14,
  },
  doneIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneStatsRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    marginVertical: 4,
  },
  doneStatBox: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
    gap: 2,
  },
});
