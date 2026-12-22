'use client'
import {useCallback,useEffect,useMemo,useRef,useState} from 'react'
import type {FormEvent} from 'react'
import {createWeb,listenWallet} from '../../lib/web3'
import type {Web} from '../../lib/web3'
import {actionNames,confirmable,roleNames} from '../../lib/model'
import type {Batch,Directory} from '../../lib/model'
import {AppContext} from './parts'
import {Detail,Explorer,Home,Lookup,Nav} from './views'

type Msg={text:string;kind:string}
const empty:Directory={organizations:[],members:[],permissions:[]}

async function post(data:any){
 const r=await fetch('/api/batches',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 const result=await r.json();if(!r.ok)throw Error(result.error);return result
}

export default function App(){
 const [web,setWeb]=useState<Web|null>(null)
 const [rows,setRows]=useState<Batch[]>([])
 const [directory,setDirectory]=useState<Directory>(empty)
 const [msg,setMsg]=useState<Msg>({text:'',kind:''})
 const [ready,setReady]=useState(false)
 const [wallet,setWallet]=useState<{label:string;connected:boolean}>({label:'Kết nối ví',connected:false})
 const busy=useRef(false)
 const rowsRef=useRef<Batch[]>([])
 const [route,slug]=useMemo(()=>typeof location==='undefined'?['','']:location.pathname.split('/').slice(1) as [string,string],[])
 const verify=route==='verify',role=Object.hasOwn(roleNames,route)?route:''
 const selected=typeof location==='undefined'?null:(slug||new URLSearchParams(location.search).get('id'))

 const fail=useCallback((e:any)=>{
  setMsg({text:(e?.code==='ACTION_REJECTED'||e?.code===4001)?'Bạn đã từ chối giao dịch.':'Thất bại · '+(e?.shortMessage||e?.message),kind:'notice red'})
  scrollTo(0,0)
 },[])

 const load=useCallback(async(w:Web,first:boolean)=>{
  const res=await fetch('/api/batches?'+(verify?'':'summary=1&')+(selected?'id='+encodeURIComponent(selected):''),{cache:'no-store',signal:AbortSignal.timeout(25000)})
  if(!res.ok)throw Error((await res.json().catch(()=>({}))).error||'Không đọc được blockchain. Kiểm tra RPC và deployment.json.')
  const result=await res.json()
  const data:Batch[]=Array.isArray(result)?result:result.rows
  if(!Array.isArray(result))setDirectory({organizations:result.organizations||[],members:result.members,permissions:result.permissions,block:result.block})
  for(const b of data){
   let cached:string|null=null;try{cached=localStorage.getItem('agri:'+b.digest)}catch{}
   if(cached){try{b.match=b.match&&w.digest(JSON.parse(cached))===b.digest}catch{b.match=false}}
  }
  if(!first&&JSON.stringify(rowsRef.current)===JSON.stringify(data))return
  rowsRef.current=data;setRows(data);setReady(true)
 },[verify,selected])

 const showWallet=useCallback(async(w:Web,silent:boolean)=>{
  try{
   const info=silent?await w.restore():await w.connect()
   if(!info)return
   const name=roleNames[info.role]||'Chưa phân quyền'
   setWallet({label:name+' · '+info.address.slice(0,6)+'…'+info.address.slice(-4)+' · '+info.balance+' ETH · chain '+info.chain,connected:true})
   if(role&&info.role!==role)throw Error('Ví hiện tại thuộc nhóm '+name+'. Hãy chọn tài khoản '+roleNames[role]+'.')
  }catch(e){fail(e)}
 },[role,fail])

 useEffect(()=>{
  const w=window as any
  const instance=createWeb(w)
  w.agri=instance
  listenWallet(w)
  setWeb(instance)
  try{const note=sessionStorage.getItem('agri-result');if(note){sessionStorage.removeItem('agri-result');setMsg({text:note,kind:'notice'})}}catch{}
  load(instance,true).catch(fail)
  if(!verify)showWallet(instance,true)
  if(verify&&slug){
   let refreshing=false
   const timer=setInterval(async()=>{
    if(refreshing)return;refreshing=true
    try{await load(instance,false)}catch(e){setRows([]);fail(e)}finally{refreshing=false}
   },15000)
   return()=>clearInterval(timer)
  }
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[])

 const submit=useCallback(async(e:FormEvent<HTMLFormElement>)=>{
  e.preventDefault();if(busy.current||!web)return
  const f=e.currentTarget,action=f.dataset.action!,d:any=Object.fromEntries(new FormData(f))
  if(action==='lookup'){
   if(!/^[A-Z0-9-]{1,32}$/i.test(d.id.trim()))return fail(Error('Mã lô không hợp lệ.'))
   location.href='/verify/'+encodeURIComponent(d.id.trim().toUpperCase());return
  }
  busy.current=true
  const btn=f.querySelector('button:last-of-type') as HTMLButtonElement
  btn.disabled=true;btn.textContent='Đang xử lý…'
  try{
   const b=rowsRef.current.find(x=>x.id===selected)
   const data:any={role,action,partner:d.partner,wallet:d.wallet,level:d.level,org:d.org?.trim(),id:selected,code:d.code,note:d.note?.trim(),digest:b?.digest}
   if(action==='register'){
    const file=d.doc as File
    if(file.size>2*1024*1024||!['image/png','image/jpeg','application/pdf'].includes(file.type))throw Error('Chọn PDF, JPG hoặc PNG tối đa 2 MB.')
    d.mime=file.type;d.doc=await new Promise<string>((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result as string);r.onerror=no;r.readAsDataURL(file)})
    data.meta=d;data.id=d.id
   }
   if(action==='measure')data.values=[+d.v0,+d.v1,+d.v2]
   if(confirmable.includes(action)&&!confirm(actionNames[action]+' '+(selected||d.wallet||d.org||'')+'?'))return
   const notify=(text:string)=>{setMsg({text,kind:'notice'});scrollTo(0,0)}
   notify('Chờ xác nhận trong MetaMask…')
   data.pending=(hash:string)=>notify('Đang chờ ghi khối · '+hash)
   const result=await web.send(data)
   const report='Đã xác nhận · Block '+result.block+' · Gas '+result.gas+' · '+result.hash
   try{sessionStorage.setItem('agri-result',report)}catch{}
   if(data.meta)try{localStorage.setItem('agri:'+web.digest(d),JSON.stringify(d))}catch{}
   location.href='/'+role+(data.id?'?id='+data.id:'')
  }catch(err){fail(err)}finally{busy.current=false;btn.disabled=false;btn.textContent=actionNames[action]}
 },[web,role,selected,fail])

 // Server render and first client render match: only the empty root until the client has mounted.
 if(!web)return <div id="root" className="min-h-screen antialiased"/>

 const ctx={web,role,route,verify,selected,rows,directory,submit,fail}
 const b=rows.find(x=>x.id===selected)
 const note=!ready&&!msg.text
 return <div id="root" className="min-h-screen antialiased"><AppContext.Provider value={ctx}>
  <Nav label={wallet.label} connected={wallet.connected} onWallet={()=>showWallet(web,false)} onDisconnect={()=>web.disconnect()}/>
  <main>
   <div id="msg" role="status" className={msg.kind}>{msg.text}</div>
   {note?'Đang tải hồ sơ…':ready&&(route==='explorer'?<Explorer/>:selected?(b?<Detail b={b}/>:<><h1>Không tìm thấy lô</h1><a href="/verify">Tra cứu lại</a></>):verify?<Lookup/>:<Home/>)}
  </main>
 </AppContext.Provider></div>
}
