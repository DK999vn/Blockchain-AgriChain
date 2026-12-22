// One full batch life-cycle where every wallet is a REAL MetaMask extension: five separate browser profiles
// (administrator, producer, inspector, carrier, retailer), each with its own fresh throw-away wallet.
// Needs an EMPTY local stack: node scripts/start-all.cjs --reset   then   npm run e2e:metamask-lifecycle
// Writes screenshots and lifecycle.json to AGRI_SHOTS (default evidence/lifecycle). No recovery phrase is read or stored.
import {chromium} from 'playwright'
import platform from './platform.cjs'
import device from './device-sign.cjs'
import {mkdtempSync,mkdirSync,rmSync,existsSync,readFileSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import assert from 'node:assert/strict'
import {JsonRpcProvider,Contract,Wallet,parseEther} from 'ethers'
const origin='http://127.0.0.1:'+(process.env.AGRI_PORT||3000),ext=resolve(process.env.METAMASK_EXT_DIR||'.metamask/ext')
if(!existsSync(join(ext,'manifest.json'))){console.error('MetaMask extension not found at '+ext+' (node scripts/get-metamask.mjs)');process.exit(2)}
const out=resolve(process.env.AGRI_SHOTS||'evidence/lifecycle');mkdirSync(out,{recursive:true})
const cfg=JSON.parse(readFileSync('deployment.json','utf8'))
const rpc=new JsonRpcProvider('http://127.0.0.1:8545',{chainId:31337,name:'hardhat'},{cacheTimeout:-1})
const deployer=await rpc.getSigner(cfg.roles[4]),chain=new Contract(cfg.address,cfg.abi,deployer)
assert.equal(await chain.batchCount(),0n,'the chain must be empty: node scripts/start-all.cjs --reset')
assert.equal((await chain.administrator()).toLowerCase(),cfg.roles[4].toLowerCase(),'the chain must be fresh: node scripts/start-all.cjs --reset')
const options=process.env.AGRI_CHROMIUM||process.env.AGRI_BROWSER?platform.browserOptions():{channel:'chromium',headless:true}
const names=['admin','producer','inspector','carrier','retailer'],W={},steps=[],profiles=[]
const T=(p,id)=>p.getByTestId(id)
// web pages animate when they open: wait until the pictures are at rest
const shot=async(p,n,full=false)=>{if(p.url().startsWith('http'))await p.waitForTimeout(3000);return p.screenshot({path:join(out,n+'.png'),fullPage:full})}

async function open(name){
 const dir=mkdtempSync(join(tmpdir(),'agri-mm-'+name+'-'));profiles.push(dir)
 const ctx=await chromium.launchPersistentContext(dir,{...options,viewport:{width:1200,height:820},deviceScaleFactor:2,timezoneId:'Asia/Ho_Chi_Minh',args:[`--disable-extensions-except=${ext}`,`--load-extension=${ext}`]})
 const w=W[name]={name,ctx},password='Tt'+Math.random().toString(36).slice(2,12)+'!9'
 const sw=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker',{timeout:30000});w.ext=new URL(sw.url()).host
 const mm=ctx.pages().find(p=>p.url().includes(w.ext))||await ctx.waitForEvent('page',{timeout:30000})
 await mm.waitForLoadState('domcontentloaded')
 for(const id of ['onboarding-create-wallet','onboarding-create-with-srp-button'])await T(mm,id).click({timeout:60000})
 await T(mm,'create-password-new-input').fill(password);await T(mm,'create-password-confirm-input').fill(password)
 for(const id of ['create-password-terms','create-password-submit','passkey-maybe-later-button','recovery-phrase-remind-later','metametrics-i-agree'])await T(mm,id).click({timeout:60000})
 await mm.waitForTimeout(3000);await T(mm,'onboarding-complete-done').click();await mm.waitForTimeout(3000)
 await mm.goto(`chrome-extension://${w.ext}/home.html`);await T(mm,'parent-selector-home').waitFor({state:'attached',timeout:60000});w.mm=mm
 const page=w.page=await ctx.newPage();page.on('dialog',d=>d.accept())
 await page.goto(origin+'/'+name);await page.waitForSelector('#list');if(name==='producer')await shot(page,'mm-1-before')
 await page.click('#wallet');await decide(w,name==='producer'&&'mm-2-add-network')
 for(let i=0;i<4;i++){await page.waitForTimeout(2500);if(await page.evaluate(()=>window.ethereum.request({method:'eth_chainId'}))==='0x7a69')break;await decide(w,name==='producer'&&'mm-2b-switch-network')}
 await page.goto(origin+'/'+name);await page.waitForSelector('#list')
 await page.click('#wallet');await decide(w,name==='producer'&&'mm-3-connect')
 await page.waitForFunction(()=>/ETH · chain 31337/.test(document.querySelector('#wallet')?.textContent||''),null,{timeout:30000})
 w.address=(await page.evaluate(()=>window.ethereum.request({method:'eth_accounts'})))[0]
 console.log('READY',name,w.address)
}
// Approve whatever this wallet has pending, in MetaMask's own notification page.
async function decide(w,name){
 const np=await w.ctx.newPage();await np.setViewportSize({width:420,height:640})
 const yes=['confirm-footer-button','confirm-btn','page-container-footer-next','confirmation-submit-button','confirm-btn-primary']
 let done=false
 for(let round=0;round<30&&!done;round++){
  await np.goto(`chrome-extension://${w.ext}/notification.html`)
  for(let i=0;i<6&&!done;i++){
   for(const id of yes){
    const b=T(np,id)
    if(await b.count()&&await b.first().isEnabled().catch(()=>false)){
     const request=np.url();if(name){await np.waitForTimeout(1200);await shot(np,name)}
     await b.first().click().catch(()=>{})
     for(let k=0;k<20&&!done;k++){await np.waitForTimeout(250);done=np.isClosed()||np.url()!==request||!await b.count()}
     break
    }
   }
   if(!done)await np.waitForTimeout(350)
  }
 }
 if(!done){await shot(np,'stuck-'+w.name);throw Error('nothing to approve in MetaMask for '+w.name)}
 if(!np.isClosed()){await np.waitForTimeout(500);await np.close().catch(()=>{})}
}
async function synced(w){const head=await rpc.getBlockNumber();for(let i=0;i<80;i++){if(parseInt(await w.page.evaluate(()=>window.ethereum.request({method:'eth_blockNumber'})),16)>=head)return;await w.page.waitForTimeout(500)}}
const opened=p=>p.evaluate(()=>document.querySelectorAll('details').forEach(d=>{d.open=true}))
async function act(who,action,id,fill={},{before,after,confirm,sign,refuse}={}){
 const w=W[who],p=w.page
 if(!w.seen){await synced(w);w.seen=true} // MetaMask polls a custom network slowly; only the first action depends on it (funds and role)
 await p.goto(origin+'/'+who+(action==='register'?'#new':id?'?id='+id:''))
 const f=p.locator(`form[data-action="${action}"]`);await f.waitFor({state:'attached',timeout:40000})
 await p.waitForFunction(()=>/chain 31337/.test(document.querySelector('#wallet')?.textContent||''),null,{timeout:30000});await opened(p)
 for(const [k,v] of Object.entries(fill)){
  const el=f.locator(`[name=${k}]`)
  if(k==='doc')await el.setInputFiles(v)
  else if(await el.evaluate(e=>e.tagName)==='SELECT'){
   const value=await el.evaluate((e,x)=>[...e.options].find(o=>o.value.toLowerCase()===x.toLowerCase())?.value,String(v));assert.ok(value,k+' has no option '+v);await el.selectOption(value)
  }else await el.fill(String(v))
 }
 if(before)await shot(p,before,true)
 await f.locator('button').last().click()
 if(refuse){await p.waitForFunction(s=>new RegExp(s).test(document.querySelector('#msg')?.textContent||''),refuse,{timeout:40000});const msg=await p.textContent('#msg');if(after)await shot(p,after,true);steps.push({who,action,id,refused:msg});console.log('REFUSED',who,action,msg);return}
 if(action==='register')await decide(w,sign)
 await decide(w,confirm)
 await p.waitForFunction(()=>/Đã xác nhận · Block/.test(document.querySelector('#msg')?.textContent||''),null,{timeout:90000}).catch(async()=>{throw Error(who+' '+action+': '+await p.textContent('#msg'))})
 await p.waitForTimeout(700);const msg=await p.textContent('#msg'),hash=msg.match(/0x[0-9a-f]{64}/)[0]
 const rc=await rpc.getTransactionReceipt(hash);assert.equal(rc.status,1);assert.equal(rc.from.toLowerCase(),w.address.toLowerCase())
 if(after)await shot(p,after,true)
 steps.push({who,action,id,block:rc.blockNumber,gas:Number(rc.gasUsed),hash,from:rc.from});console.log('OK',who,action,id||'','block',rc.blockNumber)
}
try{
 await Promise.all(names.slice(0,3).map(open));await Promise.all(names.slice(3).map(open)) // two groups: five first-run wallets at once overload a small machine
 // Bootstrap from the deployer account: test ETH for the five wallets and the nomination of the MetaMask administrator.
 for(const n of names)await (await deployer.sendTransaction({to:W[n].address,value:parseEther('10')})).wait()
 await (await chain.proposeAdmin(W.admin.address)).wait()
 await act('admin','acceptAdmin')
 for(const [n,level,org] of [['producer',2,'Farm 01'],['inspector',1,'Lab'],['carrier',3,'Transport 01'],['retailer',4,'Retail 01']])
  await act('admin','assign',null,{org,wallet:W[n].address,level},n==='producer'?{before:'01-assign',confirm:'01-assign-mm',after:'01-assigned'}:{})
 await synced(W.producer);await W.producer.page.goto(origin+'/producer');await W.producer.page.waitForFunction(()=>/Nông trại · 0x/.test(document.querySelector('#wallet')?.textContent||''),null,{timeout:30000});await W.producer.page.waitForTimeout(800);await shot(W.producer.page,'mm-4-connected')
 const lot=(id,area,variety,weight,lat,lng)=>({id,farm:'Farm 01',area,variety,weight,date:'2026-11-20',lat,lng,doc:'public/DEMO.pdf'})
 const give=async(a,b,id,code,o={},r={})=>{await act(a,'initiateHandover',id,{partner:W[b].address,code},o);await act(b,'confirmHandover',id,{code},r)}
 const A='DAKLAK-2601',B='DAKLAK-2602',C='DAKLAK-2603',D='DAKLAK-2604'
 await act('producer','register',null,lot(A,'Cư M’gar','Robusta Fine',150,12.86,108.08),{before:'02-register',sign:'mm-5-sign',confirm:'mm-6-confirm',after:'02-registered'})
 await act('inspector','approveQuality',A,{},{before:'03-inspect',confirm:'03-approve-mm',after:'03-approved'})
 await act('producer','initiateHandover',A,{partner:W.carrier.address,code:'BMT-7F3K-91'},{before:'04-handover',confirm:'04-handover-mm',after:'04-handed'})
 await act('carrier','confirmHandover',A,{code:'WRONG-CODE'},{refuse:'CodeMismatch|không khớp',after:'05-wrong'})
 await act('carrier','confirmHandover',A,{code:'BMT-7F3K-91'},{after:'05-received'})
 await act('carrier','measure',A,{v0:21,v1:58,v2:11},{after:'06-measured'})
 await give('carrier','retailer',A,'SGN-2Q8D-44',{},{after:'07-retail-received'})
 await act('retailer','measure',A,{v0:22,v1:60,v2:11.2},{after:'08-retail-measured'})
 await act('retailer','sell',A,{},{confirm:'09-sell-mm',after:'09-sold'})
 // Consumer: a phone-sized browser without any wallet. The page is opened from the QR image itself in the report's evidence step.
 const viewer=await chromium.launch(options),guest=await (await viewer.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,isMobile:true,timezoneId:'Asia/Ho_Chi_Minh'})).newPage(),desk=await (await viewer.newContext({viewport:{width:1200,height:820},deviceScaleFactor:2,timezoneId:'Asia/Ho_Chi_Minh'})).newPage()
 const see=async(id,n,re)=>{await guest.goto(origin+'/verify/'+id);await guest.waitForFunction(s=>new RegExp(s).test(document.body.innerText),re,{timeout:30000});await guest.waitForTimeout(600);await shot(guest,n,true)}
 await see(A,'10-phone-sold','Đã bán');assert.equal(await guest.evaluate(()=>typeof window.ethereum),'undefined')
 await desk.goto(origin+'/verify/'+A);await desk.waitForSelector('#qr svg');await desk.waitForTimeout(800);await shot(desk,'10-passport',true);await desk.locator('#qr').screenshot({path:join(out,'10-qr.png')})
 // Two more lots: a storage breach and a signed sensor reading.
 await act('producer','register',null,lot(B,'Krông Pắc','Robusta Honey',420,12.71,108.31));await act('inspector','approveQuality',B);await give('producer','carrier',B,'BMT-5T1P-02')
 await act('carrier','measure',B,{v0:24,v1:70,v2:11.5},{after:'11-breach'});await see(B,'11-phone-breach','Vi phạm|Cảnh báo')
 await act('producer','register',null,lot(C,'Buôn Hồ','Robusta Natural',300,12.92,108.27));await act('inspector','approveQuality',C);await give('producer','carrier',C,'BMT-8R6W-03')
 const sensor=Wallet.createRandom();await act('admin','enableDevice',null,{wallet:sensor.address},{after:'12-admin'})
 await act('carrier','measureSigned',C,{reading:JSON.stringify(await device.signReading(sensor,cfg,{id:C,temp:21.5,rh:60,bean:11.2}))},{before:'12-signed-form',after:'12-signed'})
 await act('producer','register',null,lot(D,'Ea Kar','Robusta Washed',250,12.81,108.45))
 await desk.goto(origin+'/');await desk.waitForSelector('#list');await desk.waitForTimeout(1500);await shot(desk,'13-dashboard',true)
 await act('inspector','recallBatch',A,{note:'Phát hiện dư lượng vượt mức khi kiểm tra lại mẫu lưu'},{confirm:'14-recall-mm',after:'14-recalled'});await see(A,'14-phone-recalled','Đã thu hồi')
 await desk.goto(origin+'/explorer');await desk.waitForTimeout(2000);await desk.evaluate(()=>{const d=document.querySelector('details');if(d)d.open=true});await shot(desk,'15-explorer',true)
 // MetaMask's own activity list for two of the wallets
 for(const n of ['producer','inspector','retailer','carrier']){const m=W[n].mm;await m.setViewportSize({width:420,height:760});await m.goto(`chrome-extension://${W[n].ext}/home.html`);await m.waitForTimeout(2500);await shot(m,'mm-7-home-'+n);const tab=m.getByText('Activity',{exact:true}).first();if(await tab.count()){await tab.click().catch(()=>{});await m.waitForTimeout(3000);await shot(m,'mm-7-activity-'+n);await m.getByText('Contract interaction').first().click().catch(()=>{});await m.waitForTimeout(2000);await shot(m,'mm-8-detail-'+n)}}
 const [batch]=await (await fetch(origin+'/api/batches?id='+A)).json()
 writeFileSync(join(out,'lifecycle.json'),JSON.stringify({when:new Date().toISOString(),metamask:JSON.parse(readFileSync(join(ext,'manifest.json'),'utf8')).version,contract:cfg.address,wallets:Object.fromEntries(names.map(n=>[n,W[n].address])),batch,steps},(k,v)=>k==='doc'?undefined:v,1))
 await viewer.close();console.log('PASS metamask-lifecycle: '+steps.filter(s=>s.hash).length+' transactions signed in five MetaMask wallets')
}catch(e){console.error(e);process.exitCode=1;for(const n of names)if(W[n]?.page)await shot(W[n].page,'error-'+n).catch(()=>{})}
finally{await Promise.all(names.map(n=>W[n]?.ctx.close().catch(()=>{})));for(const d of profiles)try{rmSync(d,{recursive:true,force:true})}catch{};rpc.destroy()}
