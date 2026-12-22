# AgriChain • Biên bản kiểm thử 21/12/2026

**Chưa đủ điều kiện nghiệm thu Web3.** Chấm tạm 68/100 theo bằng chứng hiện có. Nghiệp vụ 22/25, hợp đồng 12/20, Web3 thực tế 4/20, giao diện 12/15, kiểm thử 9/10, tài liệu 9/10. Điểm thể hiện phần triển khai và khả năng kiểm chứng, không thay thế thang của giảng viên.

Node 24.24 trên môi trường ChatGPT. D là demo HTTP, M là mô phỏng thành phần, H là HTML với DOM giả trong Node. PASS có giá trị trong phạm vi cột thực tế. Số thứ tự tham chiếu evidence/http.log. M và H xem evidence/qa.log. Dashboard 8 lô từng mở trên Edge trước khi chuyển môi trường. Chưa lưu được ảnh chụp. Không dùng ảnh dựng thay bằng chứng.

| ID | Ca thử | Kỳ vọng | Thực tế | Kết quả | Bằng chứng |
|---|---|---|---|---|---|
|01|Hồ sơ đúng|Tạo được|D 200|PASS|11|
|02|Thiếu dữ liệu, ngày, GPS, kg sai|Từ chối|D 400|PASS|2,5–10|
|03|Trùng mã|Từ chối|D 400|PASS|12|
|04|MIME sai|Từ chối|D 400|PASS|3|
|05|Quá 2 MiB|Từ chối|D 400|PASS|4|
|06|Duyệt|Thành công|D 200|PASS|15|
|07|Từ chối|Không duyệt lại|D 200 rồi 400|PASS|32–33|
|08|Sai quyền|Chặn|D 400|PASS|14,17|
|09|Bàn giao|Đổi người giữ|D nhận cả hai chặng|PASS|19,25|
|10|Sai mã|Chặn|D 400|PASS|18|
|11|Tái dùng mã|Chặn|D 400|PASS|22|
|12|Bỏ đo|Không giao hoặc bán|D 400|PASS|20,26|
|13|Nhiệt cao|Khóa|D trạng thái 4|PASS|37–41|
|14|RH cao|Khóa|D trạng thái 4|PASS|39–40|
|15|Bán|Đã bán|D trạng thái 5|PASS|28–29|
|16|Bán lô khóa|Chặn|D 400|PASS|38|
|17|Thu hồi|Chặn khi đang giao và sau bán|D 200 rồi 400|PASS|30–31,34–36|
|18|Quét QR|Mở đúng lô|ZBar đọc đúng 3 URL, truy xuất đúng trạng thái API. Chưa thử camera thật|PASS phần mềm|qr.log|
|19|Sửa hồ sơ|Phát hiện|D match=false|PASS|47|
|20|Mất blockchain|Hiện lỗi|M phát sinh lỗi RPC và nhận 503, chưa ngắt node thật|PASS M|qa.log|
|21|Mất IPFS|Vẫn thấy thu hồi|M giữ lý do|PASS M|mock.log|
|22|Sai mạng|Không ký|M từ chối|PASS M|mock.log|
|23|Ví từ chối|Báo hủy|M nhận lỗi 4001, chưa xem thông báo thật|CHƯA ĐỦ|mock.log|
|24|Tải lại|Giữ dữ liệu|H render lại cùng kho|PASS H|qa.log|
|25|Khởi động lại|Giữ thu hồi|D đọc lại trạng thái 6|PASS|46|
|26|Mobile|Không tràn|Chưa có Chromium chạy được|BLOCKED|browser.log|
|27|Nhiều ví|Phân quyền độc lập|Có test Solidity chưa chạy|BLOCKED|hardhat.log|
|28|Dashboard sau giao dịch|Lọc và đếm đúng|Chưa chạy E2E|BLOCKED|browser.log|

## Chặn nghiệm thu
Registry HTTP 403 khiến npm không tạo được lockfile. Hardhat, solc, Next, Kubo và Playwright chưa cài. Các lệnh test, build và browser chưa qua, xem evidence/*.log. Chưa có địa chỉ hợp đồng triển khai, chữ ký MetaMask thật, biên nhận, upload thật, thử QR bằng máy ảnh, ảnh responsive hoặc kết luận an toàn sản xuất. QR thử nghiệm trong evidence trỏ tới cổng test tạm thời đã dừng.

## Thay đổi và giới hạn
Đã bổ sung bắt buộc đo từng chặng, mã dùng một lần, tách quản trị, tổ chức theo tên gắn ví, kiểm tra dữ liệu, lọc và biểu đồ, hộ chiếu và explorer. Xem AUDIT.md. Đã thêm tổ chức độc lập, chưa thử bộ lọc lô liên quan đến ví trên mạng thật. Mọi giao dịch cần hợp đồng kiểm tra quyền. Demo dùng vai trò do người thử chọn. Kiểm tra file theo chữ ký và kích thước không thay thế quét mã độc. Mỗi lô có một QR, một chứng từ và dữ liệu đo nhập thủ công. Ghi nhận thu hồi có thể chậm do chu kỳ đọc. Cần kiểm tra lại Web3 thực trước khi nộp.

## Kiểm tra lại trong ChatGPT
Năm bước đầu trong evidence/run.json đều trả mã 0. Bước cài trình duyệt không chạy được do thiếu module Playwright. Nhật ký npm ghi HTTP 403. Đã kiểm tra xử lý sự kiện đình chỉ tổ chức và gọi hàm quản trị ở lớp mô phỏng, chưa thực thi Solidity. Ba ảnh QR thực nằm trong evidence, được giải mã độc lập bằng ZBar rồi truy vấn HTTP và API. Đây không phải ảnh màn hình trình duyệt. Chưa tăng điểm nghiệm thu vì chưa có biên nhận EVM, Kubo thật hay bằng chứng trình duyệt mới.
