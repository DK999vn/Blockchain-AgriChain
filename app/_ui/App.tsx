'use client'
import {useCallback,useEffect,useMemo,useRef,useState} from 'react'
import type {FormEvent} from 'react'
import {explainError} from '../../lib/errors'
import {createSource} from '../../lib/source'
import type {Web} from '../../lib/web'
import {actionNames,confirmable,roleNames,rolesFor} from '../../lib/model'
import type {Batch,Directory} from '../../lib/model'
import {Nav} from './components/Nav'
import {Burst} from './components/Scenes'
import {AppContext} from './context'
import {Detail} from './pages/Detail'
import {Explorer} from './pages/Explorer'
import {Home} from './pages/Home'
import {Lookup} from './pages/Lookup'

type Msg={text:string;kind:string}
const empty:Directory={organizations:[],members:[],permissions:[]}

export default function App(){
 const [web,setWeb]=useState<Web|null>(null)
 const [rows,setRows]=useState<Batch[]>([])
 const [directory,setDirectory]=useState<Directory>(empty)
 const [msg,setMsg]=useState<Msg>({text:'',kind:''})
 const [ready,setReady]=useState(false)
 const [wallet,setWallet]=useState<{label:string;connected:boolean;address?:string}>({label:'Kết nối ví',connected:false})
 const busy=useRef(false)
 const rowsRef=useRef<Batch[]>([])
 const [route,slug]=useMemo(()=>typeof location==='undefined'?['','']:location.pathname.split('/').slice(1) as [string,string],[])
 const demo=process.env.NEXT_PUBLIC_AGRI_MODE==='demo',roles=useMemo(()=>rolesFor(demo),[demo])
 const verify=route==='verify',role=Object.hasOwn(roles,route)?route:''
 const selected=typeof location==='undefined'?null:(slug||new URLSearchParams(location.search).get('id'))

 const fail=useCallback((e:any)=>{
  setMsg({text:explainError(e),kind:'notice red'})
  scrollTo(0,0)
 },[])

 const load=useCallback(async(w:Web,first:boolean)=>{
  const res=await fetch('/api/batches'+(demo?'':'?'+(verify?'':'summary=1&')+(selected?'id='+encodeURIComponent(selected):'')),{cache:'no-store',signal:AbortSignal.timeout(25000)})
  if(!res.ok)throw Error((await res.json().catch(()=>({}))).error||'Không đọc được blockchain. Kiểm tra RPC và deployment.json.')
  const result=await res.json()
  const data:Batch[]=Array.isArray(result)?result:result.rows
  if(!Array.isArray(result))setDirectory({organizations:result.organizations||[],members:result.members,permissions:result.permissions,administrator:result.administrator,pendingAdmin:result.pendingAdmin,devices:result.devices,block:result.block})
  for(const b of data){
   let cached:string|null=null;try{cached=localStorage.getItem('agri:'+b.digest)}catch{}
   if(cached){try{b.match=b.match&&(await w.digest(JSON.parse(cached)))===b.digest}catch{b.match=false}}
  }
  if(!first&&JSON.stringify(rowsRef.current)===JSON.stringify(data))return
  rowsRef.current=data;setRows(data);setReady(true)
 },[verify,selected,demo])

 const showWallet=useCallback(async(w:Web,silent:boolean)=>{
  try{
   const info=silent?await w.restore():await w.connect()
   if(!info)return
   const name=roleNames[info.role]||'Chưa phân quyền'
   setWallet({label:name+' · '+info.address.slice(0,6)+'…'+info.address.slice(-4)+' · '+info.balance+' ETH · chain '+info.chain,connected:true,address:info.address})
   // A nominated administrator has no role yet but must be able to open the admin page and accept.
   if(role==='admin'&&!info.role&&info.nominee)return
   if(role&&info.role!==role)throw Error('Ví hiện tại thuộc nhóm '+name+'. Hãy chọn tài khoản '+roleNames[role]+'.')
  }catch(e){fail(e)}
 },[role,fail])

 useEffect(()=>{
  const w=window as any
  let timer:ReturnType<typeof setInterval>|undefined,cancelled=false
  createSource(w).then(instance=>{
   if(cancelled)return
   if(instance.kind==='web3')w.agri=instance
   setWeb(instance)
   try{const note=sessionStorage.getItem('agri-result');if(note){sessionStorage.removeItem('agri-result');setMsg({text:note,kind:'notice'})}}catch{}
   load(instance,true).catch(fail)
   if(!verify&&instance.kind==='web3')showWallet(instance,true)
   if(verify&&slug){
    let refreshing=false
    timer=setInterval(async()=>{
     if(refreshing)return;refreshing=true
     try{await load(instance,false)}catch(e){setRows([]);fail(e)}finally{refreshing=false}
    },15000)
   }
  }).catch(fail)
  return()=>{cancelled=true;if(timer)clearInterval(timer)}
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
   const data:any={role,action,partner:d.partner,wallet:d.wallet,level:d.level,org:d.org?.trim(),id:selected,code:d.code,note:d.note?.trim(),reading:d.reading,digest:b?.digest}
   if(action==='register'){
    const file=d.doc as File
    if(file.size>2*1024*1024||!['image/png','image/jpeg','application/pdf'].includes(file.type))throw Error('Chọn PDF, JPG hoặc PNG tối đa 2 MB.')
    d.mime=file.type;d.doc=await new Promise<string>((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result as string);r.onerror=no;r.readAsDataURL(file)})
    data.meta=d;data.id=d.id
   }
   if(action==='measure')data.values=[+d.v0,+d.v1,+d.v2]
   if(confirmable.includes(action)&&!confirm(actionNames[action]+' '+(selected||d.wallet||d.org||'')+'?'))return
   const notify=(text:string)=>{setMsg({text,kind:'notice'});scrollTo(0,0)}
   if(!demo){
    notify('Chờ xác nhận trong MetaMask…')
    data.pending=(hash:string)=>notify('Đang chờ ghi khối · '+hash)
   }
   const result=await web.send(data)
   const report=demo?'Đã lưu · '+actionNames[action]:'Đã xác nhận · Block '+result.block+' · Gas '+result.gas+' · '+result.hash
   try{sessionStorage.setItem('agri-result',report)}catch{}
   if(data.meta)try{localStorage.setItem('agri:'+(await web.digest(d)),JSON.stringify(d))}catch{}
   location.href='/'+role+(data.id?'?id='+data.id:'')
  }catch(err){fail(err)}finally{busy.current=false;btn.disabled=false;btn.textContent=actionNames[action]}
 },[web,role,selected,fail,demo])

 // Server render and first client render match: only the empty root until the client has mounted.
 if(!web)return <div id="root" className="min-h-screen antialiased"/>

 const ctx={web,demo,roles,role,route,verify,selected,rows,directory,account:wallet.address||'',submit,fail}
 const b=rows.find(x=>x.id===selected)
 const note=!ready&&!msg.text
 return <div id="root" className="min-h-screen antialiased"><AppContext.Provider value={ctx}>
  <Nav label={wallet.label} connected={wallet.connected} onWallet={()=>showWallet(web,false)} onDisconnect={()=>web.disconnect()}/>
  <main>
   {/^Đã (xác nhận|lưu) ·/.test(msg.text)&&<Burst/>}
   <div id="msg" role="status" className={msg.kind+(/^(Chờ xác nhận|Đang chờ)/.test(msg.text)?' busy':'')}>{msg.text}</div>
   {note?<p>Đang tải hồ sơ…</p>:ready&&(route==='explorer'&&!demo?<Explorer/>:selected?(b?<Detail b={b}/>:<><h1>Không tìm thấy lô</h1><a href="/verify">Tra cứu lại</a></>):verify?<Lookup/>:<Home/>)}
  </main>
 </AppContext.Provider></div>
}
