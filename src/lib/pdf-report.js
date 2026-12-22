/*
 * PDF report layout and Unicode font handling.
 * Kept separate from the astronomy calculations so the layout can be tested
 * with a real jsPDF document without a browser download.
 */

const FONT_FAMILY = 'PFIUnicode';
const PAGE = Object.freeze({ width: 210, height: 297, left: 18, right: 192, top: 61, bottom: 258 });
const SECTION_HEIGHT = 11;

function bytesToBase64(bytes) {
  let binary = '';
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  if (typeof globalThis.btoa !== 'function') throw new Error('Base64 encoder is unavailable.');
  return globalThis.btoa(binary);
}

async function readAsset(path, fetchImpl, required = true) {
  try {
    const response = await fetchImpl(path);
    if (!response?.ok) return required ? null : null;
    return new Uint8Array(await response.arrayBuffer());
  } catch (error) {
    if (required) throw new Error('Font Unicode PDF tidak dapat dimuat. Muat ulang aplikasi lalu coba lagi.');
    return null;
  }
}

function registerFonts(pdf, regular, bold) {
  if (!regular?.length || !bold?.length) throw new Error('Font Unicode PDF tidak tersedia.');
  pdf.addFileToVFS('DejaVuSans.ttf', bytesToBase64(regular));
  pdf.addFont('DejaVuSans.ttf', FONT_FAMILY, 'normal');
  pdf.addFileToVFS('DejaVuSans-Bold.ttf', bytesToBase64(bold));
  pdf.addFont('DejaVuSans-Bold.ttf', FONT_FAMILY, 'bold');
  pdf.setFont(FONT_FAMILY, 'normal');
}

function textWidth(pdf, text, fontSize) {
  return pdf.getStringUnitWidth(String(text), { fontSize }) * fontSize / pdf.internal.scaleFactor;
}

/**
 * Wrap using the active embedded font's metrics. Unlike the core Helvetica
 * metrics, this also handles ≥, −, °, prime marks, and long unbroken values.
 * Explicit newlines are retained and no characters are discarded.
 */
export function wrapPdfText(pdf, value, width, fontSize = pdf.getFontSize()) {
  const maxWidth = Math.max(0.01, Number(width) || 1);
  const measure = (text) => textWidth(pdf, text, fontSize);
  const lines = [];
  for (const paragraph of String(value ?? '').split(/\r?\n/)) {
    if (!paragraph.trim()) { lines.push(''); continue; }
    let line = '';
    for (const word of paragraph.trim().split(/\s+/).filter(Boolean)) {
      const candidate = line ? `${line} ${word}` : word;
      if (measure(candidate) <= maxWidth) { line = candidate; continue; }
      if (line) { lines.push(line); line = ''; }
      let piece = '';
      for (const character of word) {
        const next = piece + character;
        if (piece && measure(next) > maxWidth) { lines.push(piece); piece = character; }
        else piece = next;
      }
      line = piece;
    }
    lines.push(line);
  }
  return lines.length ? lines : [''];
}

function fittedLines(pdf, value, width, maxLines, startSize, minSize = 6) {
  let size = startSize;
  let lines = wrapPdfText(pdf, value, width, size);
  while (lines.length > maxLines && size > minSize) {
    size = Math.max(minSize, size - 0.5);
    lines = wrapPdfText(pdf, value, width, size);
  }
  return { lines, size };
}

function drawLines(pdf, lines, x, firstBaseline, lineHeight, color) {
  pdf.setTextColor(...color);
  lines.forEach((line, index) => {
    if (line) pdf.text(line, x, firstBaseline + index * lineHeight);
  });
}

function drawHeader(pdf, { title, lang, logoBytes, tagline: taglines }) {
  pdf.setFillColor(5, 22, 43); pdf.rect(0, 0, PAGE.width, 49, 'F');
  pdf.setFillColor(8, 58, 91); pdf.rect(0, 43, PAGE.width, 6, 'F');
  pdf.setFillColor(205, 157, 53); pdf.rect(0, 43, PAGE.width, 1.2, 'F');
  const x = logoBytes ? 58 : 18;
  const width = logoBytes ? 134 : 174;
  if (logoBytes) pdf.addImage(logoBytes, 'PNG', 14, 6, 36, 36, undefined, 'FAST');
  pdf.setFont(FONT_FAMILY, 'bold'); pdf.setFontSize(7.5); pdf.setTextColor(226, 184, 79);
  pdf.text('PLATFORM FALAK INDONESIA', x, 10);
  pdf.setFont(FONT_FAMILY, 'normal');
  const tagline = fittedLines(pdf, taglines?.[lang] || (lang === 'id' ? 'PRESISI DALAM HISAB, HARMONI DALAM UKHUWAH' : 'PRECISION IN HISAB, HARMONY IN UKHUWAH'), width, 1, 6.2, 5);
  pdf.setFontSize(tagline.size); pdf.setTextColor(139, 175, 205);
  pdf.text(tagline.lines[0] || '', x, 17);
  pdf.setFont(FONT_FAMILY, 'bold');
  const titleFit = fittedLines(pdf, title, width, 2, 20, 12);
  pdf.setFontSize(titleFit.size); pdf.setTextColor(255);
  titleFit.lines.forEach((line, index) => { if (line) pdf.text(line, x, 31 + index * (titleFit.size / pdf.internal.scaleFactor + 1.2)); });
  pdf.setFont(FONT_FAMILY, 'normal');
}

function drawFooter(pdf, page, totalPages, context) {
  const { lang, publisher, issuedText, reportId, verificationText, profileUrl } = context;
  pdf.setDrawColor(205, 157, 53); pdf.setLineWidth(.35); pdf.line(PAGE.left, 267, PAGE.right, 267);
  pdf.setFont(FONT_FAMILY, 'normal'); pdf.setFontSize(6.2); pdf.setTextColor(95, 105, 121);
  pdf.text(lang === 'id' ? 'DITERBITKAN OLEH' : 'PUBLISHED BY', PAGE.left, 272);
  pdf.text(lang === 'id' ? 'TANGGAL PENERBITAN' : 'PUBLICATION DATE', 132, 272);

  const publisherName = `${publisher?.name || (lang === 'id' ? 'Pengguna tidak masuk' : 'Signed-out user')} | ${publisher?.org || '—'}`;
  const verified = publisher?.verification === 'verified';
  const pageLabel = `${lang === 'id' ? 'Halaman' : 'Page'} ${page}/${totalPages}`;
  const makeLayout = (size) => {
    const lineHeight = size / pdf.internal.scaleFactor + .7;
    const left = [
      { text: publisherName, color: [24, 38, 61], bold: true },
      { text: verificationText, color: verified ? [35, 132, 92] : [156, 99, 72], bold: false },
      { text: profileUrl, color: [41, 122, 166], bold: false },
    ].map((block) => {
      pdf.setFont(FONT_FAMILY, block.bold ? 'bold' : 'normal');
      return { ...block, lines: wrapPdfText(pdf, block.text, 102, size) };
    });
    const right = [
      { text: issuedText, color: [24, 38, 61], bold: true },
      { text: `ID: ${reportId}`, color: [120, 120, 120], bold: false },
      { text: pageLabel, color: [95, 105, 121], bold: false },
    ].map((block) => {
      pdf.setFont(FONT_FAMILY, block.bold ? 'bold' : 'normal');
      return { ...block, lines: wrapPdfText(pdf, block.text, 60, size) };
    });
    const place = (blocks, gap) => {
      let cursor = 276, bottom = 0;
      const baselines = blocks.map((block) => {
        const baseline = cursor;
        bottom = baseline + (block.lines.length - 1) * lineHeight + size / pdf.internal.scaleFactor;
        cursor = baseline + block.lines.length * lineHeight + gap;
        return baseline;
      });
      return { baselines, bottom };
    };
    const leftPlace = place(left, 1), rightPlace = place(right, .8);
    return { size, lineHeight, left, right, leftPlace, rightPlace, bottom: Math.max(leftPlace.bottom, rightPlace.bottom) };
  };
  let layout = makeLayout(3);
  for (let size = 7; size >= 3; size -= .25) {
    const candidate = makeLayout(size);
    if (candidate.bottom <= 292.5) { layout = candidate; break; }
  }
  const drawBlock = (block, x, baseline, bold) => {
    pdf.setFont(FONT_FAMILY, bold ? 'bold' : 'normal'); pdf.setFontSize(layout.size);
    drawLines(pdf, block.lines, x, baseline, layout.lineHeight, block.color);
  };
  layout.left.forEach((block, index) => drawBlock(block, PAGE.left, layout.leftPlace.baselines[index], block.bold));
  layout.right.forEach((block, index) => drawBlock(block, 132, layout.rightPlace.baselines[index], block.bold));
}

/**
 * Build a complete A4 report. The caller saves the returned document; tests
 * can inspect output() without touching the DOM.
 */
export async function buildReportPdf({
  title, lang = 'id', sections, notes, layout = 'auto', publisher = null, tagline = null,
  issuedAt = new Date(), reportId = '', fetchImpl = globalThis.fetch,
  fontBytes = null, logoBytes = undefined,
}) {
  if (typeof fetchImpl !== 'function' && !fontBytes) throw new Error('Fetch is unavailable.');
  const { jsPDF } = await import('jspdf');
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  const fonts = fontBytes || {
    regular: await readAsset('/fonts/DejaVuSans.ttf', fetchImpl),
    bold: await readAsset('/fonts/DejaVuSans-Bold.ttf', fetchImpl),
  };
  registerFonts(pdf, fonts.regular, fonts.bold);
  if (logoBytes === undefined) logoBytes = await readAsset('/images/pfi-brand.png', fetchImpl, false);
  const header = () => drawHeader(pdf, { title, lang, logoBytes, tagline });
  header();

  const twoColumn = layout === 'two-column';
  const columns = twoColumn
    ? [{ x: PAGE.left, width: 84 }, { x: 108, width: 84 }]
    : [{ x: PAGE.left, width: 174 }];
  const fontSize = twoColumn ? 7.1 : 9.2;
  const lineHeight = twoColumn ? 3.25 : 4.25;
  const labelWidth = twoColumn ? 30 : 58;
  let column = 0;
  let y = PAGE.top;

  const currentColumn = () => columns[column];
  const advance = () => {
    if (column < columns.length - 1) { column += 1; y = PAGE.top; return; }
    pdf.addPage(); header(); column = 0; y = PAGE.top;
  };
  const sectionHeader = (section, continued = false) => {
    const col = currentColumn();
    pdf.setFillColor(235, 241, 246); pdf.roundedRect(col.x, y - 4.5, col.width, 8, 1.5, 1.5, 'F');
    pdf.setFont(FONT_FAMILY, 'bold'); pdf.setFontSize(twoColumn ? 6.7 : 7.5); pdf.setTextColor(30, 70, 101);
    const heading = `${section.title.toUpperCase()}${continued ? ` (${lang === 'id' ? 'LANJUTAN' : 'CONTINUED'})` : ''}`;
    const lines = wrapPdfText(pdf, heading, col.width - 6, twoColumn ? 6.7 : 7.5);
    // Section titles are short in the report schema. If a caller supplies a
    // long one, retain every line and move the content down rather than clip.
    const usedHeight = Math.max(SECTION_HEIGHT, lines.length * (twoColumn ? 3 : 3.5) + 5);
    lines.forEach((line, index) => { if (line) pdf.text(line, col.x + 3, y + .8 + index * (twoColumn ? 3 : 3.5)); });
    pdf.setFont(FONT_FAMILY, 'normal'); y += usedHeight;
  };
  const ensureSectionStart = (section) => {
    if (y + SECTION_HEIGHT + 8 > PAGE.bottom) advance();
    sectionHeader(section);
  };
  const measureRow = (row, col) => {
    pdf.setFont(FONT_FAMILY, 'normal'); pdf.setFontSize(fontSize);
    const labelLines = wrapPdfText(pdf, String(row[0] ?? ''), labelWidth - 2, fontSize);
    const valueLines = wrapPdfText(pdf, String(row[1] ?? '').replaceAll('·', ' | '), col.width - labelWidth - 2, fontSize);
    const count = Math.max(1, labelLines.length, valueLines.length);
    return { labelLines, valueLines, count, height: Math.max(twoColumn ? 6.5 : 9, count * lineHeight + (twoColumn ? 2 : 2.8)) };
  };
  const drawRowLine = (row, index, col, baseline) => {
    if (row.labelLines[index]) {
      pdf.setFont(FONT_FAMILY, 'normal'); pdf.setFontSize(fontSize); pdf.setTextColor(95, 105, 121);
      pdf.text(row.labelLines[index], col.x, baseline);
    }
    if (row.valueLines[index]) {
      pdf.setFont(FONT_FAMILY, 'normal'); pdf.setFontSize(fontSize); pdf.setTextColor(24, 38, 61);
      pdf.text(row.valueLines[index], col.x + labelWidth + 2, baseline);
    }
  };
  const separator = (col) => {
    pdf.setDrawColor(228, 232, 237); pdf.line(col.x, y - 1, col.x + col.width, y - 1);
  };
  const drawWholeRow = (row, col) => {
    const baseline = y + fontSize / pdf.internal.scaleFactor;
    for (let index = 0; index < row.count; index += 1) drawRowLine(row, index, col, baseline + index * lineHeight);
    y += row.height; separator(col);
  };
  const drawSplitRow = (row, section) => {
    let index = 0;
    while (index < row.count) {
      const col = currentColumn();
      if (y + lineHeight + 1 > PAGE.bottom) {
        separator(col); advance(); sectionHeader(section, true);
      }
      const activeColumn = currentColumn();
      drawRowLine(row, index, activeColumn, y + fontSize / pdf.internal.scaleFactor);
      y += lineHeight; index += 1;
    }
    if (y + 1 <= PAGE.bottom) separator(currentColumn());
  };

  for (const section of sections) {
    ensureSectionStart(section);
    for (const row of section.rows) {
      const col = currentColumn();
      const measured = measureRow(row, col);
      const fullHeight = PAGE.bottom - PAGE.top - SECTION_HEIGHT;
      if (y + measured.height <= PAGE.bottom) {
        drawWholeRow(measured, col);
      } else if (measured.height <= fullHeight) {
        advance(); sectionHeader(section, true);
        drawWholeRow(measureRow(row, currentColumn()), currentColumn());
      } else {
        drawSplitRow(measured, section);
      }
      y += twoColumn ? 1.5 : 2.5;
    }
    y += 2;
  }

  // Notes are content too: wrap and paginate them instead of placing a fixed
  // block that can collide with the footer or run beyond the right margin.
  const noteSize = twoColumn ? 6.8 : 8;
  const noteLineHeight = twoColumn ? 3.2 : 3.8;
  const noteLines = wrapPdfText(pdf, notes, currentColumn().width, noteSize);
  pdf.setFont(FONT_FAMILY, 'normal'); pdf.setFontSize(noteSize);
  let noteIndex = 0;
  while (noteIndex < noteLines.length) {
    if (y + noteLineHeight + 2 > PAGE.bottom) { advance(); }
    const col = currentColumn();
    const line = noteLines[noteIndex];
    if (line) { pdf.setTextColor(75, 89, 108); pdf.text(line, col.x, y + noteSize / pdf.internal.scaleFactor); }
    y += noteLineHeight; noteIndex += 1;
  }

  const issued = issuedAt instanceof Date ? issuedAt : new Date(issuedAt);
  const issuedText = Number.isFinite(issued.getTime()) ? issued.toLocaleDateString(lang === 'en' ? 'en-GB' : 'id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '—';
  const verified = publisher?.verification === 'verified';
  const verificationText = verified ? (lang === 'id' ? 'Terverifikasi PFI' : 'PFI verified') : (lang === 'id' ? 'Belum terverifikasi' : 'Not verified');
  const profileUrl = publisher?.id ? 'https://pfi.cgs.my.id/profil' : 'https://pfi.cgs.my.id/';
  const totalPages = pdf.getNumberOfPages();
  for (let page = 1; page <= totalPages; page += 1) {
    pdf.setPage(page);
    drawFooter(pdf, page, totalPages, { lang, publisher, issuedText, reportId, verificationText, profileUrl });
  }
  return pdf;
}
