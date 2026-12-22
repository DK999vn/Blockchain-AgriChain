'use client'
import {useState} from 'react'
import {isDanger,stageOf,stages,statusOf,tone} from '../../../lib/model'
import type {Batch} from '../../../lib/model'
import {useApp} from '../context'

export const when=(t:number)=>new Date(t).toLocaleString('vi-VN')

export function Copy({value}:{value?:string}){
 const {fail}=useApp()
 const [label,setLabel]=useState('Chép')
 if(!value)return null
 return <code>{value} <button type="button" className="copy" onClick={async()=>{try{await navigator.clipboard.writeText(value);setLabel('Đã chép')}catch{fail(Error('Trình duyệt không cho chép. Hãy chọn chuỗi thủ công.'))}}}>{label}</button></code>
}
export function Tx({x}:{x:any}){
 const {web,demo}=useApp()
 if(demo)return <small>Bản demo, không có giao dịch blockchain</small>
 return <div className="tx">
  <small>{x.org} đã xác nhận trong khối {x.block}</small>
  <dl><div><dt>Ví</dt><dd><Copy value={x.actor}/></dd></div><div><dt>Giao dịch</dt><dd><Copy value={x.tx}/></dd></div></dl>
  {web.chain===11155111&&<a className="link" href={'https://sepolia.etherscan.io/tx/'+x.tx} target="_blank" rel="noopener noreferrer">Xem trên Etherscan</a>}
 </div>
}
export function Badge({b}:{b:Batch}){
 return <span className={'tag '+tone(b)}>{statusOf(b)}</span>
}
// Where a lot is on its way to the customer, as five small steps. The text next to it carries the meaning.
export function Progress({b}:{b:Batch}){
 const at=stageOf(b)
 return <span className={'steps '+(isDanger(b)?'stopped':'')} aria-hidden="true">{stages.map((s,i)=><i key={s} className={i<=at?'on':''}/>)}</span>
}
const scales=[{name:'Nhiệt độ',unit:'°C',low:0,high:40,from:15,to:25},{name:'Độ ẩm không khí',unit:'%',low:0,high:100,from:0,to:65},{name:'Độ ẩm hạt',unit:'%',low:0,high:20,from:0,to:12.5}]
const vn=(n:number)=>String(n).replace('.',',')
// One reading drawn against the limits enforced by the contract.
export function Gauges({values}:{values:number[]}){
 return <div className="gauges">{scales.map((s,i)=>{
  const v=values[i],pos=(n:number)=>Math.max(0,Math.min(100,(n-s.low)/(s.high-s.low)*100)),bad=v<s.from||v>s.to
  return <div key={s.name} className={'gauge '+(bad?'bad':'')}><div><span>{s.name}</span><b>{vn(v)} {s.unit}</b></div>
   <div className="scale" aria-hidden="true"><i style={{left:pos(s.from)+'%',width:pos(s.to)-pos(s.from)+'%'}}/><em style={{left:pos(v)+'%'}}/></div>
   <small>{bad?'Vượt ngưỡng ':'Trong ngưỡng '}{s.from?vn(s.from)+' đến '+vn(s.to):'tối đa '+vn(s.to)} {s.unit}</small></div>
 })}</div>
}
