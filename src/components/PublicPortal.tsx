import React from 'react';
import {
  Home,
  UserCircle2,
  Grid2x2,
  FileText,
  Activity,
  Download,
  History,
  Bell,
  Headset,
  KeyRound,
  LogOut,
  Menu,
  X,
  Image as ImageIcon,
  Fingerprint,
  Building2,
  CreditCard,
  Vote,
  Map,
  Keyboard,
  ShieldCheck,
  Clock,
  ThumbsUp,
  Lock,
  Zap,
  ExternalLink,
  Search,
  Phone,
  Mail,
  Sparkles,
  ArrowLeft,
  ArrowRight,
  Maximize2,
  AtSign,
  ChevronRight,
  MessageCircle,
} from 'lucide-react';
import {
  AdminChatMessage,
  AdminServiceCard,
  ApplicationRecord,
  GovCategoryKey,
  HomePageConfig,
  NotificationItem,
  PopSubServiceItem,
  PublicSectionKey,
  SupportTicket,
  ToolCategoryKey,
  ToolServiceItem,
  UserHistoryItem,
  UserProfile,
  WebsiteSettings,
} from '../types/portal';
import {
  DOC_TYPING_TOOLS,
  GOV_CATEGORY_META,
  GOV_SERVICES,
  IMAGE_TOOLS,
  PDF_TOOLS,
  TOOL_CATEGORY_META,
} from '../data/services';
import { PORTAL_HERO_IMAGE } from '../data/constants';
import {
  getIncompleteProfileFields,
  getUserDisplayName,
  PROFILE_FIELD_LABELS,
  sanitizeExternalUrl,
} from '../utils/portalLogic';
import { UserAvatar } from './UserAvatar';
import { TermsModal } from './TermsModal';
import { CustomAiServiceModal } from './CustomAiServiceModal';
import { NotificationPop } from './NotificationPop';
import { ApplicationSlipModal } from './ApplicationSlipModal';
import { PublicProfileSection } from './public/PublicProfileSection';
import {
  ApplicationStatusSection,
  MyApplicationsSection,
} from './public/PublicApplicationsSection';
import {
  ChangePasswordSection,
  DownloadDocumentsSection,
  HistorySection,
  NotificationsSection,
  SupportSection,
} from './public/PublicRecordsSections';
import { AdminSupportChat } from './public/AdminSupportChat';

interface PublicPortalProps {
  user: UserProfile;
  services: AdminServiceCard[];
  applications: ApplicationRecord[];
  notifications: NotificationItem[];
  readNotifIds: string[];
  historyItems: UserHistoryItem[];
  supportTickets: SupportTicket[];
  chatMessages: AdminChatMessage[];
  settings: WebsiteSettings;
  homeConfig: HomePageConfig;
  onSaveProfile: (updated: UserProfile) => void;
  onChangePassword: (newPassword: string) => void | Promise<{ ok: boolean; error?: string }>;
  onDownloadReceipt: (app: ApplicationRecord) => void;
  onMarkNotifRead: (id: string) => void;
  onMarkAllNotifsRead: () => void;
  onClearHistory: () => void;
  onSubmitTicket: (ticket: SupportTicket) => void;
  onSendChatMessage: (text: string) => void;
  onMarkChatsRead: () => void;
  onLaunchTool: (tool: ToolServiceItem) => void;
  onOpenCustomAiLog?: (serviceName: string) => void;
  onLogout: () => void;
  onNotify: (msg: string) => void;
}

type ActiveModalCategory =
  | { kind: 'gov'; key: GovCategoryKey }
  | { kind: 'tool'; key: ToolCategoryKey }
  | null;

interface HomeServiceCardConfig {
  id: string;
  kind: 'gov' | 'tool';
  key: GovCategoryKey | ToolCategoryKey;
  title: string;
  titleHindi: string;
  count: number;
  icon: React.ReactNode;
  circleBg: string;
  titleColor: string;
  dotColor: string;
  btnBg: string;
  previewItems: string[];
}

interface SidebarItem {
  id: PublicSectionKey;
  label: string;
  icon: React.ReactNode;
  badge?: number;
  redDot?: boolean;
}

export function PublicPortal({
  user,
  services,
  applications,
  notifications,
  readNotifIds,
  historyItems,
  supportTickets,
  chatMessages,
  settings,
  homeConfig,
  onSaveProfile,
  onChangePassword,
  onDownloadReceipt,
  onMarkNotifRead,
  onMarkAllNotifsRead,
  onClearHistory,
  onSubmitTicket,
  onSendChatMessage,
  onMarkChatsRead,
  onLaunchTool,
  onOpenCustomAiLog,
  onLogout,
  onNotify,
}: PublicPortalProps) {
  const [activeSection, setActiveSection] = React.useState<PublicSectionKey>('home');
  const [navHistory, setNavHistory] = React.useState<PublicSectionKey[]>([]);
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);
  const [termsOpen, setTermsOpen] = React.useState(false);
  const [notifPopOpen, setNotifPopOpen] = React.useState(false);
  const [modalCat, setModalCat] = React.useState<ActiveModalCategory>(null);
  const [activeCustomPop, setActiveCustomPop] = React.useState<AdminServiceCard | null>(null);
  const [activeCustomAi, setActiveCustomAi] = React.useState<AdminServiceCard | null>(null);
  const [slipModalApp, setSlipModalApp] = React.useState<ApplicationRecord | null>(null);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [activeBrowseTab, setActiveBrowseTab] = React.useState<'all' | 'gov' | 'tools'>('all');
  // Always start empty so users enter their RUC/2027/xxxx Application Number manually
  const [trackedAppId, setTrackedAppId] = React.useState('');

  const missingFields = React.useMemo(() => getIncompleteProfileFields(user), [user]);
  const hasIncompleteProfile = missingFields.length > 0;
  const userDisplayName = getUserDisplayName(user);

  const mergedNotifications = React.useMemo<NotificationItem[]>(() => {
    if (!hasIncompleteProfile) return notifications;
    const labels = missingFields.map((k) => PROFILE_FIELD_LABELS[k]).join(', ');
    const alertNote: NotificationItem = {
      id: `incomplete-profile-${user.id}`,
      title: 'Profile Incomplete — कृपया खाली जानकारी भरें',
      message: `आपकी प्रोफ़ाइल में ये जानकारी खाली हैं: ${labels}। कृपया "My Profile / Edit Profile" में जाकर इन्हें भरें।`,
      target: 'All Users',
      date: 'Action Required',
      read: false,
    };
    return [alertNote, ...notifications];
  }, [hasIncompleteProfile, missingFields, notifications, user.id]);

  const readSet = React.useMemo(() => new Set(readNotifIds), [readNotifIds]);
  const unreadNotifCount = React.useMemo(
    () => mergedNotifications.filter((n) => !readSet.has(n.id) && !n.read).length,
    [mergedNotifications, readSet]
  );
  const unreadChatCount = React.useMemo(
    () => chatMessages.filter((m) => m.sender === 'admin' && !m.readByUser).length,
    [chatMessages]
  );

  const customPopServices = React.useMemo(
    () =>
      services.filter((s) => {
        if (!s.active) return false;
        if (s.workflowStatus && s.workflowStatus !== 'published') return false;
        const subs = s.subServices || [];
        if (subs.length > 0) return true;
        return (
          s.actionType === 'ai' ||
          (s.actionType === 'link' && Boolean(s.externalUrl && sanitizeExternalUrl(s.externalUrl)))
        );
      }),
    [services]
  );

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModalCat(null);
        setActiveCustomPop(null);
        setActiveCustomAi(null);
        setTermsOpen(false);
        setNotifPopOpen(false);
        setMobileNavOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const navItems: SidebarItem[] = [
    { id: 'home', label: 'Dashboard Home', icon: <Home className="h-4 w-4" /> },
    { id: 'profile', label: 'My Profile/Edit Profile', icon: <UserCircle2 className="h-4 w-4" />, redDot: hasIncompleteProfile },
    { id: 'services', label: 'All Services', icon: <Grid2x2 className="h-4 w-4" /> },
    { id: 'applications', label: 'My Applications', icon: <FileText className="h-4 w-4" />, badge: applications.length },
    { id: 'status', label: 'Application Status', icon: <Activity className="h-4 w-4" /> },
    { id: 'documents', label: 'Download Documents', icon: <Download className="h-4 w-4" /> },
    { id: 'history', label: 'History', icon: <History className="h-4 w-4" /> },
    { id: 'notifications', label: 'Notifications', icon: <Bell className="h-4 w-4" />, badge: unreadNotifCount },
    { id: 'adminChat', label: 'Admin Support', icon: <MessageCircle className="h-4 w-4" />, badge: unreadChatCount },
    { id: 'support', label: 'Help & Support', icon: <Headset className="h-4 w-4" /> },
    { id: 'password', label: 'Change Password', icon: <KeyRound className="h-4 w-4" /> },
  ];

  const activeNavMeta = navItems.find((i) => i.id === activeSection) || navItems[0];

  const navigate = (section: PublicSectionKey) => {
    if (section !== activeSection) {
      setNavHistory((prev) => [...prev.slice(-19), activeSection]);
    }
    setActiveSection(section);
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goBack = () => {
    setNavHistory((prev) => {
      if (prev.length === 0) {
        setActiveSection('home');
        return [];
      }
      const next = [...prev];
      const target = next.pop() || 'home';
      setActiveSection(target);
      return next;
    });
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const homeCards: HomeServiceCardConfig[] = [
    {
      id: 'card-pdf',
      kind: 'tool',
      key: 'pdf',
      title: 'PDF Services',
      titleHindi: 'PDF सेवाएँ',
      count: PDF_TOOLS.length,
      icon: <FileText className="h-7 w-7" />,
      circleBg: 'bg-rose-600',
      titleColor: 'text-rose-600',
      dotColor: 'text-rose-500',
      btnBg: 'bg-rose-600 hover:bg-rose-700',
      previewItems: ['JPG to PDF / Word to PDF', 'PDF Merge, Split & Compress', 'Password, Watermark & Sign', 'Scanned PDF AI OCR'],
    },
    {
      id: 'card-img',
      kind: 'tool',
      key: 'image',
      title: 'Image Services',
      titleHindi: 'फोटो सेवाएँ',
      count: IMAGE_TOOLS.length,
      icon: <ImageIcon className="h-7 w-7" />,
      circleBg: 'bg-sky-600',
      titleColor: 'text-sky-600',
      dotColor: 'text-sky-500',
      btnBg: 'bg-sky-600 hover:bg-sky-700',
      previewItems: ['Resize, Crop & BG Remove', 'Passport Photo & Sheet', 'Exact 20/50/100 KB Size', 'Name/Date & Signature'],
    },
    {
      id: 'card-doc',
      kind: 'tool',
      key: 'doc',
      title: 'Doc & Typing',
      titleHindi: 'दस्तावेज़ व टाइपिंग',
      count: DOC_TYPING_TOOLS.length,
      icon: <Keyboard className="h-7 w-7" />,
      circleBg: 'bg-violet-600',
      titleColor: 'text-violet-600',
      dotColor: 'text-violet-500',
      btnBg: 'bg-violet-600 hover:bg-violet-700',
      previewItems: ['Hindi & English Typing', 'AI Letter & Affidavit', 'Resume, Biodata & ID Card', 'Scan, Xerox & Print'],
    },
    {
      id: 'card-aadhaar',
      kind: 'gov',
      key: 'aadhaar',
      title: 'Aadhaar Card',
      titleHindi: 'आधार सेवाएँ',
      count: GOV_SERVICES.filter((s) => s.category === 'aadhaar').length,
      icon: <Fingerprint className="h-7 w-7" />,
      circleBg: 'bg-teal-600',
      titleColor: 'text-teal-700',
      dotColor: 'text-teal-500',
      btnBg: 'bg-teal-600 hover:bg-teal-700',
      previewItems: ['Download e-Aadhaar', 'Order PVC Card', 'VID & Lock/Unlock', 'Bank & Mobile Link Check'],
    },
    {
      id: 'card-pan',
      kind: 'gov',
      key: 'pan',
      title: 'PAN Card',
      titleHindi: 'पैन कार्ड सेवाएँ',
      count: GOV_SERVICES.filter((s) => s.category === 'pan').length,
      icon: <CreditCard className="h-7 w-7" />,
      circleBg: 'bg-blue-700',
      titleColor: 'text-blue-700',
      dotColor: 'text-blue-500',
      btnBg: 'bg-blue-700 hover:bg-blue-800',
      previewItems: ['New PAN & Instant e-PAN', 'Download e-PAN Card', 'Name, DOB & Photo Update', 'Reprint & Status Track'],
    },
    {
      id: 'card-voter',
      kind: 'gov',
      key: 'voter',
      title: 'Voter ID Card',
      titleHindi: 'वोटर ID सेवाएँ',
      count: GOV_SERVICES.filter((s) => s.category === 'voter').length,
      icon: <Vote className="h-7 w-7" />,
      circleBg: 'bg-indigo-600',
      titleColor: 'text-indigo-700',
      dotColor: 'text-indigo-500',
      btnBg: 'bg-indigo-600 hover:bg-indigo-700',
      previewItems: ['New Voter ID (Form 6)', 'e-EPIC Download', 'Search in Voter List', 'Correction & Transfer'],
    },
    {
      id: 'card-rtps',
      kind: 'gov',
      key: 'rtps',
      title: 'Bihar RTPS',
      titleHindi: 'RTPS सेवाएं',
      count: GOV_SERVICES.filter((s) => s.category === 'rtps').length,
      icon: <Building2 className="h-7 w-7" />,
      circleBg: 'bg-orange-600',
      titleColor: 'text-orange-700',
      dotColor: 'text-orange-500',
      btnBg: 'bg-orange-600 hover:bg-orange-700',
      previewItems: ['Income Apply & Download', 'Caste & Residence Cert', 'EWS / OBC / SC-ST Apply', 'Character Certificate'],
    },
    {
      id: 'card-land',
      kind: 'gov',
      key: 'land',
      title: 'Bihar Land',
      titleHindi: 'भूमि एवं संपत्ति',
      count: GOV_SERVICES.filter((s) => s.category === 'land').length,
      icon: <Map className="h-7 w-7" />,
      circleBg: 'bg-emerald-600',
      titleColor: 'text-emerald-700',
      dotColor: 'text-emerald-500',
      btnBg: 'bg-emerald-600 hover:bg-emerald-700',
      previewItems: ['Khasra / Jamabandi Nakal', 'Bhu-Naksha Download', 'Mutation / Registry Info', 'Property Tax & Parimarjan'],
    },
  ];

  const allTools = React.useMemo(
    () => [...PDF_TOOLS, ...IMAGE_TOOLS, ...DOC_TYPING_TOOLS],
    []
  );

  const q = searchQuery.trim().toLowerCase();
  const filteredGov = React.useMemo(
    () =>
      GOV_SERVICES.filter(
        (s) =>
          !q ||
          s.titleHindi.toLowerCase().includes(q) ||
          s.titleEn.toLowerCase().includes(q) ||
          s.portalName.toLowerCase().includes(q)
      ),
    [q]
  );

  const filteredTools = React.useMemo(
    () =>
      allTools.filter(
        (t) =>
          !q ||
          t.titleHindi.toLowerCase().includes(q) ||
          t.titleEn.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q)
      ),
    [allTools, q]
  );

  const modalGovItems =
    modalCat?.kind === 'gov'
      ? GOV_SERVICES.filter((s) => s.category === modalCat.key)
      : [];

  const modalToolItems =
    modalCat?.kind === 'tool'
      ? modalCat.key === 'pdf'
        ? PDF_TOOLS
        : modalCat.key === 'image'
        ? IMAGE_TOOLS
        : DOC_TYPING_TOOLS
      : [];

  const renderServicesDirectory = () => (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900">
            All Services Directory
          </h2>
          <p className="text-xs sm:text-sm text-slate-600">
            Official government portals (53) + AI &amp; browser digital tools (55).
          </p>
        </div>

        <div className="flex flex-wrap sm:flex-nowrap items-center gap-1 rounded-lg bg-white border border-slate-200 p-1 max-w-full">
          {([
            { id: 'all', label: 'All Services (108)' },
            { id: 'gov', label: 'Official Gov (53)' },
            { id: 'tools', label: 'PDF · Image · Doc (55)' },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveBrowseTab(t.id)}
              className={`rounded-md px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-bold whitespace-nowrap transition-colors ${
                activeBrowseTab === t.id
                  ? 'bg-[#d3121d] text-white'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative max-w-lg">
        <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search Aadhaar, PAN, RTPS, Land, PDF, Photo, Typing..."
          className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 shadow-xs focus:border-[#d3121d] focus:outline-none"
        />
      </div>

      {(activeBrowseTab === 'all' || activeBrowseTab === 'gov') && (
        <div className="space-y-5">
          {(['aadhaar', 'pan', 'voter', 'rtps', 'land'] as GovCategoryKey[]).map((catKey) => {
            const items = filteredGov.filter((s) => s.category === catKey);
            if (items.length === 0) return null;
            const meta = GOV_CATEGORY_META[catKey];
            return (
              <div key={catKey} className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-slate-100">
                  <div>
                    <h3 className={`text-base sm:text-lg font-extrabold ${meta.accent}`}>
                      {meta.titleHindi}{' '}
                      <span className="text-slate-400 font-semibold text-xs">({items.length})</span>
                    </h3>
                    <p className="text-xs text-slate-500">Official Portal: {meta.portalLabel}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setModalCat({ kind: 'gov', key: catKey })}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-[#071A3D] hover:text-white transition-colors"
                  >
                    <Maximize2 className="h-3.5 w-3.5" /> Pop View
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                  {items.map((srv) => (
                    <a
                      key={srv.id}
                      href={srv.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex items-start justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 hover:bg-white hover:border-[#0044CC] hover:shadow-sm transition-all"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 group-hover:text-[#0044CC] leading-snug">
                          {srv.titleHindi}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                          {srv.titleEn} · {srv.portalName}
                        </div>
                      </div>
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${meta.badgeBg} text-white`}
                        title={`Open official site: ${srv.portalName}`}
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {(activeBrowseTab === 'all' || activeBrowseTab === 'tools') && (
        <div className="space-y-5">
          {(['pdf', 'image', 'doc'] as ToolCategoryKey[]).map((toolKey) => {
            const items = filteredTools.filter((t) => t.category === toolKey);
            if (items.length === 0) return null;
            const meta = TOOL_CATEGORY_META[toolKey];
            return (
              <div key={toolKey} className="rounded-2xl bg-white border border-slate-200 p-4 sm:p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-slate-100">
                  <div>
                    <h3 className={`text-base sm:text-lg font-extrabold ${meta.accent}`}>
                      {meta.titleHindi}{' '}
                      <span className="text-slate-400 font-semibold text-xs">({items.length})</span>
                    </h3>
                    <p className="text-xs text-slate-500">{meta.subtitle}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setModalCat({ kind: 'tool', key: toolKey })}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-[#071A3D] hover:text-white transition-colors"
                  >
                    <Maximize2 className="h-3.5 w-3.5" /> Pop View
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
                  {items.map((tool) => (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => {
                        setModalCat(null);
                        onLaunchTool(tool);
                      }}
                      className="group flex items-start justify-between gap-2 text-left rounded-xl border border-slate-200 bg-slate-50/70 p-3 hover:bg-white hover:border-[#d3121d] hover:shadow-sm transition-all"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 group-hover:text-[#d3121d] leading-snug">
                          {tool.titleHindi}
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5 truncate">
                          {tool.titleEn}
                          {tool.usesAi ? ' · AI Assisted' : ''}
                        </div>
                      </div>
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${meta.badgeBg} text-white`}
                        title={`Open ${tool.titleEn}`}
                      >
                        {tool.usesAi ? <Sparkles className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  const getCardOverride = (id: string) =>
    homeConfig.cards.find((c) => c.id === id);

  const visibleHomeCards = React.useMemo(() => {
    const merged = homeCards.map((card) => {
      const ov = getCardOverride(card.id);
      return {
        ...card,
        visible: ov ? ov.visible : true,
        title: ov?.title?.trim() || card.title,
        titleHindi: ov?.titleHindi?.trim() || card.titleHindi,
        badgeText: ov?.badgeText?.trim() || '',
        customIconImage: ov?.customIconImage || '',
      };
    });
    const order = homeConfig.cardOrder || [];
    if (order.length > 0) {
      merged.sort((a, b) => {
        const ia = order.indexOf(a.id);
        const ib = order.indexOf(b.id);
        return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
      });
    }
    return merged.filter((c) => c.visible);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [homeCards, homeConfig.cards, homeConfig.cardOrder]);

  const launchSubService = (parent: AdminServiceCard, sub: PopSubServiceItem) => {
    if (sub.actionType === 'link' && sub.externalUrl) {
      const href = sanitizeExternalUrl(sub.externalUrl);
      if (href) {
        onOpenCustomAiLog?.(`${parent.name} — ${sub.serviceName}`);
        const a = document.createElement('a');
        a.href = href;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.click();
      }
      return;
    }
    onOpenCustomAiLog?.(`${parent.name} — ${sub.serviceName}`);
    setActiveCustomPop(null);
    setActiveCustomAi({
      ...parent,
      name: sub.serviceName,
      description: parent.category,
      actionType: 'ai',
      aiPrompt: sub.aiPrompt || parent.aiPrompt || `Help the user with ${sub.serviceName}.`,
    });
  };

  const renderCustomFeaturedServices = () =>
    customPopServices.length > 0 ? (
      <div className="mt-6">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[#d3121d]" />
            <span>Featured &amp; Newly Added Services</span>
          </h2>
          <span className="text-[11px] font-semibold text-slate-500">
            {customPopServices.length} published
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {customPopServices.map((srv) => {
            const subs =
              srv.subServices && srv.subServices.length > 0
                ? srv.subServices
                : [
                    {
                      id: `${srv.id}-default`,
                      serviceName: srv.name,
                      actionType: srv.actionType || 'ai',
                      aiPrompt: srv.aiPrompt,
                      externalUrl: srv.externalUrl,
                    } as PopSubServiceItem,
                  ];
            const singleSub = subs.length === 1 ? subs[0] : null;
            const isSingleLink =
              Boolean(singleSub && singleSub.actionType === 'link' && singleSub.externalUrl);
            const singleHref =
              isSingleLink && singleSub?.externalUrl
                ? sanitizeExternalUrl(singleSub.externalUrl)
                : null;

            const cardInner = (
              <>
                {srv.highlightName && (
                  <span className="absolute top-3 left-3 rounded-md bg-[#d3121d] px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-white">
                    {srv.highlightName}
                  </span>
                )}
                <span
                  title={subs.length > 1 ? `Pop open ${subs.length} services` : isSingleLink ? 'Open Direct Link' : 'Run Auto AI Service'}
                  className="absolute top-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 group-hover:bg-[#d3121d] group-hover:text-white transition-colors"
                >
                  {isSingleLink ? <ExternalLink className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
                </span>
                <div className="h-14 w-14 rounded-full bg-slate-50 border border-slate-200 flex items-center justify-center overflow-hidden shadow-sm mb-3 mt-2">
                  {srv.customIconImage ? (
                    <img src={srv.customIconImage} alt={srv.name} className="h-full w-full object-cover" />
                  ) : isSingleLink ? (
                    <ExternalLink className="h-7 w-7 text-[#0044CC]" />
                  ) : (
                    <Sparkles className="h-7 w-7 text-[#d3121d]" />
                  )}
                </div>
                <h3 className="text-base font-extrabold text-slate-900 leading-snug mb-1">
                  {srv.name}
                </h3>
                <p className="text-[11px] font-semibold text-slate-500 mb-3">
                  {srv.category} · {srv.priceLabel}
                </p>
                <ul className="w-full text-left space-y-1 mb-4 flex-1 text-xs font-semibold text-slate-700">
                  {subs.slice(0, 4).map((sub) => (
                    <li key={sub.id} className="flex items-start gap-1.5">
                      <span className="text-[#d3121d] font-bold leading-none mt-0.5">•</span>
                      <span className="truncate">{sub.serviceName}</span>
                    </li>
                  ))}
                  {subs.length > 4 && (
                    <li className="text-[11px] text-slate-400">+{subs.length - 4} more</li>
                  )}
                </ul>
                <span
                  className={`w-full inline-flex items-center justify-center gap-1.5 rounded-lg py-2 px-3 text-xs font-bold text-white transition-colors ${
                    isSingleLink
                      ? 'bg-[#0044CC] group-hover:bg-[#003399]'
                      : 'bg-[#d3121d] group-hover:bg-[#b00e17]'
                  }`}
                >
                  {subs.length > 1 ? (
                    <>
                      <span>Open All {subs.length}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </>
                  ) : isSingleLink ? (
                    <>
                      <span>Open Link</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>Run Auto AI</span>
                    </>
                  )}
                </span>
              </>
            );

            if (isSingleLink && singleHref) {
              return (
                <a
                  key={srv.id}
                  href={singleHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group relative rounded-2xl bg-white p-5 shadow-md border border-slate-100 flex flex-col items-center text-center transition-transform duration-200 hover:-translate-y-1 hover:shadow-xl"
                >
                  {cardInner}
                </a>
              );
            }

            return (
              <button
                key={srv.id}
                type="button"
                onClick={() => {
                  if (subs.length > 1) {
                    setActiveCustomPop(srv);
                  } else if (singleSub) {
                    launchSubService(srv, singleSub);
                  }
                }}
                className="group relative rounded-2xl bg-white p-5 shadow-md border border-slate-100 flex flex-col items-center text-center transition-transform duration-200 hover:-translate-y-1 hover:shadow-xl"
              >
                {cardInner}
              </button>
            );
          })}
        </div>
      </div>
    ) : null;

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-[#071A3D] text-white">
      {/* Brand */}
      <div className="px-4 h-16 flex items-center justify-between border-b border-white/10 shrink-0">
        <button
          type="button"
          onClick={() => navigate('home')}
          className="flex items-center gap-2.5 text-left min-w-0"
        >
          <span className="rounded-lg bg-[#d3121d] px-2 py-1 text-xs font-black tracking-wide text-white shadow-sm shrink-0">
            RED
          </span>
          <div className="min-w-0">
            <div className="text-sm font-black tracking-tight leading-tight truncate">
              RED ALL SERVICE
            </div>
            <div className="text-[10px] text-slate-300 font-medium truncate">
              Public Citizen Dashboard
            </div>
          </div>
        </button>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="Close navigation menu"
          className="lg:hidden h-8 w-8 rounded-lg bg-white/10 flex items-center justify-center hover:bg-white/20"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Nav List */}
      <nav aria-label="Public dashboard sections" className="flex-1 overflow-y-auto py-3 px-2.5 space-y-1">
        {navItems.map((item) => {
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => navigate(item.id)}
              className={`w-full flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition-colors ${
                isActive
                  ? 'bg-[#d3121d] text-white shadow-sm'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <span className="shrink-0">{item.icon}</span>
                <span className="truncate">{item.label}</span>
              </span>
              <span className="flex items-center gap-1.5 shrink-0">
                {item.redDot && (
                  <span
                    aria-label="Incomplete profile"
                    title="Profile details missing — please complete"
                    className={`inline-flex items-center justify-center rounded-full ${
                      isActive ? 'bg-white p-[3px] shadow-xs' : ''
                    }`}
                  >
                    <span
                      className={`h-2.5 w-2.5 rounded-full bg-[#ef4444] animate-pulse ${
                        isActive ? '' : 'ring-2 ring-white'
                      }`}
                    />
                  </span>
                )}
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-black leading-none tabular-nums shrink-0 ${
                      isActive ? 'bg-white text-[#d3121d]' : 'bg-[#d3121d] text-white'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </span>
            </button>
          );
        })}

        <div className="pt-2 mt-2 border-t border-white/10">
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-bold text-rose-200 hover:bg-[#d3121d] hover:text-white transition-colors"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Logout</span>
          </button>
        </div>
      </nav>

      {/* Bottom Mini Profile Card */}
      <div className="p-3 border-t border-white/10 shrink-0">
        <button
          type="button"
          onClick={() => navigate('profile')}
          className="w-full flex items-center gap-2.5 rounded-xl bg-white/5 hover:bg-white/10 p-2.5 text-left transition-colors"
        >
          <div className="relative shrink-0">
            <UserAvatar
              avatarType={user.avatarType}
              avatarValue={user.avatarValue}
              avatarBg={user.avatarBg}
              alt={userDisplayName}
              sizeClass="h-9 w-9 shrink-0"
              textClass="text-xl"
            />
            {hasIncompleteProfile && (
              <span className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-[#ef4444] ring-2 ring-[#071A3D]" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-white truncate">{userDisplayName}</div>
            <div className="text-[10px] text-slate-300 truncate">@{user.username}</div>
          </div>
          <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#f1f5f9] text-slate-900">
      {/* Desktop Sticky Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen z-30 shadow-xl no-print">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-[1050] lg:hidden flex no-print"
          role="dialog"
          aria-label="Mobile dashboard navigation"
        >
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] h-full shadow-2xl z-10">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Sticky Header */}
        <header className="sticky top-0 z-20 h-16 bg-white border-b border-slate-200/90 shadow-xs px-3 sm:px-6 flex items-center justify-between gap-2 no-print">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden h-9 w-9 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center text-slate-700 hover:bg-slate-100 shrink-0"
            >
              <Menu className="h-5 w-5" />
            </button>
            {activeSection !== 'home' && (
              <button
                type="button"
                onClick={goBack}
                aria-label="Go back to previous page"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 h-9 text-xs font-bold text-slate-800 hover:border-rose-300 hover:bg-rose-50 hover:text-[#d3121d] transition-colors shrink-0"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">Back</span>
              </button>
            )}
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                {activeNavMeta.label}
              </h1>
              <p className="hidden sm:block text-[11px] text-slate-500 truncate">
                RED ALL SERVICE · {settings.tagline}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setNotifPopOpen((v) => !v)}
              aria-label="Open Notifications Popup"
              className="relative h-9 w-9 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center text-slate-700 hover:border-rose-300 hover:text-[#d3121d] transition-colors"
            >
              <Bell className="h-4 w-4" />
              {unreadNotifCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] rounded-full bg-[#d3121d] px-1 text-[10px] font-black text-white flex items-center justify-center">
                  {unreadNotifCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate('profile')}
              aria-label="Open My Profile"
              className="relative flex items-center gap-2 rounded-full bg-slate-50 border border-slate-200 pl-1 pr-1 sm:pr-3 py-1 hover:border-rose-300 transition-colors"
            >
              <div className="relative">
                <UserAvatar
                  avatarType={user.avatarType}
                  avatarValue={user.avatarValue}
                  avatarBg={user.avatarBg}
                  alt={userDisplayName}
                  sizeClass="h-7 w-7"
                  textClass="text-base"
                />
                {hasIncompleteProfile && (
                  <span
                    aria-label="Incomplete profile indicator"
                    className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#d3121d] ring-2 ring-white"
                  />
                )}
              </div>
              <span className="hidden sm:inline text-xs font-bold text-slate-800 max-w-[110px] truncate">
                {userDisplayName}
              </span>
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#d3121d] px-2.5 sm:px-3 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#b00e17] transition-colors whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </header>

        {/* Active Section Body */}
        <main className="flex-1">
          {activeSection === 'home' && (() => {
            const heroBgPresets: Record<string, string> = {
              rose: 'from-[#fff5f5] via-[#ffeae8] to-[#fff1f2]',
              navy: 'from-[#071A3D] via-[#0B2D6E] to-[#1e3a8a]',
              emerald: 'from-[#ecfdf5] via-[#d1fae5] to-[#f0fdfa]',
              sunset: 'from-[#fff7ed] via-[#ffedd5] to-[#fef2f2]',
              midnight: 'from-[#0f172a] via-[#1e293b] to-[#312e81]',
            };
            const heroBgClass = heroBgPresets[homeConfig.heroBgPreset || 'rose'] || heroBgPresets.rose;
            const isLightHero = homeConfig.heroTextTheme === 'light';
            const accent = homeConfig.accentColor || '#d3121d';
            const alignClass =
              homeConfig.heroAlign === 'center'
                ? 'text-center'
                : homeConfig.heroAlign === 'right'
                ? 'text-right'
                : 'text-center xl:text-left';
            const order = homeConfig.sectionOrder?.length
              ? homeConfig.sectionOrder
              : (['banner', 'hero', 'stats', 'cards', 'directory', 'features'] as const);
            const safeBannerHref = homeConfig.bannerLinkUrl
              ? sanitizeExternalUrl(homeConfig.bannerLinkUrl)
              : null;

            return (
              <div style={{ backgroundColor: homeConfig.pageBgColor || undefined }}>
                {order.map((sectionKey) => {
                  if (sectionKey === 'banner') {
                    if (!homeConfig.announcementBanner.trim() && !homeConfig.bannerImage) return null;
                    return (
                      <div key="banner" className="no-print">
                        {homeConfig.announcementBanner.trim() && (
                          <div
                            className="text-white px-4 py-2 text-center text-xs font-bold tracking-wide"
                            style={{ backgroundColor: homeConfig.accentColor ? accent : '#071A3D' }}
                          >
                            {homeConfig.announcementBanner}
                          </div>
                        )}
                        {homeConfig.bannerImage &&
                          (safeBannerHref ? (
                            <a href={safeBannerHref} target="_blank" rel="noopener noreferrer" className="block">
                              <img
                                src={homeConfig.bannerImage}
                                alt="Portal promotional banner"
                                className="w-full max-h-52 object-cover"
                              />
                            </a>
                          ) : (
                            <img
                              src={homeConfig.bannerImage}
                              alt="Portal promotional banner"
                              className="w-full max-h-52 object-cover"
                            />
                          ))}
                      </div>
                    );
                  }

                  if (sectionKey === 'hero') {
                    return (
                      <section
                        key="hero"
                        className={`relative overflow-hidden bg-gradient-to-br ${heroBgClass} border-b border-rose-200/70 pt-8 pb-14 px-4 sm:px-6 no-print`}
                      >
                        {homeConfig.wallpaperImage && (
                          <img
                            src={homeConfig.wallpaperImage}
                            alt=""
                            aria-hidden="true"
                            className="absolute inset-0 h-full w-full object-cover pointer-events-none"
                            style={{ opacity: (homeConfig.wallpaperOpacity ?? 25) / 100 }}
                          />
                        )}
                        <div className="relative z-10 max-w-[1200px] mx-auto grid grid-cols-1 xl:grid-cols-12 gap-6 items-center">
                          <div className={`${homeConfig.showHeroImage ? `xl:col-span-7 ${alignClass}` : 'xl:col-span-12 text-center'}`}>
                            <p className={`text-xs font-bold tracking-[0.18em] mb-1.5 ${isLightHero ? 'text-slate-200' : 'text-slate-600'}`}>
                              {homeConfig.welcomeLabel.trim() || `WELCOME, ${userDisplayName.toUpperCase()}`}
                            </p>
                            <h2
                              style={{
                                transform: `translate(${homeConfig.brandTitlePosition?.x || 0}px, ${homeConfig.brandTitlePosition?.y || 0}px)`,
                              }}
                              className={`inline-block text-3xl sm:text-4xl font-black tracking-tight leading-tight mb-2.5 text-balance ${
                                isLightHero ? 'text-white' : 'text-slate-900'
                              }`}
                            >
                              {homeConfig.heroTitle.trim() === 'RED ALL SERVICE' || !homeConfig.heroTitle.trim() ? (
                                <>
                                  <span style={{ color: accent }}>RED</span> ALL SERVICE
                                </>
                              ) : (
                                homeConfig.heroTitle
                              )}
                            </h2>
                            <div>
                              <p
                                style={{
                                  transform: `translate(${homeConfig.subtitlePosition?.x || 0}px, ${homeConfig.subtitlePosition?.y || 0}px)`,
                                }}
                                className={`inline-block text-sm sm:text-base font-semibold mb-4 ${
                                  isLightHero ? 'text-slate-100' : 'text-slate-700'
                                }`}
                              >
                                {homeConfig.heroSubtitle.trim() ||
                                  'Fast, Secure & Reliable Online Government & Digital Services'}
                              </p>
                            </div>

                            <div className={`flex flex-wrap items-center justify-center ${homeConfig.showHeroImage && homeConfig.heroAlign !== 'center' ? 'xl:justify-start' : ''} gap-x-3 gap-y-1.5 text-xs font-semibold mb-5 ${isLightHero ? 'text-slate-200' : 'text-slate-700'}`}>
                              <span className="inline-flex items-center gap-1.5">
                                <ThumbsUp className="h-3.5 w-3.5" style={{ color: accent }} /> Easy to Use
                              </span>
                              <span className="opacity-40" aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1.5">
                                <ShieldCheck className="h-3.5 w-3.5" style={{ color: accent }} /> Official Gov Links
                              </span>
                              <span className="opacity-40" aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1.5">
                                <Sparkles className="h-3.5 w-3.5" style={{ color: accent }} /> AI Tools Built-In
                              </span>
                              <span className="opacity-40" aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1.5">
                                <Clock className="h-3.5 w-3.5" style={{ color: accent }} /> 24x7 Available
                              </span>
                            </div>

                            <div className={`max-w-lg mx-auto ${homeConfig.showHeroImage && homeConfig.heroAlign !== 'center' ? 'xl:mx-0' : ''} relative`}>
                              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                              <input
                                type="search"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' && searchQuery.trim()) {
                                    navigate('services');
                                  }
                                }}
                                placeholder="Search Aadhaar, PAN, RTPS, Land, PDF, Photo, Typing..."
                                className="w-full rounded-xl border border-rose-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-900 shadow-sm focus:border-[#d3121d] focus:outline-none"
                              />
                            </div>
                          </div>

                          {homeConfig.showHeroImage && (
                            <div className="xl:col-span-5 flex justify-center">
                              <img
                                src={homeConfig.heroCustomImage || PORTAL_HERO_IMAGE}
                                alt="RED ALL SERVICE digital desk"
                                referrerPolicy="no-referrer"
                                className="w-full max-w-sm rounded-2xl shadow-lg border border-white/80 object-cover"
                              />
                            </div>
                          )}
                        </div>
                      </section>
                    );
                  }

                  if (sectionKey === 'stats') {
                    if (!homeConfig.showStatsRow) return null;
                    return (
                      <section key="stats" className="max-w-[1200px] w-full mx-auto px-4 sm:px-6 -mt-6 mb-6 relative z-10 no-print">
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                          {[
                            {
                              label: 'My Applications',
                              value: applications.length,
                              sub: 'View & submit',
                              color: 'bg-[#0044CC]',
                              target: 'applications' as PublicSectionKey,
                            },
                            {
                              label: 'Ready Documents',
                              value: applications.filter((a) => a.status === 'Approved' || a.status === 'Verified').length,
                              sub: 'Download PDF copies',
                              color: 'bg-emerald-600',
                              target: 'documents' as PublicSectionKey,
                            },
                            {
                              label: 'Unread Alerts',
                              value: unreadNotifCount,
                              sub: 'Portal notifications',
                              color: 'bg-[#d3121d]',
                              target: 'notifications' as PublicSectionKey,
                            },
                            {
                              label: 'All Services',
                              value: 108 + customPopServices.length,
                              sub: 'Gov + AI tools',
                              color: 'bg-violet-600',
                              target: 'services' as PublicSectionKey,
                            },
                          ].map((tile) => (
                            <button
                              key={tile.label}
                              type="button"
                              onClick={() => navigate(tile.target)}
                              className="rounded-2xl bg-white p-4 shadow-md border border-slate-100 text-left hover:-translate-y-0.5 hover:shadow-lg transition-all flex items-center justify-between gap-2"
                            >
                              <div className="min-w-0">
                                <p className="text-[11px] font-bold text-slate-500 truncate">{tile.label}</p>
                                <p className="text-2xl font-black text-slate-900 tabular-nums mt-0.5">
                                  {tile.value}
                                </p>
                                <p className="text-[10px] font-semibold text-slate-400 truncate">{tile.sub}</p>
                              </div>
                              <span className={`h-9 w-9 rounded-xl ${tile.color} text-white flex items-center justify-center shrink-0`}>
                                <ArrowRight className="h-4 w-4" />
                              </span>
                            </button>
                          ))}
                        </div>
                      </section>
                    );
                  }

                  if (sectionKey === 'cards') {
                    return (
                      <section key="cards" className="max-w-[1200px] w-full mx-auto px-4 sm:px-6 mb-6 relative z-10 no-print">
                        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                          {visibleHomeCards.map((card) => (
                            <div
                              key={card.id}
                              className="group relative rounded-2xl bg-white p-5 shadow-md border border-slate-100 flex flex-col items-center text-center transition-transform duration-200 hover:-translate-y-1 hover:shadow-xl"
                            >
                              {card.badgeText && (
                                <span
                                  className="absolute top-3 left-3 rounded-md px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-white"
                                  style={{ backgroundColor: accent }}
                                >
                                  {card.badgeText}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => setModalCat({ kind: card.kind, key: card.key } as ActiveModalCategory)}
                                aria-label={`Pop open all ${card.title} services`}
                                title={`Pop open all ${card.count} ${card.title}`}
                                data-testid={`pop-icon-${card.key}`}
                                className="absolute top-3 right-3 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 hover:bg-[#d3121d] hover:text-white transition-colors"
                              >
                                <Maximize2 className="h-4 w-4" />
                              </button>

                              {card.customIconImage ? (
                                <img
                                  src={card.customIconImage}
                                  alt={card.title}
                                  className="h-14 w-14 rounded-full object-cover shadow-md mb-3 border border-slate-200"
                                />
                              ) : (
                                <div
                                  className={`h-14 w-14 rounded-full ${card.circleBg} text-white flex items-center justify-center shadow-md mb-3`}
                                >
                                  {card.icon}
                                </div>
                              )}

                              <h3 className={`text-base font-extrabold ${card.titleColor}`}>
                                {card.title}
                              </h3>
                              <p className="text-[11px] font-semibold text-slate-500 mb-3 tabular-nums">
                                {card.titleHindi} · {card.count} Services
                              </p>

                              <ul className="w-full text-left space-y-1.5 mb-4 flex-1 text-xs font-semibold text-slate-700">
                                {card.previewItems.map((line) => (
                                  <li key={line} className="flex items-start gap-1.5">
                                    <span className={`${card.dotColor} font-bold leading-none mt-0.5`}>•</span>
                                    <span>{line}</span>
                                  </li>
                                ))}
                              </ul>

                              <button
                                type="button"
                                onClick={() => setModalCat({ kind: card.kind, key: card.key } as ActiveModalCategory)}
                                className={`w-full inline-flex items-center justify-center gap-1.5 rounded-lg py-2 px-3 text-xs font-bold text-white transition-colors ${card.btnBg}`}
                              >
                                <span>Open All {card.count}</span>
                                <ArrowRight className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>

                        {renderCustomFeaturedServices()}
                      </section>
                    );
                  }

                  if (sectionKey === 'directory') {
                    if (!homeConfig.showDirectoryPreview) return null;
                    return (
                      <section key="directory" className="max-w-[1200px] w-full mx-auto px-4 sm:px-6 mb-10 no-print">
                        {renderServicesDirectory()}
                      </section>
                    );
                  }

                  if (sectionKey === 'features') {
                    if (homeConfig.showFeaturesRibbon === false) return null;
                    return (
                      <section key="features" className="max-w-[1200px] w-full mx-auto px-4 sm:px-6 mb-10 no-print">
                        <div className="rounded-xl bg-white border border-slate-200 p-5 shadow-xs grid grid-cols-2 md:grid-cols-5 gap-5">
                          {[
                            { icon: <Zap className="h-6 w-6" style={{ color: accent }} />, title: 'FAST SERVICE', sub: 'Quick Service Delivery' },
                            { icon: <Lock className="h-6 w-6" style={{ color: accent }} />, title: 'SECURE', sub: 'Safe Local Processing' },
                            { icon: <ThumbsUp className="h-6 w-6" style={{ color: accent }} />, title: 'EASY TO USE', sub: 'Simple Hindi & English' },
                            { icon: <Headset className="h-6 w-6" style={{ color: accent }} />, title: '24x7 SUPPORT', sub: 'Always Ready to Help' },
                            { icon: <ShieldCheck className="h-6 w-6" style={{ color: accent }} />, title: 'OFFICIAL LINKS', sub: 'Direct Gov Portals' },
                          ].map((f) => (
                            <div key={f.title} className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                              <div className="shrink-0">{f.icon}</div>
                              <div className="min-w-0">
                                <h4 className="text-xs font-extrabold text-slate-900 leading-tight">{f.title}</h4>
                                <p className="text-[11px] text-slate-500 leading-snug">{f.sub}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </section>
                    );
                  }

                  return null;
                })}
              </div>
            );
          })()}

          {activeSection === 'profile' && (
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6">
              <PublicProfileSection
                user={user}
                securityLocks={settings.securityLocks}
                pendingApplications={applications}
                onSave={onSaveProfile}
                onGoToPassword={() => navigate('password')}
                onOpenApplications={() => navigate('applications')}
              />
            </div>
          )}

          {activeSection === 'services' && (
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6 space-y-6">
              {renderCustomFeaturedServices()}
              {renderServicesDirectory()}
            </div>
          )}

          {activeSection === 'applications' && (
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6">
              <MyApplicationsSection
                applications={applications}
                onTrackApplication={(appId) => {
                  setTrackedAppId(appId);
                  navigate('status');
                }}
                onViewSlip={(app) => setSlipModalApp(app)}
                onDownloadReceipt={onDownloadReceipt}
              />
            </div>
          )}

          {activeSection === 'status' && (
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6">
              <ApplicationStatusSection
                applications={applications}
                initialAppId={trackedAppId}
                onViewSlip={(app) => setSlipModalApp(app)}
                onDownloadReceipt={onDownloadReceipt}
              />
            </div>
          )}

          {activeSection === 'documents' && (
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6">
              <DownloadDocumentsSection
                applications={applications}
                onDownloadReceipt={onDownloadReceipt}
                onNotify={onNotify}
              />
            </div>
          )}

          {activeSection === 'history' && (
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6">
              <HistorySection items={historyItems} onClear={onClearHistory} />
            </div>
          )}

          {activeSection === 'notifications' && (
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6">
              <NotificationsSection
                notifications={mergedNotifications}
                readIds={readNotifIds}
                onMarkRead={onMarkNotifRead}
                onMarkAllRead={onMarkAllNotifsRead}
              />
            </div>
          )}

          {activeSection === 'adminChat' && (
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6">
              <AdminSupportChat
                user={user}
                messages={chatMessages}
                onSendMessage={onSendChatMessage}
                onMarkRead={onMarkChatsRead}
              />
            </div>
          )}

          {activeSection === 'support' && (
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6">
              <SupportSection
                user={user}
                settings={settings}
                tickets={supportTickets}
                onSubmitTicket={onSubmitTicket}
              />
            </div>
          )}

          {activeSection === 'password' && (
            <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-6">
              <ChangePasswordSection
                user={user}
                locked={settings.securityLocks.lockPassword || settings.securityLocks.lockEntireProfile}
                onChangePassword={onChangePassword}
              />
            </div>
          )}
        </main>

        {/* Footer */}
        <footer className="mt-auto bg-[#0d0f12] text-white no-print">
          <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <div className="flex items-center gap-2.5 mb-2">
                <span className="rounded-full border-[3px] border-[#d3121d] bg-white px-2 py-0.5 text-xs font-black text-[#d3121d]">
                  RED
                </span>
                <span className="text-base font-extrabold">
                  RED <span className="text-[#d3121d]">ALL SERVICE</span>
                </span>
              </div>
              <p className="text-xs text-slate-400">
                {settings.tagline} Official government portals &amp; AI citizen tools.
              </p>
            </div>
            <div>
              <h3 className="text-xs font-bold mb-2.5 uppercase tracking-wider text-slate-300">
                Quick Links
              </h3>
              <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-slate-300">
                <button type="button" onClick={() => navigate('home')} className="hover:text-[#d3121d]">Home</button>
                <span className="text-slate-600">|</span>
                <button type="button" onClick={() => navigate('services')} className="hover:text-[#d3121d]">All Services</button>
                <span className="text-slate-600">|</span>
                <button type="button" onClick={() => navigate('applications')} className="hover:text-[#d3121d]">My Applications</button>
                <span className="text-slate-600">|</span>
                <button type="button" onClick={() => navigate('support')} className="hover:text-[#d3121d]">Help &amp; Support</button>
                <span className="text-slate-600">|</span>
                <button type="button" onClick={() => setTermsOpen(true)} className="hover:text-[#d3121d]">
                  Terms
                </button>
              </div>
            </div>
            <div>
              <h3 className="text-xs font-bold mb-2.5 uppercase tracking-wider text-slate-300">
                Contact Us
              </h3>
              <ul className="space-y-1.5 text-xs text-slate-300">
                <li className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-[#d3121d]" />
                  <a href={`tel:${settings.supportPhone.replace(/\s+/g, '')}`} className="hover:text-white">
                    {settings.supportPhone}
                  </a>
                </li>
                <li className="flex items-center gap-2">
                  <AtSign className="h-3.5 w-3.5 text-[#d3121d]" />
                  <span>{settings.supportHandle}</span>
                </li>
                <li className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 text-[#d3121d]" />
                  <a href={`mailto:${settings.supportEmail}`} className="hover:text-white">
                    {settings.supportEmail}
                  </a>
                </li>
              </ul>
            </div>
          </div>
          <div className="bg-[#d3121d] px-4 sm:px-6 py-2.5 text-xs font-semibold">
            <div className="max-w-[1200px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-1">
              <span>{settings.copyrightText}</span>
              <span>All Rights Reserved.</span>
            </div>
          </div>
        </footer>
      </div>

      {/* Service Category Pop-Up Modal */}
      {modalCat && (
        <div
          className="fixed inset-0 z-[1040] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5"
          role="dialog"
          aria-label="Service category popup"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalCat(null);
          }}
        >
          <div className="w-full max-w-3xl max-h-[88vh] rounded-2xl bg-white shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
            <div
              className={`flex items-center justify-between px-5 py-4 text-white ${
                modalCat.kind === 'gov'
                  ? GOV_CATEGORY_META[modalCat.key].badgeBg
                  : TOOL_CATEGORY_META[modalCat.key].badgeBg
              }`}
            >
              <div>
                <h3 className="text-lg font-extrabold">
                  {modalCat.kind === 'gov'
                    ? GOV_CATEGORY_META[modalCat.key].titleHindi
                    : TOOL_CATEGORY_META[modalCat.key].titleHindi}
                </h3>
                <p className="text-xs text-white/90">
                  {modalCat.kind === 'gov'
                    ? `Opens directly on official website (${GOV_CATEGORY_META[modalCat.key].portalLabel})`
                    : TOOL_CATEGORY_META[modalCat.key].subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalCat(null)}
                aria-label="Close service popup"
                className="h-9 w-9 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
              {modalCat.kind === 'gov'
                ? modalGovItems.map((srv) => (
                    <a
                      key={srv.id}
                      href={srv.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-start justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 hover:bg-white hover:border-[#0044CC] hover:shadow-sm transition-all"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900">{srv.titleHindi}</div>
                        <div className="text-xs text-slate-600 mt-0.5">{srv.titleEn}</div>
                        <div className="text-[11px] text-slate-500 mt-1">{srv.portalName}</div>
                      </div>
                      <ExternalLink className="h-4 w-4 text-[#0044CC] shrink-0 mt-1" />
                    </a>
                  ))
                : modalToolItems.map((tool) => (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => {
                        setModalCat(null);
                        onLaunchTool(tool);
                      }}
                      className="flex items-start justify-between gap-2 text-left rounded-xl border border-slate-200 bg-slate-50 p-3.5 hover:bg-white hover:border-[#d3121d] hover:shadow-sm transition-all"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900">{tool.titleHindi}</div>
                        <div className="text-xs text-slate-600 mt-0.5">{tool.titleEn}</div>
                        <div className="text-[11px] text-slate-500 mt-1">{tool.description}</div>
                      </div>
                      {tool.usesAi ? (
                        <Sparkles className="h-4 w-4 text-[#d3121d] shrink-0 mt-1" />
                      ) : (
                        <ArrowRight className="h-4 w-4 text-[#d3121d] shrink-0 mt-1" />
                      )}
                    </button>
                  ))}
            </div>
          </div>
        </div>
      )}

      {/* Published Custom Pop Icon Sub-Services Modal */}
      {activeCustomPop && (
        <div
          className="fixed inset-0 z-[1050] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5"
          role="dialog"
          aria-label={activeCustomPop.name}
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveCustomPop(null);
          }}
        >
          <div className="w-full max-w-2xl max-h-[85vh] rounded-2xl bg-white shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-5 py-4 bg-gradient-to-r from-[#071A3D] to-[#d3121d] text-white">
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-11 w-11 rounded-xl bg-white flex items-center justify-center overflow-hidden shrink-0">
                  {activeCustomPop.customIconImage ? (
                    <img
                      src={activeCustomPop.customIconImage}
                      alt={activeCustomPop.name}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <Sparkles className="h-6 w-6 text-[#d3121d]" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg font-extrabold truncate">{activeCustomPop.name}</h3>
                    {activeCustomPop.highlightName && (
                      <span className="rounded bg-amber-400 px-2 py-0.5 text-[10px] font-black uppercase text-slate-950">
                        {activeCustomPop.highlightName}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-blue-100 truncate">
                    {activeCustomPop.category} · {activeCustomPop.priceLabel}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveCustomPop(null)}
                aria-label="Close custom service popup"
                className="h-9 w-9 rounded-full bg-white/15 flex items-center justify-center hover:bg-white/25 shrink-0"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
              {(activeCustomPop.subServices || []).map((sub) => {
                const isLink = sub.actionType === 'link' && Boolean(sub.externalUrl);
                const href = isLink && sub.externalUrl ? sanitizeExternalUrl(sub.externalUrl) : null;
                if (isLink && href) {
                  return (
                    <a
                      key={sub.id}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => onOpenCustomAiLog?.(`${activeCustomPop.name} — ${sub.serviceName}`)}
                      className="flex items-start justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 hover:bg-white hover:border-[#0044CC] hover:shadow-sm transition-all"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900">{sub.serviceName}</div>
                        <div className="text-[11px] font-semibold text-[#0044CC] mt-1">External Link</div>
                      </div>
                      <ExternalLink className="h-4 w-4 text-[#0044CC] shrink-0 mt-1" />
                    </a>
                  );
                }
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => launchSubService(activeCustomPop, sub)}
                    className="flex items-start justify-between gap-2 text-left rounded-xl border border-slate-200 bg-slate-50 p-3.5 hover:bg-white hover:border-[#d3121d] hover:shadow-sm transition-all"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-slate-900">{sub.serviceName}</div>
                      <div className="text-[11px] font-semibold text-[#d3121d] mt-1">Auto AI Service</div>
                    </div>
                    <Sparkles className="h-4 w-4 text-[#d3121d] shrink-0 mt-1" />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {activeCustomAi && (
        <CustomAiServiceModal
          service={activeCustomAi}
          onClose={() => setActiveCustomAi(null)}
          onNotify={onNotify}
        />
      )}

      <NotificationPop
        open={notifPopOpen}
        notifications={mergedNotifications}
        readIds={readNotifIds}
        mode="public"
        onClose={() => setNotifPopOpen(false)}
        onMarkRead={onMarkNotifRead}
        onViewAll={() => navigate('notifications')}
      />

      <ApplicationSlipModal
        application={slipModalApp}
        settings={settings}
        mode="user"
        onClose={() => setSlipModalApp(null)}
        onNotify={onNotify}
      />

      <TermsModal
        open={termsOpen}
        onClose={() => setTermsOpen(false)}
        onAccept={() => {
          setTermsOpen(false);
          onNotify('Terms & Conditions accepted!');
        }}
      />
    </div>
  );
}
