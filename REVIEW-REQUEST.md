# Nhờ rà soát độc lập

Người rà soát nên là người không viết mã dự án. Hãy tự ghi kết quả vào `REVIEW-RESULT.md`: tên, ngày, commit, từng câu trả lời và lỗi tìm được. Nhóm không điền thay.

## Phạm vi

`contracts/AgriChain.sol`, `app/api/`, `lib/upload-auth.ts`, `lib/storage.ts`, `lib/web3.ts`. Bối cảnh ở [THREAT-MODEL.md](THREAT-MODEL.md).

## Câu hỏi

1. **Quyền truy cập.** Có hàm ghi nào gọi được khi không đủ vai trò, tổ chức bị khóa, hoặc không giữ lô không?
2. **Trạng thái.** Có chuỗi lệnh nào đưa lô Sold, Rejected, Compromised hoặc Recalled quay lại trạng thái bán được không?
3. **Reentrancy.** Nhóm cho rằng không áp dụng vì hợp đồng không chuyển ETH và không gọi hợp đồng ngoài. Điều đó đúng không?
4. **Từ chối dịch vụ.** `register` chỉ thêm vào mảng `ids`, không hàm ghi nào duyệt mảng này. Có cách nào làm một hàm tốn gas vượt giới hạn không?
5. **Chen ngang mã bàn giao.** Mã lộ khi `confirmHandover` nằm trong mempool, nhưng chỉ `recipient` gọi được. Có cách chiếm hoặc chặn lô không? Mã ngắn có đoán được từ `codeHash` không, và hậu quả là gì?
6. **Phát lại chữ ký.** Kiểm tra miền EIP-712, `usedReading`, giới hạn một giờ, `s` cao và `v` lạ trong `measureSigned`. Kiểm tra nonce, thời hạn và mã băm nội dung khi tải hồ sơ.
7. **Chuyển quản trị.** `proposeAdmin`, `cancelAdminProposal`, `acceptAdmin` có để lại hai quản trị hoặc không còn quản trị nào không?
8. **Đối chiếu ngoài chuỗi.** API có thể báo khớp khi nội dung IPFS khác mã băm trên chuỗi không?

## Chạy lại

```bash
npm ci
npm test
npm run coverage
npm run verify
```
