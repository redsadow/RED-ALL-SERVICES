import React from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Printer,
  Send,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import { ApplicationRecord, WebsiteSettings } from '../types/portal';
import { formatRemainingDuration, getAiCheckRemainingMs } from '../utils/portalLogic';
import { sanitizeFilename, triggerDownload } from '../utils/pdfTools';

interface ApplicationSlipModalProps {
  application: ApplicationRecord | null;
  settings: WebsiteSettings;
  onClose: () => void;
  onNotify?: (msg: string) => void;
  mode?: 'user' | 'admin-review' | 'admin-submitted' | 'admin-history';
  onAdminSubmit?: (app: ApplicationRecord) => void;
  onAdminVerify?: (app: ApplicationRecord) => void;
  onAdminReject?: (app: ApplicationRecord) => void;
}

function getStatusSlipLabel(status: ApplicationRecord['status']): string {
  switch (status) {
    case 'AI Check':
      return 'AI CHECK';
    case 'Admin Review':
      return 'ADMIN REVIEW';
    case 'Submitted':
      return 'SUBMIT';
    case 'Verified':
    case 'Approved':
      return 'VERIFIED';
    case 'Rejected':
      return 'REJECTED';
    default:
      return status.toUpperCase();
  }
}

function getStatusTone(status: ApplicationRecord['status']): {
  boxBorder: string;
  boxBg: string;
  text: string;
} {
  switch (status) {
    case 'Verified':
    case 'Approved':
      return {
        boxBorder: 'border-emerald-700',
        boxBg: 'bg-emerald-50',
        text: 'text-emerald-800',
      };
    case 'Rejected':
      return {
        boxBorder: 'border-red-600',
        boxBg: 'bg-red-50',
        text: 'text-red-700',
      };
    case 'Submitted':
      return {
        boxBorder: 'border-[#0B2D6E]',
        boxBg: 'bg-blue-50',
        text: 'text-[#0B2D6E]',
      };
    case 'Admin Review':
      return {
        boxBorder: 'border-indigo-700',
        boxBg: 'bg-indigo-50',
        text: 'text-indigo-800',
      };
    default:
      return {
        boxBorder: 'border-[#0B2D6E]',
        boxBg: 'bg-slate-50',
        text: 'text-[#0B2D6E]',
      };
  }
}

/**
 * Generates a clean official PDF slip matching the uploaded layout using pdf-lib.
 */
export async function generateApplicationSlipPdf(
  app: ApplicationRecord,
  settings: WebsiteSettings
): Promise<Blob> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]); // A4 portrait
  const fontBold = await doc.embedFont(StandardFonts.HelveticaBold);
  const fontReg = await doc.embedFont(StandardFonts.Helvetica);

  const navy = rgb(0.04, 0.17, 0.43);
  const red = rgb(0.83, 0.07, 0.11);
  const dark = rgb(0.1, 0.12, 0.16);
  const muted = rgb(0.38, 0.42, 0.48);
  const green = rgb(0.09, 0.56, 0.25);

  const safeText = (s: string) =>
    String(s || '—')
      .replace(/[^\x20-\x7E]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim() || '-';

  // Outer card frame
  page.drawRectangle({
    x: 34,
    y: 34,
    width: 527,
    height: 774,
    borderColor: rgb(0.8, 0.84, 0.9),
    borderWidth: 1.5,
    color: rgb(1, 1, 1),
  });

  // Top brand badge
  page.drawRectangle({
    x: 222,
    y: 740,
    width: 151,
    height: 44,
    color: red,
  });
  page.drawText('RED ALL SERVICE', {
    x: 237,
    y: 757,
    size: 13,
    font: fontBold,
    color: rgb(1, 1, 1),
  });

  page.drawText('---- BEST DIGITAL SERVICES ----', {
    x: 220,
    y: 722,
    size: 9,
    font: fontBold,
    color: muted,
  });

  // Header titles
  const welcomeTxt = 'WELCOME TO';
  const welcomeW = fontBold.widthOfTextAtSize(welcomeTxt, 14);
  page.drawText(welcomeTxt, {
    x: (595 - welcomeW) / 2,
    y: 688,
    size: 14,
    font: fontBold,
    color: dark,
  });

  const brandTxt = settings.portalName || 'RED ALL SERVICE';
  const brandW = fontBold.widthOfTextAtSize(brandTxt, 26);
  page.drawText(brandTxt, {
    x: (595 - brandW) / 2,
    y: 654,
    size: 26,
    font: fontBold,
    color: navy,
  });

  const subTxt = safeText(app.serviceType || 'PROFILE UPDATE APPLICATION').toUpperCase();
  const subW = fontBold.widthOfTextAtSize(subTxt, 14);
  page.drawText(subTxt, {
    x: (595 - subW) / 2,
    y: 628,
    size: 14,
    font: fontBold,
    color: dark,
  });

  // Application No boxed row
  page.drawText('APPLICATION NO:', {
    x: 68,
    y: 576,
    size: 14,
    font: fontBold,
    color: dark,
  });
  page.drawRectangle({
    x: 224,
    y: 562,
    width: 300,
    height: 38,
    borderColor: navy,
    borderWidth: 2.2,
    color: rgb(0.97, 0.98, 1),
  });
  const idTxt = safeText(app.id);
  const idW = fontBold.widthOfTextAtSize(idTxt, 18);
  page.drawText(idTxt, {
    x: 224 + (300 - idW) / 2,
    y: 574,
    size: 18,
    font: fontBold,
    color: dark,
  });

  // Key-value rows
  const rows: { label: string; value: string; color?: ReturnType<typeof rgb> }[] = [
    { label: 'DATE & TIME:', value: safeText(app.submittedAtLabel || app.date) },
    { label: 'NAME:', value: safeText(app.applicantName) },
    { label: 'USER ID:', value: app.username ? `@${safeText(app.username)}` : '-' },
    { label: 'MOBILE NO:', value: safeText(app.mobile) },
    { label: 'EMAIL ID:', value: safeText(app.email || '-') },
    { label: 'ADDRESS:', value: safeText(app.address || '-') },
    {
      label: 'VERIFICATION:',
      value: app.status === 'Verified' || app.status === 'Approved' ? 'VERIFIED' : app.status === 'Rejected' ? 'REJECTED' : 'PENDING',
      color: app.status === 'Rejected' ? red : app.status === 'Verified' || app.status === 'Approved' ? green : rgb(0.75, 0.45, 0.02),
    },
  ];

  let y = 524;
  for (const r of rows) {
    page.drawText(r.label, {
      x: 68,
      y,
      size: 12,
      font: fontBold,
      color: dark,
    });
    page.drawText(r.value.slice(0, 50), {
      x: 204,
      y,
      size: 12,
      font: r.color ? fontBold : fontReg,
      color: r.color || dark,
    });
    y -= 28;
  }

  // Changes requested table
  if (app.changes && app.changes.length > 0) {
    y -= 8;
    page.drawText('CHANGES APPLIED (OLD -> NEW):', {
      x: 68,
      y,
      size: 11,
      font: fontBold,
      color: navy,
    });
    y -= 18;
    page.drawRectangle({
      x: 68,
      y: y - 4,
      width: 456,
      height: 20,
      color: navy,
    });
    page.drawText('Field', { x: 76, y: y + 2, size: 10, font: fontBold, color: rgb(1, 1, 1) });
    page.drawText('Previous Value', { x: 196, y: y + 2, size: 10, font: fontBold, color: rgb(1, 1, 1) });
    page.drawText('New Requested Value', { x: 356, y: y + 2, size: 10, font: fontBold, color: rgb(1, 1, 1) });
    y -= 22;

    for (const c of app.changes.slice(0, 7)) {
      page.drawRectangle({
        x: 68,
        y: y - 5,
        width: 456,
        height: 21,
        borderColor: rgb(0.86, 0.88, 0.92),
        borderWidth: 0.8,
        color: rgb(0.985, 0.99, 1),
      });
      page.drawText(safeText(c.label).slice(0, 20), { x: 76, y: y + 2, size: 9.5, font: fontBold, color: dark });
      page.drawText(safeText(c.oldValue).slice(0, 26), { x: 196, y: y + 2, size: 9.5, font: fontReg, color: muted });
      page.drawText(safeText(c.newValue).slice(0, 26), { x: 356, y: y + 2, size: 9.5, font: fontBold, color: green });
      y -= 22;
    }
  }

  // Big boxed Status Bar
  const statusBarY = Math.max(116, y - 46);
  const statusLabel = `[STATUS: ${getStatusSlipLabel(app.status)}]`;
  page.drawRectangle({
    x: 68,
    y: statusBarY,
    width: 456,
    height: 44,
    borderColor: app.status === 'Rejected' ? red : navy,
    borderWidth: 1.8,
    color: app.status === 'Rejected' ? rgb(1, 0.96, 0.96) : rgb(0.96, 0.98, 1),
  });
  const stW = fontBold.widthOfTextAtSize(statusLabel, 17);
  page.drawText(statusLabel, {
    x: 68 + (456 - stW) / 2,
    y: statusBarY + 15,
    size: 17,
    font: fontBold,
    color: app.status === 'Rejected' ? red : dark,
  });

  if (app.rejectionReason) {
    page.drawText(`Reason: ${safeText(app.rejectionReason).slice(0, 72)}`, {
      x: 68,
      y: statusBarY - 18,
      size: 10,
      font: fontBold,
      color: red,
    });
  }

  // Footer
  const footer1 = 'THIS IS A COMPUTER-GENERATED SLIP. PLEASE KEEP IT SAFE.';
  const footer2 = `FOR ASSISTANCE, CONTACT ${safeText(settings.supportEmail).toUpperCase()}`;
  const f1W = fontBold.widthOfTextAtSize(footer1, 8.5);
  const f2W = fontBold.widthOfTextAtSize(footer2, 8.5);
  page.drawText(footer1, { x: (595 - f1W) / 2, y: 66, size: 8.5, font: fontBold, color: dark });
  page.drawText(footer2, { x: (595 - f2W) / 2, y: 52, size: 8.5, font: fontBold, color: muted });

  const bytes = await doc.save();
  return new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], {
    type: 'application/pdf',
  });
}

export function ApplicationSlipModal({
  application,
  settings,
  onClose,
  onNotify,
  mode = 'user',
  onAdminSubmit,
  onAdminVerify,
  onAdminReject,
}: ApplicationSlipModalProps) {
  const [downloading, setDownloading] = React.useState(false);
  const [nowTick, setNowTick] = React.useState(() => Date.now());

  React.useEffect(() => {
    if (!application) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [application, onClose]);

  React.useEffect(() => {
    if (!application || application.status !== 'AI Check') return;
    const t = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, [application]);

  if (!application) return null;

  const tone = getStatusTone(application.status);
  const aiRemMs = getAiCheckRemainingMs(application, nowTick);

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      const blob = await generateApplicationSlipPdf(application, settings);
      triggerDownload(blob, `${sanitizeFilename(application.id)}_slip.pdf`);
      onNotify?.(`Slip downloaded for ${application.id}!`);
    } catch {
      onNotify?.('Could not generate slip PDF.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1250] flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Application Slip ${application.id}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[92vh] rounded-2xl bg-slate-100 shadow-2xl border border-slate-300 flex flex-col overflow-hidden">
        {/* Top Controls Bar */}
        <div className="flex items-center justify-between gap-2 bg-[#071A3D] px-4 py-3 text-white shrink-0 no-print">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-xs font-bold shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Back</span>
            </button>
            <span className="text-xs sm:text-sm font-extrabold truncate">
              Slip Preview · {application.id}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="hidden sm:inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-xs font-bold"
            >
              <Printer className="h-3.5 w-3.5" /> Print
            </button>
            <button
              type="button"
              disabled={downloading}
              onClick={handleDownloadPdf}
              className="inline-flex items-center gap-1 rounded-lg bg-[#d3121d] hover:bg-[#b00e17] px-3 py-1.5 text-xs font-bold text-white disabled:opacity-60"
            >
              <Download className="h-3.5 w-3.5" /> {downloading ? 'Generating...' : 'Download Slip'}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close slip modal"
              className="rounded-full p-1.5 bg-white/10 hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Slip Paper Sheet (Matching Uploaded Reference Layout) */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1">
          <div className="mx-auto max-w-xl rounded-xl bg-white border-2 border-slate-200 shadow-lg px-6 sm:px-9 py-7 text-slate-900 space-y-5">
            {/* Brand Emblem */}
            <div className="flex flex-col items-center text-center space-y-1">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#d3121d] to-[#880b13] text-white font-black text-2xl shadow-md">
                R
              </div>
              <p className="text-sm font-black tracking-wider text-[#991b1b] pt-1">
                {settings.portalName || 'RED ALL SERVICE'}
              </p>
              <p className="text-[10px] font-bold tracking-[0.22em] text-slate-500">
                ---- BEST SERVICES ----
              </p>
            </div>

            {/* Welcome Heading */}
            <div className="text-center space-y-0.5">
              <p className="text-xs sm:text-sm font-extrabold tracking-wide text-slate-800">
                WELCOME TO
              </p>
              <h3 className="text-2xl sm:text-3xl font-black tracking-tight text-[#0B2D6E] font-serif">
                {settings.portalName || 'RED ALL SERVICE'}
              </h3>
              <p className="text-sm sm:text-base font-black tracking-wide text-slate-900 uppercase">
                {application.serviceType || 'PROFILE UPDATE APPLICATION'}
              </p>
            </div>

            {/* Boxed Application Number */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
              <span className="text-sm font-black text-slate-900 tracking-wide whitespace-nowrap">
                APPLICATION NO:
              </span>
              <div className="flex-1 rounded-xl border-[2.5px] border-[#0B2D6E] bg-slate-50 px-4 py-2 text-center font-mono text-lg sm:text-xl font-black tracking-wider text-slate-900">
                {application.id}
              </div>
            </div>

            {/* Applicant Information Rows */}
            <dl className="grid grid-cols-[118px_1fr] gap-y-2.5 gap-x-3 text-xs sm:text-sm pt-1">
              <dt className="font-black text-slate-900 uppercase">DATE &amp; TIME:</dt>
              <dd className="font-semibold text-slate-800">{application.submittedAtLabel || application.date}</dd>

              <dt className="font-black text-slate-900 uppercase">NAME:</dt>
              <dd className="font-semibold text-slate-800">{application.applicantName || '—'}</dd>

              <dt className="font-black text-slate-900 uppercase">USER ID:</dt>
              <dd className="font-mono font-bold text-[#0B2D6E]">
                {application.username ? `@${application.username}` : '—'}
              </dd>

              <dt className="font-black text-slate-900 uppercase">MOBILE NO:</dt>
              <dd className="font-mono font-semibold text-slate-800 tabular-nums">{application.mobile || '—'}</dd>

              <dt className="font-black text-slate-900 uppercase">EMAIL ID:</dt>
              <dd className="font-semibold text-slate-800 break-all">{application.email || '—'}</dd>

              <dt className="font-black text-slate-900 uppercase">ADDRESS:</dt>
              <dd className="font-semibold text-slate-800">{application.address || '—'}</dd>

              <dt className="font-black text-slate-900 uppercase">VERIFICATION:</dt>
              <dd className={`font-black ${
                application.status === 'Verified' || application.status === 'Approved'
                  ? 'text-emerald-600'
                  : application.status === 'Rejected'
                  ? 'text-red-600'
                  : 'text-amber-600'
              }`}>
                {application.status === 'Verified' || application.status === 'Approved'
                  ? 'VERIFIED'
                  : application.status === 'Rejected'
                  ? 'REJECTED'
                  : 'PENDING'}
              </dd>
            </dl>

            {/* Exact Field Changes Table */}
            {application.changes && application.changes.length > 0 && (
              <div className="space-y-1.5 pt-1">
                <p className="text-[11px] font-black uppercase tracking-wider text-[#0B2D6E]">
                  Requested Changes (Pehle vs Abhi)
                </p>
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-[#0B2D6E] text-white">
                      <tr>
                        <th className="py-2 px-3 font-bold">Field</th>
                        <th className="py-2 px-3 font-bold">Old Value</th>
                        <th className="py-2 px-3 font-bold">New Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {application.changes.map((c) => (
                        <tr key={c.field} className="bg-slate-50/60">
                          <td className="py-2 px-3 font-extrabold text-slate-900 whitespace-nowrap">{c.label}</td>
                          <td className="py-2 px-3 text-slate-500 break-all">{c.oldValue}</td>
                          <td className="py-2 px-3 font-bold text-emerald-700 break-all">{c.newValue}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Big Bordered Status Pill */}
            <div className={`rounded-xl border-2 ${tone.boxBorder} ${tone.boxBg} px-4 py-3 text-center`}>
              <p className={`text-lg sm:text-xl font-black tracking-wide ${tone.text}`}>
                [STATUS: {getStatusSlipLabel(application.status)}]
              </p>
              {application.status === 'AI Check' && (
                <p className="text-[11px] font-bold text-blue-700 mt-1 tabular-nums">
                  Automatic AI Check in progress · {formatRemainingDuration(aiRemMs)} remaining before Admin Review
                </p>
              )}
              {application.rejectionReason && (
                <p className="text-xs font-bold text-red-600 mt-1">
                  Reason: {application.rejectionReason}
                </p>
              )}
            </div>

            {/* Footer */}
            <div className="pt-4 border-t border-slate-200 text-center space-y-0.5 text-[10px] font-bold text-slate-700">
              <p>THIS IS A COMPUTER-GENERATED SLIP. PLEASE KEEP IT SAFE.</p>
              <p className="text-slate-500">
                FOR ASSISTANCE, CONTACT {(settings.supportEmail || 'support@redallservice.in').toUpperCase()}
              </p>
            </div>
          </div>
        </div>

        {/* Admin Preview Action Footer */}
        {(mode === 'admin-review' || mode === 'admin-submitted') && (
          <div className="flex flex-wrap items-center justify-end gap-2.5 bg-white border-t border-slate-200 px-5 py-3.5 shrink-0 no-print">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 bg-slate-100 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200"
            >
              Cancel
            </button>
            {onAdminReject && (
              <button
                type="button"
                onClick={() => onAdminReject(application)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#d3121d] px-4 py-2 text-xs font-bold text-white hover:bg-[#b00e17]"
              >
                <XCircle className="h-4 w-4" /> Reject
              </button>
            )}
            {mode === 'admin-review' && onAdminSubmit && (
              <button
                type="button"
                onClick={() => onAdminSubmit(application)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0044CC] px-5 py-2 text-xs font-bold text-white hover:bg-[#003399]"
              >
                <Send className="h-4 w-4" /> Submit Application
              </button>
            )}
            {mode === 'admin-submitted' && onAdminVerify && (
              <button
                type="button"
                onClick={() => onAdminVerify(application)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
              >
                <ShieldCheck className="h-4 w-4" /> Verify &amp; Apply Changes
              </button>
            )}
          </div>
        )}
        {mode === 'admin-history' && (
          <div className="flex items-center justify-between bg-white border-t border-slate-200 px-5 py-3 shrink-0 no-print">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" /> Historical Record
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-[#071A3D] px-4 py-2 text-xs font-bold text-white hover:bg-[#0B2D6E]"
            >
              OK
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
