import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {mkdtempSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'
const server=spawn(process.execPath,[fileURLToPath(new URL('../demo.cjs',import.meta.url))],{cwd:mkdtempSync(join(tmpdir(),'agrichain-')),env:{...process.env,HOST:'127.0.0.1',PORT:32119}})
const url='http://127.0.0.1:32119/api/batches'
try{
await once(server.stdout,'data')
const id='DL-TEST';let code='abcdef'
const get=async()=> (await (await fetch(url)).json()).find(x=>x.id===id)
async function run(role,action,extra={},ok=true){
 const result=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,role,id,code,...extra})})
 assert.equal(result.ok,ok,action)
}
await run('producer','register',{meta:{id,area:'Ea Kar',weight:500,variety:'Robusta',farm:'HTX',date:'2025-01-01',lat:12,lng:108,kind:'COA',mime:'application/pdf',doc:'data:application/pdf;base64,'+(await import('node:fs')).readFileSync(new URL('../public/DEMO.pdf',import.meta.url)).toString('base64')}})
assert.equal((await get()).match,true)
await run('producer','initiateHandover',{},false)
await run('carrier','approveQuality',{},false)
await run('inspector','approveQuality')
await run('producer','initiateHandover')
await run('producer','cancelHandover')
await run('carrier','confirmHandover',{},false)
for(const [from,to] of [['producer','carrier'],['carrier','retailer']]){
 code='abcdef'+to;await run(from,'initiateHandover')
 await run(to,'confirmHandover',{code:'incorrect'},false)
 await run(to,'confirmHandover')
 await run(to,'measure',{values:[25,65,12.5]})
 assert.equal((await get()).owner,to)
}
await run('retailer','sell')
await run('producer','recallBatch',{note:'QA'})
assert.equal((await get()).state,6)
assert.equal((await get()).history[0].note,'QA')
code='separate';await run('carrier','initiateHandover',{id:'DL-2604'})
await run('carrier','measure',{id:'DL-2604',values:[21,65.1,11]})
await run('retailer','confirmHandover',{id:'DL-2604'},false)
assert.match(await (await fetch(new URL('/qr?url=http://localhost:3000/verify/DL-TEST',url))).text(),/^<svg/)
console.log('Demo API + QR OK')
}finally{server.kill()}
