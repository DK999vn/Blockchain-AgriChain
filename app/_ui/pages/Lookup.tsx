'use client'
import {useRef,useState} from 'react'
import {Field} from '../components/forms'
import {PageHead} from '../components/Scenes'
import {useApp} from '../context'

export function Lookup(){
 const {submit,fail}=useApp()
 const video=useRef<HTMLVideoElement>(null)
 const [live,setLive]=useState(false)
 const [busy,setBusy]=useState(false)
 const stream=useRef<MediaStream|null>(null)
 const supported=typeof window!=='undefined'&&'BarcodeDetector' in window&&!!navigator.mediaDevices
 const stop=()=>{stream.current?.getTracks().forEach(t=>t.stop());stream.current=null;setLive(false)}
 const scan=async()=>{
  setBusy(true)
  try{
   const reader=new (window as any).BarcodeDetector({formats:['qr_code']})
   stream.current=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}}})
   setLive(true)
   const v=video.current!;v.srcObject=stream.current;await v.play()
   window.addEventListener('pagehide',stop,{once:true})
   while(stream.current){
    const [hit]=await reader.detect(v)
    if(hit){stop();const id=hit.rawValue.match(/\/verify\/([A-Z0-9-]{1,32})$/)?.[1];if(!id)throw Error('Mã QR không hợp lệ.');location.href='/verify/'+id;break}
    await new Promise(ok=>setTimeout(ok,220))
   }
  }catch(e){stop();fail(e)}finally{setBusy(false)}
 }
 return <><PageHead name="verify" title="Tra cứu hộ chiếu" text="Nhập mã lô in trên bao, hoặc quét mã QR bằng camera."/><div className="lookup">
  <form data-action="lookup" onSubmit={submit}><Field name="id" title="Mã lô" placeholder="DAKLAK-2601" autoCapitalize="characters"/><button>Xem hộ chiếu</button></form>
  {supported?<><button id="scan" className="light" disabled={busy} onClick={scan}>Quét mã QR</button><button id="stop" className="light" hidden={!live} onClick={stop}>Dừng camera</button><video ref={video} playsInline hidden={!live}/></>:<p className="hint">Trình duyệt này không quét được QR. Hãy mở camera điện thoại và hướng vào mã trên bao.</p>}
 </div></>
}
