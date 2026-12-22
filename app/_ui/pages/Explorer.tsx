'use client'
import {useState} from 'react'
import {actionNames} from '../../../lib/model'
import {Network} from '../components/Network'
import {Tx,when} from '../components/widgets'
import {useApp} from '../context'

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
