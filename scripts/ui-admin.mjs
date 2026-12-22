// Browser check of the administrator and sensor forms on the REAL stack: register a sensor, submit its signed reading,
// remove it, then nominate / withdraw / accept a new administrator. The wallet is the same test EIP-1193 shim as ui-lifecycle.mjs.
// An administrator change cannot be undone by the contract, so everything runs between evm_snapshot and evm_revert.
import {chromium} from 'playwright'
import {browserOptions,ours} from './platform.cjs'
import {signReading} from './device-sign.cjs'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Contract,JsonRpcProvider,Wallet,getAddress} from 'ethers'
if(existsSync('.run/pids.json')&&ours(JSON.parse(readFileSync('.run/pids.json','utf8')).journal)){console.error('START-ALL is journaling this chain; ui-admin rewinds the chain, so run it through: npm run local -- --verify');process.exit(1)}
const origin='http://127.0.0.1:'+(process.env.AGRI_PORT||3000)
const cfg=JSON.parse(readFileSync('deployment.json','utf8'))
const chain=new JsonRpcProvider('http://127.0.0.1:8545',{chainId:31337,name:'hardhat'},{cacheTimeout:-1})
const contract=new Contract(cfg.address,cfg.abi,chain)
const accounts=await chain.send('eth_accounts',[])
const carrier=cfg.roles[2],admin=cfg.roles[4],next=getAddress(accounts[18]),outsider=accounts[17]
const api=async q=>(await fetch(origin+'/api/batches?'+q)).json()
const results=[],pass=(name,detail='')=>{results.push({name,detail});console.log('PASS',name,detail)}
const batch=(await api('summary=1')).rows.find(b=>b.state===2&&b.ownerAddress===carrier&&!b.to)
assert.ok(batch,'needs an approved batch held by the carrier; run smoke.cjs first')
const snapshot=await chain.send('evm_snapshot',[])
const browser=await chromium.launch(browserOptions())
let account=admin
try{
 const page=await (await browser.newContext({viewport:{width:1280,height:1000}})).newPage()
 page.on('dialog',d=>d.accept())
 await page.exposeFunction('__fwd',async(method,params)=>{
  if(method==='eth_requestAccounts'||method==='eth_accounts')return {result:[account]}
  if(method==='eth_chainId')return {result:'0x7a69'}
  // Answer with {result} or {error}: a thrown error would lose `data`, which carries the contract's custom error.
  const body=JSON.stringify({jsonrpc:'2.0',id:1,method,params:method==='eth_sendTransaction'?[{...params[0],from:account}]:params})
  return (await fetch('http://127.0.0.1:8545',{method:'POST',headers:{'Content-Type':'application/json'},body})).json()
 })
 await page.addInitScript(()=>{window.ethereum={isMetaMask:true,request:async({method,params})=>{const r=await window.__fwd(method,params||[]);if(r.error)throw Object.assign(new Error(r.error.message),{code:r.error.code,data:r.error.data});return r.result},on(){},removeListener(){}}})
 // Fills one form and waits for the app's own confirmation (or for the expected refusal).
 const act=async(path,action,fill,expect=/Đã xác nhận · Block/)=>{
  await page.goto(origin+path)
  const form=page.locator(`form[data-action="${action}"]`)
  await form.waitFor({state:'attached',timeout:30000})
  await page.evaluate(()=>document.querySelectorAll('details').forEach(d=>d.open=true))
  for(const [k,v] of Object.entries(fill)){const el=form.locator(`[name=${k}]`);if(await el.evaluate(e=>e.tagName)==='SELECT')await el.selectOption(v);else await el.fill(v)}
  await form.locator('button').click()
  await page.waitForFunction(s=>new RegExp(s).test(document.querySelector('#msg')?.textContent||''),expect.source,{timeout:20000}).catch(async e=>{throw Error(action+': the page says "'+await page.textContent('#msg')+'", expected '+expect.source,{cause:e})})
  return page.textContent('#msg')
 }
 const sensor=Wallet.createRandom(),at='/carrier?id='+batch.id
 const reading=JSON.stringify(await signReading(sensor,cfg,{id:batch.id,temp:21.5,rh:60,bean:11.2}))
 account=carrier
 await act(at,'measureSigned',{reading},/InvalidSignature|Chữ ký thiết bị/);pass('reading from an unregistered sensor is refused')
 account=admin
 await act('/admin','enableDevice',{wallet:sensor.address});assert.equal(await contract.device(sensor.address),true);pass('administrator registers a sensor in the UI')
 account=carrier
 await act(at,'measureSigned',{reading:'not json'},/phải là JSON/)
 await act(at,'measureSigned',{reading:JSON.stringify({...JSON.parse(reading),id:'OTHER-1'})},/thuộc lô OTHER-1/)
 pass('malformed readings and readings of another batch are stopped before signing')
 await act(at,'measureSigned',{reading:JSON.stringify({...JSON.parse(reading),temp:200})},/InvalidSignature|Chữ ký thiết bị/);pass('a reading edited after signing is refused')
 await act(at,'measureSigned',{reading})
 const [row]=await api('id='+batch.id);assert.deepEqual(row.history[0].values,[21.5,60,11.2]);assert.equal(row.history[0].note,'device-signed')
 await page.goto(origin+'/verify/'+batch.id);await page.waitForSelector('text=Cảm biến ký');await page.screenshot({path:'evidence/ui-signed-reading.png',fullPage:true})
 pass('signed reading accepted and shown to consumers as "Cảm biến ký"')
 await act(at,'measureSigned',{reading},/ReadingReused|đã được gửi/);pass('the same signed reading cannot be sent twice')
 account=admin
 await page.goto(origin+'/admin');await page.waitForSelector('form[data-action="disableDevice"]');await page.screenshot({path:'evidence/ui-admin.png',fullPage:true})
 await act('/admin','disableDevice',{wallet:sensor.address});assert.equal(await contract.device(sensor.address),false);pass('administrator removes the sensor')
 await act('/admin','proposeAdmin',{wallet:next});assert.equal(await contract.pendingAdmin(),next)
 await act('/admin','cancelAdminProposal',{});assert.equal(BigInt(await contract.pendingAdmin()),0n);pass('nomination can be withdrawn')
 await act('/admin','proposeAdmin',{wallet:next})
 account=outsider
 await page.goto(origin+'/admin');await page.waitForFunction(()=>/Chưa phân quyền/.test(document.querySelector('#msg')?.textContent||''))
 assert.equal(await page.locator('form[data-action="acceptAdmin"]').count(),0);pass('another wallet gets no accept button')
 account=next
 await act('/admin','acceptAdmin',{});assert.equal(await contract.administrator(),next);assert.equal(Number(await contract.role(admin)),0)
 assert.equal((await api('summary=1')).administrator,next);pass('nominee accepts; the previous administrator has no role left')
 account=admin
 await act('/admin','createOrg',{org:'Should fail'},/không có quyền/);pass('previous administrator can no longer act')
}catch(e){console.error(e);process.exitCode=1}
finally{await browser.close();await chain.send('evm_revert',[snapshot])}
if(!process.exitCode){
 assert.equal(await contract.administrator(),admin);assert.equal((await api('summary=1')).administrator,admin);pass('chain rewound; the API follows the rewound chain')
 writeFileSync('evidence/ui-admin.json',JSON.stringify({when:new Date().toISOString(),note:'test EIP-1193 shim on real Hardhat; not MetaMask',results},null,2))
 console.log('PASS ui-admin: '+results.length+' checks')
}
chain.destroy()
