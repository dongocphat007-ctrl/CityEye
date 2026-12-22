# Đề cương Slide Bảo vệ 15 Trang — CityEye 2026 (Nhóm EMINEM) [T12.3]

1. **Trang bìa**: CityEye — Hệ thống phản ánh hiện trường đô thị (Nhóm EMINEM, Đỗ Ngọc Phát & Nguyễn Phan Minh Hiếu).
2. **Bối cảnh & Bài toán**: Khó khăn khi phản ánh hạ tầng, rác thải, điện nước, trật tự; thiếu minh bạch tiến độ và xác minh hiện trường.
3. **Mục tiêu & Phạm vi dự án**: 5 vai trò, vòng đời 6 trạng thái, SLA theo lĩnh vực, bảo vệ quyền riêng tư, AI hỗ trợ.
4. **Kiến trúc tổng thể**: React + TypeScript + Vite (Frontend) ↔ Express + TypeScript + SQLite `node:sqlite` (Backend REST API).
5. **Thiết kế CSDL (ERD)**: Các bảng chính (`users`, `areas`, `categories`, `reports`, `report_histories`, `report_votes`, `notifications`, `audit_logs`, `chatbot_faqs`, `reputation_logs`, `telegram_logs`).
6. **Sơ đồ 5 vai trò & Phân quyền**: Ma trận quyền Người dân, Tổ trưởng, Cán bộ xử lý, Giám sát viên, Admin; chặn 403 API & UI `RequireRole`.
7. **Luồng xử lý vòng đời 6 trạng thái**: Mới gửi → Đã tiếp nhận → Đang xử lý → Hoàn thành → Đã đóng / Mở lại (kèm kiểm tra GPS ảnh sau).
8. **Giao diện Người dân (Mobile-first)**: Gửi phản ánh (ảnh, GPS, ghim bản đồ), gợi ý AI, phát hiện trùng, nút "Tôi cũng gặp", báo ẩn danh.
9. **Giao diện Tổ trưởng & Cán bộ**: Hàng chờ xác minh, lọc/sắp xếp ưu tiên việc gấp, duyệt cờ AI, gộp trùng, cập nhật tiến độ & chụp ảnh sau GPS.
10. **Giao diện Giám sát & Admin**: So sánh ảnh trước–sau, cảnh báo quá hạn SLA, tỷ lệ đúng hạn cán bộ, quản trị tài khoản/lĩnh vực/khu vực 3 cấp/audit log.
11. **Bản đồ công khai & Trang thống kê công khai (`/map`, `/public-stats`)**: Marker theo màu, heatmap điểm nóng, không cần đăng nhập, ẩn 100% nhóm nhạy cảm.
12. **Dashboard phân tích & AI tóm tắt tuần**: Bộ lọc đa chiều, kỳ báo cáo tuần/tháng/quý, xu hướng theo mùa & giờ cao điểm, xuất CSV/PDF, AI tóm tắt khu phố.
13. **Tiện ích nâng cao**: Chatbot AI nút bấm nhanh, thông báo đẩy Telegram đồng bộ sự kiện chuông, điểm uy tín công dân trong hồ sơ.
14. **Kết quả kiểm thử tự động**: Vitest + Supertest (`workflow.test.ts` + `hieu_features.test.ts`), TypeScript strict check, Vite production build.
15. **Hướng phát triển & Kết luận**: Triển khai thực tế PostgreSQL/PostGIS, tích hợp webhook Telegram thật, app di động native.
