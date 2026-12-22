// Checks the PUBLIC tunnel address (read from .run/public-url.txt) end to end: gateway allow-list, upload, signed transaction through
// the public RPC, read-back through the public web app, passport page in a browser, and the wallet network-add request.
// The signer is Hardhat's published test key #1 (the local Producer): worthless, local chain only.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {JsonRpcProvider,Wallet,Contract,id} from 'ethers'
import {chromium} from 'playwright'
import {browserOptions} from './platform.cjs'
import {createRequire} from 'node:module'
const {signedPost}=createRequire(import.meta.url)('./signed-upload.cjs')
const url=readFileSync('.run/public-url.txt','utf8').trim(),cfg=JSON.parse(readFileSync('deployment.json','utf8'))
const pass=m=>console.log('PASS',m)
const rpc=async(method,params=[])=>(await (await fetch(url+'/rpc',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})})).json())
// 1. gateway allow-list
assert.equal((await rpc('eth_chainId')).result,'0x7a69');pass('public /rpc answers eth_chainId 0x7a69 (31337)')
for(const m of ['hardhat_setBalance','hardhat_impersonateAccount','evm_mine','eth_sendTransaction','eth_accounts']){const r=await rpc(m,['0x0000000000000000000000000000000000000001','0x1']);assert.ok(r.error,m+' must be blocked');assert.match(r.error.message,/not allowed/)}
pass('hardhat_*, evm_*, eth_sendTransaction and eth_accounts are refused through the public RPC')
// 2. upload + signed transaction through the public address
const id1='PUBW3-'+Date.now().toString(36).toUpperCase()
const meta={id:id1,area:'Buôn Ma Thuột',variety:'Robusta',farm:'HTX Public Demo',lat:'12.68',lng:'108.05',weight:'100',date:'2026-01-01',kind:'COA',mime:'application/pdf',doc:'data:application/pdf;base64,'+Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n').toString('base64')}
const body=JSON.stringify(meta)
const up=await signedPost(url,new Wallet('0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d'),body);assert.equal(up.status,200,'upload via public origin');const upj=await up.json()
assert.equal(upj.digest,id(body));assert.ok(upj.cid);pass('document uploaded through the public address, Keccak256 and real CID returned ('+upj.cid.slice(0,14)+'…)')
const bad=await signedPost(url,new Wallet('0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d'),body,{origin:'https://evil.example'});assert.equal(bad.status,403);pass('upload from a foreign origin is refused (403)')
const p=new JsonRpcProvider(url+'/rpc',{chainId:31337,name:'hardhat'},{cacheTimeout:-1,staticNetwork:true})
const prod=new Wallet('0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d',p)
const c=new Contract(cfg.address,cfg.abi,prod)
const rc=await (await c.register(id1,upj.digest,upj.cid,[100000,Math.floor(Date.parse(meta.date)/1000),12680000,108050000,id(meta.doc)])).wait()
assert.equal(rc.status,1);pass('batch '+id1+' registered by a signed transaction sent through the public RPC (block '+rc.blockNumber+')')
// 3. read back through the public web app
let row;for(let i=0;i<20&&!row;i++){const j=await (await fetch(url+'/api/batches?id='+id1)).json();row=(Array.isArray(j)?j:j.rows||[])[0];if(!row)await new Promise(r=>setTimeout(r,1000))}
assert.ok(row,'batch not returned by public API');assert.equal(row.match,true,'profile hash must match');assert.equal(row.cid,upj.cid)
pass('public web API returns the batch with matching hash and CID')
// 4. browser: passport + wallet network request
const b=await chromium.launch(browserOptions())
try{
 const pg=await b.newPage();await pg.goto(url+'/verify/'+id1);await pg.waitForSelector('#qr svg',{timeout:30000})
 assert.ok((await pg.locator('main').innerText()).includes('HTX Public Demo'));pass('passport /verify/'+id1+' renders on the public address with QR')
 const link=await pg.locator('a',{hasText:'Mở hộ chiếu'}).getAttribute('href');assert.equal(link,url+'/verify/'+id1);pass('QR/passport link points to the public address')
 await pg.goto(url+'/producer');await pg.waitForSelector('#wallet')
 const added=await pg.evaluate(async()=>{let got=null;window.ethereum={request:async({method,params})=>{if(method==='eth_chainId')return '0x1';if(method==='eth_accounts')return [];if(method==='wallet_switchEthereumChain'){const e=new Error('x');e.code=4902;throw e}if(method==='wallet_addEthereumChain'){got=params[0];throw new Error('stop')}return null},on(){}};try{await window.agri.connect()}catch{}return got})
 assert.ok(added&&added.chainId==='0x7a69'&&added.rpcUrls[0]===url+'/rpc');pass('wallet is asked to add chain 31337 with the PUBLIC rpc '+added.rpcUrls[0])
}finally{await b.close()}
console.log('PASS public-check: '+url)
