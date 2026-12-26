import {
  AdminChatMessage,
  AdminServiceCard,
  ApplicationRecord,
  DeletedUserLogEntry,
  HomePageConfig,
  NotificationItem,
  PaymentRecord,
  SecurityLocks,
  SupportTicket,
  UserHistoryItem,
  UserProfile,
  WebsiteSettings,
} from '../types/portal';

const KEYS = {
  users: 'red_portal_users_v3',
  legacyUsers: 'red_portal_users_v2',
  services: 'red_portal_services_v3',
  legacyServices: 'red_portal_services_v2',
  applications: 'red_portal_apps_v2',
  payments: 'red_portal_payments_v2',
  notifications: 'red_portal_notifications_v2',
  settings: 'red_portal_settings_v2',
  sessionUser: 'red_portal_session_user_v2',
  sessionRole: 'red_portal_session_role_v2',
  homeDraftA3: 'red_portal_home_draft_a3_v1',
  homeSubmitted: 'red_portal_home_submitted_v1',
  homePublished: 'red_portal_home_published_v1',
};

export const DEFAULT_SECURITY_LOCKS: SecurityLocks = {
  lockProfilePhoto: false,
  lockFullName: false,
  lockUsername: false,
  lockMobile: false,
  lockDob: false,
  lockEmail: false,
  lockGender: false,
  lockAddress: false,
  lockPassword: false,
  lockEntireProfile: false,
};

export const DEFAULT_HOME_CONFIG: HomePageConfig = {
  welcomeLabel: '',
  heroTitle: 'RED ALL SERVICE',
  heroSubtitle: 'Fast, Secure & Reliable Online Government & Digital Services',
  announcementBanner: '',
  showHeroImage: true,
  showStatsRow: true,
  showDirectoryPreview: true,
  showFeaturesRibbon: true,
  wallpaperImage: '',
  wallpaperOpacity: 25,
  heroCustomImage: '',
  bannerImage: '',
  bannerLinkUrl: '',
  heroBgPreset: 'rose',
  heroTextTheme: 'dark',
  accentColor: '#d3121d',
  pageBgColor: '#f1f5f9',
  heroAlign: 'left',
  brandTitlePosition: { x: 0, y: 0 },
  subtitlePosition: { x: 0, y: 0 },
  sectionOrder: ['banner', 'hero', 'stats', 'cards', 'directory', 'features'],
  cardOrder: [
    'card-pdf',
    'card-img',
    'card-doc',
    'card-aadhaar',
    'card-pan',
    'card-voter',
    'card-rtps',
    'card-land',
  ],
  cards: [
    { id: 'card-pdf', visible: true, title: 'PDF Services', titleHindi: 'PDF सेवाएँ', badgeText: '' },
    { id: 'card-img', visible: true, title: 'Image Services', titleHindi: 'फोटो सेवाएँ', badgeText: '' },
    { id: 'card-doc', visible: true, title: 'Doc & Typing', titleHindi: 'दस्तावेज़ व टाइपिंग', badgeText: '' },
    { id: 'card-aadhaar', visible: true, title: 'Aadhaar Card', titleHindi: 'आधार सेवाएँ', badgeText: '' },
    { id: 'card-pan', visible: true, title: 'PAN Card', titleHindi: 'पैन कार्ड सेवाएँ', badgeText: '' },
    { id: 'card-voter', visible: true, title: 'Voter ID Card', titleHindi: 'वोटर ID सेवाएँ', badgeText: '' },
    { id: 'card-rtps', visible: true, title: 'Bihar RTPS', titleHindi: 'RTPS सेवाएं', badgeText: '' },
    { id: 'card-land', visible: true, title: 'Bihar Land', titleHindi: 'भूमि एवं संपत्ति', badgeText: '' },
  ],
  updatedAt: 'Default',
};

const LEGACY_SEED_USER_IDS = new Set(['u-1', 'u-2', 'u-3', 'u-4', 'u-5', 'u-6', 'u-7']);

// Public user list starts completely empty — only real registered / Supabase-synced users appear!
export const SEED_USERS: UserProfile[] = [];

// Services Management starts completely empty — only services added by Admin appear!
export const SEED_ADMIN_SERVICES: AdminServiceCard[] = [];

export const SEED_APPLICATIONS: ApplicationRecord[] = [];
export const SEED_PAYMENTS: PaymentRecord[] = [];
export const SEED_NOTIFICATIONS: NotificationItem[] = [];

export const DEFAULT_SETTINGS: WebsiteSettings = {
  portalName: 'RED ALL SERVICE',
  tagline: 'One Portal. All Solutions.',
  supportPhone: '+91 7646915894',
  supportHandle: '@redsadow_official',
  supportEmail: 'redsadow07@gmail.com',
  maintenanceMode: false,
  allowRegistrations: true,
  otpRequiredForLogin: false,
  copyrightText: '© 2027 RED ALL SERVICE • Powered by RED SADOW',
  securityLocks: DEFAULT_SECURITY_LOCKS,
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore quota errors gracefully
  }
}

export const portalStorage = {
  getUsers: (): UserProfile[] => {
    try {
      if (localStorage.getItem(KEYS.legacyUsers)) {
        localStorage.removeItem(KEYS.legacyUsers);
      }
    } catch {
      // ignore
    }
    const list = readJson<UserProfile[]>(KEYS.users, []);
    const cleaned = list.filter((u) => !LEGACY_SEED_USER_IDS.has(u.id));
    if (cleaned.length !== list.length) writeJson(KEYS.users, cleaned);
    return cleaned;
  },
  saveUsers: (users: UserProfile[]) => writeJson(KEYS.users, users),

  getServices: (): AdminServiceCard[] => {
    // v3 starts empty and strips legacy seeded srv-1..srv-8 cards
    const list = readJson<AdminServiceCard[]>(KEYS.services, []);
    const legacySeedIds = new Set([
      'srv-1',
      'srv-2',
      'srv-3',
      'srv-4',
      'srv-5',
      'srv-6',
      'srv-7',
      'srv-8',
    ]);
    try {
      if (localStorage.getItem(KEYS.legacyServices)) {
        localStorage.removeItem(KEYS.legacyServices);
      }
    } catch {
      // ignore
    }
    const cleaned = list.filter((s) => !legacySeedIds.has(s.id));
    if (cleaned.length !== list.length) writeJson(KEYS.services, cleaned);
    return cleaned;
  },
  saveServices: (services: AdminServiceCard[]) => writeJson(KEYS.services, services),

  getApplications: (): ApplicationRecord[] => {
    const legacyDemoIds = new Set([
      '#RED-2026-101',
      '#RED-2026-102',
      '#RED-2026-103',
      '#RED-2026-104',
      '#RED-2026-105',
      '#RED-2026-106',
      '#RED-2026-107',
    ]);
    const list = readJson<ApplicationRecord[]>(KEYS.applications, []);
    const cleaned = list.filter((a) => !legacyDemoIds.has(a.id));
    if (cleaned.length !== list.length) writeJson(KEYS.applications, cleaned);
    return cleaned;
  },
  saveApplications: (apps: ApplicationRecord[]) => writeJson(KEYS.applications, apps),

  getPayments: () => readJson<PaymentRecord[]>(KEYS.payments, []),
  savePayments: (payments: PaymentRecord[]) => writeJson(KEYS.payments, payments),

  getNotifications: (): NotificationItem[] => {
    const legacyDemoNotifs = new Set(['n-1', 'n-2', 'n-3', 'n-4', 'n-5']);
    const list = readJson<NotificationItem[]>(KEYS.notifications, []);
    const cleaned = list.filter((n) => !legacyDemoNotifs.has(n.id));
    if (cleaned.length !== list.length) writeJson(KEYS.notifications, cleaned);
    return cleaned;
  },
  saveNotifications: (notes: NotificationItem[]) => writeJson(KEYS.notifications, notes),

  getSettings: (): WebsiteSettings => {
    const stored = readJson<Partial<WebsiteSettings>>(KEYS.settings, DEFAULT_SETTINGS);
    const supportPhone =
      !stored.supportPhone || stored.supportPhone === '+91 1234567890'
        ? DEFAULT_SETTINGS.supportPhone
        : stored.supportPhone;
    const supportEmail =
      !stored.supportEmail || stored.supportEmail === 'support@redallservice.in'
        ? DEFAULT_SETTINGS.supportEmail
        : stored.supportEmail;
    const supportHandle = stored.supportHandle?.trim() || DEFAULT_SETTINGS.supportHandle;
    const copyrightText =
      !stored.copyrightText || stored.copyrightText.includes('2026')
        ? DEFAULT_SETTINGS.copyrightText
        : stored.copyrightText;
    return {
      ...DEFAULT_SETTINGS,
      ...stored,
      supportPhone,
      supportHandle,
      supportEmail,
      copyrightText,
      securityLocks: {
        ...DEFAULT_SECURITY_LOCKS,
        ...(stored.securityLocks || {}),
      },
    };
  },
  saveSettings: (settings: WebsiteSettings) => writeJson(KEYS.settings, settings),

  getHomeDraftA3: () => readJson<HomePageConfig | null>(KEYS.homeDraftA3, null),
  saveHomeDraftA3: (cfg: HomePageConfig | null) => writeJson(KEYS.homeDraftA3, cfg),

  getHomeSubmitted: () => readJson<HomePageConfig | null>(KEYS.homeSubmitted, null),
  saveHomeSubmitted: (cfg: HomePageConfig | null) => writeJson(KEYS.homeSubmitted, cfg),

  getHomePublished: (): HomePageConfig => {
    const stored = readJson<Partial<HomePageConfig>>(KEYS.homePublished, DEFAULT_HOME_CONFIG);
    return {
      ...DEFAULT_HOME_CONFIG,
      ...stored,
      sectionOrder:
        stored.sectionOrder && stored.sectionOrder.length > 0
          ? stored.sectionOrder
          : DEFAULT_HOME_CONFIG.sectionOrder,
      cardOrder:
        stored.cardOrder && stored.cardOrder.length > 0
          ? stored.cardOrder
          : DEFAULT_HOME_CONFIG.cardOrder,
      cards:
        stored.cards && stored.cards.length === DEFAULT_HOME_CONFIG.cards.length
          ? stored.cards
          : DEFAULT_HOME_CONFIG.cards,
    };
  },
  saveHomePublished: (cfg: HomePageConfig) => writeJson(KEYS.homePublished, cfg),

  getSessionUser: (): UserProfile | null => {
    try {
      const raw = sessionStorage.getItem(KEYS.sessionUser);
      const role = sessionStorage.getItem(KEYS.sessionRole);
      if (!raw) return null;
      const user = JSON.parse(raw) as UserProfile;
      if (role !== 'official' && LEGACY_SEED_USER_IDS.has(user.id)) {
        sessionStorage.removeItem(KEYS.sessionUser);
        sessionStorage.removeItem(KEYS.sessionRole);
        return null;
      }
      return user;
    } catch {
      return null;
    }
  },
  getSessionRole: (): 'public' | 'official' | null => {
    try {
      const role = sessionStorage.getItem(KEYS.sessionRole);
      return role === 'public' || role === 'official' ? role : null;
    } catch {
      return null;
    }
  },
  setSession: (user: UserProfile, role: 'public' | 'official') => {
    sessionStorage.setItem(KEYS.sessionUser, JSON.stringify(user));
    sessionStorage.setItem(KEYS.sessionRole, role);
  },
  clearSession: () => {
    sessionStorage.removeItem(KEYS.sessionUser);
    sessionStorage.removeItem(KEYS.sessionRole);
  },

  getHistory: () => readJson<UserHistoryItem[]>('red_portal_history_v1', []),
  saveHistory: (items: UserHistoryItem[]) =>
    writeJson('red_portal_history_v1', items.slice(0, 120)),

  getSupportTickets: () =>
    readJson<SupportTicket[]>('red_portal_tickets_v1', []),
  saveSupportTickets: (items: SupportTicket[]) =>
    writeJson('red_portal_tickets_v1', items.slice(0, 60)),

  getReadNotifIds: (userId: string) =>
    readJson<string[]>(`red_portal_read_notifs_${userId}`, []),
  saveReadNotifIds: (userId: string, ids: string[]) =>
    writeJson(`red_portal_read_notifs_${userId}`, ids),

  getChatMessages: () =>
    readJson<AdminChatMessage[]>('red_portal_admin_chat_v1', []),
  saveChatMessages: (items: AdminChatMessage[]) =>
    writeJson('red_portal_admin_chat_v1', items.slice(-300)),

  getDeletedUsersCount: () => readJson<number>('red_portal_deleted_users_count_v1', 0),
  saveDeletedUsersCount: (count: number) =>
    writeJson('red_portal_deleted_users_count_v1', Math.max(0, Math.floor(count))),

  getDeletedUsersLog: () => readJson<DeletedUserLogEntry[]>('red_portal_deleted_users_log_v1', []),
  saveDeletedUsersLog: (items: DeletedUserLogEntry[]) =>
    writeJson('red_portal_deleted_users_log_v1', items.slice(0, 100)),
};
