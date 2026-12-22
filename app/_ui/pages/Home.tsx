'use client'
import {useState} from 'react'
import {roleNames,statusOf,taskOf} from '../../../lib/model'
import type {Batch} from '../../../lib/model'
import {Branch} from '../components/Branch'
import {Field} from '../components/forms'
import {Network} from '../components/Network'
import {Drift,PageHead} from '../components/Scenes'
import {Stage3D} from '../components/Stage3D'
import {Badge,Progress} from '../components/widgets'
import {useApp} from '../context'
import {Admin} from './Admin'
import {Activity,Road,atStage} from './Analytics'
import {Register} from './Register'

const PAGE_SIZE=8
const duty:Record<string,string>={
 admin:'Cấp quyền cho từng đơn vị, đăng ký cảm biến và chuyển quyền quản trị.',
 producer:'Đăng ký lô mới kèm chứng từ, rồi bàn giao cho đơn vị vận chuyển sau khi lô được duyệt.',
 inspector:'Đối chiếu hồ sơ với mã băm trên chuỗi, rồi duyệt hoặc từ chối từng lô.',
 carrier:'Nhận hàng bằng mã bàn giao, đo điều kiện bảo quản, rồi giao cho cửa hàng.',
 retailer:'Nhận hàng, đo lại điều kiện bảo quản và xác nhận khi bán cho khách.'
}
function Lot({b,href,task}:{b:Batch;href:string;task?:string}){
 return <a className={task?"task":"row"} href={href}><b className="lot">{b.id}</b>
  <span>{b.meta?.variety||'Chưa đọc được hồ sơ'}<small>{b.meta?[b.meta.area,b.meta.weight+' kg'].join(', '):''}</small></span>
  <span className="where"><Progress b={b}/><small>{b.holder||roleNames[b.owner||'']}</small></span>
  {task?<strong>{task}</strong>:<Badge b={b}/>}</a>
}

export function Home(){
 const {rows,role,web,demo,fail,submit,account}=useApp()
 const [query,setQuery]=useState(''),[filter,setFilter]=useState(''),[partner,setPartner]=useState(''),[days,setDays]=useState(0),[page,setPage]=useState(1),[mine,setMine]=useState(''),[forced,setForced]=useState(false),[stage,setStage]=useState(''),[over,setOver]=useState(-1)
 const visible=rows.filter(b=>atStage(b,stage)&&(!mine||[b.producer,b.ownerAddress,b.recipient,...b.history.map(x=>x.actor)].some(x=>x?.toLowerCase()===mine))&&(!days||Date.now()-b.history.at(-1)!.time<=days*86400000)&&(!partner||[b.meta?.farm,b.holder,...b.history.map(x=>x.org)].includes(partner))&&(!filter||statusOf(b)===filter)&&[b.id,b.meta?.area,b.meta?.variety].join(' ').toLowerCase().includes(query.toLowerCase()))
 const pages=Math.max(1,Math.ceil(visible.length/PAGE_SIZE))
 const partners=[...new Set(rows.flatMap(b=>[b.meta?.farm,b.holder,...b.history.map(x=>x.org)]).filter(Boolean))] as string[]
 const reset=(f:()=>void)=>{f();setPage(1)}
 const tasks=role&&role!=='admin'?rows.map(b=>({b,task:taskOf(b,role,account)})).filter(x=>x.task):[]
 const href=(b:Batch)=>'/'+role+'?id='+b.id
 const list=<section className="lots"><div className="title"><h2>Danh sách lô</h2>
   {!demo&&<button type="button" id="mine" className="light" onClick={async()=>{try{const w=mine?'':(await web.connect())?.address.toLowerCase()||'';setMine(w);setPage(1)}catch(e){fail(e)}}}>{mine?'Xem mọi lô':'Lô liên quan đến ví'}</button>}</div>
  <div className="filters">
   <input id="search" placeholder="Tìm mã, vùng, giống" aria-label="Tìm lô" value={query} onChange={e=>reset(()=>setQuery(e.target.value))}/>
   <select id="state" aria-label="Trạng thái" value={filter} onChange={e=>reset(()=>setFilter(e.target.value))}><option value="">Mọi trạng thái</option>{[...new Set(rows.map(statusOf))].map(s=><option key={s}>{s}</option>)}</select>
   <select id="partner" aria-label="Đối tác" value={partner} onChange={e=>reset(()=>setPartner(e.target.value))}><option value="">Mọi đối tác</option>{partners.map(x=><option key={x}>{x}</option>)}</select>
   <select id="days" aria-label="Thời gian" value={String(days)} onChange={e=>reset(()=>setDays(Number(e.target.value)))}><option value="0">Mọi thời điểm</option><option value="7">7 ngày qua</option><option value="30">30 ngày qua</option></select>
  </div>
  <div id="list">{visible.length?visible.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE).map(b=><Lot key={b.id} b={b} href={href(b)}/>):<p className="empty">{rows.length?'Không có lô nào khớp. Hãy bỏ bớt bộ lọc.':'Chưa có lô nào. Nông trại đăng ký lô đầu tiên ở trang Nông trại.'}</p>}</div>
  {pages>1&&<div id="pages"><button id="prev" className="light" disabled={page===1} onClick={()=>setPage(page-1)}>Trước</button><span>Trang {page} / {pages}</span><button id="next" className="light" disabled={page>=pages} onClick={()=>setPage(page+1)}>Sau</button></div>}</section>
 if(!role)return <>
  <div className="hero"><div className="hero-in"><h1>Cà phê Đắk Lắk, truy được từng bao</h1>
    <p>Nhập mã in trên bao để xem nơi trồng, chứng từ kiểm định và từng lần đổi chủ.</p>
    <form data-action="lookup" onSubmit={submit}><Field name="id" title="Mã lô" placeholder="DAKLAK-2601" autoCapitalize="characters"/><button>Xem hộ chiếu</button></form></div>
   <Drift/><Stage3D className="village" focus={over} fallback={<Branch/>} load={async c=>(await import('../three/village')).mount(c)} label="Mô hình 3D: xe chở cà phê từ nhà dài và rẫy cà phê, qua phòng kiểm định, tới quán cà phê. Mỗi chặng làm sáng một khối trên chuỗi."/></div>
  <Road items={rows} stage={stage} onOver={setOver} onStage={s=>reset(()=>setStage(s))}/>
  <div className="desk"><div>{list}<Network/></div><aside><Activity items={rows}/></aside></div>
 </>
 return <>
  <PageHead name={role} title={roleNames[role]} text={duty[role]}/>
  {role==='producer'&&<Register open={forced||location.hash==='#new'} onOpen={()=>setForced(true)}/>}
  {role==='admin'&&<Admin/>}
  {role!=='admin'&&<section className="tasks"><h2>Việc cần làm{tasks.length?' ('+tasks.length+')':''}</h2>{tasks.length?tasks.map(({b,task})=><Lot key={b.id} b={b} href={href(b)} task={task}/>):<p>Hiện không có lô nào chờ bạn xử lý.</p>}</section>}
  {list}
 </>
}
