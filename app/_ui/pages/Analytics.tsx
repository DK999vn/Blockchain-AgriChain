'use client'
import {actionNames,isDanger,statistics,statusOf} from '../../../lib/model'
import type {Batch} from '../../../lib/model'
import {Bars} from '../components/widgets'
import {useApp} from '../context'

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
