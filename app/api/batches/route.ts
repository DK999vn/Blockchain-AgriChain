import {readProfile} from '../../../lib/storage'
import {Contract,JsonRpcProvider,id,ZeroAddress,EventLog} from 'ethers'
import config from '../../../deployment.json'
import {validate} from '../../../lib/profile.cjs'
export const dynamic='force-dynamic'
const roles=['','inspector','producer','carrier','retailer','admin']
const cache=new Map<string,{until:number,data:any}>()
async function profile(cid:string,digest:string){
 const key=cid+digest
 const hit=cache.get(key)
 if(hit&&hit.until>Date.now())return hit.data
 const data=await readProfile(cid)
 if(id(JSON.stringify(data))!==digest)return null
 validate(data)
 if(cache.size>=12)cache.delete(cache.keys().next().value!)
 cache.set(key,{until:Date.now()+10000,data})
 return data
}
type Index={contract:string,last:number,lastHash:string,directory:Map<string,any>,events:Map<string,any[]>,dest:Map<string,string>,permissions:any[],groups:Map<string,boolean>,devices:Map<string,boolean>,admin:{current:string,pending:string}}
const MAX_PERMISSIONS=5000,PAGE=100,MAX_LIMIT=500
const fresh=(start:number):Index=>({contract:config.address,last:start-1,lastHash:'',directory:new Map(),events:new Map(),dest:new Map(),permissions:[],groups:new Map(),devices:new Map(),admin:{current:'',pending:''}})
let index:Index|null=null
let syncQueue:Promise<unknown>=Promise.resolve()
// Folds one contract event into the in-memory index (same mapping the API always used).
function apply(x:Index,e:EventLog){
 const a=e.args
 const details={actor:a.actor,tx:e.transactionHash,block:e.blockNumber,time:Number(a.time)*1000}
 if(e.eventName==='Organization'){
  x.groups.set(a.org,a.enabled)
  x.permissions.push({...details,role:'admin',action:a.enabled?(x.permissions.some(v=>v.note===a.org)?'enableOrg':'createOrg'):'disableOrg',note:a.org})
 }else if(e.eventName==='Permission'){
  const role=roles[Number(a.assigned)]
  if(role==='admin')x.admin.current=a.wallet
  x.directory.set(a.wallet,{address:a.wallet,org:a.org,role:role||x.directory.get(a.wallet)?.role,active:!!role})
  x.permissions.push({...details,role:'admin',action:role?'assign':'revoke',note:a.org+' · '+a.wallet})
 }else if(e.eventName==='DeviceSet'){
  x.devices.set(a.device,a.enabled)
  x.permissions.push({...details,role:'admin',action:a.enabled?'enableDevice':'disableDevice',note:a.device})
 }else if(e.eventName==='AdminProposed')x.admin.pending=a.proposed===ZeroAddress?'':a.proposed
 else if(e.eventName==='AdminTransferred'){
  x.admin={current:a.newAdmin,pending:''}
  x.permissions.push({...details,actor:a.newAdmin,role:'admin',action:'acceptAdmin',note:a.previousAdmin+' → '+a.newAdmin})
 }else if(e.eventName==='Destination')x.dest.set(e.transactionHash,a.recipient)
 else if(e.eventName==='History'){
  const key=a[0],member=x.directory.get(a.actor)
  if(!x.events.has(key))x.events.set(key,[])
  x.events.get(key)!.push({...details,role:member?.role,org:member?.org,action:a.action,note:x.dest.get(e.transactionHash)||a.note,values:a.action==='measure'?[a.temp,a.rh,a.bean].map(v=>Number(v)/10):null})
 }
 if(x.permissions.length>MAX_PERMISSIONS)x.permissions.splice(0,x.permissions.length-MAX_PERMISSIONS)
}
// Reads only the blocks added since the last request. Starts over if the chain was reset, reorganised or the contract changed.
async function sync(provider:JsonRpcProvider,c:Contract,head:number):Promise<Index>{
 const start=Number(process.env.START_BLOCK||config.startBlock||0)
 const usable=index&&index.contract===config.address&&index.last<=head&&(index.last<start||(await provider.getBlock(index.last))?.hash===index.lastHash)
 if(!usable)index=fresh(start)
 const x=index!
 for(let from=x.last+1;from<=head;from+=4000){
  const to=Math.min(from+3999,head)
  for(const e of await c.queryFilter('*',from,to) as EventLog[])apply(x,e)
  x.last=to;x.lastHash=(await provider.getBlock(to))?.hash||''
 }
 return x
}
const synced=(provider:JsonRpcProvider,c:Contract,head:number)=>{
 const run=syncQueue.then(()=>sync(provider,c,head))
 syncQueue=run.catch(()=>undefined)
 return run
}
// Batch ids newest first, read through the contract's paginated getter instead of scanning events.
async function recentIds(c:Contract,head:number,offset:number,limit:number){
 const total=Number(await c.batchCount({blockTag:head}))
 const upper=Math.max(0,total-offset),lower=Math.max(0,upper-limit),out:string[]=[]
 for(let from=lower;from<upper;from+=PAGE)out.push(...await c.list(from,Math.min(PAGE,upper-from),{blockTag:head}) as string[])
 return out.reverse()
}
export async function GET(request:Request){
 const params=new URL(request.url).searchParams
 const wanted=params.get('id')
 if(wanted!==null&&!/^[A-Z0-9-]{1,32}$/.test(wanted))return Response.json({error:'Mã lô không hợp lệ.'},{status:400})
 const offset=params.has('offset')?Number(params.get('offset')):0,limit=params.has('limit')?Number(params.get('limit')):Number.MAX_SAFE_INTEGER
 if(!Number.isInteger(offset)||offset<0||(params.has('limit')&&(!Number.isInteger(limit)||limit<1||limit>MAX_LIMIT)))return Response.json({error:'offset hoặc limit không hợp lệ.'},{status:400})
 if(!config.address)return Response.json({error:'Chưa triển khai hợp đồng.'},{status:503})
 const provider=new JsonRpcProvider(process.env.RPC_URL||'http://127.0.0.1:8545')
 try{
 if(Number((await provider.getNetwork()).chainId)!==config.chain)return Response.json({error:'Sai mạng RPC.'},{status:503})
 if(await provider.getCode(config.address)==='0x')return Response.json({error:'Không tìm thấy hợp đồng. Hãy triển khai lại.'},{status:503})
 const c=new Contract(config.address,config.abi,provider)
 const block=await provider.getBlockNumber()
 const {directory,events,permissions,groups,devices,admin}=await synced(provider,c,block)
 const organizations=Array.from(groups,([org,enabled])=>({org,enabled}))
 const members=Array.from(directory.values(),m=>({...m,assigned:m.active,active:m.active&&groups.get(m.org)!==false}))
 const history=[...permissions].reverse()
 const control={administrator:admin.current,pendingAdmin:admin.pending,devices:Array.from(devices,([address,enabled])=>({address,enabled}))}
 if(params.has('directory'))return Response.json({organizations,members,permissions:history,...control,block})
 const keys=wanted?[wanted]:await recentIds(c,block,offset,limit)
 const rows:any[]=[]
 async function load(key:string){
  const b=await c.get(key,{blockTag:block})
  if(Number(b.state)===0)return null
  let meta=null,match=false,issue=''
  try{
   const data=await profile(b.cid,b.metadataHash)
   const p=b.proof
   match=!!data&&data.id===key&&Math.round(+data.weight*1000)===Number(p.grams)&&Date.parse(data.date)/1000===Number(p.harvested)&&Math.round(+data.lat*1e6)===Number(p.lat)&&Math.round(+data.lng*1e6)===Number(p.lng)&&id(data.doc)===p.document
   if(match)meta=wanted?data:{...data,doc:undefined}
   else issue='Hồ sơ hoặc khai báo không khớp'
  }catch{issue='Không đọc được hồ sơ IPFS hợp lệ'}
  const owner=directory.get(b.owner)
  return {id:key,state:Number(b.state),owner:owner?.role,holder:owner?.org,ownerAddress:b.owner,producer:b.producer,measured:b.measured,to:b.recipient===ZeroAddress?null:directory.get(b.recipient)?.role,recipient:b.recipient,digest:b.metadataHash,cid:b.cid,meta,match,issue,history:[...(events.get(key)||[])].reverse()}
 }
 for(let i=0;i<keys.length;i+=4)rows.push(...(await Promise.all(keys.slice(i,i+4).map(load))).filter(Boolean))
 return Response.json(params.has("summary")?{rows,organizations,members,permissions:history,...control,block}:rows)
 }catch{return Response.json({error:'Không đọc được RPC hoặc sự kiện hợp đồng.'},{status:503})}finally{provider.destroy()}
}
