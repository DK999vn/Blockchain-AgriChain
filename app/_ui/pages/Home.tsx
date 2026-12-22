'use client'
import {useState} from 'react'
import {roleNames,statusOf} from '../../../lib/model'
import {Network} from '../components/Network'
import {Badge} from '../components/widgets'
import {useApp} from '../context'
import {Admin} from './Admin'
import {Analytics} from './Analytics'
import {Register} from './Register'

const hero=Array.from({length:15},(_,i)=>`M260 144Q${i*38} 158 ${i*48-100} 215`)
const PAGE_SIZE=8

export function Home(){
 const {rows,role,roles,web,demo,fail}=useApp()
 const [query,setQuery]=useState(''),[filter,setFilter]=useState(''),[partner,setPartner]=useState(''),[days,setDays]=useState(0),[page,setPage]=useState(1),[mine,setMine]=useState(''),[forced,setForced]=useState(false)
 const visible=rows.filter(b=>(!mine||[b.producer,b.ownerAddress,b.recipient,...b.history.map(x=>x.actor)].some(x=>x?.toLowerCase()===mine))&&(!days||Date.now()-b.history.at(-1)!.time<=days*86400000)&&(!partner||[b.meta?.farm,b.holder,...b.history.map(x=>x.org)].includes(partner))&&(!filter||statusOf(b)===filter)&&[b.id,b.meta?.area,b.meta?.variety].join(' ').toLowerCase().includes(query.toLowerCase()))
 const pages=Math.max(1,Math.ceil(visible.length/PAGE_SIZE))
 const partners=[...new Set(rows.flatMap(b=>[b.meta?.farm,b.holder,...b.history.map(x=>x.org)]).filter(Boolean))] as string[]
 const reset=(f:()=>void)=>{f();setPage(1)}
 return <>
  <div className="hero"><small>ĐẮK LẮK &nbsp; / &nbsp; VIỆT NAM</small><h1>{roles[role]||'Hành trình cà phê'}</h1>
   <p>{role?'Chọn một lô để xem hồ sơ và thực hiện thao tác.':'Theo dõi nguồn gốc từ nông trại đến cửa hàng.'}</p>
   <a className="btn" href="/producer#new" onClick={e=>{if(role==='producer'){e.preventDefault();setForced(true);document.getElementById('new')?.scrollIntoView()}}}>＋ Đăng ký lô</a>
   <svg viewBox="0 0 460 205" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><circle cx="278" cy="79" r="56" fill="#ffcd78"/><path fill="#7fa979" d="M0 205Q120 10 260 134Q380 27 490 85V210Z"/><path fill="#477f62" d="M0 110Q165 47 460 205H0Z"/><path fill="#265847" d="M26 205Q345 90 470 125V210Z"/>{hero.map(d=><path key={d} d={d} stroke="#a6c580" strokeWidth="2" fill="none"/>)}</svg></div>
  {role==='producer'&&<Register open={forced||location.hash==='#new'} onOpen={()=>setForced(true)}/>}
  {role==='admin'&&<Admin/>}
  {(!role||role==='admin')&&<><Network/><Analytics items={visible}/></>}
  <section><div className="title"><h2>Danh sách lô</h2>
   {!demo&&<button type="button" id="mine" className="light" onClick={async()=>{try{const w=mine?'':(await web.connect())?.address.toLowerCase()||'';setMine(w);setPage(1)}catch(e){fail(e)}}}>{mine?'Xem mọi lô':'Lô liên quan đến ví'}</button>}
   <input id="search" placeholder="Tìm mã, vùng, giống…" aria-label="Tìm lô" value={query} onChange={e=>reset(()=>setQuery(e.target.value))}/>
   <select id="state" aria-label="Trạng thái" value={filter} onChange={e=>reset(()=>setFilter(e.target.value))}><option value="">Mọi trạng thái</option>{[...new Set(rows.map(statusOf))].map(s=><option key={s}>{s}</option>)}</select>
   <select id="partner" aria-label="Đối tác" value={partner} onChange={e=>reset(()=>setPartner(e.target.value))}><option value="">Mọi đối tác</option>{partners.map(x=><option key={x}>{x}</option>)}</select>
   <select id="days" aria-label="Thời gian" value={String(days)} onChange={e=>reset(()=>setDays(Number(e.target.value)))}><option value="0">Mọi thời điểm</option><option value="7">7 ngày qua</option><option value="30">30 ngày qua</option></select>
  </div>
  <div id="list">{visible.length?visible.slice((page-1)*PAGE_SIZE,page*PAGE_SIZE).map(b=><a className="row" key={b.id} href={'/'+role+'?id='+b.id}><div><b>{b.id}</b><small>{b.meta?.variety}</small></div><div>{b.meta?.area}<small>{b.meta?.weight} kg</small></div><div>{roleNames[b.owner||'']}</div><Badge b={b}/><strong>›</strong></a>):<p>Không tìm thấy lô phù hợp.</p>}</div>
  <div id="pages"><button id="prev" disabled={page===1} onClick={()=>setPage(page-1)}>←</button> Trang {page} / {pages} <button id="next" disabled={page>=pages} onClick={()=>setPage(page+1)}>→</button></div></section>
 </>
}
