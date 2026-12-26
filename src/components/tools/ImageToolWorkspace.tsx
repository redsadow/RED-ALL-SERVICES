import React from 'react';
import {
  Image as ImageIcon,
  Download,
  Upload,
  Loader2,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  Copy,
  ArrowLeft,
  X,
} from 'lucide-react';
import { ToolServiceItem } from '../../types/portal';
import {
  addNameAndDateStrip,
  compressToExactKb,
  cropImageByRatio,
  enhancePhoto,
  generatePassportSheet,
  mergeSignatureOntoPhoto,
  ProcessImageResult,
  replaceOrRemoveBg,
  resizeImage,
} from '../../utils/imageTools';
import { fileToDataUrl, imagesToPdf, triggerDownload } from '../../utils/pdfTools';
import { askAiOcr, askAiText } from '../../utils/aiClient';
import { formatBytes } from '../../utils/portalLogic';
import { SignaturePad } from './SignaturePad';

interface ImageToolWorkspaceProps {
  tool: ToolServiceItem;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

const EXAM_PRESETS = [
  { id: 'ssc', label: 'SSC (200×230 px · 50 KB)', w: 200, h: 230, kb: 50 },
  { id: 'rrb', label: 'Railway (320×240 px · 50 KB)', w: 320, h: 240, kb: 50 },
  { id: 'upsc', label: 'UPSC (350×350 px · 100 KB)', w: 350, h: 350, kb: 100 },
  { id: 'bpsc', label: 'BPSC (250×250 px · 25 KB)', w: 250, h: 250, kb: 25 },
  { id: 'pan', label: 'PAN Card (213×213 px · 30 KB)', w: 213, h: 213, kb: 30 },
];

export function ImageToolWorkspace({ tool, onClose, onNotify }: ImageToolWorkspaceProps) {
  const [file, setFile] = React.useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = React.useState<string>('');
  const [origSize, setOrigSize] = React.useState(0);
  const [result, setResult] = React.useState<ProcessImageResult | null>(null);
  const [pdfBlob, setPdfBlob] = React.useState<Blob | null>(null);
  const [ocrText, setOcrText] = React.useState('');
  const [aiTip, setAiTip] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');

  // Tool options
  const [width, setWidth] = React.useState(413);
  const [height, setHeight] = React.useState(531);
  const [quality, setQuality] = React.useState(75);
  const [targetKb, setTargetKb] = React.useState(50);
  const [cropRatio, setCropRatio] = React.useState<'free' | '1:1' | '4:3' | '16:9' | 'passport'>('passport');
  const [bgColor, setBgColor] = React.useState('#1d4ed8');
  const [bgTolerance, setBgTolerance] = React.useState(46);
  const [sheetCopies, setSheetCopies] = React.useState<6 | 8 | 12 | 24>(8);
  const [sheetType, setSheetType] = React.useState<'4x6' | 'A4'>('4x6');
  const [brightness, setBrightness] = React.useState(112);
  const [contrast, setContrast] = React.useState(116);
  const [saturation, setSaturation] = React.useState(110);
  const [stripName, setStripName] = React.useState('RAJESH KUMAR');
  const [stripDate, setStripDate] = React.useState(() => {
    const now = new Date();
    return `${String(now.getDate()).padStart(2, '0')}-${String(now.getMonth() + 1).padStart(2, '0')}-${now.getFullYear()}`;
  });
  const [sigDataUrl, setSigDataUrl] = React.useState<string | null>(null);
  const [examPreset, setExamPreset] = React.useState(EXAM_PRESETS[0].id);

  React.useEffect(() => {
    return () => {
      if (result?.dataUrl?.startsWith('blob:')) {
        URL.revokeObjectURL(result.dataUrl);
      }
    };
  }, [result]);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith('image/')) {
      setError('Please upload a valid image file (JPG, PNG, or WebP).');
      return;
    }
    setFile(f);
    setOrigSize(f.size);
    setResult(null);
    setPdfBlob(null);
    setOcrText('');
    setAiTip('');
    setError('');
    try {
      const dataUrl = await fileToDataUrl(f);
      setPreviewUrl(dataUrl);
      const img = new Image();
      img.onload = () => {
        if (img.naturalWidth > 0 && img.naturalHeight > 0) {
          setWidth(img.naturalWidth);
          setHeight(img.naturalHeight);
        }
      };
      img.src = dataUrl;
    } catch {
      setError('Could not read the selected image file.');
    }
  };

  const handleRun = async () => {
    if (!previewUrl || !file) {
      setError('Please upload a photo first.');
      return;
    }
    setBusy(true);
    setError('');
    setPdfBlob(null);
    setResult(null);

    try {
      const safeW = Math.max(16, Math.min(4000, Math.round(Number(width) || 413)));
      const safeH = Math.max(16, Math.min(4000, Math.round(Number(height) || 531)));

      switch (tool.id) {
        case 'img-resize':
          setResult(await resizeImage(previewUrl, safeW, safeH, 'image/jpeg', 0.92));
          break;
        case 'img-compress':
          setResult(await resizeImage(previewUrl, safeW, safeH, 'image/jpeg', quality / 100));
          break;
        case 'img-exact-kb':
          setResult(await compressToExactKb(previewUrl, targetKb));
          break;
        case 'img-crop':
          setResult(await cropImageByRatio(previewUrl, cropRatio));
          break;
        case 'img-bg-remove':
          setResult(await replaceOrRemoveBg(previewUrl, 'transparent', bgTolerance));
          break;
        case 'img-bg-change':
          setResult(await replaceOrRemoveBg(previewUrl, bgColor, bgTolerance));
          break;
        case 'img-passport':
          setResult(await cropImageByRatio(previewUrl, 'passport'));
          break;
        case 'img-passport-sheet':
          setResult(await generatePassportSheet(previewUrl, sheetCopies, sheetType));
          break;
        case 'img-to-pdf-quick': {
          const blob = await imagesToPdf([file], true);
          setPdfBlob(blob);
          onNotify('Photo converted to PDF!');
          break;
        }
        case 'img-ocr': {
          const text = await askAiOcr(
            previewUrl,
            file.type || 'image/jpeg',
            'Extract all visible Hindi and English text accurately from this image.'
          );
          setOcrText(text || 'No readable text found.');
          onNotify('Text extracted with AI OCR!');
          break;
        }
        case 'img-enhance':
          setResult(await enhancePhoto(previewUrl, brightness, contrast, saturation, 'normal'));
          break;
        case 'img-colorize':
          setResult(await enhancePhoto(previewUrl, 108, 112, 145, 'colorize'));
          break;
        case 'img-name-date':
          setResult(await addNameAndDateStrip(previewUrl, stripName, stripDate));
          break;
        case 'img-signature':
          if (!sigDataUrl) throw new Error('Draw or upload a signature first.');
          setResult(await mergeSignatureOntoPhoto(previewUrl, sigDataUrl));
          break;
        case 'jpg-to-png':
          setResult(await resizeImage(previewUrl, safeW, safeH, 'image/png', 1));
          break;
        case 'png-to-jpg':
          setResult(await resizeImage(previewUrl, safeW, safeH, 'image/jpeg', 0.92));
          break;
        case 'img-to-webp':
          setResult(await resizeImage(previewUrl, safeW, safeH, 'image/webp', 0.88));
          break;
        case 'img-exam-preset': {
          const preset = EXAM_PRESETS.find((p) => p.id === examPreset) || EXAM_PRESETS[0];
          const resized = await resizeImage(previewUrl, preset.w, preset.h, 'image/jpeg', 0.92);
          setResult(await compressToExactKb(resized.dataUrl, preset.kb, preset.w));
          break;
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image processing failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleAiPhotoTip = async () => {
    setBusy(true);
    setError('');
    try {
      const tip = await askAiText(
        `Give 4 short practical tips in simple Hindi+English mix for using the "${tool.titleEn}" (${tool.titleHindi}) service for Indian online forms (SSC, Railway, Bihar RTPS, PAN, Passport).`
      );
      setAiTip(tip);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI helper unavailable.');
    } finally {
      setBusy(false);
    }
  };

  const getOutFilename = () => {
    if (tool.id === 'jpg-to-png' || tool.id === 'img-bg-remove') return `${tool.id}.png`;
    if (tool.id === 'img-to-webp') return `${tool.id}.webp`;
    return `${tool.id}.jpg`;
  };

  return (
    <div className="fixed inset-0 z-[1050] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5">
      <div
        role="dialog"
        aria-label={tool.titleEn}
        className="w-full max-w-4xl max-h-[92vh] rounded-2xl bg-white shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between bg-sky-600 px-5 py-3.5 text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back from image tool"
              className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2 py-1.5 text-xs font-bold hover:bg-white/25 shrink-0"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Back</span>
            </button>
            <ImageIcon className="h-5 w-5 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-base font-extrabold truncate">{tool.titleHindi}</h3>
              <p className="text-xs text-sky-100 truncate">{tool.titleEn} · {tool.description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close image tool"
            className="h-8 w-8 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Upload + Controls */}
            <div className="space-y-3">
              <label className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-sky-200 bg-sky-50/40 px-4 py-5 cursor-pointer hover:bg-sky-50 text-center">
                <Upload className="h-6 w-6 text-sky-600" />
                <span className="text-xs font-bold text-slate-800">
                  {file ? `${file.name} (${formatBytes(origSize)})` : 'Upload Photo (JPG / PNG / WebP)'}
                </span>
                <input type="file" accept="image/*" onChange={handleFile} className="hidden" />
              </label>

              {(tool.id === 'img-resize' || tool.id === 'jpg-to-png' || tool.id === 'png-to-jpg' || tool.id === 'img-to-webp') && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Width (px)</label>
                    <input type="number" value={width} onChange={(e) => setWidth(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm tabular-nums" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Height (px)</label>
                    <input type="number" value={height} onChange={(e) => setHeight(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm tabular-nums" />
                  </div>
                </div>
              )}

              {tool.id === 'img-compress' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Quality: {quality}%</label>
                  <input type="range" min={15} max={95} value={quality} onChange={(e) => setQuality(Number(e.target.value))} className="w-full accent-sky-600" />
                </div>
              )}

              {tool.id === 'img-exact-kb' && (
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-700">Target Max File Size</label>
                  <div className="flex gap-2">
                    {[20, 50, 100, 200].map((kb) => (
                      <button
                        key={kb}
                        type="button"
                        onClick={() => setTargetKb(kb)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold border ${
                          targetKb === kb ? 'bg-sky-600 text-white border-sky-600' : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        {kb} KB
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {tool.id === 'img-crop' && (
                <div className="flex flex-wrap gap-2">
                  {(['passport', '1:1', '4:3', '16:9', 'free'] as const).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setCropRatio(r)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold border uppercase ${
                        cropRatio === r ? 'bg-sky-600 text-white border-sky-600' : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              )}

              {(tool.id === 'img-bg-remove' || tool.id === 'img-bg-change') && (
                <div className="space-y-2.5">
                  {tool.id === 'img-bg-change' && (
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-slate-700">Background:</span>
                      {[
                        { label: 'White', hex: '#ffffff' },
                        { label: 'Blue', hex: '#1d4ed8' },
                        { label: 'Sky', hex: '#38bdf8' },
                        { label: 'Red', hex: '#dc2626' },
                      ].map((c) => (
                        <button
                          key={c.hex}
                          type="button"
                          onClick={() => setBgColor(c.hex)}
                          className={`rounded-lg px-2.5 py-1 text-xs font-semibold border ${
                            bgColor === c.hex ? 'border-slate-900 ring-2 ring-sky-400' : 'border-slate-200'
                          }`}
                        >
                          {c.label}
                        </button>
                      ))}
                      <input type="color" value={bgColor} onChange={(e) => setBgColor(e.target.value)} className="h-7 w-9 rounded cursor-pointer" />
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Edge Sensitivity: {bgTolerance}
                    </label>
                    <input type="range" min={18} max={90} value={bgTolerance} onChange={(e) => setBgTolerance(Number(e.target.value))} className="w-full accent-sky-600" />
                  </div>
                </div>
              )}

              {tool.id === 'img-passport-sheet' && (
                <div className="space-y-2">
                  <div className="flex gap-2">
                    {(['4x6', 'A4'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setSheetType(st)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold border ${
                          sheetType === st ? 'bg-sky-600 text-white border-sky-600' : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        Sheet {st}
                      </button>
                    ))}
                  </div>
                  <div className="flex gap-2">
                    {([6, 8, 12, 24] as const).map((cp) => (
                      <button
                        key={cp}
                        type="button"
                        onClick={() => setSheetCopies(cp)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-bold border ${
                          sheetCopies === cp ? 'bg-sky-600 text-white border-sky-600' : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        {cp} Copies
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {tool.id === 'img-enhance' && (
                <div className="space-y-2 text-xs font-bold text-slate-700">
                  <label className="block">Brightness: {brightness}%
                    <input type="range" min={70} max={150} value={brightness} onChange={(e) => setBrightness(Number(e.target.value))} className="w-full accent-sky-600" />
                  </label>
                  <label className="block">Contrast: {contrast}%
                    <input type="range" min={70} max={160} value={contrast} onChange={(e) => setContrast(Number(e.target.value))} className="w-full accent-sky-600" />
                  </label>
                  <label className="block">Clarity / Color: {saturation}%
                    <input type="range" min={50} max={160} value={saturation} onChange={(e) => setSaturation(Number(e.target.value))} className="w-full accent-sky-600" />
                  </label>
                </div>
              )}

              {tool.id === 'img-name-date' && (
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Name on Photo</label>
                    <input value={stripName} onChange={(e) => setStripName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Date of Photo (DOP)</label>
                    <input value={stripDate} onChange={(e) => setStripDate(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm" />
                  </div>
                </div>
              )}

              {tool.id === 'img-signature' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Draw or Upload Signature</label>
                  <SignaturePad onChange={setSigDataUrl} />
                </div>
              )}

              {tool.id === 'img-exam-preset' && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Select Exam Preset</label>
                  <select value={examPreset} onChange={(e) => setExamPreset(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                    {EXAM_PRESETS.map((p) => (
                      <option key={p.id} value={p.id}>{p.label}</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleRun}
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-xl bg-sky-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-sky-700 disabled:opacity-60"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImageIcon className="h-4 w-4" />}
                  <span>{busy ? 'Working...' : `Apply ${tool.titleEn}`}</span>
                </button>
                <button
                  type="button"
                  onClick={handleAiPhotoTip}
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#071A3D] px-3.5 py-2.5 text-xs font-bold text-white hover:bg-[#0e2d66]"
                >
                  <Sparkles className="h-3.5 w-3.5" /> AI Guide
                </button>
              </div>
            </div>

            {/* Live Preview */}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex flex-col items-center justify-center min-h-[260px]">
              {result ? (
                <div className="space-y-2.5 w-full text-center">
                  <img
                    src={result.dataUrl}
                    alt="Processed output"
                    className="mx-auto max-h-64 rounded-lg border border-slate-200 object-contain bg-[repeating-conic-gradient(#e2e8f0_0%_25%,#ffffff_0%_50%)] bg-[length:16px_16px]"
                  />
                  <div className="flex items-center justify-center gap-2 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />
                    <span className="tabular-nums">
                      {result.width}×{result.height} px · {formatBytes(result.size)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => triggerDownload(result.blob, getOutFilename())}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <Download className="h-4 w-4" /> Download {getOutFilename()}
                  </button>
                </div>
              ) : pdfBlob ? (
                <div className="text-center space-y-3">
                  <CheckCircle2 className="h-10 w-10 text-emerald-600 mx-auto" />
                  <p className="text-sm font-bold text-slate-900">PDF Ready ({formatBytes(pdfBlob.size)})</p>
                  <button
                    type="button"
                    onClick={() => triggerDownload(pdfBlob, 'photo-to-pdf.pdf')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                  >
                    <Download className="h-4 w-4" /> Download PDF
                  </button>
                </div>
              ) : previewUrl ? (
                <img src={previewUrl} alt="Uploaded preview" className="max-h-64 rounded-lg object-contain border border-slate-200" />
              ) : (
                <p className="text-xs text-slate-500 font-medium">Preview will appear here after uploading a photo.</p>
              )}
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {ocrText && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">AI Extracted Text (OCR)</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(ocrText).catch(() => {});
                    onNotify('Copied OCR text!');
                  }}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold"
                >
                  <Copy className="h-3.5 w-3.5" /> Copy
                </button>
              </div>
              <textarea readOnly rows={5} value={ocrText} className="w-full rounded-lg border border-slate-200 bg-white p-2.5 text-xs" />
            </div>
          )}

          {aiTip && (
            <div className="rounded-xl bg-blue-50 border border-blue-200 p-3 text-xs text-slate-800 whitespace-pre-wrap">
              <div className="font-bold text-[#071A3D] mb-1">AI Form Photo Tips</div>
              {aiTip}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
