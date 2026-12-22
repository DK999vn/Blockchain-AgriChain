# AgriChain • Đánh giá trước chỉnh sửa
Nguồn chuẩn là hai tài liệu nhóm 07 và 15 giai đoạn bổ sung. Đã rà soát mã ứng dụng, hợp đồng, trình tạo HTML, script, cấu hình và lược đồ. vendor là mã QR bên thứ ba, HTML là đầu ra sinh tự động. Không có cơ sở dữ liệu SQL chạy thực tế.

| Ưu tiên | Phát hiện | Kế hoạch |
|---|---|---|
| P0 | Carrier, retailer bỏ qua đo, tái dùng mã, quyền admin gộp kiểm định | Ràng buộc contract, thử cả thành công và từ chối |
| P0 | Demo và API kiểm tra file, ngày và số không nhất quán. Demo nhận vai trò do người thử chọn | Dùng chung kiểm tra, cách ly demo khỏi Web3 |
| P1 | Không có tổ chức, ví nhận cố định, sự kiện thiếu chi tiết, lịch sử có thể hiển thị sai sau đổi quyền | Sổ tổ chức, địa chỉ nhận lựa chọn, vai trò tại thời điểm ghi |
| P1 | Đọc toàn bộ JSON và chứng từ, nhiều RPC, chưa theo dõi trạng thái ký | Phân trang, giảm tải, giới hạn API và thông báo |
| P1 | Thiếu biểu đồ, explorer, bộ lọc, camera, tải QR và bản đồ | Bổ sung trên giao diện dùng chung, kiểm thử |
| P2 | Thiếu lock, bằng chứng EVM, IPFS, responsive, kịch bản bảo vệ | Kiểm thử có phân loại, tài liệu, đóng gói |
Các test cũ chỉ kiểm tra API demo và mock. Node 24.22.3 sẵn có nhưng npm, solc và registry chưa truy cập được. Không kết luận Web3 hoạt động từ kết quả mock.
