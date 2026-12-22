export type Role = 'CITIZEN' | 'LEADER' | 'OFFICER' | 'SUPERVISOR' | 'ADMIN';

export type UserStatus = 'ACTIVE' | 'LOCKED' | 'PENDING';

export type ReportStatus =
  | 'MOI_GUI'
  | 'DA_TIEP_NHAN'
  | 'DANG_XU_LY'
  | 'HOAN_THANH'
  | 'DA_DONG'
  | 'MO_LAI';

export type CloseReasonType =
  | 'NORMAL'
  | 'REJECTED'
  | 'DUPLICATE'
  | 'SPAM'
  | 'AUTO_TIMEOUT';

export type Urgency = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  full_name: string;
  phone: string | null;
  role: Role;
  area_id: number | null;
  category_id: number | null;
  is_super_admin: number;
  status: UserStatus;
  reputation_score?: number;
  telegram_chat_id?: string | null;
}

export interface CategoryRow {
  id: number;
  code: string;
  name: string;
  description: string | null;
  sla_days: number;
  is_sensitive: number;
  is_active: number;
  color: string;
  created_at: string;
}

export interface AreaRow {
  id: number;
  code: string;
  name: string;
  type: 'WARD' | 'QUARTER' | 'GROUP';
  parent_id: number | null;
  center_lat: number;
  center_lng: number;
  created_at: string;
}

export interface ReportRow {
  id: number;
  code: string;
  title: string;
  description: string;
  category_id: number;
  area_id: number;
  reporter_id: number;
  is_anonymous: number;
  is_sensitive: number;
  status: ReportStatus;
  needs_supplement: number;
  close_reason_type: CloseReasonType | null;
  close_reason: string | null;
  merged_into_id: number | null;
  urgency: Urgency;
  latitude: number;
  longitude: number;
  address: string;
  before_images_json: string;
  before_image_hashes_json: string;
  after_images_json: string;
  after_latitude: number | null;
  after_longitude: number | null;
  gps_distance_meters: number | null;
  ai_suggested_category_id: number | null;
  ai_confidence: number | null;
  ai_flagged: number;
  ai_flag_reason: string | null;
  assigned_officer_id: number | null;
  accepted_at: string | null;
  sla_deadline_at: string | null;
  completed_at: string | null;
  supervisor_approved: number;
  closed_at: string | null;
  reopen_count: number;
  rating: number | null;
  rating_comment: string | null;
  me_too_count: number;
  created_at: string;
  updated_at: string;
}
