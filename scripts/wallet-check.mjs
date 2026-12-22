import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {createHash} from 'node:crypto'
import validation from '../lib/profile.cjs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8')
const clean=s=>stripTypeScriptTypes(s.replace(/^import .*$/gm,'').replaceAll('export ',''))
const id=x=>createHash('keccak-256').update(x).digest('hex')
const roles=['admin','farm','carrier','shop']
const config={roles,chain:31337}
let account=1,chainId=31337n,uploaded,call
const POST=vm.runInNewContext(clean(read('app/api/documents/route.ts'))+'\nPOST',{config,id,Response,validate:validation.validate,localIPFS:true,kubo:async(args,input)=>{uploaded=input;return 'bafy'+'a'.repeat(50)}})
function upload(body,origin='http://127.0.0.1:3000'){
 return POST(new Request('http://127.0.0.1:3000/api/documents',{method:'POST',body,headers:{host:'127.0.0.1:3000',origin,'content-type':'application/json','content-length':String(Buffer.byteLength(body))}}))
}
assert.equal((await upload('{}')).status,422)
assert.equal((await upload('{}','https://other.example')).status,403)
class BrowserProvider{
 async getSigner(){return {address:roles[account]}}
 async getNetwork(){return {chainId}}
 async getBalance(){return 10n**18n}
 async getBlockNumber(){return 1}
}
class Contract{
 constructor(){return new Proxy(this,{get:(_,k)=>k==='get'?async()=>({state:0}):k==='role'?async()=>account+1:async(...args)=>({wait:async()=>{call=[k,...args];return {status:1}}})})}
}
const src=read('lib/web3.ts')
const code=src.slice(src.indexOf('const local='))
const ctx={window:{ethereum:{}},process:{env:{NEXT_PUBLIC_AGRI_STORAGE:'kubo'}},location:{origin:'http://127.0.0.1:3000',hostname:'127.0.0.1'},BrowserProvider,Contract,config,id,fetch:(_,opt)=>upload(opt.body)}
vm.runInNewContext(clean(code),ctx)
ctx.window.agri=vm.runInContext('createWeb(window)',ctx)
const wallet=ctx.window.agri
assert.equal((await wallet.connect()).role,'producer')
const meta={id:'DL-NEW',date:'2026-12-01',weight:100,lat:12,lng:108,area:'Buôn Đôn',variety:'Robusta',kind:'COA',farm:'HTX',mime:'application/pdf',doc:'data:application/pdf;base64,'+readFileSync(new URL('../public/DEMO.pdf',import.meta.url)).toString('base64')}
const send=(role,action,extra={})=>wallet.send({role,action,id:meta.id,...extra})
await send('producer','register',{meta})
assert.equal(uploaded,JSON.stringify(meta))
assert.equal(call[2],id(uploaded))
await assert.rejects(send('inspector','approveQuality'))
account=0
await send('inspector','approveQuality',{digest:id(uploaded)})
assert.equal(call[2],id(uploaded))
account=1
await send('producer','initiateHandover',{partner:'carrier',code:'sample'})
assert.deepEqual(call,['initiateHandover',meta.id,'carrier',id('sample')])
account=2
await send('carrier','confirmHandover',{code:'sample'})
assert.equal(call[2],'sample')
await send('carrier','measure',{values:[21.5,65.1,12.5]})
assert.deepEqual(call,['measure',meta.id,215,651,125])
account=4
await send('admin','createOrg',{org:'Farm 02'})
assert.deepEqual(call,['createOrg','Farm 02'])
await send('admin','disableOrg',{org:'Farm 02'})
assert.deepEqual(call,['setOrg','Farm 02',false])
await send('admin','enableOrg',{org:'Farm 02'})
assert.deepEqual(call,['setOrg','Farm 02',true])
await send('admin','assign',{wallet:'alice',level:2,org:'Farm 02'})
assert.deepEqual(call,['assign','alice',2,'Farm 02'])
await send('admin','revoke',{wallet:'alice'})
assert.deepEqual(call,['revoke','alice'])
account=2
await assert.rejects(send('admin','assign',{wallet:'alice',level:2,org:'Farm 02'}))
console.log('PASS mock admin organization create, suspend, restore, assign, revoke and unauthorized role')
chainId=1n
await assert.rejects(send('carrier','measure',{values:[21,60,12]}))
chainId=31337n
BrowserProvider.prototype.getSigner=async()=>{throw Object.assign(Error('declined'),{code:4001})}
await assert.rejects(wallet.connect(),{code:4001})
console.log('PASS mock wallet rejection (4001)')
delete ctx.window.ethereum
await assert.rejects(wallet.connect())
console.log('PASS wallet, upload, roles, wrong network, handover and units (mock signer, contract and Kubo)')

