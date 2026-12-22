'use client'
import {useEffect,useRef,useState} from 'react'
import type {ReactNode} from 'react'
import type {Api} from '../three/stage'
import {useMotion} from '../motion'

// Loads a 3D scene after the page is usable. Without WebGL the flat drawing stays; off screen or with motion off nothing is drawn.
export function Stage3D({load,focus=-1,className,label,fallback}:{load:(canvas:HTMLCanvasElement)=>Promise<Api>;focus?:number;className:string;label:string;fallback?:ReactNode}){
 const ref=useRef<HTMLCanvasElement>(null),api=useRef<Api|null>(null),make=useRef(load)
 const [state,setState]=useState<'wait'|'ready'|'none'>('wait'),[motion]=useMotion()
 useEffect(()=>{
  const canvas=ref.current!;let gone=false,watch:IntersectionObserver|undefined
  make.current(canvas).then(a=>{
   if(gone)return a.dispose()
   api.current=a;setState('ready');watch=new IntersectionObserver(([e])=>a.show(e.isIntersecting));watch.observe(canvas)
  }).catch(()=>{if(!gone)setState('none')})
  return()=>{gone=true;watch?.disconnect();api.current?.dispose();api.current=null}
 },[])
 useEffect(()=>{api.current?.still(!motion)},[motion,state])
 useEffect(()=>{api.current?.focus?.(focus)},[focus,state])
 return <div className={'stage3d '+className+' '+state}>{state==='none'?fallback:<canvas ref={ref} role="img" aria-label={label}/>}</div>
}
