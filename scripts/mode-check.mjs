// Demo Mode (demo.cjs) vs Web3 Mode (Next + chain) must stay separate. Runs both for real.
import {chromium} from 'playwright'
import {browserOptions} from './platform.cjs'
import {spawn} from 'node:child_process'
import {readFileSync,readdirSync,statSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const web3=`http://127.0.0.1:${process.env.AGRI_PORT||3000}`,demoPort=3200,demo=`http://127.0.0.1:${demoPort}`
const out=[],pass=(n,d='')=>{out.push({name:n,detail:d});console.log('PASS',n,d)}
const proc=spawn(process.execPath,['demo.cjs'],{env:{...process.env,PORT:String(demoPort)},stdio:'ignore',windowsHide:true})
const browser=await chromium.launch(browserOptions())
try{
 for(let i=0;i<30;i++){try{if((await fetch(demo+'/api/batches')).ok)break}catch{};await new Promise(r=>setTimeout(r,300))}
 const rows=await (await fetch(demo+'/api/batches')).json()
 assert.ok(rows.length>=8);pass('demo API serves seeded demo batches',rows.length+' rows')
 const txs=rows.flatMap(b=>b.history.map(h=>h.tx)).filter(Boolean)
 assert.equal(txs.length,0);pass('demo data contains no transaction hashes (nothing pretends to be on-chain)')
 const demoCid=rows.some(b=>/^baf|^Qm/.test(String(b.cid||'')));assert.equal(demoCid,false);pass('demo data contains no fake CIDs')
 const dp=await browser.newPage();await dp.goto(demo+'/producer');await dp.waitForSelector('#list')
 const demoText=await dp.evaluate(()=>document.body.innerText)
 assert.match(demoText,/Demo cục bộ/);assert.equal(await dp.locator('#wallet').count(),0)
 assert.equal(await dp.evaluate(()=>!!window.agri),false);pass('demo UI is labelled Demo, has no wallet button and no Web3 object')
 await dp.goto(demo+'/producer?id='+rows[0].id);await dp.waitForSelector('text=Dữ liệu demo')
 pass('demo passport states it is demo data without certificate value')
 // Web3 mode
 const wp=await browser.newPage();await wp.goto(web3+'/producer');await wp.waitForSelector('#list')
 const webText=await wp.evaluate(()=>document.body.innerText)
 assert.match(webText,/Hardhat · Kubo/);assert.equal(await wp.locator('#wallet').count(),1)
 assert.equal(await wp.evaluate(()=>!!window.agri&&window.agri.chain===31337),true);pass('web3 UI shows network, wallet button and Web3 object')
 const chainRows=await (await fetch(web3+'/api/batches')).json()
 const seedIds=new Set(rows.map(b=>b.id))
 const leaked=chainRows.filter(b=>seedIds.has(b.id)&&!b.history[0].tx)
 assert.equal(leaked.length,0);assert.ok(chainRows.every(b=>b.history.every(h=>/^0x[0-9a-f]{64}$/.test(h.tx))));pass('every web3 history item carries a real transaction hash',chainRows.length+' batches')
 // no demo seed or mock data is bundled into the Web3 build
 const seeds=['DL-2602','DL-2603','DL-2608','Lỗi bao bì']
 const files=[];const walk=d=>{for(const e of readdirSync(d)){const p=join(d,e);statSync(p).isDirectory()?walk(p):/\.(js|html|json)$/.test(p)&&files.push(p)}}
 walk('.next/static');walk('.next/server');walk('public')
 const hits=files.filter(f=>seeds.some(s=>readFileSync(f,'utf8').includes(s)))
 assert.deepEqual(hits,[]);pass('no demo seed ids or sample text in Web3 build output',files.length+' files scanned')
 writeFileSync('evidence/mode-check.json',JSON.stringify({when:new Date().toISOString(),results:out},null,2))
 console.log('PASS mode-check: '+out.length+' checks')
}catch(e){console.error(e);process.exitCode=1}finally{await browser.close();proc.kill()}
