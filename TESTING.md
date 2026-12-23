# Kiểm thử

`npm run verify` chạy mọi bước dưới đây trên máy phát triển, lưu nhật ký vào `evidence/` và tóm tắt vào `evidence/run.json`. Bảng số liệu do `npm run docs` sinh từ các tệp đó, không gõ tay. CI kiểm tra bảng khớp với bằng chứng.

<!-- results:begin -->

Lần chạy 2026-12-22 14:50 UTC, Node v22.24.0, linux. Kết quả chung: **đạt**.

| Nhóm kiểm thử | Lệnh | Kết quả | Nhật ký |
|---|---|---|---|
| Hợp đồng: đơn vị, biên, fuzz, bất biến | `npm test` | 86 bài | [contract-tests.log](evidence/contract-tests.log) |
| Độ phủ hợp đồng | `npm run coverage` | câu lệnh 100 %, nhánh 96.36 %, hàm 100 %, dòng 100 % | [coverage.log](evidence/coverage.log) |
| Kiểu dữ liệu và lint | `npm run typecheck`, `npm run lint` | 0 lỗi, 0 cảnh báo | [typecheck.log](evidence/typecheck.log) |
| API và Demo Mode, tích hợp mô phỏng | `npm run qa` | 48 khẳng định HTTP + 5 bộ kiểm tra | [qa.log](evidence/qa.log) |
| Bàn phím | `npm run keyboard` | 10 kiểm tra | [keyboard.log](evidence/keyboard.log) |
| Phụ thuộc khi chạy thật | `npm audit --omit=dev` | 0 lỗ hổng | [npm-audit.log](evidence/npm-audit.log) |
| Lỗi thật trên Hardhat, Next.js, Kubo | `npm run live` | 27 ca | [full-stack.log](evidence/full-stack.log) |
| Giao diện với ví (shim EIP-1193) | `npm run live` | 12 kiểm tra | [full-stack.log](evidence/full-stack.log) |
| Vòng đời đầy đủ qua giao diện | `npm run live` | 15 giao dịch có receipt | [full-stack.log](evidence/full-stack.log) |
| Chuyển quản trị và cảm biến ký số | `npm run ui-admin` | 12 kiểm tra | [full-stack.log](evidence/full-stack.log) |
| Bảo mật web và API | `npm run security` | 29 kiểm tra | [full-stack.log](evidence/full-stack.log) |
| Trợ năng WCAG 2.1 A/AA (axe-core) | `npm run a11y` | 22 lượt xem, 0 vi phạm | [full-stack.log](evidence/full-stack.log) |
| Tách Demo Mode và Web3 Mode | `node scripts/mode-check.mjs` | 8 kiểm tra | [full-stack.log](evidence/full-stack.log) |
| MetaMask thật 13.61.1 | `npm run metamask` | 13 kiểm tra | [full-stack.log](evidence/full-stack.log) |
| Diễn tập cấu hình Sepolia (chain cục bộ) | `npm run rehearse-public` | 12 kiểm tra | [public-rehearsal.log](evidence/public-rehearsal.log) |
| Diễn tập `npm run sepolia` (ví và Pinata giả lập) | `npm run rehearse-sepolia` | 15 kiểm tra | [sepolia-rehearsal.log](evidence/sepolia-rehearsal.log) |

Gas đo bằng `npm run gas`:

| Thao tác | Gas |
|---|---:|
| triển khai hợp đồng | 4.221.428 |
| `createOrg` | 72.889 |
| `assign` | 98.680 |
| `register` | 292.183 |
| `approveQuality` | 42.568 |
| `initiateHandover` | 116.817 |
| `confirmHandover` | 50.923 |
| `measure` | 42.506 |
| `setDevice` | 48.847 |
| `measureSigned` | 73.302 |
| `proposeAdmin` | 52.387 |
| `acceptAdmin` | 105.822 |
| `recallBatch` | 48.164 |

<!-- results:end -->

## Từng nhóm kiểm tra điều gì

- **Hợp đồng** (`test/`): quyền của từng hàm, thứ tự trạng thái, giá trị biên, mã bàn giao, tổ chức, chuyển quản trị, chữ ký cảm biến, sự kiện. `fuzz.js` thử đầu vào ngẫu nhiên có seed và đi 720 bước ngẫu nhiên, sau mỗi bước kiểm tra các bất biến.
- **Lỗi thật** (`live-failures.cjs`): sai quyền, sai dữ liệu, mã dùng lại, metadata bị đổi, IPFS mất kết nối rồi khôi phục.
- **Giao diện** (`ui-e2e.mjs`, `ui-lifecycle.mjs`, `ui-admin.mjs`): trình duyệt thật và Hardhat thật, nhưng ví là một shim EIP-1193. Mỗi giao dịch được đọc lại receipt từ chuỗi.
- **MetaMask** (`metamask-e2e.mjs`): tiện ích MetaMask thật trong hồ sơ trình duyệt tạm, ví mới với mật khẩu ngẫu nhiên. Bài thử thêm mạng, kết nối, ký tải lên, Confirm, Reject, sai vai trò và ngắt kết nối. Không đọc cụm khôi phục.
- **Bảo mật** (`security-check.mjs`): tiêu đề HTTP, đầu vào xấu, giả chữ ký và phát lại chữ ký, văn bản độc hại lưu trên chuỗi.
- **Vòng đời với 5 ví MetaMask thật** (`metamask-lifecycle.mjs`): năm hồ sơ trình duyệt, mỗi vai trò một ví. Chạy riêng trên chain trống: `npm run start-all -- --reset`, rồi `npm run e2e:metamask-lifecycle`. Kết quả lần chạy gần nhất ở `evidence/metamask-lifecycle.json`.
- **Sepolia** (`rehearse-sepolia.mjs`): đi hết trang triển khai và đăng ký một lô qua Pinata, với chain, ví và Pinata giả lập.
- **Sepolia bằng lệnh** (`rehearse-public.mjs`): chạy đúng các lệnh triển khai trên một chain cục bộ báo Chain ID 11155111. Đây là diễn tập, không phải Sepolia thật.

## Chạy riêng

`npm test`, `npm run qa`, `npm run typecheck` và `npm run lint` không cần dịch vụ nào. Các lệnh `live`, `security`, `a11y` và `metamask` cần `npm run start-all` chạy trước, cách nhau khoảng một phút vì API giới hạn số lần tải lên. `ui-admin` tua ngược chain nên chỉ chạy với `npm run local` hoặc `npm run verify:stack`. `npm run persistence` kiểm tra trạng thái giống hệt sau khi dừng rồi khởi động lại.

## Slither

```bash
pip install slither-analyzer
slither . --compile-force-framework hardhat --fail-medium
```

Lần chạy 22/12/2026 (0.11.x) có hai kết quả mức thấp về `block.timestamp`, ở `register` (chặn ngày thu hoạch trong tương lai) và `measureSigned` (tuổi số đo). Cả hai là chủ ý, vì sai lệch vài giây không ảnh hưởng.

## Chưa kiểm tra

Vi phạm bảo quản và số đo có chữ ký trên Sepolia, máy chủ công khai, trình đọc màn hình, Echidna hoặc Foundry, kiểm toán độc lập.

Đã chạy tay ngày 23/12/2026, không nằm trong bộ kiểm thử tự động: vòng đời đầy đủ của một lô trên Sepolia với Pinata ([kết quả](evidence/sepolia-run.json)) và quét QR bằng một điện thoại thật.
