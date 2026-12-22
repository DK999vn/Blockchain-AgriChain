'use client'
import {roleNames} from '../../../lib/model'
import type {Batch} from '../../../lib/model'
import {CodeField,Field,Form,ReasonField} from '../components/forms'
import {useApp} from '../context'

// Sample partners shown in Demo Mode, where there are no wallets.
const demoPartners:Record<string,string[]>={carrier:['Xe Cao Nguyên','Xe Ban Mê'],retailer:['Quầy An','Quầy Mộc']}

export function Controls({b}:{b:Batch}){
 const {role,directory,demo}=useApp()
 if(!role)return null
 const target=role==='producer'?'carrier':'retailer'
 const partners:[string,string][]=demo?demoPartners[target].map(x=>[x,x]):directory.members.filter(x=>x.active&&x.role===target).map(x=>[x.address,x.org+' · '+x.address])
 const out:React.ReactNode[]=[]
 if(role==='inspector'&&b.state===1){if(b.match)out.push(<Form key="a" action="approveQuality"/>);out.push(<Form key="r" action="rejectQuality" red><ReasonField/></Form>)}
 if(b.state===2){
  if(b.match&&b.to===role)out.push(<Form key="c" action="confirmHandover"><CodeField/></Form>)
  if(b.owner===role){
   if(role!=='producer')out.push(<Form key="m" action="measure"><h3>Điều kiện bảo quản</h3><p>Ngưỡng cho phép: 15 đến 25 °C, độ ẩm không khí tối đa 65%, độ ẩm hạt tối đa 12,5%. Vượt ngưỡng thì lô bị khóa.</p>
    <div className="trio">{['Nhiệt độ (°C)','Không khí (%)','Hạt (%)'].map((v,i)=><Field key={v} name={'v'+i} title={v} type="number" step="0.1" min={i?0:-100} max={100} defaultValue={[21,58,11][i]}/>)}</div></Form>)
   if(role!=='producer'&&!demo)out.push(<details key="ms"><summary>Gửi số đo có chữ ký cảm biến</summary><Form action="measureSigned"><label>Dữ liệu JSON từ cảm biến<textarea name="reading" required rows={5} spellCheck={false}/></label></Form></details>)
   if(b.to)out.push(<Form key="x" action="cancelHandover"/>)
   else if(role!=='producer'&&!b.measured)out.push(<p key="n" className="notice amber">Cần đo bảo quản trước khi chuyển hoặc bán.</p>)
   else if(b.match)out.push(role==='retailer'?<Form key="s" action="sell"/>:<Form key="h" action="initiateHandover"><h3>Giao cho {roleNames[target]}</h3>
    <label>Đơn vị nhận<select required name="partner" defaultValue=""><option value="">Chọn đối tác</option>{partners.map(([value,name])=><option key={value} value={value}>{name}</option>)}</select></label><CodeField/></Form>)
  }
 }
 if(['producer','inspector'].includes(role)&&b.state!==6)out.push(<details key="rc"><summary>Thu hồi khẩn cấp</summary><Form action="recallBatch" red><ReasonField/></Form></details>)
 return <section className="actions"><h2>Thao tác của {roleNames[role]}</h2>{out.length?out:<p>Không có việc nào cho {roleNames[role].toLowerCase()} ở bước này.</p>}</section>
}
