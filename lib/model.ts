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

export function statistics(items:Batch[]){
 const defs:[string,number|string][]=[['Tổng lô',0],['Chờ duyệt',1],['Đã duyệt',2],['Đang vận chuyển','carrier'],['Đã giao','retailer'],['Đã bán',5],['Từ chối',3],['Thu hồi',6],['Vi phạm',4]]
 return defs.map(([k,v],i)=>[k,!i?items.length:items.filter(b=>typeof v==='string'?b.state===2&&b.owner===v:b.state===v).length] as [string,number])
}
