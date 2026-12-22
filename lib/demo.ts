// Demo Mode source: no wallet, no chain. Rows live in the demo server (demo.cjs); every write is a plain POST.
import type {Web} from './web'
async function post(data:any){
 const r=await fetch('/api/batches',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
 const result=await r.json();if(!r.ok)throw Error(result.error);return result
}
export function createDemo():Web{
 return {
  kind:'demo',chain:0,address:'',origin:location.origin,network:'Demo cục bộ',
  digest:m=>post({action:'digest',meta:m}),
  async connect(){throw Error('Demo Mode không có ví.')},
  async restore(){return null},
  async disconnect(){},
  async send(d){await post(d);return {hash:'',block:0,gas:''}}
 }
}
