import type {
  AnalyticsSummary,
  Area,
  Category,
  NotificationItem,
  OfficerItem,
  Report,
  ReportHistory,
  Role,
  User,
} from '../types';

export interface MockRoleProfile {
  role: Role;
  user: User;
  shortTitle: string;
  tagline: string;
  accentColor: string;
  accentBg: string;
}

export const MOCK_AREAS: Area[] = [
  {
    id: 1,
    code: 'WARD_BN',
    name: 'Phường Bến Nghé',
    type: 'WARD',
    parent_id: null,
    center_lat: 10.7769,
    center_lng: 106.7009,
  },
  {
    id: 2,
    code: 'KP1',
    name: 'Khu phố 1',
    type: 'QUARTER',
    parent_id: 1,
    center_lat: 10.7795,
    center_lng: 106.7022,
  },
  {
    id: 3,
    code: 'KP2',
    name: 'Khu phố 2',
    type: 'QUARTER',
    parent_id: 1,
    center_lat: 10.7752,
    center_lng: 106.7045,
  },
  {
    id: 4,
    code: 'KP3',
    name: 'Khu phố 3',
    type: 'QUARTER',
    parent_id: 1,
    center_lat: 10.7738,
    center_lng: 106.6982,
  },
  {
    id: 5,
    code: 'KP4',
    name: 'Khu phố 4',
    type: 'QUARTER',
    parent_id: 1,
    center_lat: 10.7808,
    center_lng: 106.6975,
  },
];

export const MOCK_CATEGORIES: Category[] = [
  {
    id: 1,
    code: 'ELECTRIC_WATER',
    name: 'Điện / Nước',
    description: 'Sự cố đèn đường, dây điện, trụ điện, rò rỉ hoặc vỡ ống nước',
    sla_days: 2,
    is_sensitive: 0,
    is_active: 1,
    color: '#0284c7',
  },
  {
    id: 2,
    code: 'SANITATION',
    name: 'Vệ sinh môi trường',
    description: 'Rác thải tồn đọng, điểm tập kết rác tự phát, mùi hôi, cây đổ',
    sla_days: 2,
    is_sensitive: 0,
    is_active: 1,
    color: '#16a34a',
  },
  {
    id: 3,
    code: 'TRAFFIC',
    name: 'Giao thông / Hạ tầng',
    description: 'Ổ gà, sụt lún mặt đường, mất nắp cống, hỏng biển báo',
    sla_days: 5,
    is_sensitive: 0,
    is_active: 1,
    color: '#d97706',
  },
  {
    id: 4,
    code: 'PUBLIC_ORDER',
    name: 'Trật tự / An ninh',
    description: 'Tiếng ồn quá giờ, lấn chiếm lòng lề đường, an ninh trật tự',
    sla_days: 2,
    is_sensitive: 1,
    is_active: 1,
    color: '#dc2626',
  },
];

export const MOCK_ROLE_PROFILES: Record<Role, MockRoleProfile> = {
  CITIZEN: {
    role: 'CITIZEN',
    shortTitle: 'Người dân',
    tagline: 'Gửi phản ánh, theo dõi tiến độ, chấm sao & mở lại',
    accentColor: '#0f766e',
    accentBg: '#ccfbf1',
    user: {
      id: 101,
      username: 'nguoidan1',
      email: 'an.nguyen@cityeye.local',
      full_name: 'Nguyễn Thị An',
      phone: '0901000111',
      role: 'CITIZEN',
      area_id: 2,
      category_id: null,
      is_super_admin: 0,
      status: 'ACTIVE',
      area_name: 'Khu phố 1',
      category_name: null,
    },
  },
  LEADER: {
    role: 'LEADER',
    shortTitle: 'Tổ trưởng KP',
    tagline: 'Xác minh khu phố, lọc AI gắn cờ, giao cán bộ, gộp trùng',
    accentColor: '#1d4ed8',
    accentBg: '#dbeafe',
    user: {
      id: 102,
      username: 'totruong1',
      email: 'hung.leader1@cityeye.local',
      full_name: 'Lê Văn Hùng (Tổ trưởng KP1)',
      phone: '0902000111',
      role: 'LEADER',
      area_id: 2,
      category_id: null,
      is_super_admin: 0,
      status: 'ACTIVE',
      area_name: 'Khu phố 1',
      category_name: null,
    },
  },
  OFFICER: {
    role: 'OFFICER',
    shortTitle: 'Cán bộ xử lý',
    tagline: 'Nhận việc, cập nhật hiện trường, đính kèm ảnh sau + GPS',
    accentColor: '#b45309',
    accentBg: '#fef3c7',
    user: {
      id: 103,
      username: 'canbo_giaothong',
      email: 'tuan.traffic@cityeye.local',
      full_name: 'Đỗ Minh Tuấn (CB Giao thông)',
      phone: '0903000111',
      role: 'OFFICER',
      area_id: 2,
      category_id: 3,
      is_super_admin: 0,
      status: 'ACTIVE',
      area_name: 'Khu phố 1',
      category_name: 'Giao thông / Hạ tầng',
    },
  },
  SUPERVISOR: {
    role: 'SUPERVISOR',
    shortTitle: 'Giám sát viên',
    tagline: 'Giám sát toàn phường, nhắc quá hạn SLA, kiểm tra & xuất CSV',
    accentColor: '#6d28d9',
    accentBg: '#ede9fe',
    user: {
      id: 104,
      username: 'giamsat1',
      email: 'khoa.gsv@cityeye.local',
      full_name: 'Nguyễn Đăng Khoa (Giám sát viên)',
      phone: '0904000111',
      role: 'SUPERVISOR',
      area_id: 1,
      category_id: null,
      is_super_admin: 0,
      status: 'ACTIVE',
      area_name: 'Phường Bến Nghé',
      category_name: null,
    },
  },
  ADMIN: {
    role: 'ADMIN',
    shortTitle: 'Admin',
    tagline: 'Phân quyền, cấu hình SLA, danh mục, khu vực & nhật ký',
    accentColor: '#b91c1c',
    accentBg: '#fee2e2',
    user: {
      id: 105,
      username: 'admin',
      email: 'admin@cityeye.local',
      full_name: 'Quản trị viên Hệ thống',
      phone: '0905000111',
      role: 'ADMIN',
      area_id: 1,
      category_id: null,
      is_super_admin: 1,
      status: 'ACTIVE',
      area_name: 'Phường Bến Nghé',
      category_name: null,
    },
  },
};

export const MOCK_ROLE_LIST: MockRoleProfile[] = [
  MOCK_ROLE_PROFILES.CITIZEN,
  MOCK_ROLE_PROFILES.LEADER,
  MOCK_ROLE_PROFILES.OFFICER,
  MOCK_ROLE_PROFILES.SUPERVISOR,
  MOCK_ROLE_PROFILES.ADMIN,
];

function svgThumb(title: string, bg: string, fg = '#ffffff'): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180"><rect width="320" height="180" fill="${bg}"/><text x="16" y="96" fill="${fg}" font-family="sans-serif" font-size="14" font-weight="bold">${title}</text></svg>`,
  )}`;
}

const NOW = Date.now();
const isoAgo = (hours: number) => new Date(NOW - hours * 3600 * 1000).toISOString();
const isoAhead = (hours: number) => new Date(NOW + hours * 3600 * 1000).toISOString();

export const MOCK_REPORTS: Report[] = [
  {
    id: 1,
    code: 'CE-2026-0001',
    title: 'Ổ gà lớn trước số nhà 45 Lê Lợi gây nguy hiểm',
    description: 'Mặt đường xuất hiện ổ gà sâu 15cm trước cổng hẻm 45, nước đọng rất trơn trượt vào buổi tối.',
    categoryId: 3,
    categoryName: 'Giao thông / Hạ tầng',
    categoryCode: 'TRAFFIC',
    categoryColor: '#d97706',
    slaDays: 5,
    areaId: 2,
    areaName: 'Khu phố 1',
    reporterId: 101,
    reporterName: 'Nguyễn Thị An',
    reporterPhone: '0901000111',
    isAnonymous: false,
    isSensitive: false,
    isOwn: true,
    status: 'MOI_GUI',
    needsSupplement: false,
    closeReasonType: null,
    closeReason: null,
    mergedIntoId: null,
    urgency: 'HIGH',
    latitude: 10.7798,
    longitude: 106.7019,
    address: '45 Lê Lợi, Khu phố 1, Phường Bến Nghé',
    beforeImages: [svgThumb('Ảnh hiện trường: Ổ gà đường Lê Lợi', '#475569')],
    afterImages: [],
    afterLatitude: null,
    afterLongitude: null,
    gpsDistanceMeters: null,
    aiSuggestedCategoryId: 3,
    aiSuggestedCategoryName: 'Giao thông / Hạ tầng',
    aiConfidence: 0.92,
    aiFlagged: false,
    aiFlagReason: null,
    assignedOfficerId: null,
    assignedOfficerName: null,
    acceptedAt: null,
    slaDeadlineAt: null,
    isOverdue: false,
    completedAt: null,
    supervisorApproved: false,
    closedAt: null,
    reopenCount: 0,
    rating: null,
    ratingComment: null,
    meTooCount: 4,
    hasVotedMeToo: false,
    createdAt: isoAgo(5),
    updatedAt: isoAgo(5),
  },
  {
    id: 2,
    code: 'CE-2026-0002',
    title: 'Rò rỉ ống cấp nước sạch trên vỉa hè Đồng Khởi',
    description: 'Nước phun liên tục từ nắp đồng hồ tổng gần ngã tư Đồng Khởi - Mạc Thị Bưởi.',
    categoryId: 1,
    categoryName: 'Điện / Nước',
    categoryCode: 'ELECTRIC_WATER',
    categoryColor: '#0284c7',
    slaDays: 2,
    areaId: 2,
    areaName: 'Khu phố 1',
    reporterId: 101,
    reporterName: 'Nguyễn Thị An',
    reporterPhone: '0901000111',
    isAnonymous: false,
    isSensitive: false,
    isOwn: true,
    status: 'DA_TIEP_NHAN',
    needsSupplement: false,
    closeReasonType: null,
    closeReason: null,
    mergedIntoId: null,
    urgency: 'HIGH',
    latitude: 10.7782,
    longitude: 106.7031,
    address: '82 Đồng Khởi, Khu phố 1, Phường Bến Nghé',
    beforeImages: [svgThumb('Ảnh hiện trường: Rò rỉ ống nước', '#0369a1')],
    afterImages: [],
    afterLatitude: null,
    afterLongitude: null,
    gpsDistanceMeters: null,
    aiSuggestedCategoryId: 1,
    aiSuggestedCategoryName: 'Điện / Nước',
    aiConfidence: 0.89,
    aiFlagged: false,
    aiFlagReason: null,
    assignedOfficerId: 106,
    assignedOfficerName: 'Hoàng Hải Nam (CB Điện/Nước)',
    acceptedAt: isoAgo(18),
    slaDeadlineAt: isoAhead(30),
    isOverdue: false,
    completedAt: null,
    supervisorApproved: false,
    closedAt: null,
    reopenCount: 0,
    rating: null,
    ratingComment: null,
    meTooCount: 2,
    hasVotedMeToo: true,
    createdAt: isoAgo(24),
    updatedAt: isoAgo(18),
  },
  {
    id: 3,
    code: 'CE-2026-0003',
    title: 'Mất nắp hố ga gần ngã tư Pasteur - Lý Tự Trọng',
    description: 'Nắp hố ga bị gãy vỡ để hở miệng cống sâu khoảng 1m, rất nguy hiểm cho xe máy.',
    categoryId: 3,
    categoryName: 'Giao thông / Hạ tầng',
    categoryCode: 'TRAFFIC',
    categoryColor: '#d97706',
    slaDays: 5,
    areaId: 2,
    areaName: 'Khu phố 1',
    reporterId: 109,
    reporterName: 'Trần Văn Bình',
    reporterPhone: '0901000222',
    isAnonymous: false,
    isSensitive: false,
    isOwn: false,
    status: 'DANG_XU_LY',
    needsSupplement: false,
    closeReasonType: null,
    closeReason: null,
    mergedIntoId: null,
    urgency: 'CRITICAL',
    latitude: 10.7775,
    longitude: 106.7005,
    address: 'Ngã tư Pasteur - Lý Tự Trọng, Khu phố 1',
    beforeImages: [svgThumb('Ảnh hiện trường: Mất nắp hố ga', '#b45309')],
    afterImages: [],
    afterLatitude: null,
    afterLongitude: null,
    gpsDistanceMeters: null,
    aiSuggestedCategoryId: 3,
    aiSuggestedCategoryName: 'Giao thông / Hạ tầng',
    aiConfidence: 0.95,
    aiFlagged: false,
    aiFlagReason: null,
    assignedOfficerId: 103,
    assignedOfficerName: 'Đỗ Minh Tuấn (CB Giao thông)',
    acceptedAt: isoAgo(132),
    slaDeadlineAt: isoAgo(12),
    isOverdue: true,
    completedAt: null,
    supervisorApproved: false,
    closedAt: null,
    reopenCount: 0,
    rating: null,
    ratingComment: null,
    meTooCount: 7,
    hasVotedMeToo: false,
    createdAt: isoAgo(140),
    updatedAt: isoAgo(10),
  },
  {
    id: 4,
    code: 'CE-2026-0004',
    title: 'Đèn đường tắt cả dãy hẻm 12 Hai Bà Trưng',
    description: 'Cả 3 trụ đèn LED trong hẻm tắt suốt 4 đêm liền.',
    categoryId: 1,
    categoryName: 'Điện / Nước',
    categoryCode: 'ELECTRIC_WATER',
    categoryColor: '#0284c7',
    slaDays: 2,
    areaId: 3,
    areaName: 'Khu phố 2',
    reporterId: 101,
    reporterName: 'Nguyễn Thị An',
    reporterPhone: '0901000111',
    isAnonymous: false,
    isSensitive: false,
    isOwn: true,
    status: 'HOAN_THANH',
    needsSupplement: false,
    closeReasonType: null,
    closeReason: null,
    mergedIntoId: null,
    urgency: 'MEDIUM',
    latitude: 10.7755,
    longitude: 106.7042,
    address: 'Hẻm 12 Hai Bà Trưng, Khu phố 2',
    beforeImages: [svgThumb('Trước xử lý: Đèn đường tắt', '#0f172a')],
    afterImages: [svgThumb('Sau xử lý: Đã thay bóng LED sáng', '#15803d')],
    afterLatitude: 10.77555,
    afterLongitude: 106.70424,
    gpsDistanceMeters: 7.2,
    aiSuggestedCategoryId: 1,
    aiSuggestedCategoryName: 'Điện / Nước',
    aiConfidence: 0.91,
    aiFlagged: false,
    aiFlagReason: null,
    assignedOfficerId: 103,
    assignedOfficerName: 'Đỗ Minh Tuấn (CB Giao thông)',
    acceptedAt: isoAgo(36),
    slaDeadlineAt: isoAhead(12),
    isOverdue: false,
    completedAt: isoAgo(4),
    supervisorApproved: true,
    closedAt: null,
    reopenCount: 0,
    rating: null,
    ratingComment: null,
    meTooCount: 3,
    hasVotedMeToo: false,
    createdAt: isoAgo(48),
    updatedAt: isoAgo(4),
  },
  {
    id: 5,
    code: 'CE-2026-0005',
    title: 'Quán karaoke mở loa công suất lớn sau 23h',
    description: 'Âm thanh lớn kéo dài đến 1h sáng gây ảnh hưởng khu dân cư.',
    categoryId: 4,
    categoryName: 'Trật tự / An ninh',
    categoryCode: 'PUBLIC_ORDER',
    categoryColor: '#dc2626',
    slaDays: 2,
    areaId: 2,
    areaName: 'Khu phố 1',
    reporterId: 101,
    reporterName: 'Người dân (Ẩn danh)',
    reporterPhone: null,
    isAnonymous: true,
    isSensitive: true,
    isOwn: true,
    status: 'MO_LAI',
    needsSupplement: false,
    closeReasonType: null,
    closeReason: null,
    mergedIntoId: null,
    urgency: 'HIGH',
    latitude: 10.7791,
    longitude: 106.7012,
    address: 'Đoạn giao Lê Thánh Tôn, Khu phố 1',
    beforeImages: [svgThumb('Phản ánh nhạy cảm - Trật tự đêm', '#312e81')],
    afterImages: [],
    afterLatitude: null,
    afterLongitude: null,
    gpsDistanceMeters: null,
    aiSuggestedCategoryId: 4,
    aiSuggestedCategoryName: 'Trật tự / An ninh',
    aiConfidence: 0.88,
    aiFlagged: false,
    aiFlagReason: null,
    assignedOfficerId: 103,
    assignedOfficerName: 'Đỗ Minh Tuấn (CB Giao thông)',
    acceptedAt: isoAgo(72),
    slaDeadlineAt: isoAgo(24),
    isOverdue: true,
    completedAt: isoAgo(30),
    supervisorApproved: true,
    closedAt: null,
    reopenCount: 1,
    rating: null,
    ratingComment: null,
    meTooCount: 5,
    hasVotedMeToo: false,
    createdAt: isoAgo(80),
    updatedAt: isoAgo(2),
  },
  {
    id: 6,
    code: 'CE-2026-0006',
    title: 'Bãi rác tự phát đầu hẻm Nguyễn Huệ đã thu gom',
    description: 'Túi rác sinh hoạt chất đống gây mùi hôi gần trụ điện.',
    categoryId: 2,
    categoryName: 'Vệ sinh môi trường',
    categoryCode: 'SANITATION',
    categoryColor: '#16a34a',
    slaDays: 2,
    areaId: 4,
    areaName: 'Khu phố 3',
    reporterId: 109,
    reporterName: 'Trần Văn Bình',
    reporterPhone: '0901000222',
    isAnonymous: false,
    isSensitive: false,
    isOwn: false,
    status: 'DA_DONG',
    needsSupplement: false,
    closeReasonType: 'NORMAL',
    closeReason: 'Hoàn thành đúng hạn và người dân xác nhận hài lòng.',
    mergedIntoId: null,
    urgency: 'MEDIUM',
    latitude: 10.7741,
    longitude: 106.6989,
    address: '19 Nguyễn Huệ, Khu phố 3',
    beforeImages: [svgThumb('Trước: Rác tồn đọng', '#4d7c0f')],
    afterImages: [svgThumb('Sau: Vỉa hè sạch sẽ', '#16a34a')],
    afterLatitude: 10.77412,
    afterLongitude: 106.69892,
    gpsDistanceMeters: 3.1,
    aiSuggestedCategoryId: 2,
    aiSuggestedCategoryName: 'Vệ sinh môi trường',
    aiConfidence: 0.94,
    aiFlagged: false,
    aiFlagReason: null,
    assignedOfficerId: 103,
    assignedOfficerName: 'Đỗ Minh Tuấn (CB Giao thông)',
    acceptedAt: isoAgo(120),
    slaDeadlineAt: isoAgo(72),
    isOverdue: false,
    completedAt: isoAgo(90),
    supervisorApproved: true,
    closedAt: isoAgo(84),
    reopenCount: 0,
    rating: 5,
    ratingComment: 'Xử lý rất nhanh, sạch sẽ.',
    meTooCount: 6,
    hasVotedMeToo: false,
    createdAt: isoAgo(130),
    updatedAt: isoAgo(84),
  },
  {
    id: 7,
    code: 'CE-2026-0007',
    title: '[Nghi AI gắn cờ] Ảnh mờ nghi quảng cáo rao vặt',
    description: 'Test gửi tin rác quảng cáo dịch vụ khoan cắt bê tông.',
    categoryId: 2,
    categoryName: 'Vệ sinh môi trường',
    categoryCode: 'SANITATION',
    categoryColor: '#16a34a',
    slaDays: 2,
    areaId: 2,
    areaName: 'Khu phố 1',
    reporterId: 109,
    reporterName: 'Trần Văn Bình',
    reporterPhone: '0901000222',
    isAnonymous: false,
    isSensitive: false,
    isOwn: false,
    status: 'MOI_GUI',
    needsSupplement: false,
    closeReasonType: null,
    closeReason: null,
    mergedIntoId: null,
    urgency: 'LOW',
    latitude: 10.7796,
    longitude: 106.7024,
    address: '10 Tôn Đức Thắng, Khu phố 1',
    beforeImages: [svgThumb('Ảnh bị AI gắn cờ nghi spam', '#92400e')],
    afterImages: [],
    afterLatitude: null,
    afterLongitude: null,
    gpsDistanceMeters: null,
    aiSuggestedCategoryId: 2,
    aiSuggestedCategoryName: 'Vệ sinh môi trường',
    aiConfidence: 0.41,
    aiFlagged: true,
    aiFlagReason: 'Phát hiện từ khóa/hình ảnh có dấu hiệu quảng cáo spam',
    assignedOfficerId: null,
    assignedOfficerName: null,
    acceptedAt: null,
    slaDeadlineAt: null,
    isOverdue: false,
    completedAt: null,
    supervisorApproved: false,
    closedAt: null,
    reopenCount: 0,
    rating: null,
    ratingComment: null,
    meTooCount: 0,
    hasVotedMeToo: false,
    createdAt: isoAgo(2),
    updatedAt: isoAgo(2),
  },
];

export const MOCK_NOTIFICATIONS: Record<Role, NotificationItem[]> = {
  CITIZEN: [
    {
      id: 1,
      report_id: 4,
      title: 'Phản ánh CE-2026-0004 đã hoàn thành',
      message: 'Cán bộ đã đính kèm ảnh nghiệm thu. Vui lòng xác nhận và chấm sao.',
      type: 'SUCCESS',
      is_read: 0,
      created_at: isoAgo(4),
    },
    {
      id: 2,
      report_id: 2,
      title: 'CE-2026-0002 đã được tiếp nhận',
      message: 'Tổ trưởng KP1 đã chuyển xử lý cho bộ phận Điện/Nước.',
      type: 'INFO',
      is_read: 1,
      created_at: isoAgo(18),
    },
  ],
  LEADER: [
    {
      id: 3,
      report_id: 7,
      title: 'Cảnh báo AI gắn cờ: CE-2026-0007',
      message: 'Phản ánh nghi spam/quảng cáo tại Khu phố 1 cần Tổ trưởng duyệt.',
      type: 'WARNING',
      is_read: 0,
      created_at: isoAgo(2),
    },
    {
      id: 4,
      report_id: 1,
      title: 'Phản ánh mới tại KP1: CE-2026-0001',
      message: 'Ổ gà lớn trước số nhà 45 Lê Lợi đang chờ xác minh.',
      type: 'INFO',
      is_read: 0,
      created_at: isoAgo(5),
    },
  ],
  OFFICER: [
    {
      id: 5,
      report_id: 3,
      title: 'Cảnh báo quá hạn SLA: CE-2026-0003',
      message: 'Vụ việc mất nắp hố ga Pasteur - Lý Tự Trọng đã quá hạn SLA.',
      type: 'DANGER',
      is_read: 0,
      created_at: isoAgo(1),
    },
  ],
  SUPERVISOR: [
    {
      id: 6,
      report_id: 5,
      title: 'Phản ánh bị mở lại: CE-2026-0005',
      message: 'Người dân báo sự cố vẫn tái diễn, cần Giám sát viên phân công lại.',
      type: 'WARNING',
      is_read: 0,
      created_at: isoAgo(2),
    },
    {
      id: 7,
      report_id: 3,
      title: 'Quá hạn SLA tại Khu phố 1',
      message: 'CE-2026-0003 vượt hạn SLA 12 giờ.',
      type: 'DANGER',
      is_read: 0,
      created_at: isoAgo(3),
    },
  ],
  ADMIN: [
    {
      id: 8,
      report_id: null,
      title: 'Báo cáo hệ thống định kỳ',
      message: 'Đang chạy ở chế độ dữ liệu vai trò giả để kiểm thử khung menu 5 vai trò.',
      type: 'INFO',
      is_read: 0,
      created_at: isoAgo(1),
    },
  ],
};

export const MOCK_ANALYTICS_SUMMARY: AnalyticsSummary = {
  totalReports: MOCK_REPORTS.length,
  overdueCount: MOCK_REPORTS.filter((r) => r.isOverdue).length,
  aiFlaggedCount: MOCK_REPORTS.filter((r) => r.aiFlagged).length,
  avgResolutionHours: 31.5,
  avgRating: 5,
  ratingCount: 1,
  byStatus: {
    MOI_GUI: 2,
    DA_TIEP_NHAN: 1,
    DANG_XU_LY: 1,
    HOAN_THANH: 1,
    DA_DONG: 1,
    MO_LAI: 1,
  },
  byCategory: [
    { name: 'Giao thông / Hạ tầng', color: '#d97706', count: 2 },
    { name: 'Điện / Nước', color: '#0284c7', count: 2 },
    { name: 'Vệ sinh môi trường', color: '#16a34a', count: 2 },
    { name: 'Trật tự / An ninh', color: '#dc2626', count: 1 },
  ],
  byArea: [
    { name: 'Khu phố 1', count: 5, completed: 0 },
    { name: 'Khu phố 2', count: 1, completed: 1 },
    { name: 'Khu phố 3', count: 1, completed: 1 },
  ],
  byMonth: [{ month: '2026-12', count: 7 }],
  officerStats: [
    { officerName: 'Đỗ Minh Tuấn (CB Giao thông)', handled: 4, avgRating: 5 },
    { officerName: 'Hoàng Hải Nam (CB Điện/Nước)', handled: 1, avgRating: null },
  ],
  overdueReports: MOCK_REPORTS.filter((r) => r.isOverdue),
  heatmapPoints: MOCK_REPORTS.filter((r) => !r.isSensitive).map((r) => ({
    id: r.id,
    code: r.code,
    latitude: r.latitude,
    longitude: r.longitude,
    weight: r.meTooCount + 1,
    categoryColor: r.categoryColor,
  })),
};

export const MOCK_OFFICERS: OfficerItem[] = [
  {
    id: 103,
    full_name: 'Đỗ Minh Tuấn (CB Giao thông)',
    phone: '0903000111',
    area_id: 2,
    category_id: 3,
    category_name: 'Giao thông / Hạ tầng',
  },
  {
    id: 106,
    full_name: 'Hoàng Hải Nam (CB Điện/Nước)',
    phone: '0903000222',
    area_id: 2,
    category_id: 1,
    category_name: 'Điện / Nước',
  },
  {
    id: 107,
    full_name: 'Vũ Thị Lan (CB Vệ sinh)',
    phone: '0903000333',
    area_id: 3,
    category_id: 2,
    category_name: 'Vệ sinh môi trường',
  },
];

export const MOCK_ADMIN_USERS: User[] = [
  MOCK_ROLE_PROFILES.CITIZEN.user,
  MOCK_ROLE_PROFILES.LEADER.user,
  MOCK_ROLE_PROFILES.OFFICER.user,
  MOCK_ROLE_PROFILES.SUPERVISOR.user,
  MOCK_ROLE_PROFILES.ADMIN.user,
];

export const MOCK_ADMIN_CONFIGS = [
  { key: 'auto_close_days', value: '7', description: 'Số ngày tự đóng khi người dân không phản hồi ở Hoàn thành' },
  { key: 'max_reopen_count', value: '2', description: 'Số lần tối đa người dân được phép mở lại phản ánh' },
  { key: 'daily_report_limit', value: '5', description: 'Số phản ánh tối đa mỗi tài khoản được gửi trong 1 ngày' },
  { key: 'gps_max_distance_meters', value: '200', description: 'Khoảng cách GPS tối đa giữa ảnh trước và ảnh sau (mét)' },
];

export const MOCK_ADMIN_LOGS = [
  {
    id: 1,
    username: 'admin',
    full_name: 'Quản trị viên Hệ thống',
    action: 'UPDATE_CONFIG',
    entity_type: 'system_configs',
    entity_id: 'auto_close_days',
    created_at: isoAgo(6),
  },
  {
    id: 2,
    username: 'totruong1',
    full_name: 'Lê Văn Hùng (Tổ trưởng KP1)',
    action: 'VERIFY_ASSIGN',
    entity_type: 'reports',
    entity_id: 'CE-2026-0002',
    created_at: isoAgo(18),
  },
];

export const MOCK_CHATBOT_FAQS = [
  {
    id: 1,
    keywords: 'quy trình,trạng thái,bao lâu',
    question: 'Quy trình xử lý phản ánh gồm những bước nào?',
    answer: 'Mới gửi → Đã tiếp nhận → Đang xử lý → Hoàn thành → Đã đóng (hoặc Mở lại tối đa 2 lần).',
  },
  {
    id: 2,
    keywords: 'ẩn danh,nhạy cảm,trật tự',
    question: 'Báo ẩn danh có bị lộ thông tin không?',
    answer: 'Danh tính người báo ẩn danh được che với mọi vai trò, chỉ Admin cấp cao xem được khi cần xác minh.',
  },
];

export function getMockHistoriesForReport(report: Report): ReportHistory[] {
  const list: ReportHistory[] = [
    {
      id: 1,
      actorId: report.reporterId,
      actorName: report.reporterName,
      actorRole: 'CITIZEN',
      action: 'SUBMIT',
      fromStatus: null,
      toStatus: 'MOI_GUI',
      note: 'Người dân gửi phản ánh hiện trường.',
      createdAt: report.createdAt,
    },
  ];
  if (report.acceptedAt) {
    list.push({
      id: 2,
      actorId: 102,
      actorName: 'Lê Văn Hùng (Tổ trưởng KP1)',
      actorRole: 'LEADER',
      action: 'VERIFY_ASSIGN',
      fromStatus: 'MOI_GUI',
      toStatus: 'DA_TIEP_NHAN',
      note: `Xác minh và giao cho ${report.assignedOfficerName ?? 'cán bộ phụ trách'}.`,
      createdAt: report.acceptedAt,
    });
  }
  if (report.status === 'DANG_XU_LY' || report.completedAt) {
    list.push({
      id: 3,
      actorId: report.assignedOfficerId,
      actorName: report.assignedOfficerName ?? 'Cán bộ xử lý',
      actorRole: 'OFFICER',
      action: 'OFFICER_ACCEPT',
      fromStatus: 'DA_TIEP_NHAN',
      toStatus: 'DANG_XU_LY',
      note: 'Cán bộ tiếp nhận hiện trường và triển khai xử lý.',
      createdAt: report.acceptedAt ?? report.updatedAt,
    });
  }
  if (report.completedAt) {
    list.push({
      id: 4,
      actorId: report.assignedOfficerId,
      actorName: report.assignedOfficerName ?? 'Cán bộ xử lý',
      actorRole: 'OFFICER',
      action: 'COMPLETE',
      fromStatus: 'DANG_XU_LY',
      toStatus: 'HOAN_THANH',
      note: 'Đã đính kèm ảnh nghiệm thu sau xử lý.',
      createdAt: report.completedAt,
    });
  }
  if (report.closedAt) {
    list.push({
      id: 5,
      actorId: report.reporterId,
      actorName: report.reporterName,
      actorRole: 'CITIZEN',
      action: 'CITIZEN_RATE',
      fromStatus: 'HOAN_THANH',
      toStatus: 'DA_DONG',
      note: report.ratingComment ?? report.closeReason,
      createdAt: report.closedAt,
    });
  }
  return list;
}

export function mockHaversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Number((2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(1));
}

export function applyMockReportAction(params: {
  reports: Report[];
  historiesMap: Record<number, ReportHistory[]>;
  reportId: number;
  user: User;
  categories: Category[];
  endpoint: string;
  body: Record<string, unknown>;
}): { reports: Report[]; historiesMap: Record<number, ReportHistory[]> } {
  const { reports, historiesMap, reportId, user, categories, endpoint, body } = params;
  const target = reports.find((r) => r.id === reportId);
  if (!target) {
    throw new Error('Không tìm thấy phản ánh.');
  }

  const now = new Date().toISOString();
  const baseHist = historiesMap[reportId] ?? getMockHistoriesForReport(target);
  const nextHist = [...baseHist];
  const pushHist = (
    action: string,
    fromStatus: Report['status'] | null,
    toStatus: Report['status'],
    note: string | null,
  ) => {
    nextHist.push({
      id: nextHist.length + 1,
      actorId: user.id,
      actorName: user.full_name,
      actorRole: user.role,
      action,
      fromStatus,
      toStatus,
      note,
      createdAt: now,
    });
  };

  let updated: Report = { ...target, updatedAt: now };
  let extraTargetUpdate: Report | null = null;

  if (endpoint.endsWith('/me-too')) {
    if (target.hasVotedMeToo) throw new Error('Bạn đã xác nhận phản ánh này rồi.');
    updated.meTooCount += 1;
    updated.hasVotedMeToo = true;
  } else if (endpoint.endsWith('/supplement')) {
    const desc = String(body.description ?? '').trim();
    if (desc.length < 5) throw new Error('Vui lòng nhập nội dung bổ sung (>=5 ký tự).');
    const extraImgs = Array.isArray(body.additionalImages) ? body.additionalImages.map(String) : [];
    updated.description = `${target.description}\n\n[Bổ sung]: ${desc}`;
    updated.beforeImages = [...target.beforeImages, ...extraImgs].slice(0, 8);
    updated.needsSupplement = false;
    pushHist('SUPPLEMENT_SUBMIT', target.status, target.status, desc);
  } else if (endpoint.endsWith('/leader-action')) {
    const action = String(body.action ?? '');
    if (action === 'KEEP_FLAGGED') {
      updated.aiFlagged = false;
      pushHist('AI_KEEP', target.status, target.status, 'Tổ trưởng duyệt giữ lại xử lý.');
    } else if (action === 'REQUEST_SUPPLEMENT') {
      const note = String(body.note ?? '').trim();
      if (!note) throw new Error('Bắt buộc ghi chú thông tin cần bổ sung.');
      updated.needsSupplement = true;
      pushHist('SUPPLEMENT_REQUEST', target.status, target.status, note);
    } else if (action === 'VERIFY_ASSIGN') {
      const offId = Number(body.assignedOfficerId);
      const officer = MOCK_OFFICERS.find((o) => o.id === offId);
      if (!officer) throw new Error('Vui lòng chọn cán bộ xử lý hợp lệ.');
      const nextCat = categories.find((c) => c.id === Number(body.categoryId)) ?? categories[0];
      const slaDays = nextCat?.sla_days ?? target.slaDays;
      updated.status = 'DA_TIEP_NHAN';
      updated.categoryId = nextCat?.id ?? target.categoryId;
      updated.categoryName = nextCat?.name ?? target.categoryName;
      updated.categoryColor = nextCat?.color ?? target.categoryColor;
      updated.isSensitive = nextCat ? nextCat.is_sensitive === 1 : target.isSensitive;
      updated.assignedOfficerId = officer.id;
      updated.assignedOfficerName = officer.full_name;
      updated.acceptedAt = target.acceptedAt ?? now;
      updated.slaDeadlineAt =
        target.slaDeadlineAt ?? new Date(Date.now() + slaDays * 86400000).toISOString();
      updated.needsSupplement = false;
      updated.aiFlagged = false;
      pushHist(
        'VERIFY_ASSIGN',
        target.status,
        'DA_TIEP_NHAN',
        String(body.note ?? '').trim() || `Giao cho ${officer.full_name} (SLA ${slaDays} ngày).`,
      );
    } else if (action === 'REJECT') {
      const reason = String(body.reason ?? '').trim();
      if (!reason) throw new Error('Bắt buộc nhập lý do từ chối.');
      updated.status = 'DA_DONG';
      updated.closeReasonType = body.isSpam ? 'SPAM' : 'REJECTED';
      updated.closeReason = reason;
      updated.closedAt = now;
      pushHist(body.isSpam ? 'DISMISS_SPAM' : 'REJECT', target.status, 'DA_DONG', reason);
    } else if (action === 'MERGE') {
      const mergedId = Number(body.mergedIntoId);
      const reason = String(body.reason ?? '').trim();
      const baseReport = reports.find((r) => r.id === mergedId);
      if (!baseReport || !reason) throw new Error('Vui lòng chọn phản ánh gốc và nhập lý do gộp.');
      updated.status = 'DA_DONG';
      updated.closeReasonType = 'DUPLICATE';
      updated.closeReason = `Gộp trùng vào ${baseReport.code}: ${reason}`;
      updated.mergedIntoId = baseReport.id;
      updated.closedAt = now;
      extraTargetUpdate = { ...baseReport, meTooCount: baseReport.meTooCount + 1 };
      pushHist('MERGE', target.status, 'DA_DONG', updated.closeReason);
    }
  } else if (endpoint.endsWith('/officer-action')) {
    const action = String(body.action ?? '');
    if (action === 'ACCEPT') {
      updated.status = 'DANG_XU_LY';
      pushHist(
        'OFFICER_ACCEPT',
        target.status,
        'DANG_XU_LY',
        String(body.note ?? '').trim() || 'Cán bộ đã nhận việc.',
      );
    } else if (action === 'REJECT') {
      const reason = String(body.reason ?? '').trim();
      if (!reason) throw new Error('Bắt buộc ghi lý do từ chối nhận việc.');
      updated.assignedOfficerId = null;
      updated.assignedOfficerName = null;
      pushHist('OFFICER_REJECT', 'DA_TIEP_NHAN', 'DA_TIEP_NHAN', reason);
    } else if (action === 'UPDATE_PROGRESS') {
      const note = String(body.note ?? '').trim();
      if (!note) throw new Error('Vui lòng nhập nội dung cập nhật tiến độ.');
      pushHist('PROGRESS_UPDATE', target.status, target.status, note);
    } else if (action === 'COMPLETE') {
      const afterImgs = Array.isArray(body.afterImages) ? body.afterImages.map(String) : [];
      if (afterImgs.length === 0) throw new Error('Bắt buộc đính kèm ít nhất 1 ảnh sau xử lý.');
      const aLat = Number(body.afterLatitude);
      const aLng = Number(body.afterLongitude);
      const dist = mockHaversineMeters(target.latitude, target.longitude, aLat, aLng);
      if (!Number.isFinite(dist) || dist > 200) {
        throw new Error(
          `Vị trí ảnh sau xử lý cách hiện trường ban đầu ${dist}m, vượt quá giới hạn 200m.`,
        );
      }
      updated.status = 'HOAN_THANH';
      updated.afterImages = afterImgs;
      updated.afterLatitude = aLat;
      updated.afterLongitude = aLng;
      updated.gpsDistanceMeters = dist;
      updated.completedAt = now;
      updated.isOverdue = false;
      pushHist(
        'COMPLETE',
        'DANG_XU_LY',
        'HOAN_THANH',
        String(body.note ?? '').trim() || `Hoàn thành xử lý (GPS cách ${dist}m).`,
      );
    }
  } else if (endpoint.endsWith('/supervisor-action')) {
    const action = String(body.action ?? '');
    if (action === 'APPROVE') {
      updated.supervisorApproved = true;
      if (updated.rating != null) {
        updated.status = 'DA_DONG';
        updated.closeReasonType = 'NORMAL';
        updated.closeReason = 'Giám sát viên đã kiểm tra đạt chuẩn.';
        updated.closedAt = now;
      }
      pushHist(
        'SUPERVISOR_APPROVE',
        'HOAN_THANH',
        updated.status,
        String(body.note ?? '').trim() || 'Giám sát viên kiểm tra đạt yêu cầu.',
      );
    } else if (action === 'REJECT') {
      const reason = String(body.reason ?? '').trim();
      if (!reason) throw new Error('Bắt buộc ghi lý do kiểm tra không đạt.');
      updated.status = 'DANG_XU_LY';
      updated.supervisorApproved = false;
      pushHist('SUPERVISOR_REJECT', 'HOAN_THANH', 'DANG_XU_LY', reason);
    } else if (action === 'REMIND_SLA') {
      pushHist('SLA_REMIND', target.status, target.status, 'GSV gửi nhắc nhở quá hạn SLA.');
    } else if (action === 'REASSIGN') {
      const offId = Number(body.assignedOfficerId);
      const officer = MOCK_OFFICERS.find((o) => o.id === offId);
      if (!officer) throw new Error('Vui lòng chọn cán bộ xử lý hợp lệ.');
      updated.status = 'DANG_XU_LY';
      updated.assignedOfficerId = officer.id;
      updated.assignedOfficerName = officer.full_name;
      updated.closedAt = null;
      updated.supervisorApproved = false;
      pushHist(
        'SUPERVISOR_REASSIGN',
        target.status,
        'DANG_XU_LY',
        String(body.note ?? '').trim() || `GSV phân công lại cho ${officer.full_name}.`,
      );
    }
  } else if (endpoint.endsWith('/rate')) {
    const score = Number(body.rating);
    const comment = String(body.comment ?? '').trim();
    updated.status = 'DA_DONG';
    updated.rating = score;
    updated.ratingComment = comment || null;
    updated.closeReasonType = 'NORMAL';
    updated.closeReason = 'Người dân xác nhận và đánh giá kết quả.';
    updated.closedAt = now;
    pushHist('CITIZEN_RATE', 'HOAN_THANH', 'DA_DONG', `Đánh giá ${score}/5 sao${comment ? `: ${comment}` : ''}`);
  } else if (endpoint.endsWith('/reopen')) {
    const reason = String(body.reason ?? '').trim();
    if (!reason) throw new Error('Bắt buộc nhập lý do mở lại phản ánh.');
    if (target.reopenCount >= 2) throw new Error('Phản ánh đã đạt giới hạn mở lại tối đa (2 lần).');
    updated.status = 'MO_LAI';
    updated.reopenCount += 1;
    updated.closedAt = null;
    updated.supervisorApproved = false;
    pushHist('REOPEN', 'DA_DONG', 'MO_LAI', reason);
  }

  const nextReports = reports.map((r) => {
    if (r.id === updated.id) return updated;
    if (extraTargetUpdate && r.id === extraTargetUpdate.id) return extraTargetUpdate;
    return r;
  });

  return {
    reports: nextReports,
    historiesMap: {
      ...historiesMap,
      [reportId]: nextHist,
    },
  };
}

