# AgriChain – Hộ chiếu điện tử cho cà phê đặc sản Đắk Lắk

Mỗi lô cà phê có một "hộ chiếu" trên blockchain. Hồ sơ lô và chứng nhận (VietGAP, COA) nằm trên IPFS, còn hợp đồng thông minh giữ mã băm Keccak-256, CID, trạng thái và lịch sử giao nhận. Người mua quét QR để xem hành trình mà không cần ví.

| Tài liệu | Nội dung |
|---|---|
| [ARCHITECTURE.md](ARCHITECTURE.md) | Kiến trúc, API, hợp đồng, luồng dữ liệu |
| [DEMO.md](DEMO.md) | Kịch bản trình diễn khoảng 8 phút |
| [TESTING.md](TESTING.md) | Kết quả kiểm thử lần gần nhất và cách chạy lại |
| [THREAT-MODEL.md](THREAT-MODEL.md) | Mối đe dọa, giả định và giới hạn |
| [DEPLOY-PUBLIC.md](DEPLOY-PUBLIC.md) | Quy trình đưa lên Sepolia và Pinata |
| [REVIEW-REQUEST.md](REVIEW-REQUEST.md) | Phạm vi nhờ người ngoài rà soát |

## Công nghệ

Solidity 0.8.24 và Hardhat (Chain ID 31337), mạng thử Sepolia, Next.js 15, React 19, TypeScript, Tailwind CSS, Three.js, ethers v6, MetaMask, IPFS (Kubo 0.43.2, Pinata) và mã QR.

Dự án chỉ dùng tài khoản thử nghiệm. Không nhập khóa của ví thật.

## Bản chạy trên Sepolia

Hợp đồng: [0x47Fcb6E109E42c08DC8112aD4f24B57b7515F951](https://sepolia.etherscan.io/address/0x47Fcb6E109E42c08DC8112aD4f24B57b7515F951). Lô `DAKLAK-2601` đã đi đủ vòng đời từ đăng ký đến thu hồi ngày 23/12/2026, hồ sơ nằm trên Pinata. Mã giao dịch, khối và gas ở [sepolia-run.json](evidence/sepolia-run.json). MetaMask gửi các giao dịch qua hợp đồng trung gian của nó, nên trên Etherscan hãy xem tab **Internal Transactions** (bật Advanced mode) hoặc **Events**.

## Chạy nhanh

Cần Node.js 22.13 trở lên (đã thử 22.24 và 24.24).

**Windows:** nhấp đúp `START-ALL.cmd`. Nếu máy chưa có Node, script tải bản portable vào `.runtime`. Dừng bằng `STOP-ALL.cmd`.

**Linux, macOS:**

```bash
npm ci
npm run start-all     # Hardhat, triển khai hợp đồng, Kubo, build và chạy web
npm run stop-all
```

Mở http://127.0.0.1:3000. Nhật ký dịch vụ nằm trong `.run/*.log`. Để có sẵn tám lô ở đủ các trạng thái, chạy `npm run smoke`.

`start-all` ghi lại từng khối vào `.run/chain-journal.jsonl` rồi phát lại ở lần khởi động sau, nên lô không mất khi tắt máy. Muốn bắt đầu chain trống, chạy `npm run start-all -- --reset`.

Kiểm tra chứng từ của một lô mà không cần qua web: `npm run proof -- <mã lô>` đọc CID và mã băm trên hợp đồng, tải nội dung từ IPFS rồi tính lại cả hai.

## Kết nối MetaMask

1. Chạy hệ thống rồi bấm **Kết nối ví**. Ứng dụng tự đề nghị thêm mạng (RPC `http://127.0.0.1:8545`, Chain ID `31337`, ký hiệu `ETH`).
2. Nhập các tài khoản thử nghiệm của Hardhat. Khóa của chúng là công khai (`npx hardhat node` in ra), nên tuyệt đối không chuyển tài sản thật vào.

| Vai trò | Tài khoản | Trang |
|---|---|---|
| Quản trị | #0 | `/admin` |
| Nông trại | #1 | `/producer` |
| Vận chuyển | #2 | `/carrier` |
| Cửa hàng | #3 | `/retailer` |
| Kiểm định | #4 | `/inspector` |
| Người mua | không cần ví | `/verify/<mã lô>` |

Muốn dùng địa chỉ ví riêng trên chain cục bộ: `node scripts/local-wallets.cjs inspector=0x.. producer=0x.. carrier=0x.. retailer=0x.. fund=0x..`. Lệnh này nạp ETH giả và cấp vai trò.

Nếu MetaMask báo sai nonce sau khi đặt lại chain, vào Cài đặt, Nâng cao, Xóa dữ liệu hoạt động.

## Chức năng

- Phân quyền theo vai trò và tổ chức, khóa tổ chức, chuyển quyền quản trị hai bước.
- Đăng ký lô: ví nông trại ký yêu cầu tải lên, hồ sơ được ghim vào IPFS, mã băm và CID được neo lên chuỗi.
- Kiểm định đối chiếu mã băm rồi duyệt hoặc từ chối kèm lý do.
- Bàn giao hai bước bằng mã dùng một lần, nông trại → vận chuyển → cửa hàng.
- Ghi nhiệt độ, độ ẩm và độ ẩm hạt. Vượt ngưỡng (15–25 °C, RH ≤ 65 %, hạt ≤ 12,5 %) thì lô bị khóa.
- Số đo do cảm biến ký (EIP-712) được phân biệt với số đo tự khai. Mô phỏng cảm biến bằng `npm run sensor -- new`, đăng ký địa chỉ ở trang Quản trị, rồi `npm run sensor -- <mã lô> 21 60 11`.
- Bán, thu hồi và cảnh báo đỏ trên hộ chiếu. Hồ sơ bị sửa ngoài chuỗi được báo là không khớp.

Giao diện có cảnh 3D và chuyển động. Nút tạm dừng cạnh tên mạng tắt mọi chuyển động; hệ thống đang bật "giảm chuyển động" thì tắt sẵn.

## Hai chế độ

| | Web3 Mode | Demo Mode |
|---|---|---|
| Chạy | `npm run start-all` | `npm run build:demo` rồi `npm run demo` (Windows: `START-DEMO.cmd`) |
| Dữ liệu | chuỗi và IPFS | dữ liệu mẫu, gắn nhãn Demo, không có hash giao dịch hay CID |
| Ví | MetaMask | không |

Khi chuỗi hoặc IPFS lỗi, Web3 Mode báo lỗi chứ không chuyển sang dữ liệu mẫu.

## Biến môi trường

| Biến | Ý nghĩa |
|---|---|
| `AGRI_PORT` | Cổng web, mặc định 3000 |
| `AGRI_LAN=1` | Cho điện thoại cùng Wi-Fi mở trang (dùng với `npm run local`). Chỉ dùng chứng từ giả |
| `AGRI_STORAGE`, `NEXT_PUBLIC_AGRI_STORAGE` | `kubo` hoặc `pinata`. Hai biến phải giống nhau |
| `AGRI_LIMIT_IP`, `AGRI_LIMIT_WALLET` | Số yêu cầu tải lên mỗi phút theo IP và theo ví, mặc định 60 và 20 |
| `KUBO_BIN` | Đường dẫn Kubo đã cài sẵn |
| `AGRI_CHROMIUM`, `AGRI_BROWSER` | Đường dẫn Chromium hoặc kênh trình duyệt (`msedge`, `chrome`) cho các bài thử giao diện |

Các biến cho Sepolia nằm trong [DEPLOY-PUBLIC.md](DEPLOY-PUBLIC.md).

## Kiểm thử

```bash
npx playwright install chromium   # một lần, cho các bài thử trình duyệt
npm run metamask:get              # một lần, tải MetaMask 13.61.1 và kiểm tra SHA-256
npm run verify                    # chạy tất cả, khoảng 5 phút, ghi vào evidence/
```

Số liệu lần chạy gần nhất ở [TESTING.md](TESTING.md).

## Cấu trúc

| Đường dẫn | Nội dung |
|---|---|
| `contracts/AgriChain.sol` | Hợp đồng thông minh |
| `test/` | Kiểm thử hợp đồng |
| `app/_ui/` | Giao diện React theo từng vai trò, cảnh 3D ở `three/` |
| `app/api/` | API đọc lô và nhận hồ sơ |
| `lib/` | Lớp ví và hợp đồng, kiểm tra hồ sơ, lưu trữ IPFS |
| `demo.cjs`, `lib/demo.ts` | Demo Mode |
| `scripts/` | Khởi động, triển khai, kiểm thử |
| `evidence/` | Nhật ký, receipt và ảnh chụp từ lần chạy thật |

## Giới hạn

- Mới chạy trên mạng thử Sepolia, chưa lên mạng chính. Mã nguồn chưa được xác minh trên Etherscan. Trang web chạy trên một máy, chưa có máy chủ công khai.
- Kubo chạy offline: CID là thật nhưng máy khác không tải được. Hồ sơ trên Pinata tải được từ mọi nơi nhưng chỉ có một bản ghim.
- Hợp đồng xác nhận hồ sơ không bị sửa, không xác nhận chứng chỉ do đúng tổ chức cấp.
- Số đo tự khai phụ thuộc người nhập. Số đo có chữ ký phụ thuộc việc giữ khóa trong cảm biến, và hiện mới có cảm biến mô phỏng.
- QR có thể bị sao chép sang sản phẩm khác.
- Chưa có kiểm toán độc lập.
