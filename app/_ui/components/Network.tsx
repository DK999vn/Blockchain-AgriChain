'use client'
import {useApp} from '../context'
import {Copy} from './widgets'

export function Network(){
 const {web,demo,directory}=useApp()
 if(demo)return null
 return <section><b>{web.network} · Chain ID {web.chain} · Block {String(directory.block??'')}</b><Copy value={web.address}/></section>
}
