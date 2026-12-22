'use client'
import {actionNames,isDanger,stageOf,stages,statusOf} from '../../../lib/model'
import type {Batch} from '../../../lib/model'
import {when} from '../components/widgets'
import {Count} from '../motion'

// Lots standing at each point of the road. Each stop filters the list below.
// Pointing at a stop also moves the camera of the 3D village to it.
export function Road({items,stage,onStage,onOver}:{items:Batch[];stage:string;onStage:(s:string)=>void;onOver:(i:number)=>void}){
 const moving=items.filter(b=>!isDanger(b)),stopped=items.length-moving.length
 const look=(name:string)=>onOver([1,0,2,3,4,-1][stages.indexOf(name)]??-1)
 const stop=(name:string,n:number,kind='')=><li key={name}><button type="button" className={'stop '+kind+(stage===name?' on':'')} aria-pressed={stage===name} onPointerEnter={()=>look(name)} onPointerLeave={()=>look(stage)} onFocus={()=>look(name)} onBlur={()=>look(stage)} onClick={()=>onStage(stage===name?'':name)}><b><Count n={n}/></b><span>{name}</span></button></li>
 return <ul className="road" aria-label="Số lô ở từng chặng">{stages.map((s,i)=>stop(s,moving.filter(b=>stageOf(b)===i).length))}{stop('Đã dừng',stopped,'halt')}</ul>
}
export const atStage=(b:Batch,stage:string)=>!stage||(stage==='Đã dừng'?isDanger(b):!isDanger(b)&&stages[stageOf(b)]===stage)

export function Activity({items}:{items:Batch[]}){
 const events=items.flatMap(b=>b.history.map(x=>({...x,key:b.id}))).sort((a,b)=>b.time-a.time).slice(0,6)
 const alerts=items.filter(isDanger).slice(0,5)
 return <>
  <div><h2>Cần chú ý</h2>{alerts.length?<ul className="feed alerts">{alerts.map(b=><li key={b.id}><a href={'/?id='+b.id}><b className="lot">{b.id}</b><span>{statusOf(b)}</span></a></li>)}</ul>:<p>Không có lô nào bị dừng.</p>}</div>
  <div><h2>Hoạt động gần đây</h2>{events.length?<ul className="feed">{events.map((x,i)=><li key={i}><a href={'/?id='+x.key}><b className="lot">{x.key}</b><span>{actionNames[x.action]}</span><small>{when(x.time)}</small></a></li>)}</ul>:<p>Chưa có hoạt động.</p>}</div>
 </>
}
