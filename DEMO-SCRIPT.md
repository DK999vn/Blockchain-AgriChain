# Kịch bản demo thuyết trình AgriChain (khoảng 8 phút)

Chuẩn bị: chạy `START-ALL.cmd`, mở MetaMask đã thêm mạng Hardhat Local (RPC `http://127.0.0.1:8545`, Chain ID 31337) và nhập sẵn 5 tài khoản thử nghiệm của Hardhat: #0 Admin, #1 Producer, #2 Carrier, #3 Retailer, #4 Inspector. Không dùng ví thật.

1. **Vấn đề (1 phút):** chứng nhận PDF dễ sửa, hàng hỏng vẫn bị bán, QR giả. Nêu ý tưởng "hộ chiếu cà phê".
2. **Admin (#0):** vào Quản trị, cho thấy các tổ chức và quyền. Chỉ Admin cấp quyền; thử dùng tài khoản khác sẽ bị contract từ chối (`Unauthorized`).
3. **Producer (#1):** Kết nối MetaMask (hiện địa chỉ, số dư, chain 31337). Đăng ký lô `DEMO-01` cùng file PDF. Giải thích: file lên IPFS lấy CID, chỉ băm Keccak256 và CID lên chain. Bấm Confirm trong MetaMask. Màn hình hiện Đang chờ khối rồi Đã xác nhận kèm block, gas và hash.
4. **Từ chối giao dịch:** đăng ký lô khác rồi bấm Reject trong MetaMask. Ứng dụng báo "Bạn đã từ chối giao dịch" và chain không có lô đó.
5. **Inspector (#4):** đối chiếu Hash Match rồi Duyệt. Cho thấy lô chưa duyệt không thể bàn giao.
6. **Bàn giao 2 bước:** Producer nhập mã, Carrier (#2) nhập đúng mã để nhận. Thử mã sai và bị từ chối.
7. **Tự khóa:** Carrier đo 21 °C, 62 % RH, 11,5 % hạt thì hợp lệ. Với một lô khác nhập 65,1 % RH thì trạng thái Compromised, khóa mọi bàn giao và bán.
8. **Retailer (#3):** nhận hàng, đo, bán.
9. **Consumer:** quét QR hoặc mở `/verify/DEMO-01` trên cửa sổ ẩn danh, không có ví. Xem hành trình, chứng từ, trạng thái xác thực.
10. **Thu hồi:** Inspector thu hồi với lý do. Tải lại trang `/verify/DEMO-01` thấy cảnh báo đỏ RECALLED kèm lý do và txHash.
11. **Chống sửa dữ liệu:** trong console sửa `localStorage` của lô, trang báo không khớp. Nêu rằng đó là cơ chế phát hiện sửa dữ liệu off-chain.
12. **Kết:** Hardhat Local chỉ là bản thử; có thể triển khai Sepolia bằng cùng contract (chưa thử). Nêu rõ giới hạn trong `ACCEPTANCE.md`.
