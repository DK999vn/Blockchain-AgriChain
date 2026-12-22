// Builds the static Demo for Cloudflare Pages (deploy-pages/) and tests it from a local static server that applies the same
// _headers file Cloudflare would. Demo Mode only: sample data, no wallet, no blockchain.
import {copyFileSync,mkdirSync,writeFileSync,readFileSync,rmSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {createServer} from 'node:http'
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
const out='deploy-pages'
assert.equal(spawnSync(process.execPath,['build-offline.cjs'],{encoding:'utf8'}).status,0)
rmSync(out,{recursive:true,force:true});mkdirSync(out)
copyFileSync('AgriChain.html',out+'/index.html')
const csp="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; media-src blob:; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
writeFileSync(out+'/_headers',`/*\n  Content-Security-Policy: ${csp}\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: DENY\n  Referrer-Policy: no-referrer\n  Permissions-Policy: camera=(self), microphone=(), geolocation=()\n`)
writeFileSync(out+'/README.txt','Demo Mode of AgriChain: sample data, no wallet, no blockchain. Upload this folder to Cloudflare Pages (Create > Pages > Upload assets).\n')
const headers={'Content-Security-Policy':csp,'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','Content-Type':'text/html; charset=utf-8'}
const html=readFileSync(out+'/index.html')
const srv=createServer((req,res)=>{if(req.url.split('?')[0]!=='/'&&req.url.split('?')[0]!=='/index.html'){res.statusCode=404;return res.end()}res.writeHead(200,headers);res.end(html)}).listen(3500,'127.0.0.1')
const pass=m=>console.log('PASS',m)
const b=await chromium.launch({channel:'msedge',headless:true})
try{
 const p=await b.newPage();const bad=[],requests=[]
 p.on('pageerror',e=>bad.push('pageerror '+e.message));p.on('console',m=>{if(m.type()==='error')bad.push('console '+m.text())})
 p.on('request',r=>{if(!r.url().startsWith('data:')&&!r.url().startsWith('blob:'))requests.push(r.url())})
 await p.goto('http://127.0.0.1:3500/');await p.waitForSelector('#list a.row',{timeout:20000})
 const rows=await p.locator('#list a.row').count();assert.ok(rows>0)
 const text=await p.locator('body').innerText();assert.match(text,/Demo/);assert.equal(await p.evaluate(()=>!!window.agri),false)
 pass('home loads under the Pages CSP: '+rows+' demo batches, labelled Demo, no wallet object')
 const first=(await p.locator('#list a.row b').first().innerText()).trim()
 await p.goto('http://127.0.0.1:3500/#/verify/'+first);await p.waitForSelector('#qr',{timeout:20000})
 const passport=await p.locator('main').innerText();assert.ok(passport.includes(first));assert.match(passport,/Dữ liệu demo|demo/i)
 pass('passport route #/verify/'+first+' renders with QR and the demo disclaimer')
 await p.goto('http://127.0.0.1:3500/#/producer');await p.waitForSelector('#list')
 pass('role page #/producer renders')
 assert.deepEqual(bad,[],'errors: '+bad.join(' | '))
 assert.ok(requests.every(u=>u.startsWith('http://127.0.0.1:3500/')),'external requests: '+requests.filter(u=>!u.startsWith('http://127.0.0.1:3500/')).join(','))
 pass('no console errors, no CSP violations, no request leaves the page ('+requests.length+' request)')
}finally{await b.close();srv.close()}
console.log('PASS pages-check: deploy-pages/ is ready to upload (index.html + _headers)')
