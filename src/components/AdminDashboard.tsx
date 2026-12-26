import React from 'react';
import {
  Home,
  Users,
  UserPlus,
  Wrench,
  FileText,
  CheckSquare,
  CreditCard,
  BarChart3,
  Bell,
  Settings,
  UserCircle,
  Shield,
  LogOut,
  ArrowLeft,
  ChevronRight,
  Crown,
  Plus,
  Search,
  Eye,
  Pencil,
  Ban,
  CheckCircle2,
  Trash2,
  Menu,
  X,
  Hourglass,
  Send,
  Download,
  MessageCircle,
  Clock,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import {
  AdminChatMessage,
  AdminServiceCard,
  ApplicationRecord,
  DeletedUserLogEntry,
  HomePageConfig,
  NotificationItem,
  PaymentRecord,
  UserProfile,
  WebsiteSettings,
} from '../types/portal';
import { ADMIN_BANNER_IMAGE } from '../data/constants';
import {
  filterUsers,
  formatRemainingDuration,
  getEffectiveUserStatus,
  getIncompleteProfileFields,
  getUserDisplayName,
  getUserLockRemainingMs,
  isSyntheticAuthEmail,
  paginateItems,
} from '../utils/portalLogic';
import { UserAvatar } from './UserAvatar';
import { AdminChatInbox } from './public/AdminSupportChat';
import { NotificationPop } from './NotificationPop';
import { ServicesWorkflowPanel } from './admin/ServicesWorkflowPanel';
import { WebsiteSettingsPanel } from './admin/WebsiteSettingsPanel';
import { DemoIdCreator, SecuritySettingsPanel } from './admin/SecurityAndDemoPanels';
import { AdminApplicationsPanel } from './admin/AdminApplicationsPanel';

type AdminTab =
  | 'dashboard'
  | 'users'
  | 'registration'
  | 'services'
  | 'applications'
  | 'approvals'
  | 'payments'
  | 'reports'
  | 'notifications'
  | 'chat'
  | 'settings'
  | 'profile'
  | 'security';

interface AdminDashboardProps {
  adminUser: UserProfile;
  users: UserProfile[];
  deletedUsersCount: number;
  deletedUsersLog: DeletedUserLogEntry[];
  services: AdminServiceCard[];
  applications: ApplicationRecord[];
  payments: PaymentRecord[];
  notifications: NotificationItem[];
  chatMessages: AdminChatMessage[];
  settings: WebsiteSettings;
  homeDraftA3: HomePageConfig | null;
  homeSubmitted: HomePageConfig | null;
  homePublished: HomePageConfig;
  onUpdateUsers: (next: UserProfile[]) => void;
  onDeleteUserConfirmed: (user: UserProfile) => void;
  onCreateDemoUser: (user: UserProfile) => Promise<{ ok: boolean; cloudSaved?: boolean; error?: string }>;
  onUpdateServices: (next: AdminServiceCard[]) => void;
  onUpdateApplications: (next: ApplicationRecord[]) => void;
  onSubmitProfileApp: (appId: string) => void;
  onVerifyProfileApp: (appId: string) => void;
  onRejectProfileApp: (appId: string, reason: string) => void;
  onUpdateNotifications: (next: NotificationItem[]) => void;
  onAdminReplyChat: (userId: string, userName: string, text: string) => void;
  onMarkAdminChatRead: (userId: string) => void;
  onUpdateSettings: (next: WebsiteSettings) => void;
  onSaveHomeDraftA3: (cfg: HomePageConfig | null) => void;
  onSaveHomeSubmitted: (cfg: HomePageConfig | null) => void;
  onPublishHome: (cfg: HomePageConfig) => void;
  onLogout: () => void;
  onNotify: (msg: string) => void;
}

const ACTIVITY_7D = [
  { label: 'Mon', visits: 4200 },
  { label: 'Tue', visits: 5100 },
  { label: 'Wed', visits: 5900 },
  { label: 'Thu', visits: 6850 },
  { label: 'Fri', visits: 6100 },
  { label: 'Sat', visits: 5400 },
  { label: 'Sun', visits: 6450 },
];

const ACTIVITY_30D = [
  { label: 'W1', visits: 18400 },
  { label: 'W2', visits: 22100 },
  { label: 'W3', visits: 26800 },
  { label: 'W4', visits: 29450 },
];

export function AdminDashboard({
  adminUser,
  users,
  deletedUsersCount,
  deletedUsersLog,
  services,
  applications,
  payments,
  notifications,
  chatMessages,
  settings,
  homeDraftA3,
  homeSubmitted,
  homePublished,
  onUpdateUsers,
  onDeleteUserConfirmed,
  onCreateDemoUser,
  onUpdateServices,
  onSubmitProfileApp,
  onVerifyProfileApp,
  onRejectProfileApp,
  onUpdateNotifications,
  onAdminReplyChat,
  onMarkAdminChatRead,
  onUpdateSettings,
  onSaveHomeDraftA3,
  onSaveHomeSubmitted,
  onPublishHome,
  onLogout,
  onNotify,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = React.useState<AdminTab>('dashboard');
  const [tabHistory, setTabHistory] = React.useState<AdminTab[]>([]);
  const [mobileNavOpen, setMobileNavOpen] = React.useState(false);

  const navigateTab = (tab: AdminTab) => {
    if (tab !== activeTab) {
      setTabHistory((prev) => [...prev.slice(-19), activeTab]);
    }
    setActiveTab(tab);
    setMobileNavOpen(false);
  };

  const goBackTab = () => {
    setTabHistory((prev) => {
      if (prev.length === 0) {
        setActiveTab('dashboard');
        return [];
      }
      const next = [...prev];
      setActiveTab(next.pop() || 'dashboard');
      return next;
    });
    setMobileNavOpen(false);
  };
  const [chartRange, setChartRange] = React.useState<'7d' | '30d'>('7d');
  const [notifPopOpen, setNotifPopOpen] = React.useState(false);
  const [openAddSrvSignal, setOpenAddSrvSignal] = React.useState(0);
  const [nowTick, setNowTick] = React.useState(() => Date.now());

  // Live 1s tick when any user has an active lock timer
  React.useEffect(() => {
    const hasTimer = users.some((u) => getUserLockRemainingMs(u, Date.now()) > 0);
    if (!hasTimer) return;
    setNowTick(Date.now());
    const t = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, [users]);

  // User Management state
  const [userSearch, setUserSearch] = React.useState('');
  const [userPage, setUserPage] = React.useState(1);
  const [viewUser, setViewUser] = React.useState<UserProfile | null>(null);
  const [editUser, setEditUser] = React.useState<UserProfile | null>(null);
  const [timerUser, setTimerUser] = React.useState<UserProfile | null>(null);
  const [quickTimerPreset, setQuickTimerPreset] = React.useState<string>('5m');
  const [quickCustomMinutes, setQuickCustomMinutes] = React.useState<string>('2');
  const [deletedLogOpen, setDeletedLogOpen] = React.useState(false);
  const [timerPreset, setTimerPreset] = React.useState<string>('keep');
  const [customMinutes, setCustomMinutes] = React.useState<string>('2');
  const [confirmAction, setConfirmAction] = React.useState<{
    title: string;
    message: string;
    confirmLabel: string;
    tone: 'danger' | 'primary' | 'amber';
    onConfirm: () => void;
  } | null>(null);

  // Notifications composer state
  const [notifTitle, setNotifTitle] = React.useState('');
  const [notifBody, setNotifBody] = React.useState('');
  const [notifTarget, setNotifTarget] = React.useState<NotificationItem['target']>('All Users');

  const unreadCount = notifications.filter((n) => !n.read).length;
  const unreadChatCount = chatMessages.filter((m) => m.sender === 'user' && !m.readByAdmin).length;

  const totalUsersMetric = 12533 + users.length;
  const approvedApps = applications.filter((a) => a.status === 'Approved' || a.status === 'Verified').length;
  const pendingApps = applications.filter(
    (a) => a.status === 'Pending' || a.status === 'In Review' || a.status === 'AI Check' || a.status === 'Admin Review' || a.status === 'Submitted'
  ).length;
  const actionAppsBadge = applications.filter(
    (a) => a.status === 'Admin Review' || a.status === 'Submitted' || a.status === 'AI Check'
  ).length;
  const totalAppsMetric = 8723 + applications.length;
  const approvedMetric = 7853 + approvedApps;
  const pendingMetric = 870 + pendingApps;

  const activeUsersCount = users.filter((u) => getEffectiveUserStatus(u, nowTick) === 'Active').length;
  const blockedUsersCount = users.filter((u) => getEffectiveUserStatus(u, nowTick) === 'Blocked').length;
  const timerUsersCount = users.filter((u) => getEffectiveUserStatus(u, nowTick) === 'Timer Pending').length;

  const filteredUsers = filterUsers(users, userSearch);
  const pagedUsers = paginateItems(filteredUsers, userPage, 5);

  const navItems: { id: AdminTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <Home className="h-4 w-4" /> },
    { id: 'users', label: 'User Management', icon: <Users className="h-4 w-4" /> },
    { id: 'registration', label: 'Registration', icon: <UserPlus className="h-4 w-4" /> },
    { id: 'services', label: 'Services', icon: <Wrench className="h-4 w-4" /> },
    { id: 'applications', label: 'Applications', icon: <FileText className="h-4 w-4" />, badge: actionAppsBadge },
    { id: 'approvals', label: 'Approvals', icon: <CheckSquare className="h-4 w-4" /> },
    { id: 'payments', label: 'Payments', icon: <CreditCard className="h-4 w-4" /> },
    { id: 'reports', label: 'Reports', icon: <BarChart3 className="h-4 w-4" /> },
    { id: 'notifications', label: 'Notifications', icon: <Bell className="h-4 w-4" /> },
    { id: 'chat', label: 'Support Chat', icon: <MessageCircle className="h-4 w-4" />, badge: unreadChatCount },
    { id: 'settings', label: 'Website Settings', icon: <Settings className="h-4 w-4" /> },
    { id: 'profile', label: 'Admin Profile', icon: <UserCircle className="h-4 w-4" /> },
    { id: 'security', label: 'Security Settings', icon: <Shield className="h-4 w-4" /> },
  ];

  const resolveTimerMs = (preset: string, customMins: string): number | null => {
    if (preset === 'clear') return null;
    if (preset === '15s') return Date.now() + 15 * 1000;
    if (preset === '1m') return Date.now() + 60 * 1000;
    if (preset === '5m') return Date.now() + 5 * 60 * 1000;
    if (preset === '15m') return Date.now() + 15 * 60 * 1000;
    if (preset === '30m') return Date.now() + 30 * 60 * 1000;
    if (preset === '60m') return Date.now() + 60 * 60 * 1000;
    if (preset === 'custom') {
      const mins = Math.max(0.25, Number(customMins) || 1);
      return Date.now() + Math.round(mins * 60 * 1000);
    }
    return undefined as unknown as null;
  };

  const requestToggleBlockUser = (u: UserProfile) => {
    const effective = getEffectiveUserStatus(u, Date.now());
    const willUnblock = effective === 'Blocked';
    const label = getUserDisplayName(u);
    setConfirmAction({
      title: willUnblock ? 'Confirm Unblock User' : 'Confirm Block User',
      message: willUnblock
        ? `Are you sure you want to UNBLOCK "${label}" (@${u.username})? They will be able to log in again.`
        : `Are you sure you want to BLOCK "${label}" (@${u.username})? They will not be able to log in until unblocked.`,
      confirmLabel: 'OK',
      tone: willUnblock ? 'primary' : 'danger',
      onConfirm: () => {
        onUpdateUsers(
          users.map((x) =>
            x.id !== u.id
              ? x
              : willUnblock
              ? { ...x, status: 'Active', lockedUntil: null }
              : { ...x, status: 'Blocked', lockedUntil: null }
          )
        );
        onNotify(willUnblock ? `Unblocked ${label}.` : `Blocked ${label}.`);
      },
    });
  };

  const requestDeleteUser = (u: UserProfile) => {
    const label = getUserDisplayName(u);
    setConfirmAction({
      title: 'Confirm Delete User',
      message: `Are you sure you want to permanently DELETE "${label}" (@${u.username})? This action will increment the Deleted Users count.`,
      confirmLabel: 'OK, Delete',
      tone: 'danger',
      onConfirm: () => {
        onDeleteUserConfirmed(u);
      },
    });
  };

  const openBlockTimerModal = (u: UserProfile) => {
    setTimerUser(u);
    setQuickTimerPreset(getUserLockRemainingMs(u, Date.now()) > 0 ? 'clear' : '5m');
    setQuickCustomMinutes('2');
  };

  const requestApplyQuickTimer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!timerUser) return;
    const label = getUserDisplayName(timerUser);
    const target = timerUser;
    const nextLockedUntil = resolveTimerMs(quickTimerPreset, quickCustomMinutes);
    const isClear = quickTimerPreset === 'clear';
    setConfirmAction({
      title: isClear ? 'Clear Block Timer?' : 'Apply Block Timer?',
      message: isClear
        ? `Clear temporary block timer for "${label}" (@${target.username}) and allow login now?`
        : `Temporarily lock "${label}" (@${target.username}) with timer (${quickTimerPreset === 'custom' ? `${quickCustomMinutes} min` : quickTimerPreset})?`,
      confirmLabel: 'OK',
      tone: isClear ? 'primary' : 'amber',
      onConfirm: () => {
        setNowTick(Date.now());
        onUpdateUsers(
          users.map((u) =>
            u.id === target.id
              ? {
                  ...u,
                  status: isClear ? 'Active' : 'Timer Pending',
                  lockedUntil: isClear ? null : nextLockedUntil,
                }
              : u
          )
        );
        setTimerUser(null);
        onNotify(isClear ? `Block timer cleared for ${label}.` : `Block timer set for ${label}.`);
      },
    });
  };

  const openEditUserModal = (u: UserProfile) => {
    setEditUser({ ...u, status: getEffectiveUserStatus(u, Date.now()) });
    setTimerPreset('keep');
    setCustomMinutes('2');
  };

  const handleSaveEditedUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser) return;
    let nextLockedUntil: number | null | undefined = editUser.lockedUntil;
    let nextStatus = editUser.status;

    if (timerPreset === 'clear') {
      nextLockedUntil = null;
      if (nextStatus === 'Timer Pending') nextStatus = 'Active';
    } else if (timerPreset !== 'keep') {
      nextLockedUntil = resolveTimerMs(timerPreset, customMinutes);
      nextStatus = 'Timer Pending';
    } else if (nextStatus === 'Active') {
      nextLockedUntil = null;
    }

    const updated: UserProfile = {
      ...editUser,
      status: nextStatus,
      lockedUntil: nextLockedUntil,
    };
    const label = getUserDisplayName(updated);
    setConfirmAction({
      title: 'Save User Changes?',
      message: `Confirm updating account details for "${label}" (@${updated.username}) with status "${nextStatus}"?`,
      confirmLabel: 'OK',
      tone: 'primary',
      onConfirm: () => {
        setNowTick(Date.now());
        onUpdateUsers(users.map((u) => (u.id === updated.id ? updated : u)));
        setEditUser(null);
        onNotify(
          nextStatus === 'Timer Pending'
            ? `Temporary lock timer set for ${label}.`
            : `Updated details for ${label}.`
        );
      },
    });
  };

  const handleSendNotification = (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifTitle.trim() || !notifBody.trim()) return;
    const today = new Date().toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
    const item: NotificationItem = {
      id: `n-${Date.now()}`,
      title: notifTitle.trim(),
      message: notifBody.trim(),
      target: notifTarget,
      date: today,
      read: false,
    };
    onUpdateNotifications([item, ...notifications]);
    setNotifTitle('');
    setNotifBody('');
    onNotify('Notification sent successfully!');
  };

  const handleDeleteNotification = (id: string) => {
    onUpdateNotifications(notifications.filter((n) => n.id !== id));
    onNotify('Notification deleted.');
  };

  const handleExportCsv = () => {
    const headers = ['ID', 'Applicant', 'Mobile', 'Service', 'Date', 'Fee', 'Status'];
    const rows = applications.map((a) =>
      [a.id, a.applicantName, a.mobile, a.serviceType, a.date, a.fee, a.status].join(',')
    );
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'red-all-service-report.csv';
    link.click();
    URL.revokeObjectURL(url);
    onNotify('CSV report downloaded!');
  };

  // Unread user chat popup preview (when Admin is not on Support Chat tab)
  const latestUnreadChat =
    activeTab !== 'chat'
      ? chatMessages.find((m) => m.sender === 'user' && !m.readByAdmin) || null
      : null;

  const SidebarContent = (
    <div className="flex flex-col h-full bg-[#071A3D] text-white">
      <div className="px-4 py-4 flex items-center justify-between border-b border-white/10">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-[#ef4444] to-[#b91c1c] font-black text-lg text-white shadow-md">
            R
          </div>
          <div className="min-w-0">
            <div className="text-sm font-black tracking-tight italic truncate">RED ALL SERVICE</div>
            <div className="text-[10px] text-blue-200/80 truncate">Admin Control Panel</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileNavOpen(false)}
          className="lg:hidden p-1 text-slate-300 hover:text-white"
          aria-label="Close sidebar"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto py-3 px-2.5 space-y-0.5">
        {navItems.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigateTab(item.id)}
              className={`w-full flex items-center justify-between rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-[#E11D2E] text-white shadow-sm'
                  : 'text-slate-200/90 hover:bg-white/10 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                {item.icon}
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.badge === 'number' && item.badge > 0 ? (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-black leading-none shrink-0 animate-pulse ${
                    active ? 'bg-white text-[#E11D2E]' : 'bg-[#E11D2E] text-white'
                  }`}
                >
                  {item.badge}
                </span>
              ) : (
                !active && <ChevronRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              )}
            </button>
          );
        })}

        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-xs font-semibold text-rose-200 hover:bg-white/10 hover:text-white mt-2"
        >
          <LogOut className="h-4 w-4" />
          <span>Logout</span>
        </button>
      </nav>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#eef2f9] text-slate-900">
      <aside className="hidden lg:block w-60 shrink-0 sticky top-0 h-screen shadow-xl z-30">
        {SidebarContent}
      </aside>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-64 h-full shadow-2xl">{SidebarContent}</div>
          <button
            type="button"
            aria-label="Close overlay"
            className="flex-1 bg-slate-950/60"
            onClick={() => setMobileNavOpen(false)}
          />
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-14 bg-gradient-to-r from-[#071A3D] via-[#0B2D6E] to-[#071A3D] text-white px-4 sm:px-6 flex items-center justify-between shadow-md sticky top-0 z-20">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open menu"
              className="lg:hidden rounded-lg p-1.5 hover:bg-white/10"
            >
              <Menu className="h-5 w-5" />
            </button>
            {activeTab !== 'dashboard' && (
              <button
                type="button"
                onClick={goBackTab}
                aria-label="Go back to previous admin tab"
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-xs font-bold text-white transition-colors shrink-0"
              >
                <ArrowLeft className="h-4 w-4 shrink-0" />
                <span className="hidden sm:inline">Back</span>
              </button>
            )}
            <h1 className="text-sm sm:text-base font-extrabold tracking-tight truncate">
              {navItems.find((n) => n.id === activeTab)?.label || 'Dashboard'}
            </h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {/* Unread Chat Quick Pop Trigger */}
            {unreadChatCount > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('chat')}
                aria-label="Unread support chats"
                className="relative rounded-full p-2 hover:bg-white/10 transition-colors"
              >
                <MessageCircle className="h-5 w-5 text-amber-300" />
                <span className="absolute top-0.5 right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E11D2E] px-1 text-[10px] font-bold animate-pulse">
                  {unreadChatCount}
                </span>
              </button>
            )}

            {/* Notification Bell Icon -> Opens Compact OTP-Style Notification Pop */}
            <button
              type="button"
              onClick={() => setNotifPopOpen((v) => !v)}
              aria-label="Notifications"
              className="relative rounded-full p-2 hover:bg-white/10 transition-colors"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute top-0.5 right-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E11D2E] px-1 text-[10px] font-bold">
                  {unreadCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className="flex items-center gap-2 rounded-full bg-white/10 pl-1 pr-3 py-1 hover:bg-white/20 transition-colors"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-[#2563EB]">
                <UserCircle className="h-5 w-5 text-white" />
              </div>
              <span className="text-xs font-bold hidden sm:inline">Admin</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-[1400px] w-full mx-auto space-y-5">
          {/* 1. DASHBOARD */}
          {activeTab === 'dashboard' && (
            <>
              <div className="relative rounded-2xl overflow-hidden shadow-md border border-blue-900/20 min-h-[126px] flex items-center px-6 py-5 text-white bg-[#0a2558]">
                <img
                  src={ADMIN_BANNER_IMAGE}
                  alt="Admin banner backdrop"
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-90"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-[#071A3D]/95 via-[#0b3175]/75 to-transparent" />
                <div className="relative z-10 flex items-center gap-4">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-400/20 border border-amber-300/40 shrink-0">
                    <Crown className="h-7 w-7 text-amber-400" />
                  </div>
                  <div>
                    <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                      Welcome Back, Admin!
                    </h2>
                    <p className="text-xs sm:text-sm text-blue-100 mt-0.5">
                      Manage your website and services efficiently.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <KpiCard title="Total Users" value={totalUsersMetric.toLocaleString()} bg="bg-gradient-to-r from-[#0052CC] to-[#1D4ED8]" icon={<Users className="h-9 w-9 text-white/95" />} onClick={() => setActiveTab('users')} />
                <KpiCard title="Total Applications" value={totalAppsMetric.toLocaleString()} bg="bg-gradient-to-r from-[#E11D2E] to-[#DC2626]" icon={<FileText className="h-9 w-9 text-white/95" />} onClick={() => setActiveTab('applications')} />
                <KpiCard title="Approved" value={approvedMetric.toLocaleString()} bg="bg-gradient-to-r from-[#16A34A] to-[#059669]" icon={<CheckCircle2 className="h-9 w-9 text-white/95" />} onClick={() => setActiveTab('approvals')} />
                <KpiCard title="Pending" value={pendingMetric.toLocaleString()} bg="bg-gradient-to-r from-[#7C3AED] to-[#6D28D9]" icon={<Hourglass className="h-9 w-9 text-white/95" />} onClick={() => setActiveTab('approvals')} />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                <div className="lg:col-span-8 rounded-2xl bg-white border border-slate-200 p-5 shadow-sm flex flex-col">
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <h3 className="text-base font-extrabold text-slate-900">Website Activity</h3>
                    <select
                      aria-label="Activity timeframe"
                      value={chartRange}
                      onChange={(e) => setChartRange(e.target.value as '7d' | '30d')}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700"
                    >
                      <option value="7d">Last 7 Days</option>
                      <option value="30d">Last 30 Days</option>
                    </select>
                  </div>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={chartRange === '7d' ? ACTIVITY_7D : ACTIVITY_30D}>
                        <defs>
                          <linearGradient id="adminActivityBlue" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#2563EB" stopOpacity={0.35} />
                            <stop offset="95%" stopColor="#2563EB" stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#475569' }} />
                        <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                        <Tooltip />
                        <Area type="monotone" dataKey="visits" stroke="#2563EB" strokeWidth={3} fill="url(#adminActivityBlue)" dot={{ r: 4, fill: '#fff', stroke: '#2563EB', strokeWidth: 2 }} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-4 rounded-2xl bg-white border border-slate-200 p-5 shadow-sm flex flex-col">
                  <h3 className="text-base font-extrabold text-slate-900 mb-4">Quick Actions</h3>
                  <div className="flex flex-col gap-3 flex-1 justify-center">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTab('services');
                        setOpenAddSrvSignal((s) => s + 1);
                      }}
                      className="flex items-center gap-3 rounded-xl bg-gradient-to-r from-[#0052CC] to-[#2563EB] px-4 py-3 text-sm font-bold text-white shadow-sm"
                    >
                      <Plus className="h-5 w-5" /> Add New Service
                    </button>
                    <button type="button" onClick={() => setActiveTab('applications')} className="flex items-center gap-3 rounded-xl bg-gradient-to-r from-[#E11D2E] to-[#DC2626] px-4 py-3 text-sm font-bold text-white shadow-sm">
                      <FileText className="h-5 w-5" /> View Applications
                    </button>
                    <button type="button" onClick={handleExportCsv} className="flex items-center gap-3 rounded-xl bg-gradient-to-r from-[#16A34A] to-[#059669] px-4 py-3 text-sm font-bold text-white shadow-sm">
                      <BarChart3 className="h-5 w-5" /> Generate Report
                    </button>
                    <button type="button" onClick={() => setActiveTab('notifications')} className="flex items-center gap-3 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] px-4 py-3 text-sm font-bold text-white shadow-sm">
                      <Bell className="h-5 w-5" /> Send Notification
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* 2. USER MANAGEMENT */}
          {activeTab === 'users' && (
            <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-100 text-[#0044CC]">
                    <Users className="h-6 w-6" />
                  </div>
                  <div>
                    <h2 className="text-lg font-extrabold text-slate-900">User Management</h2>
                    <p className="text-xs text-slate-500">Status, View, Edit, Block, Block Timer, Delete &amp; Deleted Users Count (with OK / Cancel confirm)</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  <div className="relative flex-1 sm:w-64">
                    <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={userSearch}
                      onChange={(e) => {
                        setUserSearch(e.target.value);
                        setUserPage(1);
                      }}
                      placeholder="Search by Name, User ID, Mobile..."
                      className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-xs focus:border-[#0044CC] focus:outline-none"
                    />
                  </div>
                  <button type="button" onClick={() => setUserPage(1)} className="rounded-lg bg-[#0044CC] px-4 py-2 text-xs font-bold text-white">
                    Search
                  </button>
                </div>
              </div>

              {/* User Management Summary Strip including Deleted Users Count */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                  <p className="text-[10px] font-bold uppercase text-slate-500">Total Users</p>
                  <p className="text-xl font-black text-slate-900 tabular-nums">{users.length}</p>
                </div>
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5">
                  <p className="text-[10px] font-bold uppercase text-emerald-700">Active</p>
                  <p className="text-xl font-black text-emerald-800 tabular-nums">{activeUsersCount}</p>
                </div>
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5">
                  <p className="text-[10px] font-bold uppercase text-rose-700">Blocked</p>
                  <p className="text-xl font-black text-rose-800 tabular-nums">{blockedUsersCount}</p>
                </div>
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5">
                  <p className="text-[10px] font-bold uppercase text-amber-700">Timer Locked</p>
                  <p className="text-xl font-black text-amber-800 tabular-nums">{timerUsersCount}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setDeletedLogOpen(true)}
                  className="rounded-xl border border-red-300 bg-red-50 hover:bg-red-100 transition-colors px-3.5 py-2.5 text-left"
                >
                  <p className="text-[10px] font-bold uppercase text-red-700">Deleted Users</p>
                  <p className="text-xl font-black text-red-800 tabular-nums flex items-center justify-between">
                    <span>{deletedUsersCount}</span>
                    <span className="text-[10px] font-bold underline">Log</span>
                  </p>
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[860px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="bg-[#0038A8] text-white">
                      <th className="py-3 px-4 font-bold">#</th>
                      <th className="py-3 px-4 font-bold">Name / User ID</th>
                      <th className="py-3 px-4 font-bold">Mobile</th>
                      <th className="py-3 px-4 font-bold">Email</th>
                      <th className="py-3 px-4 font-bold text-center">Status</th>
                      <th className="py-3 px-4 font-bold text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pagedUsers.slice.map((u, idx) => {
                      const effStatus = getEffectiveUserStatus(u, nowTick);
                      const remMs = getUserLockRemainingMs(u, nowTick);
                      const missingCount = getIncompleteProfileFields(u).length;
                      const displayEmail =
                        u.profileEmailMissing || isSyntheticAuthEmail(u.email) ? '— (Not filled)' : u.email || '—';
                      return (
                        <tr key={u.id} className="hover:bg-blue-50/40 transition-colors">
                          <td className="py-3 px-4 font-mono tabular-nums font-semibold text-slate-600">
                            {pagedUsers.startIndex + idx}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <div className="relative shrink-0">
                                <UserAvatar avatarType={u.avatarType} avatarValue={u.avatarValue} avatarBg={u.avatarBg} alt={getUserDisplayName(u)} sizeClass="h-8 w-8" textClass="text-base" />
                                {missingCount > 0 && (
                                  <span
                                    title={`${missingCount} missing profile field(s)`}
                                    className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-[#E11D2E] ring-2 ring-white"
                                  />
                                )}
                              </div>
                              <div>
                                <div className="font-bold text-slate-900 flex items-center gap-1.5">
                                  <span>{u.fullName?.trim() || <span className="italic text-slate-400">(Empty Name)</span>}</span>
                                </div>
                                <div className="text-[10px] font-mono text-slate-500">@{u.username}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4 font-mono tabular-nums text-slate-700">{u.mobile}</td>
                          <td className="py-3 px-4 text-slate-700">{displayEmail}</td>
                          <td className="py-3 px-4 text-center">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[11px] font-bold text-white whitespace-nowrap ${
                                effStatus === 'Active'
                                  ? 'bg-[#16A34A]'
                                  : effStatus === 'Blocked'
                                  ? 'bg-[#E11D2E]'
                                  : 'bg-amber-500'
                              }`}
                            >
                              {effStatus === 'Timer Pending' && <Clock className="h-3 w-3" />}
                              <span>{effStatus}</span>
                            </span>
                            {remMs > 0 && (
                              <div className="text-[10px] font-mono font-bold text-amber-700 mt-0.5 tabular-nums">
                                {formatRemainingDuration(remMs)}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center justify-center gap-1.5 flex-wrap">
                              <button type="button" onClick={() => setViewUser(u)} className="inline-flex items-center gap-1 rounded-md bg-[#0052CC] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#003d99]">
                                <Eye className="h-3 w-3" /> View
                              </button>
                              <button type="button" onClick={() => openEditUserModal(u)} className="inline-flex items-center gap-1 rounded-md bg-[#F59E0B] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#D97706]">
                                <Pencil className="h-3 w-3" /> Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => requestToggleBlockUser(u)}
                                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-bold text-white ${
                                  effStatus === 'Blocked' ? 'bg-[#16A34A]' : 'bg-[#7C3AED]'
                                }`}
                              >
                                <Ban className="h-3 w-3" /> {effStatus === 'Blocked' ? 'Unblock' : 'Block'}
                              </button>
                              <button
                                type="button"
                                onClick={() => openBlockTimerModal(u)}
                                className="inline-flex items-center gap-1 rounded-md bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-700"
                              >
                                <Clock className="h-3 w-3" /> Timer
                              </button>
                              <button
                                type="button"
                                onClick={() => requestDeleteUser(u)}
                                className="inline-flex items-center gap-1 rounded-md bg-[#E11D2E] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#b91c1c]"
                              >
                                <Trash2 className="h-3 w-3" /> Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {pagedUsers.slice.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-8 text-center text-slate-500 font-semibold">
                          No users found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 pt-1">
                <span>
                  Showing <strong>{pagedUsers.startIndex}</strong> to <strong>{pagedUsers.endIndex}</strong> of <strong>{filteredUsers.length}</strong> entries
                </span>
                <div className="flex items-center gap-1.5">
                  <button type="button" disabled={pagedUsers.currentPage <= 1} onClick={() => setUserPage((p) => Math.max(1, p - 1))} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 disabled:opacity-50">
                    Previous
                  </button>
                  {Array.from({ length: pagedUsers.totalPages }, (_, i) => i + 1).map((p) => (
                    <button key={p} type="button" onClick={() => setUserPage(p)} className={`rounded-md px-3 py-1.5 font-bold tabular-nums ${pagedUsers.currentPage === p ? 'bg-[#0044CC] text-white' : 'border border-slate-300 bg-white text-slate-700'}`}>
                      {p}
                    </button>
                  ))}
                  <button type="button" disabled={pagedUsers.currentPage >= pagedUsers.totalPages} onClick={() => setUserPage((p) => Math.min(pagedUsers.totalPages, p + 1))} className="rounded-md border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 disabled:opacity-50">
                    Next
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 3. REGISTRATION (Includes Quick Demo ID Creator) */}
          {activeTab === 'registration' && (
            <div className="space-y-5">
              <DemoIdCreator
                existingUsers={users}
                onCreateUser={onCreateDemoUser}
                onNotify={onNotify}
              />

              <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-4">
                <h2 className="text-lg font-extrabold text-slate-900">Recent Registrations</h2>
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full min-w-[650px] text-left text-xs">
                    <thead className="bg-[#0038A8] text-white">
                      <tr>
                        <th className="py-3 px-4">User</th>
                        <th className="py-3 px-4">User ID</th>
                        <th className="py-3 px-4">Location</th>
                        <th className="py-3 px-4">Mobile</th>
                        <th className="py-3 px-4">Joined</th>
                        <th className="py-3 px-4">Last Login</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {users.map((u) => (
                        <tr key={u.id}>
                          <td className="py-3 px-4 font-bold">{u.fullName}</td>
                          <td className="py-3 px-4 font-mono text-[#0044CC]">@{u.username}</td>
                          <td className="py-3 px-4">{u.district}, {u.state}</td>
                          <td className="py-3 px-4 font-mono tabular-nums">{u.mobile}</td>
                          <td className="py-3 px-4 tabular-nums">{u.registeredAt}</td>
                          <td className="py-3 px-4 tabular-nums text-slate-600">{u.lastLoginAt || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* 4. SERVICES MANAGEMENT & SERVICES PUBLISH */}
          {activeTab === 'services' && (
            <ServicesWorkflowPanel
              services={services}
              openAddSignal={openAddSrvSignal}
              onUpdateServices={onUpdateServices}
              onNotify={onNotify}
            />
          )}

          {/* APPLICATIONS & APPROVALS (4-tab workflow: AI Check, Admin Review, Submitted, History) */}
          {(activeTab === 'applications' || activeTab === 'approvals') && (
            <AdminApplicationsPanel
              applications={applications}
              settings={settings}
              defaultTab={activeTab === 'approvals' ? 'submitted' : 'review'}
              onExportCsv={handleExportCsv}
              onSubmitApp={onSubmitProfileApp}
              onVerifyApp={onVerifyProfileApp}
              onRejectApp={onRejectProfileApp}
              onNotify={onNotify}
            />
          )}

          {/* PAYMENTS */}
          {activeTab === 'payments' && (
            <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-4">
              <h2 className="text-lg font-extrabold text-slate-900">Payment Transactions</h2>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[650px] text-left text-xs">
                  <thead className="bg-[#0038A8] text-white">
                    <tr>
                      <th className="py-3 px-4">Txn ID</th>
                      <th className="py-3 px-4">App ID</th>
                      <th className="py-3 px-4">User</th>
                      <th className="py-3 px-4">Service</th>
                      <th className="py-3 px-4">Amount</th>
                      <th className="py-3 px-4">Method</th>
                      <th className="py-3 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {payments.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 px-4 font-mono font-bold">{p.id}</td>
                        <td className="py-3 px-4 font-mono text-[#0044CC]">{p.appId}</td>
                        <td className="py-3 px-4 font-semibold">{p.userName}</td>
                        <td className="py-3 px-4">{p.service}</td>
                        <td className="py-3 px-4 font-mono tabular-nums font-bold">₹{p.amount}</td>
                        <td className="py-3 px-4">{p.method}</td>
                        <td className="py-3 px-4 font-bold">{p.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* REPORTS */}
          {activeTab === 'reports' && (
            <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-4">
              <h2 className="text-lg font-extrabold text-slate-900">Reports &amp; Exports</h2>
              <p className="text-xs text-slate-600">Download summary reports of applications, users, and payments.</p>
              <button type="button" onClick={handleExportCsv} className="inline-flex items-center gap-2 rounded-xl bg-[#16A34A] px-5 py-2.5 text-sm font-bold text-white">
                <Download className="h-4 w-4" /> Download Applications CSV Report
              </button>
            </div>
          )}

          {/* NOTIFICATIONS (With Delete Button) */}
          {activeTab === 'notifications' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <form onSubmit={handleSendNotification} className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3">
                <h2 className="text-base font-extrabold text-slate-900">Send Notification</h2>
                <input value={notifTitle} onChange={(e) => setNotifTitle(e.target.value)} placeholder="Notification Title" required className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
                <select value={notifTarget} onChange={(e) => setNotifTarget(e.target.value as NotificationItem['target'])} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
                  <option>All Users</option>
                  <option>Pending Applicants</option>
                  <option>Officials</option>
                </select>
                <textarea rows={4} value={notifBody} onChange={(e) => setNotifBody(e.target.value)} placeholder="Write announcement message..." required className="w-full rounded-lg border border-slate-300 p-3 text-sm" />
                <button type="submit" className="inline-flex items-center gap-2 rounded-xl bg-[#7C3AED] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#6D28D9]">
                  <Send className="h-4 w-4" /> Send Announcement
                </button>
              </form>

              <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-extrabold text-slate-900">Sent Notifications</h2>
                  {notifications.length > 0 && (
                    <button type="button" onClick={() => onUpdateNotifications(notifications.map((n) => ({ ...n, read: true })))} className="text-xs font-bold text-[#0044CC]">
                      Mark all read
                    </button>
                  )}
                </div>
                <div className="space-y-2.5">
                  {notifications.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center">
                      <Bell className="h-8 w-8 text-slate-300 mx-auto mb-2" />
                      <p className="text-xs font-bold text-slate-600">No announcements sent yet</p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        Send a notification on the left and it will appear in the Public Dashboard.
                      </p>
                    </div>
                  ) : (
                    notifications.map((n) => (
                      <div key={n.id} className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 flex items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-900">
                            <span className="truncate">{n.title}</span>
                            <span className="text-slate-500 font-normal shrink-0">{n.date}</span>
                          </div>
                          <p className="text-xs text-slate-600 mt-1">{n.message}</p>
                          <p className="text-[11px] font-semibold text-[#0044CC] mt-1">Target: {n.target}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteNotification(n.id)}
                          aria-label={`Delete notification ${n.title}`}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#E11D2E] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#b91c1c] shrink-0"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Delete
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* SUPPORT CHAT INBOX (With Avatars & User IDs) */}
          {activeTab === 'chat' && (
            <AdminChatInbox
              messages={chatMessages}
              users={users}
              onReply={onAdminReplyChat}
              onMarkThreadRead={onMarkAdminChatRead}
            />
          )}

          {/* WEBSITE SETTINGS (A1, A2, A3, Home Publish) */}
          {activeTab === 'settings' && (
            <WebsiteSettingsPanel
              settings={settings}
              homeDraftA3={homeDraftA3}
              homeSubmitted={homeSubmitted}
              homePublished={homePublished}
              onUpdateSettings={onUpdateSettings}
              onSaveHomeDraftA3={onSaveHomeDraftA3}
              onSaveHomeSubmitted={onSaveHomeSubmitted}
              onPublishHome={onPublishHome}
              onNotify={onNotify}
            />
          )}

          {/* ADMIN PROFILE */}
          {activeTab === 'profile' && (
            <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm max-w-xl space-y-3">
              <h2 className="text-lg font-extrabold text-slate-900">Admin Profile</h2>
              <p className="text-sm"><strong>Name:</strong> {adminUser.fullName}</p>
              <p className="text-sm"><strong>Official ID:</strong> {adminUser.username}</p>
              <p className="text-sm"><strong>Email:</strong> {adminUser.email}</p>
              <p className="text-sm"><strong>Location:</strong> {adminUser.district}, {adminUser.state}</p>
            </div>
          )}

          {/* SECURITY SETTINGS (All 9 Profile Locks + Reg Closed + Login OTP) */}
          {activeTab === 'security' && (
            <SecuritySettingsPanel
              settings={settings}
              onUpdateSettings={onUpdateSettings}
              onNotify={onNotify}
            />
          )}
        </main>

        <footer className="bg-[#071A3D] text-white text-xs px-6 py-3 flex flex-col sm:flex-row items-center justify-between gap-1">
          <span>
            {settings.copyrightText.includes('RED SADOW') ? (
              <>
                {settings.copyrightText.replace('RED SADOW', '')}
                <strong className="text-[#ef4444]">RED SADOW</strong>
              </>
            ) : (
              settings.copyrightText
            )}
          </span>
          <span className="text-slate-300">All Rights Reserved.</span>
        </footer>
      </div>

      {/* Header Bell Notification Pop */}
      <NotificationPop
        open={notifPopOpen}
        notifications={notifications}
        mode="admin"
        onClose={() => setNotifPopOpen(false)}
        onViewAll={() => setActiveTab('notifications')}
        onDelete={handleDeleteNotification}
      />

      {/* Floating Unread User Chat Notification Pop on Admin Side */}
      {latestUnreadChat && (
        <button
          type="button"
          onClick={() => setActiveTab('chat')}
          className="fixed bottom-16 right-5 z-[1220] flex items-center gap-3 rounded-2xl bg-white border border-rose-200 px-3.5 py-2.5 shadow-2xl hover:-translate-y-0.5 transition-all max-w-[300px] text-left animate-[slideIn_.25s_ease-out]"
        >
          <div className="relative shrink-0">
            <UserAvatar
              avatarType={users.find((u) => u.id === latestUnreadChat.userId)?.avatarType || latestUnreadChat.userAvatarType || 'emoji'}
              avatarValue={users.find((u) => u.id === latestUnreadChat.userId)?.avatarValue || latestUnreadChat.userAvatarValue || '😊'}
              avatarBg={users.find((u) => u.id === latestUnreadChat.userId)?.avatarBg || latestUnreadChat.userAvatarBg || 'bg-sky-100'}
              alt={latestUnreadChat.userName}
              sizeClass="h-10 w-10"
              textClass="text-xl"
            />
            <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E11D2E] px-1 text-[9px] font-black text-white animate-pulse">
              {unreadChatCount}
            </span>
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-slate-900 truncate">
              New chat: {latestUnreadChat.userName}
            </p>
            <p className="text-[11px] text-slate-500 truncate">{latestUnreadChat.text}</p>
          </div>
        </button>
      )}

      {/* VIEW USER MODAL — Full Registration Details + Profile Photo + Registration Date */}
      {viewUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setViewUser(null);
          }}
        >
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">Complete User Details</h3>
              <button type="button" onClick={() => setViewUser(null)} aria-label="Close"><X className="h-4 w-4" /></button>
            </div>
            <div className="flex items-center gap-4 pb-3 border-b border-slate-100">
              <UserAvatar
                avatarType={viewUser.avatarType}
                avatarValue={viewUser.avatarValue}
                avatarBg={viewUser.avatarBg}
                alt={getUserDisplayName(viewUser)}
                sizeClass="h-16 w-16 ring-2 ring-blue-100 shrink-0"
                textClass="text-3xl"
              />
              <div>
                <p className="text-lg font-extrabold text-slate-900">
                  {viewUser.fullName?.trim() || <span className="italic text-slate-400">(Name Not Filled)</span>}
                </p>
                <p className="text-xs font-mono font-bold text-[#0044CC]">@{viewUser.username}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Status: <strong>{getEffectiveUserStatus(viewUser, nowTick)}</strong> · Registered: <strong>{viewUser.registeredAt}</strong>
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <p className="rounded-lg bg-slate-50 p-2.5"><strong>Full Name:</strong> {viewUser.fullName?.trim() || '— (Not filled)'}</p>
              <p className="rounded-lg bg-slate-50 p-2.5"><strong>User ID:</strong> @{viewUser.username}</p>
              <p className="rounded-lg bg-slate-50 p-2.5"><strong>Date of Birth:</strong> {viewUser.dob || '— (Not filled)'}</p>
              <p className="rounded-lg bg-slate-50 p-2.5"><strong>Gender:</strong> {viewUser.gender || '— (Not filled)'}</p>
              <p className="rounded-lg bg-slate-50 p-2.5"><strong>Mobile:</strong> <span className="font-mono">{viewUser.mobile}</span></p>
              <p className="rounded-lg bg-slate-50 p-2.5">
                <strong>Email:</strong>{' '}
                {viewUser.profileEmailMissing || isSyntheticAuthEmail(viewUser.email) ? '— (Not filled)' : viewUser.email || '—'}
              </p>
              <p className="rounded-lg bg-slate-50 p-2.5"><strong>Country:</strong> {viewUser.country || '—'}</p>
              <p className="rounded-lg bg-slate-50 p-2.5"><strong>State:</strong> {viewUser.state || '—'}</p>
              <p className="rounded-lg bg-slate-50 p-2.5"><strong>District:</strong> {viewUser.district || '—'}</p>
              <p className="rounded-lg bg-slate-50 p-2.5"><strong>Registered Date:</strong> {viewUser.registeredAt}</p>
              <p className="rounded-lg bg-slate-50 p-2.5 whitespace-nowrap"><strong>Last Login:</strong> {viewUser.lastLoginAt || 'Not yet'}</p>
              <p className="rounded-lg bg-slate-50 p-2.5"><strong>OTP Verified:</strong> {viewUser.otpVerified ? 'Yes' : 'No'}</p>
              <p className="rounded-lg bg-slate-50 p-2.5 sm:col-span-2">
                <strong>Password:</strong>{' '}
                <span className="text-slate-500">Protected &amp; encrypted (hidden for security)</span>
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button type="button" onClick={() => setViewUser(null)} className="rounded-xl bg-slate-200 py-2 text-xs font-bold text-slate-800 hover:bg-slate-300">Cancel</button>
              <button type="button" onClick={() => setViewUser(null)} className="rounded-xl bg-[#0044CC] py-2 text-xs font-bold text-white hover:bg-[#003399]">OK</button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT USER MODAL — Account Status + Temporary Lock Timer */}
      {editUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setEditUser(null);
          }}
        >
          <form onSubmit={handleSaveEditedUser} className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">Edit User &amp; Temporary Timer Lock</h3>
              <button type="button" onClick={() => setEditUser(null)} aria-label="Close"><X className="h-4 w-4" /></button>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
              <input value={editUser.fullName} onChange={(e) => setEditUser({ ...editUser, fullName: e.target.value })} placeholder="Leave empty if user will fill" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Mobile *</label>
              <input required maxLength={15} value={editUser.mobile} onChange={(e) => setEditUser({ ...editUser, mobile: e.target.value.replace(/\D/g, '') })} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums" />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={editUser.profileEmailMissing || isSyntheticAuthEmail(editUser.email) ? '' : editUser.email}
                onChange={(e) => setEditUser({ ...editUser, email: e.target.value, profileEmailMissing: !e.target.value.trim() })}
                placeholder="Leave empty if user will fill"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Account Status</label>
              <select
                value={editUser.status}
                onChange={(e) => setEditUser({ ...editUser, status: e.target.value as UserProfile['status'] })}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              >
                <option value="Active">Active</option>
                <option value="Pending">Pending</option>
                <option value="Timer Pending">Timer Pending</option>
                <option value="Blocked">Blocked</option>
              </select>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 space-y-2">
              <label className="flex items-center gap-1.5 text-xs font-extrabold text-amber-900">
                <Clock className="h-3.5 w-3.5" /> Temporary Login Lock Timer
              </label>
              <select
                value={timerPreset}
                onChange={(e) => setTimerPreset(e.target.value)}
                className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-semibold"
              >
                <option value="keep">Keep Current Timer</option>
                <option value="clear">Clear Timer (Allow Login Now)</option>
                <option value="15s">Lock for 15 Seconds (Quick Test)</option>
                <option value="1m">Lock for 1 Minute</option>
                <option value="5m">Lock for 5 Minutes</option>
                <option value="15m">Lock for 15 Minutes</option>
                <option value="30m">Lock for 30 Minutes</option>
                <option value="60m">Lock for 1 Hour</option>
                <option value="custom">Custom Duration (Minutes)</option>
              </select>
              {timerPreset === 'custom' && (
                <input
                  type="number"
                  step="0.5"
                  min="0.25"
                  value={customMinutes}
                  onChange={(e) => setCustomMinutes(e.target.value)}
                  placeholder="Minutes (e.g. 2)"
                  className="w-full rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs"
                />
              )}
              {getUserLockRemainingMs(editUser, nowTick) > 0 && (
                <p className="text-[11px] font-bold text-amber-800">
                  Current active lock: {formatRemainingDuration(getUserLockRemainingMs(editUser, nowTick))} remaining
                </p>
              )}
            </div>
            <div className="flex gap-2 pt-1">
              <button type="button" onClick={() => setEditUser(null)} className="flex-1 rounded-lg bg-slate-200 py-2 text-xs font-bold text-slate-800">Cancel</button>
              <button type="submit" className="flex-1 rounded-lg bg-[#0044CC] py-2 text-xs font-bold text-white">Save Changes</button>
            </div>
          </form>
        </div>
      )}

      {/* DEDICATED BLOCK TIMER MODAL */}
      {timerUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setTimerUser(null);
          }}
        >
          <form onSubmit={requestApplyQuickTimer} className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Clock className="h-4 w-4 text-amber-600" /> Block Timer
              </h3>
              <button type="button" onClick={() => setTimerUser(null)} aria-label="Close timer modal"><X className="h-4 w-4" /></button>
            </div>
            <p className="text-xs text-slate-600">
              User: <strong>{getUserDisplayName(timerUser)}</strong> (@{timerUser.username})
            </p>
            <select
              value={quickTimerPreset}
              onChange={(e) => setQuickTimerPreset(e.target.value)}
              className="w-full rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold"
            >
              <option value="clear">Clear Timer (Allow Login Now)</option>
              <option value="15s">Lock for 15 Seconds (Quick Test)</option>
              <option value="1m">Lock for 1 Minute</option>
              <option value="5m">Lock for 5 Minutes</option>
              <option value="15m">Lock for 15 Minutes</option>
              <option value="30m">Lock for 30 Minutes</option>
              <option value="60m">Lock for 1 Hour</option>
              <option value="custom">Custom Duration (Minutes)</option>
            </select>
            {quickTimerPreset === 'custom' && (
              <input
                type="number"
                step="0.5"
                min="0.25"
                value={quickCustomMinutes}
                onChange={(e) => setQuickCustomMinutes(e.target.value)}
                placeholder="Minutes (e.g. 2)"
                className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs"
              />
            )}
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setTimerUser(null)} className="rounded-xl bg-slate-200 py-2 text-xs font-bold text-slate-800">Cancel</button>
              <button type="submit" className="rounded-xl bg-amber-600 py-2 text-xs font-bold text-white hover:bg-amber-700">OK</button>
            </div>
          </form>
        </div>
      )}

      {/* DELETED USERS LOG MODAL */}
      {deletedLogOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeletedLogOpen(false);
          }}
        >
          <div className="w-full max-w-lg max-h-[80vh] flex flex-col rounded-2xl bg-white p-5 shadow-2xl space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900">
                Deleted Users History ({deletedUsersCount} total deleted)
              </h3>
              <button type="button" onClick={() => setDeletedLogOpen(false)} aria-label="Close deleted users log"><X className="h-4 w-4" /></button>
            </div>
            <div className="overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-200">
              {deletedUsersLog.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-500 font-semibold">No deleted user records yet.</p>
              ) : (
                deletedUsersLog.map((d) => (
                  <div key={d.id} className="p-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold text-slate-900">{d.fullName || `@${d.username}`}</p>
                      <p className="text-[11px] font-mono text-slate-500">@{d.username} · {d.mobile}</p>
                    </div>
                    <span className="text-[10px] font-semibold text-slate-500 whitespace-nowrap">{d.deletedAt}</span>
                  </div>
                ))
              )}
            </div>
            <button type="button" onClick={() => setDeletedLogOpen(false)} className="w-full rounded-xl bg-[#071A3D] py-2 text-xs font-bold text-white">OK</button>
          </div>
        </div>
      )}

      {/* REUSABLE OK / CANCEL CONFIRMATION MODAL */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-[1360] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          role="alertdialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmAction(null);
          }}
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 text-center space-y-4">
            <h3 className="text-lg font-extrabold text-slate-900">{confirmAction.title}</h3>
            <p className="text-xs sm:text-sm font-medium text-slate-600 leading-relaxed">
              {confirmAction.message}
            </p>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="rounded-xl border border-slate-300 bg-slate-100 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-200"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const fn = confirmAction.onConfirm;
                  setConfirmAction(null);
                  fn();
                }}
                className={`rounded-xl py-2.5 text-sm font-bold text-white shadow-sm ${
                  confirmAction.tone === 'danger'
                    ? 'bg-[#E11D2E] hover:bg-[#b91c1c]'
                    : confirmAction.tone === 'amber'
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-[#0044CC] hover:bg-[#003399]'
                }`}
              >
                {confirmAction.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function KpiCard({
  title,
  value,
  bg,
  icon,
  onClick,
}: {
  title: string;
  value: string;
  bg: string;
  icon: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${bg} rounded-2xl p-5 text-white shadow-md flex items-center justify-between text-left transition-transform duration-150 hover:-translate-y-0.5`}
    >
      <div className="flex items-center gap-3.5">
        <div className="shrink-0 opacity-95">{icon}</div>
        <div>
          <div className="text-xs font-semibold text-white/90">{title}</div>
          <div className="text-3xl font-extrabold font-mono tabular-nums leading-tight mt-0.5">{value}</div>
        </div>
      </div>
      <ChevronRight className="h-5 w-5 text-white/80" />
    </button>
  );
}
