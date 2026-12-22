'use client'
import {useEffect,useState,useSyncExternalStore} from 'react'

// One switch for all movement. The system setting "reduce motion" decides until the visitor uses the button in the header.
const KEY='agri-motion',subs=new Set<()=>void>()
const read=()=>{let saved:string|null=null;try{saved=localStorage.getItem(KEY)}catch{}return saved?saved==='on':!matchMedia('(prefers-reduced-motion:reduce)').matches}
const listen=(f:()=>void)=>{subs.add(f);return()=>{subs.delete(f)}}
export function useMotion():[boolean,()=>void]{
 const on=useSyncExternalStore(listen,read,()=>true)
 useEffect(()=>{document.documentElement.dataset.motion=on?'on':'off'},[on])
 return [on,()=>{try{localStorage.setItem(KEY,on?'off':'on')}catch{}subs.forEach(f=>f())}]
}
// Counts from zero to the value once; screen readers get the final number from the first frame.
export function Count({n}:{n:number}){
 const [on]=useMotion(),[v,setV]=useState(on?0:n)
 useEffect(()=>{
  if(!on||!n){setV(n);return}
  let f=0;const t0=performance.now(),step=(t:number)=>{const k=Math.min(1,(t-t0)/900);setV(Math.round(n*(1-Math.pow(1-k,3))));if(k<1)f=requestAnimationFrame(step)}
  f=requestAnimationFrame(step);return()=>cancelAnimationFrame(f)
 },[n,on])
 return <><span aria-hidden="true">{v}</span><span className="sr">{n}</span></>
}
