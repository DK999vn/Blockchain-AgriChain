'use client'
import {Field,Form} from '../components/forms'

export function Register({open,onOpen}:{open:boolean;onOpen:()=>void}){
 return <details id="new" open={open} onToggle={e=>{if((e.currentTarget as HTMLDetailsElement).open)onOpen()}}><summary>Đăng ký lô mới</summary>
  <Form action="register"><div className="sheet">
   <fieldset><legend>Lô hàng</legend>
    <Field name="id" title="Mã lô" pattern="[A-Z0-9\-]{1,32}" placeholder="DAKLAK-2605"/>
    <Field name="variety" title="Giống cà phê" placeholder="Robusta Fine"/>
    <div className="pair"><Field name="weight" title="Khối lượng (kg)" type="number" min="0.01" step="0.01"/><Field name="date" title="Ngày thu hoạch" type="date"/></div></fieldset>
   <fieldset><legend>Vùng trồng</legend>
    <Field name="farm" title="Tên nông trại" maxLength={100}/>
    <Field name="area" title="Xã hoặc huyện" placeholder="Cư M’gar"/>
    <div className="pair"><Field name="lat" title="Vĩ độ" type="number" min="-90" max="90" step="any" placeholder="12.86"/><Field name="lng" title="Kinh độ" type="number" min="-180" max="180" step="any" placeholder="108.08"/></div></fieldset>
   <fieldset><legend>Chứng từ</legend>
    <label>Loại chứng từ<select name="kind"><option>VietGAP</option><option>COA</option></select></label>
    <Field name="doc" title="Tệp PDF, PNG hoặc JPG (tối đa 2 MB)" type="file" accept=".pdf,.png,.jpg,.jpeg"/>
    <p className="hint">Hồ sơ lưu trên IPFS, mã băm ghi lên chuỗi. Sau khi đăng ký không sửa được.</p></fieldset>
  </div></Form></details>
}
