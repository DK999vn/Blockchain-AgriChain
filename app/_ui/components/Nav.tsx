'use client'
import {useApp} from '../context'

export function Nav({label,connected,onWallet,onDisconnect}:{label:string;connected:boolean;onWallet:()=>void;onDisconnect:()=>void}){
 const {web,demo,roles,route,verify}=useApp()
 const items:Record<string,string>={'':'Tổng quan',...roles,verify:'Tra cứu',...(demo?{}:{explorer:'Explorer'})}
 return <header>
  <a className="brand" href="/"><svg width="34" height="36" viewBox="0 0 36 36"><path fill="#d0eb84" d="M2 4Q24 2 17 28Q0 24 2 4M34 1Q17 4 20 25Q35 21 34 1"/><path stroke="#153e34" fill="none" strokeWidth="2" d="M7 10L19 32L29 8"/></svg>AgriChain</a>
  <nav>{Object.entries(items).map(([k,v])=><a key={k} className={route===k?'on':''} href={'/'+k}>{v}</a>)}</nav>
  <small>● &nbsp;{web.network}</small>
  {!demo&&!verify&&<button id="wallet" className="light" onClick={onWallet}>{label}</button>}
  {!demo&&!verify&&connected&&<button id="disconnect" type="button" className="light" onClick={onDisconnect}>Ngắt kết nối</button>}
 </header>
}
