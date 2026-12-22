// Small durable state shared by every Next.js worker process on the same host: rate-limit buckets, spent upload
// nonces and the HMAC secret. Files live in AGRI_STATE_DIR (default ./.run) and are updated under a lock file.
// Limit (honest): this is per host. Several hosts behind a load balancer need a shared store such as Redis.
import {closeSync,mkdirSync,openSync,readFileSync,renameSync,statSync,unlinkSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {randomBytes} from 'node:crypto'

const dir=()=>process.env.AGRI_STATE_DIR||join(process.cwd(),'.run')
const pause=(ms:number)=>Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,ms)

function locked<T>(name:string,work:()=>T):T{
 mkdirSync(dir(),{recursive:true})
 const lock=join(dir(),name+'.lock'),started=Date.now()
 for(;;){
  try{closeSync(openSync(lock,'wx'));break}
  catch(e:any){
   if(e.code!=='EEXIST')throw e
   try{if(Date.now()-statSync(lock).mtimeMs>5000)unlinkSync(lock)}catch{}
   if(Date.now()-started>3000)throw Error('state lock timeout')
   pause(10)
  }
 }
 try{return work()}finally{try{unlinkSync(lock)}catch{}}
}
function read<T>(name:string,fallback:T):T{try{return JSON.parse(readFileSync(join(dir(),name),'utf8'))}catch{return fallback}}
function write(name:string,value:unknown){
 const file=join(dir(),name),temp=file+'.'+process.pid+'.tmp'
 writeFileSync(temp,JSON.stringify(value));renameSync(temp,file)
}

/** Sliding-window limiter. Returns true when the call is allowed and records it. */
export function hit(key:string,limit:number,windowMs:number,now=Date.now()):boolean{
 return locked('rate',()=>{
  const all=read<Record<string,number[]>>('rate.json',{})
  for(const k of Object.keys(all)){all[k]=all[k].filter(t=>now-t<3600000);if(!all[k].length)delete all[k]}
  const recent=(all[key]||[]).filter(t=>now-t<windowMs)
  if(recent.length>=limit){all[key]=recent;write('rate.json',all);return false}
  recent.push(now);all[key]=recent;write('rate.json',all);return true
 })
}

/** Marks an upload nonce as used. Returns false if it was used before. Entries are dropped after they expire. */
export function spend(nonce:string,expires:number,now=Date.now()):boolean{
 return locked('nonces',()=>{
  const used=read<Record<string,number>>('nonces.json',{})
  for(const k of Object.keys(used))if(used[k]*1000<now)delete used[k]
  if(Object.hasOwn(used,nonce))return false
  used[nonce]=expires;write('nonces.json',used);return true
 })
}

/** HMAC key that proves a challenge was issued by this server. Created once and kept on disk. */
export function secret():string{
 const file=join(dir(),'upload-secret')
 try{return readFileSync(file,'utf8')}catch{}
 mkdirSync(dir(),{recursive:true})
 try{writeFileSync(file,randomBytes(32).toString('hex'),{flag:'wx',mode:0o600})}catch{}
 return readFileSync(file,'utf8')
}
