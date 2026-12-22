'use client'
import {useRef,useState} from 'react'
import {QRCodeSVG} from 'qrcode.react'
import {actionNames,roleNames,statusOf,isDanger,statistics} from '../../lib/model'
import type {Batch} from '../../lib/model'
import {Badge,Bars,CodeField,Copy,Field,Form,ReasonField,Tx,useApp,when} from './parts'

const hero=Array.from({length:15},(_,i)=>`M260 144Q${i*38} 158 ${i*48-100} 215`)

export function Nav({label,connected,onWallet,onDisconnect}:{label:string;connected:boolean;onWallet:()=>void;onDisconnect:()=>void}){
 const {web,route,verify}=useApp()
 const items:Record<string,string>={'':'Tổng quan',...roleNames,verify:'Tra cứu',explorer:'Explorer'}
 return <header>
  <a className="brand" href="/"><svg width="34" height="36" viewBox="0 0 36 36"><path fill="#d0eb84" d="M2 4Q24 2 17 28Q0 24 2 4M34 1Q17 4 20 25Q35 21 34 1"/><path stroke="#153e34" fill="none" strokeWidth="2" d="M7 10L19 32L29 8"/></svg>AgriChain</a>
  <nav>{Object.entries(items).map(([k,v])=><a key={k} className={route===k?'on':''} href={'/'+k}>{v}</a>)}</nav>
  <small>● &nbsp;{web.network}</small>
  {!verify&&<button id="wallet" className="light" onClick={onWallet}>{label}</button>}
  {!verify&&connected&&<button id="disconnect" type="button" className="light" onClick={onDisconnect}>Ngắt kết nối</button>}
 </header>
}

function Network(){
 const {web,directory}=useApp()
 return <section><b>{web.network} · Chain ID {web.chain} · Block {String(directory.block??'')}</b><Copy value={web.address}/></section>
}

export function Explorer(){
 const {rows,directory}=useApp()
 const [q,setQ]=useState('')
 const all=rows.flatMap(b=>b.history.map((x:any)=>({...x,key:b.id})))
 const entries=[...all,...directory.permissions].sort((a:any,b:any)=>b.time-a.time).filter((x:any)=>[x.tx,x.actor,x.key,x.note].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
 return <><Network/><section><h1>Sổ giao dịch</h1>
  <input id="txq" placeholder="Mã lô, ví hoặc transaction hash" aria-label="Tìm giao dịch" value={q} onChange={e=>setQ(e.target.value)}/>
  <div id="events">{entries.length?entries.map((x:any,i:number)=><details key={i}><summary>{x.key||'Quản trị'} · {actionNames[x.action]} · {when(x.time)}</summary>{x.note} {x.values?.join(' / ')}<Tx x={x}/></details>):<p>Chưa có giao dịch phù hợp.</p>}</div>
 </section></>
}

export function Admin(){
 const {directory}=useApp()
 const active=directory.members.filter(x=>x.assigned&&x.role!=='admin')
 const groups=directory.organizations.filter(x=>x.org!=='AgriChain')
 const enabled=groups.filter(x=>x.enabled),disabled=groups.filter(x=>!x.enabled)
 const orgSelect=(label:string,items:typeof groups)=><label>{label}<select name="org" required defaultValue=""><option value="">Chọn tổ chức</option>{items.map(x=><option key={x.org}>{x.org}</option>)}</select></label>
 return <section><h2>Tổ chức và ví</h2><p>Quyền quản trị cố định. Ví bị thu hồi chỉ được cấp lại đúng tổ chức và vai trò cũ. Kiểm tra lô đang giữ trước khi tạm khóa ví.</p>
  <Form action="createOrg"><Field name="org" title="Tên tổ chức mới" maxLength={36}/></Form>
  {enabled.length>0&&<Form action="disableOrg" red>{orgSelect('Tạm khóa tất cả ví trong tổ chức',enabled)}</Form>}
  {disabled.length>0&&<Form action="enableOrg">{orgSelect('Khôi phục tổ chức',disabled)}</Form>}
  <Form action="assign">{orgSelect('Tổ chức nhận quyền',enabled)}<Field name="wallet" title="Ví Ethereum" pattern="0x[a-fA-F0-9]{40}"/>
   <label>Vai trò<select name="level">{['inspector','producer','carrier','retailer'].map((v,i)=><option key={v} value={i+1}>{roleNames[v]}</option>)}</select></label></Form>
  {active.length>0&&<Form action="revoke" red><select required name="wallet" defaultValue=""><option value="">Chọn ví tạm khóa</option>{active.map(x=><option key={x.address} value={x.address}>{x.org} · {x.address}</option>)}</select></Form>}
  {directory.members.map(x=><article key={x.address+x.role}>{x.org} · {roleNames[x.role]} · {x.active?'Hoạt động':'Đã khóa'}<Copy value={x.address}/></article>)}
 </section>
}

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

export function Analytics({items}:{items:Batch[]}){
 const {role}=useApp()
 const stats=statistics(items)
 const dates:Record<string,number>={}
 for(const b of items){const d=new Date(b.history.at(-1)!.time).toLocaleDateString('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'});dates[d]=(dates[d]||0)+1}
 const link=(key:string,name:string)=><a className="entry" key={key+name} href={'/'+role+'?id='+key}>{key} · {name}</a>
 const events=items.flatMap(b=>b.history.map((x:any)=>({...x,key:b.id}))).sort((a:any,b:any)=>b.time-a.time).slice(0,5)
 const alerts=items.filter(isDanger).slice(0,5)
 return <div id="analytics"><div className="stats">{stats.map(([k,n])=><div key={k}><small>{k}</small><strong>{n}</strong></div>)}</div>
  <div className="two">
   <section><h2>Phân bố trạng thái</h2><Bars items={stats.filter((_,i)=>i&&i!==3&&i!==4)}/><small>Đã duyệt gồm các lô đang vận chuyển hoặc đã giao, chưa bán.</small></section>
   <section><h2>Đăng ký theo ngày</h2>{Object.keys(dates).length?<Bars items={Object.entries(dates).sort().slice(-7)}/>:'Chưa có dữ liệu'}</section>
   <section><h2>Hoạt động gần đây</h2>{events.map((x:any)=>link(x.key,actionNames[x.action]+' · '+new Date(x.time).toLocaleDateString('vi-VN')))}</section>
   <section><h2>Trung tâm cảnh báo</h2>{alerts.length?alerts.map(b=>link(b.id,statusOf(b))):'Không có cảnh báo'}</section>
  </div></div>
}

export function Home(){
 const {rows,role,web}=useApp()
 const [query,setQuery]=useState(''),[filter,setFilter]=useState(''),[partner,setPartner]=useState(''),[days,setDays]=useState(0),[page,setPage]=useState(1),[mine,setMine]=useState(''),[forced,setForced]=useState(false)
 const {fail}=useApp()
 const visible=rows.filter(b=>(!mine||[b.producer,b.ownerAddress,b.recipient,...b.history.map(x=>x.actor)].some(x=>x?.toLowerCase()===mine))&&(!days||Date.now()-b.history.at(-1)!.time<=days*86400000)&&(!partner||[b.meta?.farm,b.holder,...b.history.map(x=>x.org)].includes(partner))&&(!filter||statusOf(b)===filter)&&[b.id,b.meta?.area,b.meta?.variety].join(' ').toLowerCase().includes(query.toLowerCase()))
 const pages=Math.max(1,Math.ceil(visible.length/8))
 const partners=[...new Set(rows.flatMap(b=>[b.meta?.farm,b.holder,...b.history.map(x=>x.org)]).filter(Boolean))] as string[]
 const reset=(f:()=>void)=>{f();setPage(1)}
 return <>
  <div className="hero"><small>ĐẮK LẮK &nbsp; / &nbsp; VIỆT NAM</small><h1>{roleNames[role]||'Hành trình cà phê'}</h1>
   <p>{role?'Chọn một lô để xem hồ sơ và thực hiện thao tác.':'Theo dõi nguồn gốc từ nông trại đến cửa hàng.'}</p>
   <a className="btn" href="/producer#new" onClick={e=>{if(role==='producer'){e.preventDefault();setForced(true);document.getElementById('new')?.scrollIntoView()}}}>＋ Đăng ký lô</a>
   <svg viewBox="0 0 460 205" preserveAspectRatio="xMidYMax slice"><circle cx="278" cy="79" r="56" fill="#ffcd78"/><path fill="#7fa979" d="M0 205Q120 10 260 134Q380 27 490 85V210Z"/><path fill="#477f62" d="M0 110Q165 47 460 205H0Z"/><path fill="#265847" d="M26 205Q345 90 470 125V210Z"/>{hero.map(d=><path key={d} d={d} stroke="#a6c580" strokeWidth="2" fill="none"/>)}</svg></div>
  {role==='producer'&&<Register open={forced||location.hash==='#new'} onOpen={()=>setForced(true)}/>}
  {role==='admin'&&<Admin/>}
  {(!role||role==='admin')&&<><Network/><Analytics items={visible}/></>}
  <section><div className="title"><h2>Danh sách lô</h2>
   <button type="button" id="mine" className="light" onClick={async()=>{try{const w=mine?'':(await web.connect())?.address.toLowerCase()||'';setMine(w);setPage(1)}catch(e){fail(e)}}}>{mine?'Xem mọi lô':'Lô liên quan đến ví'}</button>
   <input id="search" placeholder="Tìm mã, vùng, giống…" aria-label="Tìm lô" value={query} onChange={e=>reset(()=>setQuery(e.target.value))}/>
   <select id="state" aria-label="Trạng thái" value={filter} onChange={e=>reset(()=>setFilter(e.target.value))}><option value="">Mọi trạng thái</option>{[...new Set(rows.map(statusOf))].map(s=><option key={s}>{s}</option>)}</select>
   <select id="partner" aria-label="Đối tác" value={partner} onChange={e=>reset(()=>setPartner(e.target.value))}><option value="">Mọi đối tác</option>{partners.map(x=><option key={x}>{x}</option>)}</select>
   <select id="days" aria-label="Thời gian" value={String(days)} onChange={e=>reset(()=>setDays(Number(e.target.value)))}><option value="0">Mọi thời điểm</option><option value="7">7 ngày qua</option><option value="30">30 ngày qua</option></select>
  </div>
  <div id="list">{visible.length?visible.slice((page-1)*8,page*8).map(b=><a className="row" key={b.id} href={'/'+role+'?id='+b.id}><div><b>{b.id}</b><small>{b.meta?.variety}</small></div><div>{b.meta?.area}<small>{b.meta?.weight} kg</small></div><div>{roleNames[b.owner||'']}</div><Badge b={b}/><strong>›</strong></a>):<p>Không tìm thấy lô phù hợp.</p>}</div>
  <div id="pages"><button id="prev" disabled={page===1} onClick={()=>setPage(page-1)}>←</button> Trang {page} / {pages} <button id="next" disabled={page>=pages} onClick={()=>setPage(page+1)}>→</button></div></section>
 </>
}

export function Lookup(){
 const {submit,fail}=useApp()
 const video=useRef<HTMLVideoElement>(null)
 const [live,setLive]=useState(false)
 const [busy,setBusy]=useState(false)
 const stream=useRef<MediaStream|null>(null)
 const supported=typeof window!=='undefined'&&'BarcodeDetector' in window&&!!navigator.mediaDevices
 const stop=()=>{stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;setLive(false)}
 const scan=async()=>{
  setBusy(true)
  try{
   const reader=new (window as any).BarcodeDetector({formats:['qr_code']})
   stream.current=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}})
   setLive(true)
   const v=video.current!;v.srcObject=stream.current;await v.play()
   window.addEventListener('pagehide',stop,{once:true})
   while(stream.current){
    const [hit]=await reader.detect(v)
    if(hit){stop();const id=hit.rawValue.match(/\/verify\/([A-Z0-9-]{1,32})$/)?.[1];if(!id)throw Error('Mã QR không hợp lệ.');location.href='/verify/'+id;break}
    await new Promise(ok=>setTimeout(ok,220))
   }
  }catch(e){stop();fail(e)}finally{setBusy(false)}
 }
 return <section><h1>Tra cứu hộ chiếu</h1>
  <form data-action="lookup" onSubmit={submit}><Field name="id" title="Mã lô" placeholder="Mã lô in trên bao bì"/><button>Tra cứu</button></form>
  {supported?<><button id="scan" className="light" disabled={busy} onClick={scan}>Quét QR</button><button id="stop" hidden={!live} onClick={stop}>Dừng camera</button><video ref={video} playsInline hidden={!live}/></>:<p>Dùng camera điện thoại mở QR hoặc nhập mã lô.</p>}
 </section>
}

function Chart({b}:{b:Batch}){
 const readings=b.history.filter(x=>x.values).reverse()
 if(!readings.length)return <p>Chưa có dữ liệu đo.</p>
 return <><h3>Điều kiện theo thời gian</h3>{readings.map((x,i)=><article key={i}><small>{when(x.time)} · {roleNames[x.role||'']}</small>
  <Bars items={[['Nhiệt (°C)',x.values![0]],['RH (%)',x.values![1]],['Ẩm hạt (%)',x.values![2]]]}/></article>)}</>
}

function Controls({b}:{b:Batch}){
 const {role,directory}=useApp()
 if(!role)return null
 const target=role==='producer'?'carrier':'retailer'
 const partners=directory.members.filter(x=>x.active&&x.role===target)
 const out:React.ReactNode[]=[]
 if(role==='inspector'&&b.state===1){if(b.match)out.push(<Form key="a" action="approveQuality"/>);out.push(<Form key="r" action="rejectQuality" red><ReasonField/></Form>)}
 if(b.state===2){
  if(b.match&&b.to===role)out.push(<Form key="c" action="confirmHandover"><CodeField/></Form>)
  if(b.owner===role){
   if(role!=='producer')out.push(<Form key="m" action="measure"><h3>Điều kiện bảo quản</h3><p>15–25 °C · RH ≤ 65% · Hạt ≤ 12,5%</p>
    <div className="trio">{['Nhiệt (°C)','RH (%)','Hạt (%)'].map((v,i)=><Field key={v} name={'v'+i} title={v} type="number" step="0.1" min={i?0:-100} max={100} defaultValue={[21,58,11][i]}/>)}</div></Form>)
   if(b.to)out.push(<Form key="x" action="cancelHandover"/>)
   else if(role!=='producer'&&!b.measured)out.push(<p key="n" className="notice amber">Cần đo bảo quản trước khi chuyển hoặc bán.</p>)
   else if(b.match)out.push(role==='retailer'?<Form key="s" action="sell"/>:<Form key="h" action="initiateHandover"><h3>Giao cho {roleNames[target]}</h3>
    <label>Đơn vị nhận<select required name="partner" defaultValue=""><option value="">Chọn đối tác</option>{partners.map(x=><option key={x.address} value={x.address}>{x.org} · {x.address}</option>)}</select></label><CodeField/></Form>)
  }
 }
 if(['producer','inspector'].includes(role)&&b.state!==6)out.push(<details key="rc"><summary>Thu hồi khẩn cấp</summary><Form action="recallBatch" red><ReasonField/></Form></details>)
 return out.length?<section><h2>{roleNames[role]}</h2>{out}</section>:null
}

export function Detail({b}:{b:Batch}){
 const {role,verify,web}=useApp()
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
  <div className={'notice '+(danger?'red':b.state===1||b.owner!=='retailer'?'amber':'')}><strong>{alert}</strong><br/>{b.match?'Dữ liệu khớp với mã băm đã lưu.':'Không thể xác minh hồ sơ. Dữ liệu đã thay đổi hoặc không tải được.'}</div>
  <div className="grid"><div>
   <section><h2>Hộ chiếu cà phê</h2><div className="facts">{facts.map(([k,v])=><div key={k}><small>{k}</small><b>{v}</b></div>)}</div>
    {last&&<p>Gần nhất · {measured}</p>}
    {b.issue&&<p className="notice red">{b.issue}</p>}
    {b.match&&<a className="entry" target="_blank" rel="noopener noreferrer" href={`https://www.openstreetmap.org/?mlat=${Number(m.lat)}&mlon=${Number(m.lng)}#map=14/${Number(m.lat)}/${Number(m.lng)}`}>Xem vùng trồng trên bản đồ ↗</a>}
    <Chart b={b}/>
    {m.doc&&b.match?<button id="cert" className="light" onClick={()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([Uint8Array.from(atob(m.doc.split(',')[1]),(c:string)=>c.charCodeAt(0))]));a.download=b.id+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}}>Tải chứng từ gốc ↓</button>:<p>Chưa có chứng từ xác thực</p>}
    <details><summary>{(b as any).alg||'Keccak-256'} · {b.match?'Khớp':'Chưa xác minh'}</summary><code>{b.digest}</code>{b.cid&&<p>IPFS · {b.cid}</p>}</details></section>
   <section><h2>Nhật ký hành trình</h2>{b.history.map((x,i)=><article key={i}><b>{actionNames[x.action]} {x.values?x.values.join(' / '):''}</b><small>{roleNames[x.role||'']} · {when(x.time)}</small>{x.note}<Tx x={x}/></article>)}</section>
  </div>
  <aside><Controls b={b}/>
   <section className="center"><h2>Mã truy xuất</h2><div id="qr" ref={qrBox}><QRCodeSVG value={url} size={180} marginSize={4} title={'Mã QR mở hộ chiếu lô '+b.id}/></div><a href={url}>Mở hộ chiếu ↗</a>
    <p>QR xác minh hồ sơ lô, không chứng minh từng gói hàng là thật.</p>
    <button className="light" id="download" onClick={download}>Tải QR</button> <button className="light" id="print" onClick={()=>window.print()}>In hộ chiếu</button></section></aside></div>
 </>
}
