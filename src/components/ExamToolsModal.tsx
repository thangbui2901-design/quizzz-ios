import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  Pressable,
  TextInput,
  Modal,
  ScrollView,
  Platform,
  StyleSheet,
  ViewStyle,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';
import Ionicons from './AppIcon';
import {
  AppColors,
  MODAL_SUPPORTED_ORIENTATIONS,
  hexToRgba,
  softShadow,
  useResponsive,
} from '../theme/theme';
import { haptics } from '../utils/haptics';
import { SlidingSegmentedControl, SpringModalCard } from './AnimatedPrimitives';

interface ExamToolsModalProps {
  visible: boolean;
  initialTab?: 'calc' | 'scratch';
  questionLabel: string;
  scratchText: string;
  onChangeScratch: (text: string) => void;
  colors: AppColors;
  accentColor?: string;
  onClose: () => void;
}

interface CalcHistoryItem {
  expr: string;
  result: string;
}

const WEB_INPUT_CLEAN =
  Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as object) : undefined;

/**
 * Safe recursive-descent arithmetic parser supporting +, -, *, /, %, (), unary minus, decimals.
 * Avoids eval/Function completely.
 */
function evaluateArithmetic(rawExpr: string): number | null {
  const cleaned = rawExpr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/,/g, '.')
    .replace(/\s+/g, '');

  if (!cleaned || !/^[0-9.+\-*/()%]+$/.test(cleaned)) return null;

  let pos = 0;

  const peek = () => cleaned[pos] || '';
  const consume = () => cleaned[pos++] || '';

  const parseExpression = (): number => {
    let left = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parseUnary();
    while (peek() === '*' || peek() === '/') {
      const op = consume();
      const right = parseUnary();
      if (op === '/') {
        if (right === 0) throw new Error('DIV_ZERO');
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  };

  const parseUnary = (): number => {
    if (peek() === '+') {
      consume();
      return parseUnary();
    }
    if (peek() === '-') {
      consume();
      return -parseUnary();
    }
    return parsePostfix();
  };

  const parsePostfix = (): number => {
    let val = parsePrimary();
    while (peek() === '%') {
      consume();
      val = val / 100;
    }
    return val;
  };

  const parsePrimary = (): number => {
    if (peek() === '(') {
      consume();
      const val = parseExpression();
      if (peek() === ')') consume();
      return val;
    }
    const start = pos;
    let hasDot = false;
    while (/[0-9.]/.test(peek())) {
      if (peek() === '.') {
        if (hasDot) break;
        hasDot = true;
      }
      consume();
    }
    if (pos === start) throw new Error('SYNTAX');
    const num = Number(cleaned.slice(start, pos));
    if (!Number.isFinite(num)) throw new Error('NAN');
    return num;
  };

  try {
    const val = parseExpression();
    if (pos !== cleaned.length || !Number.isFinite(val)) return null;
    return val;
  } catch {
    return null;
  }
}

function formatCalcNumber(num: number): string {
  if (!Number.isFinite(num)) return 'Lỗi';
  const rounded = Math.abs(num) < 1e-12 ? 0 : Number(num.toPrecision(12));
  if (Math.abs(rounded) >= 1e12) return rounded.toExponential(4);
  return rounded.toLocaleString('vi-VN', { maximumFractionDigits: 6 });
}

export function ExamToolsModal({
  visible,
  initialTab = 'calc',
  questionLabel,
  scratchText,
  onChangeScratch,
  colors,
  accentColor,
  onClose,
}: ExamToolsModalProps) {
  const { isTablet } = useResponsive();
  const accent = accentColor || colors.primary;
  const [tab, setTab] = useState<'calc' | 'scratch'>(initialTab);
  const [expr, setExpr] = useState('');
  const [lastAns, setLastAns] = useState<number | null>(null);
  const [history, setHistory] = useState<CalcHistoryItem[]>([]);
  const [copiedMsg, setCopiedMsg] = useState(false);

  useEffect(() => {
    if (visible) setTab(initialTab);
  }, [visible, initialTab]);

  const liveResult = expr.trim() ? evaluateArithmetic(expr) : null;

  const appendToken = (token: string) => {
    haptics.playSelect();
    setExpr(prev => {
      if (token === 'ANS') {
        return prev + (lastAns !== null ? String(lastAns) : '0');
      }
      return prev + token;
    });
  };

  const handleEquals = () => {
    const val = evaluateArithmetic(expr);
    if (val === null) {
      haptics.playWrong();
      return;
    }
    haptics.playCorrect();
    const formatted = formatCalcNumber(val);
    setHistory(prev => [{ expr, result: formatted }, ...prev].slice(0, 6));
    setLastAns(val);
    setExpr(String(Number(val.toPrecision(12))));
  };

  const handleCopyResult = async () => {
    const val = liveResult ?? lastAns;
    if (val === null) return;
    const text = formatCalcNumber(val);
    await Clipboard.setStringAsync(text);
    setCopiedMsg(true);
    haptics.playCorrect();
    setTimeout(() => setCopiedMsg(false), 1600);
  };

  const handleAppendResultToScratch = () => {
    const val = liveResult ?? lastAns;
    if (val === null) return;
    const line = expr.trim()
      ? `${expr} = ${formatCalcNumber(val)}`
      : formatCalcNumber(val);
    onChangeScratch(scratchText ? `${scratchText}\n${line}` : line);
    haptics.playCorrect();
    setTab('scratch');
  };

  // Support physical keyboard input for Calculator on Web/iPad
  useEffect(() => {
    if (Platform.OS !== 'web' || !visible || tab !== 'calc') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (/^[0-9.()+\-*/%]$/.test(e.key)) {
        e.preventDefault();
        const mapped = e.key === '*' ? '×' : e.key === '/' ? '÷' : e.key;
        setExpr(prev => prev + mapped);
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        handleEquals();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        setExpr(prev => prev.slice(0, -1));
      } else if (e.key.toLowerCase() === 'c') {
        e.preventDefault();
        setExpr('');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, tab, expr, lastAns]);

  const keypadRows: { label: string; token?: string; kind?: 'fn' | 'op' | 'eq' | 'num'; action?: () => void }[][] = [
    [
      { label: 'C', kind: 'fn', action: () => { haptics.playSelect(); setExpr(''); } },
      { label: '(', token: '(', kind: 'fn' },
      { label: ')', token: ')', kind: 'fn' },
      { label: '÷', token: '÷', kind: 'op' },
    ],
    [
      { label: '7', token: '7', kind: 'num' },
      { label: '8', token: '8', kind: 'num' },
      { label: '9', token: '9', kind: 'num' },
      { label: '×', token: '×', kind: 'op' },
    ],
    [
      { label: '4', token: '4', kind: 'num' },
      { label: '5', token: '5', kind: 'num' },
      { label: '6', token: '6', kind: 'num' },
      { label: '−', token: '−', kind: 'op' },
    ],
    [
      { label: '1', token: '1', kind: 'num' },
      { label: '2', token: '2', kind: 'num' },
      { label: '3', token: '3', kind: 'num' },
      { label: '+', token: '+', kind: 'op' },
    ],
    [
      { label: '0', token: '0', kind: 'num' },
      { label: '.', token: '.', kind: 'num' },
      { label: '%', token: '%', kind: 'fn' },
      { label: '=', kind: 'eq', action: handleEquals },
    ],
  ];

  const quickFinanceMacros = [
    { label: '÷ 12', token: '÷12' },
    { label: '÷ 365', token: '÷365' },
    { label: '× 1.000', token: '×1000' },
    { label: 'Ans', token: 'ANS' },
    { label: '⌫', action: () => { haptics.playSelect(); setExpr(p => p.slice(0, -1)); } },
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      supportedOrientations={MODAL_SUPPORTED_ORIENTATIONS}
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.overlay,
          {
            backgroundColor: hexToRgba(colors.bg, colors.isDark ? 0.42 : 0.28),
            justifyContent: isTablet ? 'center' : 'flex-end',
            alignItems: isTablet ? 'flex-end' : 'center',
            paddingRight: isTablet ? 28 : 12,
            paddingLeft: 12,
            paddingBottom: isTablet ? 20 : 18,
          },
        ]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <SpringModalCard
          style={[
            styles.panel,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              width: isTablet ? 372 : '100%',
              maxWidth: 420,
            },
            softShadow(colors.isDark, 'lg'),
          ]}
        >
          {/* Header + Sliding Segmented Mode Switch */}
          <View style={[styles.header, { borderBottomColor: colors.separator }]}>
            <SlidingSegmentedControl
              options={[
                {
                  id: 'calc',
                  label: 'Máy tính',
                  icon: <Ionicons name="calculator-outline" size={14} color={colors.textMuted} />,
                  activeIcon: <Ionicons name="calculator-outline" size={14} color={accent} />,
                },
                {
                  id: 'scratch',
                  label: 'Giấy nháp',
                  icon: <Ionicons name="pencil-outline" size={14} color={colors.textMuted} />,
                  activeIcon: <Ionicons name="pencil-outline" size={14} color={accent} />,
                },
              ]}
              value={tab}
              onChange={setTab}
              trackBg={colors.cardAlt}
              activeBg={colors.card}
              activeTextColor={colors.text}
              inactiveTextColor={colors.textMuted}
              height={32}
              padding={3}
              borderRadius={11}
              style={{ flex: 1 }}
            />

            <Pressable
              onPress={onClose}
              hitSlop={8}
              style={[
                styles.closeCircle,
                { backgroundColor: colors.cardAlt },
                Platform.OS === 'web'
                  ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                  : undefined,
              ]}
            >
              <Ionicons name="close" size={16} color={colors.textSecondary} />
            </Pressable>
          </View>

          {tab === 'calc' ? (
            <View style={{ padding: 14, gap: 10 }}>
              {/* Display Screen */}
              <View
                style={[
                  styles.calcDisplay,
                  { backgroundColor: colors.cardAlt, borderColor: colors.border },
                ]}
              >
                {history.length > 0 && (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 8, marginBottom: 4 }}
                  >
                    {history.slice(0, 3).map((item, idx) => (
                      <Pressable
                        key={idx}
                        onPress={() => setExpr(item.expr)}
                        style={[
                          styles.histChip,
                          { backgroundColor: colors.card },
                        ]}
                      >
                        <Text
                          style={{
                            fontSize: 11,
                            color: colors.textMuted,
                            fontVariant: ['tabular-nums'],
                          }}
                        >
                          {item.expr} = {item.result}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                )}

                <Text
                  style={{
                    fontSize: 16,
                    color: colors.textSecondary,
                    textAlign: 'right',
                    fontVariant: ['tabular-nums'],
                    minHeight: 22,
                  }}
                  numberOfLines={2}
                >
                  {expr || '0'}
                </Text>

                <View style={styles.resultRow}>
                  <View style={{ flexDirection: 'row', gap: 6 }}>
                    <Pressable
                      onPress={handleCopyResult}
                      style={[styles.miniActionPill, { backgroundColor: colors.card }]}
                    >
                      <Ionicons
                        name={copiedMsg ? 'checkmark' : 'copy-outline'}
                        size={12}
                        color={copiedMsg ? colors.success : colors.textMuted}
                      />
                      <Text
                        style={{
                          fontSize: 11,
                          fontWeight: '600',
                          color: copiedMsg ? colors.success : colors.textMuted,
                        }}
                      >
                        {copiedMsg ? 'Đã chép' : 'Chép'}
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={handleAppendResultToScratch}
                      style={[styles.miniActionPill, { backgroundColor: colors.card }]}
                    >
                      <Ionicons name="arrow-forward" size={12} color={accent} />
                      <Text style={{ fontSize: 11, fontWeight: '600', color: accent }}>
                        Ghi nháp
                      </Text>
                    </Pressable>
                  </View>

                  <Text
                    style={{
                      fontSize: 26,
                      fontWeight: '700',
                      color: colors.text,
                      fontVariant: ['tabular-nums'],
                    }}
                    numberOfLines={1}
                  >
                    {liveResult !== null
                      ? formatCalcNumber(liveResult)
                      : lastAns !== null && !expr
                      ? formatCalcNumber(lastAns)
                      : '—'}
                  </Text>
                </View>
              </View>

              {/* Finance / Exam Quick Keys */}
              <View style={{ flexDirection: 'row', gap: 6 }}>
                {quickFinanceMacros.map(m => (
                  <Pressable
                    key={m.label}
                    onPress={() => (m.action ? m.action() : appendToken(m.token!))}
                    style={({ pressed }) => [
                      styles.macroKey,
                      {
                        backgroundColor: colors.cardAlt,
                        opacity: pressed ? 0.65 : 1,
                      },
                      Platform.OS === 'web'
                        ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                        : undefined,
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 11.5,
                        fontWeight: '700',
                        color: colors.textSecondary,
                        fontVariant: ['tabular-nums'],
                      }}
                    >
                      {m.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              {/* Standard Keypad */}
              <View style={{ gap: 7 }}>
                {keypadRows.map((row, rIdx) => (
                  <View key={rIdx} style={{ flexDirection: 'row', gap: 7 }}>
                    {row.map(key => {
                      const bg =
                        key.kind === 'eq'
                          ? accent
                          : key.kind === 'op'
                          ? hexToRgba(accent, colors.isDark ? 0.2 : 0.12)
                          : key.kind === 'fn'
                          ? colors.cardAlt
                          : colors.isDark
                          ? 'rgba(255,255,255,0.06)'
                          : 'rgba(15,23,42,0.04)';
                      const fg =
                        key.kind === 'eq'
                          ? '#FFFFFF'
                          : key.kind === 'op'
                          ? accent
                          : colors.text;

                      return (
                        <Pressable
                          key={key.label}
                          onPress={() =>
                            key.action ? key.action() : appendToken(key.token!)
                          }
                          style={({ pressed }) => [
                            styles.calcKey,
                            { backgroundColor: bg, opacity: pressed ? 0.7 : 1 },
                            Platform.OS === 'web'
                              ? ({ cursor: 'pointer' } as unknown as ViewStyle)
                              : undefined,
                          ]}
                        >
                          <Text
                            style={{
                              fontSize: 18,
                              fontWeight: key.kind === 'num' ? '600' : '700',
                              color: fg,
                              fontVariant: ['tabular-nums'],
                            }}
                          >
                            {key.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                ))}
              </View>

              {Platform.OS === 'web' && (
                <Text style={{ fontSize: 11, color: colors.textMuted, textAlign: 'center' }}>
                  Hỗ trợ gõ trực tiếp bàn phím số · Enter tính · C xóa
                </Text>
              )}
            </View>
          ) : (
            <View style={{ padding: 14, gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <Text style={{ fontSize: 12.5, fontWeight: '600', color: colors.textSecondary }}>
                  Nháp riêng cho {questionLabel}
                </Text>
                {scratchText.trim().length > 0 && (
                  <Pressable
                    onPress={() => {
                      haptics.playSelect();
                      onChangeScratch('');
                    }}
                    hitSlop={8}
                  >
                    <Text style={{ fontSize: 12, fontWeight: '600', color: colors.danger }}>
                      Xóa nháp
                    </Text>
                  </Pressable>
                )}
              </View>

              <TextInput
                value={scratchText}
                onChangeText={onChangeScratch}
                multiline
                placeholder="Ghi công thức, số liệu trung gian, tính HMTD, khấu hao, lãi suất..."
                placeholderTextColor={colors.textMuted}
                textAlignVertical="top"
                style={[
                  styles.scratchInput,
                  {
                    backgroundColor: colors.cardAlt,
                    borderColor: colors.border,
                    color: colors.text,
                  },
                  WEB_INPUT_CLEAN,
                ]}
              />

              {/* Quick Finance / Math Formula Snippets */}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
                {[
                  'HMTD = NC VLĐ − Vốn tự có − Nợ chiếm dụng',
                  'Khấu hao/năm = Nguyên giá ÷ Số năm',
                  'LNST = LNTT × (1 − Thuế suất)',
                  'Lãi = Dư nợ × LS × Số ngày ÷ 365',
                ].map(snippet => (
                  <Pressable
                    key={snippet}
                    onPress={() => {
                      haptics.playSelect();
                      onChangeScratch(scratchText ? `${scratchText}\n${snippet}` : snippet);
                    }}
                    style={[
                      styles.snippetChip,
                      {
                        backgroundColor: hexToRgba(accent, colors.isDark ? 0.14 : 0.08),
                      },
                    ]}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '600', color: accent }}>
                      + {snippet}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          )}
        </SpringModalCard>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
  },
  panel: {
    borderRadius: 22,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  tabTrack: {
    flex: 1,
    flexDirection: 'row',
    padding: 3,
    borderRadius: 12,
    gap: 4,
  },
  tabPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 32,
    borderRadius: 9,
  },
  closeCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calcDisplay: {
    borderRadius: 14,
    padding: 12,
    gap: 6,
  },
  histChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 8,
  },
  miniActionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  macroKey: {
    flex: 1,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calcKey: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scratchInput: {
    minHeight: 210,
    maxHeight: 280,
    borderRadius: 14,
    padding: 12,
    fontSize: 14,
    lineHeight: 21,
  },
  snippetChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
});
