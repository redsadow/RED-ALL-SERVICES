import React from 'react';
import { Send, MessageCircle, ShieldCheck, BellRing, Sparkles } from 'lucide-react';
import { AdminChatMessage, UserProfile } from '../../types/portal';
import { UserAvatar } from '../UserAvatar';

/* ---------------- Public User ↔ Admin Support Chat ---------------- */
interface AdminSupportChatProps {
  user: UserProfile;
  messages: AdminChatMessage[];
  onSendMessage: (text: string) => void;
  onMarkRead: () => void;
}

const QUICK_PROMPTS = [
  'Hello Admin, I need help with my application.',
  'How long does document approval take?',
  'Please check my account status.',
];

export function AdminSupportChat({
  user,
  messages,
  onSendMessage,
  onMarkRead,
}: AdminSupportChatProps) {
  const [draft, setDraft] = React.useState('');
  const bottomRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    onMarkRead();
  }, [onMarkRead, messages.length]);

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    onSendMessage(text);
    setDraft('');
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900">Admin Support</h2>
        <p className="text-xs sm:text-sm text-slate-600">
          Chat directly with the RED ALL SERVICE Admin team for quick help.
        </p>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden flex flex-col h-[560px] max-h-[72vh]">
        {/* Chat Header */}
        <div className="bg-gradient-to-r from-[#071A3D] to-[#0f2d63] px-5 py-3.5 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <span className="h-10 w-10 rounded-full bg-[#d3121d] flex items-center justify-center shrink-0">
              <ShieldCheck className="h-5 w-5 text-white" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold">Admin Support Desk</h3>
              <p className="text-[11px] text-emerald-300 font-semibold flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                Ready to assist @{user.username}
              </p>
            </div>
          </div>
          <span className="text-[11px] font-semibold text-slate-300 hidden sm:inline">
            {messages.length} message{messages.length === 1 ? '' : 's'}
          </span>
        </div>

        {/* Messages Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 bg-slate-50/70 space-y-3">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4">
              <div className="h-14 w-14 rounded-2xl bg-rose-50 text-[#d3121d] flex items-center justify-center mb-3">
                <MessageCircle className="h-7 w-7" />
              </div>
              <p className="text-sm font-extrabold text-slate-800">Start a conversation with Admin</p>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                Send a message below and the Admin team can reply right back from the Admin Control Panel.
              </p>
              <div className="flex flex-wrap justify-center gap-2 mt-4">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => onSendMessage(prompt)}
                    className="rounded-xl bg-white border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-[#d3121d] hover:text-[#d3121d] transition-colors"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.sender === 'user';
              const isAi = msg.sender === 'ai';
              return (
                <div
                  key={msg.id}
                  className={`flex items-end gap-2 ${isUser ? 'justify-end' : 'justify-start'}`}
                >
                  {!isUser && (
                    <span
                      className={`h-7 w-7 rounded-full text-white flex items-center justify-center shrink-0 ${
                        isAi ? 'bg-violet-600' : 'bg-[#071A3D]'
                      }`}
                    >
                      {isAi ? (
                        <Sparkles className="h-3.5 w-3.5" />
                      ) : (
                        <ShieldCheck className="h-3.5 w-3.5" />
                      )}
                    </span>
                  )}
                  <div
                    className={`max-w-[82%] sm:max-w-[70%] rounded-2xl px-4 py-2.5 shadow-xs ${
                      isUser
                        ? 'bg-[#d3121d] text-white rounded-br-md'
                        : isAi
                        ? 'bg-violet-50 border border-violet-200 text-slate-900 rounded-bl-md'
                        : 'bg-white border border-slate-200 text-slate-900 rounded-bl-md'
                    }`}
                  >
                    <div
                      className={`text-[10px] font-bold mb-0.5 ${
                        isUser
                          ? 'text-rose-100'
                          : isAi
                          ? 'text-violet-700'
                          : 'text-[#0044CC]'
                      }`}
                    >
                      {isUser
                        ? `${user.fullName} (@${user.username})`
                        : isAi
                        ? 'AI Support Assistant'
                        : 'Admin Officer'}
                    </div>
                    <p className="text-sm leading-relaxed whitespace-pre-wrap break-words">
                      {msg.text}
                    </p>
                    <div
                      className={`text-[10px] mt-1 text-right ${
                        isUser ? 'text-rose-200' : 'text-slate-400'
                      }`}
                    >
                      {msg.timestamp}
                    </div>
                  </div>
                  {isUser && (
                    <UserAvatar
                      avatarType={user.avatarType}
                      avatarValue={user.avatarValue}
                      avatarBg={user.avatarBg}
                      alt={user.fullName}
                      sizeClass="h-7 w-7 shrink-0"
                      textClass="text-sm"
                    />
                  )}
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {/* Composer */}
        <form
          onSubmit={handleSend}
          className="p-3 sm:p-4 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
        >
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Type your message to Admin..."
            className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#d3121d] focus:bg-white focus:outline-none"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#d3121d] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#b00e17] disabled:opacity-50 transition-colors shrink-0"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}

/* ---------------- Admin Control Panel Support Chat Inbox ---------------- */
interface AdminChatInboxProps {
  messages: AdminChatMessage[];
  users?: UserProfile[];
  onReply: (userId: string, userName: string, text: string) => void;
  onMarkThreadRead: (userId: string) => void;
}

export function AdminChatInbox({
  messages,
  users = [],
  onReply,
  onMarkThreadRead,
}: AdminChatInboxProps) {
  const userMap = React.useMemo(() => {
    const map = new Map<string, UserProfile>();
    users.forEach((u) => map.set(u.id, u));
    return map;
  }, [users]);

  const threads = React.useMemo(() => {
    const map = new Map<
      string,
      {
        userId: string;
        userName: string;
        username: string;
        mobile?: string;
        problemCategory?: string;
        isGuest?: boolean;
        avatarType: UserProfile['avatarType'];
        avatarValue: string;
        avatarBg?: string;
        messages: AdminChatMessage[];
        unread: number;
        lastAt: string;
      }
    >();
    messages.forEach((m) => {
      const profile = userMap.get(m.userId);
      const existing = map.get(m.userId);
      const isUnread = m.sender === 'user' && !m.readByAdmin;
      if (existing) {
        existing.messages.push(m);
        if (isUnread) existing.unread += 1;
        existing.lastAt = m.timestamp;
        if (!existing.mobile && m.userMobile) existing.mobile = m.userMobile;
        if (!existing.problemCategory && m.problemCategory) {
          existing.problemCategory = m.problemCategory;
        }
      } else {
        map.set(m.userId, {
          userId: m.userId,
          userName: profile?.fullName || m.userName,
          username: profile?.username || m.userUsername || m.userId,
          mobile: profile?.mobile || m.userMobile,
          problemCategory: m.problemCategory,
          isGuest: m.isGuest ?? !profile,
          avatarType: profile?.avatarType || m.userAvatarType || 'emoji',
          avatarValue: profile?.avatarValue || m.userAvatarValue || '🙋',
          avatarBg: profile?.avatarBg || m.userAvatarBg || 'bg-amber-100',
          messages: [m],
          unread: isUnread ? 1 : 0,
          lastAt: m.timestamp,
        });
      }
    });
    return Array.from(map.values());
  }, [messages, userMap]);

  const [selectedUserId, setSelectedUserId] = React.useState<string>('');
  const [reply, setReply] = React.useState('');

  const activeThread = threads.find((t) => t.userId === selectedUserId) || null;

  React.useEffect(() => {
    if (activeThread && activeThread.unread > 0) {
      onMarkThreadRead(activeThread.userId);
    }
  }, [activeThread, onMarkThreadRead]);

  const handleSendReply = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || !reply.trim()) return;
    onReply(activeThread.userId, activeThread.userName, reply.trim());
    setReply('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* User Thread List with Avatars, Name, User ID & Unread Pop Badge */}
      <div className="lg:col-span-4 rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden flex flex-col max-h-[560px]">
        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-slate-900">User Support Chats</h2>
          <span className="text-[11px] font-bold text-slate-500">{threads.length} user(s)</span>
        </div>
        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {threads.length === 0 ? (
            <div className="p-8 text-center">
              <MessageCircle className="h-9 w-9 text-slate-300 mx-auto mb-2" />
              <p className="text-xs font-bold text-slate-600">No user messages yet</p>
              <p className="text-[11px] text-slate-400 mt-1">
                When a user writes in Admin Support, their photo, name, and User ID appear here.
              </p>
            </div>
          ) : (
            threads.map((t) => {
              const lastMsg = t.messages[t.messages.length - 1];
              const active = activeThread?.userId === t.userId;
              return (
                <button
                  key={t.userId}
                  type="button"
                  onClick={() => setSelectedUserId(t.userId)}
                  className={`w-full p-3.5 text-left transition-colors flex items-center gap-3 ${
                    active ? 'bg-blue-50 border-l-4 border-[#0044CC]' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="relative shrink-0">
                    <UserAvatar
                      avatarType={t.avatarType}
                      avatarValue={t.avatarValue}
                      avatarBg={t.avatarBg}
                      alt={t.userName}
                      sizeClass="h-11 w-11 ring-2 ring-white shadow-xs"
                      textClass="text-2xl"
                    />
                    {t.unread > 0 && (
                      <span
                        title={`${t.unread} unread message(s)`}
                        className="absolute -top-1 -right-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[#E11D2E] px-1 text-[10px] font-black text-white shadow-md animate-pulse"
                      >
                        {t.unread}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-slate-900 truncate">
                        {t.userName}
                      </span>
                      {t.unread > 0 && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-rose-100 px-1.5 py-0.5 text-[9px] font-black text-[#E11D2E] shrink-0">
                          <BellRing className="h-2.5 w-2.5" /> New
                        </span>
                      )}
                    </div>
                    <p className="text-[10px] font-mono font-bold text-[#0044CC] truncate">
                      @{t.username}{t.mobile ? ` · ${t.mobile}` : ''}
                    </p>
                    {t.problemCategory && (
                      <span className="inline-block mt-0.5 rounded bg-rose-50 border border-rose-200 px-1.5 py-0.5 text-[9px] font-bold text-[#d3121d] truncate max-w-full">
                        {t.problemCategory}
                      </span>
                    )}
                    <p className="text-[11px] text-slate-500 truncate mt-0.5">
                      {lastMsg?.text}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Active Conversation — One-by-One Message Bubbles with Avatars */}
      <div className="lg:col-span-8 rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden flex flex-col h-[560px]">
        {!activeThread ? (
          <div className="h-full flex flex-col items-center justify-center text-center p-8">
            <MessageCircle className="h-12 w-12 text-slate-200 mb-3" />
            <p className="text-sm font-bold text-slate-700">Select a user conversation</p>
            <p className="text-xs text-slate-400 mt-1">
              Unread user icons display a live notification badge until opened.
            </p>
          </div>
        ) : (
          <>
            <div className="bg-[#071A3D] px-5 py-3 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <UserAvatar
                  avatarType={activeThread.avatarType}
                  avatarValue={activeThread.avatarValue}
                  avatarBg={activeThread.avatarBg}
                  alt={activeThread.userName}
                  sizeClass="h-10 w-10 ring-2 ring-white/25 shrink-0"
                  textClass="text-xl"
                />
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold truncate">{activeThread.userName}</h3>
                  <p className="text-[11px] text-slate-300 font-mono truncate">
                    @{activeThread.username}
                    {activeThread.mobile ? ` · ${activeThread.mobile}` : ''} · {activeThread.messages.length} message(s)
                  </p>
                </div>
              </div>
              {activeThread.problemCategory && (
                <span className="rounded-lg bg-rose-500/20 border border-rose-300/30 px-2.5 py-1 text-[10px] font-bold text-rose-100 shrink-0 max-w-[180px] truncate">
                  {activeThread.problemCategory}
                </span>
              )}
            </div>
            <div className="flex-1 overflow-y-auto p-4 bg-slate-50 space-y-3">
              {activeThread.messages.map((msg) => {
                const isAdmin = msg.sender === 'admin';
                const isAi = msg.sender === 'ai';
                return (
                  <div
                    key={msg.id}
                    className={`flex items-end gap-2 ${isAdmin ? 'justify-end' : 'justify-start'}`}
                  >
                    {!isAdmin &&
                      (isAi ? (
                        <span className="h-8 w-8 rounded-full bg-violet-600 text-white flex items-center justify-center shrink-0">
                          <Sparkles className="h-4 w-4" />
                        </span>
                      ) : (
                        <UserAvatar
                          avatarType={activeThread.avatarType}
                          avatarValue={activeThread.avatarValue}
                          avatarBg={activeThread.avatarBg}
                          alt={activeThread.userName}
                          sizeClass="h-8 w-8 shrink-0"
                          textClass="text-base"
                        />
                      ))}
                    <div
                      className={`max-w-[78%] rounded-2xl px-4 py-2.5 shadow-xs ${
                        isAdmin
                          ? 'bg-[#0044CC] text-white rounded-br-md'
                          : isAi
                          ? 'bg-violet-50 border border-violet-200 text-slate-900 rounded-bl-md'
                          : 'bg-white border border-slate-200 text-slate-900 rounded-bl-md'
                      }`}
                    >
                      <div
                        className={`text-[10px] font-bold mb-0.5 ${
                          isAdmin
                            ? 'text-blue-100'
                            : isAi
                            ? 'text-violet-700'
                            : 'text-[#d3121d]'
                        }`}
                      >
                        {isAdmin
                          ? 'Admin Officer'
                          : isAi
                          ? 'AI Support Assistant'
                          : `${activeThread.userName} (@${activeThread.username})`}
                      </div>
                      <p className="text-sm whitespace-pre-wrap break-words">{msg.text}</p>
                      <div
                        className={`text-[10px] mt-1 text-right ${
                          isAdmin ? 'text-blue-200' : 'text-slate-400'
                        }`}
                      >
                        {msg.timestamp}
                      </div>
                    </div>
                    {isAdmin && (
                      <span className="h-8 w-8 rounded-full bg-[#071A3D] text-white flex items-center justify-center shrink-0">
                        <ShieldCheck className="h-4 w-4" />
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
            <form
              onSubmit={handleSendReply}
              className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
            >
              <input
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                placeholder={`Reply to ${activeThread.userName}...`}
                className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#0044CC] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={!reply.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0044CC] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#003399] disabled:opacity-50"
              >
                <Send className="h-4 w-4" /> Reply
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
