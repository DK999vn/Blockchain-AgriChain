'use client'
import {useState} from 'react'
import {actionNames} from '../../../lib/model'
import {Network} from '../components/Network'
import {PageHead} from '../components/Scenes'
import {Tx,when} from '../components/widgets'
import {useApp} from '../context'

export function Explorer(){
 const {rows,directory}=useApp()
 const [q,setQ]=useState('')
 const all=rows.flatMap(b=>b.history.map((x:any)=>({...x,key:b.id})))
 const entries=[...all,...directory.permissions].sort((a:any,b:any)=>b.time-a.time).filter((x:any)=>[x.tx,x.actor,x.key,x.note].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
 return <>
  <PageHead name="explorer" title="Sổ giao dịch" text="Mọi sự kiện mà hợp đồng đã ghi, mới nhất ở trên. Mở một dòng để xem ví và mã giao dịch."/>
  <div className="desk"><section className="ledger"><input id="txq" placeholder="Tìm theo mã lô, ví hoặc mã giao dịch" aria-label="Tìm giao dịch" value={q} onChange={e=>setQ(e.target.value)}/>
   <div id="events">{entries.length?entries.map((x:any)=><details key={x.tx+x.action+(x.actor||'')+(x.note||'')}><summary><b className={x.key?'lot':''}>{x.key||'Quản trị'}</b><span>{actionNames[x.action]}</span><small>{when(x.time)}</small></summary>{x.values?<p>{x.values.join(' / ')}</p>:x.note?<p>{x.note}</p>:null}<Tx x={x}/></details>):<p className="empty">Không có giao dịch nào khớp.</p>}</div></section>
  <aside><Network/></aside></div>
 </>
}
