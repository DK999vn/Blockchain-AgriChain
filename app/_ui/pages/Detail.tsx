'use client'
import {useRef} from 'react'
import type {CSSProperties} from 'react'
import {QRCodeSVG} from 'qrcode.react'
import {actionNames,isDanger,readingSource,roleNames} from '../../../lib/model'
import type {Batch,HistoryItem} from '../../../lib/model'
import {Badge,Gauges,Tx,when} from '../components/widgets'
import {Stage3D} from '../components/Stage3D'
import {useApp} from '../context'
import {Controls} from './Controls'

const day=(t:number)=>new Date(t).toLocaleDateString('vi-VN')
// The five stops of a lot with who confirmed each one and when.
function Journey({b}:{b:Batch}){
 const {demo}=useApp()
 const find=(action:string,role?:string)=>b.history.find(x=>x.action===action&&(!role||x.role===role))
 const stops=[['Đăng ký',find('register')],['Kiểm định',find('approveQuality')],['Vận chuyển',find('confirmHandover','carrier')],['Cửa hàng',find('confirmHandover','retailer')],['Bán cho khách',find('sell')]] as [string,HistoryItem|undefined][]
 const halted=isDanger(b),at=Math.max(0,stops.findLastIndex(([,x])=>x))
 return <ol className={'journey '+(halted?'halted':'')} style={{'--at':at} as CSSProperties}>{stops.map(([name,x],i)=><li key={name} className={x?'done':''} style={{'--i':i} as CSSProperties}>{i===0&&<span className="cargo" aria-hidden="true"><svg viewBox="0 0 58 34"><path d="M2 6h34v20H2z" fill="#C9965E"/><path d="M2 12h34v4H2z" fill={halted?'#B3141B':'#0E5A45'}/><path d="M38 11h10l8 9v6H38z" fill={halted?'#B3141B':'#0E5A45'}/><path d="M42 14h5l4 6h-9z" fill="#A6DCEB"/><g fill="#2B1511"><circle cx="13" cy="27" r="6"/><circle cx="45" cy="27" r="6"/></g></svg></span>}<b>{name}</b><small>{x?(demo?'':(x.org||roleNames[x.role||''])+', ')+day(x.time):halted?'Đã dừng':'Chưa tới'}</small></li>)}</ol>
}
export function Detail({b}:{b:Batch}){
 const {role,verify,web,demo}=useApp()
 const m:any=b.meta||{},last=b.history.find(x=>x.values),url=web.origin+'/verify/'+b.id
 const danger=isDanger(b)
 const alert=b.state===6?'Đã thu hồi: '+(b.history[0]?.note??''):danger?'Cảnh báo: không sử dụng':b.state===1?'Chưa được kiểm định':b.owner==='retailer'?'Hồ sơ đã xác thực':'Chưa tới cửa hàng'
 const facts:[string,any][]=[['Giống cà phê',m.variety],['Khối lượng',(m.weight||'—')+' kg'],['Ngày thu hoạch',m.date?day(Date.parse(m.date)):'—'],['Nông trại',m.farm],['Vùng trồng',m.area],['Tọa độ',[m.lat,m.lng].filter(Boolean).join(', ')],['Chứng từ',m.kind],['Kiểm định',b.history.some(x=>x.action==='approveQuality')?'Đã duyệt':b.state===3?'Từ chối':'Chưa duyệt'],['Đang giữ lô',[b.holder,roleNames[b.owner||'']].filter(Boolean).join(', ')]]
 const qrBox=useRef<HTMLDivElement>(null)
 const download=()=>{
  const svg=qrBox.current?.querySelector('svg');if(!svg)return
  const a=document.createElement('a');a.href='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg));a.download=b.id+'.svg';a.click()
 }
 const ext=({'application/pdf':'.pdf','image/png':'.png','image/jpeg':'.jpg'} as Record<string,string>)[m.mime]||'.bin'
 return <>
  <a href={'/'+(verify?'verify':role)} className="back">{verify?'Tra cứu lô khác':'Về danh sách lô'}</a>
  <div className="passport">
   <div className="ticket"><Stage3D className="sack" label={'Bao cà phê 3D in mã lô '+b.id} load={async c=>{await document.fonts.load('800 100px "Big Shoulders Variable"','ĐẮK '+b.id);return (await import('../three/sack')).mount(c,b.id,b.state===6?'ĐÃ THU HỒI':danger?'KHÔNG DÙNG':'')}}/><div><p>Hộ chiếu cà phê Đắk Lắk</p><h1 className="lot">{b.id}</h1><Badge b={b}/></div>
    <div className={'notice '+(danger?'red':b.state===1||b.owner!=='retailer'?'amber':'')}><strong>{alert}</strong><span>{b.match?'Dữ liệu khớp với mã băm đã lưu.':'Không thể xác minh hồ sơ. Dữ liệu đã thay đổi hoặc không tải được.'}{b.issue?' '+b.issue+'.':''} {demo?'Dữ liệu demo, không có giá trị chứng nhận.':''}</span></div></div>
   <Journey b={b}/>
  </div>
  <div className="desk"><div>
   <section><h2>Nguồn gốc</h2><dl className="facts">{facts.map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v||'—'}</dd></div>)}</dl>
    <div className="proof">{m.doc&&b.match?<button id="cert" className="light" onClick={()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([Uint8Array.from(atob(m.doc.split(',')[1]),(c:string)=>c.charCodeAt(0))]));a.download=b.id+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}}>Tải chứng từ gốc</button>:<p>Chưa có chứng từ xác thực</p>}
     {b.match&&<a className="link" target="_blank" rel="noopener noreferrer" href={`https://www.openstreetmap.org/?mlat=${Number(m.lat)}&mlon=${Number(m.lng)}#map=14/${Number(m.lat)}/${Number(m.lng)}`}>Xem vùng trồng trên bản đồ</a>}</div>
    <details><summary>{(b as any).alg||'Keccak-256'}: {b.match?'khớp':'chưa xác minh'}</summary><code>{b.digest}</code>{b.cid&&<p>IPFS: <code>{b.cid}</code></p>}</details></section>
   <section><h2>Điều kiện bảo quản</h2>{last?<><p>Đo lần cuối {when(last.time)}, {roleNames[last.role||''].toLowerCase()}{demo?'':'. Nguồn số đo: '+readingSource(last.note)}</p><Gauges values={last.values!}/></>:<p>Chưa có số đo nào. Đơn vị vận chuyển đo sau khi nhận hàng.</p>}</section>
   <section><h2>Nhật ký hành trình</h2><ol className="log">{b.history.map((x,i)=><li key={i}><b>{actionNames[x.action]}</b><small>{roleNames[x.role||'']}, {when(x.time)}</small>
    {x.values?<p>{x.values[0]} °C, không khí {x.values[1]}%, hạt {x.values[2]}%{demo?'':' ('+readingSource(x.note)+')'}</p>:x.note?<p>{x.action==='register'?'CID '+x.note:x.action==='initiateHandover'?'Giao tới '+x.note:x.note}</p>:null}
    {demo?null:<details><summary>Xem giao dịch</summary><Tx x={x}/></details>}</li>)}</ol></section>
  </div>
  <aside><Controls b={b}/>
   <section className="qr"><h2>Mã truy xuất</h2><div id="qr" ref={qrBox}><QRCodeSVG value={url} size={180} marginSize={4} title={'Mã QR mở hộ chiếu lô '+b.id}/></div><a className="link" href={url}>Mở hộ chiếu</a>
    <p>Mã này xác minh hồ sơ của lô, không chứng minh từng gói hàng là thật.</p>
    <div className="pair"><button className="light" id="download" onClick={download}>Tải QR</button><button className="light" id="print" onClick={()=>window.print()}>In hộ chiếu</button></div></section></aside></div>
 </>
}
