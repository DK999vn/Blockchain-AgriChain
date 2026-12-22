import {spawn} from 'node:child_process'
import {existsSync} from 'node:fs'
import {join} from 'node:path'

export const localIPFS=process.env.AGRI_STORAGE==='kubo'
// Local Kubo CLI takes a repository lock. Share the queue between Next routes.
const queue=globalThis as typeof globalThis & {agriKubo?: Promise<void>}
export function kubo(args:string[],input=''):Promise<string>{
 const next=(queue.agriKubo??Promise.resolve()).then(()=>invoke(args,input))
 queue.agriKubo=next.then(()=>undefined,()=>undefined)
 return next
}
function invoke(args:string[],input:string):Promise<string>{
 const exe=process.platform==='win32'?'ipfs.exe':'ipfs'
 const root=join(process.cwd(),'node_modules','kubo')
 const binary=process.env.KUBO_BIN||['kubo','bin','go-ipfs'].map(d=>join(root,d,exe)).find(p=>existsSync(p))||exe
 return new Promise((resolve,reject)=>{
  const child=spawn(binary,['--offline',...args],{windowsHide:true,timeout:20000,env:{...process.env,IPFS_PATH:join(process.cwd(),'.agri-ipfs')}})
  let result='',error=''
  child.stdout.setEncoding('utf8')
  child.stdout.on('data',s=>{result+=s;if(result.length>3500000)child.kill()})
  child.stderr.on('data',s=>error+=s)
  child.on('error',reject)
  child.stdin.on('error',reject)
  child.on('close',n=>n===0?resolve(result):reject(Error(error||'Kubo failed')))
  child.stdin.end(input)
 })
}
// Public IPFS through Pinata. The key stays on the server (PINATA_JWT) and never reaches the browser.
export const pinataReady=()=>!localIPFS&&!!process.env.PINATA_JWT
export async function pinata(body:string,name:string):Promise<string>{
 const form=new FormData()
 form.append('network','public')
 form.append('name',name)
 form.append('file',new Blob([body],{type:'application/json'}),name)
 const r=await fetch(process.env.PINATA_UPLOAD_URL||'https://uploads.pinata.cloud/v3/files',{method:'POST',headers:{Authorization:'Bearer '+process.env.PINATA_JWT},body:form,signal:AbortSignal.timeout(30000)})
 if(!r.ok)throw Error('Pinata HTTP '+r.status)
 const cid=(await r.json()).data?.cid
 if(!/^[a-zA-Z0-9]{20,100}$/.test(cid||''))throw Error('Pinata CID')
 return cid
}
// The caller compares the profile with the hash on chain, so any public gateway can serve it.
const gateways=process.env.IPFS_GATEWAY?[process.env.IPFS_GATEWAY]:['https://gateway.pinata.cloud/ipfs/','https://ipfs.io/ipfs/','https://dweb.link/ipfs/']
export async function readProfile(cid:string){
 if(!/^[a-zA-Z0-9]{20,100}$/.test(cid))throw Error('CID')
 if(localIPFS)return JSON.parse(await kubo(['cat',cid]))
 for(const base of gateways){
  try{
   const r=await fetch(base+cid,{cache:'no-store',signal:AbortSignal.timeout(9000)})
   if(r.ok)return await r.json()
  }catch{}
 }
 throw Error('IPFS')
}
