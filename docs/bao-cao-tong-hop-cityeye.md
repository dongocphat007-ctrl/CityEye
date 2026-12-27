# BÁO CÁO TỔNG HỢP ĐỒ ÁN CITYEYE — NHÓM EMINEM (2026)

> **Đề tài:** Hệ thống tiếp nhận, điều phối và giám sát xử lý phản ánh hiện trường đô thị **CityEye** (5 vai trò)
> **Nhóm thực hiện:** EMINEM — Đỗ Ngọc Phát (Nhóm trưởng: CSDL, API, AI, Deploy) & Nguyễn Phan Minh Hiếu (Thành viên: Giao diện 5 vai trò, Bản đồ, Dashboard, E2E, Tài liệu & Bảo vệ)
> **Thời gian triển khai:** 12 Tuần (Tuần 1–11 phát triển tính năng, Tuần 12 kiểm thử, hoàn thiện & bảo vệ)

---

## Chương 1. Mở đầu & Đặt vấn đề

### 1.1. Bối cảnh thực tế
Tại các phường/khu phố, phản ánh sự cố hạ tầng đô thị (đèn đường tắt, ổ gà, rác tồn đọng, rò rỉ nước, mất trật tự) thường gửi rời rạc qua điện thoại hoặc nhóm chat, dẫn tới:
- Thiếu minh bạch trạng thái xử lý đối với người dân.
- Khó kiểm soát tiến độ SLA và dễ sót việc khi chuyển giao giữa Tổ trưởng, Cán bộ xử lý và Giám sát viên.
- Rủi ro lộ thông tin người phản ánh với các sự cố nhạy cảm (tiếng ồn, trật tự an ninh).

### 1.2. Mục tiêu đề tài
Xây dựng ứng dụng web responsive **CityEye** hỗ trợ trọn vẹn **5 vai trò** (`CITIZEN`, `LEADER`, `OFFICER`, `SUPERVISOR`, `ADMIN`) với vòng đời **6 trạng thái chuẩn**, kiểm chứng ảnh nghiệm thu bằng GPS `<= 100m`, bảo vệ phản ánh nhạy cảm/ẩn danh, AI quét ảnh & tóm tắt báo cáo, thông báo đa kênh (trong app + Telegram Bot) và trang thống kê công khai minh bạch.

---

## Chương 2. Phân tích yêu cầu & Nghiệp vụ 5 vai trò

### 2.1. Phân quyền 5 vai trò
1. **Người dân (`CITIZEN`):** Đăng ký/đăng nhập, gửi phản ánh kèm ảnh + GPS + ghim bản đồ, nhận gợi ý trùng & bấm "Tôi cũng gặp", chọn báo ẩn danh cho nhóm nhạy cảm, theo dõi timeline, bổ sung thông tin, đánh giá 1–5 sao & xác nhận đóng, mở lại tối đa 2 lần, xem điểm uy tín & liên kết Telegram.
2. **Tổ trưởng khu phố (`LEADER`):** Lọc danh sách chờ xác minh theo khu phố được gán, xem cảnh báo ảnh bị AI gắn cờ (duyệt giữ hoặc từ chối spam), yêu cầu bổ sung, gộp phản ánh trùng (từ gợi ý hoặc thủ công có xem trước), xác minh & chuyển Cán bộ xử lý.
3. **Cán bộ xử lý (`OFFICER`):** Nhận việc hoặc từ chối kèm lý do (trả Tổ trưởng), cập nhật tiến độ, tải ảnh sau xử lý kèm tọa độ GPS (cưỡng chế bán kính `<= 100m`).
4. **Giám sát viên (`SUPERVISOR`):** Theo dõi toàn bộ phản ánh, đối chiếu ảnh trước–sau để duyệt đạt hoặc yêu cầu làm lại, xử lý ca mở lại & phân công lại cán bộ, nhắc SLA quá hạn, xem Dashboard đa chiều (mùa, giờ cao điểm, tỷ lệ đúng hạn cán bộ), sinh tóm tắt AI theo tuần và xuất báo cáo PDF/CSV.
5. **Quản trị viên (`ADMIN` / `Super Admin`):** Quản lý tài khoản (tạo, gán vai trò, khóa/mở khóa, đặt lại mật khẩu), quản lý danh mục lĩnh vực & SLA (sửa tên, ẩn/hiện, đánh dấu nhạy cảm), quản lý khu vực 3 cấp (`Phường → Khu phố → Tổ` kèm gán Tổ trưởng), cấu hình quy tắc hệ thống, xem Audit Log và quản lý FAQ Chatbot.

### 2.2. Vòng đời 6 trạng thái
`Mới gửi (MOI_GUI)` → `Đã tiếp nhận (DA_TIEP_NHAN)` → `Đang xử lý (DANG_XU_LY)` → `Hoàn thành (HOAN_THANH)` → `Đã đóng (DA_DONG)` ↔ `Mở lại (MO_LAI)`.
Chi tiết quy tắc chuyển trạng thái xem tại [giai-thich-luong-xu-ly.md](./giai-thich-luong-xu-ly.md) và sơ đồ `docs/luong-xu-ly.png`.

---

## Chương 3. Thiết kế Kiến trúc & Cơ sở dữ liệu

### 3.1. Kiến trúc hệ thống
- **Frontend:** React 19 + TypeScript + Vite + React Router + Leaflet (bản đồ cluster & ghim tọa độ) + Axios (JWT interceptor, tự đăng xuất khi hết hạn, đọc `VITE_API_BASE_URL`).
- **Backend:** Node.js + Express + TypeScript + SQLite (`node:sqlite`, chế độ WAL, bật `PRAGMA foreign_keys = ON`).
- **Bảo mật:** Mật khẩu băm an toàn, JWT xác thực, Middleware phân quyền 403, ma trận bảo vệ nhóm nhạy cảm (`docs/quy-dinh-nhom-nhay-cam.md`), Audit Log cho hành động nhạy cảm, chống spam giới hạn 5 bài/ngày và chặn trùng tiêu đề 24h.

### 3.2. Thiết kế CSDL & API
- 11 bảng chính: `areas` (3 cấp `WARD`/`QUARTER`/`GROUP`), `categories`, `users` (kèm `reputation_score`, `telegram_chat_id`), `system_configs`, `reports`, `report_histories`, `report_votes`, `notifications`, `audit_logs`, `chatbot_faqs`, `reputation_logs`, `telegram_logs`.
- Chi tiết xem tại [csdl-va-thiet-ke.md](./csdl-va-thiet-ke.md), [api-spec.md](./api-spec.md) và `CityEye_ERD.png`.

---

## Chương 4. Kết quả Triển khai & Kiểm thử

### 4.1. Hoàn thiện 33 đầu việc phần Giao diện, Nghiệp vụ & Bảo vệ (Nguyễn Phan Minh Hiếu)
- Đầy đủ 8 trang/luồng chính (`LoginPage`, `DashboardPage`, `PublicMapPage`, `PublicStatsPage`, `AnalyticsPage`, `AdminPage`, `ProfilePage`, `ForbiddenPage`) và bộ component dùng chung (`AppLayout`, `SubmitReportModal`, `ReportDetailModal`, `MapView`, `NotificationBell`, `ChatbotWidget`, `Timeline`).
- Các điểm nổi bật đã hoàn thiện:
  - Quản lý khu vực 3 cấp & sửa tên danh mục trực tiếp (`AdminPage.tsx`).
  - Thông báo mã phản ánh thành công kèm nút sao chép & khung giải thích quyền riêng tư nhóm nhạy cảm (`SubmitReportModal.tsx`).
  - Mini-map trong chi tiết phản ánh, đối chiếu ảnh trước–sau, kiểm tra GPS `<= 100m`, xem trước khi gộp trùng & gợi ý gộp nhanh cho Tổ trưởng (`ReportDetailModal.tsx`).
  - Dashboard lọc đa chiều (kỳ báo cáo, khu phố, lĩnh vực, ngày), biểu đồ mùa/giờ cao điểm, tỷ lệ đúng hạn cán bộ, trạng thái rỗng rõ ràng & AI tóm tắt tuần (`AnalyticsPage.tsx`).
  - Trang thống kê công khai không cần đăng nhập, ẩn tuyệt đối dữ liệu nhạy cảm (`PublicStatsPage.tsx`).
  - Telegram Bot webhook xử lý menu nút bấm tiếng Việt, `/tracuu`, `/link`, `/cuatoi`, câu lệnh sai và đẩy thông báo dùng chung sự kiện (`backend/src/routes/telegram.ts`).

### 4.2. Kết quả kiểm thử tự động & Build
- **Backend Vitest + Supertest:** Phủ trọn vòng đời 6 trạng thái, phân quyền 403, nhóm nhạy cảm/ẩn danh, GPS `> 100m`, chống spam (`429`/`409`), AI gắn cờ & `KEEP_FLAGGED`, gộp trùng, SLA escalation, phân tích xu hướng, tóm tắt AI tuần, trang công khai, điểm uy tín và Telegram Bot webhook.
- **Frontend Production Build:** `tsc -b && vite build` đạt 0 lỗi, bundle đã tách vendor chunks tối ưu (`react-vendor`, `leaflet-vendor`, `ui-vendor`).
- Chi tiết kiểm thử UI/Mobile xem tại [kiem-thu-ui-mobile-t12.md](./kiem-thu-ui-mobile-t12.md).

---

## Chương 5. Hạn chế & Hướng phát triển

### 5.1. Hạn chế hiện tại
- Dữ liệu hiện chạy trên SQLite nội bộ thuận tiện demo/bảo vệ; khi triển khai quy mô nhiều phường đồng thời cần chuyển sang PostgreSQL + PostGIS.
- AI quét ảnh & tóm tắt báo cáo đang chạy chế độ rule-based + mock-ready ổn định khi demo offline; cần gắn API key mô hình Vision/LLM thực tế khi lên production.
- Kiểm thử E2E hiện phủ đầy đủ ở tầng API + luồng nghiệp vụ; có thể bổ sung thêm Playwright chạy trên trình duyệt thật trong CI/CD.

### 5.2. Hướng phát triển
- Tích hợp ứng dụng di động (PWA / React Native) có push notification trực tiếp.
- Mở rộng bản đồ nhiệt (heatmap) thời gian thực và kết nối trực tiếp hệ thống một cửa của UBND phường/quận.
