# AgriChain • Chạy DApp trên Windows

## Lần đầu

1. Cài Node.js 24.24 kèm npm từ https://nodejs.org/ nếu chưa có. Kiểm tra bằng node -v và npm.cmd -v. Cần Internet để tải các gói npm và binary Kubo. Đóng demo cũ đang dùng cổng 3000 và node Hardhat cũ ở 8545.
2. Nhấp START-WEB3.cmd trong thư mục giải nén. Script chạy npm install, khởi tạo kho IPFS riêng .agri-ipfs, chạy test Solidity, tạo Hardhat mới trên 127.0.0.1, triển khai hợp đồng, build Next.js và chạy kiểm thử HTTP với bốn vai trò nghiệp vụ và một ví quản trị. Khi có lỗi, xem dòng lỗi đầu tiên trong cửa sổ. Nếu Kubo không tìm thấy binary, đặt KUBO_BIN đến ipfs.exe đã cài từ IPFS.
3. Chỉ khi có dòng PASS Hardhat + Next HTTP + Kubo + recall mới xem như kiểm tra tích hợp tự động đã qua. Mở http://127.0.0.1:3000 trên máy chủ. Để nguyên terminal, Ctrl+C để dừng. Lần sau có thể dùng npm.cmd run local. Hardhat tạo chuỗi mới mỗi lần chạy và ghi lại deployment.json. Kho IPFS cục bộ vẫn giữ file.
4. Các lô có đuôi WAIT chờ duyệt, READY sẵn sàng bán, LOCK vi phạm độ ẩm, SALE đã bán rồi thu hồi. Chứng từ mẫu chỉ là PDF có nhãn DEMO. Các giao dịch mẫu do tài khoản thử nghiệm Hardhat ký, không dùng MetaMask.

## Thử MetaMask thủ công

Tạo hồ sơ trình duyệt và ví riêng để thử nghiệm. Chỉ dùng tài khoản Hardhat thử nghiệm #0–#4 từ terminal, không dùng ví thật. Trong MetaMask thêm mạng http://127.0.0.1:8545, chain ID 31337, ký hiệu ETH. Tài khoản Hardhat có khóa công khai trong tài liệu phát triển, tuyệt đối không nạp tài sản thật. Sau khi khởi động lại chuỗi có thể cần xóa lịch sử giao dịch của tài khoản thử nghiệm trong MetaMask nếu nonce cũ còn lưu.

- #1 Nông trại → Kết nối ví → tạo lô với PDF/PNG/JPEG mẫu dưới 2 MB và tọa độ thập phân. Xác nhận giao dịch trong ví.
- #4 Kiểm định → chọn lô → đối chiếu hash, tải chứng từ, duyệt. Tạo một lô riêng để thử từ chối.
- #1 Gửi cho nhà xe bằng mã mới dài và ngẫu nhiên. Thử hủy và khởi tạo lại. #2 nhận bằng đúng mã, ghi 21°C, RH 60%, hạt 11%. Thử RH 65,1% trên một lô khác để thấy lệnh khóa.
- #2 chuyển cho #3 bằng mã khác. #3 xác nhận, in QR, bán. Mã đã nhập khi xác nhận sẽ xuất hiện trong dữ liệu giao dịch, không dùng lại.
- Mở /verify/MÃ-LÔ ở trình duyệt không có ví. #4 hoặc #1 thu hồi và ghi lý do. Kiểm tra cảnh báo đỏ, lý do, mã giao dịch sau tối đa một chu kỳ tải 15 giây cộng thời gian phản hồi.
- Để thử điện thoại cùng Wi-Fi riêng, trước khi chạy gõ trong PowerShell `$env:AGRI_LAN='1'` rồi `npm.cmd run local`. Kiểm tra IP in ở dòng QR origin đúng card mạng. Chế độ này chia sẻ trang và dữ liệu lô với mạng LAN. Chỉ dùng chứng từ giả. Đăng ký lô trên PC tại http://127.0.0.1:3000. Mặc định QR chỉ dùng trên PC.

## Lưu trữ và kiểm thử

Kubo hoạt động offline, lưu JSON gồm chứng từ base64 và metadata, tạo CID và pin cục bộ. DApp đối chiếu Keccak-256 khi đọc. Mất máy chủ thì điện thoại không tra cứu được. Muốn dùng Pinata, chạy quy trình thủ công cuối tài liệu này với AGRI_STORAGE và NEXT_PUBLIC_AGRI_STORAGE không đặt, triển khai lại rồi dùng npm run dev. Không trộn lô giữa hai chế độ. Chỉ tải lên Pinata tài liệu được phép công khai.

Đã kiểm tra bằng Node 24.22.3 trên Windows: node scripts/check.mjs (API demo), node scripts/integration.mjs (đọc RPC/IPFS mô phỏng), node scripts/wallet-check.mjs (ví, hợp đồng và Kubo mô phỏng). Chưa thực hiện npm install, Hardhat, build Next, Kubo thật, MetaMask thật và quét QR qua điện thoại trong môi trường xây dựng. Bộ thử mô phỏng sử dụng Keccak-256 của Node 24.22.3. Các bước này độc lập với bộ test chạy bằng START-WEB3.cmd.

Giới hạn: hợp đồng xác nhận sự toàn vẹn của hồ sơ được ghi, không xác nhận nguồn phát hành chứng từ hay ngăn sao chép QR. Chỉ số môi trường do người dùng nhập. Dữ liệu localStorage bị chỉnh chỉ ảnh hưởng trình duyệt đang kiểm tra. Mỗi vai trò có một ví nhận mặc định trên giao diện. Dùng cho đồ án, chưa kiểm toán cho sản xuất.

## Quản trị và triển khai thủ công

#0 quản trị cố định. Tab Quản trị liên kết ví mới với tên tổ chức và vai trò. Một tổ chức có thể có nhiều ví. Có thể thu hồi quyền, sau đó chỉ cấp lại đúng vai trò và tên cũ. Nếu khóa ví đang giữ lô, cần cấp lại đúng quyền để tiếp tục hoặc nhờ kiểm định thu hồi sản phẩm. Chưa có thay thế ví mất khóa. Không có tài khoản quản trị thứ hai.

Khi dùng Pinata thay Kubo trên localhost, mở PowerShell mới chưa đặt biến lưu trữ. Chạy npm.cmd install, npm.cmd test rồi npm.cmd run chain. Trong terminal khác cùng thư mục chạy npm.cmd run deploy, sau đó npm.cmd run dev. Chọn http://127.0.0.1:3000. Chỉ nhập JWT Pinata thử nghiệm ngắn hạn vào hộp thoại nếu đồng ý công khai chứng từ mẫu. API kiểm tra dữ liệu chỉ cho POST từ loopback. Không đặt JWT vào biến NEXT_PUBLIC. Kubo và Pinata cần cấu hình thống nhất ở cả máy chủ và bản build.

Để triển khai thử Sepolia, cung cấp RPC_URL, INSPECTOR, PRODUCER, CARRIER, RETAILER và DEPLOY_KEY trong môi trường shell của riêng lệnh triển khai. Chỉ sử dụng ví tạo cho testnet và ETH thử nghiệm. Không dùng khóa của tài khoản thật. Chạy npx hardhat run scripts/deploy.js --network sepolia. Sau đó loại DEPLOY_KEY khỏi môi trường, giữ RPC_URL, dùng chế độ Pinata, chạy npm run build rồi npx next start -H 127.0.0.1. Mạng MetaMask phải là 11155111. Cần triển khai mới sau khi đổi hợp đồng. Không dùng deployment.json của phiên bản trước. Chưa thử Sepolia.

Không kèm lockfile do registry chặn cài. Sau lần npm install thành công cần lưu package-lock.json và dùng npm ci cho những lần tái tạo. Biến mẫu trong .env.example cần đặt trong shell cho script Node, không tự nạp từ file.

## Cập nhật quản trị và kiểm chứng
Trước khi cấp ví cho một đối tác mới, #0 chọn Quản trị → Tạo tổ chức. Tên là định danh duy nhất, phân biệt hoa thường. Cấp nhiều ví vào cùng một tổ chức. Tạm khóa tổ chức sẽ vô hiệu hóa quyền của tất cả thành viên. Kích hoạt lại không phục hồi các ví đã bị thu hồi riêng. Tổ chức AgriChain dành riêng cho admin. Hợp đồng mới yêu cầu triển khai lại. Tài khoản #5 là ví vận tải bổ sung trong kịch bản tự động.

Smoke test nay tạo 8 lô theo hậu tố SALE (thu hồi sau bán), LOCK, READY, WAIT, REJECT, TRANSIT, SOLD và APPROVED. Chỉ xem kết quả nếu smoke test thực sự hoàn tất. Sau VERIFY.cmd cần chạy START-WEB3.cmd để trình diễn bằng một chuỗi mới.
