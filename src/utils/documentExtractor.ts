import { Platform, Share } from 'react-native';
import { File } from 'expo-file-system';
import JSZip from 'jszip';
import pako from 'pako';
import { Question } from '../types';
import { generateId } from './parser';

export interface ExtractedDocumentResult {
  text: string;
  fileType: 'docx' | 'pdf' | 'xlsx' | 'csv' | 'txt';
  extractedImages?: Record<string, string>;
  preParsedQuestions?: Question[];
  warning?: string;
}

function decodeXmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

function bytesToLatin1(bytes: Uint8Array): string {
  let out = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    out += String.fromCharCode(...bytes.subarray(i, Math.min(i + chunk, bytes.length)));
  }
  return out;
}

function bytesToUtf8(bytes: Uint8Array): string {
  if (typeof TextDecoder !== 'undefined') {
    return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  }
  return bytesToLatin1(bytes);
}

function bytesToBase64(bytes: Uint8Array): string {
  const binary = bytesToLatin1(bytes);
  if (typeof btoa === 'function') {
    return btoa(binary);
  }
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const b0 = bytes[i];
    const b1 = i + 1 < bytes.length ? bytes[i + 1] : 0;
    const b2 = i + 2 < bytes.length ? bytes[i + 2] : 0;
    const triplet = (b0 << 16) | (b1 << 8) | b2;
    out += chars[(triplet >> 18) & 63];
    out += chars[(triplet >> 12) & 63];
    out += i + 1 < bytes.length ? chars[(triplet >> 6) & 63] : '=';
    out += i + 2 < bytes.length ? chars[triplet & 63] : '=';
  }
  return out;
}

interface ParsedDocxParagraph {
  text: string;
  hasExplicitAnswerStyle: boolean; // red/blue/green color, highlight, shading, underline
  isBold: boolean;
  numId?: string;
  ilvl?: number;
}

interface NumberingLevelSpec {
  numFmt: string; // 'upperLetter' | 'lowerLetter' | 'decimal' | 'bullet' | ...
  start: number;
}

async function parseDocxNumberingMap(
  zip: JSZip
): Promise<Map<string, Map<number, NumberingLevelSpec>>> {
  const numIdToLevels = new Map<string, Map<number, NumberingLevelSpec>>();
  const numFile = zip.file('word/numbering.xml');
  if (!numFile) return numIdToLevels;

  try {
    const xml = await numFile.async('string');
    const abstractMap = new Map<string, Map<number, NumberingLevelSpec>>();

    const absRe = /<w:abstractNum\b[^>]*w:abstractNumId="([^"]+)"[^>]*>([\s\S]*?)<\/w:abstractNum>/g;
    let am: RegExpExecArray | null;
    while ((am = absRe.exec(xml)) !== null) {
      const absId = am[1];
      const lvls = new Map<number, NumberingLevelSpec>();
      const lvlRe = /<w:lvl\b[^>]*w:ilvl="(\d+)"[^>]*>([\s\S]*?)<\/w:lvl>/g;
      let lm: RegExpExecArray | null;
      while ((lm = lvlRe.exec(am[2])) !== null) {
        const ilvl = parseInt(lm[1], 10);
        const fmtM = lm[2].match(/<w:numFmt\b[^>]*w:val="([^"]+)"/i);
        const startM = lm[2].match(/<w:start\b[^>]*w:val="(\d+)"/i);
        lvls.set(ilvl, {
          numFmt: fmtM ? fmtM[1] : 'decimal',
          start: startM ? parseInt(startM[1], 10) : 1,
        });
      }
      abstractMap.set(absId, lvls);
    }

    const numRe = /<w:num\b[^>]*w:numId="([^"]+)"[^>]*>([\s\S]*?)<\/w:num>/g;
    let nm: RegExpExecArray | null;
    while ((nm = numRe.exec(xml)) !== null) {
      const numId = nm[1];
      const absRef = nm[2].match(/<w:abstractNumId\b[^>]*w:val="([^"]+)"/i);
      if (absRef && abstractMap.has(absRef[1])) {
        numIdToLevels.set(numId, abstractMap.get(absRef[1])!);
      }
    }
  } catch {
    // ignore malformed numbering.xml
  }
  return numIdToLevels;
}

function parseDocxParagraphXml(pContent: string, validImageRIds: Set<string>): ParsedDocxParagraph {
  let lineText = '';
  let hasExplicitAnswerStyle = false;
  let boldCharCount = 0;
  let totalCharCount = 0;

  // Check paragraph-level shading, numbering list (<w:numPr>), or default run properties
  const pPrMatch = pContent.match(/<w:pPr>([\s\S]*?)<\/w:pPr>/);
  const pPr = pPrMatch ? pPrMatch[1] : '';
  const pDefaultBold = /<w:b(?:\s+w:val="(?:true|1)")?\s*\/>/i.test(pPr);
  const numIdMatch = pPr.match(/<w:numId\b[^>]*w:val="([^"]+)"/i);
  const ilvlMatch = pPr.match(/<w:ilvl\b[^>]*w:val="(\d+)"/i);
  const numId = numIdMatch && numIdMatch[1] !== '0' ? numIdMatch[1] : undefined;
  const ilvl = ilvlMatch ? parseInt(ilvlMatch[1], 10) : numId ? 0 : undefined;

  const runRegex = /<w:r(?:\s[^>]*)?>([\s\S]*?)<\/w:r>|<w:br\s*\/?>|<w:tab\s*\/?>/g;
  let rMatch: RegExpExecArray | null;

  while ((rMatch = runRegex.exec(pContent)) !== null) {
    const token = rMatch[0];
    if (token.startsWith('<w:br')) {
      lineText += '\n';
      continue;
    }
    if (token.startsWith('<w:tab')) {
      lineText += ' ';
      continue;
    }
    const rBody = rMatch[1] || '';

    // Check embedded Word drawing / blip image reference
    const blipMatch = rBody.match(/<a:blip[^>]*r:embed="([^"]+)"/i);
    if (blipMatch && validImageRIds.has(blipMatch[1])) {
      lineText += ` [[IMG:${blipMatch[1]}]] `;
    }

    const rPrMatch = rBody.match(/<w:rPr>([\s\S]*?)<\/w:rPr>/);
    const rPr = rPrMatch ? rPrMatch[1] : '';

    let runBold = pDefaultBold;
    if (rPr) {
      if (/<w:b\b[^>]*w:val="(?:false|0)"/i.test(rPr)) {
        runBold = false;
      } else if (/<w:b(?:\s+w:val="(?:true|1)")?\s*\/?>/i.test(rPr)) {
        runBold = true;
      }

      const isHighlighted = /<w:highlight\b[^>]*w:val="(?!none)[^"]+"/i.test(rPr);
      const isShaded = /<w:shd\b[^>]*w:fill="(?!auto|FFFFFF|000000)([0-9A-Fa-f]{6})"/i.test(rPr);
      const isUnderlined = /<w:u\b[^>]*w:val="(?!none)[^"]+"/i.test(rPr);
      const colorMatch = rPr.match(/<w:color\b[^>]*w:val="([0-9A-Fa-f]{6})"/i);
      let isColoredAnswer = false;
      if (colorMatch) {
        const hex = colorMatch[1].toUpperCase();
        const r = parseInt(hex.slice(0, 2), 16);
        const g = parseInt(hex.slice(2, 4), 16);
        const b = parseInt(hex.slice(4, 6), 16);
        // Any clearly saturated non-gray/non-black color (red, crimson, blue, green, orange)
        const maxC = Math.max(r, g, b);
        const minC = Math.min(r, g, b);
        if (maxC - minC >= 70 && maxC >= 120) {
          isColoredAnswer = true;
        }
      }
      if (isHighlighted || isShaded || isUnderlined || isColoredAnswer) {
        hasExplicitAnswerStyle = true;
      }
    }

    const tRegex = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g;
    let tMatch: RegExpExecArray | null;
    while ((tMatch = tRegex.exec(rBody)) !== null) {
      const decoded = decodeXmlEntities(tMatch[1]);
      lineText += decoded;
      const len = decoded.trim().length;
      totalCharCount += len;
      if (runBold) boldCharCount += len;
    }
  }

  const cleaned = lineText.replace(/\u00A0/g, ' ').replace(/[ \t]{2,}/g, ' ').trim();
  const isBold = totalCharCount > 0 && boldCharCount / totalCharCount >= 0.6;
  return { text: cleaned, hasExplicitAnswerStyle, isBold, numId, ilvl };
}

function parseDocxTableToMarkdown(tblXml: string, validImageRIds: Set<string>): string {
  const rowMatches = tblXml.match(/<w:tr(?:\s[^>]*)?>[\s\S]*?<\/w:tr>/g) || [];
  const matrix: string[][] = [];

  for (const rowXml of rowMatches) {
    const cellMatches = rowXml.match(/<w:tc(?:\s[^>]*)?>[\s\S]*?<\/w:tc>/g) || [];
    const rowCells: string[] = [];
    for (const cellXml of cellMatches) {
      const pMatches = cellXml.match(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g) || [];
      const cellText = pMatches
        .map(p => parseDocxParagraphXml(p, validImageRIds).text)
        .filter(Boolean)
        .join(' ')
        .replace(/\|/g, '/')
        .trim();
      rowCells.push(cellText);
    }
    if (rowCells.some(c => c.length > 0)) {
      matrix.push(rowCells);
    }
  }

  if (matrix.length === 0) return '';
  const colCount = Math.max(...matrix.map(r => r.length));
  if (colCount <= 1) {
    // 1-column layout table: emit as plain lines instead of a degenerate table
    return matrix.map(r => r[0] || '').filter(Boolean).join('\n');
  }

  const normalizeRow = (r: string[]) => {
    const padded = [...r];
    while (padded.length < colCount) padded.push('');
    return `| ${padded.slice(0, colCount).join(' | ')} |`;
  };

  const headerLine = normalizeRow(matrix[0]);
  const sepLine = `| ${Array.from({ length: colCount }, () => '---').join(' | ')} |`;
  const bodyLines = matrix.slice(1).map(normalizeRow);
  return [headerLine, sepLine, ...bodyLines].join('\n');
}

/**
 * Rich Word (.docx) extractor:
 * 1. Walks <w:body> preserving both paragraphs AND Word tables (converted to Markdown pipe tables!)
 * 2. Extracts embedded images (word/media/*) mapped to `[[IMG:rId]]`
 * 3. Detects colored, highlighted, shaded, underlined, OR uniquely-bolded A/B/C/D options
 *    and prefixes `*` so Smart Parser 2.0 captures 100% of correct answers!
 */
async function extractDocxRich(bytes: Uint8Array): Promise<{
  text: string;
  extractedImages: Record<string, string>;
}> {
  const zip = await JSZip.loadAsync(bytes);
  const docFile = zip.file('word/document.xml');
  if (!docFile) {
    throw new Error('File Word (.docx) không hợp lệ hoặc bị hỏng.');
  }

  // Extract embedded images via word/_rels/document.xml.rels
  const extractedImages: Record<string, string> = {};
  const validImageRIds = new Set<string>();
  const relsFile = zip.file('word/_rels/document.xml.rels');
  if (relsFile) {
    try {
      const relsXml = await relsFile.async('string');
      const relRe = /<Relationship\b[^>]*Id="([^"]+)"[^>]*Target="([^"]+)"[^>]*\/?>/gi;
      let rm: RegExpExecArray | null;
      while ((rm = relRe.exec(relsXml)) !== null) {
        const rId = rm[1];
        const target = rm[2];
        if (!/^media\/.*\.(?:png|jpe?g|webp|gif)$/i.test(target)) continue;
        const imgEntry = zip.file(`word/${target}`);
        if (!imgEntry) continue;
        const imgBytes = await imgEntry.async('uint8array');
        // Keep storage lightweight: skip huge >650KB images
        if (imgBytes.length > 0 && imgBytes.length <= 650_000) {
          const ext = target.split('.').pop()?.toLowerCase() || 'png';
          const mime =
            ext === 'jpg' || ext === 'jpeg'
              ? 'image/jpeg'
              : ext === 'webp'
              ? 'image/webp'
              : ext === 'gif'
              ? 'image/gif'
              : 'image/png';
          extractedImages[rId] = `data:${mime};base64,${bytesToBase64(imgBytes)}`;
          validImageRIds.add(rId);
        }
      }
    } catch {
      // Ignore rels parsing failure; continue text extraction
    }
  }

  const xml = await docFile.async('string');
  const numberingMap = await parseDocxNumberingMap(zip);
  const bodyMatch = xml.match(/<w:body(?:\s[^>]*)?>([\s\S]*?)<\/w:body>/);
  const bodyXml = bodyMatch ? bodyMatch[1] : xml;

  // Walk top-level <w:p> and <w:tbl> in exact document order
  const items: ({ kind: 'p'; data: ParsedDocxParagraph } | { kind: 'tbl'; md: string })[] = [];
  const listCounters = new Map<string, number>();
  let lastNumKey: string | null = null;
  let cursor = 0;
  while (cursor < bodyXml.length) {
    const nextP = bodyXml.indexOf('<w:p', cursor);
    const nextTbl = bodyXml.indexOf('<w:tbl', cursor);
    if (nextP === -1 && nextTbl === -1) break;

    const pickTbl = nextTbl !== -1 && (nextP === -1 || nextTbl < nextP);
    if (pickTbl) {
      // Handle nested tables safely by counting open/close tags
      let depth = 0;
      let pos = nextTbl;
      let endIdx = -1;
      const tagRe = /<(\/?)w:tbl(?:\s|>)/g;
      tagRe.lastIndex = nextTbl;
      let tm: RegExpExecArray | null;
      while ((tm = tagRe.exec(bodyXml)) !== null) {
        if (tm[1] === '/') {
          depth--;
          if (depth === 0) {
            endIdx = tm.index + '</w:tbl>'.length;
            break;
          }
        } else {
          depth++;
        }
        pos = tm.index;
      }
      if (endIdx === -1) break;
      const tblXml = bodyXml.slice(nextTbl, endIdx);
      const md = parseDocxTableToMarkdown(tblXml, validImageRIds);
      if (md) items.push({ kind: 'tbl', md });
      cursor = endIdx;
      void pos;
    } else {
      const endP = bodyXml.indexOf('</w:p>', nextP);
      if (endP === -1) break;
      const pXml = bodyXml.slice(nextP, endP + 6);
      const parsed = parseDocxParagraphXml(pXml, validImageRIds);
      if (parsed.text) {
        // Reconstruct Word automatic numbering/lettering (A./B./C./D. or 1./2./3./4. or bullets)
        if (parsed.numId !== undefined && parsed.ilvl !== undefined) {
          const lvlSpec = numberingMap.get(parsed.numId)?.get(parsed.ilvl);
          const numKey = `${parsed.numId}:${parsed.ilvl}`;
          const alreadyPrefixed = /^\s*(?:\*?\(?[A-Da-d1-4]\)|\*?[A-Da-d1-4][.):\-/]|Câu\s+\d+|Bài\s+\d+)/i.test(
            parsed.text
          );
          if (!alreadyPrefixed) {
            if (lvlSpec?.numFmt === 'bullet') {
              parsed.text = `- ${parsed.text}`;
            } else {
              // Reset sub-list counter if we switched back from a different non-list question header
              if (lastNumKey !== numKey && (lvlSpec?.numFmt === 'upperLetter' || lvlSpec?.numFmt === 'lowerLetter' || parsed.ilvl > 0)) {
                listCounters.set(numKey, (lvlSpec?.start ?? 1) - 1);
              }
              const nextVal = (listCounters.get(numKey) ?? ((lvlSpec?.start ?? 1) - 1)) + 1;
              listCounters.set(numKey, nextVal);
              if (lvlSpec?.numFmt === 'upperLetter' && nextVal >= 1 && nextVal <= 26) {
                parsed.text = `${String.fromCharCode(64 + nextVal)}. ${parsed.text}`;
              } else if (lvlSpec?.numFmt === 'lowerLetter' && nextVal >= 1 && nextVal <= 26) {
                parsed.text = `${String.fromCharCode(64 + nextVal)}. ${parsed.text}`;
              } else {
                parsed.text = `${nextVal}. ${parsed.text}`;
              }
            }
          }
          lastNumKey = numKey;
        } else {
          // A plain paragraph (like "Câu 10: ...") resets option-list counters for the next question
          if (/^\s*(?:Câu(?:\s+hỏi)?|Bài|Question)\s*\d+/i.test(parsed.text) || /[?:]$/.test(parsed.text)) {
            listCounters.clear();
          }
          lastNumKey = null;
        }
        items.push({ kind: 'p', data: parsed });
      }
      cursor = endP + 6;
    }
  }

  // Smart relative bold detection across option groups (A..D OR 1..4 OR bullets):
  // If within a consecutive group of options, none has explicit color/highlight/underline
  // and EXACTLY ONE option is bold, mark that bold option with `*`!
  const optStartRe = /^\s*(?:\(?([A-Da-d1-4])\)?[.):\-/]\s*|[-–•+]\s+)/;
  const outputLines: string[] = [];

  let i = 0;
  while (i < items.length) {
    const cur = items[i];
    if (cur.kind === 'tbl') {
      outputLines.push(cur.md);
      i++;
      continue;
    }

    // Collect consecutive option paragraphs (A..D) to compare bold relative to siblings
    if (optStartRe.test(cur.data.text)) {
      const group: ParsedDocxParagraph[] = [];
      let j = i;
      while (j < items.length && items[j].kind === 'p') {
        const pData = (items[j] as { kind: 'p'; data: ParsedDocxParagraph }).data;
        if (!optStartRe.test(pData.text) || group.length >= 4) break;
        group.push(pData);
        j++;
      }

      if (group.length >= 2) {
        const anyExplicit = group.some(g => g.hasExplicitAnswerStyle);
        const boldIndices = group
          .map((g, idx) => (g.isBold ? idx : -1))
          .filter(idx => idx !== -1);
        const uniqueBoldIdx = !anyExplicit && boldIndices.length === 1 ? boldIndices[0] : -1;

        group.forEach((g, idx) => {
          const isMarked = g.hasExplicitAnswerStyle || idx === uniqueBoldIdx;
          outputLines.push(isMarked && !g.text.startsWith('*') ? `*${g.text}` : g.text);
        });
        i = j;
        continue;
      }
    }

    const p = cur.data;
    if (p.hasExplicitAnswerStyle && optStartRe.test(p.text) && !p.text.startsWith('*')) {
      outputLines.push(`*${p.text}`);
    } else {
      outputLines.push(p.text);
    }
    i++;
  }

  return {
    text: outputLines.join('\n'),
    extractedImages,
  };
}

// =====================================================================
// EXCEL (.xlsx) & CSV (.csv) EXTRACTOR (Zero extra dependencies!)
// =====================================================================

function parseCsvRows(rawCsv: string): string[][] {
  const clean = rawCsv.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const firstLine = clean.split('\n')[0] || '';
  const semiCount = (firstLine.match(/;/g) || []).length;
  const commaCount = (firstLine.match(/,/g) || []).length;
  const tabCount = (firstLine.match(/\t/g) || []).length;
  const delim =
    tabCount >= Math.max(semiCount, commaCount) && tabCount > 0
      ? '\t'
      : semiCount > commaCount
      ? ';'
      : ',';

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delim) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\n') {
      row.push(cell.trim());
      if (row.some(c => c.length > 0)) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some(c => c.length > 0)) rows.push(row);
  return rows;
}

function colRefToIndex(ref: string): number {
  const letters = ref.replace(/\d+/g, '').toUpperCase();
  let num = 0;
  for (let i = 0; i < letters.length; i++) {
    num = num * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, num - 1);
}

async function extractXlsxRows(bytes: Uint8Array): Promise<string[][]> {
  const zip = await JSZip.loadAsync(bytes);

  // 1. Read sharedStrings.xml if present
  const sharedStrings: string[] = [];
  const ssFile = zip.file('xl/sharedStrings.xml');
  if (ssFile) {
    const ssXml = await ssFile.async('string');
    const siRe = /<si(?:\s[^>]*)?>([\s\S]*?)<\/si>/g;
    let sm: RegExpExecArray | null;
    while ((sm = siRe.exec(ssXml)) !== null) {
      const tMatches = [...sm[1].matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)];
      sharedStrings.push(tMatches.map(m => decodeXmlEntities(m[1])).join(''));
    }
  }

  // 2. Find first worksheet
  const sheetFile =
    zip.file('xl/worksheets/sheet1.xml') ||
    Object.values(zip.files).find(f => /^xl\/worksheets\/sheet\d+\.xml$/i.test(f.name));
  if (!sheetFile) {
    throw new Error('Không tìm thấy trang tính hợp lệ trong file Excel (.xlsx).');
  }

  const sheetXml = await sheetFile.async('string');
  const rows: string[][] = [];
  const rowRe = /<row(?:\s[^>]*)?>([\s\S]*?)<\/row>/g;
  let rm: RegExpExecArray | null;

  while ((rm = rowRe.exec(sheetXml)) !== null) {
    const cells: string[] = [];
    const cellRe = /<c\b([^>]*)>([\s\S]*?)<\/c>/g;
    let cm: RegExpExecArray | null;
    while ((cm = cellRe.exec(rm[1])) !== null) {
      const attrs = cm[1];
      const inner = cm[2];
      const refM = attrs.match(/\br="([A-Z]+\d+)"/i);
      const typeM = attrs.match(/\bt="([^"]+)"/i);
      const colIdx = refM ? colRefToIndex(refM[1]) : cells.length;
      const cellType = typeM ? typeM[1] : '';

      let val = '';
      if (cellType === 's') {
        const vM = inner.match(/<v>([\s\S]*?)<\/v>/);
        const idx = vM ? parseInt(vM[1], 10) : -1;
        val = idx >= 0 && idx < sharedStrings.length ? sharedStrings[idx] : '';
      } else if (cellType === 'inlineStr') {
        const tMatches = [...inner.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)];
        val = tMatches.map(m => decodeXmlEntities(m[1])).join('');
      } else {
        const vM = inner.match(/<v>([\s\S]*?)<\/v>/);
        val = vM ? decodeXmlEntities(vM[1]) : '';
      }

      while (cells.length < colIdx) cells.push('');
      cells[colIdx] = val.trim();
    }
    if (cells.some(c => c.length > 0)) rows.push(cells);
  }

  return rows;
}

function convertSpreadsheetRowsToQuiz(rows: string[][]): {
  questions: Question[];
  normalizedText: string;
} {
  if (rows.length === 0) return { questions: [], normalizedText: '' };

  const firstRowLower = rows[0].map(c => c.toLowerCase().trim());
  const looksLikeHeader = firstRowLower.some(
    h =>
      /câu\s*hỏi|nội\s*dung|question|đáp\s*án|answer|key|giải\s*thích|explanation/.test(h) ||
      h === 'a' ||
      h === 'b'
  );

  // Default column order: 0=Question, 1=A, 2=B, 3=C, 4=D, 5=Correct, 6=Explanation, 7=Tags
  let colQ = 0;
  let colA = 1;
  let colB = 2;
  let colC = 3;
  let colD = 4;
  let colKey = 5;
  let colExpl = 6;
  let colTag = 7;

  if (looksLikeHeader) {
    firstRowLower.forEach((h, idx) => {
      if (/^(?:câu\s*hỏi|nội\s*dung|question|đề\s*bài|content)/.test(h)) colQ = idx;
      else if (/^(?:a|đáp\s*án\s*a|phương\s*án\s*a|option\s*a)$/.test(h)) colA = idx;
      else if (/^(?:b|đáp\s*án\s*b|phương\s*án\s*b|option\s*b)$/.test(h)) colB = idx;
      else if (/^(?:c|đáp\s*án\s*c|phương\s*án\s*c|option\s*c)$/.test(h)) colC = idx;
      else if (/^(?:d|đáp\s*án\s*d|phương\s*án\s*d|option\s*d)$/.test(h)) colD = idx;
      else if (/^(?:đáp\s*án(?:\s*đúng)?|key|correct|answer|đa)$/.test(h)) colKey = idx;
      else if (/^(?:giải\s*thích|lời\s*giải|explanation|note|ghi\s*chú)/.test(h)) colExpl = idx;
      else if (/^(?:tag|tags|chủ\s*đề|dạng\s*bài|topic)/.test(h)) colTag = idx;
    });
  }

  const dataRows = looksLikeHeader ? rows.slice(1) : rows;
  const questions: Question[] = [];
  const textBlocks: string[] = [];

  dataRows.forEach((r, idx) => {
    const content = (r[colQ] || '').trim();
    if (!content) return;

    const opts = [
      { id: 'A', text: (r[colA] || '').trim() },
      { id: 'B', text: (r[colB] || '').trim() },
      { id: 'C', text: (r[colC] || '').trim() },
      { id: 'D', text: (r[colD] || '').trim() },
    ];

    const rawKey = (r[colKey] || '').trim().toUpperCase();
    let correctOptionId: string | null = null;
    if (['A', 'B', 'C', 'D'].includes(rawKey)) {
      correctOptionId = rawKey;
    } else if (/^[A-D][.):]?$/.test(rawKey)) {
      correctOptionId = rawKey[0];
    } else if (rawKey) {
      // Match by exact option text if user pasted answer text in the Answer column
      const matched = opts.find(o => o.text.toLowerCase() === rawKey.toLowerCase());
      if (matched) correctOptionId = matched.id;
    }

    const explanation = (r[colExpl] || '').trim() || undefined;
    const rawTags = (r[colTag] || '').trim();
    const tags = rawTags
      ? rawTags
          .split(/[,;#]/)
          .map(t => t.trim())
          .filter(Boolean)
      : undefined;

    const filledCount = opts.filter(o => o.text.length > 0).length;
    questions.push({
      id: generateId() + '_xl_' + idx,
      type: 'multiple_choice',
      content,
      options: opts,
      correctOptionId,
      explanation,
      tags,
      hasWarning: filledCount < 4,
      warningMessage: filledCount < 4 ? `Thiếu ${4 - filledCount} phương án trong bảng` : undefined,
    });

    const lines = [
      `Câu ${questions.length}: ${content}`,
      ...opts.map(o => `${correctOptionId === o.id ? '*' : ''}${o.id}. ${o.text}`),
      explanation ? `Giải thích: ${explanation}` : '',
      tags && tags.length > 0 ? `Tag: ${tags.join(', ')}` : '',
    ].filter(Boolean);
    textBlocks.push(lines.join('\n'));
  });

  return { questions, normalizedText: textBlocks.join('\n\n') };
}

export async function downloadExcelCsvTemplate(): Promise<void> {
  const csvContent =
    '\uFEFF' +
    [
      'Câu hỏi,A,B,C,D,Đáp án đúng,Giải thích,Tag',
      '"Thủ đô của Việt Nam là thành phố nào?","TP.HCM","Hà Nội","Đà Nẵng","Huế","B","Hà Nội là thủ đô của nước CHXHCN Việt Nam.","Địa lý"',
      '"Hạn mức tín dụng vốn lưu động thường được xác định dựa trên yếu tố nào?","Tổng tài sản dài hạn","Nhu cầu VLĐ trừ vốn tự có & nợ chiếm dụng","Tổng doanh thu năm trước","Nguyên giá TSCĐ","B","HMTD = Nhu cầu VLĐ cần thiết - Vốn lưu động tự có - Nợ chiếm dụng hợp lý.","Hạn mức tín dụng"',
    ].join('\r\n');

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Quizzz_Mau_Import_Excel.csv';
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return;
  }

  await Share.share({
    title: 'Quizzz_Mau_Import_Excel.csv',
    message: csvContent,
  });
}

// =====================================================================
// OFFLINE PDF TEXT EXTRACTOR
// =====================================================================

function decodePdfLiteralString(raw: string): string {
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (ch === '\\' && i + 1 < raw.length) {
      const next = raw[++i];
      if (next === 'n') out += '\n';
      else if (next === 'r') out += '\r';
      else if (next === 't') out += '\t';
      else if (next === 'b') out += '\b';
      else if (next === 'f') out += '\f';
      else if (next === '(' || next === ')' || next === '\\') out += next;
      else if (/[0-7]/.test(next)) {
        let oct = next;
        if (i + 1 < raw.length && /[0-7]/.test(raw[i + 1])) oct += raw[++i];
        if (i + 1 < raw.length && /[0-7]/.test(raw[i + 1])) oct += raw[++i];
        out += String.fromCharCode(parseInt(oct, 8));
      } else {
        out += next;
      }
    } else {
      out += ch;
    }
  }
  return out;
}

function decodeHexToUnicode(hexStr: string, cmap: Map<string, string>): string {
  const clean = hexStr.replace(/\s+/g, '').toUpperCase();
  if (!clean) return '';

  let mapped = '';
  let hitCount = 0;
  if (clean.length % 4 === 0 && cmap.size > 0) {
    for (let i = 0; i < clean.length; i += 4) {
      const code = clean.slice(i, i + 4);
      const val = cmap.get(code);
      if (val !== undefined) {
        mapped += val;
        hitCount++;
      } else {
        mapped += String.fromCharCode(parseInt(code, 16));
      }
    }
    if (hitCount > 0) return mapped;
  }

  if (clean.length % 2 === 0 && cmap.size > 0) {
    mapped = '';
    hitCount = 0;
    for (let i = 0; i < clean.length; i += 2) {
      const code = clean.slice(i, i + 2);
      const val = cmap.get(code);
      if (val !== undefined) {
        mapped += val;
        hitCount++;
      } else {
        mapped += String.fromCharCode(parseInt(code, 16));
      }
    }
    if (hitCount > 0) return mapped;
  }

  if (clean.startsWith('FEFF')) {
    let u16 = '';
    for (let i = 4; i + 3 < clean.length; i += 4) {
      u16 += String.fromCharCode(parseInt(clean.slice(i, i + 4), 16));
    }
    return u16;
  }

  let fallback = '';
  const step = clean.length >= 4 && clean.length % 4 === 0 && clean.startsWith('00') ? 4 : 2;
  for (let i = 0; i + step <= clean.length; i += step) {
    const code = parseInt(clean.slice(i, i + step), 16);
    if (code >= 32 || code === 10 || code === 9) fallback += String.fromCharCode(code);
  }
  return fallback;
}

function parseToUnicodeCMap(streamStr: string, cmap: Map<string, string>) {
  if (!streamStr.includes('beginbfchar') && !streamStr.includes('beginbfrange')) return;

  const bfCharBlocks = streamStr.match(/beginbfchar[\s\S]*?endbfchar/g) || [];
  bfCharBlocks.forEach(block => {
    const re = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(block)) !== null) {
      const src = m[1].toUpperCase();
      const dstHex = m[2].toUpperCase();
      let dst = '';
      for (let i = 0; i + 3 < dstHex.length; i += 4) {
        dst += String.fromCharCode(parseInt(dstHex.slice(i, i + 4), 16));
      }
      if (dst) cmap.set(src, dst);
    }
  });

  const bfRangeBlocks = streamStr.match(/beginbfrange[\s\S]*?endbfrange/g) || [];
  bfRangeBlocks.forEach(block => {
    const re = /<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(block)) !== null) {
      const start = parseInt(m[1], 16);
      const end = parseInt(m[2], 16);
      const dstStart = parseInt(m[3], 16);
      const padLen = m[1].length;
      const maxSpan = Math.min(end - start, 512);
      for (let i = 0; i <= maxSpan; i++) {
        const key = (start + i).toString(16).toUpperCase().padStart(padLen, '0');
        cmap.set(key, String.fromCharCode(dstStart + i));
      }
    }
  });
}

function extractPdfText(bytes: Uint8Array): string {
  const rawStr = bytesToLatin1(bytes);
  const decodedStreams: string[] = [];
  const cmap = new Map<string, string>();

  let pos = 0;
  while (pos < rawStr.length) {
    const streamIdx = rawStr.indexOf('stream', pos);
    if (streamIdx === -1) break;

    const dictStart = Math.max(0, streamIdx - 320);
    const dictSlice = rawStr.slice(dictStart, streamIdx);
    const isFlate = dictSlice.includes('/FlateDecode');

    let dataStart = streamIdx + 6;
    if (rawStr[dataStart] === '\r' && rawStr[dataStart + 1] === '\n') dataStart += 2;
    else if (rawStr[dataStart] === '\n' || rawStr[dataStart] === '\r') dataStart += 1;

    const endIdx = rawStr.indexOf('endstream', dataStart);
    if (endIdx === -1) break;

    const slice = bytes.subarray(dataStart, endIdx);
    let content = '';
    if (isFlate) {
      try {
        content = bytesToLatin1(pako.inflate(slice));
      } catch {
        try {
          content = bytesToLatin1(pako.inflateRaw(slice));
        } catch {
          content = '';
        }
      }
    } else {
      content = bytesToLatin1(slice);
    }

    if (content) {
      parseToUnicodeCMap(content, cmap);
      if (content.includes('BT') && (content.includes('Tj') || content.includes('TJ'))) {
        decodedStreams.push(content);
      }
    }
    pos = endIdx + 9;
  }

  const lines: string[] = [];

  for (const stream of decodedStreams) {
    const btBlocks = stream.match(/BT[\s\S]*?ET/g) || [];
    for (const block of btBlocks) {
      let currentLine = '';
      const tokenRe =
        /\[([\s\S]*?)\]\s*TJ|\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj|<([0-9A-Fa-f\s]+)>\s*Tj|\b(?:T\*|TD|Td)\b/g;
      let m: RegExpExecArray | null;
      while ((m = tokenRe.exec(block)) !== null) {
        if (m[1] !== undefined) {
          const itemRe = /\(([^()\\]*(?:\\.[^()\\]*)*)\)|<([0-9A-Fa-f\s]+)>|(-?\d+(?:\.\d+)?)/g;
          let im: RegExpExecArray | null;
          while ((im = itemRe.exec(m[1])) !== null) {
            if (im[1] !== undefined) currentLine += decodePdfLiteralString(im[1]);
            else if (im[2] !== undefined) currentLine += decodeHexToUnicode(im[2], cmap);
            else if (im[3] !== undefined && parseFloat(im[3]) < -180) currentLine += ' ';
          }
        } else if (m[2] !== undefined) {
          currentLine += decodePdfLiteralString(m[2]);
        } else if (m[3] !== undefined) {
          currentLine += decodeHexToUnicode(m[3], cmap);
        } else {
          if (currentLine.trim()) {
            lines.push(currentLine.trim());
            currentLine = '';
          }
        }
      }
      if (currentLine.trim()) lines.push(currentLine.trim());
    }
  }

  return lines
    .join('\n')
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function extractTextFromBytes(
  bytes: Uint8Array,
  fileName: string,
  mimeType?: string
): Promise<ExtractedDocumentResult> {
  const lowerName = (fileName || '').toLowerCase();
  const lowerMime = (mimeType || '').toLowerCase();

  if (
    lowerName.endsWith('.xlsx') ||
    lowerMime.includes('spreadsheetml')
  ) {
    const rows = await extractXlsxRows(bytes);
    const { questions, normalizedText } = convertSpreadsheetRowsToQuiz(rows);
    return {
      text: normalizedText,
      fileType: 'xlsx',
      preParsedQuestions: questions,
    };
  }

  if (lowerName.endsWith('.csv') || lowerMime.includes('text/csv')) {
    const rawCsv = bytesToUtf8(bytes);
    const rows = parseCsvRows(rawCsv);
    const { questions, normalizedText } = convertSpreadsheetRowsToQuiz(rows);
    return {
      text: normalizedText,
      fileType: 'csv',
      preParsedQuestions: questions,
    };
  }

  if (
    lowerName.endsWith('.docx') ||
    lowerMime.includes('wordprocessingml') ||
    lowerMime.includes('officedocument.wordprocessing')
  ) {
    const { text, extractedImages } = await extractDocxRich(bytes);
    return { text, fileType: 'docx', extractedImages };
  }

  if (lowerName.endsWith('.pdf') || lowerMime.includes('pdf')) {
    const text = extractPdfText(bytes);
    if (!text || text.length < 15) {
      return {
        text: '',
        fileType: 'pdf',
        warning:
          'File PDF này là ảnh scan hoặc font mã hóa đặc biệt. Hãy chuyển sang tab "AI Thông minh → Bóc đề nguyên văn" để Gemini đọc trực tiếp file PDF!',
      };
    }
    return { text, fileType: 'pdf' };
  }

  // Plain text (.txt / .md)
  return {
    text: bytesToUtf8(bytes).replace(/\r\n/g, '\n').trim(),
    fileType: 'txt',
  };
}

export async function readFileAsBase64(uri: string): Promise<string> {
  let bytes: Uint8Array;
  if (Platform.OS === 'web') {
    const resp = await fetch(uri);
    const buf = await resp.arrayBuffer();
    bytes = new Uint8Array(buf);
  } else {
    bytes = await new File(uri).bytes();
  }
  return bytesToBase64(bytes);
}

export async function extractTextFromDocument(
  uri: string,
  fileName: string,
  mimeType?: string
): Promise<ExtractedDocumentResult> {
  let bytes: Uint8Array;
  if (Platform.OS === 'web') {
    const resp = await fetch(uri);
    const buf = await resp.arrayBuffer();
    bytes = new Uint8Array(buf);
  } else {
    bytes = await new File(uri).bytes();
  }
  return extractTextFromBytes(bytes, fileName, mimeType);
}
