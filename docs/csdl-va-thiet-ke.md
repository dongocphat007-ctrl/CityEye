# Thiết kế Cơ sở dữ liệu (CSDL) & Chốt quy tắc nghiệp vụ — CityEye

Tài liệu này hoàn thiện phần thiết kế nghiệp vụ và cơ sở dữ liệu còn bỏ ngỏ trong [giai-thich-luong-xu-ly.md](giai-thich-luong-xu-ly.md) và [ban-chuc-nang.docx](ban-chuc-nang.docx).

---

## 1. Các điểm nghiệp vụ đã chốt

| Điểm cần chốt | Quyết định áp dụng | Ghi chú triển khai |
|---|---|---|
| Trạng thái khi từ chối / gộp trùng / spam | Gộp vào **`DA_DONG`** theo đúng sơ đồ 6 trạng thái | Lưu kèm `close_reason_type` (`NORMAL`, `REJECTED`, `DUPLICATE`, `SPAM`, `AUTO_TIMEOUT`) và `close_reason` bắt buộc để hiển thị minh bạch |
| Mốc bắt đầu tính SLA | Tính từ lúc **`DA_TIEP_NHAN`** đến **`HOAN_THANH`** | Khi Tổ trưởng xác minh và chuyển cán bộ, hệ thống tính `sla_deadline_at = accepted_at + category.sla_days` |
| Tự đóng khi người dân không phản hồi | **Có**, mặc định sau **7 ngày** ở `HOAN_THANH` | Admin cấu hình được `auto_close_days` trong `system_configs` |
| Giới hạn số lần mở lại | Tối đa **2 lần** mỗi phản ánh | Admin cấu hình được `max_reopen_count`; kiểm tra `reopen_count < max_reopen_count` |
| Số vai trò hệ thống | Giữ **5 vai trò** (`CITIZEN`, `LEADER`, `OFFICER`, `SUPERVISOR`, `ADMIN`) | Không tách vai trò Kế toán/Lãnh đạo phường; Admin có cờ `is_super_admin` để xem danh tính báo ẩn danh |
| SLA mặc định theo lĩnh vực | Điện/Nước: 2 ngày · Vệ sinh: 2 ngày · Giao thông: 5 ngày · Trật tự: 2 ngày | Cho phép Admin thêm/sửa danh mục và số ngày SLA |

---

## 2. Sơ đồ quan hệ thực thể (ERD)

```mermaid
erDiagram
    AREAS ||--o{ AREAS : "parent_id"
    AREAS ||--o{ USERS : "area_id"
    AREAS ||--o{ REPORTS : "area_id"

    CATEGORIES ||--o{ USERS : "category_id"
    CATEGORIES ||--o{ REPORTS : "category_id"

    USERS ||--o{ REPORTS : "reporter_id / assigned_officer_id"
    USERS ||--o{ REPORT_HISTORIES : "actor_id"
    USERS ||--o{ NOTIFICATIONS : "user_id"
    USERS ||--o{ REPORT_VOTES : "user_id"
    USERS ||--o{ AUDIT_LOGS : "user_id"

    REPORTS ||--o{ REPORT_HISTORIES : "report_id"
    REPORTS ||--o{ REPORT_VOTES : "report_id"
    REPORTS ||--o{ NOTIFICATIONS : "report_id"
    REPORTS ||--o{ REPORTS : "merged_into_id"
```

---

## 3. Chi tiết các bảng dữ liệu (SQLite / PostgreSQL compatible)

### 3.1. `areas` — Khu vực hành chính (Phường / Khu phố / Tổ dân phố)
| Cột | Kiểu dữ liệu | Ràng buộc | Mô tả |
|---|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT | Mã khu vực |
| `code` | TEXT | UNIQUE, NOT NULL | Mã định danh (vd: `KP1`, `KP2`) |
| `name` | TEXT | NOT NULL | Tên khu vực |
| `type` | TEXT | NOT NULL | `WARD` / `QUARTER` / `GROUP` |
| `parent_id` | INTEGER | FK → `areas.id` | Khu vực cha |
| `center_lat` | REAL | NOT NULL | Vĩ độ trung tâm trên bản đồ |
| `center_lng` | REAL | NOT NULL | Kinh độ trung tâm trên bản đồ |
| `created_at` | TEXT | NOT NULL | ISO-8601 timestamp |

### 3.2. `categories` — Danh mục lĩnh vực phản ánh
| Cột | Kiểu dữ liệu | Ràng buộc | Mô tả |
|---|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT | Mã lĩnh vực |
| `code` | TEXT | UNIQUE, NOT NULL | `ELECTRIC_WATER`, `SANITATION`, `TRAFFIC`, `PUBLIC_ORDER`... |
| `name` | TEXT | NOT NULL | Tên lĩnh vực |
| `description` | TEXT | | Mô tả chi tiết |
| `sla_days` | INTEGER | NOT NULL, DEFAULT 2 | Thời hạn SLA (ngày) |
| `is_sensitive` | INTEGER | NOT NULL, DEFAULT 0 | `1` nếu là nhóm nhạy cảm (trật tự, an ninh) |
| `is_active` | INTEGER | NOT NULL, DEFAULT 1 | `1` đang hiển thị, `0` ẩn |
| `color` | TEXT | NOT NULL | Mã màu hiển thị bản đồ/biểu đồ |
| `created_at` | TEXT | NOT NULL | ISO-8601 timestamp |

### 3.3. `users` — Tài khoản người dùng & phân quyền
| Cột | Kiểu dữ liệu | Ràng buộc | Mô tả |
|---|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT | Mã người dùng |
| `username` | TEXT | UNIQUE, NOT NULL | Tên đăng nhập |
| `email` | TEXT | UNIQUE, NOT NULL | Email |
| `password_hash` | TEXT | NOT NULL | Mật khẩu băm (`scrypt` + salt) |
| `full_name` | TEXT | NOT NULL | Họ và tên |
| `phone` | TEXT | | Số điện thoại |
| `role` | TEXT | NOT NULL | `CITIZEN`, `LEADER`, `OFFICER`, `SUPERVISOR`, `ADMIN` |
| `area_id` | INTEGER | FK → `areas.id` | Khu phố quản lý (bắt buộc cho `LEADER`, tùy chọn cho `CITIZEN`) |
| `category_id` | INTEGER | FK → `categories.id` | Lĩnh vực phụ trách (dùng cho `OFFICER`) |
| `is_super_admin` | INTEGER | NOT NULL, DEFAULT 0 | `1` được xem danh tính người báo ẩn danh |
| `status` | TEXT | NOT NULL, DEFAULT `'ACTIVE'` | `ACTIVE`, `LOCKED`, `PENDING` |
| `created_at` | TEXT | NOT NULL | ISO-8601 timestamp |
| `updated_at` | TEXT | NOT NULL | ISO-8601 timestamp |

### 3.4. `reports` — Phản ánh hiện trường
| Cột | Kiểu dữ liệu | Ràng buộc | Mô tả |
|---|---|---|---|
| `id` | INTEGER | PK, AUTOINCREMENT | ID phản ánh |
| `code` | TEXT | UNIQUE, NOT NULL | Mã tra cứu (vd: `CE-2026-0001`) |
| `title` | TEXT | NOT NULL | Tiêu đề ngắn |
| `description` | TEXT | NOT NULL | Mô tả chi tiết |
| `category_id` | INTEGER | FK → `categories.id`, NOT NULL | Lĩnh vực |
| `area_id` | INTEGER | FK → `areas.id`, NOT NULL | Khu vực |
| `reporter_id` | INTEGER | FK → `users.id`, NOT NULL | Người gửi |
| `is_anonymous` | INTEGER | NOT NULL, DEFAULT 0 | `1` nếu báo ẩn danh |
| `is_sensitive` | INTEGER | NOT NULL, DEFAULT 0 | Đồng bộ từ `categories.is_sensitive` |
| `status` | TEXT | NOT NULL | `MOI_GUI`, `DA_TIEP_NHAN`, `DANG_XU_LY`, `HOAN_THANH`, `DA_DONG`, `MO_LAI` |
| `needs_supplement` | INTEGER | NOT NULL, DEFAULT 0 | `1` nếu Tổ trưởng yêu cầu bổ sung |
| `close_reason_type` | TEXT | | `NORMAL`, `REJECTED`, `DUPLICATE`, `SPAM`, `AUTO_TIMEOUT` |
| `close_reason` | TEXT | | Lý do từ chối / gộp / spam / đóng |
| `merged_into_id` | INTEGER | FK → `reports.id` | ID phản ánh gốc nếu bị gộp trùng |
| `urgency` | TEXT | NOT NULL, DEFAULT `'MEDIUM'` | `LOW`, `MEDIUM`, `HIGH`, `CRITICAL` |
| `latitude` | REAL | NOT NULL | Vĩ độ hiện trường |
| `longitude` | REAL | NOT NULL | Kinh độ hiện trường |
| `address` | TEXT | NOT NULL | Địa chỉ mô tả |
| `before_images_json` | TEXT | NOT NULL | Danh sách ảnh trước xử lý (JSON array) |
| `before_image_hashes_json` | TEXT | NOT NULL | SHA-256 hash các ảnh trước (JSON array) |
| `after_images_json` | TEXT | NOT NULL, DEFAULT `'[]'` | Danh sách ảnh sau xử lý |
| `after_latitude` | REAL | | Vĩ độ ảnh sau xử lý |
| `after_longitude` | REAL | | Kinh độ ảnh sau xử lý |
| `gps_distance_meters` | REAL | | Khoảng cách Haversine giữa vị trí trước và sau |
| `ai_suggested_category_id` | INTEGER | FK → `categories.id` | Lĩnh vực AI gợi ý |
| `ai_confidence` | REAL | | Độ tin cậy (0..1) |
| `ai_flagged` | INTEGER | NOT NULL, DEFAULT 0 | `1` nếu bị AI gắn cờ spam/phản cảm/trùng ảnh |
| `ai_flag_reason` | TEXT | | Lý do gắn cờ |
| `assigned_officer_id` | INTEGER | FK → `users.id` | Cán bộ đang phụ trách |
| `accepted_at` | TEXT | | Thời điểm `DA_TIEP_NHAN` (mốc SLA) |
| `sla_deadline_at` | TEXT | | Hạn chót xử lý |
| `completed_at` | TEXT | | Thời điểm `HOAN_THANH` |
| `closed_at` | TEXT | | Thời điểm `DA_DONG` |
| `reopen_count` | INTEGER | NOT NULL, DEFAULT 0 | Số lần đã mở lại |
| `rating` | INTEGER | | Điểm sao (1..5) |
| `rating_comment` | TEXT | | Nhận xét của người dân |
| `me_too_count` | INTEGER | NOT NULL, DEFAULT 0 | Số người bấm "Tôi cũng gặp" |
| `created_at` | TEXT | NOT NULL | ISO-8601 timestamp |
| `updated_at` | TEXT | NOT NULL | ISO-8601 timestamp |

### 3.5. `report_histories` — Timeline lịch sử xử lý
Lưu vết bất biến cho mỗi hành động (`SUBMIT`, `SUPPLEMENT_REQUEST`, `SUPPLEMENT_SUBMIT`, `AI_KEEP`, `VERIFY_ASSIGN`, `REJECT`, `MERGE`, `OFFICER_ACCEPT`, `OFFICER_REJECT`, `PROGRESS_UPDATE`, `COMPLETE`, `SUPERVISOR_APPROVE`, `SUPERVISOR_REJECT`, `CITIZEN_RATE`, `REOPEN`, `SUPERVISOR_REASSIGN`, `AUTO_CLOSE`, `SLA_REMIND`).

### 3.6. Các bảng phụ trợ
- `report_votes`: Ghi nhận người dân bấm "Tôi cũng gặp vấn đề này" (`UNIQUE(report_id, user_id)`).
- `notifications`: Thông báo in-app khi đổi trạng thái, được giao việc, quá hạn SLA, hoặc có phản hồi đánh giá.
- `system_configs`: Tham số hệ thống (`auto_close_days`, `max_reopen_count`, `daily_report_limit`, `gps_max_distance_meters`, `duplicate_radius_meters`, `require_new_account_approval`).
- `audit_logs`: Nhật ký đăng nhập, thay đổi quyền, cấu hình, xử lý spam.
- `chatbot_faqs`: Bộ câu hỏi/trả lời mẫu cho trợ lý chatbot.
