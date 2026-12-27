# Quy định Quyền xem & Bảo mật Phản ánh Nhóm Nhạy cảm — CityEye

> **Mã công việc:** `[T3.4]` (Chốt văn bản quyền xem nhóm nhạy cảm) & `[T6.1]` / `[T6.4]`
> **Người soạn thảo:** Nguyễn Phan Minh Hiếu (phối hợp Đỗ Ngọc Phát)
> **Phạm vi áp dụng:** Toàn bộ phản ánh thuộc lĩnh vực có cờ `is_sensitive = 1` (ví dụ: *Trật tự / An ninh*) hoặc phản ánh được người dân chọn `is_anonymous = 1`.

---

## 1. Mục tiêu bảo vệ quyền riêng tư

Phản ánh về trật tự, an ninh, tiếng ồn quá giờ hoặc lấn chiếm dễ gây e ngại trả đũa nếu lộ thông tin người gửi. Hệ thống CityEye cưỡng chế kiểm soát truy cập ở tầng **Backend API** (`backend/src/services/reportPolicy.ts`) kết hợp thông báo rõ ràng trên **UI** (`SubmitReportModal.tsx`).

---

## 2. Ma trận quyền truy cập nhóm nhạy cảm theo 5 vai trò

| Vai trò / Ngữ cảnh | Xem phản ánh trong danh sách | Xem chi tiết nội dung & ảnh | Xem danh tính (`reporterName`, `reporterPhone`) khi ẩn danh | Xuất hiện trên Bản đồ công khai & Thống kê công khai |
|---|---|---|---|---|
| **Khách (chưa đăng nhập)** | Không | Không | Không | **Tuyệt đối ẩn** |
| **Người dân (chủ phản ánh)** | Có (phản ánh của chính mình) | Có | Chỉ thấy trạng thái của chính mình | **Tuyệt đối ẩn** |
| **Người dân khác** | **Không (403/ẩn)** | **Không (403)** | Không | **Tuyệt đối ẩn** |
| **Tổ trưởng khu phố (đúng khu phố)** | Có (để xác minh) | Có | **Ẩn** (`Người dân ẩn danh`, `phone = null`) | **Tuyệt đối ẩn** |
| **Tổ trưởng khu phố khác** | **Không** | **Không (403)** | Không | **Tuyệt đối ẩn** |
| **Cán bộ xử lý (được giao việc)** | Có (khi được giao) | Có | **Ẩn** (`Người dân ẩn danh`, `phone = null`) | **Tuyệt đối ẩn** |
| **Giám sát viên** | Có (theo dõi SLA/nghiệm thu) | Có | **Ẩn** (`Người dân ẩn danh`, `phone = null`) | **Tuyệt đối ẩn** |
| **Admin thường (`is_super_admin = 0`)** | Có | Có | **Ẩn** (`Người dân ẩn danh`) | **Tuyệt đối ẩn** |
| **Super Admin (`is_super_admin = 1`)** | Có | Có | **Được phép tra cứu** (ghi Audit Log) | **Tuyệt đối ẩn** |

---

## 3. Quy tắc cưỡng chế trên các kênh phụ

1. **Bản đồ công khai (`/api/reports/public-map`) & Thống kê công khai (`/api/analytics/public`):** Luôn lọc `WHERE is_sensitive = 0`.
2. **Gợi ý trùng (`/api/reports/nearby-duplicates`) & nút "Tôi cũng gặp":** Không trả về phản ánh nhạy cảm cho người dân khác.
3. **Chatbot & Bot Telegram (`/tracuu <mã>`):** Từ chối trả chi tiết phản ánh nhạy cảm cho người không phải chủ phản ánh đã liên kết tài khoản.
4. **Kiểm thử tự động:** Đã phủ test trong `backend/src/__tests__/workflow.test.ts` và `backend/src/__tests__/hieu_features.test.ts`.
