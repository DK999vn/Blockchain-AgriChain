# Đưa AgriChain lên mạng công khai (Sepolia + Pinata + tên miền)

Chỉ dùng **mạng thử nghiệm Sepolia** và **ví thử nghiệm tạo riêng cho việc này**. Không dùng ví chứa tiền thật, không dùng mainnet.
Quy trình mới được diễn tập bằng chain giả lập, chưa chạy trên Sepolia thật.

## 1. Chuẩn bị (khoảng 15 phút, bạn tự làm)

1. **MetaMask:** tạo 5 tài khoản mới, chỉ dùng cho thử nghiệm: quản trị, kiểm định, nông trại, vận chuyển, cửa hàng.
2. **ETH thử:** xin khoảng 0,05 Sepolia ETH cho tài khoản quản trị, ví dụ ở https://sepolia-faucet.pk910.de. Bốn tài khoản còn lại được chia ở bước 3.
3. **Pinata:** tạo tài khoản miễn phí, tạo khóa API có quyền ghi tệp (Files: Write), chép ô **JWT**.

## 2. Chạy công cụ

Windows: nhấp đúp `SEPOLIA.cmd`. Máy khác: `npm ci` rồi `npm run sepolia`.

Cửa sổ lệnh hỏi JWT của Pinata. Dán vào rồi bấm Enter, chữ không hiện ra. JWT nằm trong `.env.sepolia` trên máy bạn, git bỏ qua tệp này. Sau đó trang http://localhost:3700 tự mở.

## 3. Làm theo trang triển khai

1. **Kết nối MetaMask** và chọn cả 5 tài khoản.
2. **Chọn vai trò** cho từng tài khoản.
3. **Triển khai** từ tài khoản quản trị, xác nhận trong MetaMask.
4. **Chia ETH** cho 4 tài khoản vai trò, mỗi lần một xác nhận.
5. **Mở ứng dụng** ở http://localhost:3000 khi trang báo xong.

Công cụ không hỏi khóa riêng hay cụm từ khôi phục. Nó đọc lại giao dịch triển khai từ Sepolia, so mã hợp đồng với mã nguồn trong máy rồi mới ghi `deployment.sepolia.json`. Lần sau chạy lại là mở luôn ứng dụng. Thêm `-- --new` để triển khai hợp đồng mới, `-- --lan` để điện thoại cùng Wi-Fi quét được QR. Quay về mạng cục bộ bằng `npm run start-all`.

Xác minh mã nguồn trên Etherscan: chọn "Solidity (Standard-Json-Input)", trình biên dịch 0.8.24, tải lên `.run/etherscan-input.json`. Tham số khởi tạo nằm ở `constructorArguments` trong `deployment.sepolia.json`.

`npm run rehearse-sepolia` diễn tập toàn bộ các bước trên với chain, ví và Pinata giả lập. `npm run rehearse-public` diễn tập đường triển khai bằng lệnh Hardhat.

## 4. Chạy máy chủ công khai

Cấu hình trên nền tảng bạn chọn (biến môi trường, không đưa vào mã):

| Biến | Giá trị |
|---|---|
| `RPC_URL` | địa chỉ RPC Sepolia |
| `AGRI_STORAGE` | `pinata` (không đặt `kubo`) |
| `NEXT_PUBLIC_AGRI_STORAGE` | `pinata` |
| `NEXT_PUBLIC_QR_ORIGIN` | địa chỉ công khai của site, ví dụ `https://agrichain.vercel.app` |
| `PINATA_JWT` | JWT của Pinata, chỉ máy chủ đọc |
| `START_BLOCK` | số khối của giao dịch triển khai |

Lệnh build là `npm run build`, lệnh chạy là `npm start`. Bản triển khai phải là bản build sau khi `deployment.json` đã có địa chỉ Sepolia.

## 5. Các điểm chưa được kiểm chứng (cần thử và sửa nếu lỗi)

- Đường Pinata (máy chủ tải hồ sơ lên, đọc lại qua cổng IPFS công khai) mới được kiểm thử bằng mô phỏng, chưa chạy với tài khoản thật. Cổng IPFS công khai có thể chậm hoặc giới hạn tốc độ.
- Chưa đo độ trễ và giới hạn tốc độ của RPC công khai khi đọc lịch sử sự kiện (mỗi lần quét 4.000 khối).
- Giới hạn tốc độ tải tài liệu (60 yêu cầu mỗi phút theo IP, 20 theo ví) đặt trong bộ nhớ của một tiến trình, nên không đúng khi chạy nhiều bản sao.
- Nền tảng serverless có thể không cho phép chạy lệnh Kubo; vì vậy chế độ `pinata` là bắt buộc trên bản công khai.
- Cần bật HTTPS (các nền tảng trên tự bật) để MetaMask và camera quét QR hoạt động.

## 6. Mở tạm chain cục bộ ra Internet (không cần tài khoản)

1. Chạy `npm run start-all`, rồi `PUBLIC-UP.cmd` hoặc `node scripts/public-up.cjs`. Cần `cloudflared` trong `.tools/cloudflared`.
2. `scripts/public-gateway.cjs` là cổng vào duy nhất. `/rpc` chỉ cho các lệnh đọc và giao dịch đã ký, chặn `hardhat_*`, `evm_*` và `eth_sendTransaction` để người ngoài không giả danh quản trị.
3. Kiểm tra bằng `npm run public-check`.

Địa chỉ `trycloudflare.com` đổi sau mỗi lần chạy và chỉ sống khi máy đang bật. Đây vẫn là chain Hardhat với ETH giả.
