import React, { Suspense } from 'react';
import { AlertCircle, CheckCircle2, Info, Loader2, LogOut, X } from 'lucide-react';
import {
  AdminChatMessage,
  AdminServiceCard,
  ApplicationRecord,
  DeletedUserLogEntry,
  HistoryCategory,
  HomePageConfig,
  NotificationItem,
  OtpPopupState,
  PaymentRecord,
  SupportTicket,
  ToolServiceItem,
  UserHistoryItem,
  UserProfile,
  UserRole,
  WebsiteSettings,
} from './types/portal';
import { portalStorage } from './utils/storage';
import {
  advanceAiCheckedApplications,
  AI_CHECK_DURATION_MS,
  diffProfileFields,
  formatApplicationDateTime,
  formatLoginDateTime,
  formatSupabaseSyncError,
  generateRucApplicationNumber,
  getUserDisplayName,
  isSyntheticAuthEmail,
} from './utils/portalLogic';
import { isSupabaseConfigured, supabase } from './lib/supabaseClient';
import {
  clearSupabaseCaches,
  ensureSupabaseSessionForUser,
  fetchOwnProfileFromSupabase,
  logLoginDateToSupabase,
  rowToUserProfile,
  signOutSupabaseAuth,
  signUpWithSupabaseAuth,
  syncUserProfileToSupabase,
  updatePasswordInSupabaseAuth,
} from './utils/supabaseSync';
import { sanitizeFilename, textToPdf, triggerDownload } from './utils/pdfTools';
import { AuthView } from './components/AuthView';
import { ProfileModal } from './components/ProfileModal';
import { OtpPopup } from './components/OtpPopup';
import { ApplicationSlipModal, generateApplicationSlipPdf } from './components/ApplicationSlipModal';

// Lazy-load heavy views and tool workspaces so initial login page loads instantly
const PublicPortal = React.lazy(() =>
  import('./components/PublicPortal').then((m) => ({ default: m.PublicPortal }))
);
const AdminDashboard = React.lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const PdfToolWorkspace = React.lazy(() =>
  import('./components/tools/PdfToolWorkspace').then((m) => ({ default: m.PdfToolWorkspace }))
);
const ImageToolWorkspace = React.lazy(() =>
  import('./components/tools/ImageToolWorkspace').then((m) => ({ default: m.ImageToolWorkspace }))
);
const DocToolWorkspace = React.lazy(() =>
  import('./components/tools/DocToolWorkspace').then((m) => ({ default: m.DocToolWorkspace }))
);

function ScreenLoader({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="min-h-screen w-full flex flex-col items-center justify-center bg-[#f1f5f9] gap-3">
      <Loader2 className="h-8 w-8 animate-spin text-[#0B2D6E]" />
      <p className="text-xs font-bold text-slate-600">{label}</p>
    </div>
  );
}

export default function App() {
  const [users, setUsers] = React.useState<UserProfile[]>(() => portalStorage.getUsers());
  const [services, setServices] = React.useState<AdminServiceCard[]>(() => portalStorage.getServices());
  const [applications, setApplications] = React.useState<ApplicationRecord[]>(() =>
    portalStorage.getApplications()
  );
  const [payments] = React.useState<PaymentRecord[]>(() => portalStorage.getPayments());
  const [notifications, setNotifications] = React.useState<NotificationItem[]>(() =>
    portalStorage.getNotifications()
  );
  const [settings, setSettings] = React.useState<WebsiteSettings>(() => portalStorage.getSettings());
  const [homeDraftA3, setHomeDraftA3] = React.useState<HomePageConfig | null>(() =>
    portalStorage.getHomeDraftA3()
  );
  const [homeSubmitted, setHomeSubmitted] = React.useState<HomePageConfig | null>(() =>
    portalStorage.getHomeSubmitted()
  );
  const [homePublished, setHomePublished] = React.useState<HomePageConfig>(() =>
    portalStorage.getHomePublished()
  );
  const [historyItems, setHistoryItems] = React.useState<UserHistoryItem[]>(() =>
    portalStorage.getHistory()
  );
  const [supportTickets, setSupportTickets] = React.useState<SupportTicket[]>(() =>
    portalStorage.getSupportTickets()
  );
  const [chatMessages, setChatMessages] = React.useState<AdminChatMessage[]>(() =>
    portalStorage.getChatMessages()
  );

  const [sessionUser, setSessionUser] = React.useState<UserProfile | null>(() =>
    portalStorage.getSessionUser()
  );
  const [sessionRole, setSessionRole] = React.useState<UserRole | null>(() =>
    portalStorage.getSessionRole()
  );
  const [adminToken, setAdminToken] = React.useState<string | null>(null);
  const [readNotifIds, setReadNotifIds] = React.useState<string[]>(() => {
    const u = portalStorage.getSessionUser();
    return u ? portalStorage.getReadNotifIds(u.id) : [];
  });

  // Modals & Popups
  const [profileModal, setProfileModal] = React.useState<{ open: boolean; editMode: boolean }>({
    open: false,
    editMode: false,
  });
  const [activeTool, setActiveTool] = React.useState<ToolServiceItem | null>(null);
  const [otpPopup, setOtpPopup] = React.useState<OtpPopupState>({
    open: false,
    code: '',
    targetLabel: '',
    context: 'register',
  });
  const [externalOtpFill, setExternalOtpFill] = React.useState<{
    code: string;
    context: 'register' | 'login' | 'edit' | 'reset';
    nonce: number;
  } | null>(null);

  const [deletedUsersCount, setDeletedUsersCount] = React.useState<number>(() =>
    portalStorage.getDeletedUsersCount()
  );
  const [deletedUsersLog, setDeletedUsersLog] = React.useState<DeletedUserLogEntry[]>(() =>
    portalStorage.getDeletedUsersLog()
  );
  const [autoSlipApp, setAutoSlipApp] = React.useState<ApplicationRecord | null>(null);

  const [toast, setToast] = React.useState<{
    message: string;
    variant: 'success' | 'error' | 'info';
  } | null>(null);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = React.useState(false);
  const toastTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastHydratedUidRef = React.useRef<string | null>(null);
  const isLoggingOutRef = React.useRef(false);

  React.useEffect(() => {
    if (!logoutConfirmOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLogoutConfirmOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [logoutConfirmOpen]);

  const showToast = React.useCallback(
    (message: string, variant: 'success' | 'error' | 'info', durationMs: number) => {
      setToast({ message, variant });
      if (toastTimer.current) clearTimeout(toastTimer.current);
      toastTimer.current = setTimeout(() => setToast(null), durationMs);
    },
    []
  );

  const notifySuccess = React.useCallback(
    (msg: string) => showToast(msg, 'success', 4200),
    [showToast]
  );

  const notify = React.useCallback(
    (msg: string) => {
      const lower = msg.toLowerCase();
      const isSuccessMsg =
        lower.includes('saved') ||
        lower.includes('supabase') ||
        lower.includes('success') ||
        lower.includes('created') ||
        lower.includes('updated') ||
        lower.includes('synced') ||
        lower.includes('verified') ||
        lower.includes('submitted') ||
        lower.includes('master lock') ||
        lower.includes('welcome back');
      showToast(msg, isSuccessMsg ? 'success' : 'info', isSuccessMsg ? 4200 : 3500);
    },
    [showToast]
  );

  const notifyError = React.useCallback(
    (msg: string) => showToast(msg, 'error', 7500),
    [showToast]
  );

  const stripPasswordForStorage = React.useCallback((u: UserProfile): UserProfile => {
    return isSupabaseConfigured && u.password ? { ...u, password: '' } : u;
  }, []);

  React.useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    // Purge any legacy plaintext passwords previously cached in browser storage
    setUsers((prev) => {
      if (!prev.some((u) => Boolean(u.password))) return prev;
      const scrubbed = prev.map((u) => ({ ...u, password: '' }));
      portalStorage.saveUsers(scrubbed);
      return scrubbed;
    });
    setSessionUser((prev) => {
      if (!prev || !prev.password) return prev;
      const scrubbed = { ...prev, password: '' };
      if (sessionRole) portalStorage.setSession(scrubbed, sessionRole);
      return scrubbed;
    });
  }, [sessionRole]);

  React.useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;
    let active = true;
    const hydrateFromSession = async (authUserId: string) => {
      if (isLoggingOutRef.current || sessionRole === 'official') return;
      if (lastHydratedUidRef.current === authUserId && sessionUser?.supabaseAuthId === authUserId) {
        return;
      }
      const profileRes = await fetchOwnProfileFromSupabase(authUserId);
      if (!active || isLoggingOutRef.current || !profileRes.ok || !profileRes.row) return;
      lastHydratedUidRef.current = authUserId;
      const hydratedBase = rowToUserProfile(profileRes.row, { supabaseAuthId: authUserId, password: '' });
      setSessionUser((prev) => {
        const hydrated = prev ? rowToUserProfile(profileRes.row!, { ...prev, password: '' }) : hydratedBase;
        portalStorage.setSession(stripPasswordForStorage(hydrated), 'public');
        return hydrated;
      });
      setSessionRole((prevRole) => (prevRole === 'official' ? prevRole : 'public'));
      setUsers((prev) => {
        const idx = prev.findIndex(
          (u) =>
            u.supabaseAuthId === authUserId ||
            (hydratedBase.email && u.email.toLowerCase() === hydratedBase.email.toLowerCase())
        );
        const next = (
          idx >= 0
            ? prev.map((u, i) =>
                i === idx ? rowToUserProfile(profileRes.row!, { ...u, password: '' }) : u
              )
            : [hydratedBase, ...prev]
        ).map(stripPasswordForStorage);
        portalStorage.saveUsers(next);
        return next;
      });
    };

    void supabase.auth.getSession().then(({ data }) => {
      if (!active || isLoggingOutRef.current) return;
      if (data.session?.user?.id && sessionRole !== 'official') {
        void hydrateFromSession(data.session.user.id);
      }
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        lastHydratedUidRef.current = null;
        clearSupabaseCaches();
        if (sessionRole === 'public') {
          setSessionUser(null);
          setSessionRole(null);
          portalStorage.clearSession();
        }
        return;
      }
      if (isLoggingOutRef.current || !session?.user?.id || sessionRole === 'official') return;
      setSessionUser((prev) => {
        if (!prev || prev.supabaseAuthId === session.user.id) return prev;
        const linked = stripPasswordForStorage({ ...prev, supabaseAuthId: session.user.id });
        if (sessionRole) portalStorage.setSession(linked, sessionRole);
        return linked;
      });
    });
    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, [sessionRole, sessionUser?.supabaseAuthId, stripPasswordForStorage]);

  const applicationsRef = React.useRef(applications);
  React.useEffect(() => {
    applicationsRef.current = applications;
  }, [applications]);

  // Automatic 2-minute AI Check -> Admin Review transition timer
  React.useEffect(() => {
    const hasAiCheck = applications.some((a) => a.status === 'AI Check');
    if (!hasAiCheck) return;
    const runAdvance = () => {
      const res = advanceAiCheckedApplications(applicationsRef.current, Date.now());
      if (!res.changed) return;
      applicationsRef.current = res.apps;
      portalStorage.saveApplications(res.apps);
      setApplications(res.apps);
      if (res.promotedIds.length > 0) {
        notifySuccess(
          `AI Check completed for ${res.promotedIds.join(', ')} — forwarded to Admin Review!`
        );
      }
    };
    runAdvance();
    const timer = setInterval(runAdvance, 1000);
    return () => clearInterval(timer);
  }, [applications, notifySuccess]);

  const handleUpdateUsers = (next: UserProfile[]) => {
    const safeNext = next.map(stripPasswordForStorage);
    setUsers(safeNext);
    portalStorage.saveUsers(safeNext);
    if (sessionUser && sessionRole === 'public') {
      const updatedSelf = safeNext.find((u) => u.id === sessionUser.id);
      if (updatedSelf) {
        setSessionUser(updatedSelf);
        portalStorage.setSession(updatedSelf, sessionRole);
      }
    }
  };

  const handleDeleteUserConfirmed = (target: UserProfile) => {
    const nextUsers = users.filter((u) => u.id !== target.id);
    handleUpdateUsers(nextUsers);
    const nextCount = deletedUsersCount + 1;
    setDeletedUsersCount(nextCount);
    portalStorage.saveDeletedUsersCount(nextCount);
    const entry: DeletedUserLogEntry = {
      id: `del-${Date.now()}`,
      userId: target.id,
      fullName: target.fullName,
      username: target.username,
      mobile: target.mobile,
      deletedAt: formatApplicationDateTime(new Date()),
    };
    const nextLog = [entry, ...deletedUsersLog].slice(0, 100);
    setDeletedUsersLog(nextLog);
    portalStorage.saveDeletedUsersLog(nextLog);
    notifySuccess(`Deleted "${getUserDisplayName(target)}". Total deleted users: ${nextCount}.`);
  };

  const handleUpdateServices = (next: AdminServiceCard[]) => {
    setServices(next);
    portalStorage.saveServices(next);
  };

  const handleUpdateApplications = (next: ApplicationRecord[]) => {
    setApplications(next);
    portalStorage.saveApplications(next);
  };

  const handleUpdateNotifications = (next: NotificationItem[]) => {
    setNotifications(next);
    portalStorage.saveNotifications(next);
  };

  const handleUpdateSettings = (next: WebsiteSettings) => {
    setSettings(next);
    portalStorage.saveSettings(next);
  };

  const handleSaveHomeDraftA3 = (cfg: HomePageConfig | null) => {
    setHomeDraftA3(cfg);
    portalStorage.saveHomeDraftA3(cfg);
  };

  const handleSaveHomeSubmitted = (cfg: HomePageConfig | null) => {
    setHomeSubmitted(cfg);
    portalStorage.saveHomeSubmitted(cfg);
  };

  const handlePublishHome = (cfg: HomePageConfig) => {
    setHomePublished(cfg);
    portalStorage.saveHomePublished(cfg);
  };

  const logHistory = React.useCallback(
    (category: HistoryCategory, title: string, detail: string, targetUser?: UserProfile) => {
      const actor = targetUser || sessionUser;
      if (!actor) return;
      const entry: UserHistoryItem = {
        id: `h-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        userId: actor.id,
        title,
        detail,
        category,
        timestamp: new Date().toLocaleString('en-IN', {
          day: '2-digit',
          month: 'short',
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
      setHistoryItems((prev) => {
        const next = [entry, ...prev].slice(0, 120);
        portalStorage.saveHistory(next);
        return next;
      });
    },
    [sessionUser]
  );

  const syncNewAccountToSupabase = async (
    newUser: UserProfile,
    opts?: { signOutAfterSync?: boolean }
  ): Promise<{ ok: boolean; cloudSaved?: boolean; authUserId?: string; error?: string }> => {
    if (!isSupabaseConfigured) {
      return { ok: true, cloudSaved: false };
    }
    const authRes = await signUpWithSupabaseAuth(newUser);
    if (!authRes.ok || !authRes.userId) {
      return {
        ok: false,
        cloudSaved: false,
        error: formatSupabaseSyncError(authRes),
      };
    }

    const linkedUser: UserProfile = { ...newUser, supabaseAuthId: authRes.userId };

    if (authRes.hasSession) {
      const syncRes = await syncUserProfileToSupabase(linkedUser, authRes.userId);
      if (opts?.signOutAfterSync) {
        await signOutSupabaseAuth();
      }
      if (!syncRes.ok) {
        return {
          ok: false,
          cloudSaved: false,
          authUserId: authRes.userId,
          error: formatSupabaseSyncError(syncRes),
        };
      }
      return { ok: true, cloudSaved: true, authUserId: authRes.userId };
    }

    if (authRes.needsEmailConfirm) {
      return {
        ok: false,
        cloudSaved: false,
        authUserId: authRes.userId,
        error: formatSupabaseSyncError({ needsEmailConfirm: true }),
      };
    }

    return { ok: true, cloudSaved: true, authUserId: authRes.userId };
  };

  const upsertLocalUserClean = (userToSave: UserProfile) => {
    const safeUser = stripPasswordForStorage(userToSave);
    setUsers((prev) => {
      const cleaned = prev.filter(
        (u) =>
          u.id !== safeUser.id &&
          u.email.toLowerCase() !== safeUser.email.toLowerCase() &&
          u.username.toLowerCase() !== safeUser.username.toLowerCase()
      );
      const next = [safeUser, ...cleaned];
      portalStorage.saveUsers(next);
      return next;
    });
  };

  const handleRegisterSuccess = async (
    newUser: UserProfile
  ): Promise<{ ok: boolean; cloudSaved?: boolean; error?: string }> => {
    const res = await syncNewAccountToSupabase(newUser, { signOutAfterSync: true });
    const savedRecord: UserProfile = stripPasswordForStorage(
      res.authUserId ? { ...newUser, supabaseAuthId: res.authUserId } : newUser
    );
    if (res.ok) {
      upsertLocalUserClean(savedRecord);
    } else if (res.error) {
      notifyError(res.error);
    }
    return res;
  };

  const handleCreateDemoUser = async (
    newUser: UserProfile
  ): Promise<{ ok: boolean; cloudSaved?: boolean; error?: string }> => {
    // If Admin left email empty, bridge Supabase Auth signUp using an internal synthetic email
    // while keeping profileEmailMissing: true so the user sees the red dot & notification on login.
    const needsBridgeEmail = isSupabaseConfigured && !newUser.email.trim();
    const userForSync: UserProfile = needsBridgeEmail
      ? {
          ...newUser,
          email: `${newUser.username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '') || 'user'}@login.redallservice.in`,
          profileEmailMissing: true,
        }
      : newUser;
    const res = await syncNewAccountToSupabase(userForSync, { signOutAfterSync: true });
    const savedRecord: UserProfile = res.authUserId
      ? { ...userForSync, supabaseAuthId: res.authUserId }
      : userForSync;
    upsertLocalUserClean(savedRecord);
    if (!res.ok && res.error) {
      notifyError(res.error);
    }
    return res;
  };

  const handleLoginSuccess = (
    user: UserProfile,
    role: UserRole,
    token?: string,
    opts?: { skipSupabaseSignIn?: boolean }
  ) => {
    isLoggingOutRef.current = false;
    const now = new Date();
    const loginLabel = formatLoginDateTime(now);
    const updatedUser: UserProfile = stripPasswordForStorage({ ...user, lastLoginAt: loginLabel });

    setSessionUser(updatedUser);
    setSessionRole(role);
    if (role === 'official' && token) {
      setAdminToken(token);
    }
    setReadNotifIds(portalStorage.getReadNotifIds(updatedUser.id));
    portalStorage.setSession(updatedUser, role);

    if (role === 'public') {
      setUsers((prev) => {
        const exists = prev.some(
          (u) =>
            u.id === updatedUser.id ||
            (updatedUser.supabaseAuthId && u.supabaseAuthId === updatedUser.supabaseAuthId) ||
            (updatedUser.email && u.email.toLowerCase() === updatedUser.email.toLowerCase())
        );
        const next = exists
          ? prev.map((u) =>
              u.id === updatedUser.id ||
              (updatedUser.supabaseAuthId && u.supabaseAuthId === updatedUser.supabaseAuthId) ||
              (updatedUser.email && u.email.toLowerCase() === updatedUser.email.toLowerCase())
                ? { ...u, ...updatedUser, id: u.id }
                : u
            )
          : [updatedUser, ...prev];
        portalStorage.saveUsers(next);
        return next;
      });
    }

    setOtpPopup((prev) => ({ ...prev, open: false }));
    if (role === 'public') {
      logHistory('auth', 'Signed In', `Logged in on ${loginLabel} as ${updatedUser.fullName} (@${updatedUser.username})`, updatedUser);
    }

    if (isSupabaseConfigured && role === 'public') {
      void (async () => {
        let withAuth = updatedUser;
        if (!opts?.skipSupabaseSignIn) {
          const authRes = await ensureSupabaseSessionForUser(updatedUser);
          if (!authRes.ok) {
            notifyError(formatSupabaseSyncError(authRes));
            return;
          }
          if (authRes.userId) {
            withAuth = { ...updatedUser, supabaseAuthId: authRes.userId };
          }
        }
        if (withAuth.supabaseAuthId && withAuth.supabaseAuthId !== updatedUser.supabaseAuthId) {
          setSessionUser(withAuth);
          portalStorage.setSession(withAuth, role);
          setUsers((prev) => {
            const next = prev.map((u) => (u.id === withAuth.id ? withAuth : u));
            portalStorage.saveUsers(next);
            return next;
          });
        }
        const logRes = await logLoginDateToSupabase(withAuth, role, now);
        if (!logRes.ok) {
          notifyError(formatSupabaseSyncError(logRes));
        }
      })();
    }
    window.scrollTo(0, 0);
  };

  const requestLogout = React.useCallback(() => {
    setLogoutConfirmOpen(true);
  }, []);

  const performLogout = async () => {
    isLoggingOutRef.current = true;
    lastHydratedUidRef.current = null;
    setLogoutConfirmOpen(false);
    clearSupabaseCaches();
    if (adminToken) {
      void fetch('/api/auth/admin-logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      }).catch(() => undefined);
      setAdminToken(null);
    }
    setSessionUser(null);
    setSessionRole(null);
    setActiveTool(null);
    setProfileModal({ open: false, editMode: false });
    setOtpPopup((prev) => ({ ...prev, open: false }));
    portalStorage.clearSession();
    try {
      if (isSupabaseConfigured) {
        await signOutSupabaseAuth();
      }
    } finally {
      isLoggingOutRef.current = false;
    }
    window.scrollTo(0, 0);
    notify('You have been logged out.');
  };

  const handleSaveProfile = (updated: UserProfile) => {
    if (!sessionUser) return;

    // 1. Photo / emoji avatar changes apply immediately (excluded from RUC/2027 approval workflow)
    const avatarChanged =
      updated.avatarType !== sessionUser.avatarType ||
      updated.avatarValue !== sessionUser.avatarValue ||
      updated.avatarBg !== sessionUser.avatarBg;

    // 2. Diff all other personal fields (excluding password & avatar)
    const changes = sessionRole === 'public' ? diffProfileFields(sessionUser, updated) : [];

    // Apply immediate photo update if changed (or full save for Admin/official role)
    if (sessionRole !== 'public' || avatarChanged || changes.length === 0) {
      const immediateUser: UserProfile =
        sessionRole === 'public'
          ? {
              ...sessionUser,
              avatarType: updated.avatarType,
              avatarValue: updated.avatarValue,
              avatarBg: updated.avatarBg,
            }
          : updated;
      const safeImmediate = stripPasswordForStorage(immediateUser);
      setSessionUser(safeImmediate);
      if (sessionRole) portalStorage.setSession(safeImmediate, sessionRole);
      if (users.some((u) => u.id === safeImmediate.id)) {
        handleUpdateUsers(users.map((u) => (u.id === safeImmediate.id ? safeImmediate : u)));
      }
      if (isSupabaseConfigured && sessionRole === 'public' && avatarChanged) {
        void (async () => {
          const authRes = await ensureSupabaseSessionForUser(safeImmediate);
          if (!authRes.ok) {
            notifyError(formatSupabaseSyncError(authRes));
            return;
          }
          const syncRes = await syncUserProfileToSupabase(safeImmediate, authRes.userId);
          if (!syncRes.ok) {
            notifyError(formatSupabaseSyncError(syncRes));
          } else if (changes.length === 0) {
            notifySuccess('Profile photo updated & saved to Supabase!');
          }
        })();
      } else if (changes.length === 0) {
        notifySuccess(avatarChanged ? 'Profile photo updated!' : 'No profile changes detected.');
      }
      if (avatarChanged) {
        logHistory('profile', 'Profile Photo Updated', 'Updated profile photo / avatar.', safeImmediate);
      }
    }

    // 3. For citizens, any non-password/non-photo edit creates a RUC/2027/xxxx Application
    if (sessionRole === 'public' && changes.length > 0) {
      const now = new Date();
      const nowMs = now.getTime();
      const submittedAtLabel = formatApplicationDateTime(now);
      const dateShort = now.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      });
      const appId = generateRucApplicationNumber(applications, 2027);
      const applicantDisplayEmail =
        updated.email && !isSyntheticAuthEmail(updated.email)
          ? updated.email
          : sessionUser.profileEmailMissing || isSyntheticAuthEmail(sessionUser.email)
          ? ''
          : sessionUser.email;

      const applicantAddress = [
        updated.district || sessionUser.district,
        updated.state || sessionUser.state,
        updated.country || sessionUser.country,
      ]
        .map((p) => p?.trim())
        .filter(Boolean)
        .join(', ');

      const appRecord: ApplicationRecord = {
        id: appId,
        userId: sessionUser.id,
        applicantName: updated.fullName.trim() || sessionUser.fullName.trim() || `@${sessionUser.username}`,
        username: sessionUser.username,
        mobile: updated.mobile.trim() || sessionUser.mobile,
        email: applicantDisplayEmail,
        address: applicantAddress,
        serviceType: `Profile Change Request (${changes.map((c) => c.label).join(', ')})`,
        category: 'Profile Update',
        date: dateShort,
        fee: 0,
        status: 'AI Check',
        kind: 'profile_change',
        submittedAtMs: nowMs,
        submittedAtLabel,
        aiCheckCompletesAtMs: nowMs + AI_CHECK_DURATION_MS,
        changes,
        stageHistory: [
          {
            stage: 'Application Created',
            atMs: nowMs,
            atLabel: submittedAtLabel,
            note: `Requested ${changes.length} field change(s). Slip generated.`,
          },
          {
            stage: 'AI Check',
            atMs: nowMs,
            atLabel: submittedAtLabel,
            note: 'Entered automatic 2-minute AI verification before Admin Review.',
          },
        ],
      };

      const nextApps = [appRecord, ...applications];
      handleUpdateApplications(nextApps);
      setAutoSlipApp(appRecord);
      logHistory(
        'application',
        `Profile Change Applied (${appId})`,
        `Changed: ${changes.map((c) => c.label).join(', ')} · Sent to 2-min AI Check.`,
        sessionUser
      );
      notifySuccess(
        `Application ${appId} submitted! Sent to AI Check (2 min auto-forward to Admin).`
      );
    }
  };

  const handleChangePassword = async (
    newPassword: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!sessionUser) return { ok: false, error: 'No active session.' };
    if (isSupabaseConfigured && sessionRole === 'public') {
      const res = await updatePasswordInSupabaseAuth(newPassword);
      if (!res.ok) {
        const errMsg = formatSupabaseSyncError(res);
        notifyError(errMsg);
        return { ok: false, error: errMsg };
      }
      logHistory('profile', 'Password Changed', 'Account password updated in Supabase Auth.', sessionUser);
      notifySuccess('Password updated & synced to Supabase!');
      return { ok: true };
    }
    const updated: UserProfile = { ...sessionUser, password: newPassword };
    setSessionUser(updated);
    if (sessionRole) portalStorage.setSession(updated, sessionRole);
    if (users.some((u) => u.id === updated.id)) {
      handleUpdateUsers(users.map((u) => (u.id === updated.id ? updated : u)));
    }
    logHistory('profile', 'Password Changed', 'Account password updated securely.', updated);
    notifySuccess('Password updated successfully!');
    return { ok: true };
  };

  const handleAdminSubmitProfileApp = (appId: string) => {
    const now = new Date();
    const nowLabel = formatApplicationDateTime(now);
    const target = applications.find((a) => a.id === appId);
    if (!target) return;
    const next = applications.map((a) =>
      a.id !== appId
        ? a
        : {
            ...a,
            status: 'Submitted' as const,
            stageHistory: [
              ...(a.stageHistory || []),
              {
                stage: 'Submitted by Admin',
                atMs: now.getTime(),
                atLabel: nowLabel,
                note: 'Moved to Admin Submitted Applications queue for final verification.',
              },
            ],
          }
    );
    handleUpdateApplications(next);
    notifySuccess(`Application ${appId} submitted! Moved to Submitted Applications.`);
  };

  const handleAdminVerifyProfileApp = (appId: string) => {
    const now = new Date();
    const nowLabel = formatApplicationDateTime(now);
    const target = applications.find((a) => a.id === appId);
    if (!target) return;

    // 1. Mark application Verified
    const nextApps = applications.map((a) =>
      a.id !== appId
        ? a
        : {
            ...a,
            status: 'Verified' as const,
            verifiedAtLabel: nowLabel,
            stageHistory: [
              ...(a.stageHistory || []),
              {
                stage: 'Verified & Applied',
                atMs: now.getTime(),
                atLabel: nowLabel,
                note: 'Admin verified request and applied updates to user profile.',
              },
            ],
          }
    );
    handleUpdateApplications(nextApps);

    // 2. Apply requested changes to the user's profile
    if (target.changes && target.changes.length > 0) {
      const nextUsers = users.map((u) => {
        if (u.id !== target.userId && (!target.username || u.username.toLowerCase() !== target.username.toLowerCase())) {
          return u;
        }
        const patched: UserProfile = { ...u };
        for (const ch of target.changes!) {
          const val = ch.newValue === '(Empty)' ? '' : ch.newValue;
          if (ch.field === 'gender') {
            patched.gender = val as UserProfile['gender'];
          } else {
            patched[ch.field] = val;
          }
          if (ch.field === 'email' && val && !isSyntheticAuthEmail(val)) {
            patched.profileEmailMissing = false;
          }
        }
        return patched;
      });
      handleUpdateUsers(nextUsers);
    }

    // 3. Push user-scoped notification
    const note: NotificationItem = {
      id: `n-ver-${Date.now()}`,
      title: `Application ${appId} Verified`,
      message: `Your profile change request (${appId}) has been VERIFIED by Admin and updated on your profile.`,
      target: 'All Users',
      recipientUserId: target.userId,
      recipientUsername: target.username,
      date: nowLabel,
      read: false,
    };
    handleUpdateNotifications([note, ...notifications]);
    notifySuccess(`Application ${appId} verified & profile updated!`);
  };

  const handleAdminRejectProfileApp = (appId: string, reason: string) => {
    const now = new Date();
    const nowLabel = formatApplicationDateTime(now);
    const nextApps = applications.map((a) =>
      a.id !== appId
        ? a
        : {
            ...a,
            status: 'Rejected' as const,
            rejectedAtLabel: nowLabel,
            rejectionReason: reason,
            stageHistory: [
              ...(a.stageHistory || []),
              {
                stage: 'Rejected by Admin',
                atMs: now.getTime(),
                atLabel: nowLabel,
                note: reason,
              },
            ],
          }
    );
    handleUpdateApplications(nextApps);
    const target = applications.find((a) => a.id === appId);
    const note: NotificationItem = {
      id: `n-rej-${Date.now()}`,
      title: `Application ${appId} Rejected`,
      message: `Your profile change request (${appId}) was rejected. Reason: ${reason}`,
      target: 'All Users',
      recipientUserId: target?.userId,
      recipientUsername: target?.username,
      date: nowLabel,
      read: false,
    };
    handleUpdateNotifications([note, ...notifications]);
    notify(`Application ${appId} rejected.`);
  };

  const handleDownloadReceipt = async (app: ApplicationRecord) => {
    try {
      if (app.kind === 'profile_change' || app.id.startsWith('RUC/')) {
        const blob = await generateApplicationSlipPdf(app, settings);
        triggerDownload(blob, `${sanitizeFilename(app.id)}_slip.pdf`);
        logHistory('document', 'Downloaded Application Slip', `${app.id} — Profile Change Slip`);
        notifySuccess(`Downloaded slip PDF for ${app.id}`);
        return;
      }
      const content = [
        'RED ALL SERVICE — PAYMENT & APPLICATION RECEIPT',
        '===============================================',
        `Application ID : ${app.id}`,
        `Applicant Name : ${app.applicantName}`,
        `Mobile Number  : ${app.mobile}`,
        `Service Type   : ${app.serviceType}`,
        `Category       : ${app.category}`,
        `Date           : ${app.date}`,
        `Amount         : INR ${app.fee}`,
        `Status         : ${app.status}`,
        '',
        `Helpline: ${settings.supportPhone} | ${settings.supportEmail}`,
        settings.copyrightText,
      ].join('\n');
      const blob = await textToPdf(`Receipt ${app.id}`, content);
      triggerDownload(blob, `${sanitizeFilename(app.id)}_receipt.pdf`);
      logHistory('document', 'Downloaded Receipt', `${app.id} — ${app.serviceType}`);
      notify(`Downloaded receipt for ${app.id}`);
    } catch {
      notify('Could not generate slip PDF.');
    }
  };

  const handleMarkNotifRead = (id: string) => {
    if (!sessionUser) return;
    setReadNotifIds((prev) => {
      if (prev.includes(id)) return prev;
      const next = [...prev, id];
      portalStorage.saveReadNotifIds(sessionUser.id, next);
      return next;
    });
  };

  const handleMarkAllNotifsRead = () => {
    if (!sessionUser) return;
    const allIds = notifications.map((n) => n.id);
    setReadNotifIds(allIds);
    portalStorage.saveReadNotifIds(sessionUser.id, allIds);
    notify('All notifications marked as read.');
  };

  const handleClearHistory = () => {
    if (!sessionUser) return;
    const remaining = historyItems.filter((h) => h.userId !== sessionUser.id);
    setHistoryItems(remaining);
    portalStorage.saveHistory(remaining);
    notify('Activity history cleared.');
  };

  const handleSubmitTicket = (ticket: SupportTicket) => {
    const next = [ticket, ...supportTickets];
    setSupportTickets(next);
    portalStorage.saveSupportTickets(next);
    logHistory('support', `Support Ticket (${ticket.id})`, `${ticket.category}: ${ticket.subject}`);
    notify(`Support ticket ${ticket.id} sent!`);
  };

  const formatNow = () =>
    new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });

  const handleSendUserChat = (text: string) => {
    if (!sessionUser) return;
    const msg: AdminChatMessage = {
      id: `chat-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      userId: sessionUser.id,
      userName: sessionUser.fullName,
      userAvatarType: sessionUser.avatarType,
      userAvatarValue: sessionUser.avatarValue,
      userAvatarBg: sessionUser.avatarBg,
      sender: 'user',
      text,
      timestamp: formatNow(),
      readByUser: true,
      readByAdmin: false,
    };
    setChatMessages((prev) => {
      const next = [...prev, msg].slice(-300);
      portalStorage.saveChatMessages(next);
      return next;
    });
    logHistory('support', 'Message Sent to Admin', text.slice(0, 60));
  };

  const handleSendAdminChat = (userId: string, userName: string, text: string) => {
    const msg: AdminChatMessage = {
      id: `chat-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      userId,
      userName,
      sender: 'admin',
      text,
      timestamp: formatNow(),
      readByUser: false,
      readByAdmin: true,
    };
    setChatMessages((prev) => {
      const next = [...prev, msg].slice(-300);
      portalStorage.saveChatMessages(next);
      return next;
    });
    notify(`Reply sent to ${userName}!`);
  };

  const handleMarkUserChatsRead = React.useCallback(() => {
    if (!sessionUser) return;
    setChatMessages((prev) => {
      const needsUpdate = prev.some(
        (m) => m.userId === sessionUser.id && m.sender === 'admin' && !m.readByUser
      );
      if (!needsUpdate) return prev;
      const next = prev.map((m) =>
        m.userId === sessionUser.id && m.sender === 'admin' ? { ...m, readByUser: true } : m
      );
      portalStorage.saveChatMessages(next);
      return next;
    });
  }, [sessionUser]);

  const handleMarkAdminChatsRead = React.useCallback((userId: string) => {
    setChatMessages((prev) => {
      const needsUpdate = prev.some(
        (m) => m.userId === userId && m.sender === 'user' && !m.readByAdmin
      );
      if (!needsUpdate) return prev;
      const next = prev.map((m) =>
        m.userId === userId && m.sender === 'user' ? { ...m, readByAdmin: true } : m
      );
      portalStorage.saveChatMessages(next);
      return next;
    });
  }, []);

  const handleAppendChatMessage = React.useCallback((msg: AdminChatMessage) => {
    setChatMessages((prev) => {
      const next = [...prev, msg].slice(-300);
      portalStorage.saveChatMessages(next);
      return next;
    });
  }, []);

  return (
    <>
      {!sessionUser || !sessionRole ? (
        <AuthView
          existingUsers={users}
          settings={settings}
          chatMessages={chatMessages}
          onSendSupportChatMessage={handleAppendChatMessage}
          onRegisterSuccess={handleRegisterSuccess}
          onResetPassword={(userId, newPassword) => {
            if (isSupabaseConfigured) {
              notifyError('Password reset must be done via your active Supabase Auth session (Change Password).');
              return;
            }
            const next = users.map((u) => (u.id === userId ? { ...u, password: newPassword } : u));
            handleUpdateUsers(next);
            const target = next.find((u) => u.id === userId);
            if (target) {
              logHistory('profile', 'Password Reset', 'Password updated via Forgot Password.', target);
            }
          }}
          onLoginSuccess={handleLoginSuccess}
          onTriggerOtp={(popup) => setOtpPopup(popup)}
          externalOtpFill={externalOtpFill}
          onNotify={notify}
        />
      ) : sessionRole === 'official' ? (
        <Suspense fallback={<ScreenLoader label="Loading Admin Control Panel..." />}>
          <AdminDashboard
            adminUser={sessionUser}
            users={users}
            deletedUsersCount={deletedUsersCount}
            deletedUsersLog={deletedUsersLog}
            services={services}
            applications={applications}
            payments={payments}
            notifications={notifications}
            chatMessages={chatMessages}
            settings={settings}
            homeDraftA3={homeDraftA3}
            homeSubmitted={homeSubmitted}
            homePublished={homePublished}
            onUpdateUsers={handleUpdateUsers}
            onDeleteUserConfirmed={handleDeleteUserConfirmed}
            onCreateDemoUser={handleCreateDemoUser}
            onUpdateServices={handleUpdateServices}
            onUpdateApplications={handleUpdateApplications}
            onSubmitProfileApp={handleAdminSubmitProfileApp}
            onVerifyProfileApp={handleAdminVerifyProfileApp}
            onRejectProfileApp={handleAdminRejectProfileApp}
            onUpdateNotifications={handleUpdateNotifications}
            onAdminReplyChat={handleSendAdminChat}
            onMarkAdminChatRead={handleMarkAdminChatsRead}
            onUpdateSettings={handleUpdateSettings}
            onSaveHomeDraftA3={handleSaveHomeDraftA3}
            onSaveHomeSubmitted={handleSaveHomeSubmitted}
            onPublishHome={handlePublishHome}
            onLogout={requestLogout}
            onNotify={notify}
          />
        </Suspense>
      ) : (
        <Suspense fallback={<ScreenLoader label="Loading RED ALL SERVICE Portal..." />}>
          <PublicPortal
            user={sessionUser}
            services={services}
            applications={applications.filter(
              (a) =>
                a.userId === sessionUser.id ||
                (sessionUser.username && a.username?.toLowerCase() === sessionUser.username.toLowerCase()) ||
                (sessionUser.mobile && !a.username && a.mobile === sessionUser.mobile)
            )}
            notifications={notifications.filter((n) => {
              if (n.target === 'Officials') return false;
              if (n.recipientUserId || n.recipientUsername) {
                return (
                  (n.recipientUserId && n.recipientUserId === sessionUser.id) ||
                  (n.recipientUsername &&
                    sessionUser.username &&
                    n.recipientUsername.toLowerCase() === sessionUser.username.toLowerCase())
                );
              }
              return true;
            })}
            readNotifIds={readNotifIds}
            historyItems={historyItems.filter((h) => h.userId === sessionUser.id)}
            supportTickets={supportTickets.filter((t) => t.userId === sessionUser.id)}
            chatMessages={chatMessages.filter((m) => m.userId === sessionUser.id)}
            settings={settings}
            homeConfig={homePublished}
            onSaveProfile={handleSaveProfile}
            onChangePassword={handleChangePassword}
            onDownloadReceipt={handleDownloadReceipt}
            onMarkNotifRead={handleMarkNotifRead}
            onMarkAllNotifsRead={handleMarkAllNotifsRead}
            onClearHistory={handleClearHistory}
            onSubmitTicket={handleSubmitTicket}
            onSendChatMessage={handleSendUserChat}
            onMarkChatsRead={handleMarkUserChatsRead}
            onLaunchTool={(tool) => {
              logHistory('service', `Opened ${tool.titleEn}`, tool.titleHindi);
              setActiveTool(tool);
            }}
            onOpenCustomAiLog={(srvName) =>
              logHistory('service', `Opened AI Service: ${srvName}`, 'Auto AI Prompt Mode')
            }
            onLogout={requestLogout}
            onNotify={notify}
          />
        </Suspense>
      )}

      {/* User Profile View & Edit Modal */}
      {sessionUser && (
        <ProfileModal
          open={profileModal.open}
          user={sessionUser}
          initialEdit={profileModal.editMode}
          onClose={() => setProfileModal({ open: false, editMode: false })}
          onSave={handleSaveProfile}
        />
      )}

      {/* Auto-Opened Official Application Slip Modal right after user submits a Profile Change */}
      <ApplicationSlipModal
        application={autoSlipApp}
        settings={settings}
        mode="user"
        onClose={() => setAutoSlipApp(null)}
        onNotify={notify}
      />

      {/* Active Interactive Tool Workspace (Lazy Loaded) */}
      {activeTool?.category === 'pdf' && (
        <Suspense fallback={<ScreenLoader label="Opening PDF Tool..." />}>
          <PdfToolWorkspace
            tool={activeTool}
            onClose={() => setActiveTool(null)}
            onNotify={notify}
          />
        </Suspense>
      )}
      {activeTool?.category === 'image' && (
        <Suspense fallback={<ScreenLoader label="Opening Image Tool..." />}>
          <ImageToolWorkspace
            tool={activeTool}
            onClose={() => setActiveTool(null)}
            onNotify={notify}
          />
        </Suspense>
      )}
      {activeTool?.category === 'doc' && (
        <Suspense fallback={<ScreenLoader label="Opening Document Tool..." />}>
          <DocToolWorkspace
            tool={activeTool}
            onClose={() => setActiveTool(null)}
            onNotify={notify}
          />
        </Suspense>
      )}

      {/* Compact Floating 2x2 OTP Popup (NOT full-screen) */}
      <OtpPopup
        state={otpPopup}
        onClose={() => setOtpPopup((prev) => ({ ...prev, open: false }))}
        onAutoFill={(code) => {
          setExternalOtpFill({ code, context: otpPopup.context, nonce: Date.now() });
          setOtpPopup((prev) => ({ ...prev, open: false }));
        }}
      />

      {/* Custom OK / Cancel Logout Confirmation Modal */}
      {logoutConfirmOpen && (
        <div
          className="fixed inset-0 z-[1350] flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="logout-confirm-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLogoutConfirmOpen(false);
          }}
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 text-center space-y-4 animate-[slideIn_.18s_ease-out]">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-100 text-[#d3121d]">
              <LogOut className="h-6 w-6" />
            </div>
            <div>
              <h3 id="logout-confirm-title" className="text-lg font-extrabold text-slate-900">
                Confirm Logout
              </h3>
              <p className="mt-1 text-xs sm:text-sm font-medium text-slate-600 leading-relaxed">
                क्या आप वाकई लॉग आउट करना चाहते हैं?
                <br />
                Are you sure you want to log out?
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setLogoutConfirmOpen(false)}
                className="rounded-xl border border-slate-300 bg-slate-100 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-200 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  void performLogout();
                }}
                className="rounded-xl bg-[#d3121d] py-2.5 text-sm font-bold text-white shadow-sm hover:bg-[#b00e17] transition-colors"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Styled Database Notification Pop-up (Success: Blue BG + Green Text | Error: White Pop-up + Red Text) */}
      {toast && (
        <div
          role={toast.variant === 'error' ? 'alert' : 'status'}
          className={`fixed bottom-5 right-5 z-[1300] flex max-w-md items-start gap-3 rounded-2xl px-4 py-3.5 shadow-2xl animate-[slideIn_.2s_ease-out] ${
            toast.variant === 'error'
              ? 'bg-white border-2 border-red-500 text-red-600'
              : toast.variant === 'success'
              ? 'bg-[#0B2D6E] border-2 border-blue-400 text-emerald-300'
              : 'bg-[#071A3D] border border-blue-400/50 text-white'
          }`}
        >
          {toast.variant === 'error' ? (
            <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
          ) : toast.variant === 'success' ? (
            <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
          ) : (
            <Info className="h-5 w-5 text-sky-300 shrink-0 mt-0.5" />
          )}
          <div className="min-w-0 flex-1">
            {toast.variant === 'error' && (
              <p className="text-[10px] font-black uppercase tracking-wider text-red-600 mb-0.5">
                Database / Login Error
              </p>
            )}
            {toast.variant === 'success' && (
              <p className="text-[10px] font-black uppercase tracking-wider text-emerald-400 mb-0.5">
                Success
              </p>
            )}
            <p
              className={`text-xs font-bold leading-snug ${
                toast.variant === 'error'
                  ? 'text-red-600'
                  : toast.variant === 'success'
                  ? 'text-emerald-300'
                  : 'text-white'
              }`}
            >
              {toast.message}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Close notification"
            className={`rounded-full p-1 shrink-0 transition-colors ${
              toast.variant === 'error'
                ? 'text-red-400 hover:bg-red-50 hover:text-red-600'
                : 'text-blue-200 hover:bg-white/10 hover:text-white'
            }`}
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </>
  );
}
