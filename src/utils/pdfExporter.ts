import { Platform, Share } from 'react-native';
import { Quiz, Subject } from '../types';

export interface PdfExportOptions {
  includeAnswers: boolean;
  includeExplanations: boolean;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderBalanceRowsHtml(rows: string[]): string {
  return rows
    .map(raw => {
      const indent = (raw.match(/^(\s*)/)?.[1].length || 0);
      const t = raw.trim();
      const idx = t.lastIndexOf(':');
      const label = idx > 0 ? t.slice(0, idx).trim() : t;
      const val = idx > 0 ? t.slice(idx + 1).trim() : '';
      const bold = indent <= 2;
      const padLeft = indent <= 2 ? 8 : indent <= 4 ? 18 : 26;
      return `<tr><td style="padding:4px 8px 4px ${padLeft}px;${bold ? 'font-weight:700;' : ''}">${escapeHtml(
        label
      )}</td><td style="padding:4px 8px;text-align:right;font-variant-numeric:tabular-nums;${
        bold ? 'font-weight:700;' : ''
      }${val.startsWith('(') ? 'color:#B91C1C;' : ''}">${escapeHtml(val)}</td></tr>`;
    })
    .join('');
}

function formatQuestionBodyHtml(raw: string): string {
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();
    const bsHeader = trimmed.match(/^\[((?:Bảng cân đối kế toán|Báo cáo tài chính)[^\]]*)\]$/i);

    if (bsHeader && i + 1 < lines.length && lines[i + 1].trim().startsWith('• TÀI SẢN')) {
      const title = bsHeader[1];
      const leftRows: string[] = [];
      const rightRows: string[] = [];
      let leftTotal = '';
      let rightTotal = '';
      let side: 'left' | 'right' = 'left';
      i++;

      while (i < lines.length) {
        const cur = lines[i];
        const curT = cur.trim();
        if (curT.startsWith('• TÀI SẢN')) {
          side = 'left';
          const m = curT.match(/\((?:Tổng[^:]*:\s*)([^)]+)\)/i);
          if (m) leftTotal = m[1].trim();
          i++;
          continue;
        }
        if (curT.startsWith('• NGUỒN VỐN')) {
          side = 'right';
          const m = curT.match(/\((?:Tổng[^:]*:\s*)([^)]+)\)/i);
          if (m) rightTotal = m[1].trim();
          i++;
          continue;
        }
        if (/^\s{2,}/.test(cur) && curT) {
          if (side === 'left') leftRows.push(cur);
          else rightRows.push(cur);
          i++;
          continue;
        }
        break;
      }

      out.push(`
        <div class="bs-wrap">
          <div class="bs-title">${escapeHtml(title)}</div>
          <div class="bs-grid">
            <table class="bs-table">
              <thead><tr><th>TÀI SẢN</th><th style="text-align:right">SỐ TIỀN</th></tr></thead>
              <tbody>${renderBalanceRowsHtml(leftRows)}</tbody>
              ${
                leftTotal
                  ? `<tfoot><tr><td>TỔNG CỘNG</td><td style="text-align:right">${escapeHtml(leftTotal)}</td></tr></tfoot>`
                  : ''
              }
            </table>
            <table class="bs-table">
              <thead><tr><th>NGUỒN VỐN</th><th style="text-align:right">SỐ TIỀN</th></tr></thead>
              <tbody>${renderBalanceRowsHtml(rightRows)}</tbody>
              ${
                rightTotal
                  ? `<tfoot><tr><td>TỔNG CỘNG</td><td style="text-align:right">${escapeHtml(rightTotal)}</td></tr></tfoot>`
                  : ''
              }
            </table>
          </div>
        </div>
      `);
      continue;
    }

    if (
      /^ĐV:\s*/i.test(trimmed) &&
      i + 1 < lines.length &&
      /^\[(?:Bảng cân đối kế toán|Báo cáo tài chính)/i.test(lines[i + 1].trim())
    ) {
      i++;
      continue;
    }

    if (trimmed) {
      const isReq = /^(?:Yêu cầu|Câu hỏi)\s*:/i.test(trimmed);
      out.push(
        isReq
          ? `<p class="req-line">${escapeHtml(trimmed)}</p>`
          : `<p class="q-line">${escapeHtml(trimmed)}</p>`
      );
    }
    i++;
  }

  return out.join('\n');
}

export function buildPrintableExamHtml(
  quiz: Quiz,
  subject: Subject | undefined,
  opts: PdfExportOptions
): string {
  const dateStr = new Date().toLocaleDateString('vi-VN');
  const subtitle = opts.includeAnswers
    ? 'Bản kèm đáp án & lời giải chi tiết'
    : 'Đề ôn tập tự làm (không kèm đáp án)';

  const questionsHtml = quiz.questions
    .map((q, idx) => {
      const bodyHtml = formatQuestionBodyHtml(q.content);
      const optsHtml =
        q.options && q.options.length > 0
          ? `<div class="opts">${q.options
              .map(o => {
                const isCorr = opts.includeAnswers && q.correctOptionId === o.id;
                return `<div class="opt ${isCorr ? 'opt-correct' : ''}"><span class="opt-id">${escapeHtml(
                  o.id
                )}.</span><span>${escapeHtml(o.text)}</span></div>`;
              })
              .join('')}</div>`
          : '';

      const explHtml =
        opts.includeAnswers && opts.includeExplanations && q.explanation
          ? `<div class="expl"><strong>Giải thích:</strong> ${escapeHtml(q.explanation)}</div>`
          : '';

      return `
        <article class="q-card">
          <div class="q-head">Câu ${idx + 1}${
        q.tags && q.tags.length > 0 ? ` <span class="q-tags">${escapeHtml(q.tags.map(t => `#${t}`).join(' '))}</span>` : ''
      }</div>
          <div class="q-body">${bodyHtml}</div>
          ${optsHtml}
          ${explHtml}
        </article>
      `;
    })
    .join('\n');

  const answerKeyTable =
    opts.includeAnswers && quiz.questions.some(q => q.correctOptionId)
      ? `
        <section class="key-sheet">
          <h2>Bảng đáp án nhanh</h2>
          <div class="key-grid">
            ${quiz.questions
              .map(
                (q, idx) =>
                  `<div class="key-cell"><strong>${idx + 1}.</strong> ${escapeHtml(
                    q.correctOptionId || '—'
                  )}</div>`
              )
              .join('')}
          </div>
        </section>
      `
      : '';

  return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>${escapeHtml(quiz.title)} — Quizzz</title>
<style>
  @page { size: A4; margin: 16mm 14mm; }
  * { box-sizing: border-box; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    color: #18181B;
    background: #FFFFFF;
    margin: 0;
    padding: 24px;
    line-height: 1.5;
    font-size: 13.5px;
  }
  .doc-wrap { max-width: 820px; margin: 0 auto; }
  .print-bar {
    display: flex; justify-content: flex-end; gap: 10px; margin-bottom: 18px;
  }
  .print-btn {
    background: #4E238C; color: #fff; border: none; border-radius: 10px;
    padding: 9px 18px; font-weight: 600; font-size: 13px; cursor: pointer;
  }
  .doc-header {
    border-bottom: 2px solid #18181B;
    padding-bottom: 12px;
    margin-bottom: 20px;
  }
  .doc-eyebrow {
    font-size: 11px; text-transform: uppercase; letter-spacing: 0.8px; color: #52525B; font-weight: 700;
  }
  h1 { margin: 4px 0 6px; font-size: 21px; letter-spacing: -0.3px; }
  .doc-meta { font-size: 12.5px; color: #52525B; display: flex; gap: 14px; flex-wrap: wrap; }
  .q-card {
    margin-bottom: 16px;
    padding-bottom: 14px;
    border-bottom: 1px solid #E4E4E7;
    page-break-inside: avoid;
  }
  .q-head { font-weight: 700; font-size: 13px; color: #4E238C; margin-bottom: 5px; }
  .q-tags { font-weight: 500; font-size: 11px; color: #71717A; margin-left: 6px; }
  .q-line { margin: 3px 0; }
  .req-line {
    margin: 7px 0 5px; padding: 6px 10px; background: #F4F4F5;
    border-left: 3px solid #4E238C; font-weight: 600;
  }
  .bs-wrap {
    margin: 8px 0; border: 1px solid #D4D4D8; border-radius: 6px; overflow: hidden;
  }
  .bs-title {
    padding: 5px 10px; font-weight: 700; font-size: 12px; background: #F4F4F5;
    border-bottom: 1px solid #D4D4D8;
  }
  .bs-grid { display: grid; grid-template-columns: 1fr 1fr; }
  .bs-table { width: 100%; border-collapse: collapse; font-size: 12px; }
  .bs-table:first-child { border-right: 1px solid #D4D4D8; }
  .bs-table th {
    text-align: left; padding: 5px 8px; background: #FAFAFA; border-bottom: 1px solid #D4D4D8; font-size: 11px;
  }
  .bs-table td { border-bottom: 1px solid #F4F4F5; }
  .bs-table tfoot td {
    padding: 6px 8px; font-weight: 700; background: #FAFAFA; border-top: 1px solid #D4D4D8;
  }
  .opts {
    display: grid; grid-template-columns: 1fr 1fr; gap: 6px 14px; margin-top: 8px;
  }
  .opt { display: flex; gap: 6px; padding: 4px 6px; border-radius: 6px; }
  .opt-id { font-weight: 700; color: #3F3F46; }
  .opt-correct { background: #DCFCE7; border: 1px solid #86EFAC; font-weight: 600; }
  .opt-correct .opt-id { color: #15803D; }
  .expl {
    margin-top: 8px; padding: 8px 10px; background: #F8FAFC; border: 1px solid #E2E8F0;
    border-radius: 6px; font-size: 12.5px; color: #334155;
  }
  .key-sheet { margin-top: 22px; page-break-before: auto; }
  .key-sheet h2 { font-size: 15px; margin-bottom: 10px; }
  .key-grid { display: grid; grid-template-columns: repeat(8, 1fr); gap: 6px; }
  .key-cell {
    border: 1px solid #E4E4E7; border-radius: 4px; padding: 4px 6px; text-align: center; font-size: 12px;
  }
  @media print {
    body { padding: 0; }
    .print-bar { display: none; }
  }
</style>
</head>
<body>
  <div class="doc-wrap">
    <div class="print-bar">
      <button class="print-btn" onclick="window.print()">In / Lưu thành PDF</button>
    </div>
    <header class="doc-header">
      <div class="doc-eyebrow">QUIZZZ · ${escapeHtml(subject?.name || 'BỘ ĐỀ ÔN THI')}</div>
      <h1>${escapeHtml(quiz.title)}</h1>
      <div class="doc-meta">
        <span>${quiz.questions.length} câu hỏi</span>
        <span>·</span>
        <span>Thời gian đề xuất: ${quiz.timeLimitMinutes} phút</span>
        <span>·</span>
        <span>${escapeHtml(subtitle)}</span>
        <span>·</span>
        <span>Ngày xuất: ${dateStr}</span>
      </div>
    </header>
    <main>${questionsHtml}</main>
    ${answerKeyTable}
  </div>
</body>
</html>`;
}

export async function exportQuizToPrintablePdf(
  quiz: Quiz,
  subject: Subject | undefined,
  opts: PdfExportOptions
): Promise<{ mode: 'print_window' | 'download_html' | 'native_share' }> {
  const html = buildPrintableExamHtml(quiz, subject, opts);

  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    const win = window.open('', '_blank', 'width=940,height=780');
    if (win) {
      win.document.open();
      win.document.write(html);
      win.document.close();
      win.focus();
      setTimeout(() => {
        try {
          win.print();
        } catch {
          // User can click the Print button in the opened tab
        }
      }, 320);
      return { mode: 'print_window' };
    }

    // Fallback if browser blocked popup: download printable HTML file
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${quiz.title.replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 60)}.html`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    return { mode: 'download_html' };
  }

  // Native iOS/Android fallback: clean plain-text exam export via system Share sheet
  const plainText = [
    `${subject?.name ? `[${subject.name}] ` : ''}${quiz.title}`,
    `${quiz.questions.length} câu hỏi · ${opts.includeAnswers ? 'Kèm đáp án' : 'Đề tự làm'}`,
    '',
    ...quiz.questions.map((q, idx) => {
      const optLines = q.options.map(o => `  ${o.id}. ${o.text}`).join('\n');
      const ansLine = opts.includeAnswers && q.correctOptionId ? `→ Đáp án: ${q.correctOptionId}` : '';
      const expLine =
        opts.includeAnswers && opts.includeExplanations && q.explanation
          ? `  Giải thích: ${q.explanation}`
          : '';
      return [`Câu ${idx + 1}: ${q.content}`, optLines, ansLine, expLine].filter(Boolean).join('\n');
    }),
  ].join('\n\n');

  await Share.share({
    title: quiz.title,
    message: plainText,
  });
  return { mode: 'native_share' };
}
