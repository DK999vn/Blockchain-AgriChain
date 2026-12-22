'use client'
import {useRef} from 'react'
import {QRCodeSVG} from 'qrcode.react'
import {actionNames,isDanger,readingSource,roleNames} from '../../../lib/model'
import type {Batch} from '../../../lib/model'
import {Badge,Bars,Tx,when} from '../components/widgets'
import {useApp} from '../context'
import {Controls} from './Controls'

function Chart({b,demo}:{b:Batch;demo:boolean}){
 const readings=b.history.filter(x=>x.values).reverse()
 if(!readings.length)return <p>Chưa có dữ liệu đo.</p>
 return <><h3>Điều kiện theo thời gian</h3>{readings.map((x,i)=><article key={i}><small>{when(x.time)} · {roleNames[x.role||'']}{demo?'':' · '+readingSource(x.note)}</small>
  <Bars items={[['Nhiệt (°C)',x.values![0]],['RH (%)',x.values![1]],['Ẩm hạt (%)',x.values![2]]]}/></article>)}</>
}

export function Detail({b}:{b:Batch}){
 const {role,verify,web,demo}=useApp()
 const m:any=b.meta||{},last=b.history.find(x=>x.values),url=web.origin+'/verify/'+b.id
 const danger=isDanger(b)
 const alert=b.state===6?'ĐÃ THU HỒI · '+(b.history[0]?.note??''):danger?'CẢNH BÁO · Không sử dụng':b.state===1?'Chưa được kiểm định':b.owner==='retailer'?'Hồ sơ đã xác thực':'Chưa tới cửa hàng'
 const facts:[string,any][]=[['Sản phẩm','Cà phê Đắk Lắk'],['Nông trại',m.farm],['Hồ sơ',m.kind],['Kiểm định',b.history.some(x=>x.action==='approveQuality')?'Đã duyệt':b.state===3?'Từ chối':'Chưa duyệt'],['Đơn vị',(b as any).holder||m.farm],['Giống cà phê',m.variety],['Vùng trồng',m.area],['Khối lượng',(m.weight||'—')+' kg'],['Thu hoạch',m.date],['Tọa độ EUDR',[m.lat,m.lng].join(', ')],['Đơn vị giữ lô',roleNames[b.owner||'']]]
 const measured=last?last.values!.join(' °C / ').replace(/ °C \/ ([^ ]+) °C \/ /,' °C · $1% RH · ')+'% ẩm hạt':''
 const qrBox=useRef<HTMLDivElement>(null)
 const download=()=>{
  const svg=qrBox.current?.querySelector('svg');if(!svg)return
  const a=document.createElement('a');a.href='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));a.download=b.id+'.svg';a.click()
 }
 const ext=({'application/pdf':'.pdf','image/png':'.png','image/jpeg':'.jpg'} as Record<string,string>)[m.mime]||'.bin'
 return <>
  <a href={'/'+(verify?'verify':role)} className="back">← {verify?'Tra cứu lô khác':'Danh sách lô'}</a>
  <div className="title"><h1>{b.id}</h1><Badge b={b}/></div>
  <div className={'notice '+(danger?'red':b.state===1||b.owner!=='retailer'?'amber':'')}><strong>{alert}</strong><br/>{b.match?'Dữ liệu khớp với mã băm đã lưu.':'Không thể xác minh hồ sơ. Dữ liệu đã thay đổi hoặc không tải được.'} {demo?'Dữ liệu demo, không có giá trị chứng nhận.':''}</div>
  <div className="grid"><div>
   <section><h2>Hộ chiếu cà phê</h2><div className="facts">{facts.map(([k,v])=><div key={k}><small>{k}</small><b>{v}</b></div>)}</div>
    {last&&<p>Gần nhất · {measured}{demo?'':' · '+readingSource(last.note)}</p>}
    {b.issue&&<p className="notice red">{b.issue}</p>}
    {b.match&&<a className="entry" target="_blank" rel="noopener noreferrer" href={`https://www.openstreetmap.org/?mlat=${Number(m.lat)}&mlon=${Number(m.lng)}#map=14/${Number(m.lat)}/${Number(m.lng)}`}>Xem vùng trồng trên bản đồ ↗</a>}
    <Chart b={b} demo={demo}/>
    {m.doc&&b.match?<button id="cert" className="light" onClick={()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([Uint8Array.from(atob(m.doc.split(',')[1]),(c:string)=>c.charCodeAt(0))]));a.download=b.id+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}}>Tải chứng từ gốc ↓</button>:<p>Chưa có chứng từ xác thực</p>}
    <details><summary>{(b as any).alg||'Keccak-256'} · {b.match?'Khớp':'Chưa xác minh'}</summary><code>{b.digest}</code>{b.cid&&<p>IPFS · {b.cid}</p>}</details></section>
   <section><h2>Nhật ký hành trình</h2>{b.history.map((x,i)=><article key={i}><b>{actionNames[x.action]} {x.values?x.values.join(' / '):''}</b><small>{roleNames[x.role||'']} · {when(x.time)}</small>{x.values?(demo?'':readingSource(x.note)):x.note}<Tx x={x}/></article>)}</section>
  </div>
  <aside><Controls b={b}/>
   <section className="center"><h2>Mã truy xuất</h2><div id="qr" ref={qrBox}><QRCodeSVG value={url} size={180} marginSize={4} title={'Mã QR mở hộ chiếu lô '+b.id}/></div><a href={url}>Mở hộ chiếu ↗</a>
    <p>QR xác minh hồ sơ lô, không chứng minh từng gói hàng là thật.</p>
    <button className="light" id="download" onClick={download}>Tải QR</button> <button className="light" id="print" onClick={()=>window.print()}>In hộ chiếu</button></section></aside></div>
 </>
}
