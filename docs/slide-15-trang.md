# Slide Thuyết trình 15 Trang — Dự án CityEye (Nhóm EMINEM, 2026)

> **Mã công việc:** `[T12.3]` (Slide 15 trang chuẩn bị bảo vệ)
> **Thời lượng trình bày dự kiến:** 12–15 phút (Phát ~6 phút: Kiến trúc/API/AI/CSDL; Hiếu ~6–8 phút: UI 5 vai trò/Demo/Dashboard/E2E)

---

### Slide 1 — Trang bìa
- **Tiêu đề:** **CityEye** — Hệ thống Tiếp nhận, Điều phối & Giám sát Phản ánh Đô thị (5 Vai trò)
- **Nhóm:** EMINEM — Đỗ Ngọc Phát & Nguyễn Phan Minh Hiếu
- **Mục tiêu:** Minh bạch hóa xử lý sự cố đô thị, rút ngắn thời gian phản hồi, bảo vệ người phản ánh.

### Slide 2 — Bối cảnh & Bài toán thực tế
- Phản ánh sự cố (ổ gà, đèn tắt, rác, nước rò rỉ, trật tự) đang phân tán, khó theo dõi tiến độ.
- Thiếu cơ chế xác thực ảnh nghiệm thu tại hiện trường và kiểm soát hạn SLA.
- Người dân ngại phản ánh nhóm nhạy cảm vì sợ lộ danh tính.

### Slide 3 — Mục tiêu & Phạm vi hệ thống (12 tuần)
- Phục vụ đầy đủ **5 vai trò**: Người dân, Tổ trưởng khu phố, Cán bộ xử lý, Giám sát viên, Admin.
- Vòng đời **6 trạng thái** minh bạch + lịch sử Timeline đầy đủ.
- Tích hợp **Bản đồ công khai**, **AI quét ảnh & tóm tắt tuần**, **Telegram Bot** và **Trang thống kê công khai**.

### Slide 4 — Kiến trúc tổng thể & Công nghệ
- **Frontend:** React 19, TypeScript, Vite, React Router, Leaflet (cluster + pin), Axios (JWT interceptor).
- **Backend:** Node.js, Express, TypeScript, SQLite WAL (`foreign_keys = ON`).
- **Triển khai:** Cấu hình sẵn `vercel.json`, `VITE_API_BASE_URL`, CORS & hướng dẫn deploy chi tiết.

### Slide 5 — Thiết kế CSDL & Khu vực 3 cấp
- Chèn hình `CityEye_ERD.png` (12 bảng chuẩn hóa).
- Phân cấp địa bàn **3 cấp**: `Phường (WARD)` → `Khu phố (QUARTER)` → `Tổ dân phố (GROUP)` kèm gán Tổ trưởng.
- Tách lịch sử trạng thái (`report_histories`), thông báo (`notifications`), điểm uy tín (`reputation_logs`), log Telegram (`telegram_logs`) và `audit_logs`.

### Slide 6 — Phân quyền 5 vai trò & Bảo vệ nhóm nhạy cảm
- Middleware cưỡng chế quyền 403 ở Backend + `RequireRole` & `ForbiddenPage` ở Frontend.
- Ma trận bảo mật nhóm nhạy cảm: tự động ẩn khỏi bản đồ & thống kê công khai; ẩn danh tính với Tổ trưởng/Cán bộ/GSV; chỉ Super Admin được phép tra cứu (có ghi Audit Log).

### Slide 7 — Luồng nghiệp vụ 6 trạng thái
- Chèn sơ đồ `docs/luong-xu-ly.png`.
- Vòng đời chuẩn: `Mới gửi` → `Đã tiếp nhận` → `Đang xử lý` → `Hoàn thành` → `Đã đóng` ↔ `Mở lại`.
- Cơ chế chống spam: giới hạn 5 phản ánh/ngày (`429`), chặn lặp tiêu đề trong 24h (`409`), tự đóng sau 7 ngày.

### Slide 8 — Trải nghiệm Người dân (Mobile-first)
- Form gửi phản ánh: tải ảnh, lấy GPS, ghim bản đồ, AI gợi ý lĩnh vực, báo ẩn danh kèm giải thích quyền riêng tư.
- Gợi ý phản ánh trùng lân cận + nút **"Tôi cũng gặp"** (`me-too`).
- Thông báo mã phản ánh `CE-2026-xxxx` + sao chép nhanh; theo dõi Timeline, đánh giá 1–5 sao, mở lại tối đa 2 lần, xem điểm uy tín trong Hồ sơ.

### Slide 9 — Phân hệ Tổ trưởng & Cán bộ xử lý
- **Tổ trưởng:** Lọc phản ánh theo khu phố, duyệt/từ chối ảnh bị AI gắn cờ, trả bổ sung, xem trước & gộp trùng (hoặc gộp nhanh từ gợi ý), xác minh & chuyển Cán bộ.
- **Cán bộ:** Nhận/từ chối việc kèm lý do, cập nhật tiến độ, tải ảnh sau xử lý kèm **kiểm tra khoảng cách GPS `<= 100m`**.

### Slide 10 — Phân hệ Giám sát viên & Quản trị viên
- **Giám sát viên:** So sánh ảnh trước–sau để duyệt đạt / yêu cầu làm lại, xử lý mở lại & phân công lại, nhắc quá hạn SLA.
- **Admin:** Quản lý tài khoản (khóa/mở khóa, đặt lại mật khẩu), sửa tên/SLA/nhạy cảm danh mục, quản lý khu vực 3 cấp, cấu hình quy tắc hệ thống, xem Audit Log & FAQ Chatbot.

### Slide 11 — Bản đồ công khai & Trang Thống kê minh bạch
- Bản đồ marker theo màu trạng thái + icon lĩnh vực + gom cụm (`clustering`) khi đông điểm.
- Trang thống kê công khai (`/public-stats`) không cần đăng nhập: số đã xử lý, thời gian xử lý TB, đánh giá theo khu phố, cam kết không lộ phản ánh nhạy cảm.

### Slide 12 — Dashboard Đa chiều, AI Tóm tắt tuần & Xuất báo cáo
- Lọc theo kỳ (tuần/tháng/quý), khu phố, lĩnh vực, khoảng thời gian (có xử lý trạng thái rỗng).
- Biểu đồ xu hướng theo **4 mùa**, **24 giờ cao điểm**, tỷ lệ hoàn thành đúng hạn theo từng Cán bộ.
- **AI Tóm tắt tuần** theo khu phố + xuất báo cáo **PDF** (in chuẩn) & **Excel/CSV**.

### Slide 13 — Thông báo thời gian thực & Telegram Bot
- Chuông thông báo trong ứng dụng (số chưa đọc, đánh dấu đã đọc) móc chung sự kiện đổi trạng thái.
- **Telegram Bot** tiếng Việt có menu nút bấm (`InlineKeyboard`), hỗ trợ `/start`, `/tracuu <mã>`, `/link <mã>`, `/cuatoi`, xử lý câu lệnh sai thân thiện và đẩy thông báo tự động.

### Slide 14 — Kết quả Kiểm thử Tự động & Chất lượng
- **Backend Automated Tests (Vitest + Supertest):** Toàn bộ kịch bản vòng đời 6 trạng thái, bảo mật 403, GPS `<= 100m`, chống spam, AI flag, gộp trùng, SLA, Telegram Bot đều **PASS 100%**.
- **Frontend Build:** `tsc -b && vite build` đạt 0 lỗi, đã tách vendor chunks tối ưu hiệu năng.
- Kiểm tra giao diện Mobile responsive trên 375px / 768px / 1280px.

### Slide 15 — Demo trực tiếp, Hạn chế & Q&A
- Kịch bản Demo 5 vai trò trong 5 phút (theo `docs/kich-ban-bao-ve-va-phan-bien.md`).
- Hướng phát triển: PostgreSQL + PostGIS, Vision/LLM API production, ứng dụng PWA/Mobile.
- Cảm ơn Hội đồng & Mời đặt câu hỏi phản biện!
