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
 UI->>API: GET thử thách một lần
 API-->>UI: Nonce và hạn dùng
 UI->>UI: MetaMask ký yêu cầu tải lên
 UI->>API: Hồ sơ, chứng từ và chữ ký
 API->>E: Ví ký có vai trò Nông trại?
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

Luồng trên dùng Kubo. Với Pinata, trình duyệt gửi trực tiếp sau khi API kiểm tra hồ sơ. Không có cơ sở dữ liệu: chuỗi là nguồn trạng thái, IPFS giữ hồ sơ. `schema.sql` chỉ là đề xuất mô hình đọc. Demo Mode dùng tệp JSON riêng.

## API

- `GET /api/batches`: danh sách lô. `?id=` lấy một lô kèm chứng từ. `?summary=1` trả `rows`, `members`, `permissions`, `devices`, `administrator`, `pendingAdmin` và `block` từ cùng một lượt đọc. `?directory=1` trả ví và nhật ký phân quyền. `offset` và `limit` để phân trang. Mất chuỗi hoặc hợp đồng thì trả 503.
- Máy chủ giữ chỉ mục sự kiện trong bộ nhớ và chỉ đọc các khối mới, mỗi lần tối đa 4.000 khối. Chain bị tua ngược thì chỉ mục được dựng lại.
- `GET /api/documents`: nonce dùng một lần và thời hạn.
- `POST /api/documents`: hồ sơ, chứng từ dạng data URL và chữ ký EIP-191. Máy chủ kiểm tra chữ ký, vai trò Nông trại trên chuỗi, trường dữ liệu, chữ ký tệp PDF/PNG/JPEG và kích thước. Trả mã băm và CID. Mã lỗi: 401 chữ ký, 403 sai origin hoặc vai trò, 413 quá lớn, 422 hồ sơ sai, 429 quá tần suất, 503 IPFS lỗi.

## Hợp đồng

**Vai trò:** None, Inspector, Producer, Carrier, Retailer, Admin. Mỗi ví thuộc một tổ chức. `role()` trả None khi tổ chức bị khóa. Ví bị thu hồi chỉ được cấp lại đúng vai trò và tổ chức cũ.

**Trạng thái:**

```mermaid
stateDiagram-v2
 [*] --> Pending: register
 Pending --> Approved: approveQuality
 Pending --> Rejected: rejectQuality
 Approved --> Approved: bàn giao, số đo đạt
 Approved --> Compromised: số đo vượt ngưỡng
 Approved --> Sold: sell
 Pending --> Recalled: recallBatch
 Approved --> Recalled: recallBatch
 Rejected --> Recalled: recallBatch
 Compromised --> Recalled: recallBatch
 Sold --> Recalled: recallBatch
```

- `register` lưu CID, mã băm hồ sơ và `Proof` (gram, ngày thu hoạch, tọa độ nhân một triệu, mã băm chứng từ).
- `approveQuality` đòi kiểm định gửi lại đúng mã băm. Hợp đồng không tự đọc được IPFS.
- `initiateHandover` ghi mã băm của mã bàn giao và đốt mã đó. `confirmHandover` kiểm tra người nhận, mã và vai trò hai bên, rồi đòi phép đo mới.
- `measure` nhận số đo tự khai, đơn vị phần mười. `measureSigned` nhận số đo do cảm biến đã đăng ký ký theo EIP-712, tuổi tối đa một giờ, mỗi số đo một lần.
- `sell` đòi cửa hàng đang giữ lô, không chờ giao và đã đo.
- `proposeAdmin` rồi `acceptAdmin` chuyển quyền quản trị. Quản trị cũ mất quyền.
- Lỗi dùng custom error. Giao diện dịch từng lỗi sang tiếng Việt trong `lib/errors.ts`.

Lệnh Kubo trong một tiến trình được xếp hàng để không tranh khóa kho. Không chạy nhiều máy chủ trên cùng kho `.agri-ipfs`.
