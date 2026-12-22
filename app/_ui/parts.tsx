'use client'
import {createContext,useContext,useState} from 'react'
import type {FormEvent,ReactNode} from 'react'
import {actionNames,statusOf,tone,roleNames} from '../../lib/model'
import type {Batch,Directory} from '../../lib/model'
import type {Web} from '../../lib/web3'

export type Ctx={
 web:Web;role:string;route:string;verify:boolean;selected:string|null
 rows:Batch[];directory:Directory
 submit:(e:FormEvent<HTMLFormElement>)=>void
 fail:(e:any)=>void
}
export const AppContext=createContext<Ctx>(null as unknown as Ctx)
export const useApp=()=>useContext(AppContext)

export const when=(t:number)=>new Date(t).toLocaleString('vi-VN')

export function Field({name,title,type='text',...rest}:{name:string;title:string;type?:string}&Record<string,any>){
 return <label>{title}<input name={name} type={type} required {...rest}/></label>
}
export function Form({action,red,children}:{action:string;red?:boolean;children?:ReactNode}){
 const {submit}=useApp()
 return <form data-action={action} onSubmit={submit}>{children}<button className={red?'warn':''}>{actionNames[action]}</button></form>
}
export const ReasonField=()=><Field name="note" title="Lý do" maxLength={200} pattern=".*\S.*"/>
export const CodeField=()=><Field name="code" title="Mã bàn giao riêng · ít nhất 6 ký tự" type="password" minLength={6} autoComplete="new-password"/>

export function Copy({value}:{value?:string}){
 const {fail}=useApp()
 const [label,setLabel]=useState('Chép')
 if(!value)return null
 return <code>{value} <button type="button" className="copy" onClick={async()=>{try{await navigator.clipboard.writeText(value);setLabel('Đã chép')}catch{fail(Error('Trình duyệt không cho chép. Hãy chọn chuỗi thủ công.'))}}}>{label}</button></code>
}
export function Tx({x}:{x:any}){
 const {web}=useApp()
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
export const roleLabel=(r?:string)=>(r&&roleNames[r])||''
