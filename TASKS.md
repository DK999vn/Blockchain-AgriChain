# Việc còn lại để hoàn thành dự án

Trạng thái hiện tại: G0–G3 đã xong và có bằng chứng trong `evidence/`. G4 bị chặn (cần dữ liệu của người dùng, xem `BLOCKED.md`). G5, G6 và phần chạy lại cuối chưa làm.

## A. Việc có thể làm ngay

### G5: Tài liệu và CI
1. Viết `scripts/docs-sync.mjs`: lấy số test, số assertion, kích thước bytecode, gas từ `evidence/` và so với README/ACCEPTANCE. CI fail nếu lệch.
2. Sửa các chỗ cũ: README và ACCEPTANCE còn nhắc `public/ui.js`, `style.css`, `deploy-pages`, `.tools`, số "61/65 test", tên hàm và hash cũ.
3. Gộp bớt AUDIT, QA, WEB3, DEMO, DEMO-SCRIPT, ACCEPTANCE; thêm mục lục ở README; bỏ phần tự chấm điểm trong ACCEPTANCE.
4. Ghi vào README/DEPLOY-PUBLIC: các biến `AGRI_*` mới, luồng upload có chữ ký, lỗi tùy chỉnh mới, hàm mới của contract, mức gas tăng 27%, test live phải cách nhau ít nhất 60 giây.
5. CI GitHub Actions: lint, typecheck, build, security, a11y, hardhat test, coverage. Slither không còn `|| true`, fail từ mức Medium trở lên, kèm danh sách bỏ qua có lý do. Ghi rõ "CI chưa chạy trên GitHub" cho đến khi chạy thật.
6. `package.json`: ghim phiên bản `kubo` (đang là `latest`), thêm `engines`, dọn tên script.
7. Thêm script tải và kiểm tra checksum MetaMask (extension đã chuyển ra ngoài repo; `scripts/local.cjs` vẫn tìm ở `.metamask/ext`).

### G6: Chuẩn bị review
8. Viết `REVIEW-REQUEST.md`: access control, vì sao reentrancy không áp dụng, DoS qua mảng id, front-running mã bàn giao, replay chữ ký. Không tự điền `REVIEW-RESULT.md`.

### Chạy lại cuối
9. Chạy lại toàn bộ và lưu log vào `evidence/`: hardhat test, coverage, qa, security, a11y, live, persistence, mode-check, viewport.
10. Viết `FINAL-REPORT.md`: bảng từng mục với 3 trạng thái (xong có bằng chứng / xong một phần / bị chặn), đường dẫn bằng chứng, điểm tự ước lượng. Điểm dưới 9 khi G4 và G6 còn bị chặn.

## B. Việc cần người dùng làm

| Việc | Cần gì |
|---|---|
| **G4**: deploy Sepolia, Pinata, web công khai | RPC Sepolia, ví deploy test có ETH test, 4 địa chỉ vai trò, Pinata JWT, key Etherscan, Vercel/Netlify. Đặt qua biến môi trường, không ghi vào file. |
| **G6**: người review độc lập | Một người thật đọc `REVIEW-REQUEST.md` và tự điền kết quả. |
| Quét QR bằng điện thoại thật, MetaMask cá nhân | Thiết bị thật. |
| Echidna/Foundry (kiểm thử bất biến) | Cho phép tải về hoặc cài sẵn. |
| Site Cloudflare đang chạy bản cũ | Redeploy. Bản demo mới cần chạy cùng `demo.cjs`, không còn là file tĩnh thuần. |

## C. Ghi chú đã biết
- Việc chuyển quyền admin (`proposeAdmin`/`acceptAdmin`) chưa có form trong giao diện.
- Bộ test live dùng giới hạn 60 yêu cầu/phút mỗi IP; chạy cách nhau ít nhất 60 giây.
