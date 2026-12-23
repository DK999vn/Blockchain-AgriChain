# Kịch bản trình diễn (khoảng 8 phút)

**Chuẩn bị:** chạy `START-ALL.cmd` hoặc `npm run start-all`, mở MetaMask đã nhập năm tài khoản Hardhat #0–#4. Chỉ dùng chứng từ giả như `public/DEMO.pdf`.

| Phút | Thao tác | Điểm cần nói |
|---|---|---|
| 0–1 | Nêu vấn đề: chứng nhận PDF dễ sửa, hàng hỏng vẫn được bán | Hộ chiếu gắn trạng thái với mã băm trên chuỗi |
| 1–2 | Quản trị (#0) mở `/admin`, xem tổ chức, ví và cảm biến | Chỉ quản trị cấp quyền. Ví khác bị hợp đồng từ chối |
| 2–3 | Nông trại (#1) đăng ký `DEMO-01` kèm PDF, ký tải lên rồi Confirm | Hồ sơ lên IPFS, chuỗi giữ mã băm và CID. Màn hình hiện khối, gas, hash |
| 3–3:30 | Đăng ký lô khác rồi bấm Reject | Báo "Bạn đã từ chối giao dịch", chuỗi không có lô |
| 3:30–4 | Kiểm định (#4) đối chiếu mã băm rồi duyệt | Lô chưa duyệt không thể bàn giao |
| 4–5 | Nông trại giao bằng mã, vận chuyển (#2) nhập sai rồi nhập đúng | Mã sai không đổi người giữ, mã chỉ dùng một lần |
| 5–6 | Vận chuyển ghi 21 °C, RH 60 %, hạt 11 %, giao cho cửa hàng (#3) | Chưa đo thì chưa được giao. Lô khác ghi RH 65,1 % sẽ bị khóa |
| 6–7 | Cửa hàng nhận, đo lại, bán. Mở `/verify/DEMO-01` ở cửa sổ ẩn danh | Người mua không cần ví |
| 7–8 | Kiểm định thu hồi kèm lý do, tải lại hộ chiếu | Cảnh báo đỏ kèm lý do, lịch sử vẫn còn |

**Phần thêm nếu còn thời gian:** số đo có chữ ký. Chạy `npm run sensor -- new`, đăng ký địa chỉ ở `/admin`, tạo số đo bằng `npm run sensor -- <mã lô> 21 60 11` rồi dán vào trang vận chuyển. Hộ chiếu ghi "Cảm biến ký" thay cho "Tự khai".

**Dự phòng:** nếu ví hoặc mạng trục trặc, chạy Demo Mode (`npm run build:demo`, `npm run demo`) và nói rõ đó là mô phỏng. Dữ liệu mẫu gồm DL-2601 đã bán, 2602 đã giao, 2603 vi phạm bảo quản, 2604 đang chuyển, 2605 chờ duyệt, 2606 bị từ chối, 2607 đã duyệt, 2608 đã thu hồi.

**Nói đúng phạm vi:** kịch bản này chạy trên chain Hardhat cục bộ. Bản chạy trên Sepolia ở [sepolia-run.json](evidence/sepolia-run.json).
