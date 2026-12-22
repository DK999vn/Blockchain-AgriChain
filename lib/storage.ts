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
export async function readProfile(cid:string){
 if(!/^[a-zA-Z0-9]{20,100}$/.test(cid))throw Error('CID')
 if(localIPFS)return JSON.parse(await kubo(['cat',cid]))
 const r=await fetch((process.env.IPFS_GATEWAY||'https://gateway.pinata.cloud/ipfs/')+cid,{cache:'no-store',signal:AbortSignal.timeout(9000)})
 if(!r.ok)throw Error('IPFS')
 return r.json()
}
