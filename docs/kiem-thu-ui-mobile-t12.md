# Báo cáo Kiểm thử UI/Mobile & Khắc phục Lỗi Nghiêm trọng sau Mốc 4 (`[T12.1-B]`)

> **Người thực hiện:** Nguyễn Phan Minh Hiếu
> **Phạm vi:** Giao diện 5 vai trò (Desktop + Mobile responsive 375px–1440px), kết nối API, bản đồ, dashboard, biểu mẫu gửi/xử lý phản ánh.

---

## 1. Danh sách lỗi phát hiện & đã khắc phục

| # | Mức độ | Hạng mục / File | Mô tả lỗi trước khi sửa | Cách khắc phục đã áp dụng | Trạng thái |
|---|---|---|---|---|---|
| 1 | **Nghiêm trọng** | Deploy frontend (`frontend/src/api/client.ts`) | `baseURL` gán cứng `'/api'`, không đọc `VITE_API_BASE_URL` nên lỗi kết nối khi deploy độc lập lên Vercel | Đọc `import.meta.env.VITE_API_BASE_URL \|\| '/api'` và chuẩn hóa dấu `/` cuối | Đã sửa |
| 2 | **Trung bình** | Gửi phản ánh (`SubmitReportModal.tsx`) | Sau khi gửi thành công modal đóng ngay, người dân không thấy mã phản ánh (`CE-2026-xxxx`) | Bổ sung màn hình xác nhận hiển thị rõ mã phản ánh, nút sao chép mã và hướng dẫn tra cứu Telegram | Đã sửa |
| 3 | **Trung bình** | Bảo mật nhóm nhạy cảm (`SubmitReportModal.tsx`) | Khi chọn lĩnh vực nhạy cảm chỉ tích sẵn checkbox mà thiếu khung giải thích quyền riêng tư | Thêm khung cảnh báo giải thích rõ cơ chế ẩn khỏi bản đồ/thống kê công khai và tách danh tính Super Admin | Đã sửa |
| 4 | **Trung bình** | Chi tiết phản ánh (`ReportDetailModal.tsx`) | Chưa có bản đồ nhỏ xem vị trí ghim; nhãn bán kính GPS ghi `200m` lệch chuẩn `100m` | Nhúng `MapView` mini-map (165px) trong chi tiết; chuẩn hóa bán kính GPS về `100m` ở cả backend & UI | Đã sửa |
| 5 | **Trung bình** | Gộp trùng Tổ trưởng (`ReportDetailModal.tsx`) | Chưa có xem trước phản ánh gốc trước khi gộp và chưa có hộp gợi ý trùng + nút gộp nhanh | Bổ sung khung xem trước phản ánh gốc (`[T8.5]`) và hộp gợi ý trùng lân cận kèm nút "Gộp nhanh" (`[T11.4]`) | Đã sửa |
| 6 | **Trung bình** | Quản trị danh mục & khu vực (`AdminPage.tsx`) | Không sửa được tên lĩnh vực trực tiếp; form thêm khu vực thiếu chọn cấp cha 3 cấp (`Phường → Khu phố → Tổ`) | Cho phép sửa tên lĩnh vực inline (`PATCH /admin/categories/:id`); thêm chọn `parentId`, hiển thị cây 3 cấp và seed thêm cấp `GROUP` (Tổ) | Đã sửa |
| 7 | **Nhẹ** | Trạng thái rỗng Dashboard (`AnalyticsPage.tsx`) | Khi lọc không ra dữ liệu, bảng `byCategory`, `byArea`, `officerStats` không có thông báo rỗng rõ ràng | Bổ sung thông báo trạng thái rỗng cho từng khối và sửa `buildMockAnalytics` không ghi đè lại dữ liệu mẫu khi kết quả lọc rỗng | Đã sửa |

---

## 2. Kiểm tra Responsive Mobile (375px / 768px / 1280px)

- **Navigation:** Mobile drawer + bottom nav hiển thị gọn gàng, không tràn ngang (`AppLayout.tsx`, `index.css`).
- **Form gửi phản ánh & Bản đồ:** Grid tự chuyển 1 cột trên màn hình nhỏ, nút lấy GPS và ghim bản đồ thao tác dễ dàng bằng cảm ứng.
- **Bảng quản trị & Dashboard:** Bọc `.table-wrap` cho phép cuộn ngang an toàn, không vỡ layout.
- **Kiểm chứng build:** `npm run build` (`tsc -b && vite build`) thành công 0 lỗi TypeScript, vendor chunks đã tách gọn không còn cảnh báo dung lượng bundle.
