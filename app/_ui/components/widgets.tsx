'use client'
import {useState} from 'react'
import {statusOf,tone} from '../../../lib/model'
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
 if(demo)return <small>Demo · không có giao dịch blockchain</small>
 return <>
  <small>{x.org} · Block {x.block} · Đã xác nhận</small>
  <Copy value={x.actor}/><Copy value={x.tx}/>
  {web.chain===11155111&&<a className="back" href={'https://sepolia.etherscan.io/tx/'+x.tx} target="_blank" rel="noopener noreferrer">Etherscan ↗</a>}
 </>
}
export function Badge({b}:{b:Batch}){
 return <span className={'tag '+tone(b)}>● &nbsp;{statusOf(b)}</span>
}
export function Bars({items}:{items:[string,number][]}){
 const max=Math.max(1,...items.map(x=>x[1]))
 return <>{items.map(([k,n])=><div className="bar" key={k}><span>{k}</span><meter min={0} max={max} value={n}/><b>{n}</b></div>)}</>
}
