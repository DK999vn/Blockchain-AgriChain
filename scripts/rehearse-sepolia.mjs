// Rehearsal of `npm run sepolia` with nothing real: a local chain that reports Sepolia's chain id, a stand-in for Pinata's
// upload endpoint and gateway (backed by an offline Kubo repository), and a wallet shim with Hardhat's public test accounts.
// It drives the same deployment page and the same web app the user gets. Works in a temp copy, never touches the running stack.
// NOT covered: the real Sepolia RPC, real MetaMask windows on Sepolia, a real Pinata account.
import {spawn,spawnSync} from 'node:child_process'
import {cpSync,rmSync,symlinkSync,readFileSync,mkdirSync,existsSync} from 'node:fs'
import {createServer} from 'node:http'
import {resolve,join} from 'node:path'
import assert from 'node:assert/strict'
import {JsonRpcProvider,Contract,formatEther} from 'ethers'
import {chromium} from 'playwright'
import platform from './platform.cjs'
import sepolia from './sepolia.cjs'
const src=resolve('.'),dir=resolve('..','sepolia-rehearsal'),RPC='http://127.0.0.1:8547',PAGE='http://localhost:3710',WEB='http://localhost:3510',GW=3511
const JWT='rehearsal.not-a.key',children=[],results=[],shots=process.env.AGRI_SHOTS
const pass=m=>{results.push(m);console.log('PASS',m)}
const hh=join(src,'node_modules/hardhat/internal/cli/cli.js')
async function until(fn,label,n=120){for(let i=0;i<n;i++){try{if(await fn())return}catch{}await new Promise(r=>setTimeout(r,500))}throw Error('timeout '+label)}
const env={...process.env,AGRI_CHAIN_ID:'11155111',NEXT_TELEMETRY_DISABLED:'1'}
let gateway,browser
try{
 rmSync(dir,{recursive:true,force:true});mkdirSync(dir)
 const skip=new Set(['node_modules','.next','.run','.agri-ipfs','.metamask','.pyenv','.runtime','evidence','coverage','cache','artifacts','.git','.env.sepolia','deployment.sepolia.json'])
 cpSync(src,dir,{recursive:true,filter:p=>!skip.has(p.slice(src.length+1).split(/[\\/]/)[0])})
 symlinkSync(join(src,'node_modules'),join(dir,'node_modules'),'junction')
 children.push(spawn(process.execPath,[hh,'node','--hostname','127.0.0.1','--port','8547'],{cwd:dir,env,stdio:'ignore',windowsHide:true}))
 const rpc=new JsonRpcProvider(RPC,undefined,{staticNetwork:true,cacheTimeout:-1})
 await until(async()=>(await rpc.getNetwork()).chainId===11155111n,'stand-in chain')
 // Pinata stand-in: checks the request the way the V3 API documents it, stores the file in IPFS format, serves it by CID.
 const ipfs=platform.kuboBinary(),ienv={...process.env,IPFS_PATH:join(dir,'.agri-ipfs')};let uploads=0
 assert.equal(spawnSync(ipfs,['init','--empty-repo'],{env:ienv}).status,0)
 gateway=createServer(async(req,res)=>{
  const m=req.url.match(/^\/ipfs\/([a-z0-9]+)$/)
  if(m){const r=spawnSync(ipfs,['--offline','cat',m[1]],{env:ienv});res.statusCode=r.status===0?200:404;return res.end(r.stdout)}
  if(req.method!=='POST'||req.url!=='/v3/files'||req.headers.authorization!=='Bearer '+JWT){res.statusCode=401;return res.end()}
  const chunks=[];for await(const c of req)chunks.push(c)
  const form=await new Response(Buffer.concat(chunks),{headers:{'content-type':req.headers['content-type']}}).formData()
  assert.equal(form.get('network'),'public');uploads++
  const cid=spawnSync(ipfs,['--offline','add','-Q','--cid-version=1','--pin=true'],{env:ienv,input:Buffer.from(await form.get('file').arrayBuffer()),encoding:'utf8'}).stdout.trim()
  res.setHeader('Content-Type','application/json');res.end(JSON.stringify({data:{cid}}))
 }).listen(GW,'127.0.0.1')
 const tool=spawn(process.execPath,['scripts/sepolia.cjs'],{cwd:dir,env:{...env,SEPOLIA_RPC_URL:RPC,PINATA_JWT:'',PINATA_UPLOAD_URL:'http://127.0.0.1:'+GW+'/v3/files',IPFS_GATEWAY:'http://127.0.0.1:'+GW+'/ipfs/',AGRI_PORT:'3510',AGRI_DEPLOY_PORT:'3710',AGRI_NO_OPEN:'1'},windowsHide:true})
 children.push(tool);let log='';tool.stdout.on('data',d=>log+=d);tool.stderr.on('data',d=>log+=d)
 await until(async()=>(await fetch(PAGE)).ok,'deployment page').catch(e=>{throw Error(e.message+'\n'+log.slice(-800))})
 pass('npm run sepolia starts the deployment page on localhost')
 const nic=ip=>[{family:'IPv4',internal:false,address:ip}]
 assert.equal(sepolia.lan({'vEthernet (WSL)':nic('192.168.48.1'),Ethernet:nic('192.168.1.5'),'Wi-Fi':nic('10.0.0.8')}),'10.0.0.8');assert.equal(sepolia.lan({'vEthernet (WSL)':nic('192.168.48.1')}),undefined)
 pass('phone mode uses the Wi-Fi address, never a virtual adapter')
 const forged=await fetch(PAGE+'/deployed',{method:'POST',body:JSON.stringify({hash:'0x'+'0'.repeat(64)})});assert.equal(forged.status,404)
 pass('the page endpoint refuses a request without its one-time token')
 const accounts=(await rpc.send('eth_accounts',[])).slice(0,5)
 browser=await chromium.launch(platform.browserOptions());const ctx=await browser.newContext({viewport:{width:1100,height:900},deviceScaleFactor:shots?2:1})
 const wallet={chain:'0x7a69',active:0,accounts:accounts.slice(0,3)}
 await ctx.exposeFunction('__wallet',async(method,params)=>{
  const list=[wallet.accounts[wallet.active],...wallet.accounts.filter((_,i)=>i!==wallet.active)]
  if(method==='eth_chainId')return {result:wallet.chain}
  if(method==='wallet_switchEthereumChain'){wallet.chain=params[0].chainId;return {result:null}}
  if(method==='wallet_requestPermissions')return {result:[]}
  if(/ccounts$/.test(method))return {result:list}
  return (await fetch(RPC,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})})).json()
 })
 await ctx.addInitScript(()=>{window.ethereum={isMetaMask:true,on(){},removeListener(){},request:async({method,params})=>{const r=await window.__wallet(method,params||[]);if(r.error){const e=Error(r.error.message);e.code=r.error.code;throw e}return r.result}}})
 const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept())
 const text=(sel,re,timeout=30000)=>p.waitForFunction(([s,r])=>new RegExp(r).test(document.querySelector(s)?.textContent||''),[sel,re],{timeout}).catch(async()=>{throw Error(sel+' says "'+await p.textContent(sel)+'", expected '+re+'\n'+log.slice(-600))})
 const shot=n=>shots?p.screenshot({path:join(shots,n+'.png'),fullPage:true}):null
 await p.goto(PAGE);await p.click('#connect');await text('#s1','Mới có 3 tài khoản');assert.equal(wallet.chain,'0xaa36a7')
 pass('a wallet on another network is asked to switch to Sepolia; fewer than five accounts are refused')
 wallet.accounts=accounts;await p.click('#connect');await text('#s1','Đã kết nối 5')
 assert.ok(await p.locator('#deploy').isDisabled());await p.fill('#jwt','not a key');await p.click('#keyform button');await text('#s0','không phải JWT')
 await p.fill('#jwt',JWT);await p.click('#keyform button');await text('#s0','Đã lưu khóa');assert.equal(await p.inputValue('#jwt'),'');assert.equal(readFileSync(join(dir,'.env.sepolia'),'utf8').trim(),'PINATA_JWT='+JWT)
 pass('the Pinata key is typed into the local page, checked, stored in .env.sepolia only, and required before deployment')
 const roles=p.locator('select[data-a]');await roles.nth(1).selectOption('admin');assert.ok(await p.locator('#deploy').isDisabled());await roles.nth(1).selectOption('inspector')
 pass('deployment stays blocked until the five accounts have five different roles')
 wallet.active=2;await p.click('#deploy');await text('#s3','chuyển MetaMask sang tài khoản quản trị');wallet.active=0
 pass('deployment from an account other than the administrator is refused')
 await p.click('#deploy');await text('#s3','Đã triển khai tại 0x');await shot('sepolia-deployed')
 const dep=JSON.parse(readFileSync(join(dir,'deployment.sepolia.json'),'utf8')),c=new Contract(dep.address,dep.abi,rpc)
 assert.equal((await c.administrator()).toLowerCase(),accounts[0].toLowerCase())
 for(const [i,level] of [[1,1],[2,2],[3,3],[4,4]])assert.equal(Number(await c.role(accounts[i])),level)
 pass('contract deployed from the wallet; administrator and the four roles are correct on chain')
 for(const a of accounts.slice(1))await rpc.send('hardhat_setBalance',[a,'0x0'])
 const before=await rpc.getBalance(accounts[4]);await p.click('#fund');await text('#s4','Đã chia ETH')
 assert.equal(formatEther(await rpc.getBalance(accounts[4])-before),'0.0025');pass('test ETH shared with the four role accounts')
 const nonce=await rpc.getTransactionCount(accounts[0]);await p.reload();await text('#s1','Đã kết nối 5');await text('#s3','Đã triển khai tại '+dep.address);assert.ok(await p.locator('#deploy').isDisabled())
 await p.click('#fund');await text('#s4','Đã chia ETH');assert.equal(await rpc.getTransactionCount(accounts[0]),nonce);pass('a reload keeps the deployment and accounts; funded accounts are not paid twice')
 for(const a of accounts.slice(1))await rpc.send('hardhat_setBalance',[a,'0x8ac7230489e80000'])
 await text('#s5','Ứng dụng đã chạy',240000);await shot('sepolia-ready');pass('web app built and started for Sepolia')
 // The app itself: register with a document through the Pinata path, then read it back as a consumer.
 wallet.active=2;await p.goto(WEB+'/producer#new');await p.click('#wallet');await text('#wallet','Nông trại')
 const f=p.locator('form[data-action="register"]');for(const [k,v] of Object.entries({id:'SEP-1',farm:'Farm 01',area:'Cư M’gar',variety:'Robusta',weight:'150',date:'2026-11-20',lat:'12.86',lng:'108.08'}))await f.locator(`[name=${k}]`).fill(v)
 await f.locator('[name=doc]').setInputFiles(join(src,'public/DEMO.pdf'));await f.locator('button').last().click()
 await text('#msg','Đã xác nhận · Block',90000);assert.equal(uploads,1)
 const [row]=[].concat(await (await fetch(WEB+'/api/batches?id=SEP-1')).json()).flatMap(x=>x.rows||x)
 assert.equal(row.match,true);assert.match(row.cid,/^bafk/);assert.equal(row.meta.area,'Cư M’gar')
 pass('batch registered: the server uploaded the document to Pinata (stand-in), the CID is on chain and the profile hash matches')
 const guest=await browser.newPage();await guest.goto(WEB+'/verify/SEP-1');await guest.waitForSelector('#qr svg');assert.match(await guest.textContent('header'),/Sepolia · Pinata/)
 assert.ok(!(await guest.content()).includes(JWT));const chunks=[...(await guest.content()).matchAll(/src="(\/_next\/[^"]+\.js)/g)].map(m=>m[1]);assert.ok(chunks.length)
 for(const s of chunks)assert.ok(!(await (await fetch(WEB+s)).text()).includes(JWT))
 pass('passport opens for a visitor without a wallet; the Pinata key is in no page or script')
 let paid=0;for(let n=await rpc.getBlockNumber();n>0;n--)for(const h of (await rpc.getBlock(n)).transactions){const t=await rpc.getTransaction(h);assert.equal(t.maxPriorityFeePerGas,100000000n);paid++}
 assert.ok(paid>=6);pass('every transaction carries a fee taken from the latest block ('+paid+' checked)')
 assert.deepEqual(errors,[]);assert.ok(existsSync(join(dir,'.run/etherscan-input.json')));pass('no page errors; the Etherscan verification file was written')
 console.log('PASS rehearse-sepolia: '+results.length+' checks')
}catch(e){console.error('FAIL',e.message);process.exitCode=1}
finally{
 await browser?.close();gateway?.close();gateway?.closeAllConnections()
 try{const {next}=JSON.parse(readFileSync(join(dir,'.run/pids.json'),'utf8'));if(next)platform.stopTree(next)}catch{}
 for(const c of children)c.kill()
 await new Promise(r=>setTimeout(r,1500));try{rmSync(dir,{recursive:true,force:true})}catch{}
}
