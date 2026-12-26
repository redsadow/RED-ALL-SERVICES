export type UserRole = 'public' | 'official';

export type AvatarType = 'image' | 'emoji';

export interface UserProfile {
  id: string;
  fullName: string;
  dob: string;
  gender: 'Male' | 'Female' | 'Other' | '';
  mobile: string;
  email: string;
  country?: string;
  state: string;
  district: string;
  username: string;
  password: string;
  avatarType: AvatarType;
  avatarValue: string; // URL/dataURL for image, or emoji character
  avatarBg?: string; // Background color class for emoji avatars
  status: 'Active' | 'Blocked' | 'Pending' | 'Timer Pending';
  lockedUntil?: number | null; // epoch ms for temporary login lock timer
  registeredAt: string;
  lastLoginAt?: string;
  supabaseAuthId?: string;
  isDemo?: boolean;
  otpVerified?: boolean;
  createdByAdmin?: boolean;
  profileEmailMissing?: boolean;
}

export interface LoginLogRecord {
  id: number | string;
  userId: string;
  username: string;
  fullName: string;
  role: UserRole;
  loginAt: string;
  loginDateLabel: string;
}

export interface EmojiOption {
  emoji: string;
  label: string;
  bg: string;
}

export type GovCategoryKey =
  | 'aadhaar'
  | 'pan'
  | 'voter'
  | 'rtps'
  | 'land';

export interface GovServiceItem {
  id: string;
  category: GovCategoryKey;
  titleHindi: string;
  titleEn: string;
  description: string;
  url: string;
  portalName: string;
}

export type ToolCategoryKey = 'pdf' | 'image' | 'doc';

export interface ToolServiceItem {
  id: string;
  category: ToolCategoryKey;
  titleHindi: string;
  titleEn: string;
  description: string;
  usesAi?: boolean;
}

export type ServiceActionType = 'builtin' | 'ai' | 'link';

export type ServiceWorkflowStatus = 'draft' | 'submitted' | 'published';

export interface PopSubServiceItem {
  id: string;
  serviceName: string;
  actionType: ServiceActionType;
  aiPrompt?: string;
  externalUrl?: string;
}

export interface AdminServiceCard {
  id: string;
  name: string; // Icon Dashboard Name
  highlightName?: string; // Highlight Name (Badge)
  category: string;
  description: string;
  iconKey:
    | 'printer'
    | 'copy'
    | 'pdf'
    | 'scan'
    | 'layers'
    | 'idcard'
    | 'camera'
    | 'image'
    | 'landmark'
    | 'map';
  customIconImage?: string;
  showInPopDashboard?: boolean;
  actionType?: ServiceActionType;
  aiPrompt?: string;
  externalUrl?: string;
  subServices?: PopSubServiceItem[];
  workflowStatus?: ServiceWorkflowStatus;
  active: boolean;
  priceLabel: string;
}

export type EditableProfileFieldKey =
  | 'fullName'
  | 'dob'
  | 'gender'
  | 'mobile'
  | 'email'
  | 'username'
  | 'country'
  | 'state'
  | 'district';

export interface ProfileFieldChange {
  field: EditableProfileFieldKey;
  label: string;
  oldValue: string;
  newValue: string;
}

export interface ApplicationStageEvent {
  stage: string;
  atMs: number;
  atLabel: string;
  note?: string;
}

export type ApplicationStatus =
  | 'AI Check'
  | 'Admin Review'
  | 'Submitted'
  | 'Verified'
  | 'Rejected'
  | 'Pending'
  | 'Approved'
  | 'In Review';

export interface ApplicationRecord {
  id: string;
  userId?: string;
  applicantName: string;
  username?: string;
  mobile: string;
  email?: string;
  address?: string;
  serviceType: string;
  category: string;
  date: string;
  fee: number;
  status: ApplicationStatus;
  kind?: 'profile_change' | 'service';
  submittedAtMs?: number;
  submittedAtLabel?: string;
  aiCheckCompletesAtMs?: number;
  changes?: ProfileFieldChange[];
  stageHistory?: ApplicationStageEvent[];
  rejectionReason?: string;
  verifiedAtLabel?: string;
  rejectedAtLabel?: string;
}

export interface DeletedUserLogEntry {
  id: string;
  userId?: string;
  fullName: string;
  username: string;
  mobile: string;
  deletedAt: string;
}

export interface PaymentRecord {
  id: string;
  appId: string;
  userName: string;
  service: string;
  amount: number;
  method: 'UPI' | 'Card' | 'NetBanking' | 'Wallet';
  date: string;
  status: 'Paid' | 'Pending' | 'Refunded';
}

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  target: 'All Users' | 'Pending Applicants' | 'Officials';
  recipientUserId?: string;
  recipientUsername?: string;
  date: string;
  read: boolean;
}

export interface SecurityLocks {
  lockProfilePhoto: boolean;
  lockFullName: boolean;
  lockUsername: boolean;
  lockMobile: boolean;
  lockDob: boolean;
  lockEmail: boolean;
  lockGender: boolean;
  lockAddress: boolean;
  lockPassword: boolean;
  lockEntireProfile: boolean;
}

export type HomeSectionKey = 'banner' | 'hero' | 'stats' | 'cards' | 'directory' | 'features';

export interface DragOffset {
  x: number;
  y: number;
}

export interface HomeCardOverride {
  id: string; // e.g. 'card-pdf', 'card-aadhaar'
  visible: boolean;
  title: string;
  titleHindi: string;
  badgeText?: string;
  customIconImage?: string;
  customColor?: string;
}

export interface HomePageConfig {
  welcomeLabel: string;
  heroTitle: string;
  heroSubtitle: string;
  announcementBanner: string;
  showHeroImage: boolean;
  showStatsRow: boolean;
  showDirectoryPreview: boolean;
  showFeaturesRibbon?: boolean;
  // Enhanced drag-and-drop & visual customization fields
  wallpaperImage?: string;
  wallpaperOpacity?: number; // 0 to 100
  heroCustomImage?: string;
  bannerImage?: string;
  bannerLinkUrl?: string;
  heroBgPreset?: 'rose' | 'navy' | 'emerald' | 'sunset' | 'midnight';
  heroTextTheme?: 'dark' | 'light';
  accentColor?: string;
  pageBgColor?: string;
  heroAlign?: 'left' | 'center' | 'right';
  brandTitlePosition?: DragOffset;
  subtitlePosition?: DragOffset;
  sectionOrder?: HomeSectionKey[];
  cardOrder?: string[];
  cards: HomeCardOverride[];
  updatedAt: string;
}

export interface WebsiteSettings {
  portalName: string;
  tagline: string;
  supportPhone: string;
  supportHandle: string;
  supportEmail: string;
  maintenanceMode: boolean;
  allowRegistrations: boolean; // false => closed/blocked
  otpRequiredForLogin: boolean;
  copyrightText: string;
  securityLocks: SecurityLocks;
}

export interface OtpPopupState {
  open: boolean;
  code: string;
  targetLabel: string;
  context: 'register' | 'login' | 'edit' | 'reset';
}

export type PublicSectionKey =
  | 'home'
  | 'profile'
  | 'services'
  | 'applications'
  | 'status'
  | 'documents'
  | 'history'
  | 'notifications'
  | 'support'
  | 'adminChat'
  | 'password';

export type HistoryCategory =
  | 'auth'
  | 'service'
  | 'application'
  | 'document'
  | 'profile'
  | 'support';

export interface UserHistoryItem {
  id: string;
  userId: string;
  title: string;
  detail: string;
  category: HistoryCategory;
  timestamp: string;
}

export interface SavedDocumentItem {
  id: string;
  title: string;
  category: string;
  filename: string;
  date: string;
  sizeLabel: string;
  kind: 'receipt' | 'tool';
  appId?: string;
  contentText?: string;
}

export interface SupportTicket {
  id: string;
  userId: string;
  userName: string;
  subject: string;
  category: string;
  message: string;
  status: 'Open' | 'Resolved';
  createdAt: string;
}

export interface AdminChatMessage {
  id: string;
  userId: string;
  userName: string;
  userUsername?: string;
  userMobile?: string;
  problemCategory?: string;
  isGuest?: boolean;
  userAvatarType?: AvatarType;
  userAvatarValue?: string;
  userAvatarBg?: string;
  sender: 'user' | 'admin' | 'ai';
  text: string;
  timestamp: string;
  readByUser: boolean;
  readByAdmin: boolean;
}
