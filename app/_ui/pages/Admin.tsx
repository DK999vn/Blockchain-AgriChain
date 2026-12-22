'use client'
import {roleNames} from '../../../lib/model'
import {Field,Form} from '../components/forms'
import {Copy} from '../components/widgets'
import {useApp} from '../context'

export function Admin(){
 const {directory,account}=useApp()
 const active=directory.members.filter(x=>x.assigned&&x.role!=='admin')
 const groups=directory.organizations.filter(x=>x.org!=='AgriChain')
 const enabled=groups.filter(x=>x.enabled),disabled=groups.filter(x=>!x.enabled)
 const orgSelect=(label:string,items:typeof groups)=><label>{label}<select name="org" required defaultValue=""><option value="">Chọn tổ chức</option>{items.map(x=><option key={x.org}>{x.org}</option>)}</select></label>
 const devices=(directory.devices||[]).filter(x=>x.enabled),pending=directory.pendingAdmin
 const address=(title:string)=><Field name="wallet" title={title} pattern="0x[a-fA-F0-9]{40}"/>
 return <div className="admin">
  <section><h2>Đơn vị và ví</h2><p>Ví bị thu hồi quyền chỉ được cấp lại đúng đơn vị và vai trò cũ.</p>
   <ul className="members">{directory.members.map(x=><li key={x.address+x.role}><b>{x.org}</b><span>{roleNames[x.role]}</span><span className={'tag '+(x.active?'':'red')}>{x.active?'Hoạt động':'Đã khóa'}</span><Copy value={x.address}/></li>)}</ul></section>
  <div className="desks">
   <section><h2>Cấp quyền cho ví</h2><Form action="assign">{orgSelect('Tổ chức nhận quyền',enabled)}<Field name="wallet" title="Địa chỉ ví" pattern="0x[a-fA-F0-9]{40}" placeholder="0x…"/>
    <label>Vai trò<select name="level">{['inspector','producer','carrier','retailer'].map((v,i)=><option key={v} value={i+1}>{roleNames[v]}</option>)}</select></label></Form>
    {active.length>0&&<><h3>Thu hồi quyền của một ví</h3><Form action="revoke" red><select required name="wallet" aria-label="Ví cần tạm khóa" defaultValue=""><option value="">Chọn ví</option>{active.map(x=><option key={x.address} value={x.address}>{x.org}, {x.address}</option>)}</select></Form></>}</section>
   <section><h2>Tổ chức</h2><Form action="createOrg"><Field name="org" title="Tên tổ chức mới" maxLength={36}/></Form>
    {enabled.length>0&&<Form action="disableOrg" red>{orgSelect('Tạm khóa tất cả ví trong tổ chức',enabled)}</Form>}
    {disabled.length>0&&<Form action="enableOrg">{orgSelect('Khôi phục tổ chức',disabled)}</Form>}</section>
   <section><h2>Cảm biến bảo quản</h2><p>Số đo do cảm biến đã đăng ký ký tên được đánh dấu riêng, vì người giữ lô không thể tự sửa.</p>
    <Form action="enableDevice">{address('Địa chỉ khóa của cảm biến')}</Form>
    {devices.length>0?<><ul className="members">{devices.map(x=><li key={x.address}><b>Đang hoạt động</b><Copy value={x.address}/></li>)}</ul><Form action="disableDevice" red><select required name="wallet" aria-label="Cảm biến cần gỡ" defaultValue=""><option value="">Chọn cảm biến cần gỡ</option>{devices.map(x=><option key={x.address}>{x.address}</option>)}</select></Form></>:<p>Chưa có cảm biến nào.</p>}</section>
   <section><h2>Chuyển quyền quản trị</h2><p>Quản trị viên hiện tại đề cử, sau đó ví được đề cử tự nhận quyền. Ví nhận phải chưa từng có vai trò. Quản trị viên cũ mất quyền vĩnh viễn.</p>
    <h3>Quản trị viên hiện tại</h3><Copy value={directory.administrator}/>
    {pending?<><p className="notice amber">Đang chờ ví được đề cử nhận quyền.</p><Copy value={pending}/>
     {account.toLowerCase()===pending.toLowerCase()?<Form action="acceptAdmin"/>:<Form action="cancelAdminProposal" red/>}</>:<Form action="proposeAdmin">{address('Ví quản trị viên mới')}</Form>}</section>
  </div></div>
}
