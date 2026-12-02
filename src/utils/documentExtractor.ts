import { Platform } from 'react-native';
import { File } from 'expo-file-system';
import JSZip from 'jszip';
import pako from 'pako';

export interface ExtractedDocumentResult {
  text: string;
  fileType: 'docx' | 'pdf' | 'txt';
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

/**
 * Extract plain text from a .docx file (ZIP containing word/document.xml).
 * Also detects red/highlighted/underlined multiple-choice options and prefixes `*`
 * so Quizzz's Smart Parser can auto-identify correct answers from Word exam banks.
 */
async function extractDocxText(bytes: Uint8Array): Promise<string> {
  const zip = await JSZip.loadAsync(bytes);
  const docFile = zip.file('word/document.xml');
  if (!docFile) {
    throw new Error('File Word (.docx) không hợp lệ hoặc bị hỏng.');
  }
  const xml = await docFile.async('string');

  const paragraphs: string[] = [];
  const pRegex = /<w:p(?:\s[^>]*)?>([\s\S]*?)<\/w:p>/g;
  let pMatch: RegExpExecArray | null;

  while ((pMatch = pRegex.exec(xml)) !== null) {
    const pContent = pMatch[1];
    let lineText = '';
    let hasAnswerStyle = false;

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

      // Detect highlighted, underlined, or red-colored text (common Vietnamese exam bank answer key style)
      const rPrMatch = rBody.match(/<w:rPr>([\s\S]*?)<\/w:rPr>/);
      if (rPrMatch) {
        const rPr = rPrMatch[1];
        const isHighlighted = /<w:highlight\b/i.test(rPr);
        const isUnderlined = /<w:u\b[^>]*w:val="(?!none)[^"]+"/i.test(rPr);
        const colorMatch = rPr.match(/<w:color\b[^>]*w:val="([0-9A-Fa-f]{6})"/i);
        const isReddish =
          colorMatch &&
          parseInt(colorMatch[1].slice(0, 2), 16) >= 170 &&
          parseInt(colorMatch[1].slice(2, 4), 16) <= 85 &&
          parseInt(colorMatch[1].slice(4, 6), 16) <= 85;
        if (isHighlighted || isUnderlined || isReddish) {
          hasAnswerStyle = true;
        }
      }

      const tRegex = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g;
      let tMatch: RegExpExecArray | null;
      while ((tMatch = tRegex.exec(rBody)) !== null) {
        lineText += decodeXmlEntities(tMatch[1]);
      }
    }

    const cleaned = lineText.replace(/\u00A0/g, ' ').trim();
    if (!cleaned) continue;

    // If paragraph starts with option letter (A. / B) / C.) and was marked with red/highlight/underline, prefix `*`
    if (hasAnswerStyle && /^[A-Da-d][\.\)]\s+/.test(cleaned) && !cleaned.startsWith('*')) {
      paragraphs.push(`*${cleaned}`);
    } else {
      paragraphs.push(cleaned);
    }
  }

  return paragraphs.join('\n');
}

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

  // Try 4-hex-digit (2-byte CID/UTF-16) lookup first if CMap has 4-char keys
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

  // Try 2-hex-digit lookup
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

  // Fallback UTF-16BE BOM or direct 16-bit / 8-bit decode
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

/**
 * Pure-JS offline PDF text extractor (supports FlateDecode + ToUnicode CMaps + Tj/TJ).
 * Works cleanly on both iOS/Android and Web without heavy native binaries.
 */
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
      const tokenRe = /\[([\s\S]*?)\]\s*TJ|\(([^()\\]*(?:\\.[^()\\]*)*)\)\s*Tj|<([0-9A-Fa-f\s]+)>\s*Tj|\b(?:T\*|TD|Td)\b/g;
      let m: RegExpExecArray | null;
      while ((m = tokenRe.exec(block)) !== null) {
        if (m[1] !== undefined) {
          // TJ array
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
    lowerName.endsWith('.docx') ||
    lowerMime.includes('wordprocessingml') ||
    lowerMime.includes('officedocument')
  ) {
    const text = await extractDocxText(bytes);
    return { text, fileType: 'docx' };
  }

  if (lowerName.endsWith('.pdf') || lowerMime.includes('pdf')) {
    const text = extractPdfText(bytes);
    if (!text || text.length < 15) {
      return {
        text: '',
        fileType: 'pdf',
        warning:
          'File PDF này có thể là ảnh scan hoặc font mã hóa đặc biệt. Hãy chuyển sang tab "Quét ảnh OCR" hoặc xuất sang Word (.docx) để đạt độ chính xác cao nhất.',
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
  const binary = bytesToLatin1(bytes);
  if (typeof btoa === 'function') {
    return btoa(binary);
  }
  // Fallback base64 encoder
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
