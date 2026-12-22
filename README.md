# AgriChain – Hộ chiếu điện tử cho cà phê đặc sản Đắk Lắk

Đồ án nhóm 07. Mỗi lô cà phê có một "hộ chiếu" ghi trên blockchain: hồ sơ lô và chứng nhận VietGAP/COA lưu trên IPFS, chỉ băm Keccak-256 và CID được neo lên chuỗi. Người tiêu dùng quét QR để xem hành trình mà không cần ví.

Đối chiếu từng yêu cầu, bằng chứng và hạn chế: **[ACCEPTANCE.md](ACCEPTANCE.md)**. Kịch bản thuyết trình: **[DEMO-SCRIPT.md](DEMO-SCRIPT.md)**. Chi tiết kỹ thuật: [ARCHITECTURE.md](ARCHITECTURE.md), [WEB3.md](WEB3.md), [QA.md](QA.md).

## Công nghệ

Solidity 0.8.24 (Hardhat, mạng local Chain ID 31337, có cấu hình Sepolia), Next.js 15 + React + TypeScript, ethers v6, MetaMask, IPFS (Kubo), mã QR. Chỉ dùng tài khoản thử nghiệm và mạng local. Không dùng tiền thật, không nhập khóa của ví thật.

## Chạy nhanh (Windows)

1. Nhấp đúp **START-ALL.cmd**. Script tự kiểm tra môi trường, tải Node 24 portable vào `.runtime` nếu máy chưa có, cài dependency còn thiếu, khởi tạo kho IPFS, bật Hardhat, biên dịch, triển khai hợp đồng nếu chưa có, build và bật web, rồi mở http://127.0.0.1:3000.
2. Dừng bằng **STOP-ALL.cmd**. Script chỉ dừng đúng các tiến trình do START-ALL tạo (ghi trong `.run/pids.json`).
3. Nhật ký dịch vụ nằm ở `.run/*.log`.

Cổng khác: đặt `AGRI_PORT` trước khi chạy (ví dụ `$env:AGRI_PORT='3100'`).

**Về dữ liệu:** START-ALL không triển khai lại nếu hợp đồng còn sống trên chuỗi. `hardhat node` giữ trạng thái trong bộ nhớ, nên sau khi dừng hoặc tắt máy chuỗi sẽ trống. Lần chạy sau tự triển khai bản mới và lưu `deployment.json` cũ vào `.run/deployment-*.json`. Dữ liệu IPFS trong `.agri-ipfs` vẫn còn. Muốn dữ liệu bền hãy triển khai lên testnet (Sepolia, xem WEB3.md; chưa được thử).

## Kết nối MetaMask (mạng local)

1. Chạy START-ALL. Trong MetaMask thêm mạng: RPC `http://127.0.0.1:8545`, Chain ID `31337`, ký hiệu `ETH`. Nếu quên, ứng dụng tự đề nghị thêm mạng khi bấm **Kết nối ví**.
2. Nhập các tài khoản thử nghiệm công khai của Hardhat (khóa in khi chạy `npx hardhat node`). Tuyệt đối không dùng ví thật.

| Vai trò | Tài khoản Hardhat |
|---|---|
| Admin | #0 |
| Producer (nông trại) | #1 |
| Carrier (vận chuyển) | #2 |
| Retailer (cửa hàng) | #3 |
| Inspector (kiểm định) | #4 |

3. Mở `/producer`, `/inspector`, `/carrier`, `/retailer`, `/admin` tương ứng với tài khoản đang chọn rồi bấm **Kết nối ví**. Nút hiển thị vai trò, địa chỉ, số dư và chain. Nút **Ngắt kết nối** thu hồi quyền truy cập của trang. Đổi tài khoản hoặc mạng thì trang tự tải lại.
4. Mỗi thao tác ghi hiện lần lượt: chờ xác nhận trong MetaMask, đang chờ ghi khối (kèm hash), rồi **Đã xác nhận · Block · Gas · hash**. Từ chối trong MetaMask sẽ báo "Bạn đã từ chối giao dịch".
5. Người tiêu dùng mở `/verify/<mã-lô>` hoặc quét QR, không cần ví.

## Hai chế độ

| | Demo Mode | Web3 Mode |
|---|---|---|
| Chạy | `node demo.cjs` (hoặc START-DEMO.cmd) | START-ALL.cmd |
| Dữ liệu | mẫu cục bộ, gắn nhãn Demo, không có hash giao dịch hay CID | từ chuỗi và IPFS thật |
| Ví | không | MetaMask |

Web3 Mode không tự chuyển sang dữ liệu giả khi chuỗi hoặc IPFS lỗi, mà hiển thị lỗi (API trả 503). Chạy `node scripts/mode-check.mjs` để kiểm tra sự tách biệt.

## Kiểm thử

```powershell
npx hardhat test              # 61 bài kiểm thử hợp đồng
$env:COVERAGE='1'; npx hardhat coverage   # độ phủ hợp đồng
npm run qa                    # 48 bài HTTP/demo + bộ kiểm tra mô phỏng
node scripts/smoke.cjs        # luồng đầy đủ trên chuỗi + Kubo thật (sau START-ALL)
npm run live                  # 27 ca lỗi thật + giao diện + ví + toàn bộ vòng đời
node scripts/mode-check.mjs   # Demo Mode tách khỏi Web3 Mode
npm run verify                # chuỗi kiểm tra đầy đủ, ghi evidence/run.json
```

`ui-e2e.mjs` và `ui-lifecycle.mjs` dùng một shim EIP-1193 chuyển tiếp vào tài khoản Hardhat thật, không phải MetaMask.

### Kiểm thử MetaMask thật (`npm run metamask`)

`scripts/metamask-e2e.mjs` điều khiển tiện ích MetaMask thật (bản phát hành chính thức 13.61.1) bằng Microsoft Edge chạy nền. Cần: chạy START-ALL trước, Microsoft Edge đã cài, và tiện ích đã giải nén vào `.metamask/ext` (hoặc đặt `METAMASK_EXT_DIR`). Tải `metamask-chrome-13.61.1.zip` từ trang Releases chính thức của MetaMask (github.com/MetaMask/metamask-extension/releases), kiểm tra chữ ký sigstore đi kèm (`.sigstore.json`) bằng gói npm `sigstore`, rồi giải nén vào thư mục riêng. Bản đã dùng được xác minh: chữ ký, chuỗi chứng chỉ và bản ghi minh bạch hợp lệ, danh tính là quy trình `publish-release-from-release-head.yml` của kho MetaMask/metamask-extension. Tệp đã dùng có SHA256 `8CA334C5D086F2B269C7F7F820B90CE631282D1074780127B0A06C673F3B3D1C`.

Bài kiểm thử tạo ví mới trong hồ sơ trình duyệt tạm với mật khẩu ngẫu nhiên và chọn "Remind me later", nên không đọc, nhập hay lưu cụm khôi phục hoặc khóa riêng. Admin Hardhat #0 cấp ETH thử và vai trò Producer cho ví mới. Bài thử gồm: thêm mạng 31337, kết nối, đăng ký lô và Confirm, đọc lại receipt, Reject, ví sai vai trò, Ngắt kết nối. Hồ sơ tạm bị xóa khi kết thúc.

Lưu ý khi dùng MetaMask với Hardhat Local: MetaMask giữ cache kết quả `eth_call` ở khối "latest" nên có thể trả dữ liệu cũ. Ứng dụng đã đọc vai trò tại số khối cụ thể để tránh lỗi này. Nếu MetaMask báo nonce hoặc số dư sai sau khi khởi động lại Hardhat, vào Cài đặt, Nâng cao, Xóa dữ liệu hoạt động.

Điện thoại cùng Wi-Fi: đặt `$env:AGRI_LAN='1'` rồi chạy `node scripts/local.cjs`, kiểm tra địa chỉ QR in ra. Chế độ này chia sẻ trang và dữ liệu lô với mạng LAN, chỉ dùng chứng từ giả.

## Cấu trúc

| Thư mục/tệp | Nội dung |
|---|---|
| `contracts/AgriChain.sol` | hợp đồng: vai trò, tổ chức, lô, kiểm định, bàn giao 2 bước, bảo quản, bán, thu hồi |
| `test/` | kiểm thử hợp đồng |
| `app/`, `app/_ui/`, `lib/web3.ts` | Next.js: API `/api/batches`, `/api/documents`, giao diện React/TypeScript và lớp MetaMask |
| `public/ui.js`, `demo.cjs` | Giao diện Demo Mode (tách biệt, không có ví) |
| `lib/` | kiểm tra hồ sơ, lưu trữ IPFS |
| `scripts/` | triển khai, khởi động, các bộ kiểm thử |
| `deployment.json` | địa chỉ hợp đồng, ABI, vai trò, block bắt đầu |
| `evidence/` | nhật ký, receipts, ảnh chụp từ các lần chạy thật |

## Giới hạn

Chưa kiểm toán bảo mật, chưa thử Sepolia, IPFS chạy offline (CID thật nhưng không tải được từ máy khác), hợp đồng chỉ xác nhận toàn vẹn hồ sơ chứ không xác nhận nguồn phát hành chứng từ hay ngăn sao chép QR. Xem đầy đủ trong ACCEPTANCE.md.

### Slither

Cài Python 3.12 portable vào `.pyenv` (không cài vào hệ thống), `pip install slither-analyzer solc-select`, `solc-select use 0.8.24`, rồi `slither contracts/AgriChain.sol`. Kết quả ở `evidence/slither.log`.

### Chain bền, bảo mật, gas

- `START-ALL.cmd` lưu nhật ký khối vào `.run/chain-journal.jsonl` và phát lại khi khởi động, nên lô không mất sau khi dừng rồi chạy lại. `node scripts/start-all.cjs --reset` bắt đầu chain trống. `npm run persistence` chứng minh trạng thái giống hệt sau khi dừng và chạy lại.
- `npm run security` chạy 22 kiểm tra bảo mật trên dịch vụ đang chạy. `npm run gas` đo gas từng hàm.
- CI mẫu ở `.github/workflows/ci.yml`.
- `npm run a11y` chạy axe-core (WCAG A/AA) trên các trang thật.

### Ví MetaMask của bạn trên chain cục bộ

`node scripts/local-wallets.cjs inspector=0x.. producer=0x.. carrier=0x.. retailer=0x.. fund=0x..` nạp 1.000 ETH giả (`hardhat_setBalance`, chỉ có giá trị trên chain cục bộ) và cấp vai trò cho ví của bạn. Số dư lưu ở `.run/faucet.json` và START-ALL nạp lại sau mỗi lần khởi động; vai trò là giao dịch thật nên nằm trong nhật ký chain. Không dùng cho chain 11155111.

### Bản Demo công khai (Cloudflare Workers, tĩnh)

Địa chỉ: https://agrichain.ntd-cecmat.workers.dev/ (triển khai từ `deploy-pages/`, kiểm tra bằng `scripts/pages-check.mjs`). Đã xác minh từ bên ngoài: HTTP 200, tiêu đề CSP/nosniff/X-Frame-Options đúng, hộ chiếu `#/verify/DL-2608` hiển thị. Đây là Demo Mode (dữ liệu mẫu, không ví, không blockchain), không phải bản Web3 trên Sepolia/Pinata.

### Web3 công khai tạm thời (đường hầm Cloudflare, không cần tài khoản)

1. `START-ALL.cmd` rồi `PUBLIC-UP.cmd`: mở web và chain cục bộ ra một địa chỉ `https://....trycloudflare.com` (đổi mỗi lần chạy, chỉ sống khi máy đang bật). Cần tệp `.tools\cloudflared\cloudflared.exe` (tải từ trang phát hành chính thức của Cloudflare; không kèm trong ZIP).
2. Cổng vào duy nhất là `scripts/public-gateway.cjs`: `/rpc` chỉ chuyển các lệnh ví và đọc (`eth_*`), chặn `hardhat_*`, `evm_*` và `eth_sendTransaction` để người ngoài không giả danh quản trị viên; phần còn lại chuyển cho web.
3. Người xem chỉ cần mở `/verify/<mã lô>`. Muốn ký giao dịch thì nút Kết nối ví tự yêu cầu MetaMask thêm mạng chainId 31337 với RPC công khai, và ví phải được cấp vai trò (`scripts/local-wallets.cjs`).
4. Kiểm tra: `npm run public-check` (10 kiểm tra qua địa chỉ công khai: chặn lệnh nguy hiểm, tải hồ sơ, giao dịch ký gửi qua RPC công khai, đọc lại, hộ chiếu, QR).

**Phạm vi trung thực:** đây là chain Hardhat cục bộ với ETH giả, được mở ra Internet cho mục đích demo báo cáo. Không phải Sepolia hay mainnet.
