# Kiến trúc và hợp đồng

## Ca sử dụng
```mermaid
flowchart TB
 Admin[Quản trị] --> RBAC(Cấp và khóa ví)
 Farmer[Nông trại] --> Create(Tạo lô)
 Inspector[Kiểm định] --> Quality(Duyệt hoặc từ chối)
 Farmer --> Recall(Thu hồi)
 Inspector --> Recall
 Farmer --> Transfer(Bàn giao)
 Carrier[Nhà xe] --> Transfer
 Carrier --> Measure(Đo bảo quản)
 Shop[Cửa hàng] --> Transfer
 Shop --> Measure
 Shop --> Sale(Bán và in QR)
 Consumer[Người mua] --> Verify(Đối chiếu hộ chiếu)
 Create --> Verify
 Quality --> Verify
 Recall --> Verify
 Sale --> Verify
```

## Trình tự xác minh
```mermaid
sequenceDiagram
 participant UI as Trình duyệt
 participant API as Next.js
 participant IP as IPFS
 participant E as EVM
 UI->>API: Hồ sơ và chứng từ mẫu
 API->>API: Kiểm tra file và trường
 API->>IP: Kubo add và pin
 IP-->>API: CID
 API-->>UI: CID và mã băm
 UI->>E: MetaMask ký register
 E-->>UI: Biên nhận
 UI->>API: GET hộ chiếu không ví
 API->>E: Đọc nhật ký và lô cùng block
 API->>IP: Đọc JSON theo CID
 API->>API: Kiểm tra Keccak và khai báo
 API-->>UI: Trạng thái và bằng chứng
```

Luồng trên dùng Kubo. Với Pinata trình duyệt gửi trực tiếp sau khi API kiểm tra. Web3 lưu hồ sơ ngoài chuỗi và dùng EVM làm nguồn trạng thái. schema.sql chỉ đề xuất mô hình đọc. Demo HTTP dùng JSON riêng, HTML dùng localStorage. Không công khai khóa. Cổng xác minh có thể hiển thị dữ liệu cá nhân nếu người tạo tải lên sai, chỉ dùng mẫu.

## API
- GET /api/batches trả danh sách. Web3 thêm ?id=DL-2602 để lấy lô kèm file, ?directory=1 để lấy ví và nhật ký phân quyền, ?summary=1 để nhận rows, members, permissions, block cùng lượt đọc. Không có lô trả mảng trống. RPC sai hoặc mất hợp đồng trả 503. Đọc theo dải 4000 block, tối đa 4 hồ sơ cùng lúc, cache 12 hồ sơ tối đa 10 giây. Tám lô mỗi trang giao diện, API vẫn quét lịch sử nên chưa phù hợp dữ liệu lớn.
- POST /api/documents chỉ Web3, application/json gồm id, farm, area, variety, weight, date, lat, lng, kind, mime và doc dạng data URL. Trả digest và cid ở Kubo, digest khi dùng Pinata. Giới hạn 30 lần/phút mỗi tiến trình, 3 triệu byte nội dung. 403 sai origin, 413 quá lớn, 422 lỗi hồ sơ, 429 quá tần suất, 503 Kubo lỗi. Chưa có xác thực ví ở endpoint tải lên, chỉ cho phép localhost.
- POST /api/batches chỉ demo, gồm role, action, id và meta, code, partner, values hoặc note tùy thao tác. GET /qr?url=... trả SVG demo. Không dùng API demo cho nghiệp vụ thật.

## Solidity
Admin bất biến, assign và revoke ghi Permission. register lưu CID, digest và Proof gồm gram, ngày UTC giây, tọa độ nhân một triệu, hash data URL. approveQuality kiểm tra digest do ví kiểm định xác nhận. Hợp đồng không thể tự đọc IPFS hay xác minh tổ chức cấp chứng nhận. rejectQuality và recallBatch bắt buộc lý do. initiateHandover khóa mã băm đã dùng và ghi Destination. confirmHandover kiểm tra người nhận, mã và đặt lại cờ đo. cancelHandover chỉ người giữ. measure dùng đơn vị phần mười, khóa khi vượt ngưỡng. sell yêu cầu ví bán lẻ đang giữ, không chờ giao, có phép đo. History ghi tác nhân và thời điểm. Mã xác nhận có thể xuất hiện công khai khi nhận, phải dùng một lần.

Admin quản lý tổ chức qua createOrg, setOrg và event Organization. Hàm role trả None khi tổ chức bị khóa. Phép gán gốc vẫn được giữ để khôi phục có kiểm soát. Ví bị revoke phải được admin cấp lại riêng. Không tự thay đổi quyền sở hữu lô sau đình chỉ. Khi phát hiện rủi ro, kiểm định đang hoạt động có thể thu hồi. Các lệnh Kubo CLI trong cùng tiến trình được đưa vào hàng đợi để tránh cạnh tranh khóa kho cục bộ. Không chạy nhiều máy chủ trên cùng kho.
