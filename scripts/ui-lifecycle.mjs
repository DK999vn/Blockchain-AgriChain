// Full role-by-role lifecycle driven through the real UI on the REAL stack.
// Wallet = test EIP-1193 shim forwarding to Hardhat's unlocked test accounts (NOT MetaMask).
import {chromium} from 'playwright'
import {browserOptions} from './platform.cjs'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const origin='http://127.0.0.1:'+(process.env.AGRI_PORT||3000)
const cfg=JSON.parse(readFileSync('deployment.json','utf8'))
const acct={inspector:cfg.roles[0],producer:cfg.roles[1],carrier:cfg.roles[2],retailer:cfg.roles[3],admin:cfg.roles[4]}
const rpc=async(method,params=[])=>{const r=await (await fetch('http://127.0.0.1:8545',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})})).json();if(r.error)throw Error(r.error.message);return r.result}
const st={account:acct.producer}
const steps=[]
const browser=await chromium.launch(browserOptions())
try{
 const ctx=await browser.newContext({viewport:{width:1280,height:1000}})
 const page=await ctx.newPage();page.on('dialog',d=>d.accept())
 await page.exposeFunction('__fwd',async(m,p)=>{
  if(m==='eth_requestAccounts'||m==='eth_accounts')return [st.account]
  if(m==='eth_chainId')return '0x7a69'
  if(m==='eth_sendTransaction')return rpc(m,[{...p[0],from:st.account}])
  return rpc(m,p)
 })
 await page.addInitScript(()=>{window.ethereum={isMetaMask:true,request:({method,params})=>window.__fwd(method,params||[]),on(){},removeListener(){}}})
 const stamp=Date.now().toString(36).toUpperCase()
 async function act(role,id,action,fill={}){
  st.account=acct[role]
  await page.goto(origin+'/'+role+'?id='+id);
  const f=`form[data-action="${action}"]`
  await page.waitForSelector(f,{state:'attached',timeout:30000})
  await page.evaluate(()=>document.querySelectorAll('details').forEach(d=>d.open=true))
  for(const [k,v] of Object.entries(fill)){
   const el=page.locator(`${f} [name=${k}]`)
   if(await el.evaluate(e=>e.tagName)==='SELECT')await el.selectOption(v);else await el.fill(String(v))
  }
  await page.click(f+' button')
  await page.waitForFunction(()=>/Đã xác nhận · Block/.test(document.querySelector('#msg')?.textContent||''),null,{timeout:60000})
  const msg=await page.textContent('#msg')
  const hash=msg.match(/0x[0-9a-f]{64}/)[0],block=+msg.match(/Block (\d+)/)[1],gas=+msg.match(/Gas (\d+)/)[1]
  const rc=await rpc('eth_getTransactionReceipt',[hash]);assert.equal(rc.status,'0x1');assert.equal(parseInt(rc.blockNumber,16),block);assert.equal(parseInt(rc.gasUsed,16),gas)
  assert.equal(rc.from.toLowerCase(),acct[role].toLowerCase())
  steps.push({role,action,id,block,gas,hash});console.log('PASS',role,action,id,'block',block,'gas',gas)
 }
 const partnerOf=async(role,want)=>{ // choose the select option whose value or text holds the wallet
  return page.evaluate(w=>{const s=document.querySelector('select[name=partner]');return [...s.options].find(o=>(o.value+o.text).toLowerCase().includes(w.toLowerCase()))?.value},want)
 }
 async function newBatch(id){
  st.account=acct.producer
  await page.goto(origin+'/producer#new');await page.waitForSelector('#list')
  await page.evaluate(()=>{document.querySelector('details#new').open=true})
  const f='form[data-action="register"] '
  await page.fill(f+'[name=id]',id);await page.fill(f+'[name=farm]','Farm 01');await page.fill(f+'[name=area]','Cư M’gar')
  await page.fill(f+'[name=variety]','Robusta (mẫu)');await page.fill(f+'[name=weight]','150');await page.fill(f+'[name=date]','2026-01-01')
  await page.fill(f+'[name=lat]','12.68');await page.fill(f+'[name=lng]','108.05');await page.setInputFiles(f+'[name=doc]','public/DEMO.pdf')
  await page.click(f+'button')
  await page.waitForFunction(()=>/Đã xác nhận · Block/.test(document.querySelector('#msg')?.textContent||''),null,{timeout:60000})
  const msg=await page.textContent('#msg');const hash=msg.match(/0x[0-9a-f]{64}/)[0]
  steps.push({role:'producer',action:'register',id,block:+msg.match(/Block (\d+)/)[1],gas:+msg.match(/Gas (\d+)/)[1],hash});console.log('PASS producer register',id,msg.slice(0,60))
 }
 async function handover(from,to,id,code){
  st.account=acct[from]
  await page.goto(origin+'/'+from+'?id='+id);await page.waitForSelector('form[data-action="initiateHandover"]',{state:'attached',timeout:30000})
  const v=await partnerOf(from,acct[to]);assert.ok(v,'partner option for '+to)
  await act(from,id,'initiateHandover',{partner:v,code})
  await act(to,id,'confirmHandover',{code})
 }
 // Batch A: whole happy path then recall
 const A='E2E-'+stamp+'-A'
 await newBatch(A)
 await act('inspector',A,'approveQuality')
 await handover('producer','carrier',A,'secret-A1-'+stamp)
 await act('carrier',A,'measure',{v0:21,v1:58,v2:11})
 await handover('carrier','retailer',A,'secret-A2-'+stamp)
 await act('retailer',A,'measure',{v0:22,v1:60,v2:11})
 await act('retailer',A,'sell')
 const guest=await browser.newContext({viewport:{width:390,height:844}});const g=await guest.newPage()
 await g.goto(origin+'/verify/'+A);await g.waitForFunction(()=>/Đã bán|Sold/.test(document.body.innerText),null,{timeout:30000})
 assert.equal(await g.evaluate(()=>!!window.ethereum),false)
 await g.screenshot({path:'evidence/e2e-consumer-sold.png',fullPage:true});console.log('PASS consumer (no wallet) sees sold passport')
 const text=await g.evaluate(()=>document.body.textContent)
 for(const need of ['Cư M’gar','Robusta','Khớp','IPFS','Block'])assert.ok(text.includes(need),'passport shows '+need)
 console.log('PASS passport shows origin, variety, hash match, IPFS CID, blocks')
 await act('inspector',A,'recallBatch',{note:'Thu hồi thử nghiệm e2e'})
 await g.reload();await g.waitForFunction(()=>/ĐÃ THU HỒI/.test(document.body.innerText),null,{timeout:30000})
 assert.match(await g.evaluate(()=>document.body.innerText),/Thu hồi thử nghiệm e2e/)
 await g.screenshot({path:'evidence/e2e-consumer-recalled.png',fullPage:true});console.log('PASS consumer sees red RECALLED with reason')
 // Batch B: storage breach auto-locks
 const B='E2E-'+stamp+'-B'
 await newBatch(B);await act('inspector',B,'approveQuality');await handover('producer','carrier',B,'secret-B1-'+stamp)
 await act('carrier',B,'measure',{v0:21,v1:70,v2:11})
 await g.goto(origin+'/verify/'+B);await g.waitForFunction(()=>/CẢNH BÁO|Vi phạm|bảo quản/i.test(document.body.innerText),null,{timeout:30000})
 const chainB=(await (await fetch(origin+'/api/batches?id='+B)).json())[0];assert.equal(chainB.state,4)
 await g.screenshot({path:'evidence/e2e-consumer-compromised.png',fullPage:true});console.log('PASS 70% RH locks batch as Compromised, consumer sees warning')
 const chainA=(await (await fetch(origin+'/api/batches?id='+A)).json())[0];assert.equal(chainA.state,6);assert.equal(chainA.match,true)
 writeFileSync('evidence/ui-lifecycle.json',JSON.stringify({when:new Date().toISOString(),note:'UI-driven, test EIP-1193 shim on real Hardhat; not MetaMask',contract:cfg.address,cid_A:chainA.cid,steps},null,2))
 console.log('PASS ui-lifecycle: '+steps.length+' on-chain steps, CID',chainA.cid)
}catch(e){console.error(e);process.exitCode=1}finally{await browser.close()}
