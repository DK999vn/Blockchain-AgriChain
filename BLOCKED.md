# Việc đang bị chặn, cần người dùng

Mỗi mục ghi lý do và lệnh chính xác để làm tiếp. Không có khóa riêng nào được yêu cầu hay lưu trong repo.

## B1. Echidna / Foundry invariant (Giai đoạn 1, mục 7)
- **Tình trạng:** máy này không có `echidna`, `forge`. Việc cài đặt phải tải tệp thực thi từ ngoài nên cần bạn đồng ý.
- **Đã làm thay thế (thật):** kịch bản dẫn hướng đến trạng thái Đã bán rồi kiểm tra bất biến trong `test/chain-v2.js`, cộng bài fuzz bước đi ngẫu nhiên hiện có (`test/fuzz.js`).
- **Để làm tiếp:** cài Foundry (`foundryup`, xem https://book.getfoundry.sh/getting-started/installation) hoặc Echidna (bản phát hành chính thức trên github.com/crytic/echidna), rồi nhờ Claude thêm `test/invariant/` và chạy.

## B2. Slither bằng solc gốc
- Slither chạy được qua framework Hardhat (`python -m slither . --compile-force-framework hardhat`), không cần tải solc. Không bị chặn. Ghi ở đây để người khác biết vì sao không dùng `solc-select`.

## B3. Giai đoạn 4 – triển khai công khai thật (Sepolia, Pinata, web công khai)
Cần các thứ chỉ bạn có. Đặt trong **biến môi trường của shell**, không ghi vào tệp, không commit.

1. RPC Sepolia: tạo khóa miễn phí ở Alchemy/Infura/QuickNode, ví dụ `$env:RPC_URL='https://eth-sepolia.g.alchemy.com/v2/<KEY>'`.
2. Ví triển khai **chỉ dùng cho test** (tạo mới trong MetaMask, không dùng ví có tiền thật): xuất khóa riêng của ví đó, `$env:DEPLOY_KEY='0x...'`. Ví này sẽ là admin, nên **không** được trùng 4 ví vai trò.
3. ETH test: lấy từ faucet (ví dụ https://sepoliafaucet.com, https://www.alchemy.com/faucets/ethereum-sepolia, hoặc faucet của Google Cloud Web3). Cần khoảng 0,1 SepoliaETH.
4. Bốn địa chỉ vai trò (ví công khai, không cần khóa): `$env:INSPECTOR='0x..'; $env:PRODUCER='0x..'; $env:CARRIER='0x..'; $env:RETAILER='0x..'`.
5. Tài khoản Pinata (https://app.pinata.cloud) và JWT có quyền `pinFileToIPFS`: `$env:PINATA_JWT='...'`.
6. Khóa Etherscan để xác minh mã nguồn: `$env:ETHERSCAN_API_KEY='...'`.
7. Tài khoản Vercel hoặc Netlify để đưa web lên HTTPS; đặt `NEXT_PUBLIC_QR_ORIGIN=https://<tên-miền>`.
8. Lệnh: `node scripts/preflight-public.cjs` rồi `npx hardhat run scripts/deploy.js --network sepolia`. Sau đó báo Claude để chạy smoke, xác minh Etherscan, ghi `deployment.sepolia.json` và cập nhật tài liệu.

## B4. Giai đoạn 6 – review độc lập
- Cần một người ngoài (bạn học/giảng viên) làm theo `REVIEW-REQUEST.md` và tự điền `REVIEW-RESULT.md`. Claude không điền thay.

## B5. QR bằng điện thoại thật, MetaMask cá nhân
- Cần điện thoại cùng Wi-Fi (`$env:AGRI_LAN='1'; node scripts/local.cjs`) hoặc bản công khai (B3), và tiện ích MetaMask của bạn. Claude không có thiết bị này.
