'use client'
import {createContext,useContext} from 'react'
import type {FormEvent} from 'react'
import type {Batch,Directory} from '../../lib/model'
import type {Web} from '../../lib/web'

export type Ctx={
 web:Web;demo:boolean;roles:Record<string,string>
 role:string;route:string;verify:boolean;selected:string|null
 rows:Batch[];directory:Directory;account:string
 submit:(e:FormEvent<HTMLFormElement>)=>void
 fail:(e:any)=>void
}
export const AppContext=createContext<Ctx>(null as unknown as Ctx)
export const useApp=()=>useContext(AppContext)
