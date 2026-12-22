// Browser end-to-end on the REAL stack. window.ethereum is a test EIP-1193 shim that forwards to the
// real Hardhat node using its unlocked test accounts. It is NOT MetaMask; it proves the app's
// own wallet flow (connect, network, pending/confirmed, rejection, account/chain change) on-chain.
import {chromium} from 'playwright'
import {browserOptions} from './platform.cjs'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const port=process.env.AGRI_PORT||3000,origin='http://127.0.0.1:'+port
const cfg=JSON.parse(readFileSync('deployment.json','utf8'))
const [inspector,producer,carrier,retailer,admin]=[cfg.roles[0],cfg.roles[1],cfg.roles[2],cfg.roles[3],cfg.roles[4]]
const rpc=async(method,params=[])=>{
 const r=await (await fetch('http://127.0.0.1:8545',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})})).json()
 if(r.error)throw Object.assign(Error(r.error.message),{code:r.error.code})
 return r.result
}
const state={account:producer,chain:'0x7a69',reject:false,known:true,log:[]}
const browser=await chromium.launch(browserOptions())
const out=[]
const pass=(n,d='')=>{out.push({name:n,detail:d});console.log('PASS',n,d)}
try{
 const ctx=await browser.newContext({viewport:{width:1280,height:900}})
 const page=await ctx.newPage()
 page.on('dialog',d=>d.accept())
 await page.exposeFunction('__fwd',async(method,params)=>{
  state.log.push(method)
  if(method==='eth_requestAccounts'||method==='eth_accounts')return [state.account]
  if(method==='eth_chainId')return state.chain
  if(method==='net_version')return String(parseInt(state.chain,16))
  if(method==='wallet_switchEthereumChain'){
   if(!state.known)throw Object.assign(Error('Unrecognized chain'),{code:4902})
   state.chain=params[0].chainId;return null
  }
  if(method==='wallet_addEthereumChain'){state.known=true;state.added=params[0];state.chain=params[0].chainId;return null}
  if(method==='wallet_revokePermissions'){state.revoked=true;return null}
  if(method==='eth_sendTransaction'){
   if(state.reject)throw Object.assign(Error('User rejected the request.'),{code:4001})
   return rpc(method,[{...params[0],from:state.account}])
  }
  if(state.chain!=='0x7a69'&&['eth_call','eth_getBalance','eth_getCode','eth_estimateGas'].includes(method)){/* wrong network still answers from local node */}
  return rpc(method,params)
 })
 await page.addInitScript(()=>{
  const ls={}
  window.ethereum={isMetaMask:true,request:async({method,params})=>{try{return await window.__fwd(method,params||[])}catch(e){const m=String(e.message);throw Object.assign(new Error(m),{code:/Unrecognized chain/.test(m)?4902:/User rejected/.test(m)?4001:undefined})}},on:(k,f)=>{ls[k]=f},removeListener(){},__emit:(k,v)=>ls[k]?.(v),__listening:k=>!!ls[k]}
 })
 // 1 wrong network -> app asks to switch; unknown chain -> app adds Hardhat Local
 state.chain='0x1';state.known=false
 await page.goto(origin+'/producer');await page.waitForSelector('#list')
 await Promise.all([page.waitForLoadState('load'),page.click('#wallet')])
 await page.waitForTimeout(1500)
 assert.ok(state.added&&state.added.chainId==='0x7a69'&&state.added.rpcUrls[0]==='http://127.0.0.1:8545');pass('wrong network: wallet_addEthereumChain sent for Hardhat Local (31337)')
 assert.equal(state.chain,'0x7a69')
 // 2 connect shows address, role, balance, chain
 await page.goto(origin+'/producer');await page.waitForSelector('#list')
 await page.click('#wallet')
 await page.waitForFunction(()=>/ETH · chain 31337/.test(document.querySelector('#wallet').textContent))
 const label=await page.textContent('#wallet');pass('connect shows address, role, balance, chain',label)
 assert.match(label,new RegExp(producer.slice(0,6)))
 // 3 user rejection
 const id='UI-'+Date.now().toString(36).toUpperCase()
 const fill=async batch=>{
  await page.goto(origin+'/producer#new');await page.waitForSelector('#list');await page.evaluate(()=>{document.querySelector('details#new').open=true});await page.waitForSelector('form[data-action="register"]',{state:'visible'})
  const f='form[data-action="register"] '
  await page.fill(f+'[name=id]',batch);await page.fill(f+'[name=farm]','Farm 01');await page.fill(f+'[name=area]','Cư M’gar')
  await page.fill(f+'[name=variety]','Robusta (mẫu)');await page.fill(f+'[name=weight]','120');await page.fill(f+'[name=date]','2026-01-01')
  await page.fill(f+'[name=lat]','12.68');await page.fill(f+'[name=lng]','108.05')
  await page.setInputFiles(f+'[name=doc]','public/DEMO.pdf')
  await page.click(f+'button')
 }
 state.reject=true;await fill(id)
 await page.waitForFunction(()=>/từ chối giao dịch/.test(document.querySelector('#msg')?.textContent||''))
 pass('user rejection (4001) shown as "Bạn đã từ chối giao dịch"')
 assert.deepEqual(await (await fetch(origin+'/api/batches?id='+id)).json(),[]);pass('rejected transaction left no batch on chain')
 // 4 success with receipt: block + gas + tx hash shown only after confirmation
 state.reject=false;await fill(id)
 await page.waitForFunction(()=>/Đã xác nhận · Block \d+ · Gas \d+ · 0x[0-9a-f]{64}/.test(sessionStorage.getItem('agri-result')||document.body.innerText),null,{timeout:60000})
 let rep
 for(let i=0;i<20&&!rep;i++){ // the app navigates right after confirmation; retry across the page change
  try{rep=await page.evaluate(()=>sessionStorage.getItem('agri-result')||document.body.innerText.match(/Đã xác nhận[^\n]*/)?.[0])}catch{await page.waitForTimeout(300)}
 }
 assert.ok(rep,'confirmation text')
 pass('confirmed with receipt (block, gas, hash)',rep)
 const hash=rep.match(/0x[0-9a-f]{64}/)[0]
 const receipt=await rpc('eth_getTransactionReceipt',[hash]);assert.equal(receipt.status,'0x1');assert.equal(receipt.to.toLowerCase(),cfg.address.toLowerCase())
 pass('receipt re-read from chain independently','status=1 block='+parseInt(receipt.blockNumber,16)+' gasUsed='+parseInt(receipt.gasUsed,16))
 const [b]=await (await fetch(origin+'/api/batches?id='+id)).json()
 assert.equal(b.id,id);assert.equal(b.match,true);assert.match(b.cid,/^baf/);pass('batch readable via app API with real CID and hash match',b.cid)
 // 5 consumer, no wallet, in a fresh context
 const guest=await browser.newContext();const gp=await guest.newPage()
 await gp.goto(origin+'/verify/'+id);await gp.waitForFunction(i=>document.body.innerText.includes(i),id,{timeout:30000})
 pass('consumer opens /verify/'+id+' with no wallet object');await guest.close()
 // 6 wrong role: switch to carrier account, producer-only action blocked in UI
 state.account=carrier;await page.goto(origin+'/producer');await page.waitForSelector('#list');await page.click('#wallet')
 await page.waitForFunction(()=>/Hãy chọn tài khoản|Ví hiện tại/.test(document.querySelector('#msg')?.textContent||''))
 pass('wrong role wallet rejected by UI role check')
 // 7 accountsChanged / chainChanged handlers reload
 const nav1=page.waitForEvent('load');await page.evaluate(()=>window.ethereum.__emit('accountsChanged',[]));await nav1;pass('accountsChanged triggers reload')
 await page.waitForSelector('#list');await page.waitForFunction(()=>window.ethereum.__listening('chainChanged')) // the reloaded page must have subscribed again
 const nav2=page.waitForEvent('load');await page.evaluate(()=>window.ethereum.__emit('chainChanged','0x1'));await nav2;pass('chainChanged triggers reload')
 // 8 disconnect
 state.account=producer;state.chain='0x7a69'
 await page.goto(origin+'/producer');await page.waitForSelector('#list');await page.click('#wallet')
 await page.waitForSelector('#disconnect');await Promise.all([page.waitForLoadState('load'),page.click('#disconnect')]);await page.waitForTimeout(500)
 assert.ok(state.revoked);pass('disconnect revokes dapp permission (wallet_revokePermissions)')
 writeFileSync('evidence/ui-e2e.json',JSON.stringify({when:new Date().toISOString(),note:'test EIP-1193 shim on real Hardhat; not MetaMask',batch:id,tx:hash,results:out},null,2))
 await page.screenshot({path:'evidence/ui-e2e-final.png'})
 console.log('PASS ui-e2e: '+out.length+' checks')
}catch(e){console.error(e);process.exitCode=1}finally{await browser.close()}
