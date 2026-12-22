// Security checks against the running stack: headers, hostile input, hostile on-chain text, malformed requests.
import {chromium} from 'playwright'
import {browserOptions} from './platform.cjs'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {JsonRpcProvider,Contract} from 'ethers'
import {createRequire} from 'node:module'
const {authHeaders}=createRequire(import.meta.url)('./signed-upload.cjs')
const url='http://127.0.0.1:'+(process.env.AGRI_PORT||3000)
const cfg=JSON.parse(readFileSync('deployment.json','utf8'))
const n=[];const pass=m=>{n.push(m);console.log('PASS',m)}
const pdf='data:application/pdf;base64,'+Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n').toString('base64')
const meta=(over={})=>({id:'SEC-'+Date.now().toString(36).toUpperCase()+Math.floor(Math.random()*1e4),area:'Buôn Ma Thuột',variety:'Robusta',farm:'HTX',lat:'12.68',lng:'108.05',weight:'100',date:'2026-01-01',kind:'COA',mime:'application/pdf',doc:pdf,...over})
const chain=new JsonRpcProvider('http://127.0.0.1:8545',{chainId:31337,name:'hardhat'},{cacheTimeout:-1})
const signer=await chain.getSigner(cfg.roles[1]),stranger=await chain.getSigner((await chain.send('eth_accounts',[]))[9])
// Signed by default (the route validates the body first, then the wallet signature).
const post=async(body,headers={},who=signer)=>{
 const text=typeof body==='string'?body:JSON.stringify(body)
 const auth=who?await authHeaders(url,who,text):{}
 return fetch(url+'/api/documents',{method:'POST',headers:{host:'127.0.0.1:'+new URL(url).port,origin:url,'content-type':'application/json',...auth,...headers},body:text})
}

// 1. Headers
const head=await fetch(url+'/')
const h=k=>head.headers.get(k)
assert.match(h('content-security-policy'),/default-src 'self'/);assert.match(h('content-security-policy'),/frame-ancestors 'none'/);assert.match(h('content-security-policy'),/object-src 'none'/)
assert.equal(h('x-content-type-options'),'nosniff');assert.equal(h('x-frame-options'),'DENY');assert.equal(h('referrer-policy'),'no-referrer')
assert.equal(h('x-powered-by'),null)
pass('security headers on pages: CSP, nosniff, frame deny, referrer, no X-Powered-By')
assert.equal((await fetch(url+'/api/batches?summary=1')).headers.get('x-content-type-options'),'nosniff');pass('API responses carry nosniff')

// 2. Malformed and hostile requests never reach IPFS and never return 5xx
const cases=[
 ['invalid JSON',()=>post('{not json')],
 ['array body',()=>post('[]')],
 ['null body',()=>post('null')],
 ['wrong content-type',()=>post(JSON.stringify(meta()),{'content-type':'text/plain'})],
 ['MIME spoof: html declared as pdf',()=>post(meta({doc:'data:application/pdf;base64,'+Buffer.from('<script>alert(1)</script>0123456789').toString('base64')}))],
 ['declared mime html',()=>post(meta({mime:'text/html',doc:'data:text/html;base64,PHNjcmlwdD4='}))],
 ['id with path traversal',()=>post(meta({id:'../../etc/passwd'}))],
 ['id with lowercase and spaces',()=>post(meta({id:'a b'}))],
 ['prototype pollution keys',()=>post('{"__proto__":{"admin":true},"constructor":{"prototype":{"x":1}}}')],
 ['oversized body',()=>post(JSON.stringify(meta({doc:'data:application/pdf;base64,'+'A'.repeat(3500000)})))],
 ['lat out of range',()=>post(meta({lat:'91'}))],
 ['negative weight',()=>post(meta({weight:'-5'}))],
 ['future harvest date',()=>post(meta({date:'2999-01-01'}))],
 ['base64 with embedded comma and junk',()=>post(meta({doc:'data:application/pdf;base64,AAAA,BBBB'}))]
]
for(const [name,fn] of cases){const r=await fn();assert.ok(r.status>=400&&r.status<500,name+' -> '+r.status);pass('rejected with 4xx: '+name+' ('+r.status+')')}
for(const bad of ['../../etc/passwd','%2e%2e%2fsecret','<script>','A'.repeat(200),"x';drop table"]){
 const r=await fetch(url+'/api/batches?id='+encodeURIComponent(bad));assert.equal(r.status,400,bad+' -> '+r.status)
}
pass('API id parameter validated: traversal, markup, long and SQL-like ids -> 400')
for(const p of ['/verify/..%2f..%2fpackage.json','/verify/%3Cscript%3E','/.env','/deployment.json','/package.json','/.run/pids.json','/scripts/start-all.cjs','/..%2f..%2fwindows/win.ini']){
 const r=await fetch(url+p),t=await r.text()
 assert.ok(!/"name":\s*"agrichain|private key|"abi"|\[fonts\]/i.test(t),p+' leaked content')
}
pass('no file disclosure via traversal or direct paths (.env, deployment.json, package.json, .run, scripts)')
const get=await fetch(url+'/api/documents');assert.equal(get.status,200);const ch=await get.json();assert.match(ch.nonce,/^[0-9a-f]{32}\.\d+\.[0-9a-f]{64}$/);assert.equal(get.headers.get('cache-control'),'no-store');pass('GET /api/documents only returns a single-use signing challenge')
for(const m of ['PUT','DELETE','PATCH'])assert.equal((await fetch(url+'/api/documents',{method:m})).status,405)
pass('other methods on /api/documents -> 405')
{const body=JSON.stringify(meta())
 assert.equal((await post(body,{},null)).status,401);pass('upload without a wallet signature is refused (401)')
 const forged=await post(body,{'x-agri-signature':'0x'+'ab'.repeat(65)});assert.equal(forged.status,401);pass('forged signature is refused (401)')
 const other=await post(body,{},stranger);assert.equal(other.status,403);pass('valid signature from a wallet without the Producer role is refused (403)')
 const auth=await authHeaders(url,signer,body)
 const sendWith=h=>fetch(url+'/api/documents',{method:'POST',headers:{host:'127.0.0.1:'+new URL(url).port,origin:url,'content-type':'application/json',...h},body})
 const first=await sendWith(auth);assert.equal(first.status,200);const replay=await sendWith(auth);assert.equal(replay.status,401)
 pass('a signed upload works once; replaying the same signed request is refused (401)')
 const swapped=await sendWith({...auth,'x-agri-expires':String(Number(auth['x-agri-expires'])+1)});assert.equal(swapped.status,401);pass('altering the expiry of a signed request is refused (401)')
 const edited=await fetch(url+'/api/documents',{method:'POST',headers:{host:'127.0.0.1:'+new URL(url).port,origin:url,'content-type':'application/json',...await authHeaders(url,signer,body)},body:body.replace('Robusta','Arabica')});assert.ok(edited.status===403||edited.status===401);pass('a signature over a different body does not authorise the edited body ('+edited.status+')')}

// 3. Hostile text stored ON CHAIN is rendered as text, never executed
const rpc=chain
const producer=await rpc.getSigner(cfg.roles[1]),inspector=await rpc.getSigner(cfg.roles[0])
const c=new Contract(cfg.address,cfg.abi,rpc)
const payload='<img src=x onerror="window.__xss=1">'
const hostile=meta({farm:payload,area:'"><svg onload=window.__xss=2>',variety:"'; window.__xss=3;//"})
let up=await post(hostile);let stored
if(up.status===429){console.log('rate limit window active, waiting 62s to retry the hostile upload');await new Promise(r=>setTimeout(r,62000));up=await post(hostile)}
assert.equal(up.status,200,'hostile-but-valid text must be accepted as plain text so the on-chain rendering test really runs (got '+up.status+')')
if(up.status===200){
 stored=await up.json()
 await (await c.connect(producer).register(hostile.id,stored.digest,stored.cid,[100000,Math.floor(Date.parse(hostile.date)/1000),12680000,108050000,'0x'+'11'.repeat(32)])).wait()
 await (await c.connect(inspector).recallBatch(hostile.id,payload+' <b>reason</b>')).wait()
 pass('hostile markup accepted by validation as plain text and stored on chain (cid '+stored.cid.slice(0,12)+'…)')
}
const browser=await chromium.launch(browserOptions())
try{
 const page=await browser.newPage();const dialogs=[];page.on('dialog',d=>{dialogs.push(d.message());d.dismiss()})
 for(const path of ['/verify/'+hostile.id,'/producer?id='+hostile.id,'/inspector','/']){
  await page.goto(url+path);await page.waitForTimeout(2500)
  assert.equal(await page.evaluate(()=>window.__xss),undefined,'script executed on '+path)
  assert.equal(await page.locator('img[src="x"]').count(),0,'injected <img> on '+path)
  assert.equal(await page.locator('svg[onload]').count(),0,'injected <svg> on '+path)
  assert.equal(await page.locator('main b').filter({hasText:'reason'}).count(),0,'injected <b> on '+path)
 }
 assert.equal(dialogs.length,0)
 if(stored){
  await page.goto(url+'/verify/'+hostile.id);await page.waitForTimeout(2500)
  const text=await page.locator('main').innerText()
  assert.ok(text.includes('<img src=x'),'payload should be visible as literal text')
  pass('hostile farm/area/variety/recall text from chain shown as literal text on /verify, /producer, /inspector, home; no script ran, no dialog')
 }
 // 4. CSP really blocks an injected external script
 await page.goto(url+'/verify');await page.waitForTimeout(1500)
 const blocked=await page.evaluate(()=>new Promise(res=>{
  document.addEventListener('securitypolicyviolation',e=>res(e.violatedDirective),{once:true})
  const s=document.createElement('script');s.src='https://example.invalid/x.js';document.head.append(s)
  setTimeout(()=>res('none'),2500)
 }))
 assert.match(blocked,/script-src/);pass('CSP blocks an external script injected into the page ('+blocked+')')
}finally{await browser.close()}
console.log('PASS security-check: '+n.length+' checks')
