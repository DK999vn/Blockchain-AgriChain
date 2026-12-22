// Shared types and pure helpers for the AgriChain UI.
export type Role='admin'|'producer'|'inspector'|'carrier'|'retailer'
export type HistoryItem={actor:string;tx:string;block:number;time:number;role?:string;org?:string;action:string;note?:string;values?:number[]|null}
export type Meta={id:string;area:string;variety:string;weight:string|number;date:string;lat:string;lng:string;farm:string;kind:string;mime:string;doc?:string}
export type Batch={
 id:string;state:number;owner?:string;holder?:string;ownerAddress:string;producer:string;measured:boolean;to?:string|null;recipient:string
 digest:string;cid:string;meta:Meta|null;match:boolean;issue:string;history:HistoryItem[]
}
export type Member={address:string;org:string;role:string;active:boolean;assigned?:boolean}
export type Directory={organizations:{org:string;enabled:boolean}[];members:Member[];permissions:any[];administrator?:string;pendingAdmin?:string;devices?:{address:string;enabled:boolean}[];block?:number}
export type Wallet={address:string;role?:string;balance:string;chain:number}

export const roleNames:Record<string,string>={admin:'Quản trị',producer:'Nông trại',inspector:'Kiểm định',carrier:'Vận chuyển',retailer:'Cửa hàng'}
export const roleKeys=Object.keys(roleNames)
// Demo Mode has no wallets, so no administrator pages.
export const rolesFor=(demo:boolean):Record<string,string>=>demo?Object.fromEntries(Object.entries(roleNames).filter(([k])=>k!=='admin')):roleNames
export const actionNames:Record<string,string>={createOrg:'Tạo tổ chức',enableOrg:'Kích hoạt lại',disableOrg:'Tạm khóa tổ chức',assign:'Cấp quyền',revoke:'Thu hồi quyền',proposeAdmin:'Đề cử quản trị viên mới',cancelAdminProposal:'Hủy đề cử',acceptAdmin:'Nhận quyền quản trị',enableDevice:'Đăng ký cảm biến',disableDevice:'Gỡ cảm biến',register:'Đăng ký lô',approveQuality:'Duyệt chất lượng',rejectQuality:'Từ chối',initiateHandover:'Bắt đầu bàn giao',confirmHandover:'Xác nhận nhận hàng',cancelHandover:'Hủy bàn giao',measure:'Ghi chỉ số',measureSigned:'Gửi số đo có chữ ký',sell:'Xác nhận đã bán',recallBatch:'Thu hồi lô'}
export const stateNames=['Không rõ','Chờ duyệt','Đã duyệt','Từ chối','Vi phạm bảo quản','Đã bán','Đã thu hồi']
export const confirmable=['createOrg','disableOrg','enableOrg','assign','revoke','proposeAdmin','cancelAdminProposal','acceptAdmin','enableDevice','disableDevice','initiateHandover','confirmHandover','approveQuality','recallBatch','sell','rejectQuality']

export const statusOf=(b:Batch)=>b.state===6?'Đã thu hồi':!b.match?'Hồ sơ không khớp':b.state===2?(b.to?'Chờ nhận':b.owner==='carrier'?'Đang vận chuyển':b.owner==='retailer'?'Tại cửa hàng':stateNames[2]):stateNames[b.state]
export const isDanger=(b:Batch)=>!b.match||[3,4,6].includes(b.state)
export const tone=(b:Batch)=>isDanger(b)?'red':b.state===1||b.to?'amber':''
// Where a reading came from: signed by a registered sensor, or typed in by the holder.
export const readingSource=(note?:string)=>note==='device-signed'?'Cảm biến ký':'Tự khai'
export const shortAddr=(a:string)=>a.slice(0,6)+'…'+a.slice(-4)

// The road of a lot. A stopped lot (rejected, compromised, recalled) keeps the last stage it reached.
export const stages=['Chờ kiểm định','Tại nông trại','Đang vận chuyển','Tại cửa hàng','Đã bán']
export function stageOf(b:Batch){
 const did=(a:string)=>b.history.some(x=>x.action===a)
 if(b.state===5||did('sell'))return 4
 if(b.owner==='retailer')return 3
 if(b.owner==='carrier')return 2
 return b.state===2||did('approveQuality')?1:0
}
// What the holder of a role has to do next with a lot; empty when it is someone else's turn.
export function taskOf(b:Batch,role:string,account=''){
 const mine=(a?:string)=>!account||a?.toLowerCase()===account.toLowerCase()
 if(role==='inspector')return b.state===1?'Kiểm định hồ sơ':''
 if(b.state!==2)return ''
 if(b.to===role)return mine(b.recipient)?'Xác nhận nhận hàng':''
 if(b.owner!==role||b.to||!mine(b.ownerAddress))return ''
 if(role==='producer')return 'Bàn giao cho đơn vị vận chuyển'
 if(!b.measured)return 'Đo điều kiện bảo quản'
 return role==='carrier'?'Bàn giao cho cửa hàng':'Bán cho khách'
}
