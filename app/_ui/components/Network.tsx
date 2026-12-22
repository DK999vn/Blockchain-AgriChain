'use client'
import {useApp} from '../context'
import {Copy} from './widgets'

export function Network(){
 const {web,demo,directory}=useApp()
 if(demo)return null
 return <section className="network"><h2>Hợp đồng thông minh</h2><dl><div><dt>Mạng</dt><dd>{web.network}</dd></div><div><dt>Chain ID</dt><dd>{web.chain}</dd></div><div><dt>Khối mới nhất</dt><dd>{String(directory.block??'')}</dd></div></dl><Copy value={web.address}/></section>
}
