# Sơ đồ màn hình và Danh sách đường dẫn (5 vai trò) — CityEye

Tài liệu mô tả kiến trúc điều hướng (`react-router-dom`), sơ đồ màn hình cho từng vai trò và bảng đường dẫn đầy đủ trong ứng dụng Web Frontend (`frontend/`).

---

## 1. Sơ đồ luồng màn hình tổng thể

```mermaid
flowchart TD
    Root["/ Trang khởi đầu điều hướng"] --> CheckAuth{"Đã đăng nhập?"}
    CheckAuth -->|Chưa| Login["/login Đăng nhập & Demo 5 vai trò"]
    CheckAuth -->|Chưa| PublicMap["/map Bản đồ công khai"]
    Login --> Register["/register Đăng ký Người dân"]
    Login --> PublicMap

    CheckAuth -->|CITIZEN| CitizenHome["/citizen/reports Phản ánh của tôi"]
    CheckAuth -->|LEADER| LeaderHome["/leader/queue Hàng chờ Tổ trưởng"]
    CheckAuth -->|OFFICER| OfficerHome["/officer/tasks Việc được giao"]
    CheckAuth -->|SUPERVISOR| SupHome["/supervisor/monitor Giám sát toàn bộ"]
    CheckAuth -->|ADMIN| AdminHome["/admin/users Quản trị tài khoản"]

    CitizenHome --> Submit["/citizen/submit Gửi phản ánh mới"]
    CitizenHome --> Detail["/reports/:id Chi tiết & Timeline"]
    LeaderHome --> Flagged["/leader/flagged Ảnh AI gắn cờ"]
    LeaderHome --> LeaderStats["/leader/analytics Thống kê khu phố"]
    LeaderHome --> Detail
    OfficerHome --> OfficerHist["/officer/history Lịch sử đã làm"]
    OfficerHome --> Detail
    SupHome --> SupOverdue["/supervisor/sla-overdue Cảnh báo quá hạn SLA"]
    SupHome --> SupStats["/supervisor/analytics Thống kê & Xuất CSV"]
    SupHome --> Detail
    AdminHome --> AdminCat["/admin/categories Lĩnh vực & SLA"]
    AdminHome --> AdminArea["/admin/areas Khu vực"]
    AdminHome --> AdminCfg["/admin/configs Cấu hình quy tắc"]
    AdminHome --> AdminLog["/admin/audit-logs Nhật ký hệ thống"]
    AdminHome --> AdminBot["/admin/chatbot Nội dung Chatbot"]

    CitizenHome --> Profile["/profile Hồ sơ cá nhân"]
    LeaderHome --> Profile
    OfficerHome --> Profile
    SupHome --> Profile
    AdminHome --> Profile
```

---

## 2. Sơ đồ màn hình chi tiết theo 5 vai trò

### 2.1. Người dân (`CITIZEN`)
```mermaid
flowchart LR
    C1["/citizen/reports Danh sách phản ánh của tôi"] --> C2["/citizen/submit Gửi phản ánh + AI quét + GPS"]
    C1 --> C3["/reports/:id Chi tiết, Timeline, Bổ sung"]
    C3 --> C4["Chấm sao 1-5 & Đóng"]
    C3 --> C5["Mở lại kèm lý do"]
    C1 --> C6["/map Bản đồ công khai + Tôi cũng gặp"]
    C1 --> C7["/profile Hồ sơ & Đổi mật khẩu"]
```

### 2.2. Tổ trưởng khu phố (`LEADER`)
```mermaid
flowchart LR
    L1["/leader/queue Chờ xác minh khu phố"] --> L2["/reports/:id Xác minh & Giao cán bộ"]
    L1 --> L3["/leader/flagged Phản ánh AI gắn cờ"]
    L2 --> L4["Trả bổ sung / Từ chối / Gộp trùng"]
    L1 --> L5["/leader/analytics Thống kê khu phố"]
    L1 --> L6["/map Bản đồ khu vực"]
```

### 2.3. Cán bộ xử lý (`OFFICER`)
```mermaid
flowchart LR
    O1["/officer/tasks Việc được giao"] --> O2["/reports/:id Nhận việc hoặc Trả việc"]
    O2 --> O3["Cập nhật tiến độ"]
    O3 --> O4["Đính kèm ảnh sau + Kiểm tra GPS 200m"]
    O1 --> O5["/officer/history Lịch sử việc đã làm"]
```

### 2.4. Giám sát viên (`SUPERVISOR`)
```mermaid
flowchart LR
    S1["/supervisor/monitor Theo dõi toàn hệ thống"] --> S2["/supervisor/sla-overdue Quá hạn SLA & Nhắc nhở"]
    S1 --> S3["/reports/:id Kiểm tra đạt / Không đạt"]
    S1 --> S4["/reports/:id Phân công lại phản ánh Mở lại"]
    S1 --> S5["/supervisor/analytics Dashboard & Xuất CSV"]
```

### 2.5. Admin (`ADMIN`)
```mermaid
flowchart LR
    A1["/admin/users Tài khoản & Phân quyền"] --> A2["/admin/categories Lĩnh vực & SLA"]
    A2 --> A3["/admin/areas Phường / Khu phố"]
    A3 --> A4["/admin/configs Tham số & Tự đóng"]
    A4 --> A5["/admin/audit-logs Nhật ký hệ thống"]
    A5 --> A6["/admin/chatbot FAQ Chatbot"]
    A1 --> A7["/admin/analytics Thống kê toàn hệ thống"]
```

---

## 3. Danh sách đường dẫn (Routes) đầy đủ

### 3.1. Đường dẫn Công khai & Dùng chung
| Đường dẫn (URL) | Tên màn hình | Quyền truy cập | Chức năng chính |
|---|---|---|---|
| `/` | Trang khởi đầu | Tất cả | Tự động điều hướng về trang chính theo vai trò nếu đã đăng nhập, ngược lại về `/login` |
| `/login` | Đăng nhập | Công khai | Đăng nhập tài khoản + nút chuyển nhanh 5 vai trò demo |
| `/register` | Đăng ký Người dân | Công khai | Tạo tài khoản Người dân mới (hỗ trợ chế độ chờ duyệt) |
| `/map` | Bản đồ công khai | Công khai & 5 vai trò | Bản đồ Leaflet/SVG tương tác, lọc lĩnh vực/trạng thái/khu phố, bật Heatmap (ẩn nhóm nhạy cảm) |
| `/dashboard` | Bảng công việc chung | 5 vai trò | Tự động ánh xạ về workspace chính của vai trò hiện tại |
| `/reports/:id` | Chi tiết & Timeline phản ánh | 5 vai trò (theo phạm vi) | Xem ảnh trước/sau, GPS, timeline lịch sử và bảng thao tác theo đúng vai trò |
| `/profile` | Hồ sơ cá nhân | 5 vai trò | Cập nhật họ tên, SĐT, khu vực và đổi mật khẩu |
| `/blank` | Route kiểm thử khung giao diện | Công khai | Trang shell trống tối giản phục vụ kiểm tra router & kết nối khởi động |

### 3.2. Đường dẫn theo từng vai trò trong 5 vai trò
| Vai trò | Đường dẫn (URL) | Tên màn hình | Chức năng chính |
|---|---|---|---|
| **Người dân** (`CITIZEN`) | `/citizen/reports` | Phản ánh của tôi | Theo dõi danh sách phản ánh đã gửi, lọc trạng thái, mở chi tiết |
| **Người dân** (`CITIZEN`) | `/citizen/submit` | Gửi phản ánh mới | Tải ảnh, AI quét gợi ý, ghim GPS trên bản đồ, phát hiện trùng, báo ẩn danh |
| **Tổ trưởng khu phố** (`LEADER`) | `/leader/queue` | Hàng chờ xác minh | Xem phản ánh trong khu phố mình quản lý, xác minh, giao cán bộ, từ chối, gộp trùng |
| **Tổ trưởng khu phố** (`LEADER`) | `/leader/flagged` | Hàng chờ AI gắn cờ | Duyệt giữ lại hoặc loại bỏ phản ánh bị AI gắn cờ nghi spam/ảnh trùng |
| **Tổ trưởng khu phố** (`LEADER`) | `/leader/analytics` | Thống kê khu phố | Theo dõi tỷ lệ xử lý và điểm nóng trong khu phố |
| **Cán bộ xử lý** (`OFFICER`) | `/officer/tasks` | Việc được giao | Nhận việc hoặc từ chối (kèm lý do), cập nhật tiến độ, gửi ảnh sau + check GPS |
| **Cán bộ xử lý** (`OFFICER`) | `/officer/history` | Lịch sử việc đã làm | Xem các phản ánh đã hoàn thành / đã đóng do mình phụ trách |
| **Giám sát viên** (`SUPERVISOR`) | `/supervisor/monitor` | Giám sát toàn bộ | Theo dõi toàn bộ phản ánh, kiểm tra kết quả đạt/không đạt, xử lý phản ánh Mở lại |
| **Giám sát viên** (`SUPERVISOR`) | `/supervisor/sla-overdue` | Cảnh báo quá hạn SLA | Lọc riêng các phản ánh quá hạn SLA để gửi nhắc nhở đơn vị phụ trách |
| **Giám sát viên** (`SUPERVISOR`) | `/supervisor/analytics` | Dashboard & Xuất báo cáo | Biểu đồ lĩnh vực/khu phố, hiệu suất cán bộ, xuất báo cáo CSV/Excel |
| **Admin** (`ADMIN`) | `/admin/users` | Quản lý tài khoản & Quyền | Tạo, khóa/mở khóa, duyệt tài khoản, gán vai trò/khu phố/lĩnh vực |
| **Admin** (`ADMIN`) | `/admin/categories` | Quản lý lĩnh vực & SLA | Thêm/sửa/ẩn lĩnh vực, cấu hình số ngày SLA, đánh dấu nhóm nhạy cảm |
| **Admin** (`ADMIN`) | `/admin/areas` | Quản lý khu vực | Quản lý Phường, Khu phố, Tổ dân phố |
| **Admin** (`ADMIN`) | `/admin/configs` | Cấu hình quy tắc hệ thống | Cấu hình `auto_close_days`, `max_reopen_count`, giới hạn spam/ngày, bán kính GPS, chạy tự đóng |
| **Admin** (`ADMIN`) | `/admin/audit-logs` | Nhật ký hệ thống | Theo dõi lịch sử đăng nhập và thao tác quản trị |
| **Admin** (`ADMIN`) | `/admin/chatbot` | Quản lý nội dung Chatbot | Thêm/xóa bộ câu hỏi FAQ và từ khóa gợi ý |
| **Admin** (`ADMIN`) | `/admin/analytics` | Thống kê toàn hệ thống | Dashboard tổng hợp toàn hệ thống & xuất báo cáo |
