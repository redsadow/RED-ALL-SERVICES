import React from 'react';
import {
  ArrowLeft,
  X,
  Send,
  Sparkles,
  ShieldCheck,
  MessageSquare,
  User,
  Phone,
  AlertCircle,
  Tag,
  RotateCcw,
} from 'lucide-react';
import { AdminChatMessage, UserProfile, WebsiteSettings } from '../types/portal';
import {
  buildAiSupportFallbackReply,
  findRegisteredUser,
  getEffectiveUserStatus,
  SUPPORT_PROBLEM_CATEGORIES,
} from '../utils/portalLogic';
import { askAiText } from '../utils/aiClient';

interface LoginHelpSupportModalProps {
  open: boolean;
  existingUsers: UserProfile[];
  settings: WebsiteSettings;
  chatMessages: AdminChatMessage[];
  initialIdentifier?: string;
  onSendChatMessage: (msg: AdminChatMessage) => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

interface GuestIdentity {
  userId: string;
  fullName: string;
  username: string;
  mobile: string;
  category: string;
  customCategory?: string;
  isGuest: boolean;
  avatarType: UserProfile['avatarType'];
  avatarValue: string;
  avatarBg?: string;
}

function nowTimeStr(): string {
  return new Date().toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function LoginHelpSupportModal({
  open,
  existingUsers,
  settings,
  chatMessages,
  initialIdentifier = '',
  onSendChatMessage,
  onClose,
  onNotify,
}: LoginHelpSupportModalProps) {
  const [identity, setIdentity] = React.useState<GuestIdentity | null>(null);
  const [fullName, setFullName] = React.useState('');
  const [username, setUsername] = React.useState(initialIdentifier);
  const [mobile, setMobile] = React.useState('');
  const [category, setCategory] = React.useState<string>(SUPPORT_PROBLEM_CATEGORIES[0]);
  const [customCategory, setCustomCategory] = React.useState('');
  const [formError, setFormError] = React.useState('');
  const [draft, setDraft] = React.useState('');
  const [aiThinking, setAiThinking] = React.useState(false);
  const bottomRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!open) return;
    if (!identity && initialIdentifier) {
      setUsername(initialIdentifier);
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, initialIdentifier, identity, onClose]);

  const threadMessages = React.useMemo(() => {
    if (!identity) return [];
    return chatMessages.filter((m) => m.userId === identity.userId);
  }, [chatMessages, identity]);

  React.useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [threadMessages.length, aiThinking]);

  if (!open) return null;

  const activeCategoryLabel =
    category === 'Other' && customCategory.trim()
      ? `Other: ${customCategory.trim()}`
      : category;

  const handleStartChat = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const cleanName = fullName.trim();
    const cleanUser = username.trim();
    const cleanMob = mobile.replace(/\D/g, '');
    if (cleanName.length < 2) {
      setFormError('Please enter your Full Name.');
      return;
    }
    if (cleanUser.length < 2) {
      setFormError('Please enter your User ID / Username.');
      return;
    }
    if (cleanMob.length < 7 || cleanMob.length > 15) {
      setFormError('Please enter a valid Mobile Number.');
      return;
    }
    if (category === 'Other' && !customCategory.trim()) {
      setFormError('Please describe your problem topic.');
      return;
    }

    const matched =
      findRegisteredUser(existingUsers, cleanUser) ||
      findRegisteredUser(existingUsers, cleanMob);

    const threadId = matched
      ? matched.id
      : `guest-${cleanUser.toLowerCase().replace(/[^a-z0-9]/g, '') || 'user'}-${cleanMob.slice(-4)}`;

    const nextIdentity: GuestIdentity = {
      userId: threadId,
      fullName: cleanName,
      username: cleanUser,
      mobile: cleanMob,
      category: activeCategoryLabel,
      customCategory: customCategory.trim(),
      isGuest: !matched,
      avatarType: matched?.avatarType || 'emoji',
      avatarValue: matched?.avatarValue || '🙋',
      avatarBg: matched?.avatarBg || 'bg-amber-100',
    };

    setIdentity(nextIdentity);

    // Send automatic smart AI greeting with live website status if this thread has no AI intro yet
    const alreadyStarted = chatMessages.some((m) => m.userId === threadId);
    if (!alreadyStarted) {
      const accountStatus = matched ? getEffectiveUserStatus(matched, Date.now()) : undefined;
      const welcomeText = buildAiSupportFallbackReply({
        category: nextIdentity.category,
        userMessage: '',
        userName: cleanName,
        allowRegistrations: settings.allowRegistrations,
        maintenanceMode: settings.maintenanceMode,
        otpRequiredForLogin: settings.otpRequiredForLogin,
        passwordLocked: settings.securityLocks.lockPassword || settings.securityLocks.lockEntireProfile,
        accountStatus,
      });
      onSendChatMessage({
        id: `ai-intro-${Date.now()}`,
        userId: nextIdentity.userId,
        userName: nextIdentity.fullName,
        userUsername: nextIdentity.username,
        userMobile: nextIdentity.mobile,
        problemCategory: nextIdentity.category,
        isGuest: nextIdentity.isGuest,
        userAvatarType: nextIdentity.avatarType,
        userAvatarValue: nextIdentity.avatarValue,
        userAvatarBg: nextIdentity.avatarBg,
        sender: 'ai',
        text: welcomeText,
        timestamp: nowTimeStr(),
        readByUser: true,
        readByAdmin: true,
      });
    }
    onNotify('Help & Support chat connected to AI & Admin!');
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identity) return;
    const text = draft.trim();
    if (!text) return;
    setDraft('');

    // 1. Save user message immediately so Admin Dashboard → Support Chat gets it live
    const userMsg: AdminChatMessage = {
      id: `chat-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      userId: identity.userId,
      userName: identity.fullName,
      userUsername: identity.username,
      userMobile: identity.mobile,
      problemCategory: identity.category,
      isGuest: identity.isGuest,
      userAvatarType: identity.avatarType,
      userAvatarValue: identity.avatarValue,
      userAvatarBg: identity.avatarBg,
      sender: 'user',
      text,
      timestamp: nowTimeStr(),
      readByUser: true,
      readByAdmin: false,
    };
    onSendChatMessage(userMsg);

    // 2. Ask AI for an automatic helpful website-aware reply
    setAiThinking(true);
    const matched = existingUsers.find((u) => u.id === identity.userId);
    const accountStatus = matched ? getEffectiveUserStatus(matched, Date.now()) : undefined;
    const locksActive = Object.entries(settings.securityLocks)
      .filter(([, v]) => Boolean(v))
      .map(([k]) => k)
      .join(', ');

    const systemInstruction = `You are the official Help & Support AI Assistant for "RED ALL SERVICE" citizen portal.
Always respond politely and clearly in simple Hindi/Hinglish (matching the user's language).
Explain website issues step-by-step and tell the user clearly if Admin has disabled anything.
Live Website Status:
- Portal Name: ${settings.portalName}
- Maintenance Mode: ${settings.maintenanceMode ? 'ON (website temporarily closed)' : 'OFF'}
- Public Registrations: ${settings.allowRegistrations ? 'ALLOWED' : 'CLOSED BY ADMIN'}
- Login OTP Required: ${settings.otpRequiredForLogin ? 'YES (6-digit OTP popup required)' : 'NO'}
- Admin Profile Locks Active: ${locksActive || 'None'}
- Helpline: ${settings.supportPhone}, ${settings.supportEmail}, ${settings.supportHandle}
User Context:
- Name: ${identity.fullName}
- Username: @${identity.username}
- Mobile: ${identity.mobile}
- Selected Problem Category: ${identity.category}
- Account Found in Portal: ${matched ? `YES (status: ${accountStatus})` : 'NO (unregistered or guest)'}
Keep reply helpful, concise (3-5 short lines), and remind them that their message has also been sent to Admin Support Chat.`;

    let aiReplyText = '';
    try {
      aiReplyText = await askAiText(text, systemInstruction);
    } catch {
      aiReplyText = buildAiSupportFallbackReply({
        category: identity.category,
        userMessage: text,
        userName: identity.fullName,
        allowRegistrations: settings.allowRegistrations,
        maintenanceMode: settings.maintenanceMode,
        otpRequiredForLogin: settings.otpRequiredForLogin,
        passwordLocked: settings.securityLocks.lockPassword || settings.securityLocks.lockEntireProfile,
        accountStatus,
      });
    } finally {
      setAiThinking(false);
    }

    if (aiReplyText.trim()) {
      onSendChatMessage({
        id: `ai-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        userId: identity.userId,
        userName: identity.fullName,
        userUsername: identity.username,
        userMobile: identity.mobile,
        problemCategory: identity.category,
        isGuest: identity.isGuest,
        userAvatarType: identity.avatarType,
        userAvatarValue: identity.avatarValue,
        userAvatarBg: identity.avatarBg,
        sender: 'ai',
        text: aiReplyText.trim(),
        timestamp: nowTimeStr(),
        readByUser: true,
        readByAdmin: true,
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1150] flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Help and Support Chat"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-xl h-[610px] max-h-[92vh] rounded-2xl bg-white shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-gradient-to-r from-[#071A3D] via-[#0B2D6E] to-[#d3121d] px-5 py-3.5 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => (identity ? setIdentity(null) : onClose())}
              aria-label="Back"
              className="inline-flex items-center gap-1 rounded-lg bg-white/15 hover:bg-white/25 px-2 py-1.5 text-xs font-bold shrink-0"
            >
              <ArrowLeft className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Back</span>
            </button>
            <span className="h-9 w-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              <MessageSquare className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-extrabold leading-tight truncate">
                Help &amp; Support (AI + Admin Chat)
              </h2>
              <p className="text-[11px] text-rose-100 truncate">
                Instant AI troubleshooting · Live messages go straight to Admin
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {identity && (
              <button
                type="button"
                onClick={() => setIdentity(null)}
                title="Change name / category"
                className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1.5 text-[11px] font-bold hover:bg-white/25"
              >
                <RotateCcw className="h-3 w-3" /> Change
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close help support chat"
              className="flex h-8 w-8 items-center justify-center rounded-full bg-white/15 hover:bg-white/25"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Step 1: Identity & Problem Category Form */}
        {!identity ? (
          <form onSubmit={handleStartChat} className="flex-1 overflow-y-auto p-5 space-y-3.5">
            <div className="rounded-xl bg-blue-50 border border-blue-200 p-3 text-xs text-slate-700 leading-relaxed">
              <strong className="text-[#071A3D]">सहायता केंद्र:</strong> अपना नाम, User ID और मोबाइल नंबर भरें व समस्या की category चुनें। हमारी <strong>AI Assistant</strong> तुरंत समाधान बताएगी और आपका मैसेज सीधे <strong>Admin Support Chat</strong> में भी दिखाई देगा।
            </div>

            {formError && (
              <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs font-semibold text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="hs-name" className="block text-xs font-bold text-slate-700 mb-1">
                  Full Name (नाम) *
                </label>
                <div className="relative">
                  <User className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    id="hs-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Rohit Kumar"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm focus:border-[#0044CC] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="hs-username" className="block text-xs font-bold text-slate-700 mb-1">
                  User ID / Username *
                </label>
                <input
                  id="hs-username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter your User ID"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-[#0044CC] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="hs-mobile" className="block text-xs font-bold text-slate-700 mb-1">
                Mobile Number *
              </label>
              <div className="relative">
                <Phone className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  id="hs-mobile"
                  type="tel"
                  required
                  maxLength={15}
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                  placeholder="Enter your mobile number"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm tabular-nums focus:border-[#0044CC] focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label htmlFor="hs-category" className="block text-xs font-bold text-slate-700 mb-1">
                Problem Category (समस्या चुनें) *
              </label>
              <div className="relative">
                <Tag className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <select
                  id="hs-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm focus:border-[#0044CC] focus:bg-white focus:outline-none"
                >
                  {SUPPORT_PROBLEM_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {category === 'Other' && (
              <div>
                <label htmlFor="hs-custom-cat" className="block text-xs font-bold text-slate-700 mb-1">
                  Describe Your Issue Topic *
                </label>
                <input
                  id="hs-custom-cat"
                  type="text"
                  required
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  placeholder="e.g. Receipt download problem"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-[#0044CC] focus:bg-white focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#d3121d] py-3 text-sm font-bold text-white shadow-md hover:bg-[#b00e17]"
            >
              <Sparkles className="h-4 w-4" /> Start Support Chat
            </button>
          </form>
        ) : (
          <>
            {/* Identity Strip */}
            <div className="px-4 py-2 bg-slate-100 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#071A3D] text-white font-black text-[10px] shrink-0">
                  {identity.fullName.charAt(0).toUpperCase()}
                </span>
                <span className="font-bold text-slate-900 truncate">{identity.fullName}</span>
                <span className="font-mono text-[#0044CC] truncate">@{identity.username}</span>
                <span className="text-slate-500 font-mono">· {identity.mobile}</span>
              </div>
              <span className="rounded-md bg-rose-100 text-[#d3121d] font-bold px-2 py-0.5 truncate max-w-[180px]">
                {identity.category}
              </span>
            </div>

            {/* Chat Messages */}
            <div className="flex-1 overflow-y-auto p-4 bg-slate-50/70 space-y-3">
              {threadMessages.map((msg) => {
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
                      className={`max-w-[82%] rounded-2xl px-3.5 py-2.5 shadow-xs ${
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
                          ? `${identity.fullName}`
                          : isAi
                          ? 'AI Support Assistant'
                          : 'Admin Officer'}
                      </div>
                      <p className="text-xs sm:text-sm leading-relaxed whitespace-pre-wrap break-words">
                        {msg.text}
                      </p>
                      <div
                        className={`text-[9px] mt-1 text-right ${
                          isUser ? 'text-rose-200' : 'text-slate-400'
                        }`}
                      >
                        {msg.timestamp}
                      </div>
                    </div>
                  </div>
                );
              })}

              {aiThinking && (
                <div className="flex items-center gap-2 text-xs font-semibold text-violet-700">
                  <span className="h-7 w-7 rounded-full bg-violet-600 text-white flex items-center justify-center shrink-0 animate-pulse">
                    <Sparkles className="h-3.5 w-3.5" />
                  </span>
                  <span>AI Assistant is thinking...</span>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={handleSendMessage}
              className="p-3 bg-white border-t border-slate-200 flex items-center gap-2 shrink-0"
            >
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="अपनी समस्या यहाँ लिखें (Type your problem)..."
                className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2.5 text-sm focus:border-[#0044CC] focus:bg-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={!draft.trim() || aiThinking}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0044CC] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#003399] disabled:opacity-50 shrink-0"
              >
                <Send className="h-4 w-4" /> Send
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
