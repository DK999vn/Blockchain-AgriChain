import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {mkdtempSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {once} from 'node:events'
import {fileURLToPath} from 'node:url'
const cwd=mkdtempSync(join(tmpdir(),'agri-qa-')),port=32481
const base='http://127.0.0.1:'+port
const root=fileURLToPath(new URL('../',import.meta.url))
const store=join(cwd,'batches-v2.json')
let server
async function start(){
 server=spawn(process.execPath,[join(root,'demo.cjs')],{cwd,env:{...process.env,HOST:'127.0.0.1',PORT:String(port)}})
 server.stderr.pipe(process.stderr)
 await Promise.race([once(server.stdout,'data'),once(server,'exit').then(()=>{throw Error('server did not start')})])
}
async function stop(){const exited=once(server,'exit');server.kill();await exited}
let n=0
function expect(title,actual,expected){
 assert.deepEqual(actual,expected,title)
 console.log('PASS',++n,title,'=>',actual)
}
const doc='data:application/pdf;base64,'+readFileSync(join(root,'public/DEMO.pdf')).toString('base64')
const meta={farm:'Đồi Xanh',area:'Ea Kar',lat:12.7,lng:108,weight:100,date:'2025-01-01',kind:'COA',variety:'Robusta',mime:'application/pdf',doc}
const api=base+'/api/batches'
async function get(id){
 const data=await (await fetch(api)).json()
 return id?data.find(b=>b.id===id):data
}
async function run(id,role,action,extra={},status=200){
 const response=await fetch(api,{method:'POST',headers:{'Content-Type':'application/json',Origin:base},body:JSON.stringify({id,role,action,...extra})})
 expect([id,role,action].join(' '),response.status,status)
}
try{
 await start()
 expect('seed count',(await get()).length,8)
 for(const [id,fields] of Object.entries({MISSING:{doc:''},WRONG:{mime:'image/png'},BIG:{doc:'data:application/pdf;base64,'+Buffer.alloc(2097153).toString('base64')},ZERO:{weight:0},NEG:{weight:-2},LAT:{lat:91},LNG:{lng:''},DATE:{date:'2025-02-29'},FUTURE:{date:'2099-01-01'}})){
  await run(id,'producer','register',{meta:{...meta,id,...fields}},400)
 }
 const id='QA-01',act=(...args)=>run(id,...args)
 await act('producer','register',{meta:{...meta,id}})
 await act('producer','register',{meta:{...meta,id}},400)
 await act('producer','initiateHandover',{code:'phase1'},400)
 await act('carrier','approveQuality',{},400)
 await act('inspector','approveQuality')
 await act('producer','initiateHandover',{code:'phase1'})
 await act('retailer','confirmHandover',{code:'phase1'},400)
 await act('carrier','confirmHandover',{code:'badbad'},400)
 await act('carrier','confirmHandover',{code:'phase1'})
 await act('carrier','initiateHandover',{code:'phase2'},400)
 await act('carrier','measure',{values:[15,65,12.5]})
 await act('carrier','initiateHandover',{code:'phase1'},400)
 await act('carrier','initiateHandover',{code:'phase2'})
 await act('retailer','sell',{},400)
 await act('retailer','confirmHandover',{code:'phase2'})
 await act('retailer','sell',{},400)
 await act('retailer','measure',{values:[25,65,12.5]})
 await act('retailer','sell')
 expect('sold',(await get(id)).state,5)
 await act('producer','recallBatch',{note:'Lỗi bao bì'})
 await act('retailer','sell',{},400)
 await run('DL-2605','inspector','rejectQuality',{note:'Không đạt'})
 await run('DL-2605','inspector','approveQuality',{},400)
 await run('DL-2607','producer','initiateHandover',{code:'phase3'})
 await run('DL-2607','inspector','recallBatch',{note:'Kiểm tra lại'})
 await run('DL-2607','carrier','confirmHandover',{code:'phase3'},400)
 await run('DL-2602','retailer','measure',{values:[25.1,65,11]})
 await run('DL-2602','retailer','sell',{},400)
 await run('DL-2604','carrier','measure',{values:[22,65.1,11]})
 expect('RH lock',(await get('DL-2604')).state,4)
 expect('temp lock',(await get('DL-2602')).state,4)
 expect('history no synthetic transaction hash',(await get(id)).history.every(x=>!x.tx),true)
 expect('origin mismatch',(await fetch(api,{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://elsewhere.invalid'},body:'{}'})).status,400)
 const passport=base+'/verify/'+id
 const svg=await (await fetch(base+'/qr?url='+encodeURIComponent(passport))).text()
 expect('QR generated',svg.startsWith('<svg'),true)
 expect('passport shell',(await fetch(passport)).status,200)
 mkdirSync(join(root,'evidence'),{recursive:true})
 writeFileSync(join(root,'evidence','qr-test.svg'),svg)
 await stop();await start()
 expect('recall persisted after restart',(await get(id)).state,6)
 await stop()
 const saved=JSON.parse(readFileSync(store))
 saved.find(x=>x.id===id).meta.area='Changed'
 writeFileSync(store,JSON.stringify(saved))
 await start()
 expect('changed metadata',(await get(id)).match,false)
 expect('recall preserved',(await get(id)).history[0].note,'Lỗi bao bì')
 console.log('TOTAL',n,'HTTP/demo assertions passed')
}finally{if(server&&server.exitCode===null)server.kill()}
