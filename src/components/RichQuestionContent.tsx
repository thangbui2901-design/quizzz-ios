import React, { useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet, TextStyle } from 'react-native';
import { AppColors, hexToRgba, useResponsive } from '../theme/theme';
import { MathText } from './MathText';

interface BalanceRow {
  label: string;
  value: string;
  level: 0 | 1 | 2;
}

interface BalanceSheetBlock {
  kind: 'balance_sheet';
  title: string;
  unit?: string;
  leftTitle: string;
  leftTotal: string;
  leftRows: BalanceRow[];
  rightTitle: string;
  rightTotal: string;
  rightRows: BalanceRow[];
}

interface PipeTableBlock {
  kind: 'pipe_table';
  headers: string[];
  rows: string[][];
}

interface ProseBlock {
  kind: 'prose';
  lines: string[];
}

type ContentBlock = BalanceSheetBlock | PipeTableBlock | ProseBlock;

export function hasStructuredTable(text?: string): boolean {
  if (!text) return false;
  if (/\[(?:Bảng cân đối kế toán|Báo cáo tài chính)[^\]]*\]/i.test(text) && text.includes('• TÀI SẢN')) {
    return true;
  }
  return /\|.+\|\s*\n\s*\|[\s:|-]+\|/.test(text);
}

function parseBalanceRow(rawLine: string): BalanceRow | null {
  const indentMatch = rawLine.match(/^(\s*)/);
  const indentLen = indentMatch ? indentMatch[1].length : 0;
  const trimmed = rawLine.trim();
  if (!trimmed) return null;

  const colonIdx = trimmed.lastIndexOf(':');
  const label = colonIdx > 0 ? trimmed.slice(0, colonIdx).trim() : trimmed;
  const value = colonIdx > 0 ? trimmed.slice(colonIdx + 1).trim() : '';

  let level: 0 | 1 | 2 = 1;
  if (indentLen <= 2 && /^(?:[A-B]\.|[1-2]\.\s*(?:TSLĐ|TSCĐ|Nợ phải trả|Vốn chủ sở hữu))/i.test(trimmed)) {
    level = 0;
  } else if (indentLen >= 6 || trimmed.startsWith('-')) {
    level = 2;
  } else if (indentLen >= 4) {
    level = 1;
  } else {
    level = 0;
  }

  return { label, value, level };
}

function parseContentBlocks(raw: string): ContentBlock[] {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const blocks: ContentBlock[] = [];
  let proseBuf: string[] = [];

  const flushProse = () => {
    if (proseBuf.length > 0) {
      blocks.push({ kind: 'prose', lines: proseBuf });
      proseBuf = [];
    }
  };

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // 1. Detect Structured Accounting Balance Sheet block
    const bsHeaderMatch = trimmed.match(/^\[((?:Bảng cân đối kế toán|Báo cáo tài chính)[^\]]*)\]$/i);
    if (bsHeaderMatch && i + 1 < lines.length && lines[i + 1].trim().startsWith('• TÀI SẢN')) {
      flushProse();
      const rawTitle = bsHeaderMatch[1].trim();
      const titleParts = rawTitle.split(/\s*[—–-]\s*(?=ĐV:)/i);
      const title = titleParts[0].trim();
      const unit = titleParts[1]?.trim();

      let leftTitle = 'TÀI SẢN';
      let leftTotal = '';
      const leftRows: BalanceRow[] = [];
      let rightTitle = 'NGUỒN VỐN';
      let rightTotal = '';
      const rightRows: BalanceRow[] = [];

      let side: 'left' | 'right' = 'left';
      i++;
      while (i < lines.length) {
        const cur = lines[i];
        const curTrim = cur.trim();
        if (curTrim.startsWith('• TÀI SẢN')) {
          side = 'left';
          const totM = curTrim.match(/\((?:Tổng[^:]*:\s*)([^)]+)\)/i);
          if (totM) leftTotal = totM[1].trim();
          i++;
          continue;
        }
        if (curTrim.startsWith('• NGUỒN VỐN')) {
          side = 'right';
          const totM = curTrim.match(/\((?:Tổng[^:]*:\s*)([^)]+)\)/i);
          if (totM) rightTotal = totM[1].trim();
          i++;
          continue;
        }
        if (/^\s{2,}/.test(cur) && curTrim.length > 0) {
          const parsedRow = parseBalanceRow(cur);
          if (parsedRow) {
            if (side === 'left') leftRows.push(parsedRow);
            else rightRows.push(parsedRow);
          }
          i++;
          continue;
        }
        break;
      }

      blocks.push({
        kind: 'balance_sheet',
        title,
        unit,
        leftTitle,
        leftTotal,
        leftRows,
        rightTitle,
        rightTotal,
        rightRows,
      });
      continue;
    }

    // 2. Detect Standard Markdown Pipe Table
    if (
      trimmed.startsWith('|') &&
      trimmed.endsWith('|') &&
      i + 1 < lines.length &&
      /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])
    ) {
      flushProse();
      const splitPipe = (row: string) =>
        row
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map(cell => cell.trim());

      const headers = splitPipe(trimmed);
      i += 2; // skip header + separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
        rows.push(splitPipe(lines[i]));
        i++;
      }
      blocks.push({ kind: 'pipe_table', headers, rows });
      continue;
    }

    // Skip redundant unit line right before a balance sheet table
    if (
      /^ĐV:\s*/i.test(trimmed) &&
      i + 1 < lines.length &&
      /^\[(?:Bảng cân đối kế toán|Báo cáo tài chính)/i.test(lines[i + 1].trim())
    ) {
      i++;
      continue;
    }

    proseBuf.push(line);
    i++;
  }

  flushProse();
  return blocks;
}

function BalanceColumnSection({
  heading,
  total,
  rows,
  colors,
  accent,
  fontSize,
  hasRightDivider,
}: {
  heading: string;
  total: string;
  rows: BalanceRow[];
  colors: AppColors;
  accent: string;
  fontSize: number;
  hasRightDivider?: boolean;
}) {
  const cellFontSize = Math.max(12.5, Math.min(14.5, fontSize - 2));
  const rowAltBg = colors.isDark ? 'rgba(255,255,255,0.025)' : 'rgba(15,23,42,0.022)';

  return (
    <View
      style={[
        styles.bsCol,
        hasRightDivider && {
          borderRightWidth: StyleSheet.hairlineWidth,
          borderRightColor: colors.border,
        },
      ]}
    >
      {/* Column Header */}
      <View
        style={[
          styles.bsColHeader,
          {
            backgroundColor: hexToRgba(accent, colors.isDark ? 0.14 : 0.08),
            borderBottomColor: colors.border,
          },
        ]}
      >
        <Text style={[styles.bsColHeadText, { color: accent }]}>{heading}</Text>
        <Text style={[styles.bsColHeadText, { color: colors.textMuted }]}>SỐ TIỀN</Text>
      </View>

      {/* Rows */}
      <View style={{ flex: 1 }}>
        {rows.map((row, idx) => (
          <View
            key={`${row.label}-${idx}`}
            style={[
              styles.bsRow,
              idx % 2 === 1 && { backgroundColor: rowAltBg },
              {
                borderBottomColor: colors.separator,
                paddingLeft: row.level === 0 ? 12 : row.level === 1 ? 20 : 28,
              },
            ]}
          >
            <Text
              style={{
                flex: 1,
                fontSize: cellFontSize,
                lineHeight: cellFontSize + 5,
                fontWeight: row.level === 0 ? '700' : '400',
                color: row.level === 0 ? colors.text : colors.textSecondary,
                paddingRight: 8,
              }}
            >
              {row.label}
            </Text>
            <Text
              style={{
                fontSize: cellFontSize,
                lineHeight: cellFontSize + 5,
                fontWeight: row.level === 0 ? '700' : '500',
                color: row.value.startsWith('(')
                  ? colors.danger
                  : row.level === 0
                  ? colors.text
                  : colors.textSecondary,
                fontVariant: ['tabular-nums'],
                textAlign: 'right',
              }}
            >
              {row.value}
            </Text>
          </View>
        ))}
      </View>

      {/* Column Total Footer */}
      {total ? (
        <View
          style={[
            styles.bsFooterRow,
            {
              backgroundColor: colors.isDark
                ? 'rgba(255,255,255,0.05)'
                : hexToRgba(accent, 0.06),
              borderTopColor: colors.border,
            },
          ]}
        >
          <Text style={{ fontSize: cellFontSize, fontWeight: '700', color: colors.text }}>
            TỔNG CỘNG
          </Text>
          <Text
            style={{
              fontSize: cellFontSize,
              fontWeight: '800',
              color: accent,
              fontVariant: ['tabular-nums'],
            }}
          >
            {total}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

interface RichQuestionContentProps {
  text?: string;
  colors: AppColors;
  accentColor?: string;
  fontSize?: number;
  textStyle?: TextStyle | TextStyle[];
  compact?: boolean;
}

export function RichQuestionContent({
  text,
  colors,
  accentColor,
  fontSize = 16,
  textStyle,
  compact = false,
}: RichQuestionContentProps) {
  const { isTablet } = useResponsive();
  const blocks = useMemo(() => (text ? parseContentBlocks(text) : []), [text]);
  const accent = accentColor || colors.primary;

  if (!text || blocks.length === 0) return null;

  const baseStyle: TextStyle = {
    fontSize,
    lineHeight: Math.round(fontSize * 1.56),
    color: colors.text,
    fontWeight: '500',
  };

  return (
    <View style={{ gap: compact ? 8 : 12 }}>
      {blocks.map((block, bIdx) => {
        if (block.kind === 'balance_sheet') {
          const sideBySide = isTablet && !compact;
          return (
            <View
              key={`bs-${bIdx}`}
              style={[
                styles.tableCard,
                {
                  backgroundColor: colors.cardAlt,
                  borderColor: colors.border,
                },
              ]}
            >
              {/* Table Title Bar */}
              <View style={[styles.tableTitleBar, { borderBottomColor: colors.border }]}>
                <Text
                  style={{
                    fontSize: 12.5,
                    fontWeight: '700',
                    color: colors.text,
                    letterSpacing: 0.2,
                    flex: 1,
                  }}
                >
                  {block.title}
                </Text>
                {block.unit && (
                  <View
                    style={[
                      styles.unitChip,
                      { backgroundColor: hexToRgba(accent, colors.isDark ? 0.16 : 0.10) },
                    ]}
                  >
                    <Text style={{ fontSize: 11, fontWeight: '600', color: accent }}>
                      {block.unit}
                    </Text>
                  </View>
                )}
              </View>

              {/* 2-Column Side-by-Side (iPad/Web) or Stacked (Mobile) */}
              <View style={{ flexDirection: sideBySide ? 'row' : 'column' }}>
                <BalanceColumnSection
                  heading={block.leftTitle}
                  total={block.leftTotal}
                  rows={block.leftRows}
                  colors={colors}
                  accent={accent}
                  fontSize={fontSize}
                  hasRightDivider={sideBySide}
                />
                {!sideBySide && (
                  <View style={{ height: 1, backgroundColor: colors.border }} />
                )}
                <BalanceColumnSection
                  heading={block.rightTitle}
                  total={block.rightTotal}
                  rows={block.rightRows}
                  colors={colors}
                  accent={accent}
                  fontSize={fontSize}
                />
              </View>
            </View>
          );
        }

        if (block.kind === 'pipe_table') {
          const cellFontSize = Math.max(12.5, Math.min(14.5, fontSize - 2));
          return (
            <View
              key={`pt-${bIdx}`}
              style={[
                styles.tableCard,
                {
                  backgroundColor: colors.cardAlt,
                  borderColor: colors.border,
                },
              ]}
            >
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={{ minWidth: '100%' }}>
                  <View
                    style={[
                      styles.pipeRow,
                      {
                        backgroundColor: hexToRgba(accent, colors.isDark ? 0.14 : 0.08),
                        borderBottomColor: colors.border,
                      },
                    ]}
                  >
                    {block.headers.map((h, hIdx) => (
                      <Text
                        key={hIdx}
                        style={[
                          styles.pipeCell,
                          {
                            fontSize: cellFontSize,
                            fontWeight: '700',
                            color: accent,
                          },
                        ]}
                      >
                        {h}
                      </Text>
                    ))}
                  </View>
                  {block.rows.map((row, rIdx) => (
                    <View
                      key={rIdx}
                      style={[
                        styles.pipeRow,
                        { borderBottomColor: colors.separator },
                        rIdx % 2 === 1 && {
                          backgroundColor: colors.isDark
                            ? 'rgba(255,255,255,0.025)'
                            : 'rgba(15,23,42,0.02)',
                        },
                      ]}
                    >
                      {row.map((cell, cIdx) => {
                        const isNumeric = /^[\d.,()%-]+(?:\s*(?:tỷ|trđ|triệu|%))?$/i.test(cell);
                        return (
                          <Text
                            key={cIdx}
                            style={[
                              styles.pipeCell,
                              {
                                fontSize: cellFontSize,
                                color: colors.textSecondary,
                                textAlign: isNumeric ? 'right' : 'left',
                                fontVariant: isNumeric ? ['tabular-nums'] : undefined,
                              },
                            ]}
                          >
                            {cell}
                          </Text>
                        );
                      })}
                    </View>
                  ))}
                </View>
              </ScrollView>
            </View>
          );
        }

        // Prose block: highlight editorial headings like "Yêu cầu:" or "I. ..." subtly
        return (
          <View key={`pr-${bIdx}`} style={{ gap: 5 }}>
            {block.lines.map((line, lIdx) => {
              const trimmed = line.trim();
              if (!trimmed) return null;
              const isPromptLine = /^(?:Yêu cầu|Câu hỏi)\s*:/i.test(trimmed);
              const isSectionLine = /^(?:[IVX]+\.\s|\d+\.\s+(?:Tóm tắt|Thẩm định|Kế hoạch|Phương án|Về |Tình hình|Phân tích|Nguồn vốn|Sử dụng))/i.test(
                trimmed
              );

              if (isPromptLine) {
                return (
                  <View
                    key={lIdx}
                    style={[
                      styles.promptCallout,
                      {
                        backgroundColor: hexToRgba(accent, colors.isDark ? 0.12 : 0.07),
                        borderLeftColor: accent,
                      },
                    ]}
                  >
                    <MathText
                      text={trimmed}
                      colors={colors}
                      style={[
                        baseStyle,
                        ...(Array.isArray(textStyle) ? textStyle : textStyle ? [textStyle] : []),
                        { fontWeight: '700', color: colors.text },
                      ]}
                    />
                  </View>
                );
              }

              return (
                <MathText
                  key={lIdx}
                  text={trimmed}
                  colors={colors}
                  style={[
                    baseStyle,
                    ...(Array.isArray(textStyle) ? textStyle : textStyle ? [textStyle] : []),
                    isSectionLine
                      ? {
                          fontWeight: '700',
                          marginTop: lIdx > 0 ? 4 : 0,
                          color: colors.text,
                        }
                      : {},
                  ]}
                />
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  tableCard: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  tableTitleBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  unitChip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  bsCol: {
    flex: 1,
    minWidth: 0,
  },
  bsColHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  bsColHeadText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  bsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingVertical: 6.5,
    paddingRight: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  bsFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  pipeRow: {
    flexDirection: 'row',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  pipeCell: {
    minWidth: 100,
    flex: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  promptCallout: {
    marginTop: 4,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
    borderLeftWidth: 3,
  },
});
