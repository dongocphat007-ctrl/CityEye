# Hướng dẫn Deploy CityEye (Frontend & Backend) — [T6.6]

## 1. Cấu trúc triển khai đề xuất
- **Backend API**: Node.js >= 24 (`node:sqlite`), chạy tại Render / Railway / VPS qua `npm --prefix backend run build && npm --prefix backend start`.
- **Frontend Web**: React + Vite, deploy lên Vercel / Netlify (hoặc serve trực tiếp từ `frontend/dist` qua Express backend).

## 2. Biến môi trường
### Backend (`backend/.env`)
- `PORT=4000`
- `JWT_SECRET=<chuỗi-bí-mật-mạnh>`

### Frontend (`frontend/.env`)
- `VITE_API_BASE_URL=https://<api-domain>/api`

## 3. Deploy Frontend lên Vercel
1. Chọn thư mục gốc là `frontend`.
2. Build command: `npm run build`
3. Output directory: `dist`
4. File `frontend/vercel.json` đã cấu hình SPA rewrite (`/(.*) -> /index.html`) để không lỗi 404 khi tải lại các route như `/public-stats`, `/map`, `/citizen/reports`.

## 4. Checklist kiểm tra bản demo công khai (Mobile)
- [ ] Đăng nhập & tự đăng xuất khi token hết hạn.
- [ ] Gửi phản ánh kèm ảnh + GPS trên trình duyệt điện thoại.
- [ ] Mở `/map` và `/public-stats` không cần đăng nhập (không lộ nhóm nhạy cảm).
- [ ] Kiểm tra thông báo chuông & liên kết Telegram trong `/profile`.
- [ ] Kiểm tra Dashboard lọc đa chiều, biểu đồ xu hướng theo mùa/giờ cao điểm, xuất CSV/PDF và AI tóm tắt tuần.
