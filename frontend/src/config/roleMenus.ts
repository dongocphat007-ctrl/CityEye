import type { LucideIcon } from 'lucide-react';
import {
  AlertTriangle,
  BarChart3,
  Bot,
  CheckCircle2,
  ClipboardList,
  ClockAlert,
  FilePlus2,
  FolderKanban,
  History,
  LayoutDashboard,
  LogIn,
  Map as MapIcon,
  MapPin,
  ScrollText,
  Sliders,
  User as UserIcon,
  UserPlus,
  Users,
} from 'lucide-react';
import type { Role } from '../types';

export interface RoleMenuItem {
  id: string;
  label: string;
  shortLabel?: string;
  path: string;
  icon: LucideIcon;
  badgeKey?: 'aiFlagged' | 'overdue' | 'pendingTasks';
  mobilePrimary?: boolean;
}

export interface RoleMenuGroup {
  title: string;
  items: RoleMenuItem[];
}

export const ROLE_MENU_GROUPS: Record<Role, RoleMenuGroup[]> = {
  CITIZEN: [
    {
      title: 'Phản ánh hiện trường',
      items: [
        {
          id: 'citizen-reports',
          label: 'Phản ánh của tôi',
          shortLabel: 'Phản ánh',
          path: '/citizen/reports',
          icon: ClipboardList,
          mobilePrimary: true,
        },
        {
          id: 'citizen-submit',
          label: 'Gửi phản ánh mới',
          shortLabel: 'Gửi mới',
          path: '/citizen/submit',
          icon: FilePlus2,
          mobilePrimary: true,
        },
      ],
    },
    {
      title: 'Cộng đồng & Cá nhân',
      items: [
        {
          id: 'citizen-map',
          label: 'Bản đồ công khai',
          shortLabel: 'Bản đồ',
          path: '/map',
          icon: MapIcon,
          mobilePrimary: true,
        },
        {
          id: 'citizen-profile',
          label: 'Hồ sơ cá nhân',
          shortLabel: 'Hồ sơ',
          path: '/profile',
          icon: UserIcon,
          mobilePrimary: true,
        },
      ],
    },
  ],
  LEADER: [
    {
      title: 'Xác minh khu phố',
      items: [
        {
          id: 'leader-queue',
          label: 'Hàng chờ Tổ trưởng',
          shortLabel: 'Hàng chờ',
          path: '/leader/queue',
          icon: LayoutDashboard,
          badgeKey: 'pendingTasks',
          mobilePrimary: true,
        },
        {
          id: 'leader-flagged',
          label: 'Ảnh AI gắn cờ',
          shortLabel: 'AI gắn cờ',
          path: '/leader/flagged',
          icon: AlertTriangle,
          badgeKey: 'aiFlagged',
          mobilePrimary: true,
        },
      ],
    },
    {
      title: 'Theo dõi & Cá nhân',
      items: [
        {
          id: 'leader-analytics',
          label: 'Thống kê khu phố',
          shortLabel: 'Thống kê',
          path: '/leader/analytics',
          icon: BarChart3,
          mobilePrimary: true,
        },
        {
          id: 'leader-map',
          label: 'Bản đồ khu vực',
          shortLabel: 'Bản đồ',
          path: '/map',
          icon: MapIcon,
          mobilePrimary: true,
        },
        {
          id: 'leader-profile',
          label: 'Hồ sơ cá nhân',
          shortLabel: 'Hồ sơ',
          path: '/profile',
          icon: UserIcon,
        },
      ],
    },
  ],
  OFFICER: [
    {
      title: 'Xử lý hiện trường',
      items: [
        {
          id: 'officer-tasks',
          label: 'Việc được giao',
          shortLabel: 'Việc giao',
          path: '/officer/tasks',
          icon: CheckCircle2,
          badgeKey: 'pendingTasks',
          mobilePrimary: true,
        },
        {
          id: 'officer-history',
          label: 'Lịch sử đã làm',
          shortLabel: 'Lịch sử',
          path: '/officer/history',
          icon: History,
          mobilePrimary: true,
        },
      ],
    },
    {
      title: 'Bản đồ & Cá nhân',
      items: [
        {
          id: 'officer-map',
          label: 'Bản đồ công khai',
          shortLabel: 'Bản đồ',
          path: '/map',
          icon: MapIcon,
          mobilePrimary: true,
        },
        {
          id: 'officer-profile',
          label: 'Hồ sơ cá nhân',
          shortLabel: 'Hồ sơ',
          path: '/profile',
          icon: UserIcon,
          mobilePrimary: true,
        },
      ],
    },
  ],
  SUPERVISOR: [
    {
      title: 'Giám sát SLA',
      items: [
        {
          id: 'sup-monitor',
          label: 'Giám sát toàn bộ',
          shortLabel: 'Giám sát',
          path: '/supervisor/monitor',
          icon: LayoutDashboard,
          mobilePrimary: true,
        },
        {
          id: 'sup-overdue',
          label: 'Cảnh báo quá hạn SLA',
          shortLabel: 'Quá hạn',
          path: '/supervisor/sla-overdue',
          icon: ClockAlert,
          badgeKey: 'overdue',
          mobilePrimary: true,
        },
      ],
    },
    {
      title: 'Báo cáo & Cá nhân',
      items: [
        {
          id: 'sup-analytics',
          label: 'Dashboard & Xuất CSV',
          shortLabel: 'Thống kê',
          path: '/supervisor/analytics',
          icon: BarChart3,
          mobilePrimary: true,
        },
        {
          id: 'sup-map',
          label: 'Bản đồ & Điểm nóng',
          shortLabel: 'Bản đồ',
          path: '/map',
          icon: MapIcon,
          mobilePrimary: true,
        },
        {
          id: 'sup-profile',
          label: 'Hồ sơ cá nhân',
          shortLabel: 'Hồ sơ',
          path: '/profile',
          icon: UserIcon,
        },
      ],
    },
  ],
  ADMIN: [
    {
      title: 'Quản trị hệ thống',
      items: [
        {
          id: 'admin-users',
          label: 'Tài khoản & Quyền',
          shortLabel: 'Tài khoản',
          path: '/admin/users',
          icon: Users,
          mobilePrimary: true,
        },
        {
          id: 'admin-categories',
          label: 'Lĩnh vực & SLA',
          shortLabel: 'Lĩnh vực',
          path: '/admin/categories',
          icon: FolderKanban,
          mobilePrimary: true,
        },
        {
          id: 'admin-areas',
          label: 'Quản lý khu vực',
          shortLabel: 'Khu vực',
          path: '/admin/areas',
          icon: MapPin,
        },
        {
          id: 'admin-configs',
          label: 'Cấu hình quy tắc',
          shortLabel: 'Cấu hình',
          path: '/admin/configs',
          icon: Sliders,
        },
        {
          id: 'admin-logs',
          label: 'Nhật ký hệ thống',
          shortLabel: 'Nhật ký',
          path: '/admin/audit-logs',
          icon: ScrollText,
        },
        {
          id: 'admin-chatbot',
          label: 'Nội dung Chatbot',
          shortLabel: 'Chatbot',
          path: '/admin/chatbot',
          icon: Bot,
        },
      ],
    },
    {
      title: 'Tổng hợp & Cá nhân',
      items: [
        {
          id: 'admin-analytics',
          label: 'Thống kê toàn hệ thống',
          shortLabel: 'Thống kê',
          path: '/admin/analytics',
          icon: BarChart3,
          mobilePrimary: true,
        },
        {
          id: 'admin-map',
          label: 'Bản đồ công khai',
          shortLabel: 'Bản đồ',
          path: '/map',
          icon: MapIcon,
          mobilePrimary: true,
        },
        {
          id: 'admin-profile',
          label: 'Hồ sơ cá nhân',
          shortLabel: 'Hồ sơ',
          path: '/profile',
          icon: UserIcon,
        },
      ],
    },
  ],
};

export const GUEST_MENU_GROUPS: RoleMenuGroup[] = [
  {
    title: 'Truy cập hệ thống',
    items: [
      {
        id: 'guest-login',
        label: 'Đăng nhập & Demo',
        shortLabel: 'Đăng nhập',
        path: '/login',
        icon: LogIn,
        mobilePrimary: true,
      },
      {
        id: 'guest-register',
        label: 'Đăng ký Người dân',
        shortLabel: 'Đăng ký',
        path: '/register',
        icon: UserPlus,
        mobilePrimary: true,
      },
      {
        id: 'guest-map',
        label: 'Bản đồ công khai',
        shortLabel: 'Bản đồ',
        path: '/map',
        icon: MapIcon,
        mobilePrimary: true,
      },
      {
        id: 'guest-public-stats',
        label: 'Thống kê công khai',
        shortLabel: 'Thống kê',
        path: '/public-stats',
        icon: BarChart3,
        mobilePrimary: true,
      },
    ],
  },
];

export function getMenuGroupsForRole(role: Role | null | undefined): RoleMenuGroup[] {
  if (!role) return GUEST_MENU_GROUPS;
  return ROLE_MENU_GROUPS[role] ?? GUEST_MENU_GROUPS;
}

export function getMobilePrimaryItems(role: Role | null | undefined): RoleMenuItem[] {
  const groups = getMenuGroupsForRole(role);
  const all = groups.flatMap((g) => g.items);
  const primaries = all.filter((i) => i.mobilePrimary);
  return (primaries.length > 0 ? primaries : all).slice(0, 4);
}
