# AgriChain – Mô hình đe dọa

Phạm vi: hợp đồng `contracts/AgriChain.sol`, API Next.js (`app/api`) và quy trình IPFS. Chưa có kiểm toán độc lập (xem `REVIEW-REQUEST.md`).

## 1. Tài sản cần bảo vệ

| Tài sản | Vì sao quan trọng |
|---|---|
| Hash hồ sơ lô (`metadataHash`) và CID | Cơ sở để người tiêu dùng phát hiện hồ sơ bị sửa |
| Trạng thái lô và lịch sử sự kiện | Hành trình Missing → Pending → Approved → ... → Sold/Recalled |
| Quyền theo vai trò | Chỉ đúng người được đăng ký, duyệt, bàn giao, đo, bán, thu hồi |
| Khóa quản trị viên | Cấp/thu hồi mọi vai trò, đăng ký khóa thiết bị |
| Uy tín thương hiệu | Lô bị thu hồi phải hiển thị cảnh báo ngay |

## 2. Tác nhân

| Tác nhân | Tin cậy | Có thể làm gì |
|---|---|---|
| Admin | Tin cậy cao (một ví hoặc Safe) | tạo/tắt tổ chức, cấp/thu hồi vai trò, đăng ký thiết bị, chuyển quyền admin. Không thao tác lô |
| Inspector | Tin cậy theo tổ chức | duyệt/từ chối lô, thu hồi mọi lô |
| Producer | Tin cậy một phần | đăng ký lô của mình, bàn giao, thu hồi lô của mình |
| Carrier, Retailer | Tin cậy một phần | nhận bàn giao, tự khai số đo (hoặc số đo có chữ ký thiết bị), bán |
| Người tiêu dùng | Không tin cậy, không ví | chỉ đọc |
| Người lạ trên mạng | Không tin cậy | gọi bất kỳ hàm công khai, gọi API, đọc mọi sự kiện, chạy mempool |
| Nhà vận hành máy chủ web | Tin cậy cho tính sẵn sàng, không cho tính toàn vẹn | có thể từ chối phục vụ nhưng không thể giả hash |

## 3. Giả định tin cậy

1. Mạng blockchain (Hardhat local, hoặc Sepolia) cung cấp tính toàn vẹn và thứ tự giao dịch. Hardhat local do một máy duy nhất điều khiển nên **không** có bảo đảm phân tán.
2. Admin giữ khóa an toàn. Khuyến nghị dùng Safe multisig làm admin (`proposeAdmin` rồi `acceptAdmin` từ Safe) thay vì một ví thường.
3. Inspector kiểm tra hồ sơ thật trước khi gọi `approveQuality`.
4. Keccak-256 và ECDSA an toàn; IPFS CID trỏ đúng nội dung (nội dung được băm lại để đối chiếu).

## 4. Giới hạn trung thực (không do mã nguồn giải quyết được)

| Giới hạn | Hậu quả | Giảm thiểu hiện có / đề xuất |
|---|---|---|
| **Số đo nhiệt độ, độ ẩm do Carrier/Retailer tự khai** qua `measure`: không có oracle | Người giữ lô có thể khai số đẹp hơn thực tế, hoặc cố ý khai xấu để khóa lô đối thủ | Đã thêm `measureSigned`: số đo ký EIP-712 bởi khóa thiết bị do admin đăng ký, có hạn tuổi 1 giờ, chống phát lại. Khóa thiết bị phải nằm trong cảm biến chống can thiệp, việc này nằm ngoài hợp đồng. `measure` tự khai vẫn còn để tương thích, nên giao diện ghi rõ "Cảm biến ký" hoặc "Tự khai" |
| **Hợp đồng chỉ so hash**, không xác minh chứng chỉ VietGAP/COA là thật | Hồ sơ giả nhưng nhất quán vẫn được ghi | Inspector chịu trách nhiệm đối chiếu. Hướng mở rộng: tổ chức chứng nhận ký hồ sơ (EIP-712) và hợp đồng kiểm chữ ký |
| QR có thể bị sao chép sang sản phẩm khác | Hộ chiếu thật gắn lên hàng giả | Cần bao bì chống sao chép/mã dùng một lần. Ngoài phạm vi |
| Quyền riêng tư: mọi sự kiện công khai, hồ sơ trên IPFS công khai | Lộ thông tin nông trại | Chỉ đưa dữ liệu được phép công khai vào hồ sơ |
| Admin tập trung | Admin xấu có thể cấp vai trò cho ví của mình | Dùng Safe, theo dõi sự kiện `Permission` |
| IPFS `--offline` trong bản demo | CID không tải được từ máy khác | Dùng Pinata/daemon khi triển khai thật |

## 5. Phân tích theo mối đe dọa

| Mối đe dọa | Đánh giá | Bằng chứng |
|---|---|---|
| Truy cập trái phép vào hàm ghi | Mỗi hàm có kiểm tra vai trò (`onlyAdmin`, `onlyRole`, chủ sở hữu, người nhận) và lỗi riêng | `test/chain-extra.js`, `test/chain-v2.js` |
| **Reentrancy** | Không áp dụng: hợp đồng không gửi ETH, không gọi hợp đồng ngoài, không có callback (`ecrecover` là precompile). Mọi hàm đều cập nhật trạng thái trước khi phát sự kiện | rà soát mã, Slither không báo |
| **DoS do mảng `ids`** | `register` chỉ `push` (O(1)). Không hàm ghi nào duyệt `ids`. Đọc dùng `list(offset,limit)` có phân trang. Rủi ro còn lại: client quét sự kiện toàn bộ, nay API dùng chỉ mục tăng dần | `test/chain-v2.js` (phân trang), API |
| **Front-running mã bàn giao** | Chỉ băm của mã được đưa lên chuỗi trong `initiateHandover`. Mã gốc lộ ra khi người nhận gọi `confirmHandover`, nhưng lúc đó người nhận chính danh phải là `msg.sender` (`b.recipient`), nên kẻ chen ngang không thể xác nhận thay. Kẻ chen trước `initiateHandover` bằng cùng băm chỉ đốt mã (mã chỉ dùng một lần) chứ không lấy được lô, vì phải là chủ sở hữu | `NotRecipient`, `spent`, test bàn giao |
| **Người nhận dò mã bàn giao ngắn** | Băm của mã là công khai và hợp đồng chỉ đòi tối thiểu 6 ký tự, nên chính người nhận được chỉ định có thể thử hết các mã ngắn và xác nhận khi chưa nhận hàng. **Chưa chặn được.** Cách giảm: bên giao dùng mã ngẫu nhiên từ 16 ký tự và chỉ đưa mã khi giao hàng | `node scripts/code-strength.cjs`: hết 1.000.000 mã 6 chữ số trong khoảng 11 giây |
| **Phát lại chữ ký** | `measureSigned` ký trên miền EIP-712 (chainId + địa chỉ hợp đồng) nên không dùng lại giữa mạng hoặc hợp đồng khác. Cùng một số đo chỉ nhận một lần (`usedReading`). Từ chối `s` cao và `v` lạ (chống malleability). Chữ ký quá 1 giờ bị từ chối | `test/chain-v2.js` |
| Phát lại chữ ký tải hồ sơ (API) | Có nonce một lần, thời hạn, địa chỉ ký phải là Producer đang bật | `scripts/security-check.mjs` |
| Mã băm không khớp / hồ sơ bị sửa sau khi duyệt | `approveQuality` đòi hash trùng. Hash/CID không có hàm nào ghi đè. API/UI băm lại nội dung IPFS để báo Hash Mismatch | test bất biến |
| Quyền thay đổi giữa chừng | `confirmHandover` kiểm lại vai trò cả người gửi và người nhận (đúng chặng Producer→Carrier hoặc Carrier→Retailer) | `test/chain-v2.js` |
| Mất quyền quản trị | `proposeAdmin`/`acceptAdmin` hai bước, ví nhận phải sạch quyền; admin cũ mất Admin vĩnh viễn | `test/chain-v2.js` |
| Timestamp miner | Chỉ dùng cho chặn ngày thu hoạch ở tương lai và tuổi số đo (sai lệch vài giây không đáng kể). Slither báo mức Low, chủ ý | `TESTING.md, mục Slither` |
| Số học | Solidity 0.8.24 kiểm tra tràn; ép kiểu số đo có kiểm tra khoảng | test biên + fuzz |

## 6. Lộ trình (chưa làm)

- Chữ ký tổ chức chứng nhận cho hồ sơ (kiểm tra nguồn phát hành chứng từ).
- Kiểm toán độc lập, Echidna/Foundry invariant.
- Quản trị bằng Safe trên mạng thật, timelock cho thay đổi vai trò.
