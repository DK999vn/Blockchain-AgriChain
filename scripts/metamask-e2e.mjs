// End-to-end with the REAL MetaMask extension (unpacked release in .metamask/ext) driving the real app,
// real Hardhat chain and real Kubo. Wallet is created fresh by MetaMask in a throw-away profile with a
// random password; no recovery phrase or private key is ever read, typed or stored ("Remind me later").
// MetaMask is not driven through the DOM-evaluation API (LavaMoat blocks it); only locators/clicks are used.
import {chromium} from 'playwright'
import {browserOptions} from './platform.cjs'
import {mkdtempSync,rmSync,existsSync,readFileSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import assert from 'node:assert/strict'
import {JsonRpcProvider,Contract,parseEther} from 'ethers'
const origin='http://127.0.0.1:'+(process.env.AGRI_PORT||3000)
const ext=resolve(process.env.METAMASK_EXT_DIR||'.metamask/ext')
if(!existsSync(join(ext,'manifest.json'))){console.error('MetaMask extension not found at '+ext+'. See README (Kiểm thử MetaMask thật).');process.exit(2)}
const cfg=JSON.parse(readFileSync('deployment.json','utf8'))
const results=[],pass=(n,d='')=>{results.push({name:n,detail:d});console.log('PASS',n,d)}
const profile=mkdtempSync(join(tmpdir(),'agri-mm-'))
const password='Tt'+Math.random().toString(36).slice(2,12)+'!9'
const ctx=await chromium.launchPersistentContext(profile,{...(process.env.AGRI_CHROMIUM||process.env.AGRI_BROWSER?browserOptions():{channel:'chromium',headless:true}),viewport:{width:1100,height:900},args:[`--disable-extensions-except=${ext}`,`--load-extension=${ext}`]})
const T=(p,id)=>p.getByTestId(id)
let failed=false
try{
 const sw=ctx.serviceWorkers()[0]||await ctx.waitForEvent('serviceworker',{timeout:30000})
 const extId=new URL(sw.url()).host
 const mm=ctx.pages().find(p=>p.url().includes(extId))||await ctx.waitForEvent('page',{timeout:30000})
 await mm.waitForLoadState('domcontentloaded');await mm.waitForTimeout(6000)
 // 1 onboarding: new throw-away wallet, no backup material touched
 await T(mm,'onboarding-create-wallet').click();await T(mm,'onboarding-create-with-srp-button').click()
 await T(mm,'create-password-new-input').fill(password);await T(mm,'create-password-confirm-input').fill(password)
 await T(mm,'create-password-terms').click();await T(mm,'create-password-submit').click()
 await T(mm,'passkey-maybe-later-button').click();await T(mm,'recovery-phrase-remind-later').click()
 await T(mm,'metametrics-i-agree').click();await mm.waitForTimeout(3000)
 await T(mm,'onboarding-complete-done').click();await mm.waitForTimeout(3000)
 await mm.goto(`chrome-extension://${extId}/home.html`);await T(mm,'parent-selector-home').waitFor({state:'attached',timeout:30000})
 pass('MetaMask 13.x installed and a new test wallet created (recovery phrase never touched)')
 // helper: answer whatever MetaMask has pending, through its notification page
 const decide=async(accept,label)=>{
  const np=await ctx.newPage()
  const yes=['confirm-footer-button','confirm-btn','page-container-footer-next','confirmation-submit-button','confirm-btn-primary'],no=['confirm-footer-cancel-button','page-container-footer-cancel','cancel-btn']
  const want=accept?yes:no
  let done=false
  for(let round=0;round<25&&!done;round++){ // the request may arrive a few seconds after the app asks (upload, gas estimate)
   await np.goto('chrome-extension://'+extId+'/notification.html')
   for(let i=0;i<5&&!done;i++){
    for(const id of want){
     const b=T(np,id)
     if(await b.count()&&await b.first().isEnabled().catch(()=>false)){
      const request=np.url()
      await np.screenshot({path:'evidence/mm-'+label.replace(/[^a-z]+/gi,'-').replace(/^-|-$/g,'').toLowerCase()+'.png'})
      await b.first().click()
      // A click made while the fee estimate is still loading can be ignored: only count it once this request has left the screen.
      for(let w=0;w<20&&!done;w++){await np.waitForTimeout(250);done=np.isClosed()||np.url()!==request||!await b.count()}
      break
     }
    }
    if(!done)await np.waitForTimeout(400)
   }
  }
  if(!done){await np.screenshot({path:'evidence/mm-stuck.png'});throw Error('no MetaMask button for '+label)}
  if(!np.isClosed()){await np.waitForTimeout(800);await np.close().catch(()=>{})}
 }
 const pending=async()=>{const np=await ctx.newPage();await np.goto(`chrome-extension://${extId}/notification.html`);await np.waitForTimeout(1500);const n=await np.locator('[data-testid="confirm-footer-button"],[data-testid="confirm-btn"],[data-testid="page-container-footer-next"]').count();await np.close();return n}
 // 2 app asks MetaMask to add and switch to Hardhat Local, user accepts
 const dapp=await ctx.newPage();dapp.on('dialog',d=>d.accept())
 await dapp.goto(origin+'/producer');await dapp.waitForSelector('#list')
 await dapp.click('#wallet')
 await decide(true,'add network')
 pass('app requested wallet_addEthereumChain; user approved it in MetaMask')
 for(let i=0;i<4;i++){ // possible extra "switch network" prompt
  await dapp.waitForTimeout(2500)
  const chain=await dapp.evaluate(()=>window.ethereum.request({method:'eth_chainId'}))
  if(chain==='0x7a69')break
  await decide(true,'switch network')
 }
 await dapp.goto(origin+'/producer');await dapp.waitForSelector('#list')
 assert.equal(await dapp.evaluate(()=>window.ethereum.request({method:'eth_chainId'})),'0x7a69');pass('MetaMask is on Hardhat Local (chainId 31337)')
 // 3 connect account
 await dapp.click('#wallet');await decide(true,'connect')

 await dapp.waitForFunction(()=>/ETH · chain 31337/.test(document.querySelector('#wallet')?.textContent||''),null,{timeout:30000})
 const label=await dapp.textContent('#wallet');pass('Connect Wallet shows role, address, balance, chain from real MetaMask',label)
 const [account]=await dapp.evaluate(()=>window.ethereum.request({method:'eth_accounts'}))
 assert.match(account,/^0x[0-9a-fA-F]{40}$/)
 // 4 admin (Hardhat #0) funds the fresh wallet with test ETH and grants it the Producer role
 const rpc=new JsonRpcProvider('http://127.0.0.1:8545',{chainId:31337,name:'hardhat'},{cacheTimeout:-1})
 const admin=new Contract(cfg.address,cfg.abi,await rpc.getSigner(cfg.roles[4]))
 await (await (await rpc.getSigner(cfg.roles[4])).sendTransaction({to:account,value:parseEther('5')})).wait()
 await (await admin.assign(account,2,'Farm 01')).wait()
 assert.equal(await admin.role(account),2n)
 // MetaMask caches eth_call per "latest" block and polls custom networks slowly: wait until it has seen the new block
 const target=await rpc.getBlockNumber()
 for(let i=0;i<60;i++){const seen=parseInt(await dapp.evaluate(()=>window.ethereum.request({method:'eth_blockNumber'})),16);if(seen>=target)break;await dapp.waitForTimeout(1000)}
 pass('fresh MetaMask account funded and granted Producer by admin on chain',account)
 // 5 register a lot: Pending then Confirmed with a real receipt
 const fill=async id=>{
  await dapp.goto(origin+'/producer#new');await dapp.waitForSelector('#list')
  await dapp.evaluate(()=>{document.querySelector('details#new').open=true})
  const f='form[data-action="register"] '
  await dapp.fill(f+'[name=id]',id);await dapp.fill(f+'[name=farm]','Farm 01');await dapp.fill(f+'[name=area]','Cư M’gar')
  await dapp.fill(f+'[name=variety]','Robusta (mẫu)');await dapp.fill(f+'[name=weight]','90');await dapp.fill(f+'[name=date]','2026-01-01')
  await dapp.fill(f+'[name=lat]','12.68');await dapp.fill(f+'[name=lng]','108.05');await dapp.setInputFiles(f+'[name=doc]','public/DEMO.pdf')
  await dapp.click(f+'button')
 }
 const stamp=Date.now().toString(36).toUpperCase()
 const ok='MM-'+stamp
 await fill(ok)
 await dapp.waitForFunction(()=>/MetaMask/.test(document.querySelector('#msg')?.textContent||''),null,{timeout:30000})
 await decide(true,'sign the upload challenge (personal_sign)')
 pass('MetaMask showed the upload signature request and the user signed it')
 await decide(true,'confirm register tx')
 await dapp.waitForFunction(()=>/Đã xác nhận · Block \d+ · Gas \d+ · 0x[0-9a-f]{64}/.test(sessionStorage.getItem('agri-result')||document.body.innerText),null,{timeout:90000})
 let rep;for(let i=0;i<20&&!rep;i++){try{rep=await dapp.evaluate(()=>sessionStorage.getItem('agri-result')||document.body.innerText.match(/Đã xác nhận[^\n]*/)?.[0])}catch{await dapp.waitForTimeout(300)}}
 pass('transaction confirmed in MetaMask, UI shows block, gas and hash',rep)
 const hash=rep.match(/0x[0-9a-f]{64}/)[0]
 const rc=await rpc.getTransactionReceipt(hash)
 assert.equal(rc.status,1);assert.equal(rc.from.toLowerCase(),account.toLowerCase());assert.equal(rc.to.toLowerCase(),cfg.address.toLowerCase())
 pass('receipt re-read from chain: signed by the MetaMask account, status 1','block '+rc.blockNumber+' gasUsed '+rc.gasUsed)
 const [b]=await (await fetch(origin+'/api/batches?id='+ok)).json()
 assert.equal(b.id,ok);assert.equal(b.match,true);assert.match(b.cid,/^baf/);assert.equal(b.producer.toLowerCase(),account.toLowerCase())
 pass('batch on chain belongs to the MetaMask account, IPFS CID and hash match',b.cid)
 // 6 user rejects a transaction in MetaMask
 const rej='MM-REJ-'+stamp
 await fill(rej)
 await dapp.waitForFunction(()=>/MetaMask/.test(document.querySelector('#msg')?.textContent||''),null,{timeout:30000})
 await decide(false,'reject the upload signature (first MetaMask request)')
 await dapp.waitForFunction(()=>/từ chối giao dịch/.test(document.querySelector('#msg')?.textContent||''),null,{timeout:30000})
 pass('Reject in MetaMask shown as "Bạn đã từ chối giao dịch"')
 assert.deepEqual(await (await fetch(origin+'/api/batches?id='+rej)).json(),[]);pass('rejected transaction left no batch on chain')
 // 7 a wallet without the role is refused before any transaction
 const nr=await ctx.newPage();await nr.goto(origin+'/inspector');await nr.waitForSelector('#list');await nr.click('#wallet')
 await nr.waitForFunction(()=>/Hãy chọn tài khoản|Ví hiện tại/.test(document.querySelector('#msg')?.textContent||''),null,{timeout:30000})
 pass('producer wallet on the Inspector page is refused by the app');await nr.close()
 // 8 disconnect
 await dapp.goto(origin+'/producer');await dapp.waitForSelector('#list');await dapp.click('#wallet')
 await dapp.waitForSelector('#disconnect',{timeout:30000});await dapp.click('#disconnect');await dapp.waitForTimeout(2000)
 await dapp.waitForSelector('#list')
 const accs=await dapp.evaluate(()=>window.ethereum.request({method:'eth_accounts'}))
 assert.deepEqual(accs,[]);pass('Disconnect revokes the site permission in MetaMask (eth_accounts is empty)')
 await dapp.screenshot({path:'evidence/metamask-e2e-final.png'})
 writeFileSync('evidence/metamask-e2e.json',JSON.stringify({when:new Date().toISOString(),metamask:JSON.parse(readFileSync(join(ext,'manifest.json'),'utf8')).version,account,batch:ok,tx:hash,results},null,2))
 console.log('PASS metamask-e2e: '+results.length+' checks')
 rpc.destroy()
}catch(e){failed=true;console.error(e)}finally{
 await ctx.close().catch(()=>{});try{rmSync(profile,{recursive:true,force:true})}catch{}
 if(failed)process.exitCode=1
}
