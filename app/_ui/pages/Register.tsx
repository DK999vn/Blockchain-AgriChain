'use client'
import {Field,Form} from '../components/forms'

export function Register({open,onOpen}:{open:boolean;onOpen:()=>void}){
 return <details id="new" open={open} onToggle={e=>{if((e.currentTarget as HTMLDetailsElement).open)onOpen()}}><summary>Đăng ký lô mới</summary>
  <Form action="register"><div className="facts">
   <Field name="id" title="Mã lô" pattern="[A-Z0-9\-]{1,32}" placeholder="DL-2609"/>
   <Field name="farm" title="Tên nông trại" maxLength={100}/>
   <label>Chứng từ<select name="kind"><option>VietGAP</option><option>COA</option></select></label>
   <Field name="area" title="Vùng trồng"/><Field name="variety" title="Giống cà phê"/>
   <Field name="weight" title="Khối lượng (kg)" type="number" min="0.01" step="0.01"/>
   <Field name="date" title="Ngày thu hoạch" type="date"/>
   <Field name="lat" title="Vĩ độ" type="number" min="-90" max="90" step="any"/>
   <Field name="lng" title="Kinh độ" type="number" min="-180" max="180" step="any"/>
   <Field name="doc" title="VietGAP / COA · tối đa 2 MB" type="file" accept=".pdf,.png,.jpg,.jpeg"/>
  </div></Form></details>
}
