# Đưa AgriChain lên mạng công khai (Sepolia + Pinata + tên miền)

Chỉ dùng **mạng thử nghiệm Sepolia** và **ví thử nghiệm tạo riêng cho việc này**. Không dùng ví chứa tiền thật, không dùng mainnet.
Phần này chưa từng được chạy thật (cần tài khoản của bạn), nên coi đây là quy trình đã chuẩn bị, chưa phải đã kiểm chứng.

## 0. Diễn tập không tốn gì (đã chạy, qua)

`npm run rehearse-public` (`scripts/rehearse-public.mjs`) dựng một chain cục bộ báo chainId 11155111 (id của Sepolia) trong thư mục tạm, dùng ví thử nghiệm công khai của Hardhat, rồi chạy đúng các lệnh của quy trình dưới đây: `preflight-public.cjs` (READY, và từ chối chain sai), `hardhat run scripts/deploy.js --network sepolia`, `next build` với biến môi trường chế độ công khai, đọc lô qua RPC và cổng IPFS, nhãn `Sepolia · Pinata`, địa chỉ QR công khai, không tự thêm mạng Hardhat khi sai mạng. 12/12 qua. **Chưa kiểm chứng** vì cần tài khoản thật: RPC Sepolia thật, ETH thử từ faucet thật, và việc trình duyệt tải hồ sơ lên `api.pinata.cloud` bằng JWT thật.

## 1. Chuẩn bị (bạn làm, mất khoảng 15 phút)

1. **Ví thử nghiệm.** Trong MetaMask tạo 5 tài khoản mới (không dùng ví đang có tiền):
   - 1 tài khoản **triển khai** (sẽ thành quản trị viên, không nằm trong 4 vai trò).
   - 4 tài khoản vai trò: Kiểm định, Nông trại, Vận chuyển, Cửa hàng.
2. **ETH thử.** Xin Sepolia ETH miễn phí từ một faucet cho tài khoản triển khai (cần khoảng 0,02 ETH) và một ít cho 4 tài khoản vai trò (đủ trả gas).
3. **RPC Sepolia.** Lấy một địa chỉ RPC miễn phí (ví dụ từ Alchemy, Infura hoặc `https://ethereum-sepolia-rpc.publicnode.com`).
4. **Pinata.** Tạo tài khoản miễn phí, tạo khóa API có quyền `pinFileToIPFS`, lấy **JWT**. JWT chỉ nhập vào trình duyệt lúc đăng ký lô, không lưu vào mã nguồn.
5. **Tên miền.** Tạo tài khoản miễn phí trên Vercel, Render hoặc Railway (đều cấp địa chỉ `*.vercel.app`, `*.onrender.com`...). `pages.dev` của Cloudflare chỉ phục vụ trang tĩnh, không chạy được máy chủ Next.js của dự án này.

## 2. Kiểm tra trước khi triển khai (không gửi giao dịch nào)

Đặt biến trong cửa sổ PowerShell của chính bạn (đừng dán vào tệp hay chat):

```powershell
$env:RPC_URL='https://ethereum-sepolia-rpc.publicnode.com'
$env:DEPLOY_KEY='0x<khóa riêng của tài khoản triển khai thử nghiệm>'
$env:INSPECTOR='0x...'; $env:PRODUCER='0x...'; $env:CARRIER='0x...'; $env:RETAILER='0x...'
$env:PINATA_JWT='<jwt>'
node scripts/preflight-public.cjs
```

Script chỉ đọc: kiểm tra đúng mạng 11155111, số dư, địa chỉ khác nhau, khóa Pinata. Phải ra `READY`.

## 3. Triển khai hợp đồng

```powershell
npx hardhat compile
npx hardhat run scripts/deploy.js --network sepolia
```

Lệnh ghi địa chỉ hợp đồng vào `deployment.json`. Mở địa chỉ trên `https://sepolia.etherscan.io` để xem.

## 4. Chạy máy chủ công khai

Cấu hình trên nền tảng bạn chọn (biến môi trường, không đưa vào mã):

| Biến | Giá trị |
|---|---|
| `RPC_URL` | địa chỉ RPC Sepolia |
| `AGRI_STORAGE` | `pinata` (không đặt `kubo`) |
| `NEXT_PUBLIC_AGRI_STORAGE` | `pinata` |
| `NEXT_PUBLIC_QR_ORIGIN` | địa chỉ công khai của site, ví dụ `https://agrichain.vercel.app` |
| `START_BLOCK` | số khối của giao dịch triển khai |

Lệnh build là `npm run build`, lệnh chạy là `npm start`. Bản triển khai phải là bản build sau khi `deployment.json` đã có địa chỉ Sepolia.

## 5. Các điểm chưa được kiểm chứng (cần thử và sửa nếu lỗi)

- Đường Pinata (tải hồ sơ lên bằng JWT trong trình duyệt, đọc lại qua cổng `gateway.pinata.cloud`) mới được kiểm thử bằng mô phỏng, chưa chạy với tài khoản thật. Cổng IPFS công khai có thể chậm hoặc giới hạn tốc độ.
- Chưa đo độ trễ và giới hạn tốc độ của RPC công khai khi đọc lịch sử sự kiện (mỗi lần quét 4.000 khối).
- Giới hạn tốc độ tải tài liệu (60 yêu cầu mỗi phút theo IP, 20 theo ví) đặt trong bộ nhớ của một tiến trình, nên không đúng khi chạy nhiều bản sao.
- Nền tảng serverless có thể không cho phép chạy lệnh Kubo; vì vậy chế độ `pinata` là bắt buộc trên bản công khai.
- Cần bật HTTPS (các nền tảng trên tự bật) để MetaMask và camera quét QR hoạt động.

## 6. Mở tạm chain cục bộ ra Internet (không cần tài khoản)

1. Chạy `npm run start-all`, rồi `PUBLIC-UP.cmd` hoặc `node scripts/public-up.cjs`. Cần `cloudflared` trong `.tools/cloudflared`.
2. `scripts/public-gateway.cjs` là cổng vào duy nhất. `/rpc` chỉ cho các lệnh đọc và giao dịch đã ký, chặn `hardhat_*`, `evm_*` và `eth_sendTransaction` để người ngoài không giả danh quản trị.
3. Kiểm tra bằng `npm run public-check`.

Địa chỉ `trycloudflare.com` đổi sau mỗi lần chạy và chỉ sống khi máy đang bật. Đây vẫn là chain Hardhat với ETH giả.
