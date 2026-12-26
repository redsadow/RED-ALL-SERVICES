import React from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileText,
  History,
  Send,
  ShieldCheck,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { ApplicationRecord, WebsiteSettings } from '../../types/portal';
import {
  formatRemainingDuration,
  getAiCheckRemainingMs,
} from '../../utils/portalLogic';
import { ApplicationSlipModal } from '../ApplicationSlipModal';
import { statusBadgeClass } from '../public/PublicApplicationsSection';

export type AdminAppTabKey = 'ai-check' | 'review' | 'submitted' | 'history';

interface AdminApplicationsPanelProps {
  applications: ApplicationRecord[];
  settings: WebsiteSettings;
  defaultTab?: AdminAppTabKey;
  onExportCsv: () => void;
  onSubmitApp: (appId: string) => void;
  onVerifyApp: (appId: string) => void;
  onRejectApp: (appId: string, reason: string) => void;
  onNotify: (msg: string) => void;
}

export function AdminApplicationsPanel({
  applications,
  settings,
  defaultTab = 'review',
  onExportCsv,
  onSubmitApp,
  onVerifyApp,
  onRejectApp,
  onNotify,
}: AdminApplicationsPanelProps) {
  const [subTab, setSubTab] = React.useState<AdminAppTabKey>(defaultTab);
  const [nowTick, setNowTick] = React.useState(() => Date.now());
  const [previewApp, setPreviewApp] = React.useState<ApplicationRecord | null>(null);
  const [rejectTarget, setRejectTarget] = React.useState<ApplicationRecord | null>(null);
  const [rejectReason, setRejectReason] = React.useState('');

  React.useEffect(() => {
    setSubTab(defaultTab);
  }, [defaultTab]);

  // Live 1s countdown while any application is in AI Check
  React.useEffect(() => {
    const hasAi = applications.some((a) => a.status === 'AI Check');
    if (!hasAi) return;
    setNowTick(Date.now());
    const timer = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [applications]);

  const aiCheckApps = applications.filter((a) => a.status === 'AI Check');
  const reviewApps = applications.filter(
    (a) => a.status === 'Admin Review' || a.status === 'Pending' || a.status === 'In Review'
  );
  const submittedApps = applications.filter((a) => a.status === 'Submitted');
  const historyApps = applications.filter(
    (a) => a.status === 'Verified' || a.status === 'Approved' || a.status === 'Rejected'
  );

  const visibleApps =
    subTab === 'ai-check'
      ? aiCheckApps
      : subTab === 'review'
      ? reviewApps
      : subTab === 'submitted'
      ? submittedApps
      : historyApps;

  const previewMode =
    subTab === 'review'
      ? 'admin-review'
      : subTab === 'submitted'
      ? 'admin-submitted'
      : subTab === 'history'
      ? 'admin-history'
      : 'user';

  const confirmReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    onRejectApp(rejectTarget.id, rejectReason.trim() || 'Rejected after admin verification.');
    setRejectTarget(null);
    setRejectReason('');
    setPreviewApp(null);
  };

  return (
    <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-[#0044CC]">
            <FileText className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              User Profile Change Applications (RUC/2027)
            </h2>
            <p className="text-xs text-slate-500">
              2-min AI Check → Admin Review (Submit / Reject) → Submitted Applications (Verify / Reject) → History
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onExportCsv}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#071A3D] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#0B2D6E]"
        >
          <Download className="h-3.5 w-3.5" /> Export CSV
        </button>
      </div>

      {/* 4 Sub-Section Tabs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2">
        {(
          [
            {
              id: 'ai-check' as const,
              label: 'AI Check (Auto 2-Min)',
              count: aiCheckApps.length,
              icon: <Sparkles className="h-4 w-4 shrink-0" />,
              activeCls: 'bg-sky-600 text-white border-sky-600 shadow-sm',
            },
            {
              id: 'review' as const,
              label: 'Admin Review',
              count: reviewApps.length,
              icon: <Clock className="h-4 w-4 shrink-0" />,
              activeCls: 'bg-[#0044CC] text-white border-[#0044CC] shadow-sm',
            },
            {
              id: 'submitted' as const,
              label: 'Submitted Applications',
              count: submittedApps.length,
              icon: <Send className="h-4 w-4 shrink-0" />,
              activeCls: 'bg-indigo-600 text-white border-indigo-600 shadow-sm',
            },
            {
              id: 'history' as const,
              label: 'History',
              count: historyApps.length,
              icon: <History className="h-4 w-4 shrink-0" />,
              activeCls: 'bg-[#071A3D] text-white border-[#071A3D] shadow-sm',
            },
          ] as const
        ).map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-3 text-left text-xs font-extrabold transition-all ${
                active
                  ? tab.activeCls
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                {tab.icon}
                <span className="truncate">{tab.label}</span>
              </span>
              <span
                className={`rounded-full px-2 py-0.5 text-[11px] font-black tabular-nums shrink-0 ${
                  active ? 'bg-white/25 text-white' : 'bg-slate-200 text-slate-800'
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="w-full min-w-[820px] border-collapse text-left text-xs">
          <thead>
            <tr className="bg-[#0038A8] text-white">
              <th className="py-3 px-4 font-bold">Application No</th>
              <th className="py-3 px-4 font-bold">Applicant / User ID</th>
              <th className="py-3 px-4 font-bold">Requested Changes</th>
              <th className="py-3 px-4 font-bold">Submitted Time</th>
              <th className="py-3 px-4 font-bold text-center">Status</th>
              <th className="py-3 px-4 font-bold text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {visibleApps.map((a) => {
              const remMs = getAiCheckRemainingMs(a, nowTick);
              const changes = a.changes || [];
              return (
                <tr key={a.id} className="hover:bg-blue-50/40 transition-colors">
                  <td className="py-3 px-4 font-mono font-extrabold text-[#0044CC] whitespace-nowrap">
                    {a.id}
                  </td>
                  <td className="py-3 px-4">
                    <div className="font-bold text-slate-900">{a.applicantName || '—'}</div>
                    <div className="text-[10px] font-mono text-slate-500">
                      {a.username ? `@${a.username}` : ''} {a.mobile ? `· ${a.mobile}` : ''}
                    </div>
                  </td>
                  <td className="py-3 px-4 max-w-[260px]">
                    {changes.length > 0 ? (
                      <div className="space-y-0.5">
                        {changes.slice(0, 2).map((c) => (
                          <div key={c.field} className="text-[11px] truncate">
                            <span className="font-bold text-slate-700">{c.label}:</span>{' '}
                            <span className="text-slate-400 line-through">{c.oldValue}</span> →{' '}
                            <span className="font-bold text-emerald-700">{c.newValue}</span>
                          </div>
                        ))}
                        {changes.length > 2 && (
                          <div className="text-[10px] font-semibold text-blue-600">
                            +{changes.length - 2} more field(s)
                          </div>
                        )}
                      </div>
                    ) : (
                      <span className="text-slate-700 font-semibold">{a.serviceType}</span>
                    )}
                  </td>
                  <td className="py-3 px-4 text-[11px] text-slate-600 whitespace-nowrap tabular-nums">
                    <div>{a.submittedAtLabel || a.date}</div>
                    {a.status === 'AI Check' && (
                      <div className="mt-0.5 inline-flex items-center gap-1 rounded bg-sky-50 border border-sky-200 px-1.5 py-0.5 text-[10px] font-black text-sky-700">
                        <Sparkles className="h-3 w-3" />
                        <span>
                          {remMs > 0
                            ? `Auto-forward in ${formatRemainingDuration(remMs)}`
                            : 'Forwarding to Admin...'}
                        </span>
                      </div>
                    )}
                    {a.verifiedAtLabel && (
                      <div className="mt-0.5 text-[10px] font-bold text-emerald-700">
                        Verified: {a.verifiedAtLabel}
                      </div>
                    )}
                    {a.rejectedAtLabel && (
                      <div className="mt-0.5 text-[10px] font-bold text-rose-700">
                        Rejected: {a.rejectedAtLabel}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4 text-center">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap ${statusBadgeClass(
                        a.status
                      )}`}
                    >
                      {a.status}
                    </span>
                    {a.rejectionReason && (
                      <div className="text-[10px] text-rose-600 mt-1 max-w-[160px] mx-auto truncate" title={a.rejectionReason}>
                        {a.rejectionReason}
                      </div>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-center gap-1.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setPreviewApp(a)}
                        className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-slate-900"
                      >
                        <Eye className="h-3 w-3" /> Preview
                      </button>

                      {subTab === 'review' && (
                        <>
                          <button
                            type="button"
                            onClick={() => onSubmitApp(a.id)}
                            className="inline-flex items-center gap-1 rounded-md bg-[#0044CC] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#003399]"
                          >
                            <Send className="h-3 w-3" /> Submit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRejectTarget(a);
                              setRejectReason('');
                            }}
                            className="inline-flex items-center gap-1 rounded-md bg-[#E11D2E] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#b91c1c]"
                          >
                            <XCircle className="h-3 w-3" /> Reject
                          </button>
                        </>
                      )}

                      {subTab === 'submitted' && (
                        <>
                          <button
                            type="button"
                            onClick={() => onVerifyApp(a.id)}
                            className="inline-flex items-center gap-1 rounded-md bg-[#16A34A] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                          >
                            <ShieldCheck className="h-3 w-3" /> Verify
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setRejectTarget(a);
                              setRejectReason('');
                            }}
                            className="inline-flex items-center gap-1 rounded-md bg-[#E11D2E] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#b91c1c]"
                          >
                            <XCircle className="h-3 w-3" /> Reject
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}

            {visibleApps.length === 0 && (
              <tr>
                <td colSpan={6} className="py-10 text-center">
                  <CheckCircle2 className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-xs font-bold text-slate-600">
                    {subTab === 'ai-check' && 'No applications are currently in the 2-minute AI Check queue.'}
                    {subTab === 'review' && 'No applications waiting for Admin Review right now.'}
                    {subTab === 'submitted' && 'No applications in the Submitted Applications queue.'}
                    {subTab === 'history' && 'No verified or rejected application history yet.'}
                  </p>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Preview Slip Modal with Admin Actions */}
      <ApplicationSlipModal
        application={previewApp}
        settings={settings}
        mode={previewMode}
        onClose={() => setPreviewApp(null)}
        onNotify={onNotify}
        onAdminSubmit={(app) => {
          onSubmitApp(app.id);
          setPreviewApp(null);
        }}
        onAdminVerify={(app) => {
          onVerifyApp(app.id);
          setPreviewApp(null);
        }}
        onAdminReject={(app) => {
          setRejectTarget(app);
          setRejectReason('');
        }}
      />

      {/* Reject Reason OK / Cancel Modal */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-[1300] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          role="alertdialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRejectTarget(null);
          }}
        >
          <form
            onSubmit={confirmReject}
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl border border-slate-200 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                Reject {rejectTarget.id}?
              </h3>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                aria-label="Close reject dialog"
              >
                <X className="h-4 w-4 text-slate-500" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Applicant: <strong>{rejectTarget.applicantName || rejectTarget.username}</strong>.
              Please enter a short reason so the user is notified clearly.
            </p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Reason for rejection (e.g., Details do not match records)"
              className="w-full rounded-xl border border-slate-300 p-3 text-xs focus:border-[#E11D2E] focus:outline-none"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="rounded-xl border border-slate-300 bg-slate-100 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#E11D2E] py-2.5 text-xs font-bold text-white hover:bg-[#b91c1c]"
              >
                OK, Reject
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
