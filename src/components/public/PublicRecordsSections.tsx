import React from 'react';
import {
  Download,
  FileText,
  History,
  Trash2,
  Bell,
  CheckCheck,
  Headset,
  Phone,
  Mail,
  AtSign,
  Send,
  Lock,
  Eye,
  EyeOff,
  CheckCircle2,
  ChevronDown,
  Search,
  ShieldCheck,
} from 'lucide-react';
import {
  ApplicationRecord,
  NotificationItem,
  SupportTicket,
  UserHistoryItem,
  UserProfile,
  WebsiteSettings,
} from '../../types/portal';
import { getPasswordStrength, validatePasswordChange } from '../../utils/portalLogic';
import { isSupabaseConfigured } from '../../lib/supabaseClient';
import { signInWithSupabaseAuth } from '../../utils/supabaseSync';
import { textToPdf, triggerDownload, sanitizeFilename } from '../../utils/pdfTools';

/* ---------------- 08. Download Documents ---------------- */
interface DownloadDocumentsSectionProps {
  applications: ApplicationRecord[];
  onDownloadReceipt: (app: ApplicationRecord) => void;
  onNotify: (msg: string) => void;
}

export function DownloadDocumentsSection({
  applications,
  onDownloadReceipt,
  onNotify,
}: DownloadDocumentsSectionProps) {
  const [query, setQuery] = React.useState('');
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const docs = applications.filter(
    (a) =>
      !query.trim() ||
      a.id.toLowerCase().includes(query.toLowerCase()) ||
      a.serviceType.toLowerCase().includes(query.toLowerCase()) ||
      a.category.toLowerCase().includes(query.toLowerCase())
  );

  const handleDownloadCertificate = async (app: ApplicationRecord) => {
    setBusyId(app.id);
    try {
      const content = [
        'RED ALL SERVICE — DIGITAL ACKNOWLEDGEMENT / CERTIFICATE COPY',
        '==============================================================',
        `Application ID : ${app.id}`,
        `Applicant Name : ${app.applicantName}`,
        `Mobile Number  : ${app.mobile}`,
        `Service Name   : ${app.serviceType}`,
        `Category       : ${app.category}`,
        `Submitted Date : ${app.date}`,
        `Service Fee    : INR ${app.fee}`,
        `Current Status : ${app.status}`,
        '',
        app.status === 'Approved' || app.status === 'Verified'
          ? 'This application has been verified and approved. Keep this PDF copy for your records.'
          : 'This is a digital acknowledgement receipt. Final official document is available after approval on the respective government portal.',
        '',
        '© 2027 RED ALL SERVICE • Powered by RED SADOW',
      ].join('\n');
      const blob = await textToPdf(`${app.serviceType} (${app.id})`, content);
      triggerDownload(blob, `${sanitizeFilename(app.id)}_${sanitizeFilename(app.category)}.pdf`);
      onNotify(`Downloaded ${app.id} PDF copy.`);
    } catch {
      onNotify('Could not generate PDF document.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Download Documents</h2>
          <p className="text-xs sm:text-sm text-slate-600">
            Download receipts, acknowledgements, and approved PDF copies anytime.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search documents..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs focus:border-[#d3121d] focus:outline-none"
          />
        </div>
      </div>

      {docs.length === 0 ? (
        <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center">
          <FileText className="h-10 w-10 text-slate-300 mx-auto mb-2" />
          <p className="text-sm font-bold text-slate-700">No documents available</p>
          <p className="text-xs text-slate-500 mt-1">
            Submit an application or adjust your search query.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {docs.map((app) => (
            <div
              key={app.id}
              className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs flex flex-col justify-between gap-4 hover:border-slate-300 transition-colors"
            >
              <div className="flex items-start gap-3">
                <div
                  className={`h-11 w-11 rounded-xl flex items-center justify-center shrink-0 text-white ${
                    app.status === 'Approved' || app.status === 'Verified' ? 'bg-emerald-600' : 'bg-[#071A3D]'
                  }`}
                >
                  <FileText className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold text-[#0044CC]">{app.id}</span>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-md border ${
                        app.status === 'Approved' || app.status === 'Verified'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {app.status === 'Approved' || app.status === 'Verified' ? 'Verified PDF' : 'Slip PDF'}
                    </span>
                  </div>
                  <h3 className="text-sm font-extrabold text-slate-900 mt-0.5 truncate">
                    {app.serviceType}
                  </h3>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {app.applicantName} · {app.date} · {app.category}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={busyId === app.id}
                  onClick={() => handleDownloadCertificate(app)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#d3121d] py-2 px-3 text-xs font-bold text-white hover:bg-[#b00e17] disabled:opacity-60"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{app.status === 'Approved' || app.status === 'Verified' ? 'Download Document PDF' : 'Download Slip PDF'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDownloadReceipt(app)}
                  className="rounded-xl bg-slate-100 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200"
                >
                  Receipt
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- 09. History ---------------- */
interface HistorySectionProps {
  items: UserHistoryItem[];
  onClear: () => void;
}

export function HistorySection({ items, onClear }: HistorySectionProps) {
  const [cat, setCat] = React.useState<'all' | UserHistoryItem['category']>('all');

  const filtered = items.filter((i) => cat === 'all' || i.category === cat);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Activity History</h2>
          <p className="text-xs sm:text-sm text-slate-600">
            Timeline of your logins, tools used, applications, downloads, and profile updates.
          </p>
        </div>
        {items.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear History
          </button>
        )}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {([
          { id: 'all', label: 'All' },
          { id: 'service', label: 'Services & Tools' },
          { id: 'application', label: 'Applications' },
          { id: 'document', label: 'Downloads' },
          { id: 'profile', label: 'Profile & Security' },
          { id: 'support', label: 'Support' },
          { id: 'auth', label: 'Logins' },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setCat(t.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
              cat === t.id
                ? 'bg-[#071A3D] text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-xs divide-y divide-slate-100">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <History className="h-10 w-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700">No activity recorded yet</p>
            <p className="text-xs text-slate-500 mt-1">
              Open a tool, download a document, or submit an application to see it here.
            </p>
          </div>
        ) : (
          filtered.map((item) => (
            <div key={item.id} className="p-4 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-extrabold text-slate-900">{item.title}</span>
                  <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                    {item.category}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-0.5">{item.detail}</p>
              </div>
              <span className="text-[11px] font-mono text-slate-400 shrink-0 whitespace-nowrap">
                {item.timestamp}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/* ---------------- 10. Notifications ---------------- */
interface NotificationsSectionProps {
  notifications: NotificationItem[];
  readIds: string[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
}

export function NotificationsSection({
  notifications,
  readIds,
  onMarkRead,
  onMarkAllRead,
}: NotificationsSectionProps) {
  const [filter, setFilter] = React.useState<'all' | 'unread'>('all');
  const readSet = new Set(readIds);

  const visible = notifications.filter((n) => {
    if (filter === 'unread' && (readSet.has(n.id) || n.read)) return false;
    return true;
  });

  const unreadCount = notifications.filter((n) => !readSet.has(n.id) && !n.read).length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-extrabold text-slate-900">Notifications</h2>
          <p className="text-xs sm:text-sm text-slate-600">
            Official portal updates, alerts, and announcements ({unreadCount} unread).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg bg-white border border-slate-200 p-0.5">
            {(['all', 'unread'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`rounded-md px-3 py-1.5 text-xs font-bold capitalize ${
                  filter === f ? 'bg-[#d3121d] text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#071A3D] px-3 py-2 text-xs font-bold text-white hover:bg-[#0B2960]"
            >
              <CheckCheck className="h-3.5 w-3.5" /> Mark All Read
            </button>
          )}
        </div>
      </div>

      <div className="space-y-3">
        {visible.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-10 text-center">
            <Bell className="h-10 w-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-slate-700">You&apos;re all caught up!</p>
            <p className="text-xs text-slate-500 mt-1">No unread notifications right now.</p>
          </div>
        ) : (
          visible.map((note) => {
            const isRead = readSet.has(note.id) || note.read;
            return (
              <div
                key={note.id}
                className={`rounded-2xl border p-4 shadow-xs flex flex-col sm:flex-row sm:items-start justify-between gap-3 ${
                  isRead ? 'bg-white border-slate-200' : 'bg-rose-50/50 border-rose-200'
                }`}
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div
                    className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${
                      isRead ? 'bg-slate-100 text-slate-500' : 'bg-[#d3121d] text-white'
                    }`}
                  >
                    <Bell className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-extrabold text-slate-900">{note.title}</h3>
                      {!isRead && (
                        <span className="rounded-md bg-[#d3121d] px-1.5 py-0.5 text-[10px] font-bold text-white">
                          NEW
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 mt-1">{note.message}</p>
                    <p className="text-[11px] text-slate-400 mt-1.5">
                      {note.date} · Target: {note.target}
                    </p>
                  </div>
                </div>
                {!isRead && (
                  <button
                    type="button"
                    onClick={() => onMarkRead(note.id)}
                    className="self-start shrink-0 rounded-lg bg-white border border-slate-200 px-3 py-1.5 text-[11px] font-bold text-slate-700 hover:bg-slate-50"
                  >
                    Mark Read
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}

/* ---------------- 11. Help & Support ---------------- */
interface SupportSectionProps {
  user: UserProfile;
  settings: WebsiteSettings;
  tickets: SupportTicket[];
  onSubmitTicket: (ticket: SupportTicket) => void;
}

const FAQS = [
  {
    q: 'How do I download my PDF pages as JPG/PNG images?',
    a: 'Open PDF Services → PDF to JPG / Image, upload your PDF, pick JPG or PNG, and click Process. Every page downloads directly as an image file (no ZIP).',
  },
  {
    q: 'Where do official Aadhaar, PAN, Voter ID, RTPS & Land links open?',
    a: 'Every government service card opens the official government portal directly in a new secure tab.',
  },
  {
    q: 'How can I track an application I submitted here?',
    a: 'Go to Application Status in the left menu and enter your Application ID or select one of your submitted applications.',
  },
  {
    q: 'How do I update my profile photo or emoji?',
    a: 'Open My Profile/Edit Profile, click Edit Profile, and upload your photo or choose from 25 built-in emojis.',
  },
];

export function SupportSection({
  user,
  settings,
  tickets,
  onSubmitTicket,
}: SupportSectionProps) {
  const [subject, setSubject] = React.useState('');
  const [category, setCategory] = React.useState('General Help');
  const [message, setMessage] = React.useState('');
  const [openFaq, setOpenFaq] = React.useState<number | null>(0);
  const [submittedMsg, setSubmittedMsg] = React.useState('');

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;
    const ticket: SupportTicket = {
      id: `TKT-${Math.floor(1000 + Math.random() * 9000)}`,
      userId: user.id,
      userName: user.fullName,
      subject: subject.trim(),
      category,
      message: message.trim(),
      status: 'Open',
      createdAt: new Date().toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    onSubmitTicket(ticket);
    setSubject('');
    setMessage('');
    setSubmittedMsg(`Support request ${ticket.id} submitted successfully!`);
    setTimeout(() => setSubmittedMsg(''), 4000);
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900">Help &amp; Support</h2>
        <p className="text-xs sm:text-sm text-slate-600">
          Reach the RED ALL SERVICE helpdesk directly or send us a support request.
        </p>
      </div>

      {/* Direct Contact Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <a
          href={`tel:${settings.supportPhone.replace(/\s+/g, '')}`}
          className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs flex items-center gap-3 hover:border-[#d3121d] transition-colors"
        >
          <div className="h-11 w-11 rounded-xl bg-rose-50 text-[#d3121d] flex items-center justify-center shrink-0">
            <Phone className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-slate-500">Helpline Phone</p>
            <p className="text-sm font-extrabold text-slate-900 font-mono truncate">
              {settings.supportPhone}
            </p>
          </div>
        </a>
        <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs flex items-center gap-3">
          <div className="h-11 w-11 rounded-xl bg-blue-50 text-[#0044CC] flex items-center justify-center shrink-0">
            <AtSign className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-slate-500">Official Handle</p>
            <p className="text-sm font-extrabold text-slate-900 truncate">{settings.supportHandle}</p>
          </div>
        </div>
        <a
          href={`mailto:${settings.supportEmail}`}
          className="rounded-2xl bg-white border border-slate-200 p-4 shadow-xs flex items-center gap-3 hover:border-[#d3121d] transition-colors"
        >
          <div className="h-11 w-11 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <Mail className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-slate-500">Email Support</p>
            <p className="text-sm font-extrabold text-slate-900 truncate">{settings.supportEmail}</p>
          </div>
        </a>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Ticket Form */}
        <form
          onSubmit={handleSend}
          className="lg:col-span-6 rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-4"
        >
          <div className="flex items-center gap-2">
            <Headset className="h-5 w-5 text-[#d3121d]" />
            <h3 className="text-base font-extrabold text-slate-900">Submit Support Request</h3>
          </div>

          {submittedMsg && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs font-semibold text-emerald-700 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{submittedMsg}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Topic / Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#d3121d] focus:outline-none"
            >
              <option>General Help</option>
              <option>Application / Status</option>
              <option>PDF / Image Tool</option>
              <option>Profile / Login</option>
              <option>Document Download</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Subject *</label>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              required
              placeholder="Briefly describe your issue"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#d3121d] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Message *</label>
            <textarea
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              required
              placeholder="Write your question or Application ID details..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#d3121d] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#d3121d] py-2.5 text-xs font-bold text-white hover:bg-[#b00e17]"
          >
            <Send className="h-4 w-4" /> Send Support Ticket
          </button>
        </form>

        {/* FAQ + Recent Tickets */}
        <div className="lg:col-span-6 space-y-4">
          <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-2">
            <h3 className="text-base font-extrabold text-slate-900 mb-2">Frequently Asked Questions</h3>
            {FAQS.map((faq, idx) => (
              <div key={faq.q} className="rounded-xl border border-slate-200 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-bold text-slate-900 hover:bg-slate-50"
                >
                  <span>{faq.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 text-slate-500 shrink-0 transition-transform ${
                      openFaq === idx ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openFaq === idx && (
                  <div className="px-3.5 pb-3 text-xs text-slate-600 bg-slate-50/60">{faq.a}</div>
                )}
              </div>
            ))}
          </div>

          {tickets.length > 0 && (
            <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-2.5">
              <h3 className="text-sm font-extrabold text-slate-900">Your Recent Tickets</h3>
              {tickets.slice(0, 4).map((t) => (
                <div key={t.id} className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-mono font-bold text-[#071A3D]">{t.id}</span>
                    <span className="rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-bold text-emerald-700">
                      {t.status}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-slate-900 mt-1">{t.subject}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">{t.createdAt}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------------- 12. Change Password ---------------- */
interface ChangePasswordSectionProps {
  user: UserProfile;
  locked?: boolean;
  onChangePassword: (newPassword: string) => void | Promise<{ ok: boolean; error?: string }>;
}

export function ChangePasswordSection({ user, locked = false, onChangePassword }: ChangePasswordSectionProps) {
  const [currentPassword, setCurrentPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [confirmPassword, setConfirmPassword] = React.useState('');
  const [showCurrent, setShowCurrent] = React.useState(false);
  const [showNew, setShowNew] = React.useState(false);
  const [showConfirm, setShowConfirm] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [error, setError] = React.useState('');
  const [success, setSuccess] = React.useState('');

  const strength = getPasswordStrength(newPassword);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (locked) {
      setError('Password change has been locked by Admin.');
      return;
    }

    if (isSupabaseConfigured && !user.isDemo) {
      if (!currentPassword) {
        setError('Please enter your current password.');
        return;
      }
      const newPassErr = validatePasswordChange({
        actualCurrent: '',
        enteredCurrent: '',
        newPassword,
        confirmPassword,
        isDemo: true,
      });
      if (newPassErr) {
        setError(newPassErr);
        return;
      }
      setSaving(true);
      try {
        const verifyRes = await signInWithSupabaseAuth(user.email, currentPassword);
        if (!verifyRes.ok) {
          setError(
            verifyRes.error?.toLowerCase().includes('invalid login credentials')
              ? 'Current password is incorrect.'
              : verifyRes.error || 'Could not verify current password with Supabase Auth.'
          );
          return;
        }
        const updateRes = await onChangePassword(newPassword);
        if (updateRes && !updateRes.ok) {
          setError(updateRes.error || 'Failed to update password in Supabase Auth.');
          return;
        }
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setSuccess('Password updated & verified with Supabase Auth!');
      } finally {
        setSaving(false);
      }
      return;
    }

    const validationError = validatePasswordChange({
      actualCurrent: user.password,
      enteredCurrent: currentPassword,
      newPassword,
      confirmPassword,
      isDemo: user.isDemo,
    });
    if (validationError) {
      setError(validationError);
      return;
    }
    setSaving(true);
    try {
      const updateRes = await onChangePassword(newPassword);
      if (updateRes && !updateRes.ok) {
        setError(updateRes.error || 'Failed to update password.');
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccess('Password updated successfully!');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-xl space-y-5">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900">Change Password</h2>
        <p className="text-xs sm:text-sm text-slate-600">
          Keep your RED ALL SERVICE account secure with a strong password.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4"
      >
        {locked && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-bold text-amber-800 flex items-center gap-2">
            <Lock className="h-4 w-4 shrink-0" />
            <span>Password change has been locked by Admin.</span>
          </div>
        )}

        {user.isDemo && (
          <div className="rounded-xl bg-blue-50 border border-blue-200 px-3.5 py-2.5 text-xs text-blue-800 flex items-start gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-[#0044CC]" />
            <span>You are signed into a Demo Account — current password verification is optional.</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="rounded-xl bg-white border-2 border-red-500 px-3.5 py-2.5 text-xs font-bold text-red-600 shadow-sm"
          >
            <span className="block text-[10px] font-black uppercase tracking-wider text-red-600 mb-0.5">
              Error
            </span>
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div
            role="status"
            className="rounded-xl bg-[#0B2D6E] border-2 border-blue-400 px-3.5 py-2.5 text-xs font-bold text-emerald-300 flex items-start gap-2 shadow-sm"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
            <div>
              <span className="block text-[10px] font-black uppercase tracking-wider text-emerald-400">
                Success
              </span>
              <span>{success}</span>
            </div>
          </div>
        )}

        {!user.isDemo && (
          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1">Current Password *</label>
            <div className="relative">
              <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type={showCurrent ? 'text' : 'password'}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                required
                placeholder="Enter current password"
                className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-10 text-sm focus:border-[#d3121d] focus:outline-none"
              />
              <button
                type="button"
                aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
                onClick={() => setShowCurrent((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">New Password *</label>
          <div className="relative">
            <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type={showNew ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              placeholder="Min 6 characters"
              className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-10 text-sm focus:border-[#d3121d] focus:outline-none"
            />
            <button
              type="button"
              aria-label={showNew ? 'Hide new password' : 'Show new password'}
              onClick={() => setShowNew((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {newPassword && (
            <div className="mt-2 flex items-center gap-2">
              <div className="flex-1 grid grid-cols-3 gap-1">
                {[1, 2, 3].map((lvl) => (
                  <div
                    key={lvl}
                    className={`h-1.5 rounded-full ${
                      strength.score >= lvl
                        ? strength.score === 1
                          ? 'bg-rose-500'
                          : strength.score === 2
                          ? 'bg-amber-500'
                          : 'bg-emerald-500'
                        : 'bg-slate-200'
                    }`}
                  />
                ))}
              </div>
              <span className="text-[11px] font-bold text-slate-600">{strength.label}</span>
            </div>
          )}
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">Confirm New Password *</label>
          <div className="relative">
            <Lock className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type={showConfirm ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              placeholder="Re-enter new password"
              className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-10 text-sm focus:border-[#d3121d] focus:outline-none"
            />
            <button
              type="button"
              aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
              onClick={() => setShowConfirm((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={locked || saving}
          className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#d3121d] py-2.5 text-sm font-bold text-white hover:bg-[#b00e17] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {locked ? <Lock className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
          <span>{locked ? 'Password Locked by Admin' : saving ? 'Verifying & Updating...' : 'Update Password'}</span>
        </button>
      </form>
    </div>
  );
}
