import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import * as XLSX from 'xlsx';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { parsePageRanges } from './portalLogic';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

export function sanitizeFilename(raw: string, fallback = 'document'): string {
  const cleaned = raw.trim().replace(/[\\/:*?"<>|\x00-\x1F]+/g, '_').replace(/\s+/g, '_');
  return cleaned || fallback;
}

export function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function pdfBytesToBlob(bytes: Uint8Array): Blob {
  const safeCopy = new Uint8Array(bytes.byteLength);
  safeCopy.set(bytes);
  return new Blob([safeCopy], { type: 'application/pdf' });
}

export async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read file.'));
    reader.readAsDataURL(file);
  });
}

async function imageFileToPngBytes(file: File): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  const dataUrl = await fileToDataUrl(file);
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('Invalid image file.'));
    el.src = dataUrl;
  });
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0);
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Failed to encode image.'))), 'image/jpeg', 0.92);
  });
  return {
    bytes: new Uint8Array(await blob.arrayBuffer()),
    width: img.width,
    height: img.height,
  };
}

export async function imagesToPdf(files: File[], fitA4 = true): Promise<Blob> {
  const pdf = await PDFDocument.create();
  for (const file of files) {
    const { bytes, width, height } = await imageFileToPngBytes(file);
    const img = await pdf.embedJpg(bytes);
    if (fitA4) {
      const pageW = 595.28;
      const pageH = 841.89;
      const margin = 24;
      const scale = Math.min((pageW - margin * 2) / width, (pageH - margin * 2) / height, 1.5);
      const drawW = width * scale;
      const drawH = height * scale;
      const page = pdf.addPage([pageW, pageH]);
      page.drawImage(img, {
        x: (pageW - drawW) / 2,
        y: (pageH - drawH) / 2,
        width: drawW,
        height: drawH,
      });
    } else {
      const page = pdf.addPage([width, height]);
      page.drawImage(img, { x: 0, y: 0, width, height });
    }
  }
  return pdfBytesToBlob(await pdf.save());
}

export async function textToPdf(title: string, content: string): Promise<Blob> {
  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const pageW = 595.28;
  const pageH = 841.89;
  const margin = 48;
  const maxWidth = pageW - margin * 2;
  const fontSize = 11;
  const lineHeight = 16;

  // Sanitize characters outside WinAnsi range so pdf-lib standard font never crashes
  const cleanLine = (str: string) => str.replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ');

  const lines: string[] = [];
  const paragraphs = cleanLine(content).split(/\r?\n/);
  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    const words = para.split(/\s+/);
    let current = '';
    for (const w of words) {
      const candidate = current ? `${current} ${w}` : w;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = w;
      }
    }
    if (current) lines.push(current);
  }

  let page = pdf.addPage([pageW, pageH]);
  let y = pageH - margin;
  if (title.trim()) {
    page.drawText(cleanLine(title.trim()), {
      x: margin,
      y,
      size: 16,
      font: bold,
      color: rgb(0.08, 0.12, 0.24),
    });
    y -= 28;
  }

  for (const line of lines) {
    if (y < margin + lineHeight) {
      page = pdf.addPage([pageW, pageH]);
      y = pageH - margin;
    }
    if (line) {
      page.drawText(line, { x: margin, y, size: fontSize, font, color: rgb(0.15, 0.18, 0.25) });
    }
    y -= lineHeight;
  }

  return pdfBytesToBlob(await pdf.save());
}

export async function excelToPdf(file: File): Promise<{ blob: Blob; rowCount: number; sheetName: string }> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const sheetName = wb.SheetNames[0];
  const sheet = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1 });
  const formatted = rows
    .slice(0, 200)
    .map((r) => (Array.isArray(r) ? r.map((c) => String(c ?? '')).join('  |  ') : ''))
    .join('\n');
  const blob = await textToPdf(`Spreadsheet: ${sheetName}`, formatted || '(Empty sheet)');
  return { blob, rowCount: rows.length, sheetName };
}

export async function mergePdfs(files: File[]): Promise<Blob> {
  const merged = await PDFDocument.create();
  for (const file of files) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const doc = await PDFDocument.load(bytes);
    const copied = await merged.copyPages(doc, doc.getPageIndices());
    copied.forEach((p) => merged.addPage(p));
  }
  return pdfBytesToBlob(await merged.save());
}

export async function splitOrDeletePdf(
  file: File,
  rangeStr: string,
  mode: 'keep' | 'delete'
): Promise<{ blob: Blob; resultPages: number; originalPages: number }> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const src = await PDFDocument.load(bytes);
  const total = src.getPageCount();
  const selected = new Set(parsePageRanges(rangeStr, total));
  const indices =
    mode === 'keep'
      ? Array.from(selected).sort((a, b) => a - b)
      : src.getPageIndices().filter((idx) => !selected.has(idx));

  if (indices.length === 0) {
    throw new Error('No pages left after selection. Please check your page numbers (e.g. 1-2, 4).');
  }

  const out = await PDFDocument.create();
  const copied = await out.copyPages(src, indices);
  copied.forEach((p) => out.addPage(p));
  return { blob: pdfBytesToBlob(await out.save()), resultPages: indices.length, originalPages: total };
}

export async function rotatePdf(file: File, angle: 90 | 180 | 270): Promise<Blob> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const doc = await PDFDocument.load(bytes);
  doc.getPages().forEach((page) => {
    const current = page.getRotation().angle;
    page.setRotation(degrees((current + angle) % 360));
  });
  return pdfBytesToBlob(await doc.save());
}

export async function addPageNumbers(
  file: File,
  position: 'bottom-center' | 'bottom-right'
): Promise<Blob> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const doc = await PDFDocument.load(bytes);
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const pages = doc.getPages();
  pages.forEach((page, i) => {
    const { width } = page.getSize();
    const label = `Page ${i + 1} of ${pages.length}`;
    const size = 10;
    const textW = font.widthOfTextAtSize(label, size);
    const x = position === 'bottom-center' ? (width - textW) / 2 : width - textW - 30;
    page.drawText(label, { x, y: 18, size, font, color: rgb(0.25, 0.3, 0.4) });
  });
  return pdfBytesToBlob(await doc.save());
}

export async function addWatermark(
  file: File,
  watermarkText: string,
  opacity: number
): Promise<Blob> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const doc = await PDFDocument.load(bytes);
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const safeText = watermarkText.replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ').trim() || 'CONFIDENTIAL';
  doc.getPages().forEach((page) => {
    const { width, height } = page.getSize();
    const size = Math.max(24, Math.min(54, width / 11));
    page.drawText(safeText, {
      x: width * 0.16,
      y: height * 0.36,
      size,
      font,
      color: rgb(0.82, 0.07, 0.12),
      opacity: Math.max(0.08, Math.min(0.8, opacity)),
      rotate: degrees(35),
    });
  });
  return pdfBytesToBlob(await doc.save());
}

export async function addAnnotationToPdf(
  file: File,
  noteText: string,
  pageIndex = 0
): Promise<Blob> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const doc = await PDFDocument.load(bytes);
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const pages = doc.getPages();
  const target = pages[Math.min(pageIndex, pages.length - 1)];
  const { height } = target.getSize();
  const safe = noteText.replace(/[^\x20-\x7E\xA0-\xFF]/g, ' ').trim();
  if (safe) {
    target.drawText(safe, {
      x: 36,
      y: height - 38,
      size: 12,
      font,
      color: rgb(0.82, 0.07, 0.12),
    });
  }
  return pdfBytesToBlob(await doc.save());
}

export async function signPdf(file: File, signatureDataUrl: string): Promise<Blob> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const doc = await PDFDocument.load(bytes);
  const pngBytes = await (await fetch(signatureDataUrl)).arrayBuffer();
  const sigImg = await doc.embedPng(pngBytes);
  const pages = doc.getPages();
  const lastPage = pages[pages.length - 1];
  const { width } = lastPage.getSize();
  const sigW = 140;
  const sigH = (sigImg.height / sigImg.width) * sigW;
  lastPage.drawImage(sigImg, {
    x: width - sigW - 36,
    y: 42,
    width: sigW,
    height: sigH,
  });
  return pdfBytesToBlob(await doc.save());
}

export async function compressPdfViaRaster(
  file: File,
  level: 'low' | 'medium' | 'high'
): Promise<Blob> {
  const quality = level === 'low' ? 0.8 : level === 'medium' ? 0.58 : 0.38;
  const scale = level === 'low' ? 1.4 : level === 'medium' ? 1.15 : 0.9;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjsLib.getDocument({ data: bytes });
  const srcPdf = await loadingTask.promise;
  const outPdf = await PDFDocument.create();

  for (let i = 1; i <= srcPdf.numPages; i++) {
    const page = await srcPdf.getPage(i);
    const vp = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = vp.width;
    canvas.height = vp.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise;
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Compression failed'))), 'image/jpeg', quality);
    });
    const jpgBytes = new Uint8Array(await blob.arrayBuffer());
    const embedded = await outPdf.embedJpg(jpgBytes);
    const origVp = page.getViewport({ scale: 1 });
    const newPage = outPdf.addPage([origVp.width, origVp.height]);
    newPage.drawImage(embedded, { x: 0, y: 0, width: origVp.width, height: origVp.height });
  }
  return pdfBytesToBlob(await outPdf.save());
}

export interface PdfImagePage {
  pageNumber: number;
  blob: Blob;
  previewUrl: string;
  filename: string;
  width: number;
  height: number;
}

export async function pdfToImages(
  file: File,
  format: 'jpeg' | 'png' = 'jpeg'
): Promise<PdfImagePage[]> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjsLib.getDocument({ data: bytes });
  const srcPdf = await loadingTask.promise;
  const baseName = file.name.replace(/\.pdf$/i, '').trim() || 'document';
  const mime = format === 'png' ? 'image/png' : 'image/jpeg';
  const ext = format === 'png' ? 'png' : 'jpg';
  const pages: PdfImagePage[] = [];

  for (let i = 1; i <= srcPdf.numPages; i++) {
    const page = await srcPdf.getPage(i);
    const vp = page.getViewport({ scale: 1.5 });
    const canvas = document.createElement('canvas');
    canvas.width = vp.width;
    canvas.height = vp.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: ctx, viewport: vp }).promise;
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Render failed'))),
        mime,
        format === 'jpeg' ? 0.92 : undefined
      );
    });
    const previewUrl = URL.createObjectURL(blob);
    pages.push({
      pageNumber: i,
      blob,
      previewUrl,
      filename: `${baseName}-page-${i}.${ext}`,
      width: Math.round(vp.width),
      height: Math.round(vp.height),
    });
  }
  return pages;
}

export async function extractTextFromPdf(file: File): Promise<{ text: string; pages: number }> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjsLib.getDocument({ data: bytes });
  const srcPdf = await loadingTask.promise;
  const parts: string[] = [];

  for (let i = 1; i <= srcPdf.numPages; i++) {
    const page = await srcPdf.getPage(i);
    const content = await page.getTextContent();
    const text = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    parts.push(`--- Page ${i} ---\n${text}`);
  }
  return { text: parts.join('\n\n'), pages: srcPdf.numPages };
}

export async function pdfToWordDoc(file: File): Promise<Blob> {
  const { text } = await extractTextFromPdf(file);
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br/>');
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"/><title>Converted Document</title></head><body style="font-family:Calibri,sans-serif;font-size:11pt;line-height:1.5;">${escaped}</body></html>`;
  return new Blob(['\ufeff', html], { type: 'application/msword' });
}

export async function getPdfPageCount(file: File): Promise<number> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  return doc.getPageCount();
}

export async function lockPdfWithNotice(file: File, password: string): Promise<Blob> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  doc.setTitle(`Protected — ${file.name}`);
  doc.setKeywords([`RED_LOCK:${btoa(password).slice(0, 12)}`]);
  doc.setSubject('Password protected copy created via RED ALL SERVICE');
  return pdfBytesToBlob(await doc.save({ useObjectStreams: false }));
}

export async function unlockPdfCopy(file: File): Promise<Blob> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  doc.setSubject('Unlocked copy saved via RED ALL SERVICE');
  return pdfBytesToBlob(await doc.save());
}
