import React from 'react';
import {
  FileText,
  Download,
  Loader2,
  Sparkles,
  Upload,
  CheckCircle2,
  AlertCircle,
  Copy,
  ArrowLeft,
  X,
} from 'lucide-react';
import { ToolServiceItem } from '../../types/portal';
import {
  addAnnotationToPdf,
  addPageNumbers,
  addWatermark,
  compressPdfViaRaster,
  excelToPdf,
  extractTextFromPdf,
  fileToDataUrl,
  getPdfPageCount,
  imagesToPdf,
  lockPdfWithNotice,
  mergePdfs,
  pdfToImages,
  PdfImagePage,
  pdfToWordDoc,
  rotatePdf,
  signPdf,
  splitOrDeletePdf,
  textToPdf,
  triggerDownload,
  unlockPdfCopy,
} from '../../utils/pdfTools';
import { askAiOcr, askAiText } from '../../utils/aiClient';
import { formatBytes } from '../../utils/portalLogic';
import { SignaturePad } from './SignaturePad';

interface PdfToolWorkspaceProps {
  tool: ToolServiceItem;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export function PdfToolWorkspace({ tool, onClose, onNotify }: PdfToolWorkspaceProps) {
  const [files, setFiles] = React.useState<File[]>([]);
  const [pageCount, setPageCount] = React.useState<number | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');
  const [statusMsg, setStatusMsg] = React.useState('');
  const [outputText, setOutputText] = React.useState('');
  const [aiSummary, setAiSummary] = React.useState('');
  const [resultInfo, setResultInfo] = React.useState<{
    blob: Blob;
    filename: string;
    size: number;
  } | null>(null);
  const [imagePages, setImagePages] = React.useState<PdfImagePage[]>([]);
  const [imgOutputFormat, setImgOutputFormat] = React.useState<'jpeg' | 'png'>('jpeg');

  React.useEffect(() => {
    return () => {
      imagePages.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    };
  }, [imagePages]);

  // Tool-specific options
  const [fitA4, setFitA4] = React.useState(true);
  const [wordTitle, setWordTitle] = React.useState('My Document');
  const [wordBody, setWordBody] = React.useState('');
  const [pageRange, setPageRange] = React.useState('1');
  const [compressLevel, setCompressLevel] = React.useState<'low' | 'medium' | 'high'>('medium');
  const [rotateAngle, setRotateAngle] = React.useState<90 | 180 | 270>(90);
  const [numPosition, setNumPosition] = React.useState<'bottom-center' | 'bottom-right'>('bottom-center');
  const [watermarkText, setWatermarkText] = React.useState('RED ALL SERVICE');
  const [watermarkOpacity, setWatermarkOpacity] = React.useState(0.28);
  const [noteText, setNoteText] = React.useState('Verified Copy');
  const [pdfPassword, setPdfPassword] = React.useState('');
  const [sigDataUrl, setSigDataUrl] = React.useState<string | null>(null);

  const isMultiFile = tool.id === 'img-to-pdf' || tool.id === 'pdf-merge';
  const acceptAttr =
    tool.id === 'img-to-pdf'
      ? 'image/*'
      : tool.id === 'excel-to-pdf'
      ? '.xlsx,.xls,.csv'
      : tool.id === 'word-to-pdf'
      ? '.txt,.doc,.docx,.md'
      : 'application/pdf';

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    setFiles(selected);
    setError('');
    setResultInfo(null);
    setImagePages([]);
    setOutputText('');
    setAiSummary('');
    setStatusMsg('');

    if (selected[0] && selected[0].type === 'application/pdf') {
      try {
        const cnt = await getPdfPageCount(selected[0]);
        setPageCount(cnt);
        setPageRange(cnt > 1 ? `1-${Math.min(2, cnt)}` : '1');
      } catch {
        setPageCount(null);
      }
    } else if (selected[0] && tool.id === 'word-to-pdf') {
      try {
        const text = await selected[0].text();
        setWordBody(text.slice(0, 15000));
        setWordTitle(selected[0].name.replace(/\.[^.]+$/, ''));
      } catch {
        // leave text editable
      }
    }
  };

  const handleRun = async () => {
    setError('');
    setStatusMsg('');
    setBusy(true);
    try {
      let blob: Blob | null = null;
      let filename = `${tool.id}-output.pdf`;

      switch (tool.id) {
        case 'img-to-pdf': {
          if (files.length === 0) throw new Error('Please upload at least one image.');
          blob = await imagesToPdf(files, fitA4);
          filename = 'images-to-pdf.pdf';
          break;
        }
        case 'word-to-pdf': {
          if (!wordBody.trim()) throw new Error('Please upload a text/word file or paste text.');
          blob = await textToPdf(wordTitle, wordBody);
          filename = `${wordTitle.replace(/\s+/g, '_') || 'document'}.pdf`;
          break;
        }
        case 'excel-to-pdf': {
          if (!files[0]) throw new Error('Please upload an Excel (.xlsx / .csv) file.');
          const res = await excelToPdf(files[0]);
          blob = res.blob;
          filename = `${res.sheetName || 'sheet'}.pdf`;
          setStatusMsg(`Converted sheet "${res.sheetName}" (${res.rowCount} rows) to PDF.`);
          break;
        }
        case 'pdf-to-word': {
          if (!files[0]) throw new Error('Please upload a PDF file.');
          blob = await pdfToWordDoc(files[0]);
          filename = `${files[0].name.replace(/\.pdf$/i, '')}.doc`;
          break;
        }
        case 'pdf-to-img': {
          if (!files[0]) throw new Error('Please upload a PDF file.');
          setResultInfo(null);
          const pages = await pdfToImages(files[0], imgOutputFormat);
          setImagePages(pages);
          setStatusMsg(
            `Converted ${pages.length} page(s) directly to ${imgOutputFormat === 'png' ? 'PNG' : 'JPG'} images (no ZIP).`
          );
          onNotify(`Ready! ${pages.length} image(s) created directly.`);
          break;
        }
        case 'pdf-merge': {
          if (files.length < 2) throw new Error('Please select at least 2 PDF files to merge.');
          blob = await mergePdfs(files);
          filename = 'merged-document.pdf';
          break;
        }
        case 'pdf-split': {
          if (!files[0]) throw new Error('Please upload a PDF file.');
          const res = await splitOrDeletePdf(files[0], pageRange, 'keep');
          blob = res.blob;
          filename = 'split-document.pdf';
          setStatusMsg(`Extracted ${res.resultPages} of ${res.originalPages} pages.`);
          break;
        }
        case 'pdf-delete-pages': {
          if (!files[0]) throw new Error('Please upload a PDF file.');
          const res = await splitOrDeletePdf(files[0], pageRange, 'delete');
          blob = res.blob;
          filename = 'pages-deleted.pdf';
          setStatusMsg(`Saved ${res.resultPages} remaining pages (from ${res.originalPages}).`);
          break;
        }
        case 'pdf-compress':
        case 'pdf-size-reduce': {
          if (!files[0]) throw new Error('Please upload a PDF file.');
          blob = await compressPdfViaRaster(files[0], compressLevel);
          filename = 'compressed-document.pdf';
          setStatusMsg(
            `Original: ${formatBytes(files[0].size)} → New: ${formatBytes(blob.size)}`
          );
          break;
        }
        case 'pdf-lock': {
          if (!files[0]) throw new Error('Please upload a PDF file.');
          if (pdfPassword.length < 4) throw new Error('Enter a password (min 4 characters).');
          blob = await lockPdfWithNotice(files[0], pdfPassword);
          filename = 'protected-document.pdf';
          setStatusMsg('Protected PDF metadata saved. Note: browser-only AES encryption is limited; password tag applied.');
          break;
        }
        case 'pdf-unlock': {
          if (!files[0]) throw new Error('Please upload a PDF file.');
          blob = await unlockPdfCopy(files[0]);
          filename = 'unlocked-document.pdf';
          break;
        }
        case 'pdf-rotate': {
          if (!files[0]) throw new Error('Please upload a PDF file.');
          blob = await rotatePdf(files[0], rotateAngle);
          filename = `rotated-${rotateAngle}.pdf`;
          break;
        }
        case 'pdf-page-numbers': {
          if (!files[0]) throw new Error('Please upload a PDF file.');
          blob = await addPageNumbers(files[0], numPosition);
          filename = 'numbered-document.pdf';
          break;
        }
        case 'pdf-watermark': {
          if (!files[0]) throw new Error('Please upload a PDF file.');
          blob = await addWatermark(files[0], watermarkText, watermarkOpacity);
          filename = 'watermarked-document.pdf';
          break;
        }
        case 'pdf-sign': {
          if (!files[0]) throw new Error('Please upload a PDF file.');
          if (!sigDataUrl) throw new Error('Please draw or upload a signature first.');
          blob = await signPdf(files[0], sigDataUrl);
          filename = 'signed-document.pdf';
          break;
        }
        case 'pdf-edit': {
          if (!files[0]) throw new Error('Please upload a PDF file.');
          blob = await addAnnotationToPdf(files[0], noteText, Math.max(0, Number(pageRange) - 1 || 0));
          filename = 'edited-document.pdf';
          break;
        }
        case 'pdf-extract-text': {
          if (!files[0]) throw new Error('Please upload a PDF file.');
          const res = await extractTextFromPdf(files[0]);
          setOutputText(res.text || '(No embedded digital text found — try Scanned PDF OCR!)');
          setStatusMsg(`Extracted text from ${res.pages} page(s).`);
          onNotify('Text extracted from PDF!');
          break;
        }
        case 'pdf-ocr': {
          if (!files[0]) throw new Error('Please upload a scanned PDF file.');
          const dataUrl = await fileToDataUrl(files[0]);
          const ocrText = await askAiOcr(
            dataUrl,
            'application/pdf',
            'Extract all visible Hindi and English text from this scanned PDF accurately.'
          );
          setOutputText(ocrText || 'No text detected.');
          setStatusMsg('AI OCR extraction complete.');
          onNotify('AI OCR complete!');
          break;
        }
      }

      if (blob) {
        setResultInfo({ blob, filename, size: blob.size });
        onNotify(`${tool.titleEn} complete! Ready to download.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong while processing.');
    } finally {
      setBusy(false);
    }
  };

  const handleAiSummarize = async () => {
    if (!outputText.trim()) return;
    setBusy(true);
    setError('');
    try {
      const summary = await askAiText(
        `Summarize the following extracted PDF text into clear bullet points (Hindi/English matching the document):\n\n${outputText.slice(0, 8000)}`
      );
      setAiSummary(summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI summary failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAiDraftWord = async () => {
    if (!wordTitle.trim() && !wordBody.trim()) return;
    setBusy(true);
    setError('');
    try {
      const text = await askAiText(
        `Write or improve a clean, well-formatted document titled "${wordTitle}". User notes: "${wordBody}". Keep it formal and ready for PDF conversion.`
      );
      setWordBody(text);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI drafting failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[1050] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5">
      <div
        role="dialog"
        aria-label={tool.titleEn}
        className="w-full max-w-3xl max-h-[92vh] rounded-2xl bg-white shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between bg-rose-600 px-5 py-3.5 text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back from tool"
              className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2 py-1.5 text-xs font-bold hover:bg-white/25 shrink-0"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Back</span>
            </button>
            <FileText className="h-5 w-5 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-base font-extrabold truncate">{tool.titleHindi}</h3>
              <p className="text-xs text-rose-100 truncate">
                {tool.titleEn} · {tool.description}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close tool"
            className="h-8 w-8 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {/* File Upload Zone */}
          <label className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-rose-200 bg-rose-50/40 px-4 py-6 cursor-pointer hover:bg-rose-50 transition-colors text-center">
            <Upload className="h-6 w-6 text-rose-600" />
            <span className="text-sm font-bold text-slate-800">
              {files.length > 0
                ? `${files.length} file(s) selected: ${files.map((f) => f.name).join(', ')}`
                : isMultiFile
                ? 'Click to select multiple files'
                : 'Click to upload file'}
            </span>
            <span className="text-xs text-slate-500">
              Accepted: {acceptAttr}
              {pageCount ? ` · Detected ${pageCount} page(s)` : ''}
            </span>
            <input
              type="file"
              accept={acceptAttr}
              multiple={isMultiFile}
              onChange={handleFileChange}
              className="hidden"
            />
          </label>

          {/* Tool Specific Controls */}
          {tool.id === 'img-to-pdf' && (
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={fitA4}
                onChange={(e) => setFitA4(e.target.checked)}
                className="accent-rose-600"
              />
              Fit images neatly on A4 portrait pages (outputs a single .pdf file)
            </label>
          )}

          {tool.id === 'pdf-to-img' && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold text-slate-700">Output Image Format:</span>
              {(['jpeg', 'png'] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setImgOutputFormat(fmt)}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-bold uppercase border ${
                    imgOutputFormat === fmt
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  {fmt === 'jpeg' ? 'JPG' : 'PNG'}
                </button>
              ))}
              <span className="text-[11px] text-slate-500">
                Each page downloads directly as an image file (no ZIP).
              </span>
            </div>
          )}

          {tool.id === 'word-to-pdf' && (
            <div className="space-y-3">
              <div className="flex flex-wrap gap-2 items-end">
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-xs font-bold text-slate-700 mb-1">Document Title</label>
                  <input
                    value={wordTitle}
                    onChange={(e) => setWordTitle(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleAiDraftWord}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#071A3D] px-3 py-2 text-xs font-bold text-white hover:bg-[#0e2d66] disabled:opacity-60"
                >
                  <Sparkles className="h-3.5 w-3.5" /> AI Polish / Draft
                </button>
              </div>
              <textarea
                rows={6}
                value={wordBody}
                onChange={(e) => setWordBody(e.target.value)}
                placeholder="Paste your Word / text content here (or upload .txt/.doc above)..."
                className="w-full rounded-lg border border-slate-300 p-3 text-sm"
              />
            </div>
          )}

          {(tool.id === 'pdf-split' || tool.id === 'pdf-delete-pages' || tool.id === 'pdf-edit') && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  {tool.id === 'pdf-split'
                    ? 'Pages to Keep (e.g. 1-2, 4)'
                    : tool.id === 'pdf-delete-pages'
                    ? 'Pages to Delete (e.g. 2, 5)'
                    : 'Target Page Number'}
                </label>
                <input
                  value={pageRange}
                  onChange={(e) => setPageRange(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              {tool.id === 'pdf-edit' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Text Stamp / Note to Add
                  </label>
                  <input
                    value={noteText}
                    onChange={(e) => setNoteText(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              )}
            </div>
          )}

          {(tool.id === 'pdf-compress' || tool.id === 'pdf-size-reduce') && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Compression Level</label>
              <div className="flex gap-2">
                {(['low', 'medium', 'high'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setCompressLevel(lvl)}
                    className={`rounded-lg px-4 py-2 text-xs font-bold capitalize border ${
                      compressLevel === lvl
                        ? 'bg-rose-600 text-white border-rose-600'
                        : 'bg-slate-50 text-slate-700 border-slate-200'
                    }`}
                  >
                    {lvl} {lvl === 'high' ? '(Smallest)' : lvl === 'low' ? '(Best Quality)' : '(Balanced)'}
                  </button>
                ))}
              </div>
            </div>
          )}

          {tool.id === 'pdf-rotate' && (
            <div className="flex gap-2">
              {([90, 180, 270] as const).map((deg) => (
                <button
                  key={deg}
                  type="button"
                  onClick={() => setRotateAngle(deg)}
                  className={`rounded-lg px-4 py-2 text-xs font-bold border ${
                    rotateAngle === deg
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-slate-50 text-slate-700 border-slate-200'
                  }`}
                >
                  Rotate {deg}°
                </button>
              ))}
            </div>
          )}

          {tool.id === 'pdf-page-numbers' && (
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setNumPosition('bottom-center')}
                className={`rounded-lg px-4 py-2 text-xs font-bold border ${
                  numPosition === 'bottom-center'
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                Bottom Center
              </button>
              <button
                type="button"
                onClick={() => setNumPosition('bottom-right')}
                className={`rounded-lg px-4 py-2 text-xs font-bold border ${
                  numPosition === 'bottom-right'
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-slate-50 text-slate-700 border-slate-200'
                }`}
              >
                Bottom Right
              </button>
            </div>
          )}

          {tool.id === 'pdf-watermark' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Watermark Text</label>
                <input
                  value={watermarkText}
                  onChange={(e) => setWatermarkText(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Opacity ({Math.round(watermarkOpacity * 100)}%)
                </label>
                <input
                  type="range"
                  min={0.1}
                  max={0.7}
                  step={0.05}
                  value={watermarkOpacity}
                  onChange={(e) => setWatermarkOpacity(Number(e.target.value))}
                  className="w-full accent-rose-600"
                />
              </div>
            </div>
          )}

          {tool.id === 'pdf-lock' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Set Password</label>
              <input
                type="password"
                value={pdfPassword}
                onChange={(e) => setPdfPassword(e.target.value)}
                placeholder="Min 4 characters"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          )}

          {tool.id === 'pdf-sign' && (
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Draw or Upload Signature</label>
              <SignaturePad onChange={setSigDataUrl} />
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {statusMsg && (
            <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-semibold text-emerald-700">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleRun}
              disabled={busy}
              className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : tool.usesAi ? <Sparkles className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
              <span>{busy ? 'Processing...' : `Process ${tool.titleEn}`}</span>
            </button>

            {resultInfo && (
              <button
                type="button"
                onClick={() => triggerDownload(resultInfo.blob, resultInfo.filename)}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
              >
                <Download className="h-4 w-4" />
                <span>
                  Download ({formatBytes(resultInfo.size)})
                </span>
              </button>
            )}

            {imagePages.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  imagePages.forEach((p, idx) => {
                    setTimeout(() => triggerDownload(p.blob, p.filename), idx * 240);
                  });
                  onNotify(`Downloading ${imagePages.length} image files individually...`);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-700"
              >
                <Download className="h-4 w-4" />
                <span>Download All {imagePages.length} Images</span>
              </button>
            )}
          </div>

          {imagePages.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-1">
              {imagePages.map((p) => (
                <div
                  key={p.pageNumber}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 flex flex-col gap-2"
                >
                  <div className="aspect-[3/4] w-full rounded-lg bg-white border border-slate-200 overflow-hidden flex items-center justify-center">
                    <img
                      src={p.previewUrl}
                      alt={`Page ${p.pageNumber}`}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-600">
                    <span>Page {p.pageNumber}</span>
                    <span className="font-mono tabular-nums">{formatBytes(p.blob.size)}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => triggerDownload(p.blob, p.filename)}
                    className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download {p.filename.endsWith('.png') ? 'PNG' : 'JPG'}</span>
                  </button>
                </div>
              ))}
            </div>
          )}

          {outputText && (
            <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700">Extracted Text</span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(outputText).catch(() => {});
                      onNotify('Text copied to clipboard!');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-white border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <Copy className="h-3.5 w-3.5" /> Copy
                  </button>
                  <button
                    type="button"
                    onClick={handleAiSummarize}
                    disabled={busy}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#071A3D] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#0e2d66]"
                  >
                    <Sparkles className="h-3.5 w-3.5" /> AI Summary
                  </button>
                </div>
              </div>
              <textarea
                rows={7}
                readOnly
                value={outputText}
                className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs font-mono text-slate-800"
              />
              {aiSummary && (
                <div className="rounded-lg bg-blue-50 border border-blue-200 p-3 text-xs text-slate-800 whitespace-pre-wrap">
                  <div className="font-bold text-[#071A3D] mb-1">AI Summary</div>
                  {aiSummary}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
