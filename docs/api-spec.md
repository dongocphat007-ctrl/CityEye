# Đặc tả API & Kiến trúc hệ thống — CityEye

## 1. Kiến trúc tổng quan

- **Backend (`backend/`)**: Node.js + TypeScript + Express + SQLite (`node:sqlite` tích hợp sẵn), xác thực JWT (HMAC-SHA256), mật khẩu băm `scrypt`.
- **Frontend (`frontend/`)**: React + TypeScript + Vite, giao diện cho 5 vai trò + bản đồ công khai + thống kê + chatbot hỗ trợ.
- **Bảo mật & phân quyền**:
  - Mọi route bảo vệ đọc `Authorization: Bearer <token>`.
  - Kiểm tra RBAC theo vai trò và phạm vi dữ liệu (khu phố cho Tổ trưởng, lĩnh vực/việc được giao cho Cán bộ, ẩn danh tính khi `is_anonymous = 1` trừ `is_super_admin = 1`, ẩn nhóm nhạy cảm trên bản đồ công khai).

---

## 2. Danh sách API Endpoints (`/api`)

### 2.1. Xác thực & Hồ sơ (`/api/auth`)
- `POST /api/auth/register` — Đăng ký tài khoản Người dân (hỗ trợ chế độ chờ Admin duyệt nếu bật `require_new_account_approval`).
- `POST /api/auth/login` — Đăng nhập, trả JWT + thông tin user.
- `GET /api/auth/me` — Lấy thông tin tài khoản hiện tại.
- `PATCH /api/auth/me` — Cập nhật hồ sơ (`full_name`, `phone`, `area_id`).
- `POST /api/auth/change-password` — Đổi mật khẩu.

### 2.2. Danh mục, Khu vực & Dữ liệu dùng chung (`/api/meta`)
- `GET /api/meta/categories` — Danh sách lĩnh vực hoạt động.
- `GET /api/meta/areas` — Danh sách khu phố/phường.
- `GET /api/meta/officers` — Danh sách cán bộ xử lý (lọc theo `category_id`).
- `GET /api/meta/configs` — Các ngưỡng cấu hình công khai (`max_reopen_count`, `gps_max_distance_meters`, v.v.).

### 2.3. Phản ánh & Vòng đời (`/api/reports`)
- `GET /api/reports/public-map` — Phản ánh công khai trên bản đồ (ẩn hoàn toàn nhóm nhạy cảm và danh tính ẩn danh).
- `POST /api/reports/ai-analyze` — AI phân tích ảnh/nội dung trước khi gửi (gợi ý lĩnh vực, mức khẩn cấp, cảnh báo spam/trùng ảnh).
- `GET /api/reports/nearby-duplicates` — Gợi ý phản ánh tương tự trong bán kính gần để bấm "Tôi cũng gặp".
- `GET /api/reports` — Tìm kiếm, lọc theo trạng thái, lĩnh vực, khu vực, mã phản ánh, từ khóa, SLA quá hạn, AI flagged, phạm vi vai trò.
- `GET /api/reports/:id` — Chi tiết phản ánh + timeline lịch sử xử lý (áp dụng che dữ liệu nhạy cảm/ẩn danh theo ma trận quyền).
- `POST /api/reports` — Người dân gửi phản ánh mới (kiểm tra giới hạn/ngày, trùng nội dung, AI scan, lưu ảnh base64/URL).
- `POST /api/reports/:id/me-too` — Người dân xác nhận "Tôi cũng gặp vấn đề này".
- `POST /api/reports/:id/supplement` — Người dân gửi bổ sung ảnh/mô tả khi Tổ trưởng yêu cầu.
- `POST /api/reports/:id/leader-action` — Tổ trưởng xử lý:
  - `action: "KEEP_FLAGGED"` (giữ lại phản ánh bị AI gắn cờ)
  - `action: "REQUEST_SUPPLEMENT"` (trả người dân bổ sung, bắt buộc ghi chú)
  - `action: "VERIFY_ASSIGN"` (xác minh đúng, chọn lĩnh vực & giao cán bộ → `DA_TIEP_NHAN`)
  - `action: "REJECT"` (từ chối/spam → `DA_DONG`, bắt buộc lý do)
  - `action: "MERGE"` (gộp vào phản ánh gốc → `DA_DONG`, bắt buộc `merged_into_id` + lý do)
- `POST /api/reports/:id/officer-action` — Cán bộ xử lý:
  - `action: "ACCEPT"` (nhận việc → `DANG_XU_LY`)
  - `action: "REJECT"` (từ chối nhận việc, bắt buộc lý do → giữ `DA_TIEP_NHAN`, gỡ cán bộ để Tổ trưởng phân công lại)
  - `action: "UPDATE_PROGRESS"` (cập nhật tiến độ)
  - `action: "COMPLETE"` (đính kèm ảnh sau + GPS ảnh sau, kiểm tra khoảng cách Haversine → `HOAN_THANH`)
- `POST /api/reports/:id/supervisor-action` — Giám sát viên:
  - `action: "APPROVE"` (kiểm tra đạt → `DA_DONG` nếu người dân đã đánh giá hoặc đánh dấu GSV đã duyệt)
  - `action: "REJECT"` (không đạt, bắt buộc lý do → `DANG_XU_LY`)
  - `action: "REMIND_SLA"` (gửi cảnh báo nhắc quá hạn SLA tới cán bộ & Tổ trưởng)
  - `action: "REASSIGN"` (xử lý phản ánh `MO_LAI`, phân công lại cán bộ → `DANG_XU_LY`)
- `POST /api/reports/:id/rate` — Người dân xác nhận hài lòng, chấm sao (1–5) & nhận xét ở `HOAN_THANH` → `DA_DONG`.
- `POST /api/reports/:id/reopen` — Người dân mở lại phản ánh (`DA_DONG` → `MO_LAI`, bắt buộc lý do, kiểm tra `reopen_count < max_reopen_count`).

### 2.4. Thông báo (`/api/notifications`)
- `GET /api/notifications` — Danh sách thông báo của người dùng hiện tại.
- `PATCH /api/notifications/:id/read` — Đánh dấu đã đọc.
- `POST /api/notifications/read-all` — Đọc tất cả.

### 2.5. Thống kê & Báo cáo (`/api/analytics`)
- `GET /api/analytics/summary` — Thống kê theo trạng thái, lĩnh vực, khu phố, theo tháng, thời gian xử lý trung bình, điểm đánh giá, danh sách quá hạn SLA, dữ liệu heatmap.
- `GET /api/analytics/export` — Xuất báo cáo CSV/Excel-compatible (UTF-8 BOM) cho GSV/Admin.

### 2.6. Quản trị hệ thống (`/api/admin`)
- `GET /api/admin/users`, `POST /api/admin/users`, `PATCH /api/admin/users/:id` — Tạo, khóa/mở khóa, duyệt tài khoản, đặt lại mật khẩu, gán vai trò/khu phố/lĩnh vực.
- `GET /api/admin/categories`, `POST /api/admin/categories`, `PATCH /api/admin/categories/:id` — Quản lý lĩnh vực, cấu hình SLA, cờ nhạy cảm.
- `GET /api/admin/areas`, `POST /api/admin/areas`, `PATCH /api/admin/areas/:id` — Quản lý khu vực.
- `GET /api/admin/configs`, `PATCH /api/admin/configs` — Cấu hình `auto_close_days`, `max_reopen_count`, `daily_report_limit`, `gps_max_distance_meters`, v.v.
- `POST /api/admin/run-auto-close` — Chạy tác vụ tự động đóng các phản ánh quá hạn N ngày.
- `GET /api/admin/audit-logs` — Nhật ký hệ thống.
- `GET /api/admin/chatbot-faqs`, `POST /api/admin/chatbot-faqs`, `DELETE /api/admin/chatbot-faqs/:id` — Quản lý nội dung chatbot.

### 2.7. Chatbot trợ lý (`/api/chatbot`)
- `POST /api/chatbot/ask` — Hỏi đáp quy trình, tra cứu trạng thái theo mã phản ánh (`CE-...`), hoặc gợi ý điền form phản ánh từ mô tả tự nhiên.
