# Kịch bản Thuyết trình UI/Nghiệp vụ & 10 Câu hỏi Phản biện — [T12.4-B]

## Phần A: Kịch bản demo trực tiếp (5–7 phút)
1. **Trang công khai không cần đăng nhập**: Mở `/map` (lọc lĩnh vực, bật Heatmap) → mở `/public-stats` (nhấn mạnh không lộ nhóm nhạy cảm và danh tính).
2. **Người dân (`nguoidan1`)**: Gửi phản ánh có GPS & ảnh → xem AI gợi ý lĩnh vực → xem điểm uy tín & lịch sử cộng/trừ điểm trong `/profile` → thử nút bấm nhanh trên Chatbot AI → liên kết Telegram.
3. **Tổ trưởng (`totruong1`)**: Vào `/leader/queue` (bật "Ưu tiên việc gấp"), xem `/leader/flagged` (duyệt ảnh AI gắn cờ), xác minh & giao cán bộ.
4. **Cán bộ xử lý (`canbo_giaothong`)**: Vào `/officer/tasks`, nhận việc, cập nhật tiến độ, gửi ảnh sau kèm kiểm tra bán kính GPS.
5. **Giám sát viên (`giamsat1`)**: Đối chiếu ảnh trước–sau, mở `/supervisor/analytics` → lọc kỳ báo cáo/khu phố/lĩnh vực → xem xu hướng mùa & giờ cao điểm → xem tỷ lệ đúng hạn cán bộ → bấm **AI Tóm tắt tuần** → xuất CSV/PDF.
6. **Admin (`admin`)**: Mở `/admin/users`, `/admin/categories`, `/admin/areas`, `/admin/audit-logs`.

## Phần B: 10 câu hỏi phản biện & gợi ý trả lời ngắn gọn
1. **Làm sao đảm bảo ảnh sau xử lý chụp đúng hiện trường?** — Dùng công thức Haversine tính khoảng cách giữa tọa độ ảnh trước và ảnh sau; vượt ngưỡng cấu hình (mặc định 200m) hệ thống từ chối.
2. **Báo ẩn danh có thực sự không lộ danh tính không?** — Backend lọc đầu ra theo ma trận quyền (`sanitizeReportForViewer`), ẩn tên/SĐT người gửi với Tổ trưởng, Cán bộ, Giám sát và trang công khai.
3. **Trang `/public-stats` có rủi ro lộ phản ánh nhạy cảm không?** — Không; truy vấn SQL `WHERE r.is_sensitive = 0 AND c.is_sensitive = 0` và không SELECT bất kỳ cột danh tính người gửi nào.
4. **Tại sao cần điểm uy tín công dân?** — Khuyến khích phản ánh chính xác, giảm spam; lưu vết từng biến động trong bảng `reputation_logs`.
5. **Thông báo Telegram đồng bộ với thông báo trong app như thế nào?** — Mọi sự kiện đổi trạng thái đều đi qua `createNotification()` trong `services/notification.ts`, tự động đẩy thêm vào `telegram_logs` nếu tài khoản đã liên kết.
6. **Nếu backend mất kết nối khi demo thì giao diện có bị trắng màn hình không?** — Không; frontend có fallback dữ liệu giả (`mockRoles.ts`) để trình diễn UI mượt mà.
7. **Hệ thống xử lý phân quyền cả Frontend và Backend ra sao?** — Backend chặn bằng middleware JWT + `requireRole` (trả HTTP 403); Frontend chặn bằng component `RequireRole` và điều hướng về `/forbidden`.
8. **Tính tỷ lệ hoàn thành đúng hạn của cán bộ như thế nào?** — So sánh `completedAt` (hoặc `closedAt`) với `slaDeadlineAt` trên các phản ánh đã hoàn thành/đóng do cán bộ phụ trách.
9. **Người dân không hài lòng sau khi đóng phản ánh thì làm sao?** — Có nút **Mở lại** kèm lý do bắt buộc (giới hạn `max_reopen_count`, mặc định 2 lần) và đẩy lên Giám sát viên xử lý.
10. **Có thể mở rộng lên quy mô nhiều quận/huyện không?** — Bảng `areas` đã thiết kế cây 3 cấp (`WARD`, `QUARTER`, `GROUP`) bằng `parent_id`, dễ dàng mở rộng thêm cấp Quận/Thành phố và chuyển từ SQLite sang PostgreSQL/PostGIS.
