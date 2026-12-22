// Run only against the local chain started by scripts/local.cjs.
// Read-only browser verification. Never imports wallet secrets.
import {chromium} from 'playwright'
import {browserOptions} from './platform.cjs'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {stamp,chain,address,receipts}=JSON.parse(readFileSync('evidence/receipts.json','utf8'))
assert.equal(chain,31337)
const origin='http://127.0.0.1:'+(process.env.AGRI_PORT||3000)
const browser=await chromium.launch(browserOptions())
try{
 for(const width of [390,768,1440]){
  const page=await browser.newPage({viewport:{width,height:880}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  const open=async (name,path,selector)=>{
   await page.goto(origin+path)
   await page.waitForSelector(selector,{timeout:45000})
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,name+' overflow')
   await page.screenshot({path:'evidence/web3-'+name+'-'+width+'.png',fullPage:true})
  }
  await open('dashboard','/','#list .row')
  assert.ok((await page.locator('main').innerText()).includes(address))
  await open('admin','/admin','form[data-action=createOrg]')
  await open('passport','/verify/DL-'+stamp+'-READY','#qr svg')
  assert.equal(await page.locator('#wallet').count(),0)
  await open('recall','/verify/DL-'+stamp+'-SALE','.notice.red')
  const recall=receipts.find(x=>x.action==='recallBatch')
  assert.ok((await page.locator('.notice.red').innerText()).includes('Thu hồi thử nghiệm'))
  await open('explorer','/explorer','#events details')
  await page.fill('#txq',recall.hash)
  assert.equal(await page.locator('#events details').count(),1)
  await page.locator('#events summary').click()
  assert.ok((await page.locator('#events').innerText()).includes(recall.hash))
  assert.deepEqual(errors,[])
  console.log('PASS Web3 read-only browser',width)
  await page.close()
 }
}finally{await browser.close()}
