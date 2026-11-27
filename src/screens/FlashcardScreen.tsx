import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Modal,
  TextInput,
  Animated,
  Easing,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Subject, Quiz, VocabItem } from '../types';
import { AppColors, TYPO, softShadow, useResponsive } from '../theme/theme';
import { generateId, shuffleArray } from '../utils/parser';
import { MathText } from '../components/MathText';
import { AnimatedProgressBar, FadeInSlide } from '../components/AnimatedPrimitives';
import { SpotlightCard, HoverPillButton } from '../components/LuxuryPrimitives';
import { AppTopBar } from '../components/AppTopBar';
import { haptics } from '../utils/haptics';

interface UnifiedFlashcard {
  id: string;
  kind: 'vocab' | 'question';
  subjectId: string;
  quizId: string;
  quizTitle: string;
  front: string;
  back: string;
  example?: string;
  isHard?: boolean;
}

interface FlashcardScreenProps {
  subjects: Subject[];
  quizzes: Quiz[];
  colors: AppColors;
  onSaveQuiz: (quiz: Quiz) => Promise<void>;
  onOpenSpotlight: () => void;
  onToggleThemeRipple: (origin?: { x: number; y: number }) => void;
  onOpenScanQR: () => void;
  showToast: (msg: string, type?: 'success' | 'error') => void;
}

export function FlashcardScreen({
  subjects,
  quizzes,
  colors,
  onSaveQuiz,
  onOpenSpotlight,
  onToggleThemeRipple,
  onOpenScanQR,
  showToast,
}: FlashcardScreenProps) {
  const { isTablet } = useResponsive();
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('ALL');
  const [cardKind, setCardKind] = useState<'question' | 'vocab'>('question');
  const [onlyHard, setOnlyHard] = useState(false);
  const [shuffledIds, setShuffledIds] = useState<string[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newTerm, setNewTerm] = useState('');
  const [newMeaning, setNewMeaning] = useState('');
  const [newExample, setNewExample] = useState('');

  const flipAnim = useRef(new Animated.Value(0)).current;
  const slideX = useRef(new Animated.Value(0)).current;
  const cardOpacity = useRef(new Animated.Value(1)).current;

  const allCards = useMemo<UnifiedFlashcard[]>(() => {
    const list: UnifiedFlashcard[] = [];
    quizzes.forEach(q => {
      q.vocabularies?.forEach(v => {
        if (v.term.trim()) {
          list.push({
            id: v.id,
            kind: 'vocab',
            subjectId: q.subjectId,
            quizId: q.id,
            quizTitle: q.title,
            front: v.term,
            back: v.meaning,
            example: v.example,
            isHard: Boolean(v.isHard),
          });
        }
      });

      q.questions.forEach(ques => {
        if (!ques.content.trim()) return;
        const qType = ques.type || 'multiple_choice';
        if (qType === 'fill_blank' && ques.blankAnswers?.length) {
          list.push({
            id: ques.id,
            kind: 'question',
            subjectId: q.subjectId,
            quizId: q.id,
            quizTitle: q.title,
            front: ques.content,
            back: ques.blankAnswers.join(' | '),
            example: ques.explanation,
            isHard: Boolean(ques.wrongStreak && ques.wrongStreak > 0),
          });
        } else if (qType === 'matching' && ques.matchingPairs?.length) {
          list.push({
            id: ques.id,
            kind: 'question',
            subjectId: q.subjectId,
            quizId: q.id,
            quizTitle: q.title,
            front: ques.content,
            back: ques.matchingPairs.map(p => `${p.left} → ${p.right}`).join('\n'),
            example: ques.explanation,
            isHard: Boolean(ques.wrongStreak && ques.wrongStreak > 0),
          });
        } else {
          const correctOpt = ques.options.find(o => o.id === ques.correctOptionId);
          if (correctOpt) {
            list.push({
              id: ques.id,
              kind: 'question',
              subjectId: q.subjectId,
              quizId: q.id,
              quizTitle: q.title,
              front: ques.content,
              back: `${correctOpt.id}. ${correctOpt.text}`,
              example: ques.explanation,
              isHard: Boolean(ques.wrongStreak && ques.wrongStreak > 0),
            });
          }
        }
      });
    });
    return list;
  }, [quizzes]);

  const filteredCards = useMemo(() => {
    const base = allCards.filter(c => {
      if (selectedSubjectId !== 'ALL' && c.subjectId !== selectedSubjectId) return false;
      if (c.kind !== cardKind) return false;
      if (onlyHard && !c.isHard) return false;
      return true;
    });
    if (!shuffledIds) return base;
    const order = new Map(shuffledIds.map((id, i) => [id, i]));
    return [...base].sort((a, b) => (order.get(a.id) ?? 9999) - (order.get(b.id) ?? 9999));
  }, [allCards, selectedSubjectId, cardKind, onlyHard, shuffledIds]);

  const safeIdx = filteredCards.length > 0 ? idx % filteredCards.length : 0;
  const activeCard = filteredCards[safeIdx];

  const triggerFlip = () => {
    haptics.playSelect();
    const toVal = flipped ? 0 : 180;
    setFlipped(!flipped);
    Animated.spring(flipAnim, {
      toValue: toVal,
      friction: 8,
      tension: 50,
      useNativeDriver: true,
    }).start();
  };

  const animateSwitch = (dir: 1 | -1, nextIdx: number) => {
    haptics.playSlide();
    setFlipped(false);
    flipAnim.setValue(0);
    setIdx(nextIdx);

    slideX.setValue(dir * 34);
    cardOpacity.setValue(0.35);
    Animated.parallel([
      Animated.spring(slideX, { toValue: 0, speed: 22, bounciness: 5, useNativeDriver: true }),
      Animated.timing(cardOpacity, {
        toValue: 1,
        duration: 200,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  };

  const goNext = () =>
    filteredCards.length && animateSwitch(1, (safeIdx + 1) % filteredCards.length);
  const goPrev = () =>
    filteredCards.length &&
    animateSwitch(-1, (safeIdx - 1 + filteredCards.length) % filteredCards.length);

  useEffect(() => {
    setFlipped(false);
    flipAnim.setValue(0);
  }, [selectedSubjectId, cardKind, onlyHard]);

  const toggleHard = async () => {
    if (!activeCard || activeCard.kind !== 'vocab') return;
    const targetQuiz = quizzes.find(q => q.id === activeCard.quizId);
    if (!targetQuiz || !targetQuiz.vocabularies) return;
    const updatedVocabs = targetQuiz.vocabularies.map(v =>
      v.id === activeCard.id ? { ...v, isHard: !v.isHard } : v
    );
    await onSaveQuiz({ ...targetQuiz, vocabularies: updatedVocabs, updatedAt: Date.now() });
    haptics.playSelect();
  };

  const handleAddVocab = async () => {
    if (!newTerm.trim() || !newMeaning.trim()) {
      showToast('Vui lòng nhập đầy đủ mặt trước và mặt sau', 'error');
      return;
    }
    const targetQuiz =
      selectedSubjectId !== 'ALL'
        ? quizzes.find(q => q.subjectId === selectedSubjectId)
        : quizzes[0];

    if (!targetQuiz) {
      showToast('Hãy tạo ít nhất 1 bộ đề trước khi thêm thẻ Flashcard', 'error');
      return;
    }

    const item: VocabItem = {
      id: generateId(),
      term: newTerm.trim(),
      meaning: newMeaning.trim(),
      example: newExample.trim() || undefined,
    };
    await onSaveQuiz({
      ...targetQuiz,
      vocabularies: [...(targetQuiz.vocabularies || []), item],
      updatedAt: Date.now(),
    });
    setNewTerm('');
    setNewMeaning('');
    setNewExample('');
    setAddModalOpen(false);
    setCardKind('vocab');
    haptics.playCorrect();
    showToast('Đã thêm thẻ Flashcard mới!');
  };

  const frontRotate = flipAnim.interpolate({ inputRange: [0, 180], outputRange: ['0deg', '180deg'] });
  const backRotate = flipAnim.interpolate({ inputRange: [0, 180], outputRange: ['180deg', '360deg'] });
  const frontOpacity = flipAnim.interpolate({ inputRange: [0, 89, 90, 180], outputRange: [1, 1, 0, 0] });
  const backOpacity = flipAnim.interpolate({ inputRange: [0, 89, 90, 180], outputRange: [0, 0, 1, 1] });

  const progressPct =
    filteredCards.length > 0 ? Math.round(((safeIdx + 1) / filteredCards.length) * 100) : 0;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: 'transparent' }}
      contentContainerStyle={[
        styles.container,
        {
          paddingHorizontal: isTablet ? 36 : 18,
          maxWidth: 1180,
          alignSelf: 'center',
          width: '100%',
        },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {/* Unified 3-Zone App Top Bar */}
      <View style={styles.headerBlock}>
        <AppTopBar
          colors={colors}
          onOpenSpotlight={onOpenSpotlight}
          onToggleThemeRipple={onToggleThemeRipple}
          onOpenScanQR={onOpenScanQR}
          rightAction={{
            label: 'Thêm thẻ',
            icon: 'add',
            onPress: () => setAddModalOpen(true),
          }}
        />

        {/* Editorial Title + Inline Filter Controls */}
        <View style={[styles.titleRow, !isTablet && { flexDirection: 'column', alignItems: 'flex-start' }]}>
          <View style={{ gap: 4 }}>
            <Text style={[styles.greetingTitle, { color: colors.text }]}>Flashcard</Text>
            <Text style={[styles.greetingMeta, { color: colors.textMuted }]}>
              {filteredCards.length} thẻ sẵn sàng · Chạm vào thẻ để lật 3D
            </Text>
          </View>

          {/* Sleek Rounded Pill Segment Switcher */}
          <View style={[styles.segmentTrack, { backgroundColor: colors.card }]}>
            <HoverPillButton
              colors={colors}
              variant={cardKind === 'question' ? 'primary' : 'ghost'}
              onPress={() => {
                setCardKind('question');
                setIdx(0);
              }}
              contentStyle={styles.segmentPill}
            >
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: '600',
                  color: cardKind === 'question' ? '#FFFFFF' : colors.textSecondary,
                }}
              >
                Từ câu hỏi
              </Text>
            </HoverPillButton>
            <HoverPillButton
              colors={colors}
              variant={cardKind === 'vocab' ? 'primary' : 'ghost'}
              onPress={() => {
                setCardKind('vocab');
                setIdx(0);
              }}
              contentStyle={styles.segmentPill}
            >
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: '600',
                  color: cardKind === 'vocab' ? '#FFFFFF' : colors.textSecondary,
                }}
              >
                Thẻ tự tạo
              </Text>
            </HoverPillButton>
          </View>
        </View>
      </View>

      {/* Subject Filter Chips + Quick Toggles */}
      <View style={styles.filterStrip}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <HoverPillButton
            colors={colors}
            variant={selectedSubjectId === 'ALL' ? 'primary' : 'glass'}
            onPress={() => {
              setSelectedSubjectId('ALL');
              setIdx(0);
            }}
            contentStyle={styles.filterChip}
          >
            <Text
              style={{
                fontSize: 12.5,
                fontWeight: '600',
                color: selectedSubjectId === 'ALL' ? '#FFFFFF' : colors.textSecondary,
              }}
            >
              Tất cả môn
            </Text>
          </HoverPillButton>

          {subjects.map(s => {
            const active = selectedSubjectId === s.id;
            return (
              <HoverPillButton
                key={s.id}
                colors={colors}
                variant={active ? 'primary' : 'glass'}
                onPress={() => {
                  setSelectedSubjectId(s.id);
                  setIdx(0);
                }}
                contentStyle={styles.filterChip}
              >
                <View style={[styles.subDot, { backgroundColor: active ? '#FFFFFF' : s.color }]} />
                <Text
                  style={{
                    fontSize: 12.5,
                    fontWeight: '600',
                    color: active ? '#FFFFFF' : colors.textSecondary,
                  }}
                >
                  {s.name}
                </Text>
              </HoverPillButton>
            );
          })}
        </ScrollView>

        <View style={styles.toolbarRow}>
          <HoverPillButton
            colors={colors}
            variant="glass"
            onPress={() => {
              setOnlyHard(v => !v);
              setIdx(0);
            }}
            contentStyle={[
              styles.toolPill,
              onlyHard && { backgroundColor: colors.dangerSoft },
            ]}
          >
            <Ionicons
              name={onlyHard ? 'flame' : 'flame-outline'}
              size={15}
              color={onlyHard ? colors.danger : colors.textSecondary}
            />
            <Text
              style={{
                fontSize: 12.5,
                fontWeight: '600',
                color: onlyHard ? colors.danger : colors.textSecondary,
              }}
            >
              Chỉ thẻ khó
            </Text>
          </HoverPillButton>

          <HoverPillButton
            colors={colors}
            variant="glass"
            onPress={() => {
              if (shuffledIds) setShuffledIds(null);
              else setShuffledIds(shuffleArray(filteredCards.map(c => c.id)));
              setIdx(0);
            }}
            contentStyle={[
              styles.toolPill,
              Boolean(shuffledIds) && { backgroundColor: colors.primarySoft },
            ]}
          >
            <Ionicons
              name="shuffle-outline"
              size={15}
              color={shuffledIds ? colors.primary : colors.textSecondary}
            />
            <Text
              style={{
                fontSize: 12.5,
                fontWeight: '600',
                color: shuffledIds ? colors.primary : colors.textSecondary,
              }}
            >
              {shuffledIds ? 'Đang xáo trộn' : 'Xáo thẻ'}
            </Text>
          </HoverPillButton>
        </View>
      </View>

      {/* 3D Flip Card Stage */}
      {!activeCard ? (
        <FadeInSlide delay={30}>
          <SpotlightCard
            colors={colors}
            accentColor={colors.primary}
            ambientCorner
            contentStyle={styles.emptyCard}
          >
            <View style={[styles.emptyIconBox, { backgroundColor: colors.primarySoft }]}>
              <Ionicons name="albums-outline" size={26} color={colors.primary} />
            </View>
            <Text style={[TYPO.title3, { color: colors.text }]}>
              Chưa có thẻ Flashcard nào phù hợp
            </Text>
            <Text
              style={[
                TYPO.subhead,
                { color: colors.textMuted, textAlign: 'center', maxWidth: 360 },
              ]}
            >
              Tạo câu hỏi có đáp án đúng trong bộ đề hoặc bấm "Thêm thẻ" để luyện ghi nhớ bằng Flashcard 3D.
            </Text>
            <HoverPillButton
              colors={colors}
              variant="primary"
              onPress={() => setAddModalOpen(true)}
              contentStyle={{ gap: 6, paddingHorizontal: 18, height: 38, marginTop: 6 }}
            >
              <Ionicons name="add" size={17} color="#FFFFFF" />
              <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '600' }}>
                Thêm thẻ mới
              </Text>
            </HoverPillButton>
          </SpotlightCard>
        </FadeInSlide>
      ) : (
        <FadeInSlide delay={30}>
          <View style={styles.stageWrap}>
            {/* Progress Strip */}
            <View style={styles.stageMeta}>
              <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.textSecondary }}>
                Thẻ {safeIdx + 1} / {filteredCards.length}
              </Text>
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: '600',
                  color: colors.primary,
                  fontVariant: ['tabular-nums'],
                }}
              >
                {progressPct}%
              </Text>
            </View>

            <View style={{ width: '100%', maxWidth: 740 }}>
              <AnimatedProgressBar
                percent={progressPct}
                fillColor={colors.primary}
                trackColor={colors.cardAlt}
                height={5}
              />
            </View>

            {/* 3D Perspective Card */}
            <Animated.View
              style={{
                width: '100%',
                maxWidth: 740,
                minHeight: isTablet ? 350 : 285,
                opacity: cardOpacity,
                transform: [{ translateX: slideX }],
              }}
            >
              <TouchableOpacity
                activeOpacity={0.96}
                onPress={triggerFlip}
                style={{ flex: 1, minHeight: isTablet ? 350 : 285 }}
              >
                {/* FRONT */}
                <Animated.View
                  style={[
                    styles.cardFace,
                    { backgroundColor: colors.card, opacity: frontOpacity },
                    softShadow(colors.isDark, 'md'),
                    { transform: [{ perspective: 1200 }, { rotateY: frontRotate }] },
                  ]}
                >
                  <View style={styles.cardTopMeta}>
                    <View style={[styles.sidePill, { backgroundColor: colors.cardAlt }]}>
                      <Text style={{ fontSize: 11, fontWeight: '600', color: colors.textSecondary }}>
                        MẶT TRƯỚC
                      </Text>
                    </View>
                    <Text
                      style={{ fontSize: 12, color: colors.textMuted, maxWidth: '60%' }}
                      numberOfLines={1}
                    >
                      {activeCard.quizTitle}
                    </Text>
                  </View>

                  <View style={styles.cardCenter}>
                    <MathText
                      text={activeCard.front}
                      colors={colors}
                      style={{
                        fontSize: isTablet ? 21 : 17.5,
                        fontWeight: '600',
                        textAlign: 'center',
                        lineHeight: 30,
                        color: colors.text,
                      }}
                    />
                  </View>

                  <View style={styles.cardBottomMeta}>
                    <Text style={{ fontSize: 12, color: colors.textMuted }}>
                      {activeCard.kind === 'vocab' ? 'Thẻ ghi nhớ' : 'Câu hỏi trắc nghiệm'}
                    </Text>
                    <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.primary }}>
                      Chạm để xem đáp án ↻
                    </Text>
                  </View>
                </Animated.View>

                {/* BACK */}
                <Animated.View
                  style={[
                    styles.cardFace,
                    styles.cardBackAbsolute,
                    { backgroundColor: colors.card, opacity: backOpacity },
                    softShadow(colors.isDark, 'md'),
                    { transform: [{ perspective: 1200 }, { rotateY: backRotate }] },
                  ]}
                >
                  <View style={styles.cardTopMeta}>
                    <View style={[styles.sidePill, { backgroundColor: colors.primarySoft }]}>
                      <Text style={{ fontSize: 11, fontWeight: '600', color: colors.primary }}>
                        ĐÁP ÁN
                      </Text>
                    </View>
                    <Text
                      style={{ fontSize: 12, color: colors.textMuted, maxWidth: '60%' }}
                      numberOfLines={1}
                    >
                      {activeCard.quizTitle}
                    </Text>
                  </View>

                  <View style={styles.cardCenter}>
                    <MathText
                      text={activeCard.back}
                      colors={colors}
                      style={{
                        fontSize: isTablet ? 21 : 17.5,
                        fontWeight: '600',
                        textAlign: 'center',
                        lineHeight: 30,
                        color: colors.primary,
                      }}
                    />
                    {activeCard.example ? (
                      <View style={[styles.exampleBox, { backgroundColor: colors.cardAlt }]}>
                        <MathText
                          text={activeCard.example}
                          colors={colors}
                          style={{
                            fontSize: 13,
                            color: colors.textSecondary,
                            textAlign: 'center',
                            lineHeight: 20,
                          }}
                        />
                      </View>
                    ) : null}
                  </View>

                  <View style={styles.cardBottomMeta}>
                    <Text style={{ fontSize: 12, color: colors.textMuted }}>
                      {safeIdx + 1} / {filteredCards.length}
                    </Text>
                    <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.primary }}>
                      Chạm để lật lại ↺
                    </Text>
                  </View>
                </Animated.View>
              </TouchableOpacity>
            </Animated.View>

            {/* Rounded Pill Navigation Controls */}
            <View style={[styles.controlsRow, { maxWidth: 740 }]}>
              <HoverPillButton
                colors={colors}
                variant="glass"
                onPress={goPrev}
                style={{ flex: 1 }}
                contentStyle={styles.ctrlBtn}
              >
                <Ionicons name="chevron-back" size={17} color={colors.text} />
                <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text }}>
                  Thẻ trước
                </Text>
              </HoverPillButton>

              {activeCard.kind === 'vocab' && (
                <HoverPillButton
                  colors={colors}
                  variant="glass"
                  onPress={toggleHard}
                  contentStyle={[
                    styles.ctrlBtn,
                    { paddingHorizontal: 18 },
                    activeCard.isHard && { backgroundColor: colors.dangerSoft },
                  ]}
                >
                  <Ionicons
                    name={activeCard.isHard ? 'flame' : 'flame-outline'}
                    size={16}
                    color={activeCard.isHard ? colors.danger : colors.textSecondary}
                  />
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '600',
                      color: activeCard.isHard ? colors.danger : colors.textSecondary,
                    }}
                  >
                    Khó
                  </Text>
                </HoverPillButton>
              )}

              <HoverPillButton
                colors={colors}
                variant="primary"
                onPress={goNext}
                style={{ flex: 1 }}
                contentStyle={styles.ctrlBtn}
              >
                <Text style={{ fontSize: 14, fontWeight: '600', color: '#FFFFFF' }}>
                  Thẻ tiếp
                </Text>
                <Ionicons name="chevron-forward" size={17} color="#FFFFFF" />
              </HoverPillButton>
            </View>
          </View>
        </FadeInSlide>
      )}

      {/* Add Card Modal */}
      <Modal
        visible={addModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setAddModalOpen(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}>
          <View
            style={[
              styles.modalCard,
              { backgroundColor: colors.card },
              softShadow(colors.isDark, 'lg'),
            ]}
          >
            <Text style={[TYPO.title3, { color: colors.text }]}>Thêm thẻ Flashcard mới</Text>
            <TextInput
              value={newTerm}
              onChangeText={setNewTerm}
              placeholder="Mặt trước (Thuật ngữ / Câu hỏi)"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { backgroundColor: colors.cardAlt, color: colors.text }]}
            />
            <TextInput
              value={newMeaning}
              onChangeText={setNewMeaning}
              placeholder="Mặt sau (Định nghĩa / Đáp án)"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { backgroundColor: colors.cardAlt, color: colors.text }]}
            />
            <TextInput
              value={newExample}
              onChangeText={setNewExample}
              placeholder="Ví dụ / Mẹo nhớ (tùy chọn)"
              placeholderTextColor={colors.textMuted}
              style={[styles.input, { backgroundColor: colors.cardAlt, color: colors.text }]}
            />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
              <HoverPillButton
                colors={colors}
                variant="subtle"
                onPress={() => setAddModalOpen(false)}
                contentStyle={{ paddingHorizontal: 18, height: 38 }}
              >
                <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text }}>Hủy</Text>
              </HoverPillButton>
              <HoverPillButton
                colors={colors}
                variant="primary"
                onPress={handleAddVocab}
                contentStyle={{ paddingHorizontal: 20, height: 38 }}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '600' }}>Lưu thẻ</Text>
              </HoverPillButton>
            </View>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { paddingVertical: 18, gap: 20, paddingBottom: 108 },
  headerBlock: { gap: 18 },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 14,
  },
  greetingTitle: { fontSize: 26, fontWeight: '600', letterSpacing: -0.6 },
  greetingMeta: { fontSize: 13, fontWeight: '400' },
  segmentTrack: {
    flexDirection: 'row',
    borderRadius: 999,
    padding: 4,
    gap: 4,
  },
  segmentPill: {
    paddingHorizontal: 15,
    height: 32,
  },
  filterStrip: {
    gap: 12,
  },
  filterChip: {
    gap: 7,
    paddingHorizontal: 14,
    height: 34,
  },
  subDot: { width: 7, height: 7, borderRadius: 3.5 },
  toolbarRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  toolPill: {
    gap: 6,
    paddingHorizontal: 14,
    height: 34,
  },
  emptyCard: { padding: 40, alignItems: 'center', gap: 10 },
  emptyIconBox: {
    width: 54,
    height: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stageWrap: {
    alignItems: 'center',
    gap: 14,
    paddingTop: 4,
  },
  stageMeta: {
    width: '100%',
    maxWidth: 740,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardFace: {
    flex: 1,
    borderRadius: 24,
    padding: 26,
    justifyContent: 'space-between',
    backfaceVisibility: 'hidden',
  },
  cardBackAbsolute: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  cardTopMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  sidePill: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999 },
  cardCenter: { paddingVertical: 22, alignItems: 'center', gap: 14 },
  exampleBox: { borderRadius: 16, padding: 14, width: '100%' },
  cardBottomMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  controlsRow: { flexDirection: 'row', width: '100%', gap: 10, marginTop: 4 },
  ctrlBtn: {
    gap: 6,
    height: 44,
    paddingHorizontal: 18,
  },
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalCard: { width: '100%', maxWidth: 440, borderRadius: 26, padding: 24, gap: 14 },
  input: { borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontSize: 14 },
});
