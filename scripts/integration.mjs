// Node 24. Real HTTP route logic with stubbed RPC and gateway boundaries.
import assert from 'node:assert/strict'
import {stripTypeScriptTypes} from 'node:module'
import {readFileSync} from 'node:fs'
import {id as keccak} from 'ethers'
import validation from '../lib/profile.cjs'
import vm from 'node:vm'
const source=readFileSync(new URL('../app/api/batches/route.ts',import.meta.url),'utf8')
const js=stripTypeScriptTypes(source.replace(/^import .*$/gm,'').replaceAll('export ',''))
const id=s=>keccak(s)
const data={id:'DL-01',area:'Buôn Đôn',variety:'Robusta',farm:'HTX',weight:1,lat:12,lng:108,date:'2025-01-01',kind:'COA',mime:'application/pdf',doc:'data:application/pdf;base64,'+readFileSync(new URL('../public/DEMO.pdf',import.meta.url)).toString('base64')}
let payload=data,code='0x1234',chainId=31337n
const batch={proof:{grams:1000,lat:12000000,lng:108000000,harvested:Date.parse(data.date)/1000,document:id(data.doc)},metadataHash:id(JSON.stringify(data)),cid:'bafy'+'a'.repeat(52),state:6n,owner:'shop',recipient:'zero'}
const logs=['register','measure','recallBatch'].map((action,i)=>({eventName:'History',blockNumber:70,transactionHash:'tx'+i,args:{0:data.id,action,actor:['farm','shop','admin'][i],time:100n+BigInt(i),note:i===2?'Thu hồi':'',temp:215n,rh:650n,bean:125n}}))
class Contract{
 filters={History:()=>({})}
 async queryFilter(){return [{eventName:'Organization',args:{time:1,org:'farm',enabled:false,actor:'root'}},...['admin','farm','shop'].map((wallet,i)=>({eventName:'Permission',args:{time:1,wallet,assigned:[1,2,4][i],actor:'root',org:wallet}})),...logs]}
 async get(){return batch}
 async batchCount(){return 1n}
 async list(from,count){return ['DL-01'].slice(from,from+count)}
 async role(a){return {farm:2,shop:4,admin:1}[a]}
}
let offline=false
class JsonRpcProvider{
 async getNetwork(){if(offline)throw Error('RPC offline');return {chainId}}
 async getCode(){return code}
 async getBlockNumber(){return 100}
 async getBlock(n){return {hash:'0xblock'+n}}
 destroy(){}
}
const storage=stripTypeScriptTypes(readFileSync(new URL('../lib/storage.ts',import.meta.url),'utf8').replace(/^import .*$/gm,'').replaceAll('export ',''))
const ctx={validate:validation.validate,Date:{now:()=>Date.now(),parse:Date.parse},config:{address:'contract',chain:31337},Contract,JsonRpcProvider,process:{env:{}},URL,Response,AbortSignal,id,ZeroAddress:'zero',fetch:async()=>{if(!payload)throw Error('offline');return Response.json(payload)}}
const GET=vm.runInNewContext(storage+'\n'+js+'\nGET',ctx)
async function row(){return (await (await GET({url:'http://localhost/api/batches'})).json())[0]}
const summary=await (await GET({url:'http://localhost/api/batches?summary=1'})).json()
assert.equal(summary.rows[0].meta.doc,undefined)
assert.equal(summary.members.length,3)
assert.equal(summary.block,100)
assert.equal(summary.members.find(x=>x.org==='farm').active,false)
assert.equal(summary.members.find(x=>x.org==='farm').assigned,true)
assert.equal(summary.permissions.some(x=>x.action==='disableOrg'),true)
assert.equal(summary.rows[0].history.at(-1).role,'producer')
assert.equal(summary.administrator,'')
assert.deepEqual(summary.devices,[])
console.log('PASS mock group suspension preserves registered wallets and historical roles')
const b=await row()
assert.equal(b.match,true)
assert.equal(b.owner,'retailer')
assert.deepEqual(b.history[1].values,[21.5,65,12.5])
assert.equal(b.history[0].tx,'tx2')
assert.equal(b.state,6)
ctx.Date.now=()=>Date.now()+20000
payload={...data,area:'Modified'}
assert.equal((await row()).match,false)
payload=null
assert.equal((await row()).history[0].note,'Thu hồi')
code='0x'
assert.equal((await GET({url:'http://localhost/api/batches'})).status,503,'Missing deployment must not look like an empty chain')
code='0x1234';chainId=1n
assert.equal((await GET({url:'http://localhost/api/batches'})).status,503)
console.log('PASS: API mapping, measurements, recall, tampering, IPFS failure, absent contract and network mismatch (mock RPC/IPFS)')

chainId=31337n;offline=true
assert.equal((await GET({url:'http://localhost/api/batches'})).status,503)
console.log('PASS simulated RPC outage returns HTTP 503')
