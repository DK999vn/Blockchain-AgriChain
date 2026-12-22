'use client'
import type {ReactNode} from 'react'
import {actionNames} from '../../../lib/model'
import {useApp} from '../context'

export function Field({name,title,type='text',...rest}:{name:string;title:string;type?:string}&Record<string,any>){
 return <label>{title}<input name={name} type={type} required {...rest}/></label>
}
export function Form({action,red,children}:{action:string;red?:boolean;children?:ReactNode}){
 const {submit}=useApp()
 return <form data-action={action} onSubmit={submit}>{children}<button className={red?'warn':''}>{actionNames[action]}</button></form>
}
export const ReasonField=()=><Field name="note" title="Lý do" maxLength={200} pattern=".*\S.*"/>
export const CodeField=()=><Field name="code" title="Mã bàn giao riêng · ít nhất 6 ký tự" type="password" minLength={6} autoComplete="new-password"/>
