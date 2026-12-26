import React from 'react';
import {
  FileText,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  XCircle,
  Download,
  ArrowRight,
  Eye,
  Sparkles,
  MapPin,
} from 'lucide-react';
import { ApplicationRecord } from '../../types/portal';
import {
  filterApplications,
  formatRemainingDuration,
  getAiCheckRemainingMs,
  getApplicationCurrentLocation,
  getApplicationProgressStep,
} from '../../utils/portalLogic';

export function statusBadgeClass(status: ApplicationRecord['status']) {
  switch (status) {
    case 'Verified':
    case 'Approved':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'Submitted':
      return 'bg-blue-50 text-blue-700 border-blue-200';
    case 'Admin Review':
    case 'In Review':
      return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    case 'AI Check':
      return 'bg-sky-50 text-sky-700 border-sky-200';
    case 'Rejected':
      return 'bg-rose-50 text-rose-700 border-rose-200';
    default:
      return 'bg-amber-50 text-amber-700 border-amber-200';
  }
}

interface MyApplicationsSectionProps {
  applications: ApplicationRecord[];
  onTrackApplication: (appId: string) => void;
  onViewSlip: (app: ApplicationRecord) => void;
  onDownloadReceipt: (app: ApplicationRecord) => void;
}

export function MyApplicationsSection({
  applications,
  onTrackApplication,
  onViewSlip,
  onDownloadReceipt,
}: MyApplicationsSectionProps) {
  const [query, setQuery] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState<string>('All');
  const [nowTick, setNowTick] = React.useState(() => Date.now());

  React.useEffect(() => {
    const hasAi = applications.some((a) => a.status === 'AI Check');
    if (!hasAi) return;
    setNowTick(Date.now());
    const t = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, [applications]);

  const filtered = filterApplications(applications, query, statusFilter);
  const counts = {
    All: applications.length,
    'AI Check': applications.filter((a) => a.status === 'AI Check').length,
    'Admin Review': applications.filter((a) => a.status === 'Admin Review' || a.status === 'Submitted').length,
    Verified: applications.filter((a) => a.status === 'Verified' || a.status === 'Approved').length,
    Rejected: applications.filter((a) => a.status === 'Rejected').length,
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900">My Applications</h2>
        <p className="text-xs sm:text-sm text-slate-600">
          Jab bhi aap Password aur Photo chhor kar profile me koi bhi badlav karte hain, uska Application (<span className="font-mono font-bold">RUC/2027/xxxx</span>) aur Official Slip yahan auto-save ho jaata hai.
        </p>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: 'Total Requests', value: counts.All, color: 'text-[#071A3D]', bg: 'bg-slate-50 border-slate-200' },
          { label: 'AI Check (2 Min)', value: counts['AI Check'], color: 'text-sky-700', bg: 'bg-sky-50 border-sky-200' },
          { label: 'Admin Queue', value: counts['Admin Review'], color: 'text-indigo-700', bg: 'bg-indigo-50 border-indigo-200' },
          { label: 'Verified', value: counts.Verified, color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-200' },
        ].map((k) => (
          <div key={k.label} className={`rounded-xl border p-4 ${k.bg}`}>
            <p className="text-xs font-semibold text-slate-600">{k.label}</p>
            <p className={`text-2xl font-black mt-1 tabular-nums ${k.color}`}>{k.value}</p>
          </div>
        ))}
      </div>

      {/* Search & Status Filters */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by RUC/2027/xxxx, name, or field..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs focus:border-[#d3121d] focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['All', 'AI Check', 'Admin Review', 'Submitted', 'Verified', 'Rejected'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors ${
                  statusFilter === st
                    ? 'bg-[#071A3D] text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <FileText className="h-10 w-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700">Abhi koi profile change application nahi hai</p>
            <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
              My Profile / Edit Profile me jaakar Password aur Photo ke alawa koi bhi jankari update karein — slip aur Application No automatically yahan ban jayega.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs min-w-[760px]">
              <thead className="bg-slate-50 text-slate-600 uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="px-4 py-3 font-extrabold">Application No</th>
                  <th className="px-4 py-3 font-extrabold">Changes Requested</th>
                  <th className="px-4 py-3 font-extrabold">Submitted Date &amp; Time</th>
                  <th className="px-4 py-3 font-extrabold">Status / Location</th>
                  <th className="px-4 py-3 font-extrabold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((app) => {
                  const aiRem = getAiCheckRemainingMs(app, nowTick);
                  return (
                    <tr key={app.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono font-black text-[#0B2D6E] whitespace-nowrap">
                        {app.id}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-900">{app.serviceType}</div>
                        {app.changes && app.changes.length > 0 ? (
                          <div className="mt-1 space-y-0.5 text-[11px] text-slate-600">
                            {app.changes.slice(0, 2).map((c) => (
                              <div key={c.field}>
                                <strong>{c.label}:</strong> {c.oldValue} →{' '}
                                <span className="font-bold text-emerald-700">{c.newValue}</span>
                              </div>
                            ))}
                            {app.changes.length > 2 && (
                              <div className="text-[10px] text-slate-500">
                                +{app.changes.length - 2} more field(s)
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="text-[11px] text-slate-500">
                            {app.applicantName} · {app.category}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600 whitespace-nowrap font-mono text-[11px]">
                        {app.submittedAtLabel || app.date}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-bold ${statusBadgeClass(app.status)}`}
                        >
                          {app.status === 'AI Check' && <Sparkles className="h-3 w-3" />}
                          {app.status}
                        </span>
                        {app.status === 'AI Check' && (
                          <div className="text-[10px] font-mono font-bold text-sky-700 mt-0.5 tabular-nums">
                            {formatRemainingDuration(aiRem)} left
                          </div>
                        )}
                        {app.rejectionReason && (
                          <div className="text-[10px] font-semibold text-red-600 mt-0.5 max-w-[180px] truncate" title={app.rejectionReason}>
                            {app.rejectionReason}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onViewSlip(app)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#071A3D] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#0B2D6E] transition-colors"
                          >
                            <Eye className="h-3 w-3" /> View Slip
                          </button>
                          <button
                            type="button"
                            onClick={() => onTrackApplication(app.id)}
                            className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-200 transition-colors"
                          >
                            Track
                          </button>
                          <button
                            type="button"
                            onClick={() => onDownloadReceipt(app)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#d3121d] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#b00e17]"
                          >
                            <Download className="h-3 w-3" /> Slip PDF
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

interface ApplicationStatusSectionProps {
  applications: ApplicationRecord[];
  initialAppId: string;
  onViewSlip: (app: ApplicationRecord) => void;
  onDownloadReceipt: (app: ApplicationRecord) => void;
}

export function ApplicationStatusSection({
  applications,
  initialAppId,
  onViewSlip,
  onDownloadReceipt,
}: ApplicationStatusSectionProps) {
  // Always start empty — never pre-fill an Application Number!
  const [searchId, setSearchId] = React.useState(initialAppId || '');
  const [activeAppId, setActiveAppId] = React.useState(initialAppId || '');
  const [nowTick, setNowTick] = React.useState(() => Date.now());

  React.useEffect(() => {
    if (initialAppId) {
      setSearchId(initialAppId);
      setActiveAppId(initialAppId);
    }
  }, [initialAppId]);

  React.useEffect(() => {
    const hasAi = applications.some((a) => a.status === 'AI Check');
    if (!hasAi) return;
    setNowTick(Date.now());
    const t = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, [applications]);

  const trimmedQuery = activeAppId.trim().toLowerCase();
  const trackedApp = trimmedQuery
    ? applications.find((a) => a.id.toLowerCase() === trimmedQuery) || null
    : null;

  const progress = trackedApp ? getApplicationProgressStep(trackedApp.status) : null;
  const currentLocation = trackedApp ? getApplicationCurrentLocation(trackedApp, nowTick) : '';

  const steps = [
    { num: 1, title: 'Submitted', sub: 'Application received' },
    { num: 2, title: 'AI Check (2 Min)', sub: trackedApp?.status === 'AI Check' ? 'Auto-verifying now' : 'Auto check passed' },
    { num: 3, title: trackedApp?.status === 'Rejected' ? 'Rejected' : 'Admin Review / Submit', sub: trackedApp?.status === 'Rejected' ? 'Action closed' : 'Officer verification' },
    { num: 4, title: 'Verified', sub: 'Changes applied' },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900">Application Status</h2>
        <p className="text-xs sm:text-sm text-slate-600">
          Apna Application Number (<span className="font-mono font-bold">RUC/2027/xxxx</span>) daal kar live status, time aur current location dekhein.
        </p>
      </div>

      {/* Tracker Input Card (Starts Empty) */}
      <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setActiveAppId(searchId.trim());
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={searchId}
              onChange={(e) => setSearchId(e.target.value)}
              placeholder="Enter Application Number (e.g. RUC/2027/0001)"
              className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-sm font-mono focus:border-[#d3121d] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#d3121d] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#b00e17]"
          >
            Check Status <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        {applications.length > 0 && (
          <div className="flex flex-wrap gap-1.5 items-center text-[11px]">
            <span className="font-semibold text-slate-500 mr-1">Your submitted IDs:</span>
            {applications.slice(0, 6).map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={() => {
                  setSearchId(app.id);
                  setActiveAppId(app.id);
                }}
                className={`rounded-md border px-2 py-1 font-mono font-bold transition-colors ${
                  trackedApp?.id === app.id
                    ? 'bg-[#071A3D] text-white border-[#071A3D]'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {app.id}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Result Timeline */}
      {trackedApp && progress ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 shadow-xs space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-base font-black text-[#0B2D6E]">{trackedApp.id}</span>
                <span className={`rounded-md border px-2.5 py-0.5 text-[11px] font-bold ${statusBadgeClass(trackedApp.status)}`}>
                  {trackedApp.status}
                </span>
              </div>
              <h3 className="text-lg font-extrabold text-slate-900 mt-1">{trackedApp.serviceType}</h3>
              <p className="text-xs text-slate-600 mt-0.5">
                <strong>Applicant:</strong> {trackedApp.applicantName} · <strong>Submitted On:</strong>{' '}
                <span className="font-mono">{trackedApp.submittedAtLabel || trackedApp.date}</span>
              </p>
              <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-blue-50 border border-blue-200 px-3 py-1.5 text-xs font-bold text-[#0B2D6E]">
                <MapPin className="h-3.5 w-3.5 text-[#d3121d] shrink-0" />
                <span>Abhi Application Kahan Hai: {currentLocation}</span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onViewSlip(trackedApp)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#071A3D] px-4 py-2 text-xs font-bold text-white hover:bg-[#0B2D6E]"
              >
                <Eye className="h-3.5 w-3.5" /> View Slip
              </button>
              <button
                type="button"
                onClick={() => onDownloadReceipt(trackedApp)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#d3121d] px-4 py-2 text-xs font-bold text-white hover:bg-[#b00e17]"
              >
                <Download className="h-3.5 w-3.5" /> Download Slip PDF
              </button>
            </div>
          </div>

          {/* Progress Bar + 4 Steps */}
          <div className="space-y-2">
            <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  progress.rejected ? 'bg-rose-600' : progress.step === 4 ? 'bg-emerald-600' : 'bg-[#0044CC]'
                }`}
                style={{ width: `${progress.percent}%` }}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3">
              {steps.map((s) => {
                const done = s.num <= progress.step && !(progress.rejected && s.num === 4);
                const isRejectStep = progress.rejected && s.num === 3;
                return (
                  <div
                    key={s.num}
                    className={`rounded-xl border p-3.5 flex items-start gap-2.5 ${
                      isRejectStep
                        ? 'bg-rose-50 border-rose-200'
                        : done
                        ? 'bg-emerald-50/70 border-emerald-200'
                        : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    {isRejectStep ? (
                      <XCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                    ) : done ? (
                      <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
                    ) : s.num === progress.step + 1 ? (
                      <Clock className="h-5 w-5 text-amber-500 shrink-0 mt-0.5" />
                    ) : (
                      <AlertCircle className="h-5 w-5 text-slate-300 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="text-xs font-extrabold text-slate-900">
                        Step {s.num}: {s.title}
                      </div>
                      <div className="text-[11px] text-slate-600 mt-0.5">{s.sub}</div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Requested Changes Table */}
          {trackedApp.changes && trackedApp.changes.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-500">
                Changes Applied (Pehle → Abhi)
              </h4>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#0B2D6E] text-white">
                    <tr>
                      <th className="py-2 px-3">Field</th>
                      <th className="py-2 px-3">Previous Value</th>
                      <th className="py-2 px-3">Requested New Value</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {trackedApp.changes.map((c) => (
                      <tr key={c.field}>
                        <td className="py-2 px-3 font-bold text-slate-900">{c.label}</td>
                        <td className="py-2 px-3 text-slate-500">{c.oldValue}</td>
                        <td className="py-2 px-3 font-bold text-emerald-700">{c.newValue}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Stage History Log */}
          {trackedApp.stageHistory && trackedApp.stageHistory.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-100">
              <h4 className="text-xs font-black uppercase tracking-wider text-slate-500">
                Stage History &amp; Timestamps
              </h4>
              <div className="space-y-2">
                {trackedApp.stageHistory.map((ev, i) => (
                  <div
                    key={`${ev.stage}-${ev.atMs}-${i}`}
                    className="flex flex-wrap items-start justify-between gap-2 rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-extrabold text-slate-900">{ev.stage}</span>
                      {ev.note && <p className="text-[11px] text-slate-600 mt-0.5">{ev.note}</p>}
                    </div>
                    <span className="font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {ev.atLabel}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center">
          <Search className="h-10 w-10 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-bold text-slate-700">
            {trimmedQuery ? `Application "${activeAppId.trim()}" nahi mila` : 'Apna Application Number daal kar status check karein'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {trimmedQuery
              ? 'Kripya RUC/2027/xxxx number sahi se check karein ya upar di gayi list se chunein.'
              : 'Yahan pehle se koi number dala nahi gaya hai. Upar search box me apna RUC/2027/xxxx number likhein.'}
          </p>
        </div>
      )}
    </div>
  );
}
