<p align="center">
  <img src="assets/logo.png" alt="CityEye" width="480">
</p>

# CityEye

**Hệ thống phản ánh hiện trường đô thị.** Người dân gửi phản ánh kèm ảnh và vị trí GPS (ổ gà, rác thải, điện nước, trật tự...), hệ thống chuyển đến đúng người xử lý và theo dõi đến khi giải quyết xong.

## Ý tưởng chính

- Người dân là "đôi mắt" của đô thị: chụp ảnh, ghim vị trí, gửi phản ánh.
- Mỗi phản ánh đi qua một vòng đời rõ ràng, có thời hạn xử lý (SLA) theo từng lĩnh vực.
- AI quét ảnh để gợi ý lĩnh vực, lọc spam và ảnh phản cảm.
- Có ảnh trước và sau xử lý, hệ thống kiểm tra vị trí ảnh sau phải gần ảnh trước.
- Nhóm nhạy cảm (trật tự, an ninh) hỗ trợ báo ẩn danh.

## 5 vai trò

| Vai trò | Việc chính |
|---|---|
| Người dân | Gửi phản ánh, theo dõi, đánh giá, mở lại |
| Tổ trưởng khu phố | Xác minh, chuyển việc, từ chối, gộp phản ánh trùng |
| Cán bộ xử lý | Nhận việc, cập nhật tiến độ, đính kèm ảnh sau xử lý |
| Giám sát viên | Kiểm tra kết quả, cảnh báo quá hạn, phân công lại |
| Admin | Quản lý tài khoản, phân quyền, danh mục lĩnh vực, khu vực, cấu hình SLA |

## Luồng xử lý

Mới gửi → Đã tiếp nhận → Đang xử lý → Hoàn thành → Đã đóng (hoặc Mở lại nếu người dân chưa hài lòng).

![Sơ đồ luồng xử lý và ngoại lệ](docs/luong-xu-ly.png)

SLA mẫu: Điện/Nước 2 ngày, Vệ sinh 2 ngày, Giao thông 5 ngày, Trật tự 2 ngày.

Chi tiết: [Giải thích luồng xử lý](docs/giai-thich-luong-xu-ly.md)

## Mức ưu tiên chức năng

- **Bắt buộc:** lõi để demo (đăng nhập, phân quyền, gửi phản ánh, vòng đời, lịch sử xử lý, tìm kiếm, quản lý danh mục).
- **Nên có:** làm sau lõi (thông báo, bản đồ, thống kê, AI phân loại, chống spam).
- **Mở rộng:** điểm cộng nếu còn thời gian (phát hiện trùng, chatbot, heatmap, xuất báo cáo).

Danh sách đầy đủ: [Bản chức năng hệ thống](docs/ban-chuc-nang.docx)

## Tài liệu phân tích & thiết kế

- [Giải thích luồng xử lý](docs/giai-thich-luong-xu-ly.md)
- [Bản chức năng hệ thống](docs/ban-chuc-nang.docx)
- [Thiết kế CSDL & Quy tắc nghiệp vụ đã chốt](docs/csdl-va-thiet-ke.md)
- [Đặc tả API & Kiến trúc hệ thống](docs/api-spec.md)
- [Sơ đồ màn hình & Danh sách đường dẫn 5 vai trò](docs/so-do-man-hinh-va-duong-dan.md)

## Cấu trúc thư mục

```
CityEye/
├── README.md
├── package.json
├── assets/        logo
├── docs/          bản chức năng, sơ đồ, giải thích luồng xử lý, CSDL, API spec
├── backend/       API Express + TypeScript + SQLite (node:sqlite) + Vitest
└── frontend/      Ứng dụng Web React + TypeScript + Vite
```

## Hướng dẫn chạy & kiểm thử

Yêu cầu: Node.js >= 24 (tích hợp sẵn `node:sqlite`).

1. Cài đặt phụ thuộc (nếu chưa cài):
   - Backend: `cd backend && npm install`
   - Frontend: `cd frontend && npm install`
2. Chạy kiểm thử tích hợp Backend:
   - `cd backend && npm test`
3. Build Frontend + Backend để chạy hợp nhất trên cổng `4000`:
   - `cd frontend && npm run build`
   - `cd backend && npm run build && npm start`
   - Truy cập `http://localhost:4000`
4. Hoặc chạy chế độ phát triển (dev):
   - Terminal 1: `cd backend && npm run dev`
   - Terminal 2: `cd frontend && npm run dev` (mở `http://localhost:5173`)

### Tài khoản demo (mật khẩu chung: `Password123!`)
- Người dân: `nguoidan1`, `nguoidan2`
- Tổ trưởng khu phố: `totruong1`, `totruong2`
- Cán bộ xử lý: `canbo_giaothong`, `canbo_diennuoc`, `canbo_vesinh`
- Giám sát viên: `giamsat1`
- Admin cấp cao: `admin`

## Trạng thái

Đã hoàn thiện thiết kế CSDL, đặc tả API, chốt quy tắc nghiệp vụ, mã nguồn Backend + Frontend và kiểm thử tích hợp.
