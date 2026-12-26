import React from 'react';
import { Bell, Trash2, Check, X, ShieldAlert, Clock } from 'lucide-react';
import { NotificationItem } from '../types/portal';

interface NotificationPopProps {
  open: boolean;
  notifications: NotificationItem[];
  readIds?: string[];
  mode: 'admin' | 'public';
  onClose: () => void;
  onViewAll: () => void;
  onDelete?: (id: string) => void;
  onMarkRead?: (id: string) => void;
}

/**
 * Compact floating Notification Pop card (styled like the crisp white OTP pop)
 * shown when clicking the Bell icon in Admin or Public Dashboard.
 */
export function NotificationPop({
  open,
  notifications,
  readIds = [],
  mode,
  onClose,
  onViewAll,
  onDelete,
  onMarkRead,
}: NotificationPopProps) {
  if (!open) return null;
  const readSet = new Set(readIds);
  const items = notifications.slice(0, 6);

  return (
    <div
      role="dialog"
      aria-label="Notifications Popup"
      className="fixed top-16 right-4 z-[1240] w-[336px] max-w-[calc(100vw-2rem)] rounded-3xl bg-white shadow-[0_18px_48px_rgba(15,23,42,0.20)] border border-slate-100 overflow-hidden animate-[slideIn_.22s_ease-out]"
    >
      <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/70">
        <div className="flex items-center gap-2">
          <span className="h-8 w-8 rounded-xl bg-[#eb5a28] text-white flex items-center justify-center shrink-0">
            <Bell className="h-4 w-4" />
          </span>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 leading-tight">Notifications</h3>
            <p className="text-[10px] font-semibold text-slate-500">
              {notifications.length} total
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close notifications popup"
          className="rounded-full p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="max-h-[300px] overflow-y-auto divide-y divide-slate-100">
        {items.length === 0 ? (
          <div className="px-5 py-8 text-center">
            <Bell className="h-8 w-8 text-slate-200 mx-auto mb-2" />
            <p className="text-xs font-bold text-slate-600">No notifications yet</p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {mode === 'admin'
                ? 'Sent announcements will appear here.'
                : 'Alerts sent by Admin will appear here.'}
            </p>
          </div>
        ) : (
          items.map((n) => {
            const isRead = mode === 'admin' ? n.read : readSet.has(n.id) || n.read;
            return (
              <div
                key={n.id}
                className={`px-4 py-3 flex items-start justify-between gap-2 ${
                  !isRead ? 'bg-orange-50/60' : 'bg-white'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    {!isRead && <span className="h-2 w-2 rounded-full bg-[#eb5a28] shrink-0" />}
                    <p className="text-xs font-extrabold text-slate-900 truncate">{n.title}</p>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-0.5 line-clamp-2">{n.message}</p>
                  <p className="text-[10px] text-slate-400 mt-1">
                    {n.date}
                    {mode === 'admin' ? ` · ${n.target}` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  {mode === 'public' && !isRead && onMarkRead && (
                    <button
                      type="button"
                      onClick={() => onMarkRead(n.id)}
                      aria-label="Mark notification read"
                      className="rounded-lg p-1.5 text-emerald-600 hover:bg-emerald-50"
                    >
                      <Check className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {mode === 'admin' && onDelete && (
                    <button
                      type="button"
                      onClick={() => onDelete(n.id)}
                      aria-label={`Delete ${n.title}`}
                      className="rounded-lg p-1.5 text-[#E11D2E] hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      <div className="p-3 border-t border-slate-100 bg-white">
        <button
          type="button"
          onClick={() => {
            onViewAll();
            onClose();
          }}
          className="w-full rounded-xl bg-[#eb5a28] hover:bg-[#d64c1c] py-2 text-xs font-extrabold text-white transition-colors"
        >
          Open All Notifications
        </button>
      </div>
    </div>
  );
}

interface AlertPopProps {
  open: boolean;
  title: string;
  message: string;
  tone?: 'warning' | 'timer';
  onClose: () => void;
}

/**
 * Compact floating OTP-style Alert Pop (used for closed registrations and 2-second login timer alert).
 */
export function FloatingAlertPop({
  open,
  title,
  message,
  tone = 'warning',
  onClose,
}: AlertPopProps) {
  if (!open) return null;
  return (
    <div
      role="alertdialog"
      aria-label={title}
      className="fixed top-5 right-5 z-[1260] w-[328px] max-w-[calc(100vw-2rem)] rounded-3xl bg-white px-5 py-4 shadow-[0_18px_48px_rgba(15,23,42,0.22)] border border-slate-100 animate-[slideIn_.22s_ease-out]"
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss alert"
        className="absolute top-3.5 right-3.5 rounded-full p-1 text-slate-300 hover:bg-slate-100 hover:text-slate-600"
      >
        <X className="h-4 w-4" />
      </button>
      <div className="flex flex-col items-center text-center">
        <span
          className={`h-11 w-11 rounded-2xl flex items-center justify-center mb-2.5 text-white ${
            tone === 'timer' ? 'bg-amber-500' : 'bg-[#eb5a28]'
          }`}
        >
          {tone === 'timer' ? <Clock className="h-5 w-5" /> : <ShieldAlert className="h-5 w-5" />}
        </span>
        <h3 className="text-base font-extrabold text-slate-900">{title}</h3>
        <p className="text-xs font-semibold text-slate-600 mt-1 leading-relaxed">{message}</p>
        <button
          type="button"
          onClick={onClose}
          className="mt-3.5 w-full rounded-xl bg-[#eb5a28] hover:bg-[#d64c1c] py-2 text-xs font-extrabold text-white transition-colors"
        >
          OK
        </button>
      </div>
    </div>
  );
}
