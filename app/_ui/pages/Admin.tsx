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
 return <><section><h2>Tổ chức và ví</h2><p>Ví bị thu hồi chỉ được cấp lại đúng tổ chức và vai trò cũ. Kiểm tra lô đang giữ trước khi tạm khóa ví.</p>
  <Form action="createOrg"><Field name="org" title="Tên tổ chức mới" maxLength={36}/></Form>
  {enabled.length>0&&<Form action="disableOrg" red>{orgSelect('Tạm khóa tất cả ví trong tổ chức',enabled)}</Form>}
  {disabled.length>0&&<Form action="enableOrg">{orgSelect('Khôi phục tổ chức',disabled)}</Form>}
  <Form action="assign">{orgSelect('Tổ chức nhận quyền',enabled)}<Field name="wallet" title="Ví Ethereum" pattern="0x[a-fA-F0-9]{40}"/>
   <label>Vai trò<select name="level">{['inspector','producer','carrier','retailer'].map((v,i)=><option key={v} value={i+1}>{roleNames[v]}</option>)}</select></label></Form>
  {active.length>0&&<Form action="revoke" red><select required name="wallet" aria-label="Ví cần tạm khóa" defaultValue=""><option value="">Chọn ví tạm khóa</option>{active.map(x=><option key={x.address} value={x.address}>{x.org} · {x.address}</option>)}</select></Form>}
  {directory.members.map(x=><article key={x.address+x.role}>{x.org} · {roleNames[x.role]} · {x.active?'Hoạt động':'Đã khóa'}<Copy value={x.address}/></article>)}
 </section>
 <section><h2>Chuyển quyền quản trị</h2><p>Gồm hai giao dịch: quản trị viên hiện tại đề cử, sau đó ví được đề cử tự nhận quyền. Ví nhận phải chưa từng có vai trò. Quản trị viên cũ mất quyền vĩnh viễn.</p>
  <p>Quản trị viên hiện tại</p><Copy value={directory.administrator}/>
  {pending?<><p className="notice amber">Đang chờ ví được đề cử nhận quyền.</p><Copy value={pending}/>
   {account.toLowerCase()===pending.toLowerCase()?<Form action="acceptAdmin"/>:<Form action="cancelAdminProposal" red/>}</>:<Form action="proposeAdmin">{address('Ví quản trị viên mới')}</Form>}
 </section>
 <section><h2>Cảm biến bảo quản</h2><p>Số đo có chữ ký EIP-712 của cảm biến đã đăng ký được đánh dấu riêng, vì người giữ lô không thể tự sửa.</p>
  <Form action="enableDevice">{address('Địa chỉ khóa của cảm biến')}</Form>
  {devices.length>0?<><Form action="disableDevice" red><select required name="wallet" aria-label="Cảm biến cần gỡ" defaultValue=""><option value="">Chọn cảm biến cần gỡ</option>{devices.map(x=><option key={x.address}>{x.address}</option>)}</select></Form>
   {devices.map(x=><article key={x.address}>Đang hoạt động<Copy value={x.address}/></article>)}</>:<p>Chưa có cảm biến nào.</p>}
 </section></>
}
