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
export async function GET(request:Request){
 const params=new URL(request.url).searchParams
 const wanted=params.get('id')
 if(wanted!==null&&!/^[A-Z0-9-]{1,32}$/.test(wanted))return Response.json({error:'Mã lô không hợp lệ.'},{status:400})
 if(!config.address)return Response.json({error:'Chưa triển khai hợp đồng.'},{status:503})
 const provider=new JsonRpcProvider(process.env.RPC_URL||'http://127.0.0.1:8545')
 try{
 if(Number((await provider.getNetwork()).chainId)!==config.chain)return Response.json({error:'Sai mạng RPC.'},{status:503})
 if(await provider.getCode(config.address)==='0x')return Response.json({error:'Không tìm thấy hợp đồng. Hãy triển khai lại.'},{status:503})
 const c=new Contract(config.address,config.abi,provider)
 const block=await provider.getBlockNumber()
 const logs:EventLog[]=[]
 for(let start=Number(process.env.START_BLOCK||config.startBlock||0);start<=block;start+=4000){
  logs.push(...await c.queryFilter('*',start,Math.min(start+3999,block)) as EventLog[])
 }
 const directory=new Map<string,any>(),events=new Map<string,any[]>(),dest=new Map<string,string>()
 const permissions:any[]=[]
 const groups=new Map<string,boolean>()
 for(const e of logs){
  const a=e.args
  const details={actor:a.actor,tx:e.transactionHash,block:e.blockNumber,time:Number(a.time)*1000}
  if(e.eventName==='Organization'){
   groups.set(a.org,a.enabled)
   permissions.push({...details,role:'admin',action:a.enabled?(permissions.some(v=>v.note===a.org)?'enableOrg':'createOrg'):'disableOrg',note:a.org})
  }else if(e.eventName==='Permission'){
   const role=roles[Number(a.assigned)]
   const entry={address:a.wallet,org:a.org,role:role||directory.get(a.wallet)?.role,active:!!role}
   directory.set(a.wallet,entry)
   permissions.push({...details,role:'admin',action:role?'assign':'revoke',note:a.org+' · '+a.wallet})
  }else if(e.eventName==='Destination')dest.set(e.transactionHash,a.recipient)
  else if(e.eventName==='History'){
   const key=a[0],member=directory.get(a.actor)
   if(!events.has(key))events.set(key,[])
   events.get(key)!.push({...details,role:member?.role,org:member?.org,action:a.action,note:dest.get(e.transactionHash)||a.note,values:a.action==='measure'?[a.temp,a.rh,a.bean].map(x=>Number(x)/10):null})
  }
 }
 const organizations=Array.from(groups,([org,enabled])=>({org,enabled}))
 for(const member of directory.values()){
  member.assigned=member.active
  member.active=member.active&&groups.get(member.org)!==false
 }
 if(params.has('directory'))return Response.json({organizations,members:Array.from(directory.values()),permissions:permissions.reverse(),block})
 const keys=Array.from(events.keys()).filter(k=>!wanted||wanted===k).reverse()
 const rows:any[]=[]
 async function load(key:string){
  const b=await c.get(key,{blockTag:block})
  let meta=null,match=false,issue=''
  try{
   const data=await profile(b.cid,b.metadataHash)
   const p=b.proof
   match=!!data&&data.id===key&&Math.round(+data.weight*1000)===Number(p.grams)&&Date.parse(data.date)/1000===Number(p.harvested)&&Math.round(+data.lat*1e6)===Number(p.lat)&&Math.round(+data.lng*1e6)===Number(p.lng)&&id(data.doc)===p.document
   if(match)meta=wanted?data:{...data,doc:undefined}
   else issue='Hồ sơ hoặc khai báo không khớp'
  }catch{issue='Không đọc được hồ sơ IPFS hợp lệ'}
  const owner=directory.get(b.owner)
  return {id:key,state:Number(b.state),owner:owner?.role,holder:owner?.org,ownerAddress:b.owner,producer:b.producer,measured:b.measured,to:b.recipient===ZeroAddress?null:directory.get(b.recipient)?.role,recipient:b.recipient,digest:b.metadataHash,cid:b.cid,meta,match,issue,history:events.get(key)!.reverse()}
 }
 for(let i=0;i<keys.length;i+=4)rows.push(...await Promise.all(keys.slice(i,i+4).map(load)))
 return Response.json(params.has("summary")?{rows,organizations,members:Array.from(directory.values()),permissions:permissions.reverse(),block}:rows)
 }catch{return Response.json({error:'Không đọc được RPC hoặc sự kiện hợp đồng.'},{status:503})}finally{provider.destroy()}
}
