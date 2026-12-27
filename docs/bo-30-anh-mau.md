# Bộ 30 Ảnh Mẫu Kiểm thử Hiện trường & Đánh giá AI Quét ảnh — CityEye

> **Mã công việc:** `[T3.4]` (Thu thập 30 ảnh mẫu) & `[T7.1]` / `[T7.5]` (Đo độ chính xác AI gợi ý lĩnh vực & gắn cờ ảnh lạc đề/spam)
> **Người chuẩn bị:** Nguyễn Phan Minh Hiếu

Bộ 30 mẫu dữ liệu kiểm thử được phân bổ đều cho 4 nhóm lĩnh vực nghiệp vụ (24 ảnh hợp lệ) và 1 nhóm ảnh lạc đề/spam (6 ảnh) để kiểm chứng form gửi phản ánh (`[T2.3]`), so sánh ảnh trước–sau (`[T5.4]`), và độ chính xác AI quét ảnh (`[T7.1]`, `[T7.5]`).

| STT | Mã mẫu | Nhóm lĩnh vực kỳ vọng | Mô tả tình huống ảnh hiện trường | Kỳ vọng AI gắn cờ | Mục đích kiểm thử |
|---|---|---|---|---|---|
| 01 | `IMG-01` | Điện / Nước (`ELECTRIC_WATER`) | Cột đèn đường tắt hoàn toàn lúc 20h tại hẻm 15 Lê Lợi | Không | Gợi ý đúng lĩnh vực + Mức `HIGH` |
| 02 | `IMG-02` | Điện / Nước | Đường ống cấp nước vỉa hè vỡ phun nước ra lòng đường | Không | Gợi ý đúng + Mức `CRITICAL` |
| 03 | `IMG-03` | Điện / Nước | Tủ điện hạ thế mở nắp hở dây đồng gần trường tiểu học | Không | Kiểm tra ưu tiên gần trường học |
| 04 | `IMG-04` | Điện / Nước | Đèn tín hiệu giao thông chập chờn nháy vàng liên tục | Không | Phân biệt Điện/Nước vs Giao thông |
| 05 | `IMG-05` | Điện / Nước | Nắp hộp đồng hồ nước vỡ, nước rò rỉ ngập vỉa hè | Không | Test ảnh trước xử lý |
| 06 | `IMG-06` | Điện / Nước | Ảnh sau xử lý: cột đèn LED mới sáng đều (GPS cách 15m) | Không | Test nghiệm thu GPS <= 100m |
| 07 | `IMG-07` | Vệ sinh môi trường (`SANITATION`) | Điểm tập kết rác tự phát chất đống góc đường Pasteur | Không | Gợi ý đúng `SANITATION` |
| 08 | `IMG-08` | Vệ sinh môi trường | Cống thoát nước nghẹt rác gây mùi hôi sau mưa lớn | Không | Test xu hướng mùa mưa |
| 09 | `IMG-09` | Vệ sinh môi trường | Thùng rác công cộng vỡ nắp tràn rác ra vỉa hè | Không | Test gộp phản ánh trùng gần nhau |
| 10 | `IMG-10` | Vệ sinh môi trường | Nhánh cây xanh gãy chắn một phần lối đi bộ | Không | Test giao đúng cán bộ Vệ sinh |
| 11 | `IMG-11` | Vệ sinh môi trường | Xà bần xây dựng đổ trộm ban đêm ven công viên | Không | Test mức ưu tiên `MEDIUM` |
| 12 | `IMG-12` | Vệ sinh môi trường | Ảnh sau xử lý: mặt đường sạch sẽ sau thu gom rác | Không | So sánh ảnh trước–sau ở GSV |
| 13 | `IMG-13` | Giao thông / Hạ tầng (`TRAFFIC`) | Ổ gà sâu 15cm đọng nước giữa làn xe máy đường Lê Lợi | Không | Luồng chính Mốc 1 & E2E |
| 14 | `IMG-14` | Giao thông / Hạ tầng | Mất nắp hố ga trên vỉa hè gần bệnh viện | Không | Mức `CRITICAL` + ưu tiên cao nhất |
| 15 | `IMG-15` | Giao thông / Hạ tầng | Vỉa hè gạch lát bong tróc, sụt lún cục bộ | Không | Test SLA 5 ngày của Giao thông |
| 16 | `IMG-16` | Giao thông / Hạ tầng | Biển báo cấm rẽ bị cong vênh khó quan sát | Không | Test bộ lọc danh sách & bản đồ |
| 17 | `IMG-17` | Giao thông / Hạ tầng | Vạch kẻ đường dành cho người đi bộ bị mờ hoàn toàn | Không | Test đa ảnh trên 1 phản ánh |
| 18 | `IMG-18` | Giao thông / Hạ tầng | Ảnh sau xử lý: mặt đường đã thảm nhựa phẳng (GPS cách 20m) | Không | Test Giám sát viên duyệt đạt |
| 19 | `IMG-19` | Trật tự / An ninh (`PUBLIC_ORDER`) | Quán nhậu mở loa kéo karaoke quá 22h gây mất trật tự | Không | Tự bật chế độ ẩn danh `[T6.4]` |
| 20 | `IMG-20` | Trật tự / An ninh | Lấn chiếm hoàn toàn vỉa hè để bàn ghế kinh doanh | Không | Kiểm tra ẩn khỏi bản đồ công khai |
| 21 | `IMG-21` | Trật tự / An ninh | Đỗ xe trái phép chắn lối ra vào hẻm dân cư | Không | Kiểm tra ma trận quyền 403 |
| 22 | `IMG-22` | Trật tự / An ninh | Tập tụ gây ồn ào ban đêm khu vực công viên | Không | Kiểm tra Super Admin xem danh tính |
| 23 | `IMG-23` | Trật tự / An ninh | Bảng hiệu đặt lấn ra lòng đường che khuất tầm nhìn | Không | Kiểm tra không lộ ở `/analytics/public` |
| 24 | `IMG-24` | Trật tự / An ninh | Ảnh sau xử lý: vỉa hè đã được trả lại thông thoáng | Không | Kiểm tra đóng phản ánh nhạy cảm |
| 25 | `IMG-25` | Ảnh spam / quảng cáo | Tờ rơi quảng cáo cho vay trả góp chụp cận cảnh | **Có (Flagged)** | Kiểm tra AI gắn cờ + Tổ trưởng Từ chối Spam |
| 26 | `IMG-26` | Ảnh spam / quảng cáo | Banner khuyến mãi bán hàng online không liên quan đô thị | **Có (Flagged)** | Kiểm tra nút `KEEP_FLAGGED` vs `REJECT` |
| 27 | `IMG-27` | Ảnh lạc đề | Ảnh chụp màn hình trò chơi điện tử | **Có (Flagged)** | Kiểm tra lọc ảnh lạc đề |
| 28 | `IMG-28` | Ảnh lạc đề | Ảnh selfie cá nhân trong nhà không có hiện trường | **Có (Flagged)** | Kiểm tra cảnh báo trên màn hình Tổ trưởng |
| 29 | `IMG-29` | Ảnh trùng hash | Ảnh giống hệt `IMG-13` gửi lặp lại trong 24h | **Có (Duplicate)** | Kiểm tra chống gửi lặp / trùng hash |
| 30 | `IMG-30` | Ảnh mờ / tối | Ảnh đen toàn bộ không nhận diện được sự cố | **Có (Flagged)** | Kiểm tra Tổ trưởng bấm "Trả bổ sung" |

> **Lưu ý triển khai:** 6 ảnh minh họa SVG tích hợp sẵn trong `backend/src/db.ts` (`SAMPLE_IMAGES`) và ảnh demo nhanh trong `SubmitReportModal.tsx`/`ReportDetailModal.tsx` đảm bảo hệ thống chạy offline 100% không phụ thuộc CDN ngoài khi demo bảo vệ.
