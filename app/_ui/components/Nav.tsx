'use client'
import {useApp} from '../context'
import {useMotion} from '../motion'

export function Nav({label,connected,onWallet,onDisconnect}:{label:string;connected:boolean;onWallet:()=>void;onDisconnect:()=>void}){
 const {web,demo,roles,route,verify}=useApp(),[motion,toggle]=useMotion()
 const items:Record<string,string>={'':'Tổng quan',verify:'Tra cứu',...roles,...(demo?{}:{explorer:'Sổ giao dịch'})}
 // "Nông trại · 0x12…ab · 1.0000 ETH · chain 31337": the chain id stays for screen readers, the network is shown on the left.
 const [who,address,balance,chain]=label.split(' · ')
 return <header>
  <div className="bar-top">
   <a className="brand" href="/"><svg width="30" height="34" viewBox="0 0 30 34" aria-hidden="true"><path fill="#2B936C" d="M15 12C15 4 21 0 29 1C29 9 23 13 15 12Z"/><circle cx="9.5" cy="22" r="9.5" fill="#D8262C"/><circle cx="21.5" cy="25" r="8.5" fill="#F5B81F"/><path d="M15 12Q11 12 9.500 14M15 12Q20 13 21 17" stroke="#2B936C" strokeWidth="2" fill="none"/></svg>AgriChain</a>
   <small>{web.network}</small>
   <button id="motion" type="button" title={motion?'Dừng chuyển động':'Bật chuyển động'} aria-label={motion?'Dừng chuyển động':'Bật chuyển động'} onClick={toggle}><svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true"><path d={motion?'M2 1h4v12H2zM8 1h4v12H8z':'M2 0l11 7-11 7z'}/></svg></button>
   {!demo&&!verify&&<div className="wallet"><button id="wallet" onClick={onWallet}>{address?<><b>{who}</b><span className="sr"> · </span><span>{address}</span><span className="sr"> · </span><span className="eth">{balance}</span><span className="sr"> · {chain}</span></>:label}</button>
    {connected&&<button id="disconnect" type="button" onClick={onDisconnect}>Ngắt kết nối</button>}</div>}
  </div>
  <nav aria-label="Trang">{Object.entries(items).map(([k,v])=><a key={k} className={route===k?'on':''} aria-current={route===k?'page':undefined} href={'/'+k}>{v}</a>)}</nav>
 </header>
}
