// Messages for the contract's custom errors (names must match contracts/AgriChain.sol). No ethers import: safe for every bundle.
// Vietnamese messages for every custom error of the contract (names must match contracts/AgriChain.sol).
export const contractErrors:Record<string,string>={
 Unauthorized:'Chỉ quản trị viên được thực hiện thao tác này.',
 WrongRole:'Ví không có vai trò phù hợp cho bước này (hoặc tổ chức đã bị tắt).',
 WrongState:'Lô đang ở trạng thái không cho phép bước này.',
 NotOwner:'Ví này không phải chủ sở hữu hiện tại của lô.',
 NotRecipient:'Ví này không phải người nhận được chỉ định.',
 CodeMismatch:'Mã bàn giao không khớp.',
 BatchExists:'Mã lô đã tồn tại.',
 InvalidId:'Mã lô chỉ gồm A-Z, 0-9 và dấu gạch ngang, tối đa 32 ký tự.',
 HashMismatch:'Mã băm không khớp hồ sơ đã đăng ký.',
 InvalidReason:'Cần nhập lý do (không để trống, tối đa 800 byte).',
 HandoverPending:'Lô đang có một bàn giao chờ xác nhận.',
 NoHandover:'Lô không có bàn giao nào đang chờ.',
 UnknownOrg:'Tổ chức không tồn tại.',
 OrgUnchanged:'Tổ chức đã ở trạng thái này.',
 NotPendingAdmin:'Ví này không phải người được đề cử làm quản trị viên.',
 InvalidProfile:'Dữ liệu khai báo không hợp lệ.',
 InspectionRequired:'Cần đo bảo quản trước khi tiếp tục.',
 InvalidCode:'Mã bàn giao thiếu, quá ngắn hoặc đã được dùng.',
 InvalidSignature:'Chữ ký thiết bị không hợp lệ hoặc thiết bị chưa đăng ký.',
 StaleReading:'Số đo đã quá cũ hoặc có thời gian ở tương lai.',
 ReadingReused:'Số đo đã được gửi trước đó.'
}
// Turns an ethers/MetaMask error into one clear sentence. Reads the decoded error name when the ABI is known,
// otherwise looks for a known name inside the message.
export function explainError(e:any):string{
 if(e?.code==='ACTION_REJECTED'||e?.code===4001)return 'Bạn đã từ chối giao dịch.'
 const named=e?.revert?.name||e?.info?.error?.data?.name
 const found=(named&&contractErrors[named]?named:Object.keys(contractErrors).find(n=>new RegExp('\\b'+n+'\\b').test(String(e?.message||e?.shortMessage||''))))
 return found?contractErrors[found]+' ('+found+')':'Thất bại · '+(e?.shortMessage||e?.message||'lỗi không xác định')
}
