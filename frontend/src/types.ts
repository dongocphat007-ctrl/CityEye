export type Role = 'CITIZEN' | 'LEADER' | 'OFFICER' | 'SUPERVISOR' | 'ADMIN';

export type ReportStatus =
  | 'MOI_GUI'
  | 'DA_TIEP_NHAN'
  | 'DANG_XU_LY'
  | 'HOAN_THANH'
  | 'DA_DONG'
  | 'MO_LAI';

export type Urgency = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface User {
  id: number;
  username: string;
  email: string;
  full_name: string;
  phone: string | null;
  role: Role;
  area_id: number | null;
  category_id: number | null;
  is_super_admin: number;
  status: 'ACTIVE' | 'LOCKED' | 'PENDING';
  area_name?: string | null;
  category_name?: string | null;
  reputation_score?: number;
  telegram_chat_id?: string | null;
}

export interface ReputationLogItem {
  id: number;
  report_id: number | null;
  report_code?: string | null;
  delta: number;
  reason: string;
  created_at: string;
}

export interface ReputationData {
  score: number;
  tier: string;
  logs: ReputationLogItem[];
}

export interface TelegramLogItem {
  id: number;
  report_id: number | null;
  chat_id: string;
  message: string;
  status: string;
  created_at: string;
}

export interface PublicAnalytics {
  totalPublicReports: number;
  totalResolved: number;
  resolutionRate: number;
  avgResolutionHours: number;
  avgRating: number;
  ratingCount: number;
  byStatus: Record<ReportStatus, number>;
  byCategory: { name: string; color: string; count: number }[];
  byArea: {
    name: string;
    count: number;
    resolved: number;
    resolutionRate: number;
    avgRating: number | null;
  }[];
  byMonth: { month: string; count: number }[];
  privacyNote: string;
}

export interface AiWeeklySummary {
  areaName: string;
  periodDays: number;
  generatedAt: string;
  metrics: {
    total: number;
    completed: number;
    pending: number;
    overdue: number;
    flagged: number;
  };
  topCategories: { name: string; count: number }[];
  summaryText: string;
  recommendations: string[];
}

export interface Category {
  id: number;
  code: string;
  name: string;
  description: string | null;
  sla_days: number;
  is_sensitive: number;
  is_active: number;
  color: string;
}

export interface Area {
  id: number;
  code: string;
  name: string;
  type: 'WARD' | 'QUARTER' | 'GROUP';
  parent_id: number | null;
  center_lat: number;
  center_lng: number;
}

export interface OfficerItem {
  id: number;
  full_name: string;
  phone: string | null;
  area_id: number | null;
  category_id: number | null;
  category_name: string | null;
}

export interface Report {
  id: number;
  code: string;
  title: string;
  description: string;
  categoryId: number;
  categoryName: string;
  categoryCode: string;
  categoryColor: string;
  slaDays: number;
  areaId: number;
  areaName: string;
  reporterId: number | null;
  reporterName: string;
  reporterPhone: string | null;
  isAnonymous: boolean;
  isSensitive: boolean;
  isOwn: boolean;
  status: ReportStatus;
  needsSupplement: boolean;
  closeReasonType: string | null;
  closeReason: string | null;
  mergedIntoId: number | null;
  urgency: Urgency;
  latitude: number;
  longitude: number;
  address: string;
  beforeImages: string[];
  afterImages: string[];
  afterLatitude: number | null;
  afterLongitude: number | null;
  gpsDistanceMeters: number | null;
  aiSuggestedCategoryId: number | null;
  aiSuggestedCategoryName: string | null;
  aiConfidence: number | null;
  aiFlagged: boolean;
  aiFlagReason: string | null;
  assignedOfficerId: number | null;
  assignedOfficerName: string | null;
  acceptedAt: string | null;
  slaDeadlineAt: string | null;
  isOverdue: boolean;
  completedAt: string | null;
  supervisorApproved: boolean;
  closedAt: string | null;
  reopenCount: number;
  rating: number | null;
  ratingComment: string | null;
  meTooCount: number;
  hasVotedMeToo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ReportHistory {
  id: number;
  actorId: number | null;
  actorName: string;
  actorRole: string;
  action: string;
  fromStatus: ReportStatus | null;
  toStatus: ReportStatus;
  note: string | null;
  createdAt: string;
}

export interface NotificationItem {
  id: number;
  report_id: number | null;
  title: string;
  message: string;
  type: string;
  is_read: number;
  created_at: string;
}

export interface AnalyticsSummary {
  totalReports: number;
  overdueCount: number;
  aiFlaggedCount: number;
  avgResolutionHours: number;
  avgRating: number;
  ratingCount: number;
  byStatus: Record<ReportStatus, number>;
  byCategory: { name: string; color: string; count: number }[];
  byArea: { name: string; count: number; completed: number }[];
  byMonth: { month: string; count: number }[];
  byHour?: { hour: number; count: number }[];
  bySeason?: { season: string; count: number }[];
  officerStats: {
    officerName: string;
    handled: number;
    completed?: number;
    onTime?: number;
    onTimeRate?: number | null;
    avgRating: number | null;
  }[];
  overdueReports: Report[];
  heatmapPoints: {
    id: number;
    code: string;
    latitude: number;
    longitude: number;
    weight: number;
    categoryColor: string;
  }[];
}
