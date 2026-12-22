# AgriChain – Báo cáo nghiệm thu (21/12/2026)

Nguồn chuẩn: `Blockchain_Group_07.docx` (ý tưởng, 4 bước) và `Blockchain_Group_07 (1).docx` (tính năng cốt lõi, tech stack).
**Không tự chấm 10/10.** Phần chưa có bằng chứng thật được ghi rõ ở cuối.

## 1. Bằng chứng thực tế thu được trong phiên này

| Hạng mục | Kết quả thật | Bằng chứng |
|---|---|---|
| Node/npm | Node 24.24.0, npm 11.21.3 (portable `.runtime`, kiểm tra SHA256 + chữ ký) | `setup-node.ps1` |
| npm install | 508 gói, không còn lỗi 403 | terminal phiên này |
| Unit test Solidity | 10/10 passing (Hardhat) | `evidence/local-verify-real.log` |
| Hardhat Local | chainId 31337, deploy thật tại `0x5FbDB2315678afecb367f032d93F642f64180aa3`, bytecode 12155 byte đọc lại bằng `eth_getCode` | `deployment.json`, log START-ALL |
| Next.js build | build production thành công, TypeScript/lint hợp lệ | log |
| Kubo IPFS thật | v0.43.2, kho `.agri-ipfs`, 17 CID thật được pin (vd. `bafkreihej43joqf5lwzhfrgphvya2skopu4d5yxsagll6j3mcsyqfj6kmy`) | `ipfs pin ls` |
| Smoke Web3 thật | `PASS Hardhat + Next HTTP + Kubo + recall`: 8 lô, 46 giao dịch có receipt (hash, block, gasUsed) | `evidence/receipts.json` |
| Trình duyệt thật | Playwright Chromium 390/768/1440 px, ảnh chụp dashboard, admin, explorer, passport, recall | `evidence/web3-*.png` |
| 48 kiểm thử HTTP/demo | `TOTAL 48 HTTP/demo assertions passed` + 4 bộ bổ sung đều PASS | `evidence/qa-rerun.log` |
| START-ALL / STOP-ALL | Chạy 2 lần liên tiếp: lần 2 không deploy lại, phát hiện contract còn sống; STOP-ALL dừng đúng PID đã ghi | thử trực tiếp |

Các dòng `reverted with unrecognized custom error 0xa6532e5d` trong log là các ca **từ chối cố ý** của smoke test (sai quyền, trùng mã, sai quy trình), không phải lỗi.

## 2. Đối chiếu yêu cầu tài liệu gốc

| Yêu cầu | Mức | Mã nguồn | Kiểm thử | Tồn tại |
|---|---|---|---|---|
| On-chain RBAC (Inspector/Admin, Producer, Carrier, Retailer; Consumer không ví) | Hoàn thành | `contracts/AgriChain.sol` (`role`, `assign`, `revoke`, tổ chức) | unit test + smoke có ca sai quyền | – |
| Đăng ký lô, metadataHash + CID + ngưỡng | Hoàn thành | `register`, `lib/profile.cjs`, `app/api/documents` | smoke, 46 receipt | – |
| Quality Gate (approve/reject, kiểm Hash Match) | Hoàn thành | `approveQuality`, `rejectQuality` | unit + smoke | – |
| Bàn giao 2 bước (codeHash, confirm, cancel) | Hoàn thành | `initiateHandover`, `confirmHandover`, `cancelHandover` | unit + smoke | – |
| Giám sát bảo quản, tự khóa Compromised (15–25 °C, ≤65 % RH, ≤12,5 % hạt) | Hoàn thành | `measure` | 4 ca biên trong unit test | – |
| QR không cần ví, recall tức thì | Hoàn thành trên máy chủ | `public/ui.js`, `vendor/QRCode`, `recallBatch` | smoke + trình duyệt | Chưa quét bằng điện thoại thật |
| Phát hiện sửa dữ liệu off-chain (Hash Mismatch) | Hoàn thành | `public/ui.js`, `lib/storage.ts` | `check.mjs`, `integration.mjs` (RPC/IPFS mô phỏng) + smoke thật | – |
| Next.js/TS/Tailwind, Ethers v6, qrcode | Hoàn thành: giao diện Web3 là component React/TypeScript (`app/_ui/`, `lib/model.ts`, `lib/web3.ts`), Tailwind được cấu hình, kiểu dáng chủ yếu từ `public/style.css` | `app/`, `lib/` | build thật + toàn bộ test giao diện chạy lại sau khi chuyển | Demo Mode (`demo.cjs`) và bản HTML offline vẫn dùng `public/ui.js` cũ; Tailwind mới dùng ít tiện ích |
| IPFS (Kubo; Pinata là tùy chọn) | Hoàn thành với Kubo ở chế độ `--offline` | `lib/storage.ts` | CID thật, đọc lại, băm đối chiếu | Không dùng daemon/mạng IPFS công cộng nên CID không truy cập từ máy khác |
| Hardhat 31337 + sẵn cấu hình Sepolia | Hoàn thành local | `hardhat.config.js`, `scripts/deploy.js` | deploy thật | Sepolia chưa thử |

## 3. Bổ sung vòng 2 (chạy trên dịch vụ thật, cổng 3000)

| Kiểm thử | Kết quả | Bằng chứng |
|---|---|---|
| `scripts/live-failures.cjs`: 27 ca lỗi trên Hardhat + Next + Kubo thật (sai quyền, trùng mã, dữ liệu sai, sai thứ tự trạng thái, mã bàn giao sai/tái dùng, metadata bị đổi, upload chéo origin, IPFS mất kết nối trả 503, khôi phục cùng CID). Chạy lặp lại 2 lần vẫn qua | 27/27 PASS | `evidence/live-failures.json` |
| Blockchain mất kết nối thật: dừng Hardhat, API trả HTTP 503, trang `/verify` vẫn phục vụ; khởi động lại bằng START-ALL thì tự deploy lại và smoke test qua | PASS | phiên chạy |
| `scripts/ui-e2e.mjs`: trình duyệt thật + shim EIP-1193 chuyển tiếp vào Hardhat thật. Gồm thêm mạng 31337, hiển thị địa chỉ/vai trò/số dư/chain, từ chối giao dịch (4001) không để lại lô, xác nhận có block + gas + hash và đọc lại receipt độc lập (status 1), CID thật, consumer không ví, ví sai vai trò, accountsChanged, chainChanged, ngắt kết nối | 12/12 PASS | `evidence/ui-e2e.json`, `evidence/ui-e2e-final.png` |
| `scripts/ui-lifecycle.mjs`: vòng đời đầy đủ bằng giao diện, mỗi vai trò dùng một ví khác nhau. Producer đăng ký (upload IPFS), Inspector duyệt, Producer bàn giao bằng mã, Carrier nhận và đo, Carrier bàn giao, Retailer nhận, đo và bán, Consumer không ví xem hộ chiếu, Inspector thu hồi, Consumer thấy cảnh báo đỏ kèm lý do. Lô thứ hai đo RH 70 % bị khóa Compromised. Mỗi bước đọc lại receipt độc lập (status 1, block, gas, người ký đúng vai trò) | 15 giao dịch PASS | `evidence/ui-lifecycle.json`, `evidence/e2e-consumer-*.png` |
| `scripts/metamask-e2e.mjs`: **tiện ích MetaMask thật 13.61.1** điều khiển ứng dụng thật trên Hardhat + Kubo thật. Ví mới do MetaMask tự tạo (không chạm cụm khôi phục). Ứng dụng yêu cầu thêm mạng 31337 và người dùng duyệt trong MetaMask, kết nối ví hiện vai trò/địa chỉ/số dư/chain, admin cấp ETH và vai trò Producer, đăng ký lô rồi Confirm trong MetaMask: UI hiện block, gas, hash; receipt đọc lại từ chain có `from` đúng ví MetaMask, status 1, lô thuộc ví đó, CID thật. Reject trong MetaMask thì UI báo từ chối và chain không có lô; ví sai vai trò bị chặn; Ngắt kết nối thu hồi quyền (`eth_accounts` rỗng). Lần chạy gần nhất: ví `0xebaf5410…7c5f40`, lô `MM-MXXMJTJV`, tx `0x19d16713…e362fba7` | 12/12 PASS (2 lần chạy đầy đủ sau khi sửa, cả hai đều qua) | `evidence/metamask-e2e.json`, `evidence/metamask-e2e-final.png` |
| Hai lỗi thật do MetaMask thật lộ ra và đã sửa: (1) sau khi duyệt kết nối, `accountsChanged` làm trang tải lại và nút mất nhãn ví, nay ứng dụng tự khôi phục (`restore`) khi site đã được cấp quyền và đúng mạng, không bật cửa sổ; (2) MetaMask cache `eth_call` ở khối `latest` nên trả vai trò cũ (0) dù chain đã cấp (2), khiến "Ví không có quyền này", nay vai trò và trạng thái lô được đọc tại số khối cụ thể | Đã sửa, có kiểm thử | `app/[[...path]]/page.tsx`, `public/ui.js` |
| Hồi quy: `npm run qa` (48 bài HTTP/demo + 4 bộ kiểm tra mô phỏng) | PASS | `evidence/qa-final.log` |
| Unit test Solidity: 65 bài (61 cũ + 4 bài fuzz/thuộc tính trong `test/fuzz.js`; trong 61 bài cũ: 10 cũ + 51 mới trong `test/chain-extra.js`: quyền từng hàm, thứ tự trạng thái, biên nhiệt/ẩm, mã bàn giao, tổ chức, thu hồi, bất biến hash/CID, sự kiện). Độ phủ `solidity-coverage`: câu lệnh 100 %, hàm 100 %, dòng 100 %, nhánh 90,77 % | 61/61 PASS | `evidence/coverage.log` |
| `scripts/mode-check.mjs`: Demo Mode tách khỏi Web3 Mode (demo không có hash/CID giả, không có ví; Web3 mọi lịch sử đều có tx hash thật; build Web3 không chứa dữ liệu mẫu). Đã đổi chữ gợi ý `DL-2602` trong ô tra cứu thành chữ trung tính | 8/8 PASS | `evidence/mode-check.json` |
| `npm audit --omit=dev`: ban đầu 2 lỗ hổng do `postcss` 8.4.31 đi kèm Next. Đã thêm `overrides` đẩy lên `^8.5.35`, dựng lại, chạy lại toàn bộ kiểm thử | 0 lỗ hổng phần chạy thật | `evidence/npm-audit-prod.log` |
| Dựng lại từ ZIP trên thư mục trống: tải Node portable, `npm ci` (622 gói), `local.cjs --verify` (unit test, Hardhat, deploy, build, Kubo, smoke, trình duyệt 390/768/1440), `hardhat test` | exit 0 hết | `evidence/cleanroom-run.log` |

Code đã đổi: `app/[[...path]]/page.tsx` (thêm mạng Hardhat khi MetaMask chưa có, số dư, `disconnect`, gas used), `public/ui.js` (hiển thị số dư, nút Ngắt kết nối, gas), `scripts/wallet-check.mjs` (mock có `getBalance`), `scripts/start-all.cjs` (tự build lại khi mã nguồn mới hơn bản build).

## 3b. Chưa có bằng chứng và hạn chế trung thực

0. **Slither đã chạy** (0.11.6, Python 3.12 portable trong `.pyenv`, solc 0.8.24; `evidence/slither.log`). Lần đầu có 6 kết quả mức thông tin/thấp; đã sửa 5 (ghim `pragma 0.8.24`, `indexed` cho địa chỉ trong 3 sự kiện, hằng số tọa độ `90e6`/`180e6`) rồi chạy lại toàn bộ test (nay 65), độ phủ, smoke, ui-e2e, ui-lifecycle, live-failures, mode-check, MetaMask thật: đều qua. Còn 1 kết quả, so sánh `block.timestamp` để chặn ngày thu hoạch ở tương lai, là chủ ý. Slither không thay thế kiểm toán độc lập.

1. **MetaMask thật đã được kiểm thử tự động nhưng chưa trên hồ sơ MetaMask của bạn.** `scripts/metamask-e2e.mjs` chạy tiện ích MetaMask thật (bản phát hành 13.61.1, SHA256 đã ghi trong README, chưa kiểm tra chữ ký sigstore) trong Edge chạy nền với ví mới tạo trong hồ sơ tạm: thêm mạng, kết nối, Confirm giao dịch, Reject, ngắt kết nối (12/12 PASS, `evidence/metamask-e2e.json`). Chưa thử trên tiện ích đã cài sẵn trong trình duyệt của bạn hoặc trên Chrome, và chưa thử đổi tài khoản/đổi mạng bằng tay trong MetaMask (đã thử bằng shim).
2. **QR bằng điện thoại thật chưa quét** (cần `AGRI_LAN=1`, cùng Wi-Fi). Mã QR sinh ra và đường dẫn `/verify/<id>` đã được kiểm tra.
3. **(Đã giải quyết cho Hardhat Local; xem mục chain bền bên dưới.)** Trước đây chain không bền qua lần dừng Hardhat. `hardhat node` giữ trạng thái trong bộ nhớ. START-ALL không deploy lại khi contract còn sống, nhưng sau STOP-ALL hoặc tắt máy thì chain trống và phải deploy mới (bản `deployment.json` cũ lưu trong `.run/`). Dữ liệu IPFS trong `.agri-ipfs` vẫn còn nhưng không còn lô nào trên chain mới. Đây là giới hạn của Hardhat Local, muốn bền cần testnet như Sepolia (chưa thử).
4. **IPFS ở chế độ `--offline`:** CID thật và pin cục bộ, nhưng không có daemon/mạng công cộng nên máy khác không tải được.
5. **Giao diện:** Web3 Mode đã chuyển sang component React/TypeScript; giữ nguyên DOM nên mọi test cũ chạy lại và qua (ui-e2e 12, ui-lifecycle 15, mode-check 8, live-failures 27, MetaMask 12). Hai điểm còn lại: Demo Mode và bản HTML offline vẫn dùng `public/ui.js` (hai bản giao diện phải sửa song song), và Tailwind chỉ dùng vài tiện ích, phần lớn kiểu dáng vẫn là `style.css`.
6. **Demo Mode / Web3 Mode** tách theo biến môi trường (`AGRI_STORAGE`/`NEXT_PUBLIC_AGRI_STORAGE`) và hai chế độ dùng chung cổng 3000; chưa kiểm thử riêng việc chuyển qua lại ngoài các bài hiện có. Chưa kiểm toán bảo mật. Chỉ dùng tài khoản test và mạng local.
7. Cổng 3000 trước đó bị một tiến trình cũ chiếm; nay đã trống và mọi bằng chứng vòng 2 chạy trên 3000. `AGRI_PORT` vẫn dùng được khi cần.

### Gas, tương thích sự kiện và fuzz (sau khi sửa Slither)

- **Gas trước/sau** (đo thật, `scripts/gas.cjs`, `evidence/gas-before.json` và `gas-after.json`): deploy 3.319.353 → 3.315.073 (-4.280); createOrg +71; register +254; approveQuality +84; initiateHandover +293; confirmHandover +84; measure +73; recallBatch +85; assign không đổi. Tăng khoảng 0,1 % mỗi giao dịch.
- **Sự kiện `indexed`:** hash chủ đề (topic0) không đổi vì chữ ký sự kiện không đổi; API đọc theo tên tham số nên vẫn đúng; test xác nhận lọc theo `actor` và `recipient` hoạt động. Bản cũ không có dữ liệu thật nào cần đọc lại (chain Hardhat không bền).
- **Fuzz/thuộc tính** (`test/fuzz.js`, bộ sinh số có seed, mặc định 20261222, đổi bằng `FUZZ_SEED`/`FUZZ_RUNS`): (1) `register` chấp nhận đúng các hồ sơ hợp lệ trên 60 đầu vào ngẫu nhiên quanh biên; (2) `measure` khóa lô đúng khi chỉ số vượt ngưỡng, 50 lần; (3) bước đi ngẫu nhiên 720 bước trên 8 hợp đồng mới: Recalled là trạng thái cuối, Rejected/Sold/Compromised chỉ đi tiếp tới Recalled, không quay về Missing, dữ liệu gốc không đổi, ví ngoài và admin không thao tác được, mã bàn giao không dùng lại, độ dài `ids` đúng; (4) sự kiện. Đã chạy thêm 25 seed khác (mỗi seed 1.440 bước) và không có vi phạm. Đây là fuzz bằng Hardhat, không phải Echidna, và bước đi ngẫu nhiên hiếm khi tới trạng thái Đã bán.
- Độ phủ sau khi thêm test: câu lệnh 100 %, hàm 100 %, dòng 100 %, nhánh 95,38 %.


### Chain bền, bảo mật và CI (vòng làm việc tự động)

- **Chain bền qua STOP-ALL/START-ALL** (`scripts/chain-journal.cjs`, `scripts/persistence-check.cjs`): mọi khối được ghi nhật ký vào `.run/chain-journal.jsonl` (người gửi, đích, calldata, giá trị, gas, mốc thời gian) và phát lại theo thứ tự khi khởi động; Hardhat khởi tạo với ngày genesis sớm hơn khối đầu, rồi một khối rỗng kéo đồng hồ về hiện tại nếu dừng lâu. Đã chứng minh: dấu vân tay toàn bộ trạng thái (chiều cao, mã lô, trạng thái, chủ sở hữu, hash, CID, 28 đến 35 sự kiện, vai trò, bytecode) giống hệt trước và sau; chạy cả trường hợp dừng 45 giây (thêm 1 khối rỗng, các sự kiện không đổi); giao dịch mới sau khi phát lại vẫn chạy (ui-e2e, live-failures qua). `START-ALL.cmd` không còn deploy lại nếu có nhật ký; `--reset` lưu nhật ký cũ rồi bắt đầu chain trống. Giới hạn: hash giao dịch của các khối phát lại khác hash gốc (giao dịch phát lại không có chữ ký gốc), sự kiện và trạng thái thì y hệt; mất điện đột ngột có thể mất tối đa vài giây giao dịch gần nhất (bộ theo dõi ghi mỗi 3 giây); chỉ hỗ trợ 1 giao dịch mỗi khối (đúng với automine). Chưa thay thế được mạng thử nghiệm công khai.
- **Bảo mật** (`scripts/security-check.mjs`, 22 kiểm tra, qua): thêm tiêu đề CSP, nosniff, chống nhúng khung, referrer, bỏ X-Powered-By (`next.config.js`); 14 ca đầu vào xấu cho `/api/documents` (JSON hỏng, mảng, null, sai content-type, giả MIME, id traversal, prototype pollution, quá 3 MB, tọa độ/khối lượng/ngày sai) đều bị từ chối bằng 4xx; id sai ở `/api/batches` trả 400; không lộ `.env`, `deployment.json`, `package.json`, `.run`, `scripts`; văn bản độc hại (`<img onerror>`, `<svg onload>`) lưu thật trên chain trong tên nông trại, vùng, giống và lý do thu hồi được hiển thị đúng dạng chữ trên 4 trang, không chạy mã, không hộp thoại; CSP chặn một script ngoài bị chèn vào. Đây là kiểm thử của tôi, chưa phải kiểm thử xâm nhập độc lập.
- **CI** (`.github/workflows/ci.yml`): Hardhat test, coverage, `npm run qa`, `npm audit --omit=dev`, Slither. **Chưa chạy được** vì không có GitHub runner ở đây. Các bộ test thật (START-ALL, Kubo, Edge, MetaMask) chỉ chạy trên máy phát triển.

## 4. Chạy demo nhanh

1. Chạy `START-ALL.cmd` (tự cài Node portable và dependency nếu thiếu) rồi mở http://127.0.0.1:3000.
2. MetaMask: thêm mạng RPC `http://127.0.0.1:8545`, Chain ID `31337`, nhập khóa tài khoản test của Hardhat (#0 admin, #1 producer, #2 carrier, #3 retailer, #4 inspector). Tuyệt đối không dùng ví thật.
3. Kịch bản: Admin cấp quyền, Producer đăng ký lô và tải chứng từ lên IPFS, Inspector duyệt, Producer bàn giao cho Carrier, Carrier đo và xác nhận, bàn giao cho Retailer, Retailer đo và bán, mở `/verify/MÃ-LÔ` không ví, Inspector thu hồi và xem cảnh báo đỏ.
4. Dừng: `STOP-ALL.cmd`.


### Dựng lại từ ZIP trên thư mục trống (lần mới nhất)

Giải nén ZIP vào thư mục trống, `setup-node.ps1`, `npm ci`, `npx hardhat test` (65 qua), `node scripts/local.cjs --verify` (Hardhat + Kubo + Next thật: smoke, trình duyệt 390/768/1440, live-failures, ui-e2e, ui-lifecycle, mode-check, security-check; bước MetaMask được bỏ qua và ghi SKIP vì không có tiện ích): đều exit 0 (`evidence/cleanroom-run.log`). Lần chạy đó làm lộ hai lỗi trong test của tôi, đã sửa: smoke dùng cố định ví Hardhat #5 nên chạy lần hai trên chain bền bị `InvalidProfile` (nay dùng địa chỉ ngẫu nhiên, đã chạy liên tiếp 2 lần qua); security-check có thể bỏ qua ca văn bản độc hại khi chạm giới hạn tốc độ 429 (nay chờ rồi chạy lại, và bắt buộc phải chạy).

### Khả năng truy cập (a11y)

`scripts/a11y-check.mjs` chạy axe-core 4.14 (luật WCAG 2.0/2.1 A và AA, gồm tương phản màu, nhãn, tên nút, văn bản thay thế) trên 11 trang thật ở độ rộng máy tính và điện thoại (22 lượt xem). Lần đầu tìm ra 1 lỗi thật: ảnh QR không có văn bản thay thế (`svg-img-alt`); đã sửa bằng `title`. Kết quả hiện tại: 0 vi phạm A/AA. Axe chỉ bắt được khoảng một phần lỗi truy cập; chưa thử bằng trình đọc màn hình thật và chưa kiểm tra điều hướng bàn phím thủ công.

### Diễn tập đường công khai (mô phỏng)

`scripts/rehearse-public.mjs`: chain cục bộ giả làm Sepolia (chainId 11155111, ví Hardhat công khai), triển khai bằng đúng lệnh `--network sepolia`, `preflight-public` READY và từ chối chain sai, `next build` và chạy chế độ công khai (không Kubo, cổng IPFS cục bộ thay Pinata), API đọc lô với hash khớp, trình duyệt thấy nhãn `Sepolia · Pinata` và địa chỉ QR công khai, sai mạng không tự thêm Hardhat: 12/12 PASS. **Chưa kiểm chứng:** RPC Sepolia thật, faucet thật, tải lên Pinata thật bằng JWT, tên miền và HTTPS thật. Đây là bằng chứng cho mã nguồn và quy trình, không phải bằng chứng đã có bản công khai.

### Tự đánh giá cuối cùng (của tôi, không phải của người chấm)

| Hạng mục | Điểm tự chấm | Còn thiếu |
|---|---|---|
| Hợp đồng và logic | 9,5 | Kiểm toán độc lập; Echidna |
| Tích hợp thật (chain, IPFS, MetaMask) | 9 | MetaMask của chính bạn, QR điện thoại thật |
| Kiểm thử và bằng chứng | 9 | Phần lớn do tôi viết |
| Giao diện | 8 | Demo Mode và bản offline còn dùng `public/ui.js`; Tailwind dùng ít; chưa có người dùng thật |
| Đúng tài liệu gốc | 8,5 | Tailwind; Sepolia |
| Triển khai và vận hành | 6,5 | Chain bền cục bộ nhưng chưa có mạng thử nghiệm công khai, domain, máy chủ công khai (cần tài khoản/khóa của bạn) |
| Bảo mật | 8 | Chưa có kiểm thử xâm nhập hay kiểm toán độc lập |

Tổng hợp tự chấm: **khoảng 8,5/10**. Không tự cho 9,5 hay 10 vì các mục ở cột cuối cần người ngoài hoặc tài khoản của bạn, tôi không có bằng chứng cho chúng.

### Bản Demo công khai (Cloudflare Workers, tĩnh)

Địa chỉ: https://agrichain.ntd-cecmat.workers.dev/ (triển khai từ `deploy-pages/`, kiểm tra bằng `scripts/pages-check.mjs`). Đã xác minh từ bên ngoài: HTTP 200, tiêu đề CSP/nosniff/X-Frame-Options đúng, hộ chiếu `#/verify/DL-2608` hiển thị. Đây là Demo Mode (dữ liệu mẫu, không ví, không blockchain), không phải bản Web3 trên Sepolia/Pinata.

### Web3 công khai tạm thời (đường hầm Cloudflare, không cần tài khoản)

1. `START-ALL.cmd` rồi `PUBLIC-UP.cmd`: mở web và chain cục bộ ra một địa chỉ `https://....trycloudflare.com` (đổi mỗi lần chạy, chỉ sống khi máy đang bật). Cần tệp `.tools\cloudflared\cloudflared.exe` (tải từ trang phát hành chính thức của Cloudflare; không kèm trong ZIP).
2. Cổng vào duy nhất là `scripts/public-gateway.cjs`: `/rpc` chỉ chuyển các lệnh ví và đọc (`eth_*`), chặn `hardhat_*`, `evm_*` và `eth_sendTransaction` để người ngoài không giả danh quản trị viên; phần còn lại chuyển cho web.
3. Người xem chỉ cần mở `/verify/<mã lô>`. Muốn ký giao dịch thì nút Kết nối ví tự yêu cầu MetaMask thêm mạng chainId 31337 với RPC công khai, và ví phải được cấp vai trò (`scripts/local-wallets.cjs`).
4. Kiểm tra: `npm run public-check` (10 kiểm tra qua địa chỉ công khai: chặn lệnh nguy hiểm, tải hồ sơ, giao dịch ký gửi qua RPC công khai, đọc lại, hộ chiếu, QR).

**Phạm vi trung thực:** đây là chain Hardhat cục bộ với ETH giả, được mở ra Internet cho mục đích demo báo cáo. Không phải Sepolia hay mainnet.
