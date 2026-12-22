import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {id} from 'ethers'
import validation from '../lib/profile.cjs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8')
const clean=s=>stripTypeScriptTypes(s.replace(/^import .*$/gm,'').replaceAll('export ',''))
const roles=['admin','farm','carrier','shop','root']
const config={roles,chain:31337,address:'0xAbC0000000000000000000000000000000000001'}
let pendingAdmin='0x0',account=1,chainId=31337n,uploaded,call
// The real signature checks live in lib/upload-auth.ts and are covered by scripts/upload-auth-check.mjs.
// Here the route gets a stand-in that only requires the three x-agri-* headers the client must send.
let challenges=0,signed
const authorize=async(headers,digest)=>{
 const ok=headers.get('x-agri-nonce')==='nonce-1'&&headers.get('x-agri-expires')==='2000000000'&&headers.get('x-agri-signature')==='signed:'+digest
 return ok?{ok:true,wallet:'farm'}:{ok:false,status:401,error:'unsigned'}
}
const POST=vm.runInNewContext(clean(read('app/api/documents/route.ts'))+'\nPOST',{config,id,Response,validate:validation.validate,localIPFS:true,authorize,issueChallenge:()=>({nonce:'nonce-1',expires:2000000000}),hit:()=>true,process:{env:{}},kubo:async(args,input)=>{uploaded=input;return 'bafy'+'a'.repeat(50)}})
let uploaded0
function upload(body,origin='http://127.0.0.1:3000',extra={}){
 uploaded0=body
 return POST(new Request('http://127.0.0.1:3000/api/documents',{method:'POST',body,headers:{...Object.fromEntries(Object.entries(extra).filter(([k])=>k.toLowerCase()!=='content-type')),host:'127.0.0.1:3000',origin,'content-type':'application/json','content-length':String(Buffer.byteLength(body))}}))
}
assert.equal((await upload('{}')).status,422)
const plain=JSON.stringify({id:'DL-X'})
assert.equal((await upload(plain)).status,422,'validation runs before authorization')
assert.equal((await upload('{}','https://other.example')).status,403)
class BrowserProvider{
 async getSigner(){return {address:roles[account],signMessage:async text=>{signed=text;return 'signed:'+text.match(/Digest: (\S+)/)[1]}}}
 async getNetwork(){return {chainId}}
 async getBalance(){return 10n**18n}
 async getBlockNumber(){return 1}
}
class Contract{
 constructor(){return new Proxy(this,{get:(_,k)=>k==='get'?async()=>({state:0}):k==='role'?async()=>account+1:k==='pendingAdmin'?async()=>pendingAdmin:async(...args)=>({wait:async()=>{call=[k,...args];return {status:1}}})})}
}
const src=read('lib/web3.ts')
const code=src.slice(src.indexOf('const local='))
const ctx={window:{ethereum:{}},process:{env:{NEXT_PUBLIC_AGRI_STORAGE:'kubo'}},location:{origin:'http://127.0.0.1:3000',hostname:'127.0.0.1'},BrowserProvider,Contract,config,id,uploadMessage:vm.runInNewContext(clean(read('lib/upload-message.ts'))+'\nuploadMessage',{}),parseReading:vm.runInNewContext(clean(read('lib/reading.ts'))+'\nparseReading',{}),fetch:async(url,opt)=>{if(!opt||!opt.method){challenges++;return Response.json({nonce:'nonce-1',expires:2000000000})}const r=await upload(opt.body,undefined,opt.headers);if(!r.ok&&process.env.DBG)console.log(r.status,await r.clone().text());return r}}
vm.runInNewContext(clean(code),ctx)
ctx.window.agri=vm.runInContext('createWeb(window)',ctx)
const wallet=ctx.window.agri
assert.equal((await wallet.connect()).role,'producer')
const meta={id:'DL-NEW',date:'2026-12-01',weight:100,lat:12,lng:108,area:'Buôn Đôn',variety:'Robusta',kind:'COA',farm:'HTX',mime:'application/pdf',doc:'data:application/pdf;base64,'+readFileSync(new URL('../public/DEMO.pdf',import.meta.url)).toString('base64')}
const send=(role,action,extra={})=>wallet.send({role,action,id:meta.id,...extra})
await send('producer','register',{meta})
assert.equal(uploaded,JSON.stringify(meta))
assert.equal(challenges,1,'client asks for one challenge per upload')
assert.match(signed,/^AgriChain document upload\nChain: 31337\nContract: /)
assert.ok(signed.includes('Digest: '+id(JSON.stringify(meta))),'client signs the digest of the exact body')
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
const reading={id:meta.id,temp:215,rh:600,bean:112,signedAt:1700000000,signature:'0x'+'ab'.repeat(65)}
await send('carrier','measureSigned',{reading:JSON.stringify(reading)})
assert.deepEqual(call,['measureSigned',meta.id,215,600,112,1700000000,reading.signature])
for(const bad of ['nope','null',JSON.stringify({...reading,id:'OTHER'}),JSON.stringify({...reading,temp:21.5}),JSON.stringify({...reading,signature:'0x12'})])await assert.rejects(send('carrier','measureSigned',{reading:bad}))
account=4
await send('admin','enableDevice',{wallet:'sensor'})
assert.deepEqual(call,['setDevice','sensor',true])
await send('admin','disableDevice',{wallet:'sensor'})
assert.deepEqual(call,['setDevice','sensor',false])
await send('admin','proposeAdmin',{wallet:'next'})
assert.deepEqual(call,['proposeAdmin','next'])
await send('admin','cancelAdminProposal')
assert.deepEqual(call,['cancelAdminProposal'])
await assert.rejects(send('admin','acceptAdmin'),/không phải người được đề cử/)
pendingAdmin=roles[account]
await send('admin','acceptAdmin')
assert.deepEqual(call,['acceptAdmin'])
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

