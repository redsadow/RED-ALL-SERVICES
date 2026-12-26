import React from 'react';
import {
  FileText,
  Sparkles,
  Printer,
  Copy,
  Mail,
  Loader2,
  AlertCircle,
  Download,
  Upload,
  ArrowLeft,
  X,
} from 'lucide-react';
import { ToolServiceItem } from '../../types/portal';
import { askAiText } from '../../utils/aiClient';
import { enhancePhoto } from '../../utils/imageTools';
import { fileToDataUrl, imagesToPdf, textToPdf, triggerDownload } from '../../utils/pdfTools';

interface DocToolWorkspaceProps {
  tool: ToolServiceItem;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export function DocToolWorkspace({ tool, onClose, onNotify }: DocToolWorkspaceProps) {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState('');

  // Text / AI editor state
  const [inputText, setInputText] = React.useState('');
  const [outputText, setOutputText] = React.useState('');
  const [language, setLanguage] = React.useState<'Hindi' | 'English'>('Hindi');
  const [subject, setSubject] = React.useState('');
  const [recipient, setRecipient] = React.useState('');

  // Visual card / Resume / Biodata / Certificate / ID Card state
  const [fullName, setFullName] = React.useState('Rajesh Kumar');
  const [roleTitle, setRoleTitle] = React.useState('Digital Service Operator');
  const [orgName, setOrgName] = React.useState('RED ALL SERVICE CENTER');
  const [phone, setPhone] = React.useState('+91 7646915894');
  const [email, setEmail] = React.useState('redsadow07@gmail.com');
  const [address, setAddress] = React.useState('Patna, Bihar — 800001');
  const [extraLine, setExtraLine] = React.useState('ID: RAS-2027-042 · Blood Group: B+');
  const [cardColor, setCardColor] = React.useState('#071A3D');
  const [photoUrl, setPhotoUrl] = React.useState('');
  const [copies, setCopies] = React.useState(1);
  const [scanResultUrl, setScanResultUrl] = React.useState('');
  const [scanBlob, setScanBlob] = React.useState<Blob | null>(null);
  const [lamSize, setLamSize] = React.useState('A4 (210×297 mm)');

  const isVisualCard =
    tool.id === 'letterhead' ||
    tool.id === 'visiting-card' ||
    tool.id === 'certificate-design' ||
    tool.id === 'id-card-design' ||
    tool.id === 'spiral-binding' ||
    tool.id === 'resume-cv' ||
    tool.id === 'biodata';

  const isScanOrPrint =
    tool.id === 'doc-scan' ||
    tool.id === 'doc-print' ||
    tool.id === 'color-print' ||
    tool.id === 'xerox';

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (!f.type.startsWith('image/')) {
      setError('Please upload a valid image file (JPG, PNG, or WebP).');
      return;
    }
    setError('');
    try {
      const url = await fileToDataUrl(f);
      setPhotoUrl(url);
      if (isScanOrPrint) {
        const mode = tool.id === 'color-print' ? 'normal' : 'scan';
        const processed = await enhancePhoto(url, 108, 118, 112, mode);
        setScanResultUrl(processed.dataUrl);
        setScanBlob(processed.blob);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process the uploaded image.');
    }
  };

  const handleAiGenerate = async () => {
    if (tool.id === 'english-typing' && !inputText.trim()) {
      setError('Please type or paste some English text first.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      let prompt = '';
      if (tool.id === 'hindi-typing') {
        prompt = `Transliterate the following Hinglish/Roman Hindi text into accurate Devanagari Hindi script. Return only the converted Hindi text:\n\n${inputText || 'mera naam rajesh kumar hai aur main patna bihar se hun'}`;
      } else if (tool.id === 'english-typing') {
        prompt = `Proofread, fix grammar, and polish the following English text clearly:\n\n${inputText}`;
      } else if (tool.id === 'application-letter') {
        prompt = `Write a formal ${language} application letter. Subject/Purpose: "${subject || inputText}". Applicant Name: ${fullName}, Address: ${address}, Phone: ${phone}. Ready to print.`;
      } else if (tool.id === 'affidavit-draft') {
        prompt = `Draft a standard Indian self-declaration Affidavit format in ${language}. Purpose: "${subject || inputText}". Deponent: ${fullName}, Address: ${address}. Include Verification clause.`;
      } else if (tool.id === 'resume-cv') {
        prompt = `Write a concise, professional 3-sentence resume career summary for ${fullName}, role: ${roleTitle}, location: ${address}.`;
      } else if (tool.id === 'form-filling-guide') {
        prompt = `Provide a clear checklist of required documents, photo/signature size rules, and step-by-step instructions in ${language} to fill this Indian online form: "${subject || inputText}".`;
      } else if (tool.id === 'doc-email') {
        prompt = `Draft a concise formal email in ${language} for subject "${subject || 'Document Submission'}". Details: ${inputText}. Sender: ${fullName}, Phone: ${phone}.`;
      } else {
        prompt = `Help with ${tool.titleEn}: ${subject || inputText}`;
      }
      const res = await askAiText(prompt);
      setOutputText(res);
      onNotify('AI draft generated!');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI request failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadCardPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = tool.id === 'visiting-card' ? 1050 : tool.id === 'id-card-design' ? 630 : 1200;
    canvas.height = tool.id === 'visiting-card' ? 600 : tool.id === 'id-card-design' ? 980 : 850;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Header band
    ctx.fillStyle = cardColor;
    ctx.fillRect(0, 0, canvas.width, tool.id === 'visiting-card' ? 190 : 180);
    ctx.fillStyle = '#d3121d';
    ctx.fillRect(0, tool.id === 'visiting-card' ? 190 : 180, canvas.width, 14);

    const maxTextW = canvas.width - 80;
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 40px sans-serif';
    ctx.fillText(orgName, canvas.width / 2, 85, maxTextW);
    ctx.font = '600 22px sans-serif';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(
      tool.id === 'certificate-design'
        ? 'CERTIFICATE OF ACHIEVEMENT'
        : tool.id === 'spiral-binding'
        ? 'PROJECT REPORT COVER'
        : roleTitle,
      canvas.width / 2,
      138,
      maxTextW
    );

    ctx.fillStyle = '#0f172a';
    ctx.font = 'bold 48px sans-serif';
    ctx.fillText(fullName, canvas.width / 2, canvas.height * 0.52, maxTextW);

    ctx.fillStyle = '#475569';
    ctx.font = '500 26px sans-serif';
    ctx.fillText(roleTitle, canvas.width / 2, canvas.height * 0.6, maxTextW);
    ctx.fillText(`${phone}  |  ${email}`, canvas.width / 2, canvas.height * 0.72, maxTextW);
    ctx.fillText(address, canvas.width / 2, canvas.height * 0.8, maxTextW);
    ctx.fillStyle = '#d3121d';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillText(extraLine, canvas.width / 2, canvas.height * 0.89, maxTextW);

    canvas.toBlob((blob) => {
      if (blob) triggerDownload(blob, `${tool.id}.png`);
    }, 'image/png');
  };

  const handleSaveScanPdf = async () => {
    if (!scanBlob) return;
    try {
      const mime = scanBlob.type || 'image/jpeg';
      const ext = mime === 'image/png' ? 'png' : 'jpg';
      const f = new File([scanBlob], `scanned.${ext}`, { type: mime });
      const pdf = await imagesToPdf([f], true);
      triggerDownload(pdf, `${tool.id}.pdf`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create PDF from scan.');
    }
  };

  const handleDownloadTextPdf = async () => {
    const content = outputText || inputText;
    if (!content.trim()) {
      setError('Please enter text or generate content before saving as PDF.');
      return;
    }
    setError('');
    try {
      const blob = await textToPdf(subject || tool.titleEn, content);
      triggerDownload(blob, `${tool.id}.pdf`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save PDF.');
    }
  };

  return (
    <div className="fixed inset-0 z-[1050] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5">
      <div
        role="dialog"
        aria-label={tool.titleEn}
        className="w-full max-w-4xl max-h-[92vh] rounded-2xl bg-white shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between bg-violet-700 px-5 py-3.5 text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label="Back from document tool"
              className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2 py-1.5 text-xs font-bold hover:bg-white/25 shrink-0"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Back</span>
            </button>
            <FileText className="h-5 w-5 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-base font-extrabold truncate">{tool.titleHindi}</h3>
              <p className="text-xs text-violet-100 truncate">{tool.titleEn} · {tool.description}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close document tool"
            className="h-8 w-8 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25 shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {tool.id === 'lamination' && (
            <div className="space-y-3 rounded-xl border border-violet-200 bg-violet-50/50 p-4">
              <label className="block text-xs font-bold text-slate-700">Select Lamination Sheet Size</label>
              <select
                value={lamSize}
                onChange={(e) => setLamSize(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option>A4 (210×297 mm) — Certificate / Marksheet</option>
                <option>PVC ID Card (54×86 mm) — Aadhaar / PAN / Voter</option>
                <option>Legal Size (216×356 mm) — Land Deed / Registry</option>
                <option>A3 (297×420 mm) — Poster / Map</option>
              </select>
              <p className="text-xs text-slate-700">
                Selected: <strong>{lamSize}</strong> · Recommended pouch thickness: <strong>125–175 Micron</strong> glossy matte finish.
              </p>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-violet-700 px-4 py-2 text-xs font-bold text-white"
              >
                <Printer className="h-4 w-4" /> Print Lamination Order Slip
              </button>
            </div>
          )}

          {isScanOrPrint && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-3">
                <label className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-violet-200 bg-violet-50/40 px-4 py-6 cursor-pointer text-center">
                  <Upload className="h-6 w-6 text-violet-700" />
                  <span className="text-xs font-bold text-slate-800">Upload Document Image or Capture</span>
                  <input type="file" accept="image/*" capture="environment" onChange={handlePhotoUpload} className="hidden" />
                </label>
                {tool.id === 'xerox' && (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Number of Copies</label>
                    <input type="number" min={1} max={100} value={copies} onChange={(e) => setCopies(Number(e.target.value))} className="w-28 rounded-lg border border-slate-300 px-3 py-1.5 text-sm tabular-nums" />
                  </div>
                )}
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#071A3D] px-4 py-2 text-xs font-bold text-white"
                  >
                    <Printer className="h-4 w-4" /> Print {tool.id === 'xerox' ? `(${copies} copies)` : 'Now'}
                  </button>
                  {scanBlob && (
                    <button
                      type="button"
                      onClick={handleSaveScanPdf}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white"
                    >
                      <Download className="h-4 w-4" /> Save Scanned PDF
                    </button>
                  )}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 flex items-center justify-center min-h-[220px]">
                {scanResultUrl ? (
                  <img src={scanResultUrl} alt="Scanned document preview" className="max-h-64 rounded-lg border border-slate-200 object-contain" />
                ) : (
                  <p className="text-xs text-slate-500">Upload a document photo to preview clean scan/xerox output.</p>
                )}
              </div>
            </div>
          )}

          {isVisualCard && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Full Name</label>
                    <input value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Designation / Role</label>
                    <input value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Organization / Title</label>
                  <input value={orgName} onChange={(e) => setOrgName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm" />
                  <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm" />
                </div>
                <input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Address" className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm" />
                <input value={extraLine} onChange={(e) => setExtraLine(e.target.value)} placeholder="Extra info / ID / DOB" className="w-full rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm" />
                <div className="flex items-center gap-3">
                  <label className="text-xs font-bold text-slate-600 flex items-center gap-2">
                    Theme <input type="color" value={cardColor} onChange={(e) => setCardColor(e.target.value)} className="h-7 w-9 rounded" />
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold">
                    <Upload className="h-3.5 w-3.5" /> Add Photo
                    <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                  </label>
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleDownloadCardPng}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-violet-700 px-4 py-2 text-xs font-bold text-white"
                  >
                    <Download className="h-4 w-4" /> Download PNG
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#071A3D] px-4 py-2 text-xs font-bold text-white"
                  >
                    <Printer className="h-4 w-4" /> Print
                  </button>
                  {tool.id === 'resume-cv' && (
                    <button
                      type="button"
                      onClick={handleAiGenerate}
                      disabled={busy}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#d3121d] px-4 py-2 text-xs font-bold text-white"
                    >
                      <Sparkles className="h-3.5 w-3.5" /> AI Summary
                    </button>
                  )}
                </div>
              </div>

              {/* Live Styled Preview Card */}
              <div className="rounded-xl border border-slate-300 bg-white overflow-hidden shadow-md flex flex-col">
                <div style={{ backgroundColor: cardColor }} className="px-5 py-4 text-white text-center border-b-4 border-[#d3121d]">
                  <p className="text-xs font-bold uppercase tracking-wider opacity-85">{orgName}</p>
                  <h4 className="text-lg font-extrabold mt-0.5">{tool.titleEn}</h4>
                </div>
                <div className="p-5 flex-1 flex flex-col items-center justify-center text-center gap-2">
                  {photoUrl && (
                    <img src={photoUrl} alt={fullName} className="h-20 w-20 rounded-full object-cover border-2 border-slate-200" />
                  )}
                  <h5 className="text-xl font-extrabold text-slate-900">{fullName}</h5>
                  <p className="text-xs font-bold text-[#0044CC]">{roleTitle}</p>
                  {outputText && <p className="text-xs text-slate-600 mt-1 max-w-sm leading-relaxed">{outputText}</p>}
                  <div className="mt-2 pt-2 border-t border-slate-200 w-full text-xs text-slate-600 space-y-0.5">
                    <p>{phone} · {email}</p>
                    <p>{address}</p>
                    <p className="font-bold text-[#d3121d]">{extraLine}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {!isVisualCard && !isScanOrPrint && tool.id !== 'lamination' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    {tool.id === 'hindi-typing'
                      ? 'Topic / Quick Hint'
                      : tool.id === 'doc-email'
                      ? 'Email Subject'
                      : 'Subject / Purpose'}
                  </label>
                  <input
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder={
                      tool.id === 'application-letter'
                        ? 'e.g. Leave application / Bank KYC update / Income certificate'
                        : tool.id === 'affidavit-draft'
                        ? 'e.g. Name change / Address declaration'
                        : tool.id === 'form-filling-guide'
                        ? 'e.g. Bihar RTPS Caste Certificate / PAN Correction'
                        : 'Enter subject or topic...'
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Language</label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as 'Hindi' | 'English')}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="Hindi">हिंदी (Hindi)</option>
                    <option value="English">English</option>
                  </select>
                </div>
              </div>

              {tool.id === 'doc-email' && (
                <input
                  type="email"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  placeholder="Recipient email (optional, e.g. office@example.com)"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700">
                    {tool.id === 'hindi-typing'
                      ? 'Type in Hinglish (e.g. "mera naam amit hai")'
                      : 'Input Text / Details'}
                  </label>
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    Words: {inputText.trim() ? inputText.trim().split(/\s+/).length : 0}
                  </span>
                </div>
                <textarea
                  rows={4}
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={
                    tool.id === 'hindi-typing'
                      ? 'mera naam rajesh kumar hai, main patna se bol raha hun...'
                      : 'Type or paste details here...'
                  }
                  className="w-full rounded-lg border border-slate-300 p-3 text-sm"
                />
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleAiGenerate}
                  disabled={busy}
                  className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-5 py-2.5 text-xs font-bold text-white hover:bg-violet-800 disabled:opacity-60"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  <span>{busy ? 'Generating with AI...' : 'Generate / Convert with AI'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadTextPdf}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <Download className="h-4 w-4" /> Save PDF
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#071A3D] px-4 py-2.5 text-xs font-bold text-white"
                >
                  <Printer className="h-4 w-4" /> Print
                </button>
                {tool.id === 'doc-email' && outputText && (
                  <a
                    href={`mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(outputText)}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#0044CC] px-4 py-2.5 text-xs font-bold text-white"
                  >
                    <Mail className="h-4 w-4" /> Open Email App
                  </a>
                )}
              </div>

              {outputText && (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-800">AI Output</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(outputText).catch(() => {});
                        onNotify('Copied to clipboard!');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold"
                    >
                      <Copy className="h-3.5 w-3.5" /> Copy
                    </button>
                  </div>
                  <textarea
                    rows={8}
                    value={outputText}
                    onChange={(e) => setOutputText(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white p-3 text-sm leading-relaxed"
                  />
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
