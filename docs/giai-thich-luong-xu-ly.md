# Giải thích luồng xử lý phản ánh và ngoại lệ

Đi kèm sơ đồ `luong-xu-ly.png`.

## 1. Cách đọc sơ đồ

- 5 ô màu ở giữa là 5 trạng thái chính. Mở lại là trạng thái thứ 6, nằm góc dưới bên phải.
- Mỗi phản ánh tại một thời điểm chỉ nằm ở đúng 1 trạng thái.
- Mũi tên đen liền: đường đi bình thường.
- Mũi tên đỏ đứt: ngoại lệ (có chuyện không suôn sẻ).
- Mũi tên vàng đứt: phần đề xuất thêm, nhóm quyết định có lấy hay không.
- Chữ trên mũi tên cho biết ai làm gì để phản ánh chuyển bước.

## 2. Vai trò

| Vai trò | Việc chính trong luồng |
|---|---|
| Người dân | Gửi phản ánh, bổ sung thông tin, xác nhận và đánh giá, mở lại |
| Tổ trưởng khu phố | Xác minh, chuyển cho cán bộ, từ chối, gộp trùng, xử lý ảnh bị AI gắn cờ |
| Cán bộ xử lý | Nhận hoặc từ chối việc, cập nhật tiến độ, đính kèm ảnh sau, đánh dấu hoàn thành |
| Giám sát viên (GSV) | Kiểm tra kết quả, cảnh báo quá hạn, phân công lại phản ánh bị mở lại |
| Admin | Quản trị tài khoản, danh mục, cấu hình SLA (không tham gia trực tiếp vào luồng) |

## 3. Luồng chính (khi mọi thứ suôn sẻ)

Ví dụ: bà An thấy ổ gà trước nhà và gửi phản ánh.

| # | Trạng thái | Chuyện gì xảy ra |
|---|---|---|
| 1 | **Mới gửi** | Bà An gửi ảnh, vị trí, mô tả, lĩnh vực. AI quét ảnh và lọc spam. |
| 2 | **Đã tiếp nhận** | Tổ trưởng xác minh đúng, chọn lĩnh vực, chuyển cho cán bộ phù hợp. |
| 3 | **Đang xử lý** | Cán bộ nhận việc, đi xử lý, cập nhật tiến độ. |
| 4 | **Hoàn thành** | Cán bộ đính kèm ảnh sau xử lý. Hệ thống kiểm tra GPS ảnh sau phải gần ảnh trước. |
| 5 | **Đã đóng** | GSV kiểm tra đạt, bà An xác nhận và chấm sao. Kết thúc. |

## 4. Ngoại lệ

| Tình huống | Ai xử lý | Kết quả |
|---|---|---|
| Ảnh nghi là spam hoặc phản cảm | AI gắn cờ, Tổ trưởng quyết định | Giữ lại thì đi tiếp. Bỏ thì đóng. |
| Thông tin chưa đủ rõ | Tổ trưởng | Trả người dân bổ sung, người dân gửi lại, quay về Mới gửi. |
| Sai, ngoài phạm vi, hoặc trùng | Tổ trưởng | Từ chối hoặc gộp, **bắt buộc ghi lý do**, người dân thấy lý do, phản ánh đóng. |
| Cán bộ không nhận được việc | Cán bộ | Từ chối (ghi lý do), trả Tổ trưởng phân công lại, về Đã tiếp nhận. |
| Xử lý quá hạn SLA | GSV | Hệ thống cảnh báo, GSV nhắc đơn vị phụ trách, phản ánh vẫn ở Đang xử lý. |
| Xử lý chưa đạt | GSV | Bấm không đạt kèm lý do, quay về Đang xử lý. |
| Người dân chưa hài lòng | Người dân, GSV | Sang Mở lại. GSV xem lý do, phân công lại, quay về Đang xử lý. |
| Người dân không phản hồi quá N ngày (đề xuất) | Hệ thống | Tự đóng. Nhóm cần quyết định có dùng không và N bằng bao nhiêu. |

## 5. SLA (thời hạn xử lý tối đa)

| Lĩnh vực | Số ngày |
|---|---|
| Điện / Nước | 2 |
| Vệ sinh | 2 |
| Giao thông | 5 |
| Trật tự | 2 |

Mốc tính đề xuất: từ lúc **Đã tiếp nhận** đến **Hoàn thành**. Số ngày nên cho Admin cấu hình được.

## 6. Quy tắc chung

1. Chỉ chuyển trạng thái đúng bước, không nhảy cóc (ví dụ không đi thẳng từ Mới gửi sang Hoàn thành).
2. Mọi lần chuyển trạng thái ghi vào lịch sử: ai, lúc nào, lý do. Đây là dữ liệu cho timeline.
3. Từ chối, trả việc, không đạt, mở lại đều bắt buộc ghi lý do.
4. Phản ánh nhóm nhạy cảm hoặc ẩn danh đi cùng luồng này, nhưng ẩn danh tính với mọi vai trò (trừ Admin cấp cao).

## 7. Điểm nhóm cần chốt

- [ ] Phản ánh bị từ chối hoặc trùng đóng ở Đã đóng (như sơ đồ), hay thêm trạng thái "Từ chối" riêng?
- [ ] Mốc bắt đầu tính SLA: từ Đã tiếp nhận (đề xuất) hay từ Mới gửi?
- [ ] Có tự đóng khi người dân không phản hồi không? Nếu có thì N bằng bao nhiêu ngày?
- [ ] Giới hạn số lần mở lại mỗi phản ánh (ví dụ tối đa 2 lần) để tránh lặp vô hạn?
