// Rehearsal of the PUBLIC path with nothing real: a local chain that reports chainId 11155111 (Sepolia's id) stands in for
// Sepolia, deployed with the exact `--network sepolia` command, then the web app runs in public (non-Kubo) mode on another port.
// Hardhat's built-in test accounts (public, worthless) are used. Works in a temp copy, never touches the running stack.
// NOT covered: the real Sepolia RPC, real faucet ETH, a real Pinata account (the browser upload to api.pinata.cloud).
import {spawn,spawnSync} from 'node:child_process'
import {cpSync,rmSync,symlinkSync,existsSync,readFileSync,mkdirSync,createReadStream} from 'node:fs'
import {createServer} from 'node:http'
import {resolve,join} from 'node:path'
import assert from 'node:assert/strict'
import {JsonRpcProvider,Wallet,Contract,id} from 'ethers'
import {chromium} from 'playwright'
import {createRequire} from 'node:module'
const {signedPost}=createRequire(import.meta.url)('./signed-upload.cjs')
const src=resolve('.'),dir=resolve('..','public-rehearsal')
const RPC='http://127.0.0.1:8546',WEB='http://127.0.0.1:3400',GW=3401
const children=[],pass=m=>console.log('PASS',m)
const kill=()=>{for(const c of children)spawnSync('taskkill',['/PID',String(c.pid),'/T','/F'],{stdio:'ignore'})}
process.on('exit',kill)
const hh=join(src,'node_modules/hardhat/internal/cli/cli.js'),next=join(src,'node_modules/next/dist/bin/next')
const walk=d=>{for(const e of readdirSync(d,{withFileTypes:true})){const p=join(d,e.name);if(e.isFile()&&e.name==='ipfs.exe')return p;if(e.isDirectory()){const f=walk(p);if(f)return f}}}
const ipfs=walk(join(src,'node_modules/kubo'))
import {readdirSync} from 'node:fs'
// Hardhat's well-known public test accounts #0-#4 (the keys are published in Hardhat's documentation; they hold no real value)
const KEY0='0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80'
const addr=['0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266','0x70997970C51812dc3A010C7d01b50e0d17dc79C8','0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC','0x90F79bf6EB2c4f870365E785982E1f101E93b906','0x15d34AAf54267DB7D7c367839AAf71A00a2C6A65']
const env={...process.env,AGRI_CHAIN_ID:'11155111',RPC_URL:RPC,DEPLOY_KEY:KEY0,INSPECTOR:addr[4],PRODUCER:addr[1],CARRIER:addr[2],RETAILER:addr[3],NEXT_TELEMETRY_DISABLED:'1'}
const run=(args,cwd,e=env)=>{const r=spawnSync(process.execPath,args,{cwd,env:e,encoding:'utf8'});return r}
async function until(fn,label,n=80){for(let i=0;i<n;i++){try{if(await fn())return}catch{}await new Promise(r=>setTimeout(r,500))}throw Error('timeout '+label)}
try{
 rmSync(dir,{recursive:true,force:true});mkdirSync(dir)
 const skip=new Set(['node_modules','.next','.run','.agri-ipfs','.metamask','.pyenv','.runtime','evidence','coverage','cache','artifacts','.git'])
 cpSync(src,dir,{recursive:true,filter:p=>!skip.has(p.slice(src.length+1).split(/[\\/]/)[0])})
 symlinkSync(join(src,'node_modules'),join(dir,'node_modules'),'junction')
 pass('temp copy of the project created: '+dir)
 // 1. stand-in chain reporting Sepolia's chain id
 const node=spawn(process.execPath,[hh,'node','--hostname','127.0.0.1','--port','8546'],{cwd:dir,env,stdio:'ignore',windowsHide:true});children.push(node)
 const rpc=new JsonRpcProvider(RPC,undefined,{staticNetwork:true,cacheTimeout:-1})
 await until(async()=>(await rpc.getNetwork()).chainId===11155111n,'stand-in chain')
 pass('stand-in chain up, chainId 11155111 (Sepolia\'s id)')
 // 2. preflight must refuse a wrong chain and accept this one
 const pre=run(['scripts/preflight-public.cjs'],dir);assert.equal(pre.status,0,pre.stdout);assert.match(pre.stdout,/READY/)
 pass('preflight-public: READY (chain id, balance, distinct role wallets, deployer not a role wallet)')
 const wrong=run(['scripts/preflight-public.cjs'],dir,{...env,RPC_URL:'http://127.0.0.1:8545'});assert.notEqual(wrong.status,0);assert.match(wrong.stdout,/expected 11155111|not reachable/)
 pass('preflight-public refuses a chain that is not Sepolia')
 // 3. deploy with the exact Sepolia command
 const comp=run([hh,'compile'],dir);assert.equal(comp.status,0,comp.stderr)
 const dep=run([hh,'run','scripts/deploy.js','--network','sepolia'],dir);assert.equal(dep.status,0,dep.stdout+dep.stderr)
 const cfg=JSON.parse(readFileSync(join(dir,'deployment.json'),'utf8'))
 assert.equal(cfg.chain,11155111);assert.ok((await rpc.getCode(cfg.address)).length>100)
 pass('deployed with `hardhat run scripts/deploy.js --network sepolia` at '+cfg.address+', deployment.json chain=11155111, startBlock='+cfg.startBlock)
 const c=new Contract(cfg.address,cfg.abi,rpc)
 assert.equal(Number(await c.role(addr[1])),2);assert.equal(Number(await c.role(addr[4])),1);assert.equal(Number(await c.role(addr[0])),5)
 pass('roles from env applied on chain (inspector, producer, administrator)')
 // 4. a batch whose profile is pinned to a (local, stand-in) IPFS gateway
 const meta={id:'PUB-1',area:'Buôn Ma Thuột',variety:'Robusta',farm:'HTX Public',lat:'12.68',lng:'108.05',weight:'100',date:'2026-01-01',kind:'COA',mime:'application/pdf',doc:'data:application/pdf;base64,'+Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n').toString('base64')}
 const body=JSON.stringify(meta)
 const repo=join(dir,'.agri-ipfs'),ienv={...process.env,IPFS_PATH:repo}
 assert.equal(spawnSync(ipfs,['init','--empty-repo'],{env:ienv}).status,0)
 const add=spawnSync(ipfs,['--offline','add','-Q','--cid-version=1','--pin=true'],{env:ienv,input:body,encoding:'utf8'});assert.equal(add.status,0)
 const cid=add.stdout.trim()
 const gw=createServer((req,res)=>{const m=req.url.match(/^\/ipfs\/([a-z0-9]+)$/);if(!m){res.statusCode=404;return res.end()}const r=spawnSync(ipfs,['--offline','cat',m[1]],{env:ienv});res.statusCode=r.status===0?200:404;res.end(r.stdout)}).listen(GW,'127.0.0.1')
 const prod=new Wallet('0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d',rpc)  // Hardhat public test key #1
 await (await c.connect(prod).register(meta.id,id(body),cid,[100000,Math.floor(Date.parse(meta.date)/1000),12680000,108050000,id(meta.doc)])).wait()
 pass('batch PUB-1 registered on the stand-in Sepolia with CID '+cid.slice(0,14)+'…')
 // 5. web app in PUBLIC mode (no Kubo): reads chain via RPC_URL, profile via the gateway
 const webEnv={...env,AGRI_STORAGE:'pinata',NEXT_PUBLIC_AGRI_STORAGE:'pinata',NEXT_PUBLIC_QR_ORIGIN:'https://agrichain.example',START_BLOCK:String(cfg.startBlock),IPFS_GATEWAY:'http://127.0.0.1:'+GW+'/ipfs/',PORT:'3400'}
 delete webEnv.DEPLOY_KEY
 const build=run([next,'build'],dir,webEnv);assert.equal(build.status,0,(build.stdout+build.stderr).slice(-600))
 pass('next build succeeded with the Sepolia deployment.json and public-mode variables')
 const web=spawn(process.execPath,[next,'start','-H','127.0.0.1','-p','3400'],{cwd:dir,env:webEnv,stdio:'ignore',windowsHide:true});children.push(web)
 await until(async()=>(await fetch(WEB+'/')).ok,'public web')
 const api=await (await fetch(WEB+'/api/batches?id=PUB-1')).json()
 const row=Array.isArray(api)?api[0]:api.rows?.[0]
 assert.ok(row,'batch missing in API');assert.equal(row.match,true,'profile hash must match via gateway: '+row.issue);assert.equal(row.cid,cid);assert.equal(row.meta.farm,'HTX Public')
 pass('public-mode API reads the batch from chain + gateway: hash match, CID '+row.cid.slice(0,14)+'…')
 const up=await signedPost(WEB,new Wallet('0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d'),body,{origin:WEB,config:cfg})
 assert.equal(up.status,200);const upj=await up.json();assert.equal(upj.digest,id(body));assert.equal(upj.cid,undefined)
 pass('public-mode /api/documents validates and returns only the digest (no local Kubo pin; the browser pins to Pinata)')
 // 6. browser: labels, QR origin, Sepolia-specific UI
 const b=await chromium.launch({channel:'msedge',headless:true})
 try{
  const p=await b.newPage();await p.goto(WEB+'/verify/PUB-1');await p.waitForSelector('#qr svg',{timeout:30000})
  const head=await p.locator('header small').first().innerText();assert.match(head,/Sepolia · Pinata/)
  const qr=await p.locator('#qr svg').getAttribute('aria-label').catch(()=>null)
  const open=await p.locator('a',{hasText:'Mở hộ chiếu'}).getAttribute('href');assert.equal(open,'https://agrichain.example/verify/PUB-1')
  assert.ok((await p.locator('main').innerText()).includes('HTX Public'))
  assert.equal(await p.evaluate(()=>window.agri.chain),11155111)
  pass('browser: header "Sepolia · Pinata", QR/passport link uses the public origin, profile shown, window.agri.chain=11155111')
  await p.goto(WEB+'/producer');await p.waitForSelector('#wallet')
  const msg=await p.evaluate(async()=>{window.ethereum={request:async({method})=>{if(method==='eth_chainId')return '0x7a69';if(method==='eth_accounts')return [];if(method==='wallet_switchEthereumChain'){const e=new Error('x');e.code=4902;throw e}if(method==='eth_requestAccounts')return ['0x0000000000000000000000000000000000000001'];return null},on(){}};try{await window.agri.connect()}catch(e){return e.message}return 'no error'})
  assert.match(msg,/Sepolia|MetaMask|mạng|network/i)
  pass('wrong network on a public build never auto-adds the local Hardhat network (message: '+msg.slice(0,60)+')')
 }finally{await b.close()}
 gw.close()
 console.log('PASS rehearse-public: stand-in Sepolia + public-mode web verified. Still unverified: real Sepolia RPC, real faucet ETH, real Pinata upload.')
}catch(e){console.error('FAIL',e.message);process.exitCode=1}
finally{kill();await new Promise(r=>setTimeout(r,1500));try{rmSync(dir,{recursive:true,force:true})}catch{}}
